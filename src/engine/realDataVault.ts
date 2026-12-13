import { useEffect, useState } from 'react';
import {
  cloneLockedCustomers,
  cloneLockedOrders,
  cloneLockedProducts,
  cloneLockedRfqs,
  cloneLockedSuppliers,
  getLockedCoreCustomerById,
  mergeWithLockedCustomers,
  mergeWithLockedOrders,
  mergeWithLockedProducts,
  mergeWithLockedSuppliers,
  safeMergeCustomerRecord,
} from '../data/lockedCodebaseCore';
import { BranchId } from '../types/builder';
import {
  BulkImportEntity,
  ChunkedParseProgress,
  ProductBranchStock,
  RfqRecord,
  ScaleCustomer,
  ScaleCustomerSegment,
  ScaleOrder,
  ScaleOrderLineItem,
  ScaleProduct,
  ScaleSupplier,
  SyncEndpointConfig,
  VaultDatasetStats,
  VaultQueryIntentResult,
} from '../types/scaleEnterprise';
import {
  logInventoryMovement,
  registerVaultCloudBridge,
  syncEntityWriteToCloudWithRevision,
} from './cmsSyncGateway';
import { emitRawxActivity } from './rawxActivityBus';

const IDB_NAME = 'hh_real_data_vault_v2';
const IDB_VERSION = 1;
const IDB_STORE = 'vault';

const DEFAULT_ENDPOINTS: Record<BulkImportEntity, SyncEndpointConfig> = {
  customers: {
    entity: 'customers',
    url: '',
    sourceLabel: 'Google Apps Script / Sheet CSV / JSON',
    mode: 'merge',
    autoSyncMinutes: 0,
    lastSyncAt: null,
    lastSyncCount: 0,
    lastError: null,
  },
  suppliers: {
    entity: 'suppliers',
    url: '',
    sourceLabel: 'BayXBengal Sheet CSV / JSON',
    mode: 'merge',
    autoSyncMinutes: 0,
    lastSyncAt: null,
    lastSyncCount: 0,
    lastError: null,
  },
  orders: {
    entity: 'orders',
    url: '',
    sourceLabel: 'Orders Sheet CSV / JSON',
    mode: 'merge',
    autoSyncMinutes: 0,
    lastSyncAt: null,
    lastSyncCount: 0,
    lastError: null,
  },
  products: {
    entity: 'products',
    url: '',
    sourceLabel: 'Catalog SKU Sheet CSV / JSON',
    mode: 'merge',
    autoSyncMinutes: 0,
    lastSyncAt: null,
    lastSyncCount: 0,
    lastError: null,
  },
};

// ============================================================================
// 1. INDEXEDDB PERSISTENCE LAYER (ZERO 5MB LOCALSTORAGE CAP)
// ============================================================================
function openVaultDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openVaultDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut(key: string, value: unknown): Promise<void> {
  const db = await openVaultDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

// ============================================================================
// 2. IN-MEMORY INDEXED VAULT STATE (LOCKED CODEBASE CORE + MERGED ADDITIONS)
// ============================================================================
interface VaultMemory {
  booted: boolean;
  hydrating: boolean;
  hydratedFromIdb: boolean;
  customers: ScaleCustomer[];
  suppliers: ScaleSupplier[];
  orders: ScaleOrder[];
  products: ScaleProduct[];
  rfqs: RfqRecord[];
  customColumns: Record<BulkImportEntity, string[]>;
  syncEndpoints: Record<BulkImportEntity, SyncEndpointConfig>;
  customerSearchLines: string[];
  supplierSearchLines: string[];
  orderSearchLines: string[];
  productSearchLines: string[];
  customerPrefix2: Map<string, number[]>;
  supplierPrefix2: Map<string, number[]>;
  indexBuildMs: number;
}

const mem: VaultMemory = {
  booted: false,
  hydrating: false,
  hydratedFromIdb: false,
  customers: [],
  suppliers: [],
  orders: [],
  products: [],
  rfqs: [],
  customColumns: {
    customers: [],
    suppliers: [],
    orders: [],
    products: [],
  },
  syncEndpoints: { ...DEFAULT_ENDPOINTS },
  customerSearchLines: [],
  supplierSearchLines: [],
  orderSearchLines: [],
  productSearchLines: [],
  customerPrefix2: new Map(),
  supplierPrefix2: new Map(),
  indexBuildMs: 0,
};

const listeners = new Set<() => void>();
let snapshotVersion = 0;

function notifyListeners() {
  snapshotVersion += 1;
  listeners.forEach((fn) => fn());
}

function addTokenPrefixes(map: Map<string, number[]>, text: string, idx: number) {
  const tokens = text.split(/[\s,.\-_/|@:]+/);
  const seen = new Set<string>();
  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    if (tok.length < 2) continue;
    const p2 = tok.slice(0, 2);
    if (!seen.has(p2)) {
      seen.add(p2);
      let arr = map.get(p2);
      if (!arr) {
        arr = [];
        map.set(p2, arr);
      }
      arr.push(idx);
    }
  }
}

function customFieldsText(cf?: Record<string, string>): string {
  if (!cf) return '';
  return Object.values(cf).join(' ');
}

function rebuildSearchIndexes() {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const cLines = new Array<string>(mem.customers.length);
  const cPref = new Map<string, number[]>();
  for (let i = 0; i < mem.customers.length; i += 1) {
    const c = mem.customers[i];
    const seq = c.numericIndex ?? i + 1;
    const seqLabel = `#${String(seq).padStart(2, '0')} ${seq}`;
    const line = `${seqLabel} ${c.id} ${c.name} ${c.company || ''} ${c.email || ''} ${c.phone || ''} ${c.city || ''} ${c.country || ''} ${c.addressLine1 || ''} ${c.segment} ${c.tags.join(' ')} ${customFieldsText(c.customFields)}`.toLowerCase();
    cLines[i] = line;
    addTokenPrefixes(cPref, line, i);
  }

  const sLines = new Array<string>(mem.suppliers.length);
  const sPref = new Map<string, number[]>();
  for (let i = 0; i < mem.suppliers.length; i += 1) {
    const s = mem.suppliers[i];
    const line = `${s.id} ${s.name} ${s.division} ${s.district} ${s.country} ${s.compliance.join(' ')} ${s.contactEmail || ''} ${s.phone || ''} ${s.contactPerson || ''} ${s.factoryAddress || ''} ${s.epbId || ''} ${customFieldsText(s.customFields)}`.toLowerCase();
    sLines[i] = line;
    addTokenPrefixes(sPref, line, i);
  }

  const oLines = new Array<string>(mem.orders.length);
  for (let i = 0; i < mem.orders.length; i += 1) {
    const o = mem.orders[i];
    oLines[i] = `${o.orderNumber} ${o.customerId} ${o.customerName} ${o.company || ''} ${o.customerEmail || ''} ${o.customerPhone || ''} ${o.customerAddress || ''} ${o.supplierId || ''} ${o.supplierName || ''} ${o.skuSummary} ${o.destination} ${o.status} ${o.paymentStatus || ''} ${o.fulfillmentStatus || ''} ${o.source || ''} ${o.channel} ${customFieldsText(o.customFields)}`.toLowerCase();
  }

  const pLines = new Array<string>(mem.products.length);
  for (let i = 0; i < mem.products.length; i += 1) {
    const p = mem.products[i];
    pLines[i] = `${p.sku} ${p.title} ${p.collection} ${p.category} ${p.brandMark} ${p.gsmOrMm || ''} ${p.hardwareGrade || ''} ${(p.tags || []).join(' ')} ${p.supplierId || ''} ${customFieldsText(p.customFields)}`.toLowerCase();
  }

  mem.customerSearchLines = cLines;
  mem.customerPrefix2 = cPref;
  mem.supplierSearchLines = sLines;
  mem.supplierPrefix2 = sPref;
  mem.orderSearchLines = oLines;
  mem.productSearchLines = pLines;

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  mem.indexBuildMs = Math.max(0.5, Number((t1 - t0).toFixed(1)));
}

function normalizeProductBranchStock(p: ScaleProduct): ProductBranchStock {
  if (p.branchStock) {
    return {
      BD_D2C: Math.max(0, Number(p.branchStock.BD_D2C) || 0),
      EU_WHOLESALE: Math.max(0, Number(p.branchStock.EU_WHOLESALE) || 0),
      JP_EXPORT: Math.max(0, Number(p.branchStock.JP_EXPORT) || 0),
    };
  }
  const total = Math.max(0, Number(p.stock) || 0);
  if (p.branchId === 'EU_WHOLESALE') {
    return { BD_D2C: 0, EU_WHOLESALE: total, JP_EXPORT: 0 };
  }
  if (p.branchId === 'JP_EXPORT') {
    return { BD_D2C: 0, EU_WHOLESALE: 0, JP_EXPORT: total };
  }
  return { BD_D2C: total, EU_WHOLESALE: 0, JP_EXPORT: 0 };
}

export function mergeCloudVaultRecords(
  entity: 'orders' | 'products' | 'customers' | 'suppliers',
  records: Record<string, unknown>[]
) {
  ensureVaultBooted();
  if (!Array.isArray(records) || records.length === 0) return;

  const mergeList = <T extends { id: string; updatedAt?: string | null }>(
    current: T[],
    incoming: T[]
  ): T[] => {
    const map = new Map<string, T>();
    current.forEach((item) => map.set(item.id, item));
    incoming.forEach((docItem) => {
      if (!docItem || !docItem.id) return;
      const prev = map.get(docItem.id);
      if (!prev) {
        map.set(docItem.id, docItem);
        return;
      }
      const prevTs = prev.updatedAt ? Date.parse(prev.updatedAt) : 0;
      const nextTs = docItem.updatedAt ? Date.parse(docItem.updatedAt) : 0;
      if (nextTs >= prevTs) {
        map.set(docItem.id, {
          ...prev,
          ...docItem,
          extraRaw: {
            ...((prev as Record<string, unknown>).extraRaw as Record<string, unknown> | undefined),
            ...((docItem as Record<string, unknown>).extraRaw as Record<string, unknown> | undefined),
          },
        });
      }
    });
    return Array.from(map.values());
  };

  if (entity === 'customers') {
    const incoming = records as unknown as ScaleCustomer[];
    const map = new Map<string, ScaleCustomer>();
    mem.customers.forEach((c) => map.set(c.id, c));
    incoming.forEach((docItem) => {
      if (!docItem || !docItem.id) return;
      const coreAnchor = getLockedCoreCustomerById(docItem.id);
      const prev = map.get(docItem.id) || coreAnchor;
      if (!prev) {
        map.set(docItem.id, docItem);
        return;
      }
      const prevTs = prev.updatedAt ? Date.parse(prev.updatedAt) : 0;
      const nextTs = docItem.updatedAt ? Date.parse(docItem.updatedAt) : 0;
      const merged =
        nextTs >= prevTs
          ? safeMergeCustomerRecord(prev, docItem)
          : safeMergeCustomerRecord(docItem, prev);
      map.set(
        docItem.id,
        coreAnchor ? safeMergeCustomerRecord(coreAnchor, merged) : merged
      );
    });
    mem.customers = Array.from(map.values()).map((c, idx) => ({
      ...c,
      numericIndex: c.numericIndex ?? idx + 1,
    }));
    void idbPut('customers', mem.customers);
  } else if (entity === 'suppliers') {
    mem.suppliers = mergeList(mem.suppliers, records as unknown as ScaleSupplier[]);
    void idbPut('suppliers', mem.suppliers);
  } else if (entity === 'orders') {
    mem.orders = mergeList(mem.orders, records as unknown as ScaleOrder[]);
    void idbPut('orders', mem.orders);
  } else if (entity === 'products') {
    mem.products = mergeList(mem.products, records as unknown as ScaleProduct[]);
    void idbPut('products', mem.products);
  }
  rebuildSearchIndexes();
  notifyListeners();
}

function ensureVaultBooted() {
  if (mem.booted) return;
  mem.booted = true;
  mem.customers = cloneLockedCustomers();
  mem.suppliers = cloneLockedSuppliers();
  mem.orders = cloneLockedOrders();
  mem.products = cloneLockedProducts();
  mem.rfqs = cloneLockedRfqs();
  rebuildSearchIndexes();
  registerVaultCloudBridge({
    mergeCloudRecords: mergeCloudVaultRecords,
  });
  void hydrateVaultFromIdb();
}

