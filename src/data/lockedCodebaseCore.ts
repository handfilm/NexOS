import { AdminCustomer, AdminOrder, AdminProduct } from '../types/admin';
import { BranchId } from '../types/builder';
import {
  CodebaseAdSpendRecord,
  CodebaseCampaignRecord,
  CodebaseFunnelEvent,
  CustomerPurchaseHistoryEntry,
  RfqRecord,
  ScaleCustomer,
  ScaleOrder,
  ScaleOrderLineItem,
  ScaleProduct,
  ScaleSupplier,
} from '../types/scaleEnterprise';
import {
  RAW_AD_SPEND_PACK,
  RAW_BASE_PRODUCTS_PACK,
  RAW_CAMPAIGNS_PACK,
  RAW_CUSTOMERS_PACK,
  RAW_FUNNEL_EVENTS_PACK,
  RAW_ORDERS_PACK,
  RAW_RFQS_PACK,
  RAW_SUPPLIERS_PACK,
} from './coreRawPack';

function parseFormattedNumber(raw?: string | null): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/,/g, '');
  const m = cleaned.match(/\d+(\.\d+)?/);
  if (!m) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) ? n : null;
}

function mapCountryCode(cc: string | null): string | null {
  if (!cc) return null;
  if (cc === 'BD') return 'Bangladesh';
  if (cc === 'GB') return 'United Kingdom';
  if (cc === 'NL') return 'Netherlands';
  return cc;
}

// ============================================================================
// 1. HYDRATE 15,254 CUSTOMERS DIRECTLY FROM /data/customers.json
// ============================================================================
function hydrateCoreCustomers(): ScaleCustomer[] {
  const lines = RAW_CUSTOMERS_PACK ? RAW_CUSTOMERS_PACK.split('\n') : [];
  const out = new Array<ScaleCustomer>(lines.length);

  for (let i = 0; i < lines.length; i += 1) {
    const p = lines[i].split('\t');
    const id = p[0] || '';
    const name = p[1] || '';
    const company = p[2] || undefined;
    const email = p[3] || null;
    const phone = p[4] || null;
    const city = p[5] || null;
    const country = mapCountryCode(p[6] || null);
    const addressLine1 = p[7] || null;
    const ordersCount = parseInt(p[8] || '0', 10) || 0;
    const lifetimeSpendBdt = parseInt(p[9] || '0', 10) || 0;
    const tags = p[10] ? p[10].split(',').map((t) => t.trim()).filter(Boolean) : [];
    const purchasedSkus = p[11] ? p[11].split(',').map((t) => t.trim()).filter(Boolean) : [];
    const lastOrderAt = p[12] || null;
    const createdAt = p[13] || null;

    let purchaseHistory: CustomerPurchaseHistoryEntry[] | undefined;
    if (p[14]) {
      try {
        const parsed = JSON.parse(p[14]);
        if (Array.isArray(parsed) && parsed.length > 0) {
          purchaseHistory = parsed;
        }
      } catch {
        purchaseHistory = undefined;
      }
    }

    const branchId: Exclude<BranchId, 'ALL'> =
      country === 'United Kingdom' || country === 'Netherlands'
        ? 'EU_WHOLESALE'
        : 'BD_D2C';

    const segment = tags.length > 0
      ? tags.join(', ')
      : branchId === 'EU_WHOLESALE'
        ? 'EU Export'
        : 'Retail Customer';

    out[i] = {
      id,
      numericIndex: i + 1,
      name,
      company,
      email,
      phone,
      segment,
      branchId,
      city,
      country,
      addressLine1,
      tags,
      purchasedSkus,
      ordersCount,
      lifetimeSpendBdt,
      lastOrderAt,
      createdAt,
      purchaseHistory,
    };
  }

  return out;
}

