import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  b2bRfqThreads,
  branchBarcodes,
  branches,
  branchStock,
  courierShipments,
  creativeAssets,
  customers,
  inventoryMovements,
  ledgerAccounts,
  ledgerEntries,
  marketplaceVendors,
  orders,
  paymentTransactions,
  posShifts,
  products,
  stockReservations,
  syncOutboxEvents,
  tenantGatewayConfigs,
  tenantMemberships,
  tenants,
  users,
  vendorPayouts,
  webhookInbox,
} from './schema.ts';
import { isPlatformOwnerEmail, PLATFORM_OWNER_EMAIL } from '../middleware/auth.ts';

function cleanId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function sanitizeSlug(raw: string): string {
  return (
    raw
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || `store-${Date.now().toString(36)}`
  );
}

export async function ensureTenantChartAndBranches(tenantId: string) {
  try {
    const defaultBranches = [
      { id: `${tenantId}__BD_D2C`, tenantId, code: 'BD_D2C', name: 'Bangladesh D2C Flagship', country: 'Bangladesh', currency: 'BDT', isPosEnabled: true },
      { id: `${tenantId}__EU_WHOLESALE`, tenantId, code: 'EU_WHOLESALE', name: 'Global & EU B2B Hub', country: 'Netherlands', currency: 'EUR', isPosEnabled: false },
      { id: `${tenantId}__JP_EXPORT`, tenantId, code: 'JP_EXPORT', name: 'Japan Export Desk', country: 'Japan', currency: 'JPY', isPosEnabled: false },
    ];
    for (const br of defaultBranches) {
      await db.insert(branches).values(br).onConflictDoNothing();
    }

    const defaultAccounts = [
      { id: `${tenantId}__CASH_CLEARING`, tenantId, code: 'CASH_CLEARING', name: 'Cash & Gateway Clearing', accountType: 'asset', currency: 'BDT' },
      { id: `${tenantId}__COURIER_COD`, tenantId, code: 'COURIER_COD', name: 'Courier COD Receivable', accountType: 'asset', currency: 'BDT' },
      { id: `${tenantId}__MERCHANT_REVENUE`, tenantId, code: 'MERCHANT_REVENUE', name: 'Merchant Sales Revenue', accountType: 'revenue', currency: 'BDT' },
      { id: `${tenantId}__PLATFORM_FEE`, tenantId, code: 'PLATFORM_FEE', name: 'Platform Commission Revenue', accountType: 'fee', currency: 'BDT' },
      { id: `${tenantId}__VENDOR_PAYABLE`, tenantId, code: 'VENDOR_PAYABLE', name: 'Marketplace Vendor Payable', accountType: 'liability', currency: 'BDT' },
    ];
    for (const acc of defaultAccounts) {
      await db.insert(ledgerAccounts).values(acc).onConflictDoNothing();
    }
  } catch (error) {
    console.error('Database tenant chart initialization failed:', error);
    throw new Error('Failed to initialize store ledger accounts.', { cause: error });
  }
}

export async function getOrCreateUserAndTenants(
  uid: string,
  email: string,
  displayName?: string | null
) {
  try {
    const normalizedEmail = email.trim().toLowerCase();
    const isPlatformOwner = isPlatformOwnerEmail(normalizedEmail);

    const [userRow] = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        displayName: displayName || normalizedEmail.split('@')[0],
        activeTenantId: 'hh-flagship',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: normalizedEmail,
          displayName: displayName || undefined,
          updatedAt: new Date(),
        },
      })
      .returning();

    // Ensure flagship tenant exists idempotently
    await db
      .insert(tenants)
      .values({
        id: 'hh-flagship',
        name: 'HANDS & HEAD × RAWx Flagship',
        slug: 'hands-and-head',
        customDomain: 'admin.handsandhead.com',
        domainVerified: true,
        licensingMode: 'saas',
        planId: 'pro_swarm',
        subscriptionStatus: 'active',
        defaultCurrency: 'BDT',
        defaultLocale: 'bn',
        ownerUid: isPlatformOwner ? uid : 'platform-owner',
        ownerEmail: PLATFORM_OWNER_EMAIL,
        settingsJson: {
          flagshipLockedCustomers: 15254,
          flagshipLockedSuppliers: 2761,
        },
      })
      .onConflictDoNothing();

    await ensureTenantChartAndBranches('hh-flagship');

    if (isPlatformOwner) {
      await db
        .insert(tenantMemberships)
        .values({
          tenantId: 'hh-flagship',
          userUid: uid,
          email: normalizedEmail,
          role: 'owner',
          active: true,
        })
        .onConflictDoUpdate({
          target: [tenantMemberships.tenantId, tenantMemberships.email],
          set: { userUid: uid, role: 'owner', active: true, updatedAt: new Date() },
        });
    } else {
      // Link any invited membership by email
      await db
        .update(tenantMemberships)
        .set({ userUid: uid, updatedAt: new Date() })
        .where(eq(tenantMemberships.email, normalizedEmail));
    }

    const memberships = await db
      .select()
      .from(tenantMemberships)
      .where(and(eq(tenantMemberships.email, normalizedEmail), eq(tenantMemberships.active, true)));

    const tenantList = await db
      .select()
      .from(tenants)
      .where(
        isPlatformOwner
          ? sql`true`
          : eq(tenants.ownerUid, uid)
      )
      .orderBy(desc(tenants.createdAt));

    const memberTenantIds = new Set(tenantList.map((t) => t.id));
    for (const m of memberships) {
      if (!memberTenantIds.has(m.tenantId)) {
        const [extra] = await db.select().from(tenants).where(eq(tenants.id, m.tenantId));
        if (extra) tenantList.push(extra);
      }
    }

    return {
      user: userRow,
      isPlatformOwner,
      tenants: tenantList,
      memberships,
    };
  } catch (error) {
    console.error('Database user/tenant sync failed:', error);
    throw new Error('Database authentication sync failed.', { cause: error });
  }
}

export async function assertTenantAccess(
  tenantId: string,
  uid: string,
  email: string
): Promise<{ tenant: typeof tenants.$inferSelect; role: string }> {
  try {
    const [tenant] = await db.select().from(tenants).where(eq(tenants.id, tenantId));
    if (!tenant) {
      throw new Error('TENANT_NOT_FOUND');
    }
    const cleanEmail = email.trim().toLowerCase();
    if (isPlatformOwnerEmail(cleanEmail) || tenant.ownerUid === uid) {
      return { tenant, role: 'owner' };
    }
    const [member] = await db
      .select()
      .from(tenantMemberships)
      .where(
        and(
          eq(tenantMemberships.tenantId, tenantId),
          eq(tenantMemberships.email, cleanEmail),
          eq(tenantMemberships.active, true)
        )
      );
    if (!member) {
      throw new Error('TENANT_FORBIDDEN');
    }
    return { tenant, role: member.role };
  } catch (error) {
    if (error instanceof Error && (error.message === 'TENANT_NOT_FOUND' || error.message === 'TENANT_FORBIDDEN')) {
      throw error;
    }
    console.error('Tenant access lookup failed:', error);
    throw new Error('Database access verification failed.', { cause: error });
  }
}

