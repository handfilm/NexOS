import express from 'express';
import { z } from 'zod';
import {
  assertTenantAccess,
  closePosShiftRecord,
  commitAcidOrderAndLedger,
  createMarketplaceVendorRecord,
  createTenantWorkspace,
  executeVendorPayoutRecord,
  getCommerceOverview,
  getOrCreateUserAndTenants,
  openPosShiftRecord,
  recordCourierShipment,
  resolvePublicStorefrontByHostOrSlug,
  settleOrderFromWebhook,
  syncTenantCatalogProducts,
  updateTenantCustomDomain,
  upsertTenantGatewayConfig,
} from '../db/commerceService.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  dispatchCourierBooking,
  getServerGatewayReadiness,
  initiatePaymentSession,
  quoteCourierRates,
  verifyStripeWebhookSignature,
  type CourierProviderId,
  type PaymentProviderId,
} from './paymentCourierAdapters.ts';

export const commerceRouter = express.Router();

const createTenantSchema = z.object({
  name: z.string().min(2).max(160),
  slug: z.string().min(2).max(80).optional(),
  customDomain: z.string().max(200).optional(),
  licensingMode: z.enum(['saas', 'white_label', 'self_hosted', 'marketplace']).optional(),
  planId: z.enum(['starter', 'growth', 'pro_swarm']).optional(),
  defaultCurrency: z.string().max(12).optional(),
  defaultLocale: z.enum(['en', 'bn']).optional(),
});

const checkoutSchema = z.object({
  idempotencyKey: z.string().min(4).max(128),
  channel: z.enum(['storefront', 'pos', 'b2b', 'marketplace']).default('storefront'),
  branchCode: z.string().max(40).default('BD_D2C'),
  currency: z.string().max(10).default('BDT'),
  customerId: z.string().max(128).nullable().optional(),
  customerName: z.string().min(1).max(200),
  customerPhone: z.string().max(60).optional(),
  customerAddress: z.string().max(400).optional(),
  paymentMethod: z.enum(['sslcommerz', 'bkash', 'nagad', 'stripe', 'cod', 'cash', 'card']),
  markPaidImmediately: z.boolean().optional(),
  posShiftId: z.string().max(128).optional(),
  discountMinor: z.number().int().min(0).optional(),
  shippingMinor: z.number().int().min(0).optional(),
  lineItems: z
    .array(
      z.object({
        sku: z.string().min(1).max(120),
        title: z.string().min(1).max(240),
        qty: z.number().int().min(1).max(10000),
        unitPriceMinor: z.number().int().min(0),
        vendorId: z.string().max(128).nullable().optional(),
      })
    )
    .min(1),
});

// 1. Authenticated Merchant Session, Multi-Tenant Workspaces & Licensing Readiness
commerceRouter.get('/auth/session', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    const name = typeof req.user!.name === 'string' ? req.user!.name : null;
    const session = await getOrCreateUserAndTenants(uid, email, name);
    res.json({
      ok: true,
      ...session,
      gatewayReadiness: getServerGatewayReadiness(),
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Session lookup failed' });
  }
});

// 2. Multi-Tenant & Licensing Workspace Management (SaaS / Agency / Self-Hosted / Marketplace)
commerceRouter.post('/tenants', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = createTenantSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: 'Invalid tenant payload', details: parsed.error.flatten() });
    }
    const created = await createTenantWorkspace(req.user!.uid, req.user!.email ?? '', parsed.data);
    return res.status(201).json({ ok: true, tenant: created });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to create store' });
  }
});

commerceRouter.patch('/tenants/:tenantId/domain', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = String(req.params.tenantId);
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');
    const customDomain = String(req.body?.customDomain || '');
    const licensingMode = typeof req.body?.licensingMode === 'string' ? req.body.licensingMode : undefined;
    const updated = await updateTenantCustomDomain(tenantId, customDomain, licensingMode);
    return res.json({ ok: true, tenant: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to update domain';
    const status = msg === 'TENANT_FORBIDDEN' ? 403 : msg === 'TENANT_NOT_FOUND' ? 404 : 500;
    return res.status(status).json({ ok: false, error: msg });
  }
});

// 3. Relational Overview (Orders, Ledger Balance, Couriers, Vendors, Open POS Shifts)
commerceRouter.get('/commerce/overview', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = req.tenantId || 'hh-flagship';
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');
    const overview = await getCommerceOverview(tenantId);
    return res.json({
      ok: true,
      tenantId,
      gatewayReadiness: getServerGatewayReadiness(),
      ...overview,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to load overview';
    const status = msg === 'TENANT_FORBIDDEN' ? 403 : msg === 'TENANT_NOT_FOUND' ? 404 : 500;
    return res.status(status).json({ ok: false, error: msg });
  }
});

commerceRouter.post('/commerce/sync-catalog', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = req.tenantId || 'hh-flagship';
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');
    const items = Array.isArray(req.body?.products) ? req.body.products : [];
    const result = await syncTenantCatalogProducts(tenantId, items);
    return res.json({ ok: true, ...result });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Catalog sync failed' });
  }
});

