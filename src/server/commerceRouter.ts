import express from 'express';
import { z } from 'zod';
import {
  appendB2bRfqReplyRecord,
  assertTenantAccess,
  closePosShiftRecord,
  commitAcidOrderAndLedger,
  convertB2bRfqToPoRecord,
  createB2bRfqThreadRecord,
  createMarketplaceVendorRecord,
  createTenantWorkspace,
  executeVendorPayoutRecord,
  getCommerceOverview,
  getOrCreateUserAndTenants,
  getSyncStatusSummary,
  listB2bRfqThreadRecords,
  listBranchBarcodes,
  listCreativeAssetRecords,
  openPosShiftRecord,
  reconcileSyncEventRecord,
  recordCourierShipment,
  recordSyncOutboxEvent,
  resolvePublicStorefrontByHostOrSlug,
  scanBarcodeAndAdjustStock,
  settleOrderFromWebhook,
  syncTenantCatalogProducts,
  updateCreativeAssetPublishState,
  updateTenantCustomDomain,
  upsertBranchBarcodeRecord,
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
import { emitServerSyncDelta } from './syncEventBus.ts';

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

// 11. Autonomous Checkout + Server-Verified Payment Session + Auto Courier Consignment
const autonomousCheckoutSchema = checkoutSchema.extend({
  autoDispatchCourier: z.boolean().default(true),
  courierProvider: z.enum(['steadfast', 'pathao', 'redx', 'dhl', 'fedex']).optional(),
  destinationCountry: z.string().max(40).default('BD'),
  city: z.string().max(120).default('Dhaka'),
  weightKg: z.number().min(0.1).max(500).default(1),
});

commerceRouter.post('/checkout/autonomous', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = req.tenantId || 'hh-flagship';
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');
    const parsed = autonomousCheckoutSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: 'Invalid autonomous checkout payload', details: parsed.error.flatten() });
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

    let shipment = null;
    let dispatchSlip = null;
    if (parsed.data.autoDispatchCourier && parsed.data.channel !== 'pos') {
      const selectedCourier: CourierProviderId =
        parsed.data.courierProvider ||
        (parsed.data.destinationCountry.toUpperCase() === 'BD' ? 'steadfast' : 'dhl');

      const codAmountMinor =
        parsed.data.paymentMethod === 'cod' ? Number(commitRes.order.totalMinor) : 0;

      const booked = await dispatchCourierBooking({
        provider: selectedCourier,
        orderNumber: commitRes.order.orderNumber,
        recipientName: commitRes.order.customerName,
        recipientPhone: commitRes.order.customerPhone || '01700000000',
        recipientAddress: commitRes.order.customerAddress || `${parsed.data.city}, ${parsed.data.destinationCountry}`,
        city: parsed.data.city,
        destinationCountry: parsed.data.destinationCountry,
        codAmountMinor,
        weightKg: parsed.data.weightKg,
      });

      shipment = await recordCourierShipment({
        tenantId,
        orderId: commitRes.order.id,
        provider: selectedCourier,
        mode: booked.mode,
        consignmentId: booked.consignmentId,
        trackingCode: booked.trackingCode,
        recipientName: commitRes.order.customerName,
        recipientPhone: commitRes.order.customerPhone || '01700000000',
        recipientAddress: commitRes.order.customerAddress || `${parsed.data.city}, ${parsed.data.destinationCountry}`,
        destinationCountry: parsed.data.destinationCountry,
        chargeMinor: booked.chargeMinor,
        codAmountMinor,
        currency: booked.currency,
      });

      dispatchSlip = {
        orderNumber: commitRes.order.orderNumber,
        consignmentId: shipment.consignmentId,
        trackingCode: shipment.trackingCode,
        provider: selectedCourier.toUpperCase(),
        summaryEn: `${commitRes.order.orderNumber} booked via ${selectedCourier.toUpperCase()} (${shipment.trackingCode})`,
        summaryBn: `${commitRes.order.orderNumber} ${selectedCourier.toUpperCase()} কুরিয়ারে বুক হয়েছে (${shipment.trackingCode})`,
      };
    }

    await recordSyncOutboxEvent({
      tenantId,
      entityType: 'order',
      entityId: commitRes.order.id,
      sourceTier: 'sql',
      operation: 'autonomous_checkout',
      payloadJson: {
        orderNumber: commitRes.order.orderNumber,
        trackingCode: shipment?.trackingCode || null,
        paymentMethod: parsed.data.paymentMethod,
      },
      actorEmail: req.user!.email ?? '',
    });

    emitServerSyncDelta({
      tenantId,
      entityType: 'order',
      entityId: commitRes.order.id,
      operation: 'autonomous_checkout',
      sourceTier: 'sql',
      payload: {
        orderNumber: commitRes.order.orderNumber,
        trackingCode: shipment?.trackingCode || null,
      },
      actorEmail: req.user!.email ?? '',
    });

    return res.status(commitRes.deduplicated ? 200 : 201).json({
      ok: true,
      deduplicated: commitRes.deduplicated,
      order: commitRes.order,
      paymentSession,
      shipment,
      dispatchSlip,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Autonomous checkout failed';
    if (msg.startsWith('INSUFFICIENT_STOCK:')) {
      return res.status(409).json({ ok: false, error: `Insufficient branch stock for ${msg.split(':')[1]}` });
    }
    return res.status(500).json({ ok: false, error: msg });
  }
});