export async function createTenantWorkspace(
  uid: string,
  email: string,
  input: {
    name: string;
    slug?: string;
    customDomain?: string;
    licensingMode?: 'saas' | 'white_label' | 'self_hosted' | 'marketplace';
    planId?: 'starter' | 'growth' | 'pro_swarm';
    defaultCurrency?: string;
    defaultLocale?: string;
  }
) {
  try {
    const cleanEmail = email.trim().toLowerCase();
    const slug = sanitizeSlug(input.slug || input.name);
    const id = `ten_${slug}_${Date.now().toString(36).slice(-4)}`;
    const licensingMode = input.licensingMode || 'saas';
    const planId = input.planId || 'growth';
    const customDomain = input.customDomain?.trim().toLowerCase() || `${slug}.commerceos.app`;

    const [created] = await db
      .insert(tenants)
      .values({
        id,
        name: input.name.trim(),
        slug,
        customDomain,
        domainVerified: customDomain.endsWith('.commerceos.app'),
        licensingMode,
        planId,
        subscriptionStatus: 'active',
        defaultCurrency: input.defaultCurrency || 'BDT',
        defaultLocale: input.defaultLocale || 'bn',
        ownerUid: uid,
        ownerEmail: cleanEmail,
      })
      .returning();

    await ensureTenantChartAndBranches(id);

    await db
      .insert(tenantMemberships)
      .values({
        tenantId: id,
        userUid: uid,
        email: cleanEmail,
        role: 'owner',
        active: true,
      })
      .onConflictDoNothing();

    return created;
  } catch (error) {
    console.error('Failed to create tenant workspace:', error);
    throw new Error('Failed to create store workspace.', { cause: error });
  }
}

export async function updateTenantCustomDomain(
  tenantId: string,
  customDomain: string,
  licensingMode?: string
) {
  try {
    const cleanDomain = customDomain.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
    const [updated] = await db
      .update(tenants)
      .set({
        customDomain: cleanDomain || null,
        domainVerified: Boolean(cleanDomain),
        licensingMode: licensingMode || undefined,
        updatedAt: new Date(),
      })
      .where(eq(tenants.id, tenantId))
      .returning();
    return updated;
  } catch (error) {
    console.error('Failed to update tenant custom domain:', error);
    throw new Error('Failed to update custom domain configuration.', { cause: error });
  }
}

export async function syncTenantCatalogProducts(
  tenantId: string,
  items: Array<{
    id?: string;
    sku: string;
    title: string;
    handle?: string;
    category?: string;
    collection?: string;
    brandMark?: string;
    priceBdt?: number;
    fobUsd?: number | null;
    stock?: number;
    vendorId?: string | null;
    branchCode?: string;
  }>
) {
  try {
    let upserted = 0;
    for (const item of items.slice(0, 200)) {
      if (!item.sku || !item.title) continue;
      const productId = item.id || `${tenantId}__${item.sku}`;
      await db
        .insert(products)
        .values({
          id: productId,
          tenantId,
          sku: item.sku.trim(),
          title: item.title.trim(),
          handle: sanitizeSlug(item.handle || item.title),
          category: item.category || 'General',
          collection: item.collection || 'Core',
          brandMark: item.brandMark || 'HANDS & HEAD',
          priceBdt: Math.max(0, Math.round(item.priceBdt || 0)),
          fobUsdMinor: Math.max(0, Math.round((item.fobUsd || 0) * 100)),
          vendorId: item.vendorId || null,
          status: 'active',
        })
        .onConflictDoUpdate({
          target: [products.tenantId, products.sku],
          set: {
            title: item.title.trim(),
            priceBdt: Math.max(0, Math.round(item.priceBdt || 0)),
            updatedAt: new Date(),
          },
        });

      const branchCode = item.branchCode || 'BD_D2C';
      await db
        .insert(branchStock)
        .values({
          tenantId,
          productId,
          sku: item.sku.trim(),
          branchCode,
          onHand: Math.max(0, Math.round(item.stock ?? 50)),
          reserved: 0,
          safetyStock: 5,
        })
        .onConflictDoNothing();

      upserted += 1;
    }
    return { syncedCount: upserted };
  } catch (error) {
    console.error('Catalog sync to Cloud SQL failed:', error);
    throw new Error('Failed to synchronize catalog stock.', { cause: error });
  }
}

export interface AcidCheckoutInput {
  tenantId: string;
  idempotencyKey: string;
  channel: 'storefront' | 'pos' | 'b2b' | 'marketplace';
  branchCode?: string;
  currency?: string;
  customerId?: string | null;
  customerName: string;
  customerPhone?: string;
  customerAddress?: string;
  paymentMethod: 'sslcommerz' | 'bkash' | 'nagad' | 'stripe' | 'cod' | 'cash' | 'card';
  paymentProviderMode?: 'live' | 'sandbox';
  markPaidImmediately?: boolean;
  gatewayRef?: string;
  trxId?: string;
  actorEmail?: string;
  posShiftId?: string;
  discountMinor?: number;
  shippingMinor?: number;
  lineItems: Array<{
    sku: string;
    title: string;
    qty: number;
    unitPriceMinor: number;
    vendorId?: string | null;
  }>;
}

