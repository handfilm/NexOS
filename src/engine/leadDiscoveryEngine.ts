import { ScaleCustomer, ScaleOrder, ScaleProduct, ScaleSupplier } from '../types/scaleEnterprise';
import { queryVaultCustomers, queryVaultSuppliers } from './realDataVault';

export type LeadCategoryFilter =
  | 'All'
  | 'T-Shirts'
  | 'Hoodies'
  | 'Trousers'
  | 'Sweatshirts'
  | 'B2B Leather & Apparel';

export type LeadSegmentFilter =
  | 'All'
  | 'VIP D2C'
  | 'B2B Key Account'
  | 'EU Distributor'
  | 'JP Concept Store'
  | 'Suppliers';

export type LeadStatus = 'New' | 'Top Match' | 'Drafted' | 'Reviewed';

export type LeadSourceTag =
  | 'CRM Customer'
  | 'Order Buyer'
  | 'Supplier Partner'
  | 'Gemini AI'
  | 'Claude AI'
  | 'Webhook';

export type DiscoveryProviderMode = 'vault_only' | 'gemini' | 'claude' | 'webhook';

export interface RankedLeadItem {
  id: string;
  customerId?: string;
  name: string;
  company?: string;
  email?: string;
  phone?: string;
  city?: string;
  country?: string;
  category: string;
  segment: string;
  score: number;
  matchReason: string;
  source: LeadSourceTag;
  sourceUrl?: string;
  status: LeadStatus;
  ltvBdt?: number;
  ordersCount?: number;
}

export const LEAD_CATEGORIES: LeadCategoryFilter[] = [
  'All',
  'T-Shirts',
  'Hoodies',
  'Trousers',
  'Sweatshirts',
  'B2B Leather & Apparel',
];

export const LEAD_SEGMENTS: LeadSegmentFilter[] = [
  'All',
  'VIP D2C',
  'B2B Key Account',
  'EU Distributor',
  'JP Concept Store',
  'Suppliers',
];

export const LEAD_STATUSES: LeadStatus[] = ['New', 'Top Match', 'Drafted', 'Reviewed'];
export const LEAD_BATCH_LIMITS = [10, 20, 30, 50] as const;

const LEAD_STATUS_STORAGE_KEY = 'hh_agentic_lead_statuses_v1';
const DISCOVERY_WEBHOOK_STORAGE_KEY = 'hh_agentic_discovery_webhook_v1';

const CATEGORY_KEYWORDS: Record<Exclude<LeadCategoryFilter, 'All'>, string[]> = {
  'T-Shirts': ['t-shirt', 'tee', 'tees', 'jersey', '240 gsm', '280 gsm', 'cotton', 'rawx'],
  Hoodies: ['hoodie', 'hoodies', 'fleece', 'terry', 'heavyweight', 'pullover', '420 gsm', 'winter'],
  Trousers: ['trouser', 'trousers', 'cargo', 'chino', 'jogger', 'pant', 'pants', 'bottom'],
  Sweatshirts: ['sweatshirt', 'sweatshirts', 'crewneck', 'loopback', 'fleece', 'french terry'],
  'B2B Leather & Apparel': [
    'leather',
    'wallet',
    'belt',
    'folio',
    'b2b',
    'wholesale',
    'export',
    'distributor',
    'lwg',
    'veg-tan',
    'full-grain',
    'apparel',
    'rmg',
  ],
};

export function loadLeadStatusMap(): Record<string, LeadStatus> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LEAD_STATUS_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, LeadStatus>) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveLeadStatusMap(map: Record<string, LeadStatus>) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LEAD_STATUS_STORAGE_KEY, JSON.stringify(map));
  } catch {}
}

export function loadDiscoveryWebhookUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(DISCOVERY_WEBHOOK_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveDiscoveryWebhookUrl(url: string) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DISCOVERY_WEBHOOK_STORAGE_KEY, url);
  } catch {}
}

function detectCategoryFromText(text: string, fallback: LeadCategoryFilter): string {
  const lower = text.toLowerCase();
  for (const [cat, words] of Object.entries(CATEGORY_KEYWORDS) as Array<
    [Exclude<LeadCategoryFilter, 'All'>, string[]]
  >) {
    if (words.some((w) => lower.includes(w))) {
      return cat;
    }
  }
  return fallback === 'All' ? 'B2B Leather & Apparel' : fallback;
}

