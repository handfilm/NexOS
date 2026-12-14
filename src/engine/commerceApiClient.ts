import { auth, authFetch } from '../lib/firebase';

export type LicensingMode = 'saas' | 'white_label' | 'self_hosted' | 'marketplace';
export type PaymentProviderId = 'sslcommerz' | 'bkash' | 'nagad' | 'stripe' | 'cod' | 'cash' | 'card';
export type CourierProviderId = 'steadfast' | 'pathao' | 'redx' | 'dhl' | 'fedex';

export interface GatewayReadiness {
  sslcommerz: boolean;
  bkash: boolean;
  nagad: boolean;
  stripe: boolean;
  steadfast: boolean;
  pathao: boolean;
  redx: boolean;
  dhl: boolean;
  fedex: boolean;
}

export interface CommerceTenantRow {
  id: string;
  name: string;
  slug: string;
  customDomain: string | null;
  licensingMode: LicensingMode;
  planId: string;
  defaultCurrency: string;
  defaultLocale: string;
  status: string;
  createdAt: string;
}

export interface CommerceSessionResponse {
  ok: boolean;
  user: {
    uid: string;
    email: string;
    displayName: string | null;
    isPlatformOwner: boolean;
  };
  tenants: CommerceTenantRow[];
  gatewayReadiness: GatewayReadiness;
}

export interface CommerceOrderRow {
  id: string;
  tenantId: string;
  orderNumber: string;
  channel: string;
  branchCode: string;
  currency: string;
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor: number;
  totalMinor: number;
  customerName: string;
  customerPhone: string | null;
  customerAddress: string | null;
  paymentMethod: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  idempotencyKey: string;
  createdAt: string;
}

export interface LedgerEntryRow {
  id: string;
  accountId: string;
  orderId: string | null;
  referenceType: string;
  referenceId: string;
  debitMinor: number;
  creditMinor: number;
  currency: string;
  memo: string | null;
  createdAt: string;
}

export interface CourierShipmentRow {
  id: string;
  orderId: string;
  provider: string;
  mode: string;
  consignmentId: string;
  trackingCode: string;
  recipientName: string;
  recipientPhone: string;
  destinationCountry: string;
  chargeMinor: number;
  codAmountMinor: number;
  currency: string;
  status: string;
  createdAt: string;
}

export interface MarketplaceVendorRow {
  id: string;
  storeName: string;
  email: string;
  commissionPct: number;
  balanceMinor: number;
  status: string;
  createdAt: string;
}

export interface PosShiftRow {
  id: string;
  branchCode: string;
  registerName: string;
  cashierEmail: string;
  openingCashMinor: number;
  cashSalesMinor: number;
  cardMfsSalesMinor: number;
  closingCashMinor: number | null;
  status: string;
  openedAt: string;
  closedAt: string | null;
}

export interface GatewayConfigRow {
  id: string;
  category: string;
  provider: string;
  mode: string;
  enabled: boolean;
  hasCredentials: boolean;
  publicConfigJson: Record<string, unknown>;
}

export interface CommerceOverviewResponse {
  ok: boolean;
  tenantId: string;
  gatewayReadiness: GatewayReadiness;
  orders: CommerceOrderRow[];
  ledgerAccounts: Array<{
    id: string;
    code: string;
    name: string;
    accountType: string;
    currency: string;
  }>;
  ledgerEntries: LedgerEntryRow[];
  ledgerTotals: {
    debitMinor: number;
    creditMinor: number;
    balanced: boolean;
  };
  couriers: CourierShipmentRow[];
  vendors: MarketplaceVendorRow[];
  openShifts: PosShiftRow[];
  gatewayConfigs: GatewayConfigRow[];
}

export interface CourierQuote {
  provider: CourierProviderId;
  label: string;
  scope: 'domestic_bd' | 'global';
  estimatedDays: string;
  chargeMinor: number;
  currency: 'BDT' | 'USD';
  mode: 'live' | 'sandbox';
}

export interface CheckoutLineItemInput {
  sku: string;
  title: string;
  qty: number;
  unitPriceMinor: number;
  vendorId?: string | null;
}

export interface CheckoutPayloadInput {
  idempotencyKey: string;
  channel: 'storefront' | 'pos' | 'b2b' | 'marketplace';
  branchCode: string;
  currency: string;
  customerId?: string | null;
  customerName: string;
  customerPhone?: string;
  customerAddress?: string;
  paymentMethod: PaymentProviderId;
  markPaidImmediately?: boolean;
  posShiftId?: string;
  discountMinor?: number;
  shippingMinor?: number;
  lineItems: CheckoutLineItemInput[];
}