export async function commitAcidOrderAndLedger(input: AcidCheckoutInput) {
  try {
    return await db.transaction(async (tx) => {
      // 1. Idempotency check (safe offline POS replay & duplicate checkout protection)
      const [existingOrder] = await tx
        .select()
        .from(orders)
        .where(and(eq(orders.tenantId, input.tenantId), eq(orders.idempotencyKey, input.idempotencyKey)));

      if (existingOrder) {
        return {
          deduplicated: true,
          order: existingOrder,
        };
      }

      const branchCode = input.branchCode || 'BD_D2C';
      const currency = input.currency || 'BDT';
      const orderId = cleanId('ord');
      const orderNumber = `${input.channel === 'pos' ? 'POS' : 'COS'}-${Date.now().toString().slice(-6)}`;

      let subtotalMinor = 0;
      const vendorTotals = new Map<string, number>();

      // 2. Lock stock rows & decrement or reserve atomically
      for (const li of input.lineItems) {
        const qty = Math.max(1, Math.round(li.qty || 1));
        const unitPrice = Math.max(0, Math.round(li.unitPriceMinor || 0));
        const lineSub = qty * unitPrice;
        subtotalMinor += lineSub;

        if (li.vendorId) {
          vendorTotals.set(li.vendorId, (vendorTotals.get(li.vendorId) || 0) + lineSub);
        }

        // Lock branch stock if tracked in SQL
        const lockedRows = await tx
          .select()
          .from(branchStock)
          .where(
            and(
              eq(branchStock.tenantId, input.tenantId),
              eq(branchStock.sku, li.sku),
              eq(branchStock.branchCode, branchCode)
            )
          )
          .for('update');

        if (lockedRows.length > 0) {
          const stockRow = lockedRows[0];
          const available = stockRow.onHand - stockRow.reserved;
          if (available < qty) {
            throw new Error(`INSUFFICIENT_STOCK:${li.sku}`);
          }

          if (input.markPaidImmediately || input.paymentMethod === 'cod' || input.channel === 'pos') {
            const nextQty = stockRow.onHand - qty;
            await tx
              .update(branchStock)
              .set({ onHand: nextQty, updatedAt: new Date() })
              .where(eq(branchStock.id, stockRow.id));

            await tx.insert(inventoryMovements).values({
              id: cleanId('mov'),
              tenantId: input.tenantId,
              productId: stockRow.productId,
              sku: li.sku,
              branchCode,
              delta: -qty,
              previousQty: stockRow.onHand,
              nextQty,
              reason: input.channel === 'pos' ? 'pos_sale' : 'order_commit',
              actorEmail: input.actorEmail || 'checkout',
              refId: orderId,
            });
          } else {
            await tx
              .update(branchStock)
              .set({ reserved: stockRow.reserved + qty, updatedAt: new Date() })
              .where(eq(branchStock.id, stockRow.id));

            await tx.insert(stockReservations).values({
              id: cleanId('res'),
              tenantId: input.tenantId,
              checkoutSessionId: orderId,
              productId: stockRow.productId,
              sku: li.sku,
              branchCode,
              qty,
              status: 'active',
              expiresAt: new Date(Date.now() + 15 * 60_000),
            });
          }
        }
      }

      const discountMinor = Math.max(0, Math.round(input.discountMinor || 0));
      const shippingMinor = Math.max(0, Math.round(input.shippingMinor || 0));
      const taxMinor = 0;
      const totalMinor = Math.max(0, subtotalMinor + shippingMinor + taxMinor - discountMinor);

      const isPaid = Boolean(input.markPaidImmediately || input.channel === 'pos');
      const paymentStatus = isPaid ? 'paid' : input.paymentMethod === 'cod' ? 'cod_pending' : 'pending';

      // 3. Insert Order
      const [createdOrder] = await tx
        .insert(orders)
        .values({
          id: orderId,
          tenantId: input.tenantId,
          orderNumber,
          customerId: input.customerId || null,
          customerName: input.customerName.trim() || 'Walk-in Patron',
          customerPhone: input.customerPhone?.trim() || null,
          customerAddress: input.customerAddress?.trim() || null,
          branchCode,
          channel: input.channel,
          currency,
          subtotalMinor,
          discountMinor,
          shippingMinor,
          taxMinor,
          totalMinor,
          paymentStatus,
          fulfillmentStatus: input.channel === 'pos' ? 'fulfilled' : 'unfulfilled',
          paymentMethod: input.paymentMethod,
          idempotencyKey: input.idempotencyKey,
          lineItemsJson: input.lineItems,
        })
        .returning();

      // 4. Insert Payment Transaction
      await tx.insert(paymentTransactions).values({
        id: cleanId('pay'),
        tenantId: input.tenantId,
        orderId,
        provider: input.paymentMethod === 'cash' || input.paymentMethod === 'card' ? 'cod' : input.paymentMethod,
        mode: input.paymentProviderMode || 'sandbox',
        status: isPaid ? 'paid' : 'initiated',
        amountMinor: totalMinor,
        currency,
        gatewayRef: input.gatewayRef || orderNumber,
        trxId: input.trxId || null,
        rawVerified: isPaid,
      });

      // 5. Double-entry balanced ledger commit (when paid or COD committed)
      if (isPaid || input.paymentMethod === 'cod') {
        const debitAccCode = input.paymentMethod === 'cod' ? 'COURIER_COD' : 'CASH_CLEARING';
        const txGroupId = cleanId('ltx');
        const accounts = await tx
          .select()
          .from(ledgerAccounts)
          .where(eq(ledgerAccounts.tenantId, input.tenantId));
        const accMap = new Map(accounts.map((a) => [a.code, a.id]));

        const debitAccId = accMap.get(debitAccCode);
        const revAccId = accMap.get('MERCHANT_REVENUE');
        const feeAccId = accMap.get('PLATFORM_FEE');
        const vendorPayAccId = accMap.get('VENDOR_PAYABLE');

        if (debitAccId && revAccId) {
          // Debit Asset (Cash / Courier COD)
          await tx.insert(ledgerEntries).values({
            id: cleanId('le'),
            tenantId: input.tenantId,
            txGroupId,
            accountId: debitAccId,
            orderId,
            debitMinor: totalMinor,
            creditMinor: 0,
            currency,
            refType: input.channel === 'pos' ? 'pos_sale' : 'order_settlement',
            refId: orderId,
            memo: `${orderNumber} (${input.paymentMethod})`,
          });

          let allocatedMinor = 0;
          // Vendor splits if marketplace SKUs exist
          if (vendorPayAccId && feeAccId && vendorTotals.size > 0) {
            for (const [vendorId, vSub] of vendorTotals.entries()) {
              const [vendor] = await tx
                .select()
                .from(marketplaceVendors)
                .where(and(eq(marketplaceVendors.tenantId, input.tenantId), eq(marketplaceVendors.id, vendorId)));
              if (vendor) {
                const commPct = Number(vendor.commissionPct || 12) / 100;
                const feeMinor = Math.round(vSub * commPct);
                const vendorNetMinor = Math.max(0, vSub - feeMinor);
                allocatedMinor += feeMinor + vendorNetMinor;

                await tx.insert(ledgerEntries).values({
                  id: cleanId('le'),
                  tenantId: input.tenantId,
                  txGroupId,
                  accountId: feeAccId,
                  orderId,
                  debitMinor: 0,
                  creditMinor: feeMinor,
                  currency,
                  refType: 'vendor_split',
                  refId: vendorId,
                  memo: `Marketplace commission ${vendor.commissionPct}% (${vendor.storeName})`,
                });
                await tx.insert(ledgerEntries).values({
                  id: cleanId('le'),
                  tenantId: input.tenantId,
                  txGroupId,
                  accountId: vendorPayAccId,
                  orderId,
                  debitMinor: 0,
                  creditMinor: vendorNetMinor,
                  currency,
                  refType: 'vendor_split',
                  refId: vendorId,
                  memo: `Net vendor payable (${vendor.storeName})`,
                });
                await tx
                  .update(marketplaceVendors)
                  .set({
                    payoutBalanceMinor: sql`${marketplaceVendors.payoutBalanceMinor} + ${vendorNetMinor}`,
                    updatedAt: new Date(),
                  })
                  .where(eq(marketplaceVendors.id, vendorId));
              }
            }
          }

          const remainingRevenueMinor = Math.max(0, totalMinor - allocatedMinor);
          if (remainingRevenueMinor > 0) {
            await tx.insert(ledgerEntries).values({
              id: cleanId('le'),
              tenantId: input.tenantId,
              txGroupId,
              accountId: revAccId,
              orderId,
              debitMinor: 0,
              creditMinor: remainingRevenueMinor,
              currency,
              refType: input.channel === 'pos' ? 'pos_sale' : 'order_settlement',
              refId: orderId,
              memo: `Merchant revenue (${orderNumber})`,
            });
          }
        }
      }

      // 6. Update POS Shift totals if open shift provided
      if (input.channel === 'pos' && input.posShiftId) {
        const isCash = input.paymentMethod === 'cash';
        await tx
          .update(posShifts)
          .set({
            salesCount: sql`${posShifts.salesCount} + 1`,
            cashTotalMinor: isCash ? sql`${posShifts.cashTotalMinor} + ${totalMinor}` : posShifts.cashTotalMinor,
            digitalTotalMinor: !isCash ? sql`${posShifts.digitalTotalMinor} + ${totalMinor}` : posShifts.digitalTotalMinor,
          })
          .where(and(eq(posShifts.id, input.posShiftId), eq(posShifts.tenantId, input.tenantId)));
      }

      return {
        deduplicated: false,
        order: createdOrder,
      };
    });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('INSUFFICIENT_STOCK:')) {
      throw error;
    }
    console.error('ACID checkout transaction failed:', error);
    throw new Error('Order checkout transaction failed.', { cause: error });
  }
}