// ============================================================================
// 2. HYDRATE 2,749 SUPPLIERS DIRECTLY FROM /data/suppliers.json
// ============================================================================
function hydrateCoreSuppliers(): ScaleSupplier[] {
  const lines = RAW_SUPPLIERS_PACK ? RAW_SUPPLIERS_PACK.split('\n') : [];
  const out = new Array<ScaleSupplier>(lines.length);

  for (let i = 0; i < lines.length; i += 1) {
    const p = lines[i].split('\t');
    const id = p[0] || '';
    const name = p[1] || '';
    const slug = p[2] || undefined;
    const category = p[3] || '';
    const productTypes = p[4] ? p[4].split('|').filter(Boolean) : [];
    const bondStatus = p[5] || null;
    const district = p[6] || '';
    const compliance = p[7] ? p[7].split('|').filter(Boolean) : [];
    const moqDisplay = p[8] || null;
    const moq = parseFormattedNumber(moqDisplay);
    const leadTimeDays = p[9] ? Number(p[9]) : null;
    const rating = p[10] ? Number(p[10]) : null;
    const capacityDisplay = p[11] || null;
    const capacityMonthly = parseFormattedNumber(capacityDisplay);
    const contactEmail = p[12] || null;
    const phone = p[13] || null;
    const contactPerson = p[14] || null;
    const designation = p[15] || null;
    const factoryAddress = p[16] || null;
    const website = p[17] || null;
    const bayxUrl = p[18] || null;
    const epbId = p[19] || null;
    const verificationSource = p[20] || null;
    const verified = p[21] === '1';
    const exportMarkets = p[22] ? p[22].split('|').filter(Boolean) : [];
    const machineryLines = p[23] || null;
    const complianceScore = p[24] ? Number(p[24]) : null;
    const notes = p[25] || null;

    out[i] = {
      id,
      numericIndex: i + 1,
      name,
      slug,
      division: productTypes.length > 0 ? productTypes.join(' / ') : category,
      productTypes,
      bondStatus,
      district,
      country: 'Bangladesh',
      compliance,
      moq,
      moqDisplay,
      sample72h: false,
      leadTimeDays: Number.isFinite(leadTimeDays as number) ? leadTimeDays : null,
      rating: Number.isFinite(rating as number) ? rating : null,
      capacityMonthly,
      capacityDisplay,
      contactEmail,
      phone,
      contactPerson,
      designation,
      factoryAddress,
      website,
      bayxUrl,
      epbId,
      verificationSource,
      exportMarkets,
      machineryLines,
      complianceScore: Number.isFinite(complianceScore as number) ? complianceScore : null,
      notes,
      verified,
    };
  }

  return out;
}

// ============================================================================
// 3. HYDRATE 11 PRODUCTS DIRECTLY FROM /data/products.json
// ============================================================================
function hydrateCoreProducts(): ScaleProduct[] {
  return RAW_BASE_PRODUCTS_PACK.map((p) => {
    const primaryImg = p.images && p.images.length > 0 ? p.images[0].url : null;
    return {
      id: p.id,
      handle: p.handle,
      sku: p.sku,
      title: p.title,
      collection: p.type || 'Uncategorized',
      category: p.type || 'Uncategorized',
      brandMark: p.vendor || 'HANDS & HEAD',
      branchId: 'BD_D2C',
      specLabel: p.tags && p.tags.length > 0 ? p.tags.join(' · ') : null,
      gsmOrMm: null,
      hardwareGrade: null,
      moq: null,
      leadTimeDays: null,
      priceBdt: p.price,
      fobUsd: null,
      stock: p.stock,
      status: p.status,
      supplierId: null,
      mediaUrl: primaryImg,
      images: p.images ? p.images.map((im) => ({ ...im })) : [],
      tags: p.tags ? [...p.tags] : [],
      unitsSold: p.unitsSold,
      totalRevenueBdt: p.totalRevenue,
      lastSoldAt: p.lastSoldAt,
      buyerCustomerIds: p.buyerCustomerIds ? [...p.buyerCustomerIds] : [],
      updatedAt: p.updatedAt,
    };
  });
}