// 12. POS Barcode Registry & Multi-Branch Scan Sync
commerceRouter.get('/barcodes', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = req.tenantId || 'hh-flagship';
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');
    const rows = await listBranchBarcodes(tenantId);
    return res.json({ ok: true, barcodes: rows });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to list barcodes' });
  }
});

commerceRouter.post('/barcodes', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = req.tenantId || 'hh-flagship';
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');
    const schema = z.object({
      barcode: z.string().min(2).max(120),
      productId: z.string().min(1).max(128),
      sku: z.string().min(1).max(120),
      branchCode: z.string().max(40).default('BD_D2C'),
      labelFormat: z.string().max(32).default('EAN13'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: 'Invalid barcode mapping', details: parsed.error.flatten() });
    }
    const row = await upsertBranchBarcodeRecord({
      tenantId,
      ...parsed.data,
      actorEmail: req.user!.email ?? '',
    });
    emitServerSyncDelta({
      tenantId,
      entityType: 'barcode',
      entityId: row.id,
      operation: 'register_barcode',
      sourceTier: 'pos',
      payload: { barcode: row.barcode, sku: row.sku, branchCode: row.branchCode },
      actorEmail: req.user!.email ?? '',
    });
    return res.status(201).json({ ok: true, barcode: row });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to save barcode' });
  }
});

commerceRouter.post('/pos/scan', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = req.tenantId || 'hh-flagship';
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');
    const schema = z.object({
      codeOrSku: z.string().min(1).max(120),
      branchCode: z.string().max(40).default('BD_D2C'),
      delta: z.number().int().min(-10000).max(10000).default(0),
      reason: z.string().max(200).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: 'Invalid barcode scan payload' });
    }
    const result = await scanBarcodeAndAdjustStock({
      tenantId,
      ...parsed.data,
      actorEmail: req.user!.email ?? '',
    });
    if (parsed.data.delta !== 0) {
      await recordSyncOutboxEvent({
        tenantId,
        entityType: 'stock',
        entityId: result.sku,
        sourceTier: 'pos',
        operation: 'barcode_stock_adjust',
        payloadJson: { branchCode: result.branchCode, delta: parsed.data.delta },
        actorEmail: req.user!.email ?? '',
      });
      emitServerSyncDelta({
        tenantId,
        entityType: 'stock',
        entityId: result.sku,
        operation: 'barcode_stock_adjust',
        sourceTier: 'pos',
        payload: { sku: result.sku, branchCode: result.branchCode, delta: parsed.data.delta },
        actorEmail: req.user!.email ?? '',
      });
    }
    return res.json({ ok: true, ...result });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Barcode scan failed' });
  }
});

// 13. Real-Time 3-Tier Sync Hub Status, Outbox Log & Conflict Reconciliation
commerceRouter.get('/sync/status', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = req.tenantId || 'hh-flagship';
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');
    const summary = await getSyncStatusSummary(tenantId);
    return res.json({ ok: true, ...summary });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to load sync status' });
  }
});