export async function hydrateVaultFromIdb(): Promise<void> {
  if (mem.hydrating) return;
  mem.hydrating = true;
  try {
    const [idbCust, idbSup, idbOrd, idbProd, idbRfq, idbCols, idbEps] = await Promise.all([
      idbGet<ScaleCustomer[]>('customers'),
      idbGet<ScaleSupplier[]>('suppliers'),
      idbGet<ScaleOrder[]>('orders'),
      idbGet<ScaleProduct[]>('products'),
      idbGet<RfqRecord[]>('rfqs'),
      idbGet<Record<BulkImportEntity, string[]>>('customColumns'),
      idbGet<Record<BulkImportEntity, SyncEndpointConfig>>('syncEndpoints'),
    ]);

    mem.customers = mergeWithLockedCustomers(idbCust);
    mem.suppliers = mergeWithLockedSuppliers(idbSup);
    mem.orders = mergeWithLockedOrders(idbOrd);
    mem.products = mergeWithLockedProducts(idbProd);
    if (Array.isArray(idbRfq) && idbRfq.length > 0) {
      mem.rfqs = idbRfq;
    } else {
      mem.rfqs = cloneLockedRfqs();
    }
    if (idbCols && typeof idbCols === 'object') {
      mem.customColumns = {
        customers: Array.isArray(idbCols.customers) ? idbCols.customers : [],
        suppliers: Array.isArray(idbCols.suppliers) ? idbCols.suppliers : [],
        orders: Array.isArray(idbCols.orders) ? idbCols.orders : [],
        products: Array.isArray(idbCols.products) ? idbCols.products : [],
      };
    }
    if (idbEps && typeof idbEps === 'object') {
      mem.syncEndpoints = {
        customers: { ...DEFAULT_ENDPOINTS.customers, ...(idbEps.customers || {}) },
        suppliers: { ...DEFAULT_ENDPOINTS.suppliers, ...(idbEps.suppliers || {}) },
        orders: { ...DEFAULT_ENDPOINTS.orders, ...(idbEps.orders || {}) },
        products: { ...DEFAULT_ENDPOINTS.products, ...(idbEps.products || {}) },
      };
    }

    mem.hydratedFromIdb = true;
    rebuildSearchIndexes();
    notifyListeners();
  } finally {
    mem.hydrating = false;
  }
}

// ============================================================================
// 3. HIGH-SPEED SUB-30ms QUERIES & DYNAMIC FILTERING
// ============================================================================
export interface CustomerQueryParams {
  query: string;
  segment: string;
  branch: BranchId;
  sortBy: 'id_asc' | 'ltv_desc' | 'orders_desc';
  page: number;
  pageSize: number;
  archivedMode?: 'active' | 'archived' | 'all';
}

export interface CustomerQueryResult {
  pageItems: ScaleCustomer[];
  totalMatched: number;
  queryMs: number;
  totalLtvBdt: number;
  repeatCount: number;
  repeatRatePct: number;
}

export function queryVaultCustomers(params: CustomerQueryParams): CustomerQueryResult {
  ensureVaultBooted();
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const q = params.query.trim().toLowerCase();
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
  let candidateIndices: number[] | null = null;

  if (tokens.length > 0 && tokens[0].length >= 2) {
    candidateIndices = mem.customerPrefix2.get(tokens[0].slice(0, 2)) || [];
  }

  const matched: ScaleCustomer[] = [];
  let totalLtvBdt = 0;
  let repeatCount = 0;
  const archivedMode = params.archivedMode || 'active';

  const inspectIndex = (i: number) => {
    const c = mem.customers[i];
    if (!c) return;
    if (archivedMode === 'active' && c.archived) return;
    if (archivedMode === 'archived' && !c.archived) return;
    if (params.branch !== 'ALL' && c.branchId !== params.branch) return;
    if (params.segment === 'Repeat 5+ Orders') {
      if (c.ordersCount < 5) return;
    } else if (
      params.segment !== 'All' &&
      c.segment !== params.segment &&
      !c.tags.includes(params.segment)
    ) {
      return;
    }
    if (tokens.length > 0) {
      const line = mem.customerSearchLines[i] || '';
      for (let t = 0; t < tokens.length; t += 1) {
        if (!line.includes(tokens[t])) return;
      }
    }
    matched.push(c);
    totalLtvBdt += c.lifetimeSpendBdt;
    if (c.ordersCount >= 5) repeatCount += 1;
  };

  if (candidateIndices !== null) {
    for (let k = 0; k < candidateIndices.length; k += 1) {
      inspectIndex(candidateIndices[k]);
    }
  } else {
    for (let i = 0; i < mem.customers.length; i += 1) {
      inspectIndex(i);
    }
  }

  if (params.sortBy === 'ltv_desc') {
    matched.sort((a, b) => b.lifetimeSpendBdt - a.lifetimeSpendBdt);
  } else if (params.sortBy === 'orders_desc') {
    matched.sort((a, b) => b.ordersCount - a.ordersCount);
  }

  const start = Math.max(0, (params.page - 1) * params.pageSize);
  const pageItems = matched.slice(start, start + params.pageSize);
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    pageItems,
    totalMatched: matched.length,
    queryMs: Math.max(0.2, Number((t1 - t0).toFixed(1))),
    totalLtvBdt,
    repeatCount,
    repeatRatePct: matched.length > 0 ? Number(((repeatCount / matched.length) * 100).toFixed(1)) : 0,
  };
}

export interface SupplierQueryParams {
  query: string;
  division: string;
  district: string;
  compliance: string;
  maxMoq: number | null;
  only72hSample: boolean;
  page: number;
  pageSize: number;
  archivedMode?: 'active' | 'archived' | 'all';
}

export interface SupplierQueryResult {
  pageItems: ScaleSupplier[];
  totalMatched: number;
  queryMs: number;
  sample72hCount: number;
  lwgGoldCount: number;
}

export function queryVaultSuppliers(params: SupplierQueryParams): SupplierQueryResult {
  ensureVaultBooted();
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const q = params.query.trim().toLowerCase();
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
  let candidateIndices: number[] | null = null;

  if (tokens.length > 0 && tokens[0].length >= 2) {
    candidateIndices = mem.supplierPrefix2.get(tokens[0].slice(0, 2)) || [];
  }

  const matched: ScaleSupplier[] = [];
  let sample72hCount = 0;
  let lwgGoldCount = 0;
  const archivedMode = params.archivedMode || 'active';

  const inspectIndex = (i: number) => {
    const s = mem.suppliers[i];
    if (!s) return;
    if (archivedMode === 'active' && s.archived) return;
    if (archivedMode === 'archived' && !s.archived) return;
    if (params.division !== 'All' && !s.division.toLowerCase().includes(params.division.toLowerCase())) return;
    if (params.district !== 'All' && s.district !== params.district) return;
    if (
      params.compliance !== 'All' &&
      !s.compliance.some((c) => c.toLowerCase().includes(params.compliance.toLowerCase()))
    ) {
      return;
    }
    if (params.maxMoq !== null && (s.moq === null || s.moq > params.maxMoq)) return;
    if (params.only72hSample && !s.sample72h) return;
    if (tokens.length > 0) {
      const line = mem.supplierSearchLines[i] || '';
      for (let t = 0; t < tokens.length; t += 1) {
        if (!line.includes(tokens[t])) return;
      }
    }
    matched.push(s);
    if (s.sample72h) sample72hCount += 1;
    if (s.compliance.some((c) => /lwg|oeko|bsci/i.test(c))) lwgGoldCount += 1;
  };

  if (candidateIndices !== null) {
    for (let k = 0; k < candidateIndices.length; k += 1) {
      inspectIndex(candidateIndices[k]);
    }
  } else {
    for (let i = 0; i < mem.suppliers.length; i += 1) {
      inspectIndex(i);
    }
  }

  const start = Math.max(0, (params.page - 1) * params.pageSize);
  const pageItems = matched.slice(start, start + params.pageSize);
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    pageItems,
    totalMatched: matched.length,
    queryMs: Math.max(0.2, Number((t1 - t0).toFixed(1))),
    sample72hCount,
    lwgGoldCount,
  };
}