// ============================================================================
// 4. HYDRATE 44 ORDERS DIRECTLY FROM /data/orders.json
// ============================================================================
function hydrateCoreOrders(): ScaleOrder[] {
  return RAW_ORDERS_PACK.map((o) => {
    const lineItems: ScaleOrderLineItem[] = o.li.map((li) => ({
      sku: li.s,
      title: li.t,
      qty: li.q,
      unitPriceBdt: li.p,
      gsmOrMm: null,
      image: li.img,
      productId: li.pid,
      variantId: li.vid,
    }));
    const totalUnits = lineItems.reduce((s, li) => s + li.qty, 0);
    const totalBdt = o.tot;
    const skuSummary = lineItems.map((li) => `${li.sku || li.title} ×${li.qty}`).join(', ');
    const destParts = [o.city, mapCountryCode(o.country)].filter(Boolean);
    const destination = destParts.length > 0 ? destParts.join(', ') : o.addr || '—';

    return {
      id: o.id,
      orderNumber: o.num,
      customerId: o.cid,
      customerName: o.cn,
      company: o.co || undefined,
      customerEmail: o.ce,
      customerPhone: o.cp,
      customerAddress: o.addr,
      supplierId: null,
      supplierName: null,
      branchId: 'BD_D2C',
      channel: o.src || 'Direct',
      source: o.src,
      status: o.st,
      paymentStatus: o.ps,
      fulfillmentStatus: o.fs,
      paymentMethod: o.pm,
      incoterm: null,
      lineItems,
      skuSummary,
      totalUnits,
      subtotalBdt: o.sub,
      discountBdt: o.disc,
      shippingBdt: o.ship,
      paidAmountBdt: o.paid,
      dueAmountBdt: o.due,
      totalBdt,
      totalDisplay: `৳${totalBdt.toLocaleString()}`,
      destination,
      courier: o.courier,
      trackingNumber: o.trk,
      consignmentId: o.cons,
      notes: o.notes,
      timeline: o.tl ? o.tl.map((t) => ({ ...t })) : [],
      createdAt: o.ca ? o.ca.slice(0, 10) : null,
      isoDate: o.ca,
    };
  });
}

// ============================================================================
// 5. HYDRATE RFQS, CAMPAIGNS, FUNNEL EVENTS, AD SPEND FROM /data/*.json
// ============================================================================
function hydrateCoreRfqs(): RfqRecord[] {
  return RAW_RFQS_PACK.map((r: any) => ({
    id: r.id,
    rfqId: r.rfqId || r.id,
    supplierId: r.supplierId || null,
    supplierName: r.pipeline?.assignedTier || null,
    sku: null,
    category: r.category || null,
    quantity: Number(r.quantity || 0),
    targetFobUsd: r.targetUnitPrice != null ? Number(r.targetUnitPrice) : null,
    estimatedTotalUsd: r.financials?.estimatedTotal != null ? Number(r.financials.estimatedTotal) : null,
    currency: r.financials?.currency || 'USD',
    advanceTerms: r.financials?.advanceTerms || null,
    buyerEmail: r.customer?.email || r.customer?.contact || null,
    source: r.pipeline?.source || null,
    sample72hRequested: false,
    notes: r.specs || '',
    status: r.status || 'Open / Lead',
    createdAt: r.createdAt || '',
  }));
}

function hydrateCoreCampaigns(): CodebaseCampaignRecord[] {
  return RAW_CAMPAIGNS_PACK.map((c: any) => ({
    id: c.id,
    name: c.name,
    timestamp: c.timestamp,
    recipientCount: Number(c.recipientCount || 0),
    promoCode: c.promoCode || null,
    status: c.status || '',
    attributedRevenue: Number(c.attributedRevenue || 0),
    attributedOrdersCount: Number(c.attributedOrdersCount || 0),
    featuredProducts: Array.isArray(c.featuredProducts) ? [...c.featuredProducts] : [],
    createdAt: c.createdAt || c.timestamp || '',
  }));
}