export async function settleOrderFromWebhook(params: {
  provider: string;
  eventId: string;
  tenantId: string;
  orderId: string;
  trxId: string;
  signatureVerified: boolean;
  payload: Record<string, unknown>;
}) {
  try {
    return await db.transaction(async (tx) => {
      const existingHook = await tx
        .select()
        .from(webhookInbox)
        .where(and(eq(webhookInbox.provider, params.provider), eq(webhookInbox.eventId, params.eventId)));

      if (existingHook.length > 0) {
        return { duplicate: true, status: 'already_processed' };
      }

      await tx.insert(webhookInbox).values({
        id: cleanId('wh'),
        provider: params.provider,
        eventId: params.eventId,
        tenantId: params.tenantId,
        signatureVerified: params.signatureVerified,
        status: 'processed',
        payloadJson: params.payload,
        processedAt: new Date(),
      });

      const [order] = await tx
        .select()
        .from(orders)
        .where(and(eq(orders.id, params.orderId), eq(orders.tenantId, params.tenantId)));

      if (!order) {
        return { duplicate: false, status: 'order_not_found' };
      }

      if (order.paymentStatus !== 'paid') {
        await tx
          .update(orders)
          .set({ paymentStatus: 'paid', updatedAt: new Date() })
          .where(eq(orders.id, order.id));

        await tx
          .update(paymentTransactions)
          .set({
            status: 'paid',
            trxId: params.trxId,
            rawVerified: params.signatureVerified,
            updatedAt: new Date(),
          })
          .where(eq(paymentTransactions.orderId, order.id));

        // Convert active stock reservations to committed deductions
        const resRows = await tx
          .select()
          .from(stockReservations)
          .where(and(eq(stockReservations.checkoutSessionId, order.id), eq(stockReservations.status, 'active')));

        for (const r of resRows) {
          await tx
            .update(stockReservations)
            .set({ status: 'committed' })
            .where(eq(stockReservations.id, r.id));

          const [st] = await tx
            .select()
            .from(branchStock)
            .where(
              and(
                eq(branchStock.tenantId, params.tenantId),
                eq(branchStock.sku, r.sku),
                eq(branchStock.branchCode, r.branchCode)
              )
            );
          if (st) {
            const nextQty = Math.max(0, st.onHand - r.qty);
            await tx
              .update(branchStock)
              .set({
                onHand: nextQty,
                reserved: Math.max(0, st.reserved - r.qty),
                updatedAt: new Date(),
              })
              .where(eq(branchStock.id, st.id));
          }
        }

        // Write balanced double-entry ledger entries if not already recorded
        const existingLedger = await tx
          .select()
          .from(ledgerEntries)
          .where(eq(ledgerEntries.orderId, order.id));

        if (existingLedger.length === 0) {
          const accounts = await tx
            .select()
            .from(ledgerAccounts)
            .where(eq(ledgerAccounts.tenantId, params.tenantId));
          const accMap = new Map(accounts.map((a) => [a.code, a.id]));
          const cashId = accMap.get('CASH_CLEARING');
          const revId = accMap.get('MERCHANT_REVENUE');
          if (cashId && revId) {
            const txGroupId = cleanId('ltx');
            await tx.insert(ledgerEntries).values([
              {
                id: cleanId('le'),
                tenantId: params.tenantId,
                txGroupId,
                accountId: cashId,
                orderId: order.id,
                debitMinor: order.totalMinor,
                creditMinor: 0,
                currency: order.currency,
                refType: 'webhook_settlement',
                refId: params.eventId,
                memo: `${params.provider} verified (${params.trxId})`,
              },
              {
                id: cleanId('le'),
                tenantId: params.tenantId,
                txGroupId,
                accountId: revId,
                orderId: order.id,
                debitMinor: 0,
                creditMinor: order.totalMinor,
                currency: order.currency,
                refType: 'webhook_settlement',
                refId: params.eventId,
                memo: `${order.orderNumber} settled`,
              },
            ]);
          }
        }
      }

      return { duplicate: false, status: 'settled', orderId: order.id };
    });
  } catch (error) {
    console.error('Webhook settlement failed:', error);
    throw new Error('Failed to process payment webhook settlement.', { cause: error });
  }
}