// 4. ACID Checkout & Payment Session Initiation (SSLCommerz / bKash / Nagad / Stripe / COD / POS)
commerceRouter.post('/checkout/session', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = req.tenantId || 'hh-flagship';
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');
    const parsed = checkoutSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: 'Invalid checkout payload', details: parsed.error.flatten() });
    }

    const commitRes = await commitAcidOrderAndLedger({
      tenantId,
      ...parsed.data,
      actorEmail: req.user!.email ?? '',
    });

    const providerForGateway: PaymentProviderId =
      parsed.data.paymentMethod === 'cash' || parsed.data.paymentMethod === 'card'
        ? 'cod'
        : parsed.data.paymentMethod;

    const originUrl = `${req.protocol}://${req.get('host')}`;
    const paymentSession = await initiatePaymentSession({
      provider: providerForGateway,
      orderId: commitRes.order.id,
      orderNumber: commitRes.order.orderNumber,
      amountMinor: Number(commitRes.order.totalMinor),
      currency: commitRes.order.currency,
      customerName: commitRes.order.customerName,
      customerPhone: commitRes.order.customerPhone || undefined,
      customerEmail: req.user!.email ?? undefined,
      originUrl,
    });

    return res.status(commitRes.deduplicated ? 200 : 201).json({
      ok: true,
      deduplicated: commitRes.deduplicated,
      order: commitRes.order,
      paymentSession,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Checkout failed';
    if (msg.startsWith('INSUFFICIENT_STOCK:')) {
      return res.status(409).json({ ok: false, error: `Insufficient branch stock for ${msg.split(':')[1]}` });
    }
    return res.status(500).json({ ok: false, error: msg });
  }
});

// 5. Idempotent Payment Webhook Receiver (Stripe HMAC / SSLCommerz / bKash / Nagad)
commerceRouter.post('/webhooks/payments/:provider', async (req, res) => {
  try {
    const provider = String(req.params.provider || '').toLowerCase();
    if (!['stripe', 'sslcommerz', 'bkash', 'nagad'].includes(provider)) {
      return res.status(400).json({ ok: false, error: 'Unsupported payment webhook provider' });
    }

    let signatureVerified = false;
    if (provider === 'stripe') {
      const stripeSig = req.headers['stripe-signature'];
      const rawBody = JSON.stringify(req.body || {});
      signatureVerified = verifyStripeWebhookSignature(
        rawBody,
        typeof stripeSig === 'string' ? stripeSig : undefined,
        process.env['STRIPE_WEBHOOK_SECRET']
      );
      if (process.env['STRIPE_WEBHOOK_SECRET'] && !signatureVerified) {
        return res.status(401).json({ ok: false, error: 'Invalid Stripe webhook signature' });
      }
    } else {
      // Sandbox / IPN verify mode when live gateway keys are configured or sandbox test trigger
      signatureVerified = Boolean(req.body?.sandboxVerified || req.body?.val_id || req.body?.paymentID);
    }

    const eventId = String(req.body?.eventId || req.body?.id || `evt_${provider}_${Date.now()}`);
    const tenantId = String(req.body?.tenantId || 'hh-flagship');
    const orderId = String(req.body?.orderId || req.query.orderId || '');
    const trxId = String(req.body?.trxId || req.body?.val_id || eventId);

    if (!orderId) {
      return res.status(400).json({ ok: false, error: 'orderId is required in webhook payload' });
    }

    const settled = await settleOrderFromWebhook({
      provider,
      eventId,
      tenantId,
      orderId,
      trxId,
      signatureVerified,
      payload: (req.body || {}) as Record<string, unknown>,
    });

    return res.json({ ok: true, ...settled });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Webhook failed' });
  }
});

// 6. Real Courier Rate Quoting & Consignment Booking (Steadfast / Pathao / RedX / DHL / FedEx)
commerceRouter.get('/couriers/quote', requireAuth, (req, res) => {
  const destinationCountry = String(req.query.country || 'BD');
  const city = String(req.query.city || 'Dhaka');
  const weightKg = Number(req.query.weightKg || 1);
  const quotes = quoteCourierRates({ destinationCountry, city, weightKg });
  return res.json({ ok: true, quotes });
});