function hydrateCoreFunnelEvents(): CodebaseFunnelEvent[] {
  return RAW_FUNNEL_EVENTS_PACK.map((f: any) => ({
    id: f.id,
    clip_id: f.clip_id,
    clip_title: f.clip_title,
    subdomain: f.subdomain,
    event_type: f.event_type,
    session_id: f.session_id,
    order_id: f.order_id || null,
    revenue_bdt: Number(f.revenue_bdt || 0),
    created_at: f.created_at,
  }));
}

function hydrateCoreAdSpend(): CodebaseAdSpendRecord[] {
  return RAW_AD_SPEND_PACK.map((a: any) => ({
    id: a.id,
    spend_date: a.spend_date,
    clip_id: a.clip_id,
    clip_title: a.clip_title,
    channel: a.channel,
    spend_bdt: Number(a.spend_bdt || 0),
    impressions: Number(a.impressions || 0),
    clicks: Number(a.clicks || 0),
    purchases: Number(a.purchases || 0),
    attributed_revenue_bdt: Number(a.attributed_revenue_bdt || 0),
  }));
}

// ============================================================================
// 6. FROZEN CODEBASE CORE DATASETS
// ============================================================================
export const LOCKED_CORE_CUSTOMERS: readonly ScaleCustomer[] = Object.freeze(hydrateCoreCustomers());
export const LOCKED_CORE_SUPPLIERS: readonly ScaleSupplier[] = Object.freeze(hydrateCoreSuppliers());
export const LOCKED_CORE_ORDERS: readonly ScaleOrder[] = Object.freeze(hydrateCoreOrders());
export const LOCKED_CORE_PRODUCTS: readonly ScaleProduct[] = Object.freeze(hydrateCoreProducts());
export const LOCKED_CORE_RFQS: readonly RfqRecord[] = Object.freeze(hydrateCoreRfqs());
export const LOCKED_CORE_CAMPAIGNS: readonly CodebaseCampaignRecord[] = Object.freeze(hydrateCoreCampaigns());
export const LOCKED_CORE_FUNNEL_EVENTS: readonly CodebaseFunnelEvent[] = Object.freeze(hydrateCoreFunnelEvents());
export const LOCKED_CORE_AD_SPEND: readonly CodebaseAdSpendRecord[] = Object.freeze(hydrateCoreAdSpend());

export const LOCKED_CORE_COUNTS = Object.freeze({
  customers: LOCKED_CORE_CUSTOMERS.length,
  suppliers: LOCKED_CORE_SUPPLIERS.length,
  orders: LOCKED_CORE_ORDERS.length,
  products: LOCKED_CORE_PRODUCTS.length,
  rfqs: LOCKED_CORE_RFQS.length,
});

export const LOCKED_CORE_IDS = {
  customers: new Set(LOCKED_CORE_CUSTOMERS.map((c) => c.id)),
  suppliers: new Set(LOCKED_CORE_SUPPLIERS.map((s) => s.id)),
  orders: new Set(LOCKED_CORE_ORDERS.map((o) => o.id)),
  products: new Set(LOCKED_CORE_PRODUCTS.map((p) => p.id)),
  productSkus: new Set(LOCKED_CORE_PRODUCTS.map((p) => p.sku)),
};

export const LOCKED_CODEBASE_CORE = Object.freeze({
  badgeLabel: 'CODEBASE DATA // DIRECT CONNECTION',
  counts: LOCKED_CORE_COUNTS,
  customers: LOCKED_CORE_CUSTOMERS,
  suppliers: LOCKED_CORE_SUPPLIERS,
  orders: LOCKED_CORE_ORDERS,
  products: LOCKED_CORE_PRODUCTS,
  rfqs: LOCKED_CORE_RFQS,
  campaigns: LOCKED_CORE_CAMPAIGNS,
  funnelEvents: LOCKED_CORE_FUNNEL_EVENTS,
  adSpend: LOCKED_CORE_AD_SPEND,
});