// ============================================================================
// 4. NATURAL-LANGUAGE LOCAL BRAIN QUERY OVER REAL VAULT RECORDS
// ============================================================================
export function queryVaultBrain(prompt: string): VaultQueryIntentResult {
  ensureVaultBooted();
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const q = prompt.toLowerCase();

  if (/supplier|factory|mill|tannery|gazipur|dhaka|narayanganj|chittagong|chattogram|narsingdi|bsci|sedex|oeko|wrap|moq|bonded/.test(q)) {
    const districtsSet = new Set<string>();
    for (let i = 0; i < mem.suppliers.length; i += 1) {
      if (mem.suppliers[i].district) districtsSet.add(mem.suppliers[i].district);
    }
    const matchedDistrict =
      Array.from(districtsSet).find((d) => q.includes(d.toLowerCase())) || 'All';
    const matchedCompliance = q.includes('oeko')
      ? 'OEKO-TEX'
      : q.includes('bsci')
        ? 'BSCI'
        : q.includes('sedex')
          ? 'Sedex'
          : q.includes('wrap')
            ? 'WRAP'
            : q.includes('iso')
              ? 'ISO 9001'
              : 'All';
    const moqMatch = q.match(/(?:under|below|<=|<|max)\s*(\d+)\s*(?:moq)?/);
    const maxMoq = moqMatch ? parseInt(moqMatch[1], 10) : null;

    const res = queryVaultSuppliers({
      query: '',
      division: 'All',
      district: matchedDistrict,
      compliance: matchedCompliance,
      maxMoq,
      only72hSample: false,
      page: 1,
      pageSize: 8,
    });

    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      matched: true,
      entityType: 'suppliers',
      titleEn:
        mem.suppliers.length === 0
          ? 'Suppliers Vault is empty (0 records)'
          : `Matched ${res.totalMatched.toLocaleString()} Suppliers (of ${mem.suppliers.length.toLocaleString()})`,
      titleBn:
        mem.suppliers.length === 0
          ? 'সাপ্লায়ার ভল্টে কোনো ডেটা নেই (০ রেকর্ড)'
          : `${mem.suppliers.length.toLocaleString()}টি সাপ্লায়ারের মধ্যে ${res.totalMatched.toLocaleString()}টি মিলেছে`,
      latencyMs: Math.max(1, Math.round(t1 - t0)),
      totalMatched: res.totalMatched,
      summaryTokens: [
        matchedDistrict !== 'All' ? matchedDistrict : 'ALL DISTRICTS',
        matchedCompliance !== 'All' ? matchedCompliance : 'VERIFIED RMG',
        maxMoq ? `MOQ <= ${maxMoq}` : 'ALL MOQ',
      ],
      targetNav: 'Suppliers',
      previewRows: res.pageItems.map((s, idx) => {
        const shortNum = String(s.numericIndex ?? idx + 1).padStart(2, '0');
        return {
          id: s.id,
          primary: `${shortNum} · ${s.name}`,
          secondary: `${s.district || '—'}${s.country ? `, ${s.country}` : ''} · ${s.division || '—'}`,
          metric: s.moqDisplay || (s.moq != null ? `MOQ ${s.moq}` : 'MOQ —'),
          badge: s.leadTimeDays != null ? `${s.leadTimeDays}D LEAD` : s.bondStatus || 'VERIFIED',
        };
      }),
    };
  }

  if (/customer|buyer|client|vip|b2b|wholesale|dhaka|repeat|retail|pos/.test(q)) {
    const placeTokens = ['dhaka', 'chittagong', 'chattogram', 'sylhet', 'uk', 'united kingdom', 'netherlands'];
    const placeToken = placeTokens.find((p) => q.includes(p)) || '';
    const wantsRepeat = /repeat|5\+/.test(q);
    const seg = wantsRepeat ? 'Repeat 5+ Orders' : 'All';

    const res = queryVaultCustomers({
      query: placeToken,
      segment: seg,
      branch: 'ALL',
      sortBy: /top|ltv|highest/.test(q) ? 'ltv_desc' : 'orders_desc',
      page: 1,
      pageSize: 8,
    });

    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      matched: true,
      entityType: 'customers',
      titleEn:
        mem.customers.length === 0
          ? 'Customers Vault is empty (0 records)'
          : `Matched ${res.totalMatched.toLocaleString()} Customers (of ${mem.customers.length.toLocaleString()})`,
      titleBn:
        mem.customers.length === 0
          ? 'গ্রাহক ভল্টে কোনো ডেটা নেই (০ রেকর্ড)'
          : `${mem.customers.length.toLocaleString()} গ্রাহকের মধ্যে ${res.totalMatched.toLocaleString()}টি মিল`,
      latencyMs: Math.max(1, Math.round(t1 - t0)),
      totalMatched: res.totalMatched,
      summaryTokens: [
        placeToken ? placeToken.toUpperCase() : 'ALL REGIONS',
        `REPEAT ${res.repeatRatePct}%`,
        `LTV ৳${Math.round(res.totalLtvBdt / 1000).toLocaleString()}K`,
      ],
      targetNav: 'Customers',
      previewRows: res.pageItems.map((c) => ({
        id: c.id,
        primary: `${c.id} · ${c.company || c.name}`,
        secondary: `${[c.city, c.country].filter(Boolean).join(', ') || '—'} · ${c.ordersCount} orders`,
        metric: `৳${c.lifetimeSpendBdt.toLocaleString()}`,
        badge: c.tags[0] || c.segment,
      })),
    };
  }

  if (/order|open|completed|unfulfilled|fulfilled|delivered|paid|unpaid|pending|hh-|invoice/.test(q)) {
    const statusTarget = q.includes('completed')
      ? 'completed'
      : q.includes('open')
        ? 'open'
        : q.includes('unpaid')
          ? 'unpaid'
          : q.includes('paid')
            ? 'paid'
            : q.includes('delivered')
              ? 'delivered'
              : q.includes('unfulfilled')
                ? 'unfulfilled'
                : q.includes('fulfilled')
                  ? 'fulfilled'
                  : 'All';

    const matchedOrders = mem.orders.filter((o) => {
      if (statusTarget === 'All') return true;
      return (
        o.status.toLowerCase() === statusTarget ||
        (o.paymentStatus || '').toLowerCase() === statusTarget ||
        (o.fulfillmentStatus || '').toLowerCase() === statusTarget
      );
    });

    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      matched: true,
      entityType: 'orders',
      titleEn:
        mem.orders.length === 0
          ? 'Orders Vault is empty (0 records)'
          : `Matched ${matchedOrders.length} Orders (${statusTarget})`,
      titleBn:
        mem.orders.length === 0
          ? 'অর্ডার ভল্টে কোনো ডেটা নেই (০ রেকর্ড)'
          : `${matchedOrders.length}টি অর্ডার পাওয়া গেছে`,
      latencyMs: Math.max(1, Math.round(t1 - t0)),
      totalMatched: matchedOrders.length,
      summaryTokens: [
        statusTarget.toUpperCase(),
        `${matchedOrders.reduce((s, o) => s + o.totalUnits, 0).toLocaleString()} UNITS`,
        `৳${matchedOrders.reduce((s, o) => s + o.totalBdt, 0).toLocaleString()}`,
      ],
      targetNav: 'Orders',
      previewRows: matchedOrders.slice(0, 8).map((o) => ({
        id: o.id,
        primary: `${o.orderNumber} · ${o.company || o.customerName}`,
        secondary: `${o.customerId || '—'} · ${o.skuSummary}`,
        metric: o.totalDisplay,
        badge: o.status,
      })),
    };
  }

  if (/sku|product|tee|leather|wallet|belt|briefcase|cardholder|folio|stock/.test(q)) {
    const terms = q
      .split(/\s+/)
      .filter((w) => w.length > 2 && !['show', 'find', 'list', 'all', 'products', 'skus'].includes(w));
    const matchedProds = mem.products.filter((p, idx) => {
      if (terms.length === 0) return true;
      const line = mem.productSearchLines[idx] || `${p.sku} ${p.title}`.toLowerCase();
      return terms.some((t) => line.includes(t));
    });

    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      matched: true,
      entityType: 'products',
      titleEn:
        mem.products.length === 0
          ? 'Products Vault is empty (0 SKUs)'
          : `Matched ${matchedProds.length} Catalog SKUs`,
      titleBn:
        mem.products.length === 0
          ? 'পণ্য ভল্টে কোনো SKU নেই (০ রেকর্ড)'
          : `${matchedProds.length}টি পণ্য SKU পাওয়া গেছে`,
      latencyMs: Math.max(1, Math.round(t1 - t0)),
      totalMatched: matchedProds.length,
      summaryTokens: [`${mem.products.length} TOTAL SKUs`],
      targetNav: 'Products',
      previewRows: matchedProds.slice(0, 8).map((p) => ({
        id: p.id,
        primary: `${p.sku} · ${p.title}`,
        secondary: `${p.category} · ${p.brandMark}`,
        metric: `৳${p.priceBdt.toLocaleString()}`,
        badge: `${p.stock} IN STOCK`,
      })),
    };
  }

  return {
    matched: false,
    entityType: 'customers',
    titleEn: '',
    titleBn: '',
    latencyMs: 0,
    totalMatched: 0,
    summaryTokens: [],
    targetNav: 'Customers',
    previewRows: [],
  };
}

// ============================================================================
// 5. STATS, ACCESSORS & CRUD MUTATIONS (PERSISTED IN INDEXEDDB)
// ============================================================================
export function computeVaultStats(): VaultDatasetStats {
  ensureVaultBooted();
  const activeOrders = mem.orders.filter((o) => !o.archived);
  const activeCustomers = mem.customers.filter((c) => !c.archived);
  const activeSuppliers = mem.suppliers.filter((s) => !s.archived);
  const activeProducts = mem.products.filter((p) => !p.archived);

  let totalGmvBdt = 0;
  let openProductionOrders = 0;
  for (let i = 0; i < activeOrders.length; i += 1) {
    const o = activeOrders[i];
    totalGmvBdt += o.totalBdt;
    const isCompleted =
      ['completed', 'delivered', 'fulfilled'].includes((o.status || '').toLowerCase()) ||
      ['delivered', 'fulfilled'].includes((o.fulfillmentStatus || '').toLowerCase());
    if (!isCompleted) openProductionOrders += 1;
  }

  let totalCustomerLtvBdt = 0;
  let repeatCustomersCount = 0;
  for (let i = 0; i < activeCustomers.length; i += 1) {
    const c = activeCustomers[i];
    totalCustomerLtvBdt += c.lifetimeSpendBdt;
    if (c.ordersCount >= 5) repeatCustomersCount += 1;
  }

  const ordersCount = activeOrders.length;
  const totalRecords =
    activeCustomers.length + activeSuppliers.length + ordersCount + activeProducts.length;

  return {
    customersCount: activeCustomers.length,
    suppliersCount: activeSuppliers.length,
    ordersCount,
    productsCount: activeProducts.length,
    rfqsCount: mem.rfqs.length,
    totalRecords,
    totalGmvBdt,
    avgOrderValueBdt: ordersCount > 0 ? Math.round(totalGmvBdt / ordersCount) : 0,
    openProductionOrders,
    totalCustomerLtvBdt,
    repeatCustomersCount,
    repeatRatePct:
      activeCustomers.length > 0
        ? Number(((repeatCustomersCount / activeCustomers.length) * 100).toFixed(1))
        : 0,
    hydratedFromIdb: mem.hydratedFromIdb,
    lockedCoreSynced: true,
    indexBuildMs: mem.indexBuildMs,
  };
}

export function getVaultSnapshot() {
  ensureVaultBooted();
  return {
    version: snapshotVersion,
    customers: mem.customers,
    suppliers: mem.suppliers,
    orders: mem.orders,
    products: mem.products,
    rfqs: mem.rfqs,
    customColumns: mem.customColumns,
    syncEndpoints: mem.syncEndpoints,
    stats: computeVaultStats(),
  };
}

export function addVaultCustomer(input: {
  id?: string;
  name: string;
  company?: string;
  email: string;
  phone: string;
  segment: ScaleCustomerSegment | string;
  city: string;
  country: string;
  addressLine1?: string;
}): ScaleCustomer {
  ensureVaultBooted();
  const nextNum = mem.customers.length + 1;
  const id = input.id?.trim() || `CUST-${String(nextNum).padStart(5, '0')}`;
  const branchId: Exclude<BranchId, 'ALL'> =
    input.country.toLowerCase().includes('japan')
      ? 'JP_EXPORT'
      : input.country.toLowerCase().includes('bangladesh') || !input.country.trim()
        ? 'BD_D2C'
        : 'EU_WHOLESALE';
  const ts = new Date().toISOString();

  const customer: ScaleCustomer = {
    id,
    numericIndex: nextNum,
    name: input.name.trim(),
    company: input.company?.trim() || undefined,
    email: input.email.trim() || null,
    phone: input.phone.trim() || null,
    segment: input.segment,
    branchId,
    city: input.city.trim() || null,
    country: input.country.trim() || null,
    addressLine1: input.addressLine1?.trim() || null,
    tags: input.segment ? [input.segment] : [],
    ordersCount: 0,
    lifetimeSpendBdt: 0,
    lastOrderAt: null,
    createdAt: ts.slice(0, 10),
    updatedAt: ts,
    version: 1,
    schemaVersion: 1,
    archived: false,
  };

  mem.customers = [customer, ...mem.customers];
  rebuildSearchIndexes();
  void idbPut('customers', mem.customers);
  notifyListeners();

  void syncEntityWriteToCloudWithRevision({
    collection: 'customers',
    docId: customer.id,
    payload: customer as unknown as Record<string, unknown>,
    operation: 'create',
    changedFields: ['name', 'email', 'phone', 'addressLine1', 'segment', 'city', 'country'],
  });
  emitRawxActivity({
    type: 'SECTION_UPDATED',
    title: `Customer Added · ${customer.name}`,
    detail: `${customer.segment} · ${[customer.addressLine1, customer.city, customer.country].filter(Boolean).join(', ') || 'Dhaka'}`,
    routeOrSku: customer.id,
    actor: 'Shopify CRM',
  });

  return customer;
}

export function updateVaultCustomer(
  customerId: string,
  patch: Partial<ScaleCustomer>
): ScaleCustomer | null {
  ensureVaultBooted();
  let updated: ScaleCustomer | null = null;
  const ts = new Date().toISOString();
  const coreAnchor = getLockedCoreCustomerById(customerId);
  mem.customers = mem.customers.map((c) => {
    if (c.id !== customerId) return c;
    const base = coreAnchor ? safeMergeCustomerRecord(coreAnchor, c) : c;
    const merged = safeMergeCustomerRecord(base, patch);
    updated = {
      ...merged,
      version: (c.version || 1) + 1,
      schemaVersion: 1,
      updatedAt: ts,
    };
    return updated;
  });
  if (!updated) return null;
  rebuildSearchIndexes();
  void idbPut('customers', mem.customers);
  notifyListeners();

  const saved = updated as ScaleCustomer;
  void syncEntityWriteToCloudWithRevision({
    collection: 'customers',
    docId: saved.id,
    payload: saved as unknown as Record<string, unknown>,
    operation: patch.archived === true ? 'archive' : patch.archived === false ? 'restore' : 'update',
    changedFields: Object.keys(patch),
  });
  return saved;
}

export function archiveVaultCustomer(customerId: string): void {
  updateVaultCustomer(customerId, {
    archived: true,
    archivedAt: new Date().toISOString(),
  });
}

export function restoreVaultCustomer(customerId: string): void {
  updateVaultCustomer(customerId, {
    archived: false,
    archivedAt: null,
    archivedByUid: null,
  });
}

export function addVaultSupplier(input: {
  name: string;
  division: string;
  district: string;
  country?: string;
  moq?: number | null;
  leadTimeDays?: number | null;
  contactEmail?: string | null;
  phone?: string | null;
  compliance?: string[];
  bondStatus?: string | null;
}): ScaleSupplier {
  ensureVaultBooted();
  const nextIndex = mem.suppliers.length + 1;
  const id = `SUP-${String(nextIndex).padStart(4, '0')}`;
  const ts = new Date().toISOString();
  const supplier: ScaleSupplier = {
    id,
    numericIndex: nextIndex,
    name: input.name.trim(),
    division: input.division.trim() || 'Apparel & Leather',
    district: input.district.trim() || 'Dhaka',
    country: input.country?.trim() || 'Bangladesh',
    compliance: input.compliance && input.compliance.length > 0 ? input.compliance : [],
    moq: input.moq ?? null,
    moqDisplay: input.moq ? `${input.moq} units` : null,
    sample72h: false,
    leadTimeDays: input.leadTimeDays ?? null,
    rating: null,
    capacityMonthly: null,
    contactEmail: input.contactEmail?.trim() || null,
    phone: input.phone?.trim() || null,
    bondStatus: input.bondStatus?.trim() || null,
    bayxUrl: null,
    verified: true,
    createdAt: ts,
    updatedAt: ts,
    version: 1,
    schemaVersion: 1,
    archived: false,
  };
  mem.suppliers = [supplier, ...mem.suppliers];
  rebuildSearchIndexes();
  void idbPut('suppliers', mem.suppliers);
  notifyListeners();

  void syncEntityWriteToCloudWithRevision({
    collection: 'suppliers',
    docId: supplier.id,
    payload: supplier as unknown as Record<string, unknown>,
    operation: 'create',
    changedFields: ['name', 'division', 'district', 'moq'],
  });
  emitRawxActivity({
    type: 'SECTION_UPDATED',
    title: `Supplier Added · ${supplier.name}`,
    detail: `${String(nextIndex).padStart(2, '0')} · ${supplier.division} · ${supplier.district}`,
    routeOrSku: supplier.id,
    actor: 'Magento Vendors',
  });
  return supplier;
}