commerceRouter.post('/couriers/book', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = req.tenantId || 'hh-flagship';
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');

    const provider = String(req.body?.provider || 'steadfast').toLowerCase() as CourierProviderId;
    if (!['steadfast', 'pathao', 'redx', 'dhl', 'fedex'].includes(provider)) {
      return res.status(400).json({ ok: false, error: 'Unsupported courier provider' });
    }

    const orderId = String(req.body?.orderId || '');
    const orderNumber = String(req.body?.orderNumber || orderId || 'ORD-BOOK');
    const recipientName = String(req.body?.recipientName || 'Customer');
    const recipientPhone = String(req.body?.recipientPhone || '01700000000');
    const recipientAddress = String(req.body?.recipientAddress || 'Dhaka, Bangladesh');
    const city = String(req.body?.city || 'Dhaka');
    const destinationCountry = String(req.body?.destinationCountry || 'BD');
    const codAmountMinor = Math.max(0, Math.round(Number(req.body?.codAmountMinor || 0)));
    const weightKg = Number(req.body?.weightKg || 1);
    const hsCodes = Array.isArray(req.body?.hsCodes) ? req.body.hsCodes : [];

    const booked = await dispatchCourierBooking({
      provider,
      orderNumber,
      recipientName,
      recipientPhone,
      recipientAddress,
      city,
      destinationCountry,
      codAmountMinor,
      weightKg,
    });

    const shipment = await recordCourierShipment({
      tenantId,
      orderId,
      provider,
      mode: booked.mode,
      consignmentId: booked.consignmentId,
      trackingCode: booked.trackingCode,
      recipientName,
      recipientPhone,
      recipientAddress,
      destinationCountry,
      chargeMinor: booked.chargeMinor,
      codAmountMinor,
      currency: booked.currency,
      customsHsCodesJson: hsCodes,
    });

    return res.status(201).json({ ok: true, shipment });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Courier booking failed' });
  }
});

// 7. Offline-Resilient POS Register Shifts & Outbox Replay
commerceRouter.post('/pos/shift/open', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = req.tenantId || 'hh-flagship';
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');
    const shift = await openPosShiftRecord(
      tenantId,
      req.user!.uid,
      req.user!.email ?? '',
      String(req.body?.branchCode || 'BD_D2C'),
      String(req.body?.registerName || 'Dhaka Flagship Counter 01'),
      Number(req.body?.openingCashMinor || 0)
    );
    return res.status(201).json({ ok: true, shift });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to open shift' });
  }
});

commerceRouter.post('/pos/shift/close', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = req.tenantId || 'hh-flagship';
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');
    const shiftId = String(req.body?.shiftId || '');
    const closingCashMinor = Number(req.body?.closingCashMinor || 0);
    const shift = await closePosShiftRecord(tenantId, shiftId, closingCashMinor);
    return res.json({ ok: true, shift });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to close shift' });
  }
});

commerceRouter.post('/pos/sync-outbox', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = req.tenantId || 'hh-flagship';
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');
    const queuedSales = Array.isArray(req.body?.sales) ? req.body.sales : [];
    const syncedIds: string[] = [];
    const results = [];

    for (const sale of queuedSales.slice(0, 50)) {
      const parsed = checkoutSchema.safeParse({
        ...sale,
        channel: 'pos',
        markPaidImmediately: true,
      });
      if (!parsed.success) continue;
      const out = await commitAcidOrderAndLedger({
        tenantId,
        ...parsed.data,
        actorEmail: req.user!.email ?? '',
      });
      syncedIds.push(parsed.data.idempotencyKey);
      results.push(out.order);
    }

    return res.json({ ok: true, syncedKeys: syncedIds, orders: results });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'POS outbox sync failed' });
  }
});

// 8. Marketplace Vendors & Commission Payouts
commerceRouter.post('/marketplace/vendors', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = req.tenantId || 'hh-flagship';
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');
    const vendor = await createMarketplaceVendorRecord(tenantId, {
      storeName: String(req.body?.storeName || ''),
      email: String(req.body?.email || ''),
      commissionPct: req.body?.commissionPct ? Number(req.body.commissionPct) : 12,
    });
    return res.status(201).json({ ok: true, vendor });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to add vendor' });
  }
});

commerceRouter.post('/marketplace/payouts', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = req.tenantId || 'hh-flagship';
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');
    const payout = await executeVendorPayoutRecord(
      tenantId,
      String(req.body?.vendorId || ''),
      Number(req.body?.amountMinor || 0)
    );
    return res.status(201).json({ ok: true, payout });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Vendor payout failed';
    return res.status(msg === 'INSUFFICIENT_VENDOR_BALANCE' ? 409 : 500).json({ ok: false, error: msg });
  }
});

// 9. Per-Tenant Gateway & Integration Configuration
commerceRouter.put('/gateways/:provider', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = req.tenantId || 'hh-flagship';
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');
    const provider = String(req.params.provider || '').toLowerCase();
    const row = await upsertTenantGatewayConfig(tenantId, {
      category: req.body?.category || 'payment',
      provider,
      mode: req.body?.mode === 'live' ? 'live' : 'sandbox',
      enabled: req.body?.enabled !== false,
      publicConfigJson: req.body?.publicConfigJson || {},
      hasCredentials: Boolean(req.body?.hasCredentials),
    });
    return res.json({ ok: true, gateway: row });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to update gateway' });
  }
});

// 10. Public Custom Domain / Subdomain Storefront Resolver (Zero PII / Zero Secrets)
commerceRouter.get('/storefront/resolve', async (req, res) => {
  try {
    const host = String(req.query.host || req.headers.host || '');
    const slug = typeof req.query.slug === 'string' ? req.query.slug : undefined;
    const resolved = await resolvePublicStorefrontByHostOrSlug(host, slug);
    if (!resolved) {
      return res.status(404).json({ ok: false, error: 'Storefront not found' });
    }
    return res.json({ ok: true, ...resolved });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Storefront resolution failed' });
  }
});