export function cloneLockedCustomers(): ScaleCustomer[] {
  return LOCKED_CORE_CUSTOMERS.map((c) => ({
    ...c,
    tags: [...c.tags],
    purchasedSkus: c.purchasedSkus ? [...c.purchasedSkus] : undefined,
    purchaseHistory: c.purchaseHistory ? c.purchaseHistory.map((h) => ({ ...h })) : undefined,
  }));
}

export function cloneLockedSuppliers(): ScaleSupplier[] {
  return LOCKED_CORE_SUPPLIERS.map((s) => ({
    ...s,
    compliance: [...s.compliance],
    productTypes: s.productTypes ? [...s.productTypes] : undefined,
    exportMarkets: s.exportMarkets ? [...s.exportMarkets] : undefined,
  }));
}

export function cloneLockedOrders(): ScaleOrder[] {
  return LOCKED_CORE_ORDERS.map((o) => ({
    ...o,
    lineItems: o.lineItems.map((li) => ({ ...li })),
    timeline: o.timeline ? o.timeline.map((t) => ({ ...t })) : undefined,
  }));
}

export function cloneLockedProducts(): ScaleProduct[] {
  return LOCKED_CORE_PRODUCTS.map((p) => ({
    ...p,
    images: p.images ? p.images.map((im) => ({ ...im })) : undefined,
    tags: p.tags ? [...p.tags] : undefined,
    buyerCustomerIds: p.buyerCustomerIds ? [...p.buyerCustomerIds] : undefined,
  }));
}

export function cloneLockedRfqs(): RfqRecord[] {
  return LOCKED_CORE_RFQS.map((r) => ({ ...r }));
}

const LOCKED_CUSTOMER_MAP = new Map<string, ScaleCustomer>();
LOCKED_CORE_CUSTOMERS.forEach((c) => LOCKED_CUSTOMER_MAP.set(c.id, c));

export function getLockedCoreCustomerById(id: string): ScaleCustomer | undefined {
  return LOCKED_CUSTOMER_MAP.get(id);
}

/**
 * Non-destructive additive merger that protects immutable core customer data
 * (addresses, phones, emails, purchased SKUs, and order histories) from being
 * wiped out by partial IndexedDB, CSV, or Firestore payloads.
 */
export function safeMergeCustomerRecord(
  base: ScaleCustomer,
  incoming: Partial<ScaleCustomer>
): ScaleCustomer {
  const cleared = new Set(incoming.userClearedFields || []);
  const pickStr = <T extends string | null | undefined>(
    incVal: T,
    baseVal: T,
    fieldKey: string
  ): T => {
    if (cleared.has(fieldKey)) return (incVal ?? null) as T;
    if (typeof incVal === 'string' && incVal.trim().length > 0) return incVal;
    return baseVal;
  };

  const mergedSkus = Array.from(
    new Set([...(base.purchasedSkus || []), ...(incoming.purchasedSkus || [])])
  ).filter(Boolean);

  const histByKey = new Map<string, CustomerPurchaseHistoryEntry>();
  (base.purchaseHistory || []).forEach((h) => {
    histByKey.set(h.orderId || h.orderNumber, h);
  });
  (incoming.purchaseHistory || []).forEach((h) => {
    histByKey.set(h.orderId || h.orderNumber, h);
  });
  const mergedHistory = Array.from(histByKey.values());

  return {
    ...base,
    ...incoming,
    id: base.id || incoming.id || '',
    numericIndex: base.numericIndex ?? incoming.numericIndex,
    name: pickStr(incoming.name, base.name, 'name') || base.name,
    company: pickStr(incoming.company, base.company, 'company'),
    email: pickStr(incoming.email, base.email, 'email'),
    phone: pickStr(incoming.phone, base.phone, 'phone'),
    addressLine1: pickStr(incoming.addressLine1, base.addressLine1, 'addressLine1'),
    city: pickStr(incoming.city, base.city, 'city'),
    country: pickStr(incoming.country, base.country, 'country'),
    segment: pickStr(incoming.segment, base.segment, 'segment') || base.segment,
    createdAt: base.createdAt || incoming.createdAt || null,
    lastOrderAt: incoming.lastOrderAt || base.lastOrderAt || null,
    ordersCount: Math.max(base.ordersCount || 0, incoming.ordersCount || 0),
    lifetimeSpendBdt: Math.max(base.lifetimeSpendBdt || 0, incoming.lifetimeSpendBdt || 0),
    tags:
      Array.isArray(incoming.tags) && incoming.tags.length > 0
        ? Array.from(new Set(incoming.tags))
        : base.tags,
    purchasedSkus: mergedSkus.length > 0 ? mergedSkus : base.purchasedSkus,
    purchaseHistory: mergedHistory.length > 0 ? mergedHistory : base.purchaseHistory,
    customFields:
      base.customFields || incoming.customFields
        ? { ...(base.customFields || {}), ...(incoming.customFields || {}) }
        : undefined,
    extraRaw:
      base.extraRaw || incoming.extraRaw
        ? { ...(base.extraRaw || {}), ...(incoming.extraRaw || {}) }
        : undefined,
    userClearedFields:
      cleared.size > 0 ? Array.from(cleared) : base.userClearedFields,
  };
}