export async function getCommerceOverview(tenantId: string) {
  try {
    await ensureTenantChartAndBranches(tenantId);
    const [
      orderRows,
      shipmentRows,
      accountRows,
      ledgerRows,
      branchRows,
      gatewayRows,
      vendorRows,
      activeShifts,
      syncEvents,
      creativeRows,
      rfqRows,
      barcodeRows,
    ] = await Promise.all([
      db.select().from(orders).where(eq(orders.tenantId, tenantId)).orderBy(desc(orders.createdAt)).limit(25),
      db
        .select()
        .from(courierShipments)
        .where(eq(courierShipments.tenantId, tenantId))
        .orderBy(desc(courierShipments.createdAt))
        .limit(25),
      db.select().from(ledgerAccounts).where(eq(ledgerAccounts.tenantId, tenantId)),
      db
        .select()
        .from(ledgerEntries)
        .where(eq(ledgerEntries.tenantId, tenantId))
        .orderBy(desc(ledgerEntries.createdAt))
        .limit(40),
      db.select().from(branches).where(eq(branches.tenantId, tenantId)),
      db.select().from(tenantGatewayConfigs).where(eq(tenantGatewayConfigs.tenantId, tenantId)),
      db
        .select()
        .from(marketplaceVendors)
        .where(eq(marketplaceVendors.tenantId, tenantId))
        .orderBy(desc(marketplaceVendors.createdAt)),
      db
        .select()
        .from(posShifts)
        .where(and(eq(posShifts.tenantId, tenantId), eq(posShifts.status, 'open')))
        .orderBy(desc(posShifts.openedAt))
        .limit(5),
      db
        .select()
        .from(syncOutboxEvents)
        .where(eq(syncOutboxEvents.tenantId, tenantId))
        .orderBy(desc(syncOutboxEvents.createdAt))
        .limit(30),
      db
        .select()
        .from(creativeAssets)
        .where(eq(creativeAssets.tenantId, tenantId))
        .orderBy(desc(creativeAssets.createdAt))
        .limit(30),
      db
        .select()
        .from(b2bRfqThreads)
        .where(eq(b2bRfqThreads.tenantId, tenantId))
        .orderBy(desc(b2bRfqThreads.updatedAt))
        .limit(30),
      db
        .select()
        .from(branchBarcodes)
        .where(eq(branchBarcodes.tenantId, tenantId))
        .orderBy(desc(branchBarcodes.updatedAt))
        .limit(50),
    ]);

    const totalDebit = ledgerRows.reduce((s, r) => s + Number(r.debitMinor || 0), 0);
    const totalCredit = ledgerRows.reduce((s, r) => s + Number(r.creditMinor || 0), 0);
    const totalOrdersRevenue = orderRows.reduce((s, o) => s + Number(o.totalMinor || 0), 0);

    const normalizedLedgerEntries = ledgerRows.map((r) => ({
      ...r,
      referenceType: r.refType,
      referenceId: r.refId,
    }));

    const normalizedVendors = vendorRows.map((v) => ({
      ...v,
      commissionPct: Number(v.commissionPct),
      balanceMinor: Number(v.payoutBalanceMinor || 0),
    }));

    const normalizedShifts = activeShifts.map((s) => ({
      ...s,
      cashSalesMinor: Number(s.cashTotalMinor || 0),
      cardMfsSalesMinor: Number(s.digitalTotalMinor || 0),
    }));

    return {
      orders: orderRows,
      shipments: shipmentRows,
      couriers: shipmentRows,
      ledgerAccounts: accountRows,
      ledgerEntries: normalizedLedgerEntries,
      ledgerTotals: {
        debitMinor: totalDebit,
        creditMinor: totalCredit,
        balanced: totalDebit === totalCredit,
      },
      ledgerBalanced: totalDebit === totalCredit,
      totalDebitMinor: totalDebit,
      totalCreditMinor: totalCredit,
      totalOrdersRevenueMinor: totalOrdersRevenue,
      branches: branchRows,
      gateways: gatewayRows,
      gatewayConfigs: gatewayRows,
      vendors: normalizedVendors,
      openShifts: normalizedShifts,
      syncEvents,
      creativeAssets: creativeRows,
      b2bRfqs: rfqRows,
      barcodes: barcodeRows,
    };
  } catch (error) {
    console.error('Failed to load commerce overview:', error);
    throw new Error('Failed to load relational commerce overview.', { cause: error });
  }
}

export async function recordCourierShipment(input: {
  tenantId: string;
  orderId: string;
  provider: string;
  mode: 'live' | 'sandbox';
  consignmentId: string;
  trackingCode: string;
  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
  destinationCountry: string;
  chargeMinor: number;
  codAmountMinor: number;
  currency: string;
  customsHsCodesJson?: Array<Record<string, unknown>>;
  labelUrl?: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      const [shipment] = await tx
        .insert(courierShipments)
        .values({
          id: cleanId('shp'),
          tenantId: input.tenantId,
          orderId: input.orderId,
          provider: input.provider,
          mode: input.mode,
          consignmentId: input.consignmentId,
          trackingCode: input.trackingCode,
          recipientName: input.recipientName,
          recipientPhone: input.recipientPhone,
          recipientAddress: input.recipientAddress,
          destinationCountry: input.destinationCountry,
          chargeMinor: input.chargeMinor,
          codAmountMinor: input.codAmountMinor,
          currency: input.currency,
          status: 'booked',
          customsHsCodesJson: input.customsHsCodesJson || [],
          labelUrl: input.labelUrl || null,
        })
        .returning();

      await tx
        .update(orders)
        .set({
          courierProvider: input.provider,
          trackingCode: input.trackingCode,
          fulfillmentStatus: 'dispatched',
          updatedAt: new Date(),
        })
        .where(and(eq(orders.id, input.orderId), eq(orders.tenantId, input.tenantId)));

      return shipment;
    });
  } catch (error) {
    console.error('Failed to persist courier shipment:', error);
    throw new Error('Failed to persist courier consignment.', { cause: error });
  }
}