export function updateVaultSupplier(
  supplierId: string,
  patch: Partial<ScaleSupplier>
): ScaleSupplier | null {
  ensureVaultBooted();
  let updated: ScaleSupplier | null = null;
  const ts = new Date().toISOString();
  mem.suppliers = mem.suppliers.map((s) => {
    if (s.id !== supplierId) return s;
    updated = {
      ...s,
      ...patch,
      version: (s.version || 1) + 1,
      schemaVersion: 1,
      updatedAt: ts,
    };
    return updated;
  });
  if (!updated) return null;
  rebuildSearchIndexes();
  void idbPut('suppliers', mem.suppliers);
  notifyListeners();

  const saved = updated as ScaleSupplier;
  void syncEntityWriteToCloudWithRevision({
    collection: 'suppliers',
    docId: saved.id,
    payload: saved as unknown as Record<string, unknown>,
    operation: patch.archived === true ? 'archive' : patch.archived === false ? 'restore' : 'update',
    changedFields: Object.keys(patch),
  });
  return saved;
}

export function archiveVaultSupplier(supplierId: string): void {
  updateVaultSupplier(supplierId, {
    archived: true,
    archivedAt: new Date().toISOString(),
  });
}

export function restoreVaultSupplier(supplierId: string): void {
  updateVaultSupplier(supplierId, {
    archived: false,
    archivedAt: null,
    archivedByUid: null,
  });
}

export function updateVaultOrdersStatus(orderIds: string[], nextStatus: string) {
  ensureVaultBooted();
  const idSet = new Set(orderIds);
  const ts = new Date().toISOString();
  const touched: ScaleOrder[] = [];
  mem.orders = mem.orders.map((o) => {
    if (!idSet.has(o.id)) return o;
    const next: ScaleOrder = {
      ...o,
      status: nextStatus,
      fulfillmentStatus:
        nextStatus.toLowerCase() === 'fulfilled' || nextStatus.toLowerCase() === 'delivered' || nextStatus.toLowerCase() === 'completed'
          ? 'fulfilled'
          : o.fulfillmentStatus,
      version: (o.version || 1) + 1,
      schemaVersion: 1,
      updatedAt: ts,
    };
    touched.push(next);
    return next;
  });
  rebuildSearchIndexes();
  void idbPut('orders', mem.orders);
  notifyListeners();

  touched.forEach((o) => {
    void syncEntityWriteToCloudWithRevision({
      collection: 'orders',
      docId: o.id,
      payload: o as unknown as Record<string, unknown>,
      operation: 'update',
      changedFields: ['status'],
    });
  });
}

export function updateVaultOrder(orderId: string, patch: Partial<ScaleOrder>): ScaleOrder | null {
  ensureVaultBooted();
  let updated: ScaleOrder | null = null;
  const ts = new Date().toISOString();
  mem.orders = mem.orders.map((o) => {
    if (o.id !== orderId) return o;
    updated = {
      ...o,
      ...patch,
      version: (o.version || 1) + 1,
      schemaVersion: 1,
      updatedAt: ts,
    };
    return updated;
  });
  if (!updated) return null;
  rebuildSearchIndexes();
  void idbPut('orders', mem.orders);
  notifyListeners();

  const saved = updated as ScaleOrder;
  void syncEntityWriteToCloudWithRevision({
    collection: 'orders',
    docId: saved.id,
    payload: saved as unknown as Record<string, unknown>,
    operation: patch.archived === true ? 'archive' : patch.archived === false ? 'restore' : 'update',
    changedFields: Object.keys(patch),
  });
  return saved;
}

export function archiveVaultOrder(orderId: string): void {
  updateVaultOrder(orderId, {
    archived: true,
    archivedAt: new Date().toISOString(),
  });
}

export function restoreVaultOrder(orderId: string): void {
  updateVaultOrder(orderId, {
    archived: false,
    archivedAt: null,
    archivedByUid: null,
  });
}

export function createVaultOrder(input: {
  customerId?: string;
  customerName: string;
  customerEmail?: string | null;
  customerPhone?: string | null;
  sku: string;
  productTitle?: string;
  qty: number;
  unitPriceBdt: number;
  branchId: Exclude<BranchId, 'ALL'>;
  channel?: string;
  destination?: string;
  paymentMethod?: string | null;
  status?: string;
  notes?: string | null;
}): ScaleOrder {
  ensureVaultBooted();
  const ts = new Date().toISOString();
  const qty = Math.max(1, Math.round(input.qty || 1));
  const matchedProd = mem.products.find(
    (p) => p.sku.toLowerCase() === input.sku.trim().toLowerCase()
  );
  const unitPriceBdt = Math.max(
    0,
    Math.round(input.unitPriceBdt || matchedProd?.priceBdt || 0)
  );
  const totalBdt = unitPriceBdt * qty;
  const orderNumber = `HH-${String(1045 + mem.orders.length).padStart(4, '0')}`;

  const matchedCustomer = input.customerId
    ? mem.customers.find((c) => c.id === input.customerId)
    : mem.customers.find(
        (c) =>
          (input.customerEmail &&
            c.email &&
            c.email.toLowerCase() === input.customerEmail.toLowerCase()) ||
          c.name.toLowerCase() === input.customerName.trim().toLowerCase()
      );

  const newOrder: ScaleOrder = {
    id: `ord-${Date.now().toString(36)}`,
    orderNumber,
    customerId: matchedCustomer?.id || input.customerId || '',
    customerName: input.customerName.trim() || matchedCustomer?.name || 'Walk-In Customer',
    customerEmail: input.customerEmail ?? matchedCustomer?.email ?? null,
    customerPhone: input.customerPhone ?? matchedCustomer?.phone ?? null,
    supplierId: matchedProd?.supplierId || null,
    supplierName: null,
    branchId: input.branchId,
    channel: input.channel || 'Admin CMS',
    source: input.channel || 'Admin CMS',
    status: input.status || 'Paid',
    paymentStatus: input.status === 'Pending' ? 'pending' : 'paid',
    fulfillmentStatus: 'unfulfilled',
    paymentMethod: input.paymentMethod || 'Direct / Invoice',
    incoterm: input.branchId === 'BD_D2C' ? 'DDU' : 'FOB',
    lineItems: [
      {
        sku: matchedProd?.sku || input.sku.trim(),
        title: input.productTitle || matchedProd?.title || input.sku.trim(),
        qty,
        unitPriceBdt,
        gsmOrMm: matchedProd?.gsmOrMm || null,
        productId: matchedProd?.id || null,
      },
    ],
    skuSummary: `${matchedProd?.sku || input.sku.trim()} ×${qty}`,
    totalUnits: qty,
    subtotalBdt: totalBdt,
    totalBdt,
    totalDisplay: `৳${totalBdt.toLocaleString()}`,
    destination: input.destination || matchedCustomer?.city || 'Dhaka, Bangladesh',
    notes: input.notes || null,
    createdAt: ts.slice(0, 10),
    isoDate: ts,
    updatedAt: ts,
    version: 1,
    schemaVersion: 1,
    archived: false,
  };

  mem.orders = [newOrder, ...mem.orders];

  // Cascade 1: update matched customer LTV and order count
  if (matchedCustomer) {
    const updatedCustomer: ScaleCustomer = {
      ...matchedCustomer,
      ordersCount: matchedCustomer.ordersCount + 1,
      lifetimeSpendBdt: matchedCustomer.lifetimeSpendBdt + totalBdt,
      lastOrderAt: ts.slice(0, 10),
      updatedAt: ts,
      version: (matchedCustomer.version || 1) + 1,
      schemaVersion: 1,
    };
    mem.customers = mem.customers.map((c) =>
      c.id === updatedCustomer.id ? updatedCustomer : c
    );
    void idbPut('customers', mem.customers);
    void syncEntityWriteToCloudWithRevision({
      collection: 'customers',
      docId: updatedCustomer.id,
      payload: updatedCustomer as unknown as Record<string, unknown>,
      operation: 'update',
      changedFields: ['ordersCount', 'lifetimeSpendBdt', 'lastOrderAt'],
    });
  }

  // Cascade 2: decrement product branch stock + total stock
  if (matchedProd) {
    const currentBranches = normalizeProductBranchStock(matchedProd);
    const prevBranchQty = currentBranches[input.branchId];
    const nextBranchQty = Math.max(0, prevBranchQty - qty);
    const nextBranches: ProductBranchStock = {
      ...currentBranches,
      [input.branchId]: nextBranchQty,
    };
    const nextTotalStock =
      nextBranches.BD_D2C + nextBranches.EU_WHOLESALE + nextBranches.JP_EXPORT;

    const updatedProd: ScaleProduct = {
      ...matchedProd,
      stock: nextTotalStock,
      branchStock: nextBranches,
      unitsSold: (matchedProd.unitsSold || 0) + qty,
      totalRevenueBdt: (matchedProd.totalRevenueBdt || 0) + totalBdt,
      lastSoldAt: ts,
      status: nextTotalStock <= 20 ? 'Low Stock' : 'Active',
      updatedAt: ts,
      version: (matchedProd.version || 1) + 1,
      schemaVersion: 1,
    };
    mem.products = mem.products.map((p) => (p.id === updatedProd.id ? updatedProd : p));
    void idbPut('products', mem.products);
    void syncEntityWriteToCloudWithRevision({
      collection: 'products',
      docId: updatedProd.id,
      payload: updatedProd as unknown as Record<string, unknown>,
      operation: 'update',
      changedFields: ['stock', 'branchStock', 'unitsSold'],
    });
    void logInventoryMovement({
      productId: updatedProd.id,
      sku: updatedProd.sku,
      branchId: input.branchId,
      delta: -qty,
      previousQty: prevBranchQty,
      nextQty: nextBranchQty,
      reason: `Order ${newOrder.orderNumber}`,
    });
  }

  rebuildSearchIndexes();
  void idbPut('orders', mem.orders);
  notifyListeners();

  void syncEntityWriteToCloudWithRevision({
    collection: 'orders',
    docId: newOrder.id,
    payload: newOrder as unknown as Record<string, unknown>,
    operation: 'create',
    changedFields: ['orderNumber', 'customerName', 'totalBdt', 'status'],
  });
  emitRawxActivity({
    type: 'SKU_PUSHED',
    title: `Order ${newOrder.orderNumber} Synced`,
    detail: `${newOrder.customerName} · ${newOrder.skuSummary} · ${newOrder.totalDisplay}`,
    routeOrSku: newOrder.orderNumber,
    actor: 'Universal Sync',
  });

  return newOrder;
}

export function adjustVaultProductStock(productId: string, delta: number) {
  ensureVaultBooted();
  const target = mem.products.find((p) => p.id === productId);
  if (!target) return;
  adjustVaultProductBranchStock(productId, target.branchId || 'BD_D2C', delta, 'Manual Adjustment');
}