export function mergeWithLockedCustomers(incoming?: ScaleCustomer[] | null): ScaleCustomer[] {
  const base = cloneLockedCustomers();
  if (!Array.isArray(incoming) || incoming.length === 0) return base;
  const idxById = new Map<string, number>();
  for (let i = 0; i < base.length; i += 1) idxById.set(base[i].id, i);
  const additions: ScaleCustomer[] = [];
  for (let i = 0; i < incoming.length; i += 1) {
    const item = incoming[i];
    if (!item || !item.id) continue;
    const hit = idxById.get(item.id);
    if (hit !== undefined) {
      base[hit] = safeMergeCustomerRecord(base[hit], item);
    } else {
      additions.push(item);
    }
  }
  const merged = additions.length > 0 ? [...additions, ...base] : base;
  return merged.map((c, idx) => ({
    ...c,
    numericIndex: c.numericIndex ?? idx + 1,
  }));
}

export function mergeWithLockedSuppliers(incoming?: ScaleSupplier[] | null): ScaleSupplier[] {
  const base = cloneLockedSuppliers();
  if (!Array.isArray(incoming) || incoming.length === 0) return base;
  const idxById = new Map<string, number>();
  for (let i = 0; i < base.length; i += 1) idxById.set(base[i].id, i);
  const additions: ScaleSupplier[] = [];
  for (let i = 0; i < incoming.length; i += 1) {
    const item = incoming[i];
    if (!item || !item.id) continue;
    const hit = idxById.get(item.id);
    if (hit !== undefined) {
      base[hit] = { ...base[hit], ...item };
    } else {
      additions.push(item);
    }
  }
  return additions.length > 0 ? [...additions, ...base] : base;
}

export function mergeWithLockedOrders(incoming?: ScaleOrder[] | null): ScaleOrder[] {
  const base = cloneLockedOrders();
  if (!Array.isArray(incoming) || incoming.length === 0) return base;
  const idxById = new Map<string, number>();
  for (let i = 0; i < base.length; i += 1) idxById.set(base[i].id, i);
  const additions: ScaleOrder[] = [];
  for (let i = 0; i < incoming.length; i += 1) {
    const item = incoming[i];
    if (!item || !item.id) continue;
    const hit = idxById.get(item.id);
    if (hit !== undefined) {
      base[hit] = { ...base[hit], ...item };
    } else {
      additions.push(item);
    }
  }
  return additions.length > 0 ? [...additions, ...base] : base;
}