commerceRouter.post('/sync/outbox', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = req.tenantId || 'hh-flagship';
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');
    const schema = z.object({
      entityType: z.string().min(1).max(60),
      entityId: z.string().min(1).max(128),
      sourceTier: z.enum(['vault', 'firestore', 'sql', 'pos']).default('vault'),
      operation: z.string().min(1).max(80),
      payloadJson: z.record(z.string(), z.unknown()).optional(),
      conflictDiffJson: z.record(z.string(), z.unknown()).nullable().optional(),
      status: z.enum(['pending', 'synced', 'conflict', 'replayed']).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: 'Invalid sync event payload' });
    }
    const created = await recordSyncOutboxEvent({
      tenantId,
      ...parsed.data,
      actorEmail: req.user!.email ?? '',
    });
    emitServerSyncDelta({
      tenantId,
      entityType: 'sync',
      entityId: created.id,
      operation: created.operation,
      sourceTier: parsed.data.sourceTier,
      payload: { entityType: created.entityType, entityId: created.entityId, status: created.status },
      actorEmail: req.user!.email ?? '',
    });
    return res.status(201).json({ ok: true, event: created });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to log sync event' });
  }
});

commerceRouter.post('/sync/reconcile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = req.tenantId || 'hh-flagship';
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');
    const schema = z.object({
      eventId: z.string().min(1).max(128),
      resolution: z.enum(['keep_sql', 'keep_vault', 'replay_outbox']),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: 'Invalid reconcile payload' });
    }
    const updated = await reconcileSyncEventRecord(
      tenantId,
      parsed.data.eventId,
      parsed.data.resolution,
      req.user!.email ?? ''
    );
    if (!updated) {
      return res.status(404).json({ ok: false, error: 'Sync event not found' });
    }
    emitServerSyncDelta({
      tenantId,
      entityType: 'sync',
      entityId: updated.id,
      operation: `reconcile_${parsed.data.resolution}`,
      sourceTier: 'sql',
      payload: { status: updated.status, resolution: updated.resolution },
      actorEmail: req.user!.email ?? '',
    });
    return res.json({ ok: true, event: updated });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to reconcile sync event' });
  }
});

// 14. Creative Assets Lifecycle (Publish to Storefront / Revert)
commerceRouter.get('/creative/assets', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = req.tenantId || 'hh-flagship';
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');
    const brandLine = typeof req.query.brandLine === 'string' ? req.query.brandLine : undefined;
    const assets = await listCreativeAssetRecords(tenantId, brandLine);
    return res.json({ ok: true, assets });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to list creative assets' });
  }
});

commerceRouter.post('/creative/assets/:id/publish', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = req.tenantId || 'hh-flagship';
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');
    const updated = await updateCreativeAssetPublishState(
      tenantId,
      String(req.params.id),
      'published',
      typeof req.body?.sectionId === 'string' ? req.body.sectionId : null,
      typeof req.body?.collectionId === 'string' ? req.body.collectionId : null
    );
    if (!updated) return res.status(404).json({ ok: false, error: 'Creative asset not found' });
    emitServerSyncDelta({
      tenantId,
      entityType: 'creative',
      entityId: updated.id,
      operation: 'publish_creative',
      sourceTier: 'sql',
      payload: { brandLine: updated.brandLine, sectionId: updated.publishedSectionId },
      actorEmail: req.user!.email ?? '',
    });
    return res.json({ ok: true, asset: updated });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Publish creative asset failed' });
  }
});

commerceRouter.post('/creative/assets/:id/revert', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = req.tenantId || 'hh-flagship';
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');
    const updated = await updateCreativeAssetPublishState(
      tenantId,
      String(req.params.id),
      'reverted',
      null,
      null
    );
    if (!updated) return res.status(404).json({ ok: false, error: 'Creative asset not found' });
    emitServerSyncDelta({
      tenantId,
      entityType: 'creative',
      entityId: updated.id,
      operation: 'revert_creative',
      sourceTier: 'sql',
      actorEmail: req.user!.email ?? '',
    });
    return res.json({ ok: true, asset: updated });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Revert creative asset failed' });
  }
});

// 15. B2B Buyer Portal & Automated Supplier RFQ Threads + 1-Click PO Conversion
commerceRouter.get('/b2b/rfqs', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = req.tenantId || 'hh-flagship';
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');
    const rfqs = await listB2bRfqThreadRecords(tenantId);
    return res.json({ ok: true, rfqs });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to list B2B RFQs' });
  }
});