export async function openPosShiftRecord(
  tenantId: string,
  cashierUid: string,
  cashierEmail: string,
  branchCode: string,
  registerName: string,
  openingCashMinor: number
) {
  try {
    const [created] = await db
      .insert(posShifts)
      .values({
        id: cleanId('shift'),
        tenantId,
        branchCode: branchCode || 'BD_D2C',
        registerName: registerName || 'Dhaka Flagship Counter 01',
        cashierUid,
        cashierEmail,
        openingCashMinor: Math.max(0, Math.round(openingCashMinor || 0)),
        status: 'open',
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Failed to open POS shift:', error);
    throw new Error('Failed to open POS register shift.', { cause: error });
  }
}

export async function closePosShiftRecord(
  tenantId: string,
  shiftId: string,
  closingCashMinor: number
) {
  try {
    const [closed] = await db
      .update(posShifts)
      .set({
        closingCashMinor: Math.max(0, Math.round(closingCashMinor || 0)),
        status: 'closed',
        closedAt: new Date(),
      })
      .where(and(eq(posShifts.id, shiftId), eq(posShifts.tenantId, tenantId)))
      .returning();
    return closed;
  } catch (error) {
    console.error('Failed to close POS shift:', error);
    throw new Error('Failed to close POS register shift.', { cause: error });
  }
}

export async function createMarketplaceVendorRecord(
  tenantId: string,
  input: { storeName: string; email: string; commissionPct?: number }
) {
  try {
    const slug = sanitizeSlug(input.storeName);
    const [vendor] = await db
      .insert(marketplaceVendors)
      .values({
        id: cleanId('vnd'),
        tenantId,
        email: input.email.trim().toLowerCase(),
        storeName: input.storeName.trim(),
        slug,
        commissionPct: String(Math.min(50, Math.max(0, Number(input.commissionPct ?? 12))).toFixed(2)),
        status: 'approved',
        payoutBalanceMinor: 0,
      })
      .returning();
    return vendor;
  } catch (error) {
    console.error('Failed to create marketplace vendor:', error);
    throw new Error('Failed to onboard marketplace vendor.', { cause: error });
  }
}

export async function executeVendorPayoutRecord(
  tenantId: string,
  vendorId: string,
  amountMinor: number
) {
  try {
    return await db.transaction(async (tx) => {
      const [vendor] = await tx
        .select()
        .from(marketplaceVendors)
        .where(and(eq(marketplaceVendors.id, vendorId), eq(marketplaceVendors.tenantId, tenantId)))
        .for('update');

      if (!vendor) throw new Error('VENDOR_NOT_FOUND');
      const payoutMinor = Math.min(Number(vendor.payoutBalanceMinor || 0), Math.max(0, Math.round(amountMinor)));
      if (payoutMinor <= 0) throw new Error('INSUFFICIENT_VENDOR_BALANCE');

      const reference = `PAYOUT-${Date.now().toString().slice(-6)}`;
      const [payout] = await tx
        .insert(vendorPayouts)
        .values({
          id: cleanId('vpo'),
          tenantId,
          vendorId,
          amountMinor: payoutMinor,
          currency: 'BDT',
          status: 'completed',
          reference,
        })
        .returning();

      await tx
        .update(marketplaceVendors)
        .set({
          payoutBalanceMinor: Number(vendor.payoutBalanceMinor) - payoutMinor,
          updatedAt: new Date(),
        })
        .where(eq(marketplaceVendors.id, vendorId));

      return payout;
    });
  } catch (error) {
    if (error instanceof Error && (error.message === 'VENDOR_NOT_FOUND' || error.message === 'INSUFFICIENT_VENDOR_BALANCE')) {
      throw error;
    }
    console.error('Failed to process vendor payout:', error);
    throw new Error('Failed to settle marketplace vendor payout.', { cause: error });
  }
}

export async function upsertTenantGatewayConfig(
  tenantId: string,
  input: {
    category: 'payment' | 'courier' | 'domain' | 'license';
    provider: string;
    mode: 'live' | 'sandbox';
    enabled: boolean;
    publicConfigJson: Record<string, unknown>;
    hasCredentials?: boolean;
  }
) {
  try {
    const id = `${tenantId}__${input.provider}`;
    const [row] = await db
      .insert(tenantGatewayConfigs)
      .values({
        id,
        tenantId,
        category: input.category,
        provider: input.provider,
        mode: input.mode,
        enabled: input.enabled,
        publicConfigJson: input.publicConfigJson || {},
        hasCredentials: Boolean(input.hasCredentials),
      })
      .onConflictDoUpdate({
        target: [tenantGatewayConfigs.tenantId, tenantGatewayConfigs.provider],
        set: {
          mode: input.mode,
          enabled: input.enabled,
          publicConfigJson: input.publicConfigJson || {},
          hasCredentials: input.hasCredentials ?? undefined,
          updatedAt: new Date(),
        },
      })
      .returning();
    return row;
  } catch (error) {
    console.error('Failed to save gateway configuration:', error);
    throw new Error('Failed to save gateway configuration.', { cause: error });
  }
}

export async function resolvePublicStorefrontByHostOrSlug(host: string, slug?: string) {
  try {
    const cleanHost = host.split(':')[0].toLowerCase().trim();
    let tenant = null;

    if (slug) {
      const [bySlug] = await db.select().from(tenants).where(eq(tenants.slug, slug));
      tenant = bySlug || null;
    }
    if (!tenant && cleanHost) {
      const [byDomain] = await db.select().from(tenants).where(eq(tenants.customDomain, cleanHost));
      tenant = byDomain || null;
    }
    if (!tenant) {
      const [flagship] = await db.select().from(tenants).where(eq(tenants.id, 'hh-flagship'));
      tenant = flagship || null;
    }
    if (!tenant) return null;

    const [storeProducts, storeBranches, publicGateways] = await Promise.all([
      db.select().from(products).where(and(eq(products.tenantId, tenant.id), eq(products.archived, false))),
      db.select().from(branches).where(eq(branches.tenantId, tenant.id)),
      db.select().from(tenantGatewayConfigs).where(eq(tenantGatewayConfigs.tenantId, tenant.id)),
    ]);

    return {
      tenant: {
        id: tenant.id,
        name: tenant.name,
        slug: tenant.slug,
        customDomain: tenant.customDomain,
        domainVerified: tenant.domainVerified,
        licensingMode: tenant.licensingMode,
        planId: tenant.planId,
        defaultCurrency: tenant.defaultCurrency,
        defaultLocale: tenant.defaultLocale,
      },
      branches: storeBranches,
      products: storeProducts.map((p) => ({
        ...p,
        priceMinor: p.priceBdt,
        fobUsdCents: p.fobUsdMinor,
      })),
      enabledGateways: publicGateways
        .filter((g) => g.enabled)
        .map((g) => ({ category: g.category, provider: g.provider, mode: g.mode })),
    };
  } catch (error) {
    console.error('Failed to resolve public storefront:', error);
    throw new Error('Failed to resolve storefront workspace.', { cause: error });
  }
}

// ============================================================================
// NEXT-LEVEL SERVICES: BARCODES, 3-TIER SYNC HUB, CREATIVE STUDIO & B2B RFQ
// ============================================================================

export async function listBranchBarcodes(tenantId: string) {
  await ensureTenantChartAndBranches(tenantId);
  return db
    .select()
    .from(branchBarcodes)
    .where(eq(branchBarcodes.tenantId, tenantId))
    .orderBy(desc(branchBarcodes.updatedAt))
    .limit(200);
}

export async function upsertBranchBarcodeRecord(input: {
  tenantId: string;
  barcode: string;
  productId: string;
  sku: string;
  branchCode: string;
  labelFormat?: string;
  actorEmail?: string;
}) {
  await ensureTenantChartAndBranches(input.tenantId);
  const cleanCode = input.barcode.trim();
  const branchCode = input.branchCode || 'BD_D2C';
  const id = `${input.tenantId}__${branchCode}__${cleanCode}`.slice(0, 120);
  const [row] = await db
    .insert(branchBarcodes)
    .values({
      id,
      tenantId: input.tenantId,
      barcode: cleanCode,
      productId: input.productId,
      sku: input.sku,
      branchCode,
      labelFormat: input.labelFormat || 'EAN13',
      updatedByEmail: input.actorEmail || null,
    })
    .onConflictDoUpdate({
      target: [branchBarcodes.tenantId, branchBarcodes.barcode, branchBarcodes.branchCode],
      set: {
        productId: input.productId,
        sku: input.sku,
        labelFormat: input.labelFormat || 'EAN13',
        updatedByEmail: input.actorEmail || null,
        updatedAt: new Date(),
      },
    })
    .returning();
  return row;
}

export async function scanBarcodeAndAdjustStock(input: {
  tenantId: string;
  codeOrSku: string;
  branchCode: string;
  delta?: number;
  reason?: string;
  actorEmail?: string;
}) {
  await ensureTenantChartAndBranches(input.tenantId);
  const cleanCode = input.codeOrSku.trim();
  const branchCode = input.branchCode || 'BD_D2C';
  const delta = Math.round(Number(input.delta ?? 0));

  // Look up by registered barcode first, then by SKU
  const [mapped] = await db
    .select()
    .from(branchBarcodes)
    .where(and(eq(branchBarcodes.tenantId, input.tenantId), eq(branchBarcodes.barcode, cleanCode)))
    .limit(1);

  const skuToMatch = mapped?.sku || cleanCode;
  const [prod] = await db
    .select()
    .from(products)
    .where(and(eq(products.tenantId, input.tenantId), eq(products.sku, skuToMatch)))
    .limit(1);

  const resolvedSku = prod?.sku || skuToMatch;
  const resolvedProductId = prod?.id || mapped?.productId || `prod_${resolvedSku}`;

  let stockRow = null;
  let movement = null;

  if (delta !== 0) {
    const out = await db.transaction(async (tx) => {
      const [existingStock] = await tx
        .select()
        .from(branchStock)
        .where(
          and(
            eq(branchStock.tenantId, input.tenantId),
            eq(branchStock.sku, resolvedSku),
            eq(branchStock.branchCode, branchCode)
          )
        )
        .for('update');

      const prevQty = existingStock?.onHand ?? 20;
      const nextQty = Math.max(0, prevQty + delta);

      if (existingStock) {
        const [updated] = await tx
          .update(branchStock)
          .set({ onHand: nextQty, updatedAt: new Date() })
          .where(eq(branchStock.id, existingStock.id))
          .returning();
        stockRow = updated;
      } else if (prod) {
        const [inserted] = await tx
          .insert(branchStock)
          .values({
            tenantId: input.tenantId,
            productId: prod.id,
            sku: resolvedSku,
            branchCode,
            onHand: nextQty,
            reserved: 0,
            safetyStock: 5,
          })
          .returning();
        stockRow = inserted;
      }

      const [mv] = await tx
        .insert(inventoryMovements)
        .values({
          id: cleanId('mv'),
          tenantId: input.tenantId,
          productId: resolvedProductId,
          sku: resolvedSku,
          branchCode,
          delta,
          previousQty: prevQty,
          nextQty,
          reason: input.reason || 'POS Barcode Scan Adjustment',
          actorEmail: input.actorEmail || null,
          refId: cleanCode,
        })
        .returning();

      return { stockRow, mv };
    });
    stockRow = out.stockRow;
    movement = out.mv;
  } else {
    const [existingStock] = await db
      .select()
      .from(branchStock)
      .where(
        and(
          eq(branchStock.tenantId, input.tenantId),
          eq(branchStock.sku, resolvedSku),
          eq(branchStock.branchCode, branchCode)
        )
      )
      .limit(1);
    stockRow = existingStock || null;
  }

  return {
    matched: Boolean(mapped || prod),
    barcode: mapped || null,
    product: prod || null,
    sku: resolvedSku,
    branchCode,
    branchStock: stockRow,
    movement,
  };
}

export async function recordSyncOutboxEvent(input: {
  tenantId: string;
  entityType: string;
  entityId: string;
  sourceTier: 'vault' | 'firestore' | 'sql' | 'pos';
  operation: string;
  payloadJson?: Record<string, unknown>;
  conflictDiffJson?: Record<string, unknown> | null;
  status?: 'pending' | 'synced' | 'conflict' | 'replayed';
  actorEmail?: string;
}) {
  await ensureTenantChartAndBranches(input.tenantId);
  const [created] = await db
    .insert(syncOutboxEvents)
    .values({
      id: cleanId('sync'),
      tenantId: input.tenantId,
      entityType: input.entityType,
      entityId: input.entityId,
      sourceTier: input.sourceTier,
      operation: input.operation,
      payloadJson: input.payloadJson || {},
      conflictDiffJson: input.conflictDiffJson ?? null,
      status: input.status || 'synced',
      actorEmail: input.actorEmail || null,
    })
    .returning();
  return created;
}

export async function getSyncStatusSummary(tenantId: string) {
  await ensureTenantChartAndBranches(tenantId);
  const [events, orderCountRows, productCountRows, rfqCountRows, creativeCountRows] = await Promise.all([
    db
      .select()
      .from(syncOutboxEvents)
      .where(eq(syncOutboxEvents.tenantId, tenantId))
      .orderBy(desc(syncOutboxEvents.createdAt))
      .limit(60),
    db.select({ c: sql<number>`count(*)::int` }).from(orders).where(eq(orders.tenantId, tenantId)),
    db.select({ c: sql<number>`count(*)::int` }).from(products).where(eq(products.tenantId, tenantId)),
    db.select({ c: sql<number>`count(*)::int` }).from(b2bRfqThreads).where(eq(b2bRfqThreads.tenantId, tenantId)),
    db.select({ c: sql<number>`count(*)::int` }).from(creativeAssets).where(eq(creativeAssets.tenantId, tenantId)),
  ]);

  const pendingCount = events.filter((e) => e.status === 'pending').length;
  const conflictCount = events.filter((e) => e.status === 'conflict').length;

  return {
    tenantId,
    sqlConnected: true,
    counts: {
      orders: orderCountRows[0]?.c ?? 0,
      products: productCountRows[0]?.c ?? 0,
      rfqs: rfqCountRows[0]?.c ?? 0,
      creativeAssets: creativeCountRows[0]?.c ?? 0,
    },
    pendingCount,
    conflictCount,
    events,
  };
}

export async function reconcileSyncEventRecord(
  tenantId: string,
  eventId: string,
  resolution: 'keep_sql' | 'keep_vault' | 'replay_outbox',
  actorEmail?: string
) {
  const nextStatus = resolution === 'replay_outbox' ? 'replayed' : 'synced';
  const [updated] = await db
    .update(syncOutboxEvents)
    .set({
      status: nextStatus,
      resolution,
      actorEmail: actorEmail || undefined,
      updatedAt: new Date(),
    })
    .where(and(eq(syncOutboxEvents.id, eventId), eq(syncOutboxEvents.tenantId, tenantId)))
    .returning();
  return updated || null;
}

export async function listCreativeAssetRecords(tenantId: string, brandLine?: string) {
  await ensureTenantChartAndBranches(tenantId);
  if (brandLine && brandLine !== 'ALL') {
    return db
      .select()
      .from(creativeAssets)
      .where(and(eq(creativeAssets.tenantId, tenantId), eq(creativeAssets.brandLine, brandLine)))
      .orderBy(desc(creativeAssets.createdAt))
      .limit(80);
  }
  return db
    .select()
    .from(creativeAssets)
    .where(eq(creativeAssets.tenantId, tenantId))
    .orderBy(desc(creativeAssets.createdAt))
    .limit(80);
}

export async function createCreativeAssetRecord(input: {
  tenantId: string;
  sku?: string | null;
  brandLine: 'HANDS & HEAD' | 'RAWx' | 'Arutemika';
  arutemikaIsolated: boolean;
  assetKind: string;
  modelUsed: string;
  titleEn: string;
  titleBn: string;
  copyEn?: string | null;
  copyBn?: string | null;
  mediaUrl: string;
  mimeType: string;
  aspectRatio: string;
  actorEmail?: string;
  metadataJson?: Record<string, unknown>;
}) {
  await ensureTenantChartAndBranches(input.tenantId);
  const [created] = await db
    .insert(creativeAssets)
    .values({
      id: cleanId('crv'),
      tenantId: input.tenantId,
      sku: input.sku || null,
      brandLine: input.brandLine,
      arutemikaIsolated: input.brandLine === 'Arutemika' ? true : input.arutemikaIsolated,
      assetKind: input.assetKind,
      modelUsed: input.modelUsed,
      titleEn: input.titleEn,
      titleBn: input.titleBn,
      copyEn: input.copyEn || null,
      copyBn: input.copyBn || null,
      mediaUrl: input.mediaUrl,
      mimeType: input.mimeType,
      aspectRatio: input.aspectRatio,
      status: 'generated',
      actorEmail: input.actorEmail || null,
      metadataJson: input.metadataJson || {},
    })
    .returning();
  return created;
}

export async function updateCreativeAssetPublishState(
  tenantId: string,
  assetId: string,
  status: 'published' | 'reverted',
  publishedSectionId?: string | null,
  publishedCollectionId?: string | null
) {
  const [updated] = await db
    .update(creativeAssets)
    .set({
      status,
      publishedSectionId: publishedSectionId ?? null,
      publishedCollectionId: publishedCollectionId ?? null,
      updatedAt: new Date(),
    })
    .where(and(eq(creativeAssets.id, assetId), eq(creativeAssets.tenantId, tenantId)))
    .returning();
  return updated || null;
}

export async function listB2bRfqThreadRecords(tenantId: string) {
  await ensureTenantChartAndBranches(tenantId);
  return db
    .select()
    .from(b2bRfqThreads)
    .where(eq(b2bRfqThreads.tenantId, tenantId))
    .orderBy(desc(b2bRfqThreads.updatedAt))
    .limit(100);
}

export async function createB2bRfqThreadRecord(input: {
  tenantId: string;
  supplierId: string;
  supplierName: string;
  buyerCompany: string;
  buyerEmail: string;
  brandLine: 'HANDS & HEAD' | 'RAWx' | 'Arutemika';
  arutemikaIsolated: boolean;
  sku: string;
  quantity: number;
  currency: 'USD' | 'EUR' | 'GBP' | 'JPY';
  targetUnitPriceMinor: number;
  incoterm: string;
  complianceTags: string[];
  briefEn: string;
  briefBn: string;
}) {
  await ensureTenantChartAndBranches(input.tenantId);
  const rfqCode = `RFQ-${Date.now().toString().slice(-6)}`;
  const initialMessage = {
    id: cleanId('msg'),
    sender: 'buyer',
    actor: input.buyerEmail,
    unitPriceMinor: input.targetUnitPriceMinor,
    currency: input.currency,
    textEn: input.briefEn,
    textBn: input.briefBn,
    createdAt: new Date().toISOString(),
  };

  const [created] = await db
    .insert(b2bRfqThreads)
    .values({
      id: cleanId('rfq'),
      tenantId: input.tenantId,
      rfqCode,
      supplierId: input.supplierId,
      supplierName: input.supplierName,
      buyerCompany: input.buyerCompany,
      buyerEmail: input.buyerEmail,
      brandLine: input.brandLine,
      arutemikaIsolated: input.brandLine === 'Arutemika' ? true : input.arutemikaIsolated,
      sku: input.sku,
      quantity: Math.max(1, Math.round(input.quantity)),
      currency: input.currency,
      targetUnitPriceMinor: Math.max(0, Math.round(input.targetUnitPriceMinor)),
      quotedUnitPriceMinor: Math.max(0, Math.round(input.targetUnitPriceMinor)),
      incoterm: input.incoterm || 'FOB Dhaka',
      complianceTagsJson: input.complianceTags,
      briefEn: input.briefEn,
      briefBn: input.briefBn,
      messagesJson: [initialMessage],
      status: 'dispatched',
    })
    .returning();
  return created;
}

export async function appendB2bRfqReplyRecord(input: {
  tenantId: string;
  rfqId: string;
  sender: 'buyer' | 'factory';
  actor: string;
  quotedUnitPriceMinor?: number;
  textEn: string;
  textBn: string;
  nextStatus?: 'counter_offer' | 'accepted';
}) {
  const [existing] = await db
    .select()
    .from(b2bRfqThreads)
    .where(and(eq(b2bRfqThreads.id, input.rfqId), eq(b2bRfqThreads.tenantId, input.tenantId)))
    .limit(1);
  if (!existing) throw new Error('RFQ_NOT_FOUND');

  const msg = {
    id: cleanId('msg'),
    sender: input.sender,
    actor: input.actor,
    unitPriceMinor: input.quotedUnitPriceMinor ?? existing.quotedUnitPriceMinor,
    currency: existing.currency,
    textEn: input.textEn,
    textBn: input.textBn,
    createdAt: new Date().toISOString(),
  };

  const nextMessages = [...(existing.messagesJson || []), msg];
  const [updated] = await db
    .update(b2bRfqThreads)
    .set({
      messagesJson: nextMessages,
      quotedUnitPriceMinor: input.quotedUnitPriceMinor ?? existing.quotedUnitPriceMinor,
      status: input.nextStatus || (input.sender === 'factory' ? 'counter_offer' : existing.status),
      updatedAt: new Date(),
    })
    .where(eq(b2bRfqThreads.id, existing.id))
    .returning();
  return updated;
}

export async function convertB2bRfqToPoRecord(
  tenantId: string,
  rfqId: string,
  actorEmail: string
) {
  const [rfq] = await db
    .select()
    .from(b2bRfqThreads)
    .where(and(eq(b2bRfqThreads.id, rfqId), eq(b2bRfqThreads.tenantId, tenantId)))
    .limit(1);
  if (!rfq) throw new Error('RFQ_NOT_FOUND');

  const unitPriceMinor = Number(rfq.quotedUnitPriceMinor || rfq.targetUnitPriceMinor || 1450);
  const branchCode = rfq.currency === 'JPY' ? 'JP_EXPORT' : 'EU_WHOLESALE';

  const committed = await commitAcidOrderAndLedger({
    tenantId,
    idempotencyKey: `po_${rfq.id}`,
    channel: 'b2b',
    branchCode,
    currency: rfq.currency,
    customerId: null,
    customerName: `${rfq.buyerCompany} · PO (${rfq.rfqCode})`,
    customerAddress: `${rfq.incoterm} · Factory: ${rfq.supplierName}`,
    paymentMethod: 'stripe',
    markPaidImmediately: false,
    lineItems: [
      {
        sku: rfq.sku,
        title: `${rfq.brandLine} · ${rfq.sku} (${rfq.supplierName})`,
        qty: rfq.quantity,
        unitPriceMinor,
      },
    ],
    actorEmail,
  });

  const [updatedRfq] = await db
    .update(b2bRfqThreads)
    .set({
      status: 'po_converted',
      convertedOrderId: committed.order.id,
      updatedAt: new Date(),
    })
    .where(eq(b2bRfqThreads.id, rfq.id))
    .returning();

  return { rfq: updatedRfq, order: committed.order };
}
