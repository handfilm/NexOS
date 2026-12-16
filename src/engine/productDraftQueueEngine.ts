import { ScaleProduct } from '../types/scaleEnterprise';
import { RankedLeadItem } from './leadDiscoveryEngine';

export type ReviewDraftStatus = 'Draft' | 'Approved' | 'Skipped' | 'Dispatched';
export type DraftMessageTone = 'drop' | 'restock' | 'vip' | 'b2b';

export const DRAFT_REVIEW_STATUSES: ReviewDraftStatus[] = [
  'Draft',
  'Approved',
  'Skipped',
  'Dispatched',
];

export interface ShopDraftProduct {
  id: string;
  handle: string;
  title: string;
  category: string;
  priceDisplay: string;
  priceNumeric: number | null;
  currency: string;
  sizes: string[];
  variantsSummary: string;
  variantsCount: number;
  available: boolean;
  stockLabel: string;
  productUrl: string;
  imageUrl?: string;
  specLabel?: string;
  source: 'shop.handsandhead.com' | 'Store Vault';
}

export interface ProductDraftQueueItem {
  id: string;
  leadId: string;
  customerId?: string;
  leadName: string;
  company?: string;
  email?: string;
  phone?: string;
  segment: string;
  category: string;
  score: number;
  matchReason: string;
  productId: string;
  productTitle: string;
  productCategory: string;
  productPrice: string;
  productSizes: string[];
  productUrl: string;
  tone: DraftMessageTone;
  message: string;
  status: ReviewDraftStatus;
  statusNote?: string;
  createdAt: string;
  updatedAt: string;
  dispatchedAt?: string;
}

export interface DraftStatusLogEntry {
  id: string;
  timestamp: string;
  draftId: string;
  leadName: string;
  productTitle: string;
  status: ReviewDraftStatus;
  note: string;
}

export const POD_SYNCED_PRODUCTS_STORAGE_KEY = 'hh_pod_synced_products_v1';
export const POD_FEED_URL_STORAGE_KEY = 'hh_pod_shop_feed_url_v1';
export const AGENTIC_DRAFT_QUEUE_STORAGE_KEY = 'hh_agentic_draft_review_queue_v1';
export const AGENTIC_DRAFT_LOG_STORAGE_KEY = 'hh_agentic_draft_status_log_v1';
export const AGENTIC_EXTERNAL_LEADS_STORAGE_KEY = 'hh_agentic_external_leads_v1';

export function loadDraftQueue(): ProductDraftQueueItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(AGENTIC_DRAFT_QUEUE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as ProductDraftQueueItem[]) : [];
  } catch {
    return [];
  }
}

export function saveDraftQueue(items: ProductDraftQueueItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AGENTIC_DRAFT_QUEUE_STORAGE_KEY, JSON.stringify(items.slice(0, 250)));
  } catch {}
}

export function loadDraftStatusLogs(): DraftStatusLogEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(AGENTIC_DRAFT_LOG_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as DraftStatusLogEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveDraftStatusLogs(logs: DraftStatusLogEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AGENTIC_DRAFT_LOG_STORAGE_KEY, JSON.stringify(logs.slice(0, 120)));
  } catch {}
}

export function loadSyncedShopProductsRaw(): Record<string, unknown>[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(POD_SYNCED_PRODUCTS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as Record<string, unknown>[]) : [];
  } catch {
    return [];
  }
}

export function saveSyncedShopProductsRaw(items: Record<string, unknown>[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(POD_SYNCED_PRODUCTS_STORAGE_KEY, JSON.stringify(items));
  } catch {}
}

export function loadPersistedExternalLeads(): RankedLeadItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(AGENTIC_EXTERNAL_LEADS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as RankedLeadItem[]) : [];
  } catch {
    return [];
  }
}

export function savePersistedExternalLeads(leads: RankedLeadItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AGENTIC_EXTERNAL_LEADS_STORAGE_KEY, JSON.stringify(leads.slice(0, 100)));
  } catch {}
}