function buildOrderPurchaseIndex(orders: ScaleOrder[]): Map<string, string[]> {
  const map = new Map<string, string[]>();
  const bounded = orders.slice(0, 150);
  for (let i = 0; i < bounded.length; i++) {
    const o = bounded[i];
    const key = String(o.customerId || '').trim() || String(o.customerName || '').toLowerCase();
    if (!key) continue;
    const prev = map.get(key) || [];
    if (o.skuSummary) prev.push(o.skuSummary);
    map.set(key, prev);
  }
  return map;
}

export function discoverAndRankVaultLeads(opts: {
  category: LeadCategoryFilter;
  segment: LeadSegmentFilter;
  query: string;
  batchLimit: number;
  orders: ScaleOrder[];
  products: ScaleProduct[];
  statusOverrides: Record<string, LeadStatus>;
}): { leads: RankedLeadItem[]; scannedCount: number; queryMs: number } {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const limit = Math.min(50, Math.max(5, Number(opts.batchLimit) || 20));
  const cleanQuery = opts.query.trim();
  const queryLower = cleanQuery.toLowerCase();
  const orderPurchaseMap = buildOrderPurchaseIndex(opts.orders);
  const scored: RankedLeadItem[] = [];
  let scannedCount = 0;

  const targetKeywords =
    opts.category !== 'All' ? CATEGORY_KEYWORDS[opts.category] || [] : [];

  // 1. Score bounded CRM & Order Buyer records
  if (opts.segment !== 'Suppliers') {
    const custSegment =
      opts.segment === 'All' ? 'All' : (opts.segment as ScaleCustomer['segment']);
    const custRes = queryVaultCustomers({
      query: cleanQuery,
      segment: custSegment,
      branch: 'ALL',
      sortBy: 'ltv_desc',
      page: 1,
      pageSize: Math.min(100, limit * 2),
    });

    scannedCount += custRes.pageItems.length;

    for (let i = 0; i < custRes.pageItems.length; i++) {
      const c = custRes.pageItems[i];
      const purchased = orderPurchaseMap.get(c.id) || orderPurchaseMap.get(c.name.toLowerCase()) || [];
      const profileCorpus = [
        c.name,
        c.company || '',
        c.segment,
        c.city || '',
        c.country || '',
        ...(c.tags || []),
        ...purchased,
      ]
        .join(' ')
        .toLowerCase();

      const catHits = targetKeywords.filter((kw) => profileCorpus.includes(kw));
      const matchedQueryTokens = queryLower
        ? queryLower.split(/\s+/).filter((t) => t.length >= 2 && profileCorpus.includes(t))
        : [];

      // When user picks a specific category AND search is active, require genuine relevance if no purchase/tag hit
      if (opts.category !== 'All' && targetKeywords.length > 0 && catHits.length === 0) {
        // Still include B2B / VIP buyers for apparel categories only if query matches or high B2B fit
        const isApparelCapable =
          c.segment === 'B2B Key Account' ||
          c.segment === 'EU Distributor' ||
          c.segment === 'JP Concept Store' ||
          purchased.length > 0;
        if (!isApparelCapable && !cleanQuery) {
          continue;
        }
      }

      let score = 42;
      if (catHits.length > 0) score += Math.min(28, catHits.length * 10);
      if (matchedQueryTokens.length > 0) score += Math.min(18, matchedQueryTokens.length * 8);
      if (c.segment === 'B2B Key Account' || c.segment === 'EU Distributor' || c.segment === 'JP Concept Store') {
        score += 14;
      } else if (c.segment === 'VIP D2C') {
        score += 10;
      }
      if (c.lifetimeSpendBdt >= 500000) score += 12;
      else if (c.lifetimeSpendBdt >= 100000) score += 8;
      else if (c.lifetimeSpendBdt >= 20000) score += 4;
      if (c.ordersCount >= 3) score += 6;
      if (purchased.length > 0) score += 6;

      score = Math.min(99, Math.max(15, Math.round(score)));

      const reasons: string[] = [];
      if (catHits.length > 0) reasons.push(`Category match: ${catHits.slice(0, 2).join(', ')}`);
      if (purchased.length > 0) reasons.push(`History: ${purchased[0]}`);
      reasons.push(`${c.segment} · ${c.ordersCount} ord · ৳${c.lifetimeSpendBdt.toLocaleString()} LTV`);
      if (matchedQueryTokens.length > 0) reasons.push(`Query hit: ${matchedQueryTokens.join(', ')}`);

      const leadId = `crm_${c.id}`;
      const inferredCategory = detectCategoryFromText(profileCorpus, opts.category);
      const defaultStatus: LeadStatus = score >= 80 ? 'Top Match' : 'New';

      scored.push({
        id: leadId,
        customerId: c.id,
        name: c.name,
        company: c.company,
        email: c.email,
        phone: c.phone,
        city: c.city,
        country: c.country,
        category: opts.category === 'All' ? inferredCategory : opts.category,
        segment: c.segment,
        score,
        matchReason: reasons.join(' · '),
        source: purchased.length > 0 ? 'Order Buyer' : 'CRM Customer',
        status: opts.statusOverrides[leadId] || defaultStatus,
        ltvBdt: c.lifetimeSpendBdt,
        ordersCount: c.ordersCount,
      });
    }
  }

  // 2. Score bounded Supplier / Partner records (B2B Leather & Apparel or All/Suppliers)
  if (
    opts.segment === 'All' ||
    opts.segment === 'Suppliers' ||
    opts.category === 'B2B Leather & Apparel' ||
    opts.category === 'All'
  ) {
    const supRes = queryVaultSuppliers({
      query: cleanQuery,
      division: 'All',
      district: 'All',
      compliance: 'All',
      maxMoq: null,
      only72hSample: false,
      page: 1,
      pageSize: Math.min(30, limit),
    });

    scannedCount += supRes.pageItems.length;

    for (let i = 0; i < supRes.pageItems.length; i++) {
      const s: ScaleSupplier = supRes.pageItems[i];
      const supCorpus = [
        s.name,
        s.district || '',
        s.division || '',
        s.country || '',
        ...(s.compliance || []),
        s.contactPerson || '',
        s.epbId || '',
      ]
        .join(' ')
        .toLowerCase();

      const catHits = targetKeywords.filter((kw) => supCorpus.includes(kw));
      if (
        opts.category !== 'All' &&
        opts.category !== 'B2B Leather & Apparel' &&
        catHits.length === 0 &&
        opts.segment !== 'Suppliers'
      ) {
        continue;
      }

      let score = 48;
      if (s.compliance.length > 0) score += Math.min(18, s.compliance.length * 6);
      if (s.capacityMonthly && s.capacityMonthly >= 25000) score += 10;
      if (catHits.length > 0) score += Math.min(16, catHits.length * 8);
      if (cleanQuery && supCorpus.includes(queryLower)) score += 12;
      score = Math.min(96, Math.max(25, Math.round(score)));

      const leadId = `sup_${s.id}`;
      const defaultStatus: LeadStatus = score >= 80 ? 'Top Match' : 'New';

      scored.push({
        id: leadId,
        name: s.contactPerson || s.name,
        company: s.name,
        email: s.contactEmail,
        phone: s.phone,
        city: s.district,
        country: s.country,
        category: opts.category === 'All' ? 'B2B Leather & Apparel' : opts.category,
        segment: 'Suppliers',
        score,
        matchReason: [
          `Factory/Partner in ${s.district || s.country}`,
          s.compliance.length > 0 ? `Compliance: ${s.compliance.slice(0, 3).join(', ')}` : '',
          s.capacityDisplay ? `Cap ${s.capacityDisplay}` : '',
        ]
          .filter(Boolean)
          .join(' · '),
        source: 'Supplier Partner',
        status: opts.statusOverrides[leadId] || defaultStatus,
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const topBounded = scored.slice(0, limit);
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    leads: topBounded,
    scannedCount,
    queryMs: Math.max(0.4, Number((t1 - t0).toFixed(1))),
  };
}