export interface PosOutboxSale extends CheckoutPayloadInput {
  createdAt: string;
  totalMinor: number;
}

const OUTBOX_DB_NAME = 'hh_pos_offline_outbox_v1';
const OUTBOX_STORE = 'pos_sales_outbox';
const OUTBOX_FALLBACK_LS = 'hh_pos_offline_outbox_fallback_v1';

async function apiJson<T>(url: string, tenantId: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (tenantId) {
    headers.set('X-Tenant-Id', tenantId);
  }
  const res = await authFetch(url, { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as T & { ok?: boolean; error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export function isFirebaseUserSignedIn(): boolean {
  return Boolean(auth.currentUser);
}

export async function fetchCommerceSession(): Promise<CommerceSessionResponse> {
  return apiJson<CommerceSessionResponse>('/api/v1/auth/session', '');
}

export async function createCommerceTenant(payload: {
  name: string;
  slug?: string;
  customDomain?: string;
  licensingMode?: LicensingMode;
  planId?: 'starter' | 'growth' | 'pro_swarm';
  defaultCurrency?: string;
  defaultLocale?: 'en' | 'bn';
}): Promise<{ ok: boolean; tenant: CommerceTenantRow }> {
  return apiJson('/api/v1/tenants', '', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateTenantDomain(
  tenantId: string,
  customDomain: string,
  licensingMode?: LicensingMode
): Promise<{ ok: boolean; tenant: CommerceTenantRow }> {
  return apiJson(`/api/v1/tenants/${encodeURIComponent(tenantId)}/domain`, tenantId, {
    method: 'PATCH',
    body: JSON.stringify({ customDomain, licensingMode }),
  });
}

export async function fetchCommerceOverview(tenantId: string): Promise<CommerceOverviewResponse> {
  return apiJson(`/api/v1/commerce/overview`, tenantId);
}

export async function syncCatalogToSql(
  tenantId: string,
  products: Array<{
    sku: string;
    title: string;
    category?: string;
    brandMark?: string;
    priceBdt: number;
    fobUsd?: number;
    stock: number;
    branchId?: string;
  }>
): Promise<{ ok: boolean; syncedCount: number }> {
  return apiJson('/api/v1/commerce/sync-catalog', tenantId, {
    method: 'POST',
    body: JSON.stringify({ products }),
  });
}

export async function createAcidCheckoutSession(
  tenantId: string,
  payload: CheckoutPayloadInput
): Promise<{
  ok: boolean;
  deduplicated: boolean;
  order: CommerceOrderRow;
  paymentSession: {
    provider: string;
    mode: 'live' | 'sandbox';
    status: 'requires_redirect' | 'requires_action' | 'settled' | 'pending_cod';
    sessionId: string;
    redirectUrl?: string;
    clientSecret?: string;
    message: string;
  };
}> {
  return apiJson('/api/v1/checkout/session', tenantId, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function triggerSandboxPaymentWebhook(
  tenantId: string,
  provider: 'sslcommerz' | 'bkash' | 'nagad' | 'stripe',
  orderId: string,
  trxId?: string
): Promise<{ ok: boolean; deduplicated: boolean; status: string }> {
  const res = await fetch(`/api/v1/webhooks/payments/${encodeURIComponent(provider)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tenantId,
      orderId,
      trxId: trxId || `SBX-${Date.now().toString(36).toUpperCase()}`,
      eventId: `evt_${provider}_${orderId}_${Date.now()}`,
      sandboxVerified: true,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok: boolean;
    deduplicated: boolean;
    status: string;
    error?: string;
  };
  if (!res.ok) throw new Error(data.error || 'Webhook failed');
  return data;
}

export async function fetchCourierQuotes(
  tenantId: string,
  country: string,
  city: string,
  weightKg: number
): Promise<{ ok: boolean; quotes: CourierQuote[] }> {
  const qs = new URLSearchParams({
    country,
    city,
    weightKg: String(weightKg),
  });
  return apiJson(`/api/v1/couriers/quote?${qs.toString()}`, tenantId);
}

export async function bookCourierShipment(
  tenantId: string,
  payload: {
    provider: CourierProviderId;
    orderId: string;
    orderNumber: string;
    recipientName: string;
    recipientPhone: string;
    recipientAddress: string;
    city: string;
    destinationCountry: string;
    codAmountMinor: number;
    weightKg: number;
    hsCodes?: Array<{ code: string; description: string }>;
  }
): Promise<{ ok: boolean; shipment: CourierShipmentRow }> {
  return apiJson('/api/v1/couriers/book', tenantId, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function openPosShift(
  tenantId: string,
  payload: { branchCode: string; registerName: string; openingCashMinor: number }
): Promise<{ ok: boolean; shift: PosShiftRow }> {
  return apiJson('/api/v1/pos/shift/open', tenantId, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function closePosShift(
  tenantId: string,
  shiftId: string,
  closingCashMinor: number
): Promise<{ ok: boolean; shift: PosShiftRow }> {
  return apiJson('/api/v1/pos/shift/close', tenantId, {
    method: 'POST',
    body: JSON.stringify({ shiftId, closingCashMinor }),
  });
}

export async function createMarketplaceVendor(
  tenantId: string,
  payload: { storeName: string; email: string; commissionPct: number }
): Promise<{ ok: boolean; vendor: MarketplaceVendorRow }> {
  return apiJson('/api/v1/marketplace/vendors', tenantId, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function executeMarketplacePayout(
  tenantId: string,
  vendorId: string,
  amountMinor: number
): Promise<{ ok: boolean; payout: { id: string; amountMinor: number; referenceCode: string } }> {
  return apiJson('/api/v1/marketplace/payouts', tenantId, {
    method: 'POST',
    body: JSON.stringify({ vendorId, amountMinor }),
  });
}

export async function updateGatewayConfig(
  tenantId: string,
  provider: string,
  payload: {
    category: 'payment' | 'courier' | 'pos';
    mode: 'live' | 'sandbox';
    enabled: boolean;
    hasCredentials?: boolean;
    publicConfigJson?: Record<string, unknown>;
  }
): Promise<{ ok: boolean; gateway: GatewayConfigRow }> {
  return apiJson(`/api/v1/gateways/${encodeURIComponent(provider)}`, tenantId, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function resolvePublicStorefront(
  host: string,
  slug?: string
): Promise<{
  ok: boolean;
  tenant: {
    id: string;
    name: string;
    slug: string;
    customDomain: string | null;
    licensingMode: string;
    defaultCurrency: string;
    defaultLocale: string;
  };
  products: Array<{
    id: string;
    sku: string;
    title: string;
    category: string | null;
    brandMark: string | null;
    priceMinor: number;
    fobUsdCents: number;
  }>;
}> {
  const qs = new URLSearchParams();
  if (host) qs.set('host', host);
  if (slug) qs.set('slug', slug);
  const res = await fetch(`/api/v1/storefront/resolve?${qs.toString()}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || 'Storefront not found');
  return data;
}

// ── IndexedDB Offline POS Outbox ───────────────────────────────────────────────

function openOutboxDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(OUTBOX_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(OUTBOX_STORE)) {
        db.createObjectStore(OUTBOX_STORE, { keyPath: 'idempotencyKey' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open error'));
  });
}

function readFallbackLs(): PosOutboxSale[] {
  try {
    const raw = window.localStorage.getItem(OUTBOX_FALLBACK_LS);
    return raw ? (JSON.parse(raw) as PosOutboxSale[]) : [];
  } catch {
    return [];
  }
}

function writeFallbackLs(items: PosOutboxSale[]): void {
  try {
    window.localStorage.setItem(OUTBOX_FALLBACK_LS, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export async function enqueuePosOutboxSale(sale: PosOutboxSale): Promise<void> {
  try {
    const db = await openOutboxDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(OUTBOX_STORE, 'readwrite');
      tx.objectStore(OUTBOX_STORE).put(sale);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    const existing = readFallbackLs().filter((x) => x.idempotencyKey !== sale.idempotencyKey);
    writeFallbackLs([sale, ...existing]);
  }
}

export async function listPosOutboxSales(): Promise<PosOutboxSale[]> {
  try {
    const db = await openOutboxDb();
    const items = await new Promise<PosOutboxSale[]>((resolve, reject) => {
      const tx = db.transaction(OUTBOX_STORE, 'readonly');
      const req = tx.objectStore(OUTBOX_STORE).getAll();
      req.onsuccess = () => resolve((req.result as PosOutboxSale[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return readFallbackLs();
  }
}

export async function removePosOutboxSales(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  try {
    const db = await openOutboxDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(OUTBOX_STORE, 'readwrite');
      const store = tx.objectStore(OUTBOX_STORE);
      keys.forEach((k) => store.delete(k));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    const set = new Set(keys);
    writeFallbackLs(readFallbackLs().filter((x) => !set.has(x.idempotencyKey)));
  }
}

export async function flushPosOutboxSales(
  tenantId: string
): Promise<{ ok: boolean; syncedKeys: string[]; orders: CommerceOrderRow[] }> {
  const pending = await listPosOutboxSales();
  if (pending.length === 0) {
    return { ok: true, syncedKeys: [], orders: [] };
  }
  const res = await apiJson<{ ok: boolean; syncedKeys: string[]; orders: CommerceOrderRow[] }>(
    '/api/v1/pos/sync-outbox',
    tenantId,
    {
      method: 'POST',
      body: JSON.stringify({ sales: pending }),
    }
  );
  if (Array.isArray(res.syncedKeys) && res.syncedKeys.length > 0) {
    await removePosOutboxSales(res.syncedKeys);
  }
  return res;
}

// ── Next-Level Autonomous Checkout, Barcode Scan, Sync Hub & B2B RFQ Clients ──

export interface AutonomousCheckoutPayload extends CheckoutPayloadInput {
  autoDispatchCourier?: boolean;
  courierProvider?: CourierProviderId;
  destinationCountry?: string;
  city?: string;
  weightKg?: number;
}

export async function createAutonomousCheckout(
  tenantId: string,
  payload: AutonomousCheckoutPayload
): Promise<{
  ok: boolean;
  deduplicated: boolean;
  order: CommerceOrderRow;
  paymentSession: {
    mode: 'live' | 'sandbox';
    gatewayRef: string;
    sessionId: string;
    checkoutUrl: string | null;
    status: string;
    message: string;
  };
  shipment: CourierShipmentRow | null;
  dispatchSlip: {
    orderNumber: string;
    consignmentId: string;
    trackingCode: string;
    provider: string;
    summaryEn: string;
    summaryBn: string;
  } | null;
}> {
  return apiJson('/api/v1/checkout/autonomous', tenantId, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export interface BranchBarcodeRow {
  id: string;
  barcode: string;
  productId: string;
  sku: string;
  branchCode: string;
  labelFormat: string;
  updatedAt: string;
}

export async function fetchBranchBarcodes(
  tenantId: string
): Promise<{ ok: boolean; barcodes: BranchBarcodeRow[] }> {
  return apiJson('/api/v1/barcodes', tenantId);
}

export async function registerBranchBarcode(
  tenantId: string,
  payload: {
    barcode: string;
    productId: string;
    sku: string;
    branchCode: string;
    labelFormat?: string;
  }
): Promise<{ ok: boolean; barcode: BranchBarcodeRow }> {
  return apiJson('/api/v1/barcodes', tenantId, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function scanBarcodePos(
  tenantId: string,
  payload: { codeOrSku: string; branchCode: string; delta?: number; reason?: string }
): Promise<{
  ok: boolean;
  matched: boolean;
  sku: string;
  branchCode: string;
  branchStock: { onHand: number; reserved: number } | null;
}> {
  return apiJson('/api/v1/pos/scan', tenantId, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export interface SyncOutboxEventRow {
  id: string;
  tenantId: string;
  entityType: string;
  entityId: string;
  sourceTier: string;
  operation: string;
  payloadJson: Record<string, unknown>;
  conflictDiffJson: Record<string, unknown> | null;
  status: 'pending' | 'synced' | 'conflict' | 'replayed';
  resolution: string | null;
  actorEmail: string | null;
  createdAt: string;
}

export interface SyncStatusSummaryResponse {
  ok: boolean;
  tenantId: string;
  sqlConnected: boolean;
  counts: {
    orders: number;
    products: number;
    rfqs: number;
    creativeAssets: number;
  };
  pendingCount: number;
  conflictCount: number;
  events: SyncOutboxEventRow[];
}

export async function fetchSyncStatus(tenantId: string): Promise<SyncStatusSummaryResponse> {
  return apiJson('/api/v1/sync/status', tenantId);
}

export async function logSyncOutboxEventClient(
  tenantId: string,
  payload: {
    entityType: string;
    entityId: string;
    sourceTier?: 'vault' | 'firestore' | 'sql' | 'pos';
    operation: string;
    payloadJson?: Record<string, unknown>;
    conflictDiffJson?: Record<string, unknown> | null;
    status?: 'pending' | 'synced' | 'conflict' | 'replayed';
  }
): Promise<{ ok: boolean; event: SyncOutboxEventRow }> {
  return apiJson('/api/v1/sync/outbox', tenantId, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function reconcileSyncEventClient(
  tenantId: string,
  eventId: string,
  resolution: 'keep_sql' | 'keep_vault' | 'replay_outbox'
): Promise<{ ok: boolean; event: SyncOutboxEventRow }> {
  return apiJson('/api/v1/sync/reconcile', tenantId, {
    method: 'POST',
    body: JSON.stringify({ eventId, resolution }),
  });
}

export interface CreativeAssetRow {
  id: string;
  tenantId: string;
  sku: string | null;
  brandLine: 'HANDS & HEAD' | 'RAWx' | 'Arutemika';
  arutemikaIsolated: boolean;
  assetKind: 'packshot' | 'cutout_png' | 'lookbook' | 'campaign_banner' | 'audio_clip' | 'video_clip';
  modelUsed: string;
  titleEn: string;
  titleBn: string;
  copyEn: string | null;
  copyBn: string | null;
  mediaUrl: string;
  mimeType: string;
  aspectRatio: string;
  publishedSectionId: string | null;
  publishedCollectionId: string | null;
  status: 'generated' | 'published' | 'reverted';
  createdAt: string;
}

export async function fetchCreativeAssets(
  tenantId: string,
  brandLine?: string
): Promise<{ ok: boolean; assets: CreativeAssetRow[] }> {
  const qs = brandLine ? `?brandLine=${encodeURIComponent(brandLine)}` : '';
  return apiJson(`/api/v1/creative/assets${qs}`, tenantId);
}

export async function generateCreativeStudioAsset(
  tenantId: string,
  payload: {
    sku?: string;
    skuTitle?: string;
    skuSpecs?: string;
    brandLine: 'HANDS & HEAD' | 'RAWx' | 'Arutemika';
    arutemikaIsolated: boolean;
    assetKind: 'packshot' | 'cutout_png' | 'lookbook' | 'campaign_banner' | 'audio_clip' | 'video_clip';
    prompt: string;
    aspectRatio?: '1:1' | '16:9' | '9:16' | '3:4' | '4:3';
    transparentBg?: boolean;
    referenceImageDataUrl?: string;
  }
): Promise<{ ok: boolean; asset: CreativeAssetRow }> {
  return apiJson('/api/creative/generate', tenantId, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function publishCreativeAsset(
  tenantId: string,
  assetId: string,
  sectionId?: string,
  collectionId?: string
): Promise<{ ok: boolean; asset: CreativeAssetRow }> {
  return apiJson(`/api/v1/creative/assets/${encodeURIComponent(assetId)}/publish`, tenantId, {
    method: 'POST',
    body: JSON.stringify({ sectionId, collectionId }),
  });
}

export async function revertCreativeAsset(
  tenantId: string,
  assetId: string
): Promise<{ ok: boolean; asset: CreativeAssetRow }> {
  return apiJson(`/api/v1/creative/assets/${encodeURIComponent(assetId)}/revert`, tenantId, {
    method: 'POST',
  });
}

export interface B2bRfqMessage {
  id: string;
  sender: 'buyer' | 'factory';
  actor: string;
  unitPriceMinor: number;
  currency: string;
  textEn: string;
  textBn: string;
  createdAt: string;
}

export interface B2bRfqThreadRow {
  id: string;
  rfqCode: string;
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
  quotedUnitPriceMinor: number;
  incoterm: string;
  complianceTagsJson: string[];
  briefEn: string;
  briefBn: string;
  messagesJson: B2bRfqMessage[];
  status: 'draft' | 'dispatched' | 'counter_offer' | 'accepted' | 'po_converted';
  convertedOrderId: string | null;
  createdAt: string;
  updatedAt: string;
}

export async function fetchB2bRfqs(
  tenantId: string
): Promise<{ ok: boolean; rfqs: B2bRfqThreadRow[] }> {
  return apiJson('/api/v1/b2b/rfqs', tenantId);
}

export async function createB2bRfq(
  tenantId: string,
  payload: {
    supplierId: string;
    supplierName: string;
    buyerCompany: string;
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
  }
): Promise<{ ok: boolean; rfq: B2bRfqThreadRow }> {
  return apiJson('/api/v1/b2b/rfqs', tenantId, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function replyB2bRfq(
  tenantId: string,
  rfqId: string,
  payload: {
    sender: 'buyer' | 'factory';
    quotedUnitPriceMinor?: number;
    textEn: string;
    textBn: string;
    nextStatus?: 'counter_offer' | 'accepted';
  }
): Promise<{ ok: boolean; rfq: B2bRfqThreadRow }> {
  return apiJson(`/api/v1/b2b/rfqs/${encodeURIComponent(rfqId)}/reply`, tenantId, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function convertB2bRfqToPo(
  tenantId: string,
  rfqId: string
): Promise<{ ok: boolean; rfq: B2bRfqThreadRow; order: CommerceOrderRow }> {
  return apiJson(`/api/v1/b2b/rfqs/${encodeURIComponent(rfqId)}/convert-po`, tenantId, {
    method: 'POST',
  });
}