function slugifyHandle(input: string): string {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function buildShopProductsCatalog(
  syncedShopRaw: Record<string, unknown>[],
  vaultProducts: ScaleProduct[]
): ShopDraftProduct[] {
  const out: ShopDraftProduct[] = [];
  const seenHandles = new Set<string>();

  for (let i = 0; i < syncedShopRaw.length; i++) {
    const p = syncedShopRaw[i];
    const title = String(p['title'] || '').trim();
    if (!title) continue;
    const handle = String(p['handle'] || slugifyHandle(title) || p['id'] || `shop_${i}`).trim();
    const key = handle.toLowerCase();
    seenHandles.add(key);

    const sizes = Array.isArray(p['sizes'])
      ? (p['sizes'] as unknown[]).map((s) => String(s).trim()).filter(Boolean)
      : [];
    const variants = Array.isArray(p['variants'])
      ? (p['variants'] as Array<Record<string, unknown>>)
      : [];
    const availableVariants = variants.filter((v) => v?.['available'] !== false);
    const variantLabels =
      sizes.length > 0
        ? sizes
        : availableVariants
            .map((v) => String(v?.['title'] || '').trim())
            .filter((t) => t && t.toLowerCase() !== 'default title');

    const rawPrice = String(p['price'] || '').trim();
    const currency = String(p['currency'] || 'BDT').trim() || 'BDT';
    const numeric = rawPrice ? Number(rawPrice.replace(/[^0-9.]/g, '')) : NaN;
    const priceDisplay = rawPrice
      ? currency === 'BDT'
        ? `৳${Number.isFinite(numeric) ? numeric.toLocaleString() : rawPrice}`
        : `${currency} ${rawPrice}`
      : 'Price on storefront';

    const rawUrl = String(p['productUrl'] || '').trim();
    const productUrl =
      /^https:\/\/shop\.handsandhead\.com/i.test(rawUrl) || /^https:\/\//i.test(rawUrl)
        ? rawUrl
        : `https://shop.handsandhead.com/products/${encodeURIComponent(handle)}`;

    const available = p['available'] !== false;
    const stockLabel = String(p['stockLabel'] || (available ? 'In Stock' : 'Out of Stock'));

    out.push({
      id: String(p['id'] || handle),
      handle,
      title,
      category: String(p['category'] || 'Apparel').trim(),
      priceDisplay,
      priceNumeric: Number.isFinite(numeric) ? numeric : null,
      currency,
      sizes: Array.from(new Set(variantLabels)),
      variantsSummary:
        variantLabels.length > 0
          ? `${variantLabels.join(', ')}${variants.length > 0 ? ` (${availableVariants.length}/${variants.length} avail)` : ''}`
          : variants.length > 0
            ? `${availableVariants.length}/${variants.length} variant(s)`
            : stockLabel,
      variantsCount: variants.length || variantLabels.length,
      available,
      stockLabel,
      productUrl,
      imageUrl: p['imageUrl'] ? String(p['imageUrl']) : undefined,
      specLabel: p['description'] ? String(p['description']).slice(0, 120) : undefined,
      source: 'shop.handsandhead.com',
    });
  }

  for (let i = 0; i < vaultProducts.length; i++) {
    const vp = vaultProducts[i];
    if (vp.archived) continue;
    const handle = String(vp.handle || slugifyHandle(vp.title) || vp.sku || vp.id).trim();
    const key = handle.toLowerCase();
    if (seenHandles.has(key)) continue;
    seenHandles.add(key);

    const extraSizesRaw = vp.extraRaw?.['sizes'] ?? vp.extraRaw?.['variants'];
    let extractedSizes: string[] = [];
    if (Array.isArray(extraSizesRaw)) {
      extractedSizes = extraSizesRaw
        .map((item) =>
          typeof item === 'string'
            ? item
            : item && typeof item === 'object'
              ? String((item as Record<string, unknown>)['title'] || (item as Record<string, unknown>)['size'] || '')
              : ''
        )
        .map((s) => s.trim())
        .filter((s) => s && s.toLowerCase() !== 'default title');
    } else if (vp.customFields?.['sizes']) {
      extractedSizes = vp.customFields['sizes']
        .split(/[,/|]+/)
        .map((s) => s.trim())
        .filter(Boolean);
    }

    const sizes = Array.from(new Set(extractedSizes));
    const available = vp.stock > 0 && vp.status.toLowerCase() !== 'draft';
    const priceDisplay =
      vp.priceBdt > 0
        ? `৳${vp.priceBdt.toLocaleString()}${vp.fobUsd ? ` ($${vp.fobUsd} FOB)` : ''}`
        : vp.fobUsd
          ? `$${vp.fobUsd} FOB`
          : 'Contact for pricing';

    const variantsSummary =
      sizes.length > 0
        ? `${sizes.join(', ')} · ${vp.stock} in stock`
        : [vp.gsmOrMm || vp.specLabel, `${vp.stock} units (${vp.branchId})`].filter(Boolean).join(' · ');

    out.push({
      id: vp.id,
      handle,
      title: vp.title,
      category: vp.category || 'Apparel',
      priceDisplay,
      priceNumeric: vp.priceBdt || null,
      currency: 'BDT',
      sizes,
      variantsSummary,
      variantsCount: sizes.length || 1,
      available,
      stockLabel: available ? `${vp.stock} in stock` : 'Low / Out of stock',
      productUrl: `https://shop.handsandhead.com/products/${encodeURIComponent(handle)}`,
      imageUrl: vp.mediaUrl || vp.images?.[0]?.url || undefined,
      specLabel: [vp.sku, vp.specLabel || vp.gsmOrMm].filter(Boolean).join(' · '),
      source: 'Store Vault',
    });
  }

  return out;
}

export function buildPersonalizedProductDraft(opts: {
  lead: RankedLeadItem;
  product: ShopDraftProduct;
  tone: DraftMessageTone;
  note?: string;
}): string {
  const { lead, product, tone, note } = opts;
  const recipient = lead.name || lead.company || 'Partner';
  const companySuffix = lead.company && lead.company !== lead.name ? ` (${lead.company})` : '';
  const sizeSegment =
    product.sizes.length > 0
      ? `Available sizes: ${product.sizes.join(', ')}`
      : product.variantsSummary || product.stockLabel;
  const extraNote = note && note.trim() ? ` ${note.trim()}` : '';
  const locationContext = [lead.city, lead.country].filter(Boolean).join(', ');

  if (tone === 'restock') {
    return `Hi ${recipient}${companySuffix}, quick restock update from HANDS & HEAD: ${product.title} (${product.category}) is ready at ${product.priceDisplay} (${sizeSegment}).${extraNote} View & reserve directly on shop.handsandhead.com: ${product.productUrl}`;
  }
  if (tone === 'vip') {
    return `Hi ${recipient}${companySuffix} — priority ${lead.segment} preview${locationContext ? ` for ${locationContext}` : ''}: ${product.title} (${product.category}) · ${product.priceDisplay} · ${sizeSegment}.${extraNote} Direct link: ${product.productUrl}`;
  }
  if (tone === 'b2b') {
    return `Hello ${recipient}${companySuffix}, matching your ${lead.category} sourcing profile (${lead.segment}): ${product.title} at ${product.priceDisplay} (${sizeSegment}).${extraNote} Inspect full specs & sizing on shop.handsandhead.com: ${product.productUrl}`;
  }
  return `Hi ${recipient}${companySuffix}, we matched ${product.title} (${product.category}) for you on shop.handsandhead.com — ${product.priceDisplay} · ${sizeSegment}.${extraNote} Shop or request sizing here: ${product.productUrl}`;
}