commerceRouter.post('/b2b/rfqs', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = req.tenantId || 'hh-flagship';
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');
    const schema = z.object({
      supplierId: z.string().min(1).max(128),
      supplierName: z.string().min(1).max(240),
      buyerCompany: z.string().min(1).max(200).default('Berlin Concept Store GmbH'),
      brandLine: z.enum(['HANDS & HEAD', 'RAWx', 'Arutemika']).default('HANDS & HEAD'),
      arutemikaIsolated: z.boolean().default(false),
      sku: z.string().min(1).max(120),
      quantity: z.number().int().min(1).max(1000000),
      currency: z.enum(['USD', 'EUR', 'GBP', 'JPY']).default('USD'),
      targetUnitPriceMinor: z.number().int().min(0),
      incoterm: z.string().max(40).default('FOB Dhaka'),
      complianceTags: z.array(z.string()).default(['LWG Gold', 'BSCI']),
      briefEn: z.string().min(1).max(4000),
      briefBn: z.string().min(1).max(4000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: 'Invalid B2B RFQ payload', details: parsed.error.flatten() });
    }
    const created = await createB2bRfqThreadRecord({
      tenantId,
      ...parsed.data,
      buyerEmail: req.user!.email ?? 'buyer@handsandhead.com',
    });
    await recordSyncOutboxEvent({
      tenantId,
      entityType: 'rfq',
      entityId: created.id,
      sourceTier: 'sql',
      operation: 'b2b_rfq_dispatch',
      payloadJson: { rfqCode: created.rfqCode, supplierId: created.supplierId, brandLine: created.brandLine },
      actorEmail: req.user!.email ?? '',
    });
    emitServerSyncDelta({
      tenantId,
      entityType: 'rfq',
      entityId: created.id,
      operation: 'b2b_rfq_dispatch',
      sourceTier: 'sql',
      payload: { rfqCode: created.rfqCode, supplierName: created.supplierName },
      actorEmail: req.user!.email ?? '',
    });
    return res.status(201).json({ ok: true, rfq: created });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Failed to dispatch RFQ' });
  }
});

commerceRouter.post('/b2b/rfqs/:id/reply', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = req.tenantId || 'hh-flagship';
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');
    const schema = z.object({
      sender: z.enum(['buyer', 'factory']).default('buyer'),
      quotedUnitPriceMinor: z.number().int().min(0).optional(),
      textEn: z.string().min(1).max(3000),
      textBn: z.string().min(1).max(3000),
      nextStatus: z.enum(['counter_offer', 'accepted']).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: 'Invalid RFQ reply payload' });
    }
    const updated = await appendB2bRfqReplyRecord({
      tenantId,
      rfqId: String(req.params.id),
      actor: req.user!.email ?? '',
      ...parsed.data,
    });
    emitServerSyncDelta({
      tenantId,
      entityType: 'rfq',
      entityId: updated.id,
      operation: 'b2b_rfq_reply',
      sourceTier: 'sql',
      payload: { status: updated.status, quotedUnitPriceMinor: updated.quotedUnitPriceMinor },
      actorEmail: req.user!.email ?? '',
    });
    return res.json({ ok: true, rfq: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to append RFQ reply';
    return res.status(msg === 'RFQ_NOT_FOUND' ? 404 : 500).json({ ok: false, error: msg });
  }
});

commerceRouter.post('/b2b/rfqs/:id/convert-po', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = req.tenantId || 'hh-flagship';
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');
    const out = await convertB2bRfqToPoRecord(
      tenantId,
      String(req.params.id),
      req.user!.email ?? ''
    );
    await recordSyncOutboxEvent({
      tenantId,
      entityType: 'rfq',
      entityId: out.rfq.id,
      sourceTier: 'sql',
      operation: 'b2b_rfq_convert_po',
      payloadJson: { orderId: out.order.id, orderNumber: out.order.orderNumber },
      actorEmail: req.user!.email ?? '',
    });
    emitServerSyncDelta({
      tenantId,
      entityType: 'order',
      entityId: out.order.id,
      operation: 'b2b_po_created',
      sourceTier: 'sql',
      payload: { orderNumber: out.order.orderNumber, rfqCode: out.rfq.rfqCode },
      actorEmail: req.user!.email ?? '',
    });
    return res.status(201).json({ ok: true, ...out });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to convert RFQ to PO';
    return res.status(msg === 'RFQ_NOT_FOUND' ? 404 : 500).json({ ok: false, error: msg });
  }
});