export function adjustVaultProductBranchStock(
  productId: string,
  branchId: Exclude<BranchId, 'ALL'>,
  delta: number,
  reason = 'Branch Stock Adjustment'
): ScaleProduct | null {
  ensureVaultBooted();
  let updated: ScaleProduct | null = null;
  let prevQty = 0;
  let nextQty = 0;
  const ts = new Date().toISOString();

  mem.products = mem.products.map((p) => {
    if (p.id !== productId) return p;
    const branches = normalizeProductBranchStock(p);
    prevQty = branches[branchId];
    nextQty = Math.max(0, prevQty + delta);
    const nextBranches: ProductBranchStock = {
      ...branches,
      [branchId]: nextQty,
    };
    const totalStock =
      nextBranches.BD_D2C + nextBranches.EU_WHOLESALE + nextBranches.JP_EXPORT;
    updated = {
      ...p,
      stock: totalStock,
      branchStock: nextBranches,
      status: totalStock <= 20 ? 'Low Stock' : 'Active',
      updatedAt: ts,
      version: (p.version || 1) + 1,
      schemaVersion: 1,
    };
    return updated;
  });

  if (!updated) return null;
  const saved = updated as ScaleProduct;
  void idbPut('products', mem.products);
  notifyListeners();

  void logInventoryMovement({
    productId: saved.id,
    sku: saved.sku,
    branchId,
    delta: nextQty - prevQty,
    previousQty: prevQty,
    nextQty,
    reason,
  });
  void syncEntityWriteToCloudWithRevision({
    collection: 'products',
    docId: saved.id,
    payload: saved as unknown as Record<string, unknown>,
    operation: 'update',
    changedFields: ['stock', 'branchStock'],
  });
  return saved;
}

export function addVaultProduct(input: Omit<ScaleProduct, 'id' | 'status'>): ScaleProduct {
  ensureVaultBooted();
  const ts = new Date().toISOString();
  const branchId = input.branchId || 'BD_D2C';
  const branchStock: ProductBranchStock = input.branchStock || {
    BD_D2C: branchId === 'BD_D2C' ? input.stock : 0,
    EU_WHOLESALE: branchId === 'EU_WHOLESALE' ? input.stock : 0,
    JP_EXPORT: branchId === 'JP_EXPORT' ? input.stock : 0,
  };
  const item: ScaleProduct = {
    ...input,
    id: `prd-${Date.now().toString(36)}`,
    branchStock,
    status: input.stock <= 20 ? 'Low Stock' : 'Active',
    createdAt: ts,
    updatedAt: ts,
    version: 1,
    schemaVersion: 1,
    archived: false,
  };
  mem.products = [item, ...mem.products];
  rebuildSearchIndexes();
  void idbPut('products', mem.products);
  notifyListeners();

  void syncEntityWriteToCloudWithRevision({
    collection: 'products',
    docId: item.id,
    payload: item as unknown as Record<string, unknown>,
    operation: 'create',
    changedFields: ['sku', 'title', 'priceBdt', 'stock'],
  });
  emitRawxActivity({
    type: 'SKU_PUSHED',
    title: `Product Added · ${item.sku}`,
    detail: `${item.title} · ৳${item.priceBdt.toLocaleString()} · Stock ${item.stock}`,
    routeOrSku: `SKU // ${item.sku}`,
    actor: 'Shopify Catalog',
  });
  return item;
}

export function updateVaultProduct(
  productId: string,
  patch: Partial<ScaleProduct>
): ScaleProduct | null {
  ensureVaultBooted();
  let updated: ScaleProduct | null = null;
  const ts = new Date().toISOString();
  mem.products = mem.products.map((p) => {
    if (p.id !== productId) return p;
    const nextBranchStock = patch.branchStock || p.branchStock;
    const nextStock = nextBranchStock
      ? nextBranchStock.BD_D2C + nextBranchStock.EU_WHOLESALE + nextBranchStock.JP_EXPORT
      : patch.stock ?? p.stock;
    updated = {
      ...p,
      ...patch,
      stock: nextStock,
      branchStock: nextBranchStock,
      status: patch.status || (nextStock <= 20 ? 'Low Stock' : 'Active'),
      updatedAt: ts,
      version: (p.version || 1) + 1,
      schemaVersion: 1,
    };
    return updated;
  });
  if (!updated) return null;
  const saved = updated as ScaleProduct;
  rebuildSearchIndexes();
  void idbPut('products', mem.products);
  notifyListeners();

  void syncEntityWriteToCloudWithRevision({
    collection: 'products',
    docId: saved.id,
    payload: saved as unknown as Record<string, unknown>,
    operation: patch.archived === true ? 'archive' : patch.archived === false ? 'restore' : 'update',
    changedFields: Object.keys(patch),
  });
  return saved;
}

export function archiveVaultProduct(productId: string): void {
  updateVaultProduct(productId, {
    archived: true,
    archivedAt: new Date().toISOString(),
  });
}

export function restoreVaultProduct(productId: string): void {
  updateVaultProduct(productId, {
    archived: false,
    archivedAt: null,
    archivedByUid: null,
  });
}

export function restoreVaultRecordFromSnapshot(
  entity: 'orders' | 'products' | 'customers' | 'suppliers',
  docId: string,
  snapshot: Record<string, unknown>
): void {
  ensureVaultBooted();
  const ts = new Date().toISOString();
  if (entity === 'orders') {
    const cur = mem.orders.find((o) => o.id === docId);
    if (!cur) return;
    updateVaultOrder(docId, {
      ...(snapshot as Partial<ScaleOrder>),
      id: cur.id,
      archived: false,
      updatedAt: ts,
    });
  } else if (entity === 'products') {
    const cur = mem.products.find((p) => p.id === docId);
    if (!cur) return;
    updateVaultProduct(docId, {
      ...(snapshot as Partial<ScaleProduct>),
      id: cur.id,
      archived: false,
      updatedAt: ts,
    });
  } else if (entity === 'customers') {
    const cur = mem.customers.find((c) => c.id === docId);
    if (!cur) return;
    updateVaultCustomer(docId, {
      ...(snapshot as Partial<ScaleCustomer>),
      id: cur.id,
      archived: false,
      updatedAt: ts,
    });
  } else if (entity === 'suppliers') {
    const cur = mem.suppliers.find((s) => s.id === docId);
    if (!cur) return;
    updateVaultSupplier(docId, {
      ...(snapshot as Partial<ScaleSupplier>),
      id: cur.id,
      archived: false,
      updatedAt: ts,
    });
  }
}