export function mergeWithLockedProducts(incoming?: ScaleProduct[] | null): ScaleProduct[] {
  const base = cloneLockedProducts();
  if (!Array.isArray(incoming) || incoming.length === 0) return base;
  const idxBySku = new Map<string, number>();
  for (let i = 0; i < base.length; i += 1) idxBySku.set(base[i].sku, i);
  const additions: ScaleProduct[] = [];
  for (let i = 0; i < incoming.length; i += 1) {
    const item = incoming[i];
    if (!item || !item.sku) continue;
    const hit = idxBySku.get(item.sku);
    if (hit !== undefined) {
      base[hit] = { ...base[hit], ...item };
    } else {
      additions.push(item);
    }
  }
  return additions.length > 0 ? [...additions, ...base] : base;
}

// ============================================================================
// 7. ADAPTERS FOR ADMIN STORE (builderStore / mockStoreData)
// ============================================================================
export function buildLockedAdminOrders(): AdminOrder[] {
  return LOCKED_CORE_ORDERS.map((o) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    customerName: o.customerName,
    company: o.company,
    branchId: o.branchId,
    channel: o.source || o.channel || 'Direct',
    itemsCount: o.totalUnits,
    skuSummary: o.skuSummary,
    totalBdt: o.totalBdt,
    totalDisplay: o.totalDisplay,
    paymentStatus: o.paymentStatus || o.paymentMethod || '—',
    fulfillmentStatus: o.fulfillmentStatus || o.status || '—',
    destination: o.destination,
    createdAt: o.createdAt,
  }));
}

export function buildLockedAdminProducts(): AdminProduct[] {
  return LOCKED_CORE_PRODUCTS.map((p) => ({
    id: p.id,
    sku: p.sku,
    title: p.title,
    category: p.category,
    brandMark: p.brandMark,
    branchId: p.branchId,
    specLabel: p.specLabel,
    gsmOrMm: p.gsmOrMm,
    hardwareGrade: p.hardwareGrade,
    moq: p.moq,
    leadTimeDays: p.leadTimeDays,
    priceBdt: p.priceBdt,
    fobUsd: p.fobUsd,
    stock: p.stock,
    status: p.status,
    mediaId: p.id,
    mediaUrl: p.mediaUrl,
  }));
}

export function buildLockedAdminCustomers(): AdminCustomer[] {
  return LOCKED_CORE_CUSTOMERS.map((c) => ({
    id: c.id,
    name: c.name,
    company: c.company,
    segment: c.segment,
    branchId: c.branchId,
    city: c.city,
    country: c.country,
    ordersCount: c.ordersCount,
    lifetimeSpendBdt: c.lifetimeSpendBdt,
    lastOrderAt: c.lastOrderAt,
  }));
}

export function mergeWithLockedAdminOrders(incoming?: AdminOrder[] | null): AdminOrder[] {
  const base = buildLockedAdminOrders();
  if (!Array.isArray(incoming) || incoming.length === 0) return base;
  const idxById = new Map<string, number>();
  base.forEach((o, i) => idxById.set(o.id, i));
  const additions: AdminOrder[] = [];
  incoming.forEach((item) => {
    if (!item || !item.id) return;
    const hit = idxById.get(item.id);
    if (hit !== undefined) base[hit] = { ...base[hit], ...item };
    else additions.push(item);
  });
  return additions.length > 0 ? [...additions, ...base] : base;
}

export function mergeWithLockedAdminProducts(incoming?: AdminProduct[] | null): AdminProduct[] {
  const base = buildLockedAdminProducts();
  if (!Array.isArray(incoming) || incoming.length === 0) return base;
  const idxBySku = new Map<string, number>();
  base.forEach((p, i) => idxBySku.set(p.sku, i));
  const additions: AdminProduct[] = [];
  incoming.forEach((item) => {
    if (!item || !item.sku) return;
    const hit = idxBySku.get(item.sku);
    if (hit !== undefined) base[hit] = { ...base[hit], ...item };
    else additions.push(item);
  });
  return additions.length > 0 ? [...additions, ...base] : base;
}