export function createSupplierRfq(input: {
  supplierId: string;
  supplierName: string;
  sku: string;
  quantity: number;
  targetFobUsd: number;
  sample72hRequested: boolean;
  notes: string;
}): RfqRecord {
  ensureVaultBooted();
  const rec: RfqRecord = {
    id: `RFQ-${8800 + mem.rfqs.length + 1}`,
    ...input,
    status: input.sample72hRequested ? 'Sample Dispatch' : 'Sent',
    createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
  mem.rfqs = [rec, ...mem.rfqs];
  void idbPut('rfqs', mem.rfqs);
  notifyListeners();
  return rec;
}

export function removeVaultRfq(rfqId: string): boolean {
  ensureVaultBooted();
  const prevLen = mem.rfqs.length;
  mem.rfqs = mem.rfqs.filter((r) => r.id !== rfqId);
  if (mem.rfqs.length === prevLen) return false;
  void idbPut('rfqs', mem.rfqs);
  notifyListeners();
  return true;
}

export function getCustomerOrders(customerId: string): ScaleOrder[] {
  ensureVaultBooted();
  const cust = mem.customers.find((c) => c.id === customerId);
  const custEmail = cust?.email ? cust.email.trim().toLowerCase() : '';
  const custPhone = cust?.phone ? cust.phone.replace(/\D/g, '').slice(-10) : '';
  return mem.orders.filter((o) => {
    if (o.customerId && o.customerId === customerId) return true;
    if (custEmail && o.customerEmail && o.customerEmail.trim().toLowerCase() === custEmail) return true;
    if (custPhone.length >= 6 && o.customerPhone) {
      const ordPhone = o.customerPhone.replace(/\D/g, '').slice(-10);
      if (ordPhone === custPhone) return true;
    }
    return false;
  });
}

export async function clearVaultEntity(entity: BulkImportEntity): Promise<void> {
  ensureVaultBooted();
  // Reset clears only user additions/overrides and restores LOCKED_CODEBASE_CORE intact
  if (entity === 'customers') mem.customers = cloneLockedCustomers();
  if (entity === 'suppliers') mem.suppliers = cloneLockedSuppliers();
  if (entity === 'orders') mem.orders = cloneLockedOrders();
  if (entity === 'products') mem.products = cloneLockedProducts();
  mem.customColumns[entity] = [];
  rebuildSearchIndexes();
  await Promise.all([
    idbPut(entity, mem[entity]),
    idbPut('customColumns', mem.customColumns),
  ]);
  notifyListeners();
}

// ============================================================================
// 6. NON-BLOCKING CHUNKED RFC-4180 CSV / TSV / JSON PARSER (15K - 100K+ ROWS)
// ============================================================================
export interface ParsedTabularDataset {
  headers: string[];
  rows: Record<string, string>[];
  format: 'csv' | 'tsv' | 'json';
}

function yieldControl(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Splits full CSV/TSV text into logical records respecting quoted multi-line cells
 */
function splitDelimitedRecords(text: string): string[] {
  const records: string[] = [];
  let start = 0;
  let inQuotes = false;
  const len = text.length;

  for (let i = 0; i < len; i += 1) {
    const ch = text.charCodeAt(i);
    if (ch === 34) {
      // '"'
      if (inQuotes && i + 1 < len && text.charCodeAt(i + 1) === 34) {
        i += 1; // escaped quote
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes && (ch === 10 || ch === 13)) {
      if (i > start) {
        const slice = text.slice(start, i);
        if (slice.trim().length > 0) records.push(slice);
      }
      if (ch === 13 && i + 1 < len && text.charCodeAt(i + 1) === 10) {
        i += 1;
      }
      start = i + 1;
    }
  }
  if (start < len) {
    const tail = text.slice(start);
    if (tail.trim().length > 0) records.push(tail);
  }
  return records;
}

function parseDelimitedLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let cur = '';
  let inQuotes = false;
  const delimCode = delimiter.charCodeAt(0);

  for (let i = 0; i < line.length; i += 1) {
    const code = line.charCodeAt(i);
    if (code === 34) {
      if (inQuotes && line.charCodeAt(i + 1) === 34) {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (code === delimCode && !inQuotes) {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += line[i];
    }
  }
  result.push(cur.trim());
  return result;
}

function extractJsonArrayCandidate(parsed: unknown): Record<string, unknown>[] {
  if (Array.isArray(parsed)) return parsed as Record<string, unknown>[];
  if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    const candidateKeys = [
      'records',
      'data',
      'rows',
      'items',
      'customers',
      'suppliers',
      'orders',
      'products',
      'values',
      'results',
    ];
    for (const k of candidateKeys) {
      if (Array.isArray(obj[k])) return obj[k] as Record<string, unknown>[];
    }
    // Google Visualization API (gviz/tq?tqx=out:json) table extraction
    if (obj.table && typeof obj.table === 'object') {
      const tbl = obj.table as { cols?: { label?: string; id?: string }[]; rows?: { c?: ({ v?: unknown; f?: unknown } | null)[] }[] };
      if (Array.isArray(tbl.cols) && Array.isArray(tbl.rows)) {
        const headers = tbl.cols.map((c, idx) => c.label || c.id || `col_${idx}`);
        return tbl.rows.map((r) => {
          const out: Record<string, unknown> = {};
          headers.forEach((h, idx) => {
            const cell = r.c?.[idx];
            out[h] = cell ? (cell.f ?? cell.v ?? '') : '';
          });
          return out;
        });
      }
    }
  }
  return [];
}

function serializeCellValue(val: unknown): string {
  if (val === undefined || val === null) return '';
  if (Array.isArray(val)) {
    return val
      .map((item) => (typeof item === 'object' && item !== null ? JSON.stringify(item) : String(item)))
      .join(', ');
  }
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

export async function parseDelimitedOrJsonAsync(
  rawText: string,
  fileName = '',
  onProgress?: (p: ChunkedParseProgress) => void
): Promise<ParsedTabularDataset> {
  const clean = rawText.replace(/^\uFEFF/, '').trim();
  if (!clean) return { headers: [], rows: [], format: 'csv' };

  // Handle Google Visualization wrapper: /*O_o*/\ngoogle.visualization.Query.setResponse({...});
  let normalizedText = clean;
  if (/google\.visualization\.Query\.setResponse\(([\s\S]+)\);?$/.test(clean)) {
    const m = clean.match(/google\.visualization\.Query\.setResponse\(([\s\S]+)\);?$/);
    if (m?.[1]) normalizedText = m[1];
  }

  if (
    fileName.toLowerCase().endsWith('.json') ||
    normalizedText.startsWith('[') ||
    normalizedText.startsWith('{')
  ) {
    try {
      const parsed = JSON.parse(normalizedText);
      const list = extractJsonArrayCandidate(parsed);
      if (list.length > 0) {
        const headerSet = new Set<string>();
        const scanCount = Math.min(list.length, 200);
        for (let i = 0; i < scanCount; i += 1) {
          const obj = list[i];
          if (obj && typeof obj === 'object') {
            Object.keys(obj).forEach((k) => headerSet.add(k));
          }
        }
        const headers = Array.from(headerSet);
        const rows: Record<string, string>[] = new Array(list.length);
        const CHUNK = 2500;

        for (let i = 0; i < list.length; i += 1) {
          const obj = list[i] || {};
          const r: Record<string, string> = {};
          for (let h = 0; h < headers.length; h += 1) {
            const key = headers[h];
            r[key] = serializeCellValue(obj[key]);
          }
          rows[i] = r;
          if ((i + 1) % CHUNK === 0) {
            onProgress?.({
              phase: 'parsing',
              processed: i + 1,
              total: list.length,
              pct: Math.round(((i + 1) / list.length) * 100),
            });
            await yieldControl();
          }
        }

        onProgress?.({
          phase: 'parsing',
          processed: list.length,
          total: list.length,
          pct: 100,
        });
        return { headers, rows, format: 'json' };
      }
    } catch {
      // Fallback to CSV parser
    }
  }

  const lines = splitDelimitedRecords(normalizedText);
  if (lines.length === 0) return { headers: [], rows: [], format: 'csv' };

  const first = lines[0];
  const delimiter =
    (first.match(/\t/g)?.length || 0) > (first.match(/,/g)?.length || 0) ? '\t' : ',';
  const headers = parseDelimitedLine(first, delimiter).map((h, idx) => h || `Column_${idx + 1}`);
  const totalDataRows = Math.max(0, lines.length - 1);
  const rows: Record<string, string>[] = new Array(totalDataRows);
  const CHUNK = 2500;

  for (let i = 1; i < lines.length; i += 1) {
    const vals = parseDelimitedLine(lines[i], delimiter);
    const row: Record<string, string> = {};
    for (let h = 0; h < headers.length; h += 1) {
      row[headers[h]] = vals[h] ?? '';
    }
    rows[i - 1] = row;

    if (i % CHUNK === 0 && totalDataRows > CHUNK) {
      onProgress?.({
        phase: 'parsing',
        processed: i,
        total: totalDataRows,
        pct: Math.round((i / totalDataRows) * 100),
      });
      await yieldControl();
    }
  }

  onProgress?.({
    phase: 'parsing',
    processed: totalDataRows,
    total: totalDataRows,
    pct: 100,
  });

  return { headers, rows, format: delimiter === '\t' ? 'tsv' : 'csv' };
}

export function detectEntityFromInput(
  fileName: string,
  headers: string[],
  fallback: BulkImportEntity = 'customers'
): BulkImportEntity {
  const fn = fileName.toLowerCase();
  if (/supplier|vendor|factory|mill|bayx|tannery/.test(fn)) return 'suppliers';
  if (/order|invoice|po_|_po|shipment|ledger/.test(fn)) return 'orders';
  if (/product|catalog|sku|inventory|stock/.test(fn)) return 'products';
  if (/customer|buyer|client|patron|crm/.test(fn)) return 'customers';

  const hJoined = headers.join(' ').toLowerCase();
  if (/\bmoq\b|division|compliance|lwg|bsci|factory|tannery|capacity/.test(hJoined)) return 'suppliers';
  if (/order_number|ordernumber|fulfillment|line_items|incoterm|total_bdt|order_id/.test(hJoined)) return 'orders';
  if (/\bsku\b|gsm|fob_usd|stock|variant|hardware/.test(hJoined)) return 'products';
  if (/email|lifetime_spend|total_spent|orders_count|segment|customer/.test(hJoined)) return 'customers';

  return fallback;
}

export const TARGET_FIELDS_BY_ENTITY: Record<BulkImportEntity, { key: string; label: string }[]> = {
  customers: [
    { key: 'id', label: 'Customer ID' },
    { key: 'name', label: 'Full Name' },
    { key: 'company', label: 'Company' },
    { key: 'email', label: 'Email' },
    { key: 'phone', label: 'Phone' },
    { key: 'city', label: 'City' },
    { key: 'country', label: 'Country' },
    { key: 'segment', label: 'Segment / Tier' },
    { key: 'tags', label: 'Tags' },
    { key: 'ordersCount', label: 'Orders Count' },
    { key: 'lifetimeSpendBdt', label: 'Total Spent / LTV' },
  ],
  suppliers: [
    { key: 'id', label: 'Supplier ID' },
    { key: 'name', label: 'Supplier / Factory Name' },
    { key: 'division', label: 'Division / Category' },
    { key: 'district', label: 'District / City' },
    { key: 'country', label: 'Country' },
    { key: 'compliance', label: 'Compliance / Certs' },
    { key: 'moq', label: 'MOQ' },
    { key: 'leadTimeDays', label: 'Lead Time (Days)' },
    { key: 'capacityMonthly', label: 'Monthly Capacity' },
    { key: 'contactEmail', label: 'Contact Email' },
  ],
  orders: [
    { key: 'orderNumber', label: 'Order # / PO #' },
    { key: 'customerId', label: 'Customer ID' },
    { key: 'customerName', label: 'Customer Name' },
    { key: 'company', label: 'Company' },
    { key: 'customerEmail', label: 'Customer Email' },
    { key: 'supplierId', label: 'Supplier ID' },
    { key: 'supplierName', label: 'Supplier Name' },
    { key: 'skuSummary', label: 'SKU / Line Items' },
    { key: 'channel', label: 'Channel' },
    { key: 'status', label: 'Status' },
    { key: 'paymentMethod', label: 'Payment Method' },
    { key: 'totalUnits', label: 'Total Units' },
    { key: 'totalBdt', label: 'Total Amount' },
    { key: 'destination', label: 'Destination' },
    { key: 'isoDate', label: 'Order Date' },
  ],
  products: [
    { key: 'sku', label: 'SKU Code' },
    { key: 'title', label: 'Product Title' },
    { key: 'collection', label: 'Collection / Vendor' },
    { key: 'category', label: 'Category / Type' },
    { key: 'gsmOrMm', label: 'GSM / Caliper' },
    { key: 'hardwareGrade', label: 'Hardware / Spec' },
    { key: 'moq', label: 'MOQ' },
    { key: 'priceBdt', label: 'Price' },
    { key: 'fobUsd', label: 'FOB USD' },
    { key: 'stock', label: 'Stock / Inventory' },
    { key: 'supplierId', label: 'Supplier ID' },
    { key: 'mediaUrl', label: 'Image URL' },
  ],
};

export function autoMapHeaders(
  headers: string[],
  entity: BulkImportEntity
): Record<string, string> {
  const mapping: Record<string, string> = {};
  const aliases: Record<string, string[]> = {
    id: ['id', 'customer_id', 'customerid', 'supplier_id', 'supplierid', 'code', 'uid'],
    name: [
      'name',
      'full_name',
      'fullname',
      'buyer',
      'factory',
      'factory_name',
      'supplier_name',
      'company_name',
      'first_name',
    ],
    company: ['company', 'organization', 'business', 'store', 'default_address_company'],
    email: ['email', 'mail', 'e-mail', 'contact_email', 'customer_email'],
    phone: ['phone', 'mobile', 'tel', 'telephone', 'default_address_phone'],
    city: ['city', 'town', 'default_address_city', 'shipping_city'],
    country: ['country', 'nation', 'default_address_country', 'shipping_country'],
    segment: ['segment', 'tier', 'group', 'customer_type'],
    tags: ['tags', 'tag', 'labels'],
    ordersCount: ['orders_count', 'orderscount', 'total_orders', 'orders', 'order_count'],
    lifetimeSpendBdt: [
      'total_spent',
      'lifetime_spend',
      'lifetimespendbdt',
      'total_ltv',
      'ltv',
      'spend',
      'totalspent',
    ],
    division: ['division', 'sector', 'product_category', 'category'],
    district: ['district', 'zone', 'hub', 'city', 'location'],
    compliance: ['compliance', 'certifications', 'certs', 'audit', 'certification'],
    moq: ['moq', 'min_qty', 'min_order', 'minimum_order'],
    leadTimeDays: ['lead_time', 'leadtimedays', 'lead_time_days', 'days'],
    capacityMonthly: ['capacity', 'capacity_monthly', 'monthly_capacity'],
    contactEmail: ['contact_email', 'email', 'rfq_email'],
    orderNumber: ['order_number', 'ordernumber', 'name', 'order', 'po', 'po_number', 'id'],
    customerId: ['customer_id', 'customerid'],
    customerName: ['customer_name', 'customername', 'billing_name', 'shipping_name', 'buyer', 'customer'],
    customerEmail: ['email', 'customer_email', 'contact_email'],
    supplierId: ['supplier_id', 'supplierid', 'factory_id', 'vendor'],
    supplierName: ['supplier_name', 'factory_name', 'vendor'],
    skuSummary: ['sku_summary', 'skusummary', 'lineitem_name', 'line_items', 'skus', 'sku', 'items'],
    channel: ['channel', 'source_name', 'sales_channel'],
    status: ['status', 'fulfillment_status', 'financial_status', 'state', 'fulfillment'],
    paymentMethod: ['payment_method', 'payment', 'gateway'],
    totalUnits: ['total_units', 'lineitem_quantity', 'quantity', 'qty', 'units'],
    totalBdt: ['total_bdt', 'totalbdt', 'total_price', 'total', 'subtotal', 'amount', 'gmv'],
    destination: ['destination', 'shipping_country', 'shipping_city', 'shipping_address1', 'country'],
    isoDate: ['created_at', 'processed_at', 'iso_date', 'date', 'order_date'],
    sku: ['sku', 'variant_sku', 'code', 'style'],
    title: ['title', 'name', 'product', 'style_name', 'handle'],
    collection: ['collection', 'vendor', 'line', 'series'],
    category: ['category', 'type', 'product_category', 'product_type'],
    gsmOrMm: ['gsm', 'caliper', 'gsmormm', 'weight', 'variant_grams'],
    hardwareGrade: ['hardware', 'hardwaregrade', 'buckle', 'material'],
    priceBdt: ['price', 'variant_price', 'pricebdt', 'price_bdt', 'bdt'],
    fobUsd: ['fob', 'fobusd', 'fob_usd', 'usd'],
    stock: ['stock', 'inventory', 'variant_inventory_qty', 'inventory_quantity', 'qty', 'on_hand'],
    mediaUrl: ['image_src', 'image_url', 'mediaurl', 'media_url', 'image'],
  };

  for (const field of TARGET_FIELDS_BY_ENTITY[entity]) {
    const candidates = aliases[field.key] || [field.key.toLowerCase()];
    // Exact match first, then substring match
    let matched = headers.find((h) => {
      const norm = h.toLowerCase().replace(/[^a-z0-9_]/g, '');
      return candidates.some((c) => norm === c.replace(/[^a-z0-9_]/g, ''));
    });
    if (!matched) {
      matched = headers.find((h) => {
        const norm = h.toLowerCase().replace(/[^a-z0-9_]/g, '');
        return candidates.some((c) => norm.includes(c.replace(/[^a-z0-9_]/g, '')));
      });
    }
    if (matched) mapping[field.key] = matched;
  }

  return mapping;
}

function parseNum(raw: string, fallback = 0): number {
  if (!raw) return fallback;
  const cleaned = raw.replace(/[^0-9.-]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

function collectCustomFields(
  row: Record<string, string>,
  mappedSourceCols: Set<string>
): { custom: Record<string, string> | undefined; keys: string[] } {
  const custom: Record<string, string> = {};
  const keys: string[] = [];
  for (const [k, v] of Object.entries(row)) {
    if (!mappedSourceCols.has(k) && v !== undefined && v !== '') {
      custom[k] = v;
      keys.push(k);
    }
  }
  return {
    custom: keys.length > 0 ? custom : undefined,
    keys,
  };
}

export async function bulkUpsertRecordsAsync(params: {
  entity: BulkImportEntity;
  rows: Record<string, string>[];
  mapping: Record<string, string>;
  mode: 'merge' | 'replace';
  onProgress?: (p: ChunkedParseProgress) => void;
}): Promise<{ added: number; updated: number; total: number }> {
  ensureVaultBooted();
  const { entity, rows, mapping, mode, onProgress } = params;
  const pick = (row: Record<string, string>, key: string) =>
    mapping[key] ? (row[mapping[key]] || '').trim() : '';
  const mappedCols = new Set(Object.values(mapping).filter(Boolean));
  const extraColSet = new Set<string>(mode === 'replace' ? [] : mem.customColumns[entity]);

  // Preserve exact header order for extra columns
  if (rows.length > 0) {
    Object.keys(rows[0]).forEach((col) => {
      if (!mappedCols.has(col)) extraColSet.add(col);
    });
  }

  let added = 0;
  let updated = 0;
  const CHUNK = 2500;
  const totalRows = rows.length;

  if (entity === 'customers') {
    const baseList = mode === 'replace' ? cloneLockedCustomers() : [...mem.customers];
    const indexById = new Map<string, number>();
    baseList.forEach((c, idx) => indexById.set(c.id, idx));

    for (let rIdx = 0; rIdx < totalRows; rIdx += 1) {
      const row = rows[rIdx];
      const rawName = pick(row, 'name');
      const rawCompany = pick(row, 'company');
      const rawEmail = pick(row, 'email');
      const rawId =
        pick(row, 'id') ||
        (rawEmail ? rawEmail : `CUST-${String(baseList.length + added + 1).padStart(5, '0')}`);

      const country = pick(row, 'country');
      const segRaw = pick(row, 'segment');
      const segment: ScaleCustomerSegment | string =
        segRaw ||
        (/japan/i.test(country)
          ? 'JP Concept Store'
          : /bangladesh|\bbd\b/i.test(country)
            ? 'VIP D2C'
            : rawCompany
              ? 'EU Distributor'
              : 'VIP D2C');

      const rawTags = pick(row, 'tags');
      const tags = rawTags
        ? rawTags.split(/[|,;]+/).map((t) => t.trim()).filter(Boolean)
        : [segment];

      const { custom, keys } = collectCustomFields(row, mappedCols);
      keys.forEach((k) => extraColSet.add(k));

      const rec: ScaleCustomer = {
        id: rawId,
        name: rawName || rawCompany || rawEmail || rawId,
        company: rawCompany || undefined,
        email: rawEmail || null,
        phone: pick(row, 'phone') || null,
        segment,
        branchId: /japan/i.test(country)
          ? 'JP_EXPORT'
          : /bangladesh|\bbd\b/i.test(country) || !country
            ? 'BD_D2C'
            : 'EU_WHOLESALE',
        city: pick(row, 'city') || null,
        country: country || null,
        tags: rawTags ? rawTags.split(/[|,;]+/).map((t) => t.trim()).filter(Boolean) : [],
        ordersCount: Math.max(0, Math.round(parseNum(pick(row, 'ordersCount'), 0))),
        lifetimeSpendBdt: Math.max(0, Math.round(parseNum(pick(row, 'lifetimeSpendBdt'), 0))),
        lastOrderAt: row.lastOrderAt || row.updated_at || null,
        createdAt: row.createdAt || row.created_at || null,
        customFields: custom,
      };

      const existingIdx = indexById.get(rec.id);
      if (existingIdx !== undefined) {
        baseList[existingIdx] = {
          ...baseList[existingIdx],
          ...rec,
          customFields: { ...(baseList[existingIdx].customFields || {}), ...(custom || {}) },
        };
        updated += 1;
      } else {
        indexById.set(rec.id, baseList.length);
        baseList.push(rec);
        added += 1;
      }

      if ((rIdx + 1) % CHUNK === 0) {
        onProgress?.({
          phase: 'indexing',
          processed: rIdx + 1,
          total: totalRows,
          pct: Math.round(((rIdx + 1) / totalRows) * 100),
        });
        await yieldControl();
      }
    }

    mem.customers = baseList;
    mem.customColumns.customers = Array.from(extraColSet);
    rebuildSearchIndexes();
    await Promise.all([
      idbPut('customers', mem.customers),
      idbPut('customColumns', mem.customColumns),
    ]);
    notifyListeners();
    return { added, updated, total: mem.customers.length };
  }

  if (entity === 'suppliers') {
    const baseList = mode === 'replace' ? cloneLockedSuppliers() : [...mem.suppliers];
    const indexById = new Map<string, number>();
    baseList.forEach((s, idx) => indexById.set(s.id, idx));

    for (let rIdx = 0; rIdx < totalRows; rIdx += 1) {
      const row = rows[rIdx];
      const rawId = pick(row, 'id') || `SUP-${String(baseList.length + added + 1).padStart(4, '0')}`;
      const compStr = pick(row, 'compliance');
      const compliance = compStr
        ? compStr.split(/[|,;]+/).map((c) => c.trim()).filter(Boolean)
        : [];
      const { custom, keys } = collectCustomFields(row, mappedCols);
      keys.forEach((k) => extraColSet.add(k));

      const rec: ScaleSupplier = {
        id: rawId,
        name: pick(row, 'name') || rawId,
        division: pick(row, 'division') || 'General Manufacturing',
        district: pick(row, 'district'),
        country: pick(row, 'country') || 'Bangladesh',
        compliance,
        moq: Math.max(0, Math.round(parseNum(pick(row, 'moq'), 0))),
        sample72h: /72h|yes|true|1/i.test(row.sample72h || row.sample || ''),
        leadTimeDays: Math.max(0, Math.round(parseNum(pick(row, 'leadTimeDays'), 0))),
        rating: parseNum(row.rating || '', 0) || 4.8,
        capacityMonthly: Math.max(0, Math.round(parseNum(pick(row, 'capacityMonthly'), 0))),
        contactEmail: pick(row, 'contactEmail'),
        bayxUrl: row.bayxUrl || row.url || '',
        verified: row.verified ? /true|yes|1|verified/i.test(row.verified) : true,
        customFields: custom,
      };

      const existingIdx = indexById.get(rec.id);
      if (existingIdx !== undefined) {
        baseList[existingIdx] = {
          ...baseList[existingIdx],
          ...rec,
          customFields: { ...(baseList[existingIdx].customFields || {}), ...(custom || {}) },
        };
        updated += 1;
      } else {
        indexById.set(rec.id, baseList.length);
        baseList.push(rec);
        added += 1;
      }

      if ((rIdx + 1) % CHUNK === 0) {
        onProgress?.({
          phase: 'indexing',
          processed: rIdx + 1,
          total: totalRows,
          pct: Math.round(((rIdx + 1) / totalRows) * 100),
        });
        await yieldControl();
      }
    }

    mem.suppliers = baseList;
    mem.customColumns.suppliers = Array.from(extraColSet);
    rebuildSearchIndexes();
    await Promise.all([
      idbPut('suppliers', mem.suppliers),
      idbPut('customColumns', mem.customColumns),
    ]);
    notifyListeners();
    return { added, updated, total: mem.suppliers.length };
  }

  if (entity === 'orders') {
    const baseList = mode === 'replace' ? cloneLockedOrders() : [...mem.orders];
    const indexById = new Map<string, number>();
    baseList.forEach((o, idx) => indexById.set(o.id, idx));

    for (let rIdx = 0; rIdx < totalRows; rIdx += 1) {
      const row = rows[rIdx];
      const ordNum = pick(row, 'orderNumber') || `ORD-${baseList.length + added + 1}`;
      const totalBdt = Math.max(0, Math.round(parseNum(pick(row, 'totalBdt'), 0)));
      const totalUnits = Math.max(0, Math.round(parseNum(pick(row, 'totalUnits'), 1)));
      const dest = pick(row, 'destination');
      const { custom, keys } = collectCustomFields(row, mappedCols);
      keys.forEach((k) => extraColSet.add(k));

      let parsedLineItems: ScaleOrderLineItem[] = [];
      if (row.lineItems && row.lineItems.startsWith('[')) {
        try {
          parsedLineItems = JSON.parse(row.lineItems);
        } catch {
          parsedLineItems = [];
        }
      }
      if (parsedLineItems.length === 0) {
        parsedLineItems = [
          {
            sku: pick(row, 'skuSummary') || ordNum,
            title: pick(row, 'skuSummary') || ordNum,
            qty: totalUnits || 1,
            unitPriceBdt: totalUnits > 0 ? Math.round(totalBdt / totalUnits) : totalBdt,
            gsmOrMm: row.gsmOrMm || '',
          },
        ];
      }

      const isoDate = pick(row, 'isoDate') || new Date().toISOString();

      const rec: ScaleOrder = {
        id: row.id || ordNum,
        orderNumber: ordNum,
        customerId: pick(row, 'customerId'),
        customerName: pick(row, 'customerName'),
        company: pick(row, 'company') || undefined,
        customerEmail: pick(row, 'customerEmail'),
        supplierId: pick(row, 'supplierId'),
        supplierName: pick(row, 'supplierName'),
        branchId: /japan/i.test(dest)
          ? 'JP_EXPORT'
          : /bangladesh|\bbd\b|dhaka/i.test(dest) || !dest
            ? 'BD_D2C'
            : 'EU_WHOLESALE',
        channel: pick(row, 'channel') || 'Direct',
        status: pick(row, 'status') || 'Paid',
        paymentMethod: pick(row, 'paymentMethod') || '',
        incoterm: row.incoterm || '',
        lineItems: parsedLineItems,
        skuSummary: pick(row, 'skuSummary'),
        totalUnits,
        totalBdt,
        totalDisplay: row.totalDisplay || `৳${totalBdt.toLocaleString()}`,
        destination: dest,
        createdAt: row.createdAt || isoDate.slice(0, 10),
        isoDate,
        customFields: custom,
      };

      const existingIdx = indexById.get(rec.id);
      if (existingIdx !== undefined) {
        baseList[existingIdx] = {
          ...baseList[existingIdx],
          ...rec,
          customFields: { ...(baseList[existingIdx].customFields || {}), ...(custom || {}) },
        };
        updated += 1;
      } else {
        indexById.set(rec.id, baseList.length);
        baseList.push(rec);
        added += 1;
      }

      if ((rIdx + 1) % CHUNK === 0) {
        onProgress?.({
          phase: 'indexing',
          processed: rIdx + 1,
          total: totalRows,
          pct: Math.round(((rIdx + 1) / totalRows) * 100),
        });
        await yieldControl();
      }
    }

    mem.orders = baseList;
    mem.customColumns.orders = Array.from(extraColSet);
    rebuildSearchIndexes();
    await Promise.all([
      idbPut('orders', mem.orders),
      idbPut('customColumns', mem.customColumns),
    ]);
    notifyListeners();
    return { added, updated, total: mem.orders.length };
  }

  // products
  const baseList = mode === 'replace' ? cloneLockedProducts() : [...mem.products];
  const indexBySku = new Map<string, number>();
  baseList.forEach((p, idx) => indexBySku.set(p.sku, idx));

  for (let rIdx = 0; rIdx < totalRows; rIdx += 1) {
    const row = rows[rIdx];
    const sku = pick(row, 'sku') || row.id || `SKU-${baseList.length + added + 1}`;
    const stock = Math.max(0, Math.round(parseNum(pick(row, 'stock'), 0)));
    const priceBdt = Math.max(0, Math.round(parseNum(pick(row, 'priceBdt'), 0)));
    const { custom, keys } = collectCustomFields(row, mappedCols);
    keys.forEach((k) => extraColSet.add(k));

    const fobRaw = pick(row, 'fobUsd');
    const moqRaw = pick(row, 'moq');
    const leadRaw = row.leadTimeDays || '';

    const rec: ScaleProduct = {
      id: row.id || `prd-${sku.toLowerCase().replace(/[^a-z0-9_-]/g, '')}`,
      sku,
      title: pick(row, 'title') || sku,
      collection: pick(row, 'collection') || 'Catalog',
      category: pick(row, 'category') || 'Product',
      brandMark: row.brandMark || row.vendor || 'HANDS & HEAD',
      branchId: 'BD_D2C',
      specLabel: row.specLabel || row.body_html || null,
      gsmOrMm: pick(row, 'gsmOrMm') || null,
      hardwareGrade: pick(row, 'hardwareGrade') || null,
      moq: moqRaw ? Math.max(0, Math.round(parseNum(moqRaw, 0))) : null,
      leadTimeDays: leadRaw ? Math.max(0, Math.round(parseNum(leadRaw, 0))) : null,
      priceBdt,
      fobUsd: fobRaw ? Number(parseNum(fobRaw, 0).toFixed(2)) : null,
      stock,
      status: row.status || (stock <= 20 ? 'Low Stock' : 'Active'),
      supplierId: pick(row, 'supplierId') || null,
      mediaUrl: pick(row, 'mediaUrl') || null,
      customFields: custom,
    };

    const existingIdx = indexBySku.get(rec.sku);
    if (existingIdx !== undefined) {
      baseList[existingIdx] = {
        ...baseList[existingIdx],
        ...rec,
        customFields: { ...(baseList[existingIdx].customFields || {}), ...(custom || {}) },
      };
      updated += 1;
    } else {
      indexBySku.set(rec.sku, baseList.length);
      baseList.push(rec);
      added += 1;
    }

    if ((rIdx + 1) % CHUNK === 0) {
      onProgress?.({
        phase: 'indexing',
        processed: rIdx + 1,
        total: totalRows,
        pct: Math.round(((rIdx + 1) / totalRows) * 100),
      });
      await yieldControl();
    }
  }

  mem.products = baseList;
  mem.customColumns.products = Array.from(extraColSet);
  rebuildSearchIndexes();
  await Promise.all([
    idbPut('products', mem.products),
    idbPut('customColumns', mem.customColumns),
  ]);
  notifyListeners();
  return { added, updated, total: mem.products.length };
}

// ============================================================================
// 7. PIPELINE 2: LIVE GOOGLE SHEETS / APPS SCRIPT / R2 / GITHUB URL SYNC
// ============================================================================
export function saveSyncEndpoint(config: SyncEndpointConfig) {
  ensureVaultBooted();
  mem.syncEndpoints = {
    ...mem.syncEndpoints,
    [config.entity]: config,
  };
  void idbPut('syncEndpoints', mem.syncEndpoints);
  notifyListeners();
}

function normalizeGoogleSheetsUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  // Convert standard Google Sheets edit/view URL into direct CSV export URL if needed
  const m = trimmed.match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (m && !trimmed.includes('/export') && !trimmed.includes('/pub') && !trimmed.includes('gviz/tq')) {
    const gidMatch = trimmed.match(/gid=(\d+)/);
    const gid = gidMatch ? gidMatch[1] : '0';
    return `https://docs.google.com/spreadsheets/d/${m[1]}/export?format=csv&gid=${gid}`;
  }
  return trimmed;
}

export async function syncEntityFromUrl(params: {
  entity: BulkImportEntity;
  url: string;
  mode: 'merge' | 'replace';
  sourceLabel?: string;
  autoSyncMinutes?: 0 | 5 | 15 | 60;
  onProgress?: (p: ChunkedParseProgress) => void;
}): Promise<{ ok: boolean; added: number; updated: number; total: number; error?: string }> {
  ensureVaultBooted();
  const targetUrl = normalizeGoogleSheetsUrl(params.url);
  if (!targetUrl) {
    return { ok: false, added: 0, updated: 0, total: 0, error: 'URL is required' };
  }

  let rawText = '';
  let fetchError: string | null = null;

  // Prefer server-side proxy to bypass Google Sheets / Apps Script CORS restrictions
  try {
    const proxyRes = await fetch('/api/vault/fetch-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: targetUrl }),
    });
    const proxyData = await proxyRes.json().catch(() => null);
    if (proxyRes.ok && proxyData?.ok && typeof proxyData.text === 'string') {
      rawText = proxyData.text;
    } else if (proxyData?.error) {
      fetchError = proxyData.error;
    }
  } catch (err) {
    fetchError = err instanceof Error ? err.message : 'Server proxy unreachable';
  }

  // Fallback direct browser fetch if CORS is enabled on GitHub Raw / R2 / Apps Script
  if (!rawText) {
    try {
      const directRes = await fetch(targetUrl);
      if (!directRes.ok) {
        throw new Error(`HTTP ${directRes.status}`);
      }
      rawText = await directRes.text();
      fetchError = null;
    } catch (directErr) {
      const msg =
        fetchError ||
        (directErr instanceof Error ? directErr.message : 'Failed to fetch remote URL');
      saveSyncEndpoint({
        entity: params.entity,
        url: params.url.trim(),
        sourceLabel: params.sourceLabel || mem.syncEndpoints[params.entity].sourceLabel,
        mode: params.mode,
        autoSyncMinutes:
          params.autoSyncMinutes ?? mem.syncEndpoints[params.entity].autoSyncMinutes,
        lastSyncAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        lastSyncCount: 0,
        lastError: msg,
      });
      return { ok: false, added: 0, updated: 0, total: 0, error: msg };
    }
  }

  const parsed = await parseDelimitedOrJsonAsync(rawText, targetUrl, params.onProgress);
  if (parsed.rows.length === 0) {
    const msg = 'No rows detected in endpoint response (check CSV/JSON format or permissions).';
    saveSyncEndpoint({
      entity: params.entity,
      url: params.url.trim(),
      sourceLabel: params.sourceLabel || mem.syncEndpoints[params.entity].sourceLabel,
      mode: params.mode,
      autoSyncMinutes:
        params.autoSyncMinutes ?? mem.syncEndpoints[params.entity].autoSyncMinutes,
      lastSyncAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      lastSyncCount: 0,
      lastError: msg,
    });
    return { ok: false, added: 0, updated: 0, total: 0, error: msg };
  }

  const mapping = autoMapHeaders(parsed.headers, params.entity);
  const res = await bulkUpsertRecordsAsync({
    entity: params.entity,
    rows: parsed.rows,
    mapping,
    mode: params.mode,
    onProgress: params.onProgress,
  });

  saveSyncEndpoint({
    entity: params.entity,
    url: params.url.trim(),
    sourceLabel: params.sourceLabel || mem.syncEndpoints[params.entity].sourceLabel,
    mode: params.mode,
    autoSyncMinutes:
      params.autoSyncMinutes ?? mem.syncEndpoints[params.entity].autoSyncMinutes,
    lastSyncAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    lastSyncCount: parsed.rows.length,
    lastError: null,
  });

  return { ok: true, ...res };
}

// ============================================================================
// 8. PIPELINE 3: LIVE SHOPIFY ADMIN GRAPHQL CURSOR PULL
// ============================================================================
export async function pullShopifyGraphqlToVault(params: {
  shopDomain: string;
  adminToken: string;
  apiVersion: string;
  resources: ('customers' | 'orders' | 'products')[];
  mode: 'merge' | 'replace';
  maxPagesPerResource?: number;
  onProgress?: (label: string) => void;
}): Promise<{
  ok: boolean;
  shopName?: string;
  counts: { customers: number; orders: number; products: number };
  error?: string;
}> {
  ensureVaultBooted();
  params.onProgress?.(`Connecting to ${params.shopDomain}...`);

  const res = await fetch('/api/shopify/pull', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      shopDomain: params.shopDomain,
      adminToken: params.adminToken,
      apiVersion: params.apiVersion,
      resources: params.resources,
      maxPagesPerResource: params.maxPagesPerResource || 65,
    }),
  });

  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.ok) {
    return {
      ok: false,
      counts: { customers: 0, orders: 0, products: 0 },
      error: data?.error || `Shopify Admin GraphQL pull failed (HTTP ${res.status})`,
    };
  }

  const datasets = data.datasets || {};
  const counts = { customers: 0, orders: 0, products: 0 };

  for (const entity of ['customers', 'orders', 'products'] as const) {
    const rawRows = datasets[entity];
    if (Array.isArray(rawRows) && rawRows.length > 0) {
      params.onProgress?.(`Indexing ${rawRows.length.toLocaleString()} Shopify ${entity}...`);
      const parsed = await parseDelimitedOrJsonAsync(JSON.stringify(rawRows), `shopify_${entity}.json`);
      const mapping = autoMapHeaders(parsed.headers, entity);
      const up = await bulkUpsertRecordsAsync({
        entity,
        rows: parsed.rows,
        mapping,
        mode: params.mode,
      });
      counts[entity] = up.added + up.updated;
    }
  }

  return {
    ok: true,
    shopName: data.shopName,
    counts,
  };
}

// ============================================================================
// 9. EXACT CSV / JSON EXPORT (PRESERVING EVERY ORIGINAL & CUSTOM COLUMN)
// ============================================================================
function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportVaultEntity(entity: BulkImportEntity, format: 'csv' | 'json') {
  ensureVaultBooted();
  const rows: Record<string, unknown>[] =
    entity === 'customers'
      ? (mem.customers as unknown as Record<string, unknown>[])
      : entity === 'suppliers'
        ? (mem.suppliers as unknown as Record<string, unknown>[])
        : entity === 'orders'
          ? (mem.orders as unknown as Record<string, unknown>[])
          : (mem.products as unknown as Record<string, unknown>[]);

  const customCols = mem.customColumns[entity] || [];

  // Flatten customFields cleanly back onto the row for exact full-fidelity backup
  const flattened = rows.map((r) => {
    const cf = (r.customFields as Record<string, string> | undefined) || {};
    const copy: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(r)) {
      if (k === 'customFields' || k === 'lineItems') continue;
      copy[k] = v;
    }
    for (const ck of customCols) {
      copy[ck] = cf[ck] ?? '';
    }
    for (const [ck, cv] of Object.entries(cf)) {
      if (!(ck in copy)) copy[ck] = cv;
    }
    return copy;
  });

  let content = '';
  let mime = 'application/json;charset=utf-8';
  let ext = 'json';

  if (format === 'json') {
    content = JSON.stringify(flattened, null, 2);
  } else {
    mime = 'text/csv;charset=utf-8';
    ext = 'csv';
    const keySet = new Set<string>();
    flattened.forEach((row) => Object.keys(row).forEach((k) => keySet.add(k)));
    const keys = Array.from(keySet);
    const headerLine = keys.map(escapeCsvCell).join(',');
    const bodyLines = flattened.map((r) =>
      keys
        .map((k) => {
          const v = r[k];
          return escapeCsvCell(Array.isArray(v) ? v.join('|') : v);
        })
        .join(',')
    );
    content = [headerLine, ...bodyLines].join('\n');
  }

  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `HANDS_HEAD_${entity.toUpperCase()}_${rows.length}.${ext}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ============================================================================
// 9B. LIVE STOREFRONT ADD-TO-ORDER APPEND (NEVER WIPES LOCKED CORE ORDERS)
// ============================================================================
export async function addVaultOrderFromStorefront(params: {
  product: ScaleProduct;
  qty?: number;
  channel?: string;
  destination?: string;
}): Promise<ScaleOrder> {
  ensureVaultBooted();
  const qty = Math.max(1, params.qty ?? 1);
  const unitPriceBdt = Math.max(100, params.product.priceBdt || 1800);
  const totalBdt = unitPriceBdt * qty;
  const orderNum = `HH-RAWX-${String(mem.orders.length + 101).padStart(4, '0')}`;
  const nowIso = new Date().toISOString();

  const newOrder: ScaleOrder = {
    id: `ord-rawx-${Date.now().toString(36)}`,
    orderNumber: orderNum,
    customerId: '',
    customerName: 'Storefront Order',
    customerEmail: null,
    supplierId: params.product.supplierId || null,
    supplierName: null,
    branchId: params.product.branchId || 'BD_D2C',
    channel: params.channel || 'Online Store (D2C)',
    source: params.channel || 'Online Store (D2C)',
    status: 'open',
    paymentStatus: 'pending',
    fulfillmentStatus: 'unfulfilled',
    paymentMethod: 'NAGAD / PAYPAL',
    incoterm: null,
    lineItems: [
      {
        sku: params.product.sku,
        title: params.product.title,
        qty,
        unitPriceBdt,
        gsmOrMm: params.product.gsmOrMm,
      },
    ],
    skuSummary: `${params.product.sku} ×${qty}`,
    totalUnits: qty,
    totalBdt,
    totalDisplay: `৳${totalBdt.toLocaleString()}`,
    destination: params.destination || 'Dhaka, Bangladesh',
    createdAt: nowIso.slice(0, 10),
    isoDate: nowIso,
  };

  mem.orders = [newOrder, ...mem.orders];
  rebuildSearchIndexes();
  await idbPut('orders', mem.orders);
  notifyListeners();
  return newOrder;
}

// ============================================================================
// 10. REACTIVE HOOK
// ============================================================================
export function useRealDataVault() {
  ensureVaultBooted();
  const [, setTick] = useState(snapshotVersion);

  useEffect(() => {
    const fn = () => setTick(snapshotVersion);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);

  return getVaultSnapshot();
}
