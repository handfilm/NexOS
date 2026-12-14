import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Filter,
  Loader2,
  Package,
  RefreshCw,
  Search,
  Send,
  ShoppingBag,
  SkipForward,
  Sparkles,
  Trash2,
  Users,
  Webhook,
} from 'lucide-react';
import { queryVaultCustomers, useRealDataVault } from '../../engine/realDataVault';
import { useBuilderStore } from '../../store/builderStore';
import { ScaleCustomer, ScaleOrder } from '../../types/scaleEnterprise';
import { formatSafeError, parseJsonSafely } from '../../utils/safeError';

export type PodCategory = 'All' | 'T-Shirt' | 'Hoodie' | 'Trouser' | 'Sweatshirt' | 'Other';

export interface PodProductVariant {
  id: string;
  title: string;
  sku: string;
  price: string;
  available: boolean;
  inventoryQuantity?: number;
}

export interface PodSyncedProduct {
  id: string;
  handle: string;
  title: string;
  category: string;
  price: string;
  currency: string;
  sizes: string[];
  variants: PodProductVariant[];
  available: boolean;
  stockLabel: string;
  imageUrl?: string;
  productUrl: string;
  description?: string;
  updatedAt: string;
}

type DraftStatus = 'draft' | 'approved' | 'skipped' | 'sent' | 'failed';

interface OutreachDraftRow {
  id: string;
  customerId: string;
  customerName: string;
  company?: string;
  email?: string;
  phone?: string;
  segment: string;
  ordersCount: number;
  productId: string;
  productTitle: string;
  productUrl: string;
  message: string;
  status: DraftStatus;
  statusNote?: string;
  updatedAt: string;
}

interface DispatchLogEntry {
  id: string;
  timestamp: string;
  webhookHost: string;
  productTitle: string;
  count: number;
  ok: boolean;
  httpStatus?: number;
  detail: string;
}

const POD_PRODUCTS_STORAGE_KEY = 'hh_pod_synced_products_v1';
const POD_FEED_URL_STORAGE_KEY = 'hh_pod_shop_feed_url_v1';
const POD_WEBHOOK_STORAGE_KEY = 'hh_pod_outreach_webhook_v1';
const POD_QUEUE_STORAGE_KEY = 'hh_pod_review_queue_v1';
const POD_LOGS_STORAGE_KEY = 'hh_pod_dispatch_logs_v1';

function loadJsonStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveJsonStorage(key: string, val: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(val));
  } catch {}
}

function inferPodCategoriesFromText(text: string): string[] {
  const lower = text.toLowerCase();
  const hits: string[] = [];
  if (/t-shirt|tee|tshirt|jersey/.test(lower)) hits.push('T-Shirt');
  if (/hoodie|pullover|fleece/.test(lower)) hits.push('Hoodie');
  if (/trouser|pant|cargo|jogger|chino|denim/.test(lower)) hits.push('Trouser');
  if (/sweatshirt|crewneck|crew-neck/.test(lower)) hits.push('Sweatshirt');
  return hits;
}

export const PodOutreachPanel: React.FC = () => {
  const { state } = useBuilderStore();
  const vault = useRealDataVault();
  const bn = state.locale === 'bn';

  // ── 1. Storefront Sync State (shop.handsandhead.com -> admin, zero mock fallback) ──
  const [podProducts, setPodProducts] = useState<PodSyncedProduct[]>(() =>
    loadJsonStorage<PodSyncedProduct[]>(POD_PRODUCTS_STORAGE_KEY, [])
  );
  const [customFeedUrl, setCustomFeedUrl] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      return window.localStorage.getItem(POD_FEED_URL_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncStatus, setSyncStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  // Live backend orders (/api/orders) merged with real synced vault orders (never mock)
  const [serverOrders, setServerOrders] = useState<ScaleOrder[]>([]);
  const [catalogView, setCatalogView] = useState<'products' | 'orders'>('products');
  const [productSearch, setProductSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<PodCategory>('All');
  const [stockFilter, setStockFilter] = useState<'all' | 'in_stock' | 'out_of_stock'>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('All');
  const [selectedProductId, setSelectedProductId] = useState<string>('');

  // ── 2. Customer Segment + Draft Generator State ──
  const [customerSearch, setCustomerSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState<string>('All');
  const [interestFilter, setInterestFilter] = useState<PodCategory>('All');
  const [orderTierFilter, setOrderTierFilter] = useState<'all' | 'repeat' | 'ordered' | 'leads'>('all');
  const [selectedCustomerIds, setSelectedCustomerIds] = useState<string[]>([]);
  const [dropContextNote, setDropContextNote] = useState<string>('New drop now live on shop.handsandhead.com');
  const [messageTone, setMessageTone] = useState<'drop' | 'restock' | 'vip'>('drop');

  // ── 3. Safe Review & Dispatch Queue State ──
  const [reviewQueue, setReviewQueue] = useState<OutreachDraftRow[]>(() =>
    loadJsonStorage<OutreachDraftRow[]>(POD_QUEUE_STORAGE_KEY, [])
  );
  const [webhookUrl, setWebhookUrl] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      return window.localStorage.getItem(POD_WEBHOOK_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [dispatchBusy, setDispatchBusy] = useState(false);
  const [dispatchNotice, setDispatchNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [dispatchLogs, setDispatchLogs] = useState<DispatchLogEntry[]>(() =>
    loadJsonStorage<DispatchLogEntry[]>(POD_LOGS_STORAGE_KEY, [])
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Persist changes
  useEffect(() => {
    saveJsonStorage(POD_PRODUCTS_STORAGE_KEY, podProducts);
  }, [podProducts]);

  useEffect(() => {
    saveJsonStorage(POD_QUEUE_STORAGE_KEY, reviewQueue);
  }, [reviewQueue]);

  useEffect(() => {
    saveJsonStorage(POD_LOGS_STORAGE_KEY, dispatchLogs);
  }, [dispatchLogs]);

  // Select first synced product automatically if none selected
  useEffect(() => {
    if (!selectedProductId && podProducts.length > 0) {
      setSelectedProductId(podProducts[0].id);
    }
  }, [podProducts, selectedProductId]);

  const loadBackendOrdersAndCustomers = async () => {
    try {
      const ordRes = await fetch('/api/orders?limit=120');
      if (ordRes.ok) {
        const raw = await ordRes.text();
        const data = parseJsonSafely<{ orders?: Record<string, unknown>[] }>(raw);
        if (Array.isArray(data?.orders)) {
          const mapped: ScaleOrder[] = data.orders.map((o, idx) => ({
            id: String(o.id || `ord-${idx}`),
            orderNumber: String(o.orderNumber || o.order_number || `#${o.id || idx + 1}`),
            customerId: String(o.customerId || o.customer_id || ''),
            customerName: String(o.customerName || o.customer_name || o.buyer || 'Customer'),
            customerEmail: o.customerEmail ? String(o.customerEmail) : null,
            customerPhone: o.customerPhone ? String(o.customerPhone) : null,
            company: o.company ? String(o.company) : undefined,
            supplierId: o.supplierId ? String(o.supplierId) : null,
            supplierName: o.supplierName ? String(o.supplierName) : null,
            branchId: 'BD_D2C',
            channel: String(o.channel || 'shop.handsandhead.com'),
            skuSummary: String(o.skuSummary || o.sku_summary || o.itemsSummary || ''),
            lineItems: Array.isArray(o.lineItems) ? (o.lineItems as ScaleOrder['lineItems']) : [],
            totalUnits: Number(o.totalUnits || 0),
            totalBdt: Number(o.totalBdt || o.total_bdt || o.total || 0),
            totalDisplay: String(o.totalDisplay || `৳${Number(o.totalBdt || 0).toLocaleString()}`),
            status: String(o.status || 'Open'),
            paymentStatus: o.paymentStatus ? String(o.paymentStatus) : null,
            fulfillmentStatus: o.fulfillmentStatus ? String(o.fulfillmentStatus) : null,
            paymentMethod: o.paymentMethod ? String(o.paymentMethod) : null,
            incoterm: o.incoterm ? String(o.incoterm) : null,
            destination: String(o.destination || 'Dhaka'),
            createdAt: String(o.createdAt || o.created_at || '') || null,
            isoDate: o.isoDate ? String(o.isoDate) : null,
            source: o.source ? String(o.source) : 'server',
          }));
          setServerOrders(mapped);
        }
      }
    } catch {
      // No fake fallback when offline
    }
  };

  useEffect(() => {
    loadBackendOrdersAndCustomers();
  }, []);

  // Merge unique orders from server + vault without creating dummy data
  const combinedOrders = useMemo(() => {
    const map = new Map<string, ScaleOrder>();
    for (const o of serverOrders) {
      map.set(o.orderNumber || o.id, o);
    }
    for (const o of vault.orders) {
      if (!map.has(o.orderNumber || o.id)) {
        map.set(o.orderNumber || o.id, o);
      }
    }
    return Array.from(map.values());
  }, [serverOrders, vault.orders]);

  // Trigger Live Sync from shop.handsandhead.com
  const handleSyncShopCatalog = async () => {
    setSyncBusy(true);
    setSyncStatus(null);
    const trimmedFeed = customFeedUrl.trim();
    try {
      window.localStorage.setItem(POD_FEED_URL_STORAGE_KEY, trimmedFeed);
    } catch {}

    try {
      const res = await fetch('/api/admin/pod/sync-shop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feedUrl: trimmedFeed || undefined }),
      });
      const raw = await res.text();
      const data = parseJsonSafely<{
        ok?: boolean;
        products?: PodSyncedProduct[];
        sourceUrl?: string;
        syncedAt?: string;
        error?: unknown;
      }>(raw);

      await loadBackendOrdersAndCustomers();

      if (!res.ok || !data?.ok || !Array.isArray(data.products)) {
        const msg = formatSafeError(
          data?.error ?? (raw && !raw.trim().startsWith('<') ? raw : null),
          `HTTP ${res.status} from shop.handsandhead.com`
        );
        setSyncStatus({ ok: false, text: msg });
        return;
      }

      setPodProducts(data.products);
      if (data.products.length > 0) {
        setSelectedProductId(data.products[0].id);
      }
      setLastSyncedAt(data.syncedAt || new Date().toISOString());
      setSyncStatus({
        ok: true,
        text: bn
          ? `shop.handsandhead.com থেকে ${data.products.length}টি পণ্য সিঙ্ক হয়েছে।`
          : `Synced ${data.products.length} live product(s) from ${data.sourceUrl || 'shop.handsandhead.com'}.`,
      });
    } catch (err: unknown) {
      setSyncStatus({
        ok: false,
        text: formatSafeError(err, 'Failed to connect to shop.handsandhead.com.'),
      });
    } finally {
      setSyncBusy(false);
    }
  };

  // Pull real backend /api/products catalog (zero fake/mock items)
  const handleSyncBackendCatalog = async () => {
    setSyncBusy(true);
    setSyncStatus(null);
    try {
      const res = await fetch('/api/products?limit=200');
      const raw = await res.text();
      const data = parseJsonSafely<{ ok?: boolean; items?: Record<string, unknown>[]; error?: unknown }>(raw);
      await loadBackendOrdersAndCustomers();

      if (!res.ok || !Array.isArray(data?.items)) {
        setSyncStatus({
          ok: false,
          text: formatSafeError(data?.error ?? raw, `HTTP ${res.status} from /api/products`),
        });
        return;
      }

      const mapped: PodSyncedProduct[] = data.items
        .map((item) => {
          const title = String(item.title || '').trim();
          const handle = String(item.handle || item.id || '').trim();
          if (!title) return null;
          const variantsRaw = Array.isArray(item.variants)
            ? (item.variants as Record<string, unknown>[])
            : [];
          const variants: PodProductVariant[] = variantsRaw.map((v, idx) => ({
            id: String(v.id || `v_${idx}`),
            title: String(v.title || 'Standard'),
            sku: String(v.sku || ''),
            price: v.price !== undefined ? String(v.price) : '',
            available: v.availableForSale !== false && (v.inventoryQty === undefined || Number(v.inventoryQty) > 0),
            inventoryQuantity: typeof v.inventoryQty === 'number' ? v.inventoryQty : undefined,
          }));
          const sizes = Array.from(
            new Set(variants.map((v) => v.title).filter((t) => t && t.toLowerCase() !== 'default title'))
          );
          const pricing = (item.pricing as Record<string, unknown> | undefined) || {};
          const images = Array.isArray(item.images) ? (item.images as Record<string, unknown>[]) : [];
          const rawType = String(item.productType || '');
          const tags = Array.isArray(item.tags) ? item.tags.map(String).join(' ') : '';
          const inferred = inferPodCategoriesFromText(`${rawType} ${tags} ${title}`);
          const category = inferred[0] || rawType || 'Apparel';
          const available =
            variants.length > 0
              ? variants.some((v) => v.available)
              : Number(item.totalInventory || 0) > 0;

          return {
            id: String(item.id || handle),
            handle,
            title,
            category,
            price:
              pricing.price !== undefined
                ? String(pricing.price)
                : variants[0]?.price || '',
            currency: String(pricing.currency || 'BDT'),
            sizes,
            variants,
            available,
            stockLabel: available ? 'In Stock' : 'Out of Stock',
            imageUrl: images[0]?.url ? String(images[0].url) : undefined,
            productUrl: `https://shop.handsandhead.com/products/${encodeURIComponent(handle)}`,
            description: String(item.description || ''),
            updatedAt: String(item.updatedAt || new Date().toISOString()),
          };
        })
        .filter(Boolean) as PodSyncedProduct[];

      setPodProducts(mapped);
      if (mapped.length > 0) setSelectedProductId(mapped[0].id);
      setLastSyncedAt(new Date().toISOString());
      setSyncStatus({
        ok: true,
        text: `Loaded ${mapped.length} live product(s) from Admin Catalog DB (/api/products).`,
      });
    } catch (err: unknown) {
      setSyncStatus({
        ok: false,
        text: formatSafeError(err, 'Unable to load /api/products catalog.'),
      });
    } finally {
      setSyncBusy(false);
    }
  };

  // Clear synced products cleanly (no mock fallback)
  const handleClearSyncedProducts = () => {
    setPodProducts([]);
    setSelectedProductId('');
    setSyncStatus(null);
  };

  // Filter Synced Products
  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return podProducts.filter((p) => {
      if (categoryFilter !== 'All') {
        const cat = (p.category || '').toLowerCase();
        if (categoryFilter === 'Other') {
          if (['t-shirt', 'hoodie', 'trouser', 'sweatshirt'].includes(cat)) return false;
        } else if (cat !== categoryFilter.toLowerCase()) {
          return false;
        }
      }
      if (stockFilter === 'in_stock' && !p.available) return false;
      if (stockFilter === 'out_of_stock' && p.available) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.handle.toLowerCase().includes(q) ||
        p.sizes.join(' ').toLowerCase().includes(q)
      );
    });
  }, [podProducts, categoryFilter, stockFilter, productSearch]);

  // Filter Orders
  const orderStatusOptions = useMemo(() => {
    const set = new Set<string>(['All']);
    combinedOrders.forEach((o) => {
      if (o.status) set.add(o.status);
    });
    return Array.from(set);
  }, [combinedOrders]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return combinedOrders
      .filter((o) => {
        if (orderStatusFilter !== 'All' && o.status !== orderStatusFilter) return false;
        if (!q) return true;
        return (
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          (o.company || '').toLowerCase().includes(q) ||
          o.skuSummary.toLowerCase().includes(q) ||
          o.destination.toLowerCase().includes(q)
        );
      })
      .slice(0, 60);
  }, [combinedOrders, orderStatusFilter, orderSearch]);

  const selectedProduct = useMemo(
    () => podProducts.find((p) => p.id === selectedProductId) || null,
    [podProducts, selectedProductId]
  );

  // Build customer interest index from real orders & customer tags
  const customerInterestsMap = useMemo(() => {
    const map = new Map<string, Set<string>>();
    combinedOrders.forEach((o) => {
      const cats = inferPodCategoriesFromText(o.skuSummary || '');
      if (cats.length === 0) return;
      const keys = [o.customerId, (o.customerEmail || '').toLowerCase(), o.customerName.toLowerCase()].filter(Boolean);
      keys.forEach((k) => {
        let s = map.get(k);
        if (!s) {
          s = new Set();
          map.set(k, s);
        }
        cats.forEach((c) => s!.add(c));
      });
    });
    return map;
  }, [combinedOrders]);

  // Filter Customers
  const filteredCustomers = useMemo(() => {
    const base = queryVaultCustomers({
      query: customerSearch.trim(),
      segment: segmentFilter as 'All' | ScaleCustomer['segment'],
      branch: 'ALL',
      sortBy: 'ltv_desc',
      page: 1,
      pageSize: 80,
    });
    return base.pageItems.filter((c) => {
      if (orderTierFilter === 'repeat' && c.ordersCount < 2) return false;
      if (orderTierFilter === 'ordered' && c.ordersCount < 1) return false;
      if (orderTierFilter === 'leads' && c.ordersCount > 0) return false;

      if (interestFilter !== 'All') {
        const tagCats = inferPodCategoriesFromText(
          `${c.tags.join(' ')} ${Object.values(c.customFields || {}).join(' ')}`
        );
        const ordCats =
          customerInterestsMap.get(c.id) ||
          customerInterestsMap.get((c.email || '').toLowerCase()) ||
          customerInterestsMap.get(c.name.toLowerCase());
        const combined = new Set<string>([...tagCats, ...(ordCats ? Array.from(ordCats) : [])]);
        if (interestFilter === 'Other') {
          if (combined.size > 0) return false;
        } else if (!combined.has(interestFilter)) {
          return false;
        }
      }
      return true;
    });
  }, [customerSearch, segmentFilter, orderTierFilter, interestFilter, customerInterestsMap]);

  const toggleSelectCustomer = (id: string) => {
    setSelectedCustomerIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSelectAllFilteredCustomers = () => {
    const filteredIds = filteredCustomers.map((c) => c.id);
    const allSelected =
      filteredIds.length > 0 && filteredIds.every((id) => selectedCustomerIds.includes(id));
    if (allSelected) {
      setSelectedCustomerIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedCustomerIds(Array.from(new Set([...selectedCustomerIds, ...filteredIds])));
    }
  };

  // Generate Personalized Drafts (stays strictly in 'draft' until reviewed & approved)
  const buildDraftMessage = (cust: ScaleCustomer, product: PodSyncedProduct): string => {
    const recipient = cust.name || cust.company || 'Valued Buyer';
    const sizesText =
      product.sizes.length > 0 ? `Sizes: ${product.sizes.join(', ')}` : product.stockLabel;
    const priceText = product.price ? `${product.currency} ${product.price}` : 'Storefront pricing';

    if (messageTone === 'restock') {
      return `Hi ${recipient}, ${product.title} (${product.category}) is restocked at ${priceText} (${sizesText}). ${dropContextNote ? `${dropContextNote}. ` : ''}Order direct at ${product.productUrl}`;
    }
    if (messageTone === 'vip') {
      return `Hi ${recipient} — priority ${cust.segment} access: ${product.title} (${priceText} · ${sizesText}). ${dropContextNote ? `${dropContextNote}. ` : ''}Reserve via ${product.productUrl}`;
    }
    return `Hi ${recipient}, check out the ${product.title} (${product.category}) drop on shop.handsandhead.com — ${priceText} | ${sizesText}. ${dropContextNote ? `${dropContextNote}. ` : ''}Shop now: ${product.productUrl}`;
  };

  const handleGenerateDrafts = () => {
    if (!selectedProduct || selectedCustomerIds.length === 0) return;
    const idSet = new Set(selectedCustomerIds);
    const picked = filteredCustomers.filter((c) => idSet.has(c.id));
    if (picked.length === 0) return;

    const nowIso = new Date().toISOString();
    const newDrafts: OutreachDraftRow[] = picked.map((cust) => ({
      id: `pod_${Date.now().toString(36)}_${cust.id}`,
      customerId: cust.id,
      customerName: cust.name,
      company: cust.company,
      email: cust.email,
      phone: cust.phone,
      segment: cust.segment,
      ordersCount: cust.ordersCount,
      productId: selectedProduct.id,
      productTitle: selectedProduct.title,
      productUrl: selectedProduct.productUrl,
      message: buildDraftMessage(cust, selectedProduct),
      status: 'draft',
      updatedAt: nowIso,
    }));

    setReviewQueue((prev) => [...newDrafts, ...prev]);
    setDispatchNotice({
      ok: true,
      text: bn
        ? `${newDrafts.length}টি ড্রাফট রিভিউ কিউ-তে যোগ হয়েছে (পাঠানোর আগে অ্যাপ্রুভ করুন)।`
        : `Prepared ${newDrafts.length} draft(s) in Review Queue. Approve items before sending.`,
    });
  };

  const updateDraftRow = (id: string, patch: Partial<OutreachDraftRow>) => {
    setReviewQueue((prev) =>
      prev.map((row) =>
        row.id === id ? { ...row, ...patch, updatedAt: new Date().toISOString() } : row
      )
    );
  };

  const removeDraftRow = (id: string) => {
    setReviewQueue((prev) => prev.filter((row) => row.id !== id));
  };

  const handleCopyDraft = (row: OutreachDraftRow) => {
    navigator.clipboard.writeText(row.message).catch(() => {});
    setCopiedId(row.id);
    window.setTimeout(() => setCopiedId((cur) => (cur === row.id ? null : cur)), 1800);
  };

  const approvedRows = useMemo(
    () => reviewQueue.filter((r) => r.status === 'approved'),
    [reviewQueue]
  );

  // Send ONLY Approved Messages through Configured Webhook / Apps Script
  const handleDispatchApproved = async () => {
    setDispatchNotice(null);
    if (approvedRows.length === 0) {
      setDispatchNotice({
        ok: false,
        text: bn
          ? 'পাঠানোর জন্য কোনো Approved ড্রাফট নেই।'
          : 'No Approved drafts in queue. Approve reviewed messages first.',
      });
      return;
    }

    const cleanHook = webhookUrl.trim();
    if (!/^https:\/\/.+/i.test(cleanHook)) {
      setDispatchNotice({
        ok: false,
        text: bn
          ? 'বৈধ https:// Webhook বা Google Apps Script URL দিন।'
          : 'Enter a valid public https:// Webhook or Apps Script endpoint URL.',
      });
      return;
    }
    try {
      window.localStorage.setItem(POD_WEBHOOK_STORAGE_KEY, cleanHook);
    } catch {}

    setDispatchBusy(true);
    let hookHost = cleanHook;
    try {
      hookHost = new URL(cleanHook).hostname;
    } catch {}

    try {
      const res = await fetch('/api/outreach/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          webhookUrl: cleanHook,
          channel: 'pod_drop_outreach',
          confirmed: true,
          product: selectedProduct
            ? {
                id: selectedProduct.id,
                title: selectedProduct.title,
                category: selectedProduct.category,
                price: selectedProduct.price,
                productUrl: selectedProduct.productUrl,
              }
            : null,
          messages: approvedRows.map((r) => ({
            draftId: r.id,
            customerId: r.customerId,
            customerName: r.customerName,
            company: r.company || '',
            email: r.email || '',
            phone: r.phone || '',
            segment: r.segment,
            productId: r.productId,
            productTitle: r.productTitle,
            productUrl: r.productUrl,
            message: r.message,
          })),
        }),
      });
      const raw = await res.text();
      const parsed = parseJsonSafely<Record<string, unknown>>(raw);

      if (!res.ok || !parsed?.ok) {
        const errMsg = formatSafeError(
          parsed?.error ?? parsed?.message ?? raw,
          `Webhook returned HTTP ${res.status}`
        );
        const approvedSet = new Set(approvedRows.map((a) => a.id));
        setReviewQueue((prev) =>
          prev.map((row) =>
            approvedSet.has(row.id)
              ? { ...row, status: 'failed', statusNote: errMsg, updatedAt: new Date().toISOString() }
              : row
          )
        );
        setDispatchLogs((prev) => [
          {
            id: `log_${Date.now().toString(36)}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
            webhookHost: hookHost,
            productTitle: approvedRows[0]?.productTitle || 'POD Drop',
            count: approvedRows.length,
            ok: false,
            httpStatus: res.status,
            detail: errMsg,
          },
          ...prev.slice(0, 29),
        ]);
        setDispatchNotice({ ok: false, text: errMsg });
        return;
      }

      const httpCode = Number(parsed.httpStatus || 200);
      const approvedSet = new Set(approvedRows.map((a) => a.id));
      setReviewQueue((prev) =>
        prev.map((row) =>
          approvedSet.has(row.id)
            ? {
                ...row,
                status: 'sent',
                statusNote: `Sent HTTP ${httpCode}`,
                updatedAt: new Date().toISOString(),
              }
            : row
        )
      );
      const okMsg = `Dispatched ${approvedRows.length} approved message(s) to ${hookHost} (HTTP ${httpCode}).`;
      setDispatchLogs((prev) => [
        {
          id: `log_${Date.now().toString(36)}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          webhookHost: hookHost,
          productTitle: approvedRows[0]?.productTitle || 'POD Drop',
          count: approvedRows.length,
          ok: true,
          httpStatus: httpCode,
          detail: String(parsed.responsePreview || okMsg),
        },
        ...prev.slice(0, 29),
      ]);
      setDispatchNotice({ ok: true, text: okMsg });
    } catch (err: unknown) {
      const errMsg = formatSafeError(err, 'Outreach dispatch failed.');
      setDispatchNotice({ ok: false, text: errMsg });
    } finally {
      setDispatchBusy(false);
    }
  };

  return (
    <div className="space-y-5 text-zinc-100">
      {/* Header Bar */}
      <header className="border border-white/[0.1] bg-[#0B0B0F] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="text-[11px] font-mono text-rose-400">
            shop.handsandhead.com → admin.handsandhead.com
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
            {bn ? 'POD সেলস ও কাস্টমার আউটরিচ ওয়ার্কফ্লো' : 'POD Sales & Customer Outreach'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
          <span className="px-2.5 py-1.5 bg-[#111115] border border-white/[0.1] text-zinc-300">
            POD SKUs: <strong className="text-white">{podProducts.length}</strong>
          </span>
          <span className="px-2.5 py-1.5 bg-[#111115] border border-white/[0.1] text-zinc-300">
            Orders: <strong className="text-white">{combinedOrders.length}</strong>
          </span>
          <span className="px-2.5 py-1.5 bg-[#111115] border border-white/[0.1] text-zinc-300">
            Approved Queue: <strong className="text-emerald-400">{approvedRows.length}</strong>
          </span>
          <a
            href="https://shop.handsandhead.com"
            target="_blank"
            rel="noopener noreferrer"
            className="h-8 px-3 bg-[#111115] border border-white/[0.12] text-zinc-200 hover:text-white inline-flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5 text-rose-400" />
            <span>shop.handsandhead.com</span>
          </a>
        </div>
      </header>

      {/* ── SECTION 1: PRODUCT & ORDER SYNC (shop.handsandhead.com -> admin) ── */}
      <section className="border border-white/[0.1] bg-[#0D0D12] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-rose-500" />
            <h2 className="text-sm font-bold text-white">
              {bn ? '১. প্রোডাক্ট ও অর্ডার সিঙ্ক (shop.handsandhead.com)' : '1. Storefront Product & Order Sync'}
            </h2>
            {lastSyncedAt && (
              <span className="text-[11px] font-mono text-zinc-500">
                {new Date(lastSyncedAt).toLocaleTimeString()}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCatalogView('products')}
              className={`h-8 px-3 border text-xs font-mono cursor-pointer ${
                catalogView === 'products'
                  ? 'bg-zinc-100 border-zinc-100 text-zinc-950 font-semibold'
                  : 'bg-[#111115] border-white/[0.1] text-zinc-300 hover:text-white'
              }`}
            >
              POD Products ({filteredProducts.length})
            </button>
            <button
              type="button"
              onClick={() => setCatalogView('orders')}
              className={`h-8 px-3 border text-xs font-mono cursor-pointer ${
                catalogView === 'orders'
                  ? 'bg-zinc-100 border-zinc-100 text-zinc-950 font-semibold'
                  : 'bg-[#111115] border-white/[0.1] text-zinc-300 hover:text-white'
              }`}
            >
              Recent Orders ({filteredOrders.length})
            </button>
          </div>
        </div>

        {/* Sync Controls Row */}
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="url"
            value={customFeedUrl}
            onChange={(e) => setCustomFeedUrl(e.target.value)}
            placeholder="Optional custom JSON / Apps Script feed URL (defaults to https://shop.handsandhead.com/products.json)"
            className="flex-1 min-w-[260px] h-9 px-3 bg-[#09090B] border border-white/[0.12] text-xs font-mono text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500"
          />
          <button
            type="button"
            disabled={syncBusy}
            onClick={handleSyncShopCatalog}
            className="h-9 px-4 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {syncBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            <span>{syncBusy ? 'Syncing…' : 'Sync shop.handsandhead.com'}</span>
          </button>
          <button
            type="button"
            disabled={syncBusy}
            onClick={handleSyncBackendCatalog}
            className="h-9 px-3 bg-[#111115] border border-white/[0.14] hover:border-white/30 disabled:opacity-50 text-zinc-200 hover:text-white text-xs font-mono inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <span>Sync Admin DB</span>
          </button>
          {podProducts.length > 0 && (
            <button
              type="button"
              onClick={handleClearSyncedProducts}
              title="Clear synced cache"
              className="h-9 px-3 bg-[#111115] border border-white/[0.12] text-xs font-mono text-zinc-400 hover:text-white cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        {syncStatus && (
          <div
            className={`px-3 py-2 border text-xs font-mono flex items-center gap-2 ${
              syncStatus.ok
                ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
                : 'bg-rose-950/30 border-rose-500/40 text-rose-200'
            }`}
          >
            {syncStatus.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
            )}
            <span>{syncStatus.text}</span>
          </div>
        )}

        {catalogView === 'products' ? (
          <>
            {/* Search + Category + Stock Filters */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Search T-shirt, Hoodie, Trouser, Sweatshirt, sizes..."
                  className="w-full h-8 pl-8 pr-2.5 bg-[#09090B] border border-white/[0.1] text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500"
                />
              </div>
              {(['All', 'T-Shirt', 'Hoodie', 'Trouser', 'Sweatshirt', 'Other'] as PodCategory[]).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`h-8 px-2.5 border text-[11px] font-mono cursor-pointer ${
                      categoryFilter === cat
                        ? 'bg-rose-600 border-rose-600 text-white font-semibold'
                        : 'bg-[#111115] border-white/[0.1] text-zinc-300 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                )
              )}
              <select
                value={stockFilter}
                onChange={(e) => setStockFilter(e.target.value as 'all' | 'in_stock' | 'out_of_stock')}
                className="h-8 px-2.5 bg-[#111115] border border-white/[0.1] text-xs font-mono text-zinc-200 focus:outline-none"
              >
                <option value="all">All Stock</option>
                <option value="in_stock">In Stock Only</option>
                <option value="out_of_stock">Out of Stock</option>
              </select>
            </div>

            {/* Product Grid (ZERO fake fallback when empty) */}
            {filteredProducts.length === 0 ? (
              <div className="border border-dashed border-white/[0.12] bg-[#09090B] p-8 text-center space-y-2">
                <ShoppingBag className="w-7 h-7 text-zinc-600 mx-auto" />
                <div className="text-sm font-semibold text-zinc-300">
                  {podProducts.length === 0
                    ? bn
                      ? 'shop.handsandhead.com থেকে এখনো কোনো পণ্য সিঙ্ক হয়নি।'
                      : 'No POD products synced from shop.handsandhead.com yet.'
                    : 'No products match current search or category filters.'}
                </div>
                <p className="text-xs text-zinc-500 max-w-lg mx-auto">
                  {bn
                    ? 'ভুয়া/ডামি ডেটা ব্যবহার করা হয় না। লাইভ স্টোরফ্রন্ট ক্যাটালগ লোড করতে "Sync shop.handsandhead.com" চাপুন।'
                    : 'Zero fake/mock catalog items are injected. Click "Sync shop.handsandhead.com" or provide a live JSON endpoint URL above.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 max-h-[420px] overflow-y-auto pr-1">
                {filteredProducts.map((p) => {
                  const isSelected = selectedProductId === p.id;
                  return (
                    <div
                      key={p.id}
                      onClick={() => setSelectedProductId(p.id)}
                      className={`border bg-[#09090B] flex flex-col cursor-pointer transition-colors ${
                        isSelected
                          ? 'border-rose-500 bg-[#130d12]'
                          : 'border-white/[0.1] hover:border-white/[0.24]'
                      }`}
                    >
                      <div className="aspect-[16/10] bg-[#07070b] border-b border-white/[0.08] flex items-center justify-center overflow-hidden p-2 relative">
                        {p.imageUrl ? (
                          <img
                            src={p.imageUrl}
                            alt={p.title}
                            loading="lazy"
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <Package className="w-8 h-8 text-zinc-700" />
                        )}
                        <span
                          className={`absolute top-2 left-2 px-1.5 py-0.5 text-[10px] font-mono border ${
                            p.available
                              ? 'bg-emerald-950/80 border-emerald-500/40 text-emerald-300'
                              : 'bg-zinc-900/90 border-white/15 text-zinc-400'
                          }`}
                        >
                          {p.stockLabel}
                        </span>
                        <span className="absolute top-2 right-2 px-1.5 py-0.5 text-[10px] font-mono bg-black/80 border border-white/15 text-zinc-200">
                          {p.category}
                        </span>
                      </div>

                      <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                        <div className="space-y-1">
                          <div className="text-xs font-semibold text-white line-clamp-2">{p.title}</div>
                          <div className="flex items-center justify-between text-xs font-mono">
                            <span className="text-amber-300 font-bold">
                              {p.price ? `${p.currency} ${p.price}` : '—'}
                            </span>
                            <span className="text-zinc-500 truncate max-w-[140px]">
                              {p.sizes.length > 0 ? p.sizes.join(' · ') : `${p.variants.length} var`}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/[0.06]">
                          <a
                            href={p.productUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="text-[11px] font-mono text-zinc-400 hover:text-white inline-flex items-center gap-1 truncate"
                          >
                            <ExternalLink className="w-3 h-3 shrink-0" />
                            <span>Store Link</span>
                          </a>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedProductId(p.id);
                            }}
                            className={`h-6 px-2 text-[11px] font-mono cursor-pointer ${
                              isSelected
                                ? 'bg-rose-600 text-white font-semibold'
                                : 'bg-[#14141b] text-zinc-200 hover:text-white border border-white/[0.12]'
                            }`}
                          >
                            {isSelected ? 'Selected' : 'Select Drop'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          /* Recent Orders View (Zero mock items when empty) */
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search order #, buyer, SKU, city..."
                  className="w-full h-8 pl-8 pr-2.5 bg-[#09090B] border border-white/[0.1] text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500"
                />
              </div>
              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
                className="h-8 px-2.5 bg-[#111115] border border-white/[0.1] text-xs font-mono text-zinc-200 focus:outline-none"
              >
                {orderStatusOptions.map((st) => (
                  <option key={st} value={st}>
                    Status: {st}
                  </option>
                ))}
              </select>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="border border-dashed border-white/[0.12] bg-[#09090B] p-6 text-center text-xs text-zinc-500">
                No orders found matching active filters.
              </div>
            ) : (
              <div className="border border-white/[0.08] bg-[#09090B] max-h-72 overflow-y-auto overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-[#111115] border-b border-white/[0.1] font-mono text-[11px] text-zinc-400">
                    <tr>
                      <th className="py-2 px-3">Order</th>
                      <th className="py-2 px-3">Customer</th>
                      <th className="py-2 px-3">Items / SKU</th>
                      <th className="py-2 px-3">Channel</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {filteredOrders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-white/[0.03]">
                        <td className="py-2 px-3 font-mono text-white">{ord.orderNumber}</td>
                        <td className="py-2 px-3 text-zinc-200">
                          <div>{ord.company || ord.customerName}</div>
                          <div className="text-[10px] font-mono text-zinc-500">{ord.destination}</div>
                        </td>
                        <td className="py-2 px-3 text-zinc-400 max-w-[260px] truncate">{ord.skuSummary}</td>
                        <td className="py-2 px-3 font-mono text-zinc-400">{ord.channel}</td>
                        <td className="py-2 px-3 font-mono text-amber-300">{ord.status}</td>
                        <td className="py-2 px-3 font-mono text-right text-zinc-100 tabular-nums">
                          {ord.totalDisplay}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

      {/* ── SECTION 2: CUSTOMER SEGMENT + MESSAGE DRAFT GENERATOR ── */}
      <section className="border border-white/[0.1] bg-[#0D0D12] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-white">
              {bn ? '২. কাস্টমার সেগমেন্ট ও মেসেজ ড্রাফট জেনারেটর' : '2. Customer Segment & Draft Generator'}
            </h2>
          </div>

          {selectedProduct ? (
            <div className="text-xs font-mono text-zinc-300 flex items-center gap-2">
              <span className="text-zinc-500">Drop Target:</span>
              <span className="text-white font-semibold truncate max-w-[260px]">
                {selectedProduct.title}
              </span>
              <span className="text-amber-300">
                {selectedProduct.price ? `${selectedProduct.currency} ${selectedProduct.price}` : ''}
              </span>
            </div>
          ) : (
            <span className="text-xs font-mono text-amber-400">
              Select a synced product in Section 1 first
            </span>
          )}
        </div>

        {/* Segment, Category Interest, Past Orders Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={customerSearch}
              onChange={(e) => setCustomerSearch(e.target.value)}
              placeholder="Filter buyers by name, email, city, tag..."
              className="w-full h-8 pl-8 pr-2.5 bg-[#09090B] border border-white/[0.1] text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <select
            value={segmentFilter}
            onChange={(e) => setSegmentFilter(e.target.value)}
            className="h-8 px-2.5 bg-[#111115] border border-white/[0.1] text-xs font-mono text-zinc-200 focus:outline-none"
          >
            <option value="All">All Segments</option>
            <option value="VIP D2C">VIP D2C</option>
            <option value="B2B Key Account">B2B Key Account</option>
            <option value="EU Distributor">EU Distributor</option>
            <option value="JP Concept Store">JP Concept Store</option>
          </select>

          <select
            value={interestFilter}
            onChange={(e) => setInterestFilter(e.target.value as PodCategory)}
            className="h-8 px-2.5 bg-[#111115] border border-white/[0.1] text-xs font-mono text-zinc-200 focus:outline-none"
          >
            <option value="All">All Category Interests</option>
            <option value="T-Shirt">Interest: T-Shirt</option>
            <option value="Hoodie">Interest: Hoodie</option>
            <option value="Trouser">Interest: Trouser</option>
            <option value="Sweatshirt">Interest: Sweatshirt</option>
          </select>

          <select
            value={orderTierFilter}
            onChange={(e) => setOrderTierFilter(e.target.value as 'all' | 'repeat' | 'ordered' | 'leads')}
            className="h-8 px-2.5 bg-[#111115] border border-white/[0.1] text-xs font-mono text-zinc-200 focus:outline-none"
          >
            <option value="all">All Order History</option>
            <option value="repeat">Repeat Buyers (2+ Orders)</option>
            <option value="ordered">Past Buyers (1+ Orders)</option>
            <option value="leads">Zero Orders / Leads</option>
          </select>

          <button
            type="button"
            onClick={handleSelectAllFilteredCustomers}
            className="h-8 px-2.5 bg-[#111115] border border-white/[0.12] text-xs font-mono text-zinc-200 hover:text-white cursor-pointer"
          >
            Toggle All ({filteredCustomers.length})
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Customer Picker Table */}
          <div className="lg:col-span-7 border border-white/[0.08] bg-[#09090B] max-h-60 overflow-y-auto divide-y divide-white/[0.06]">
            {filteredCustomers.length === 0 ? (
              <div className="p-6 text-center text-xs text-zinc-500">
                No customers match the selected segment / interest / order filters.
              </div>
            ) : (
              filteredCustomers.map((c) => {
                const checked = selectedCustomerIds.includes(c.id);
                return (
                  <label
                    key={c.id}
                    className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-white/[0.03] cursor-pointer text-xs"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSelectCustomer(c.id)}
                        className="accent-emerald-500"
                      />
                      <span className="min-w-0">
                        <span className="font-medium text-white block truncate">
                          {c.company ? `${c.company} (${c.name})` : c.name}
                        </span>
                        <span className="text-[11px] font-mono text-zinc-500 block truncate">
                          {[c.email, c.phone, c.city].filter(Boolean).join(' · ') || '—'}
                        </span>
                      </span>
                    </span>
                    <span className="text-right font-mono shrink-0 text-[11px] tabular-nums">
                      <span className="text-zinc-300 block">{c.segment}</span>
                      <span className="text-zinc-500 block">
                        {c.ordersCount} ord · ৳{c.lifetimeSpendBdt.toLocaleString()}
                      </span>
                    </span>
                  </label>
                );
              })
            )}
          </div>

          {/* Draft Generator Controls */}
          <div className="lg:col-span-5 border border-white/[0.08] bg-[#09090B] p-3.5 flex flex-col justify-between gap-3">
            <div className="space-y-3">
              <div className="text-xs font-mono text-zinc-400">Draft Template Style</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'drop', label: 'New Drop' },
                    { id: 'restock', label: 'Restock' },
                    { id: 'vip', label: 'VIP Priority' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setMessageTone(mode.id)}
                    className={`h-8 border text-xs font-mono cursor-pointer ${
                      messageTone === mode.id
                        ? 'bg-emerald-600 border-emerald-600 text-white font-semibold'
                        : 'bg-[#111115] border-white/[0.1] text-zinc-300 hover:text-white'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-mono text-zinc-400 block">
                  Custom Offer / Restock Note
                </label>
                <input
                  type="text"
                  value={dropContextNote}
                  onChange={(e) => setDropContextNote(e.target.value)}
                  placeholder="e.g. Limited batch — 48h priority dispatch"
                  className="w-full h-9 px-2.5 bg-[#111115] border border-white/[0.12] text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-emerald-500"
                />
              </div>

              {selectedProduct && (
                <div className="p-2.5 bg-[#111115] border border-white/[0.08] text-[11px] font-mono space-y-1">
                  <div className="text-white font-semibold truncate">{selectedProduct.title}</div>
                  <div className="text-zinc-400">
                    {selectedProduct.category} · {selectedProduct.price ? `${selectedProduct.currency} ${selectedProduct.price}` : '—'} ·{' '}
                    {selectedProduct.sizes.length > 0 ? selectedProduct.sizes.join(', ') : selectedProduct.stockLabel}
                  </div>
                  <div className="text-rose-400 truncate">{selectedProduct.productUrl}</div>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={!selectedProduct || selectedCustomerIds.length === 0}
              onClick={handleGenerateDrafts}
              className="w-full h-10 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                Generate Personalized Drafts ({selectedCustomerIds.length})
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* ── SECTION 3: SAFE REVIEW & DISPATCH QUEUE (NEVER AUTO-SENDS) ── */}
      <section className="border border-white/[0.1] bg-[#0D0D12] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-bold text-white">
              {bn
                ? '৩. সেফ রিভিউ ও ডিসপ্যাচ কিউ (অনুমোদন ছাড়া কোনো মেসেজ পাঠানো হয় না)'
                : '3. Safe Review & Dispatch Queue (Never Auto-Sends Unreviewed Drafts)'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {reviewQueue.some((r) => r.status === 'draft') && (
              <button
                type="button"
                onClick={() =>
                  setReviewQueue((prev) =>
                    prev.map((r) => (r.status === 'draft' ? { ...r, status: 'approved' } : r))
                  )
                }
                className="h-8 px-2.5 bg-[#111115] border border-emerald-500/40 text-xs font-mono text-emerald-300 hover:bg-emerald-950/40 cursor-pointer"
              >
                Approve Reviewed Drafts
              </button>
            )}
            {reviewQueue.length > 0 && (
              <button
                type="button"
                onClick={() => setReviewQueue([])}
                className="h-8 px-2.5 bg-[#111115] border border-white/[0.12] text-xs font-mono text-zinc-400 hover:text-white cursor-pointer"
              >
                Clear Queue ({reviewQueue.length})
              </button>
            )}
          </div>
        </div>

        {/* Webhook Configuration & Approved Send Trigger */}
        <div className="flex flex-wrap items-center gap-2 p-3 bg-[#09090B] border border-white/[0.08]">
          <Webhook className="w-4 h-4 text-zinc-400 shrink-0" />
          <input
            type="url"
            value={webhookUrl}
            onChange={(e) => {
              setWebhookUrl(e.target.value);
              try {
                window.localStorage.setItem(POD_WEBHOOK_STORAGE_KEY, e.target.value);
              } catch {}
            }}
            placeholder="https://script.google.com/macros/s/.../exec (POD Outreach Dispatch Webhook)"
            className="flex-1 min-w-[260px] h-9 px-3 bg-[#111115] border border-white/[0.12] text-xs font-mono text-white placeholder:text-zinc-600 focus:outline-none focus:border-amber-400"
          />
          <button
            type="button"
            disabled={dispatchBusy || approvedRows.length === 0}
            onClick={handleDispatchApproved}
            className="h-9 px-4 bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-zinc-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {dispatchBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>
              {dispatchBusy ? 'Sending Approved…' : `Send Approved Only (${approvedRows.length})`}
            </span>
          </button>
        </div>

        {dispatchNotice && (
          <div
            className={`px-3 py-2 border text-xs font-mono flex items-center gap-2 ${
              dispatchNotice.ok
                ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
                : 'bg-rose-950/30 border-rose-500/40 text-rose-200'
            }`}
          >
            {dispatchNotice.ok ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{dispatchNotice.text}</span>
          </div>
        )}

        {/* Review Queue List */}
        {reviewQueue.length === 0 ? (
          <div className="border border-dashed border-white/[0.12] bg-[#09090B] p-6 text-center text-xs text-zinc-500">
            Review queue is empty. Select a synced POD product + customer(s) in Section 2 to generate editable message drafts.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.08] border border-white/[0.1] bg-[#09090B] max-h-[460px] overflow-y-auto">
            {reviewQueue.map((row) => {
              const statusColor =
                row.status === 'approved'
                  ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
                  : row.status === 'sent'
                    ? 'border-sky-500/40 bg-sky-950/30 text-sky-300'
                    : row.status === 'failed'
                      ? 'border-rose-500/40 bg-rose-950/30 text-rose-300'
                      : row.status === 'skipped'
                        ? 'border-white/10 bg-zinc-900 text-zinc-500'
                        : 'border-amber-500/40 bg-amber-950/20 text-amber-300';

              return (
                <div key={row.id} className="p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className={`px-2 py-0.5 text-[10px] font-mono uppercase border ${statusColor}`}>
                        {row.status}
                      </span>
                      <span className="font-semibold text-white">
                        {row.company ? `${row.company} (${row.customerName})` : row.customerName}
                      </span>
                      <span className="text-[11px] font-mono text-zinc-400">
                        {row.email || row.phone || row.segment}
                      </span>
                      <span className="text-[11px] font-mono text-zinc-500">
                        · {row.productTitle}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopyDraft(row)}
                        className="h-7 px-2 bg-[#111115] border border-white/[0.12] text-[11px] font-mono text-zinc-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{copiedId === row.id ? 'Copied' : 'Copy'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={row.status === 'sent'}
                        onClick={() =>
                          updateDraftRow(row.id, {
                            status: row.status === 'approved' ? 'draft' : 'approved',
                          })
                        }
                        className={`h-7 px-2.5 border text-[11px] font-mono inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 ${
                          row.status === 'approved'
                            ? 'bg-emerald-600 border-emerald-600 text-white font-semibold'
                            : 'bg-[#111115] border-emerald-500/40 text-emerald-300 hover:bg-emerald-950/40'
                        }`}
                      >
                        <Check className="w-3 h-3" />
                        <span>{row.status === 'approved' ? 'Approved' : 'Approve'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={row.status === 'sent'}
                        onClick={() => updateDraftRow(row.id, { status: 'skipped' })}
                        className="h-7 px-2 bg-[#111115] border border-white/[0.1] text-[11px] font-mono text-zinc-400 hover:text-white inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                      >
                        <SkipForward className="w-3 h-3" />
                        <span>Skip</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeDraftRow(row.id)}
                        aria-label="Remove draft"
                        className="h-7 w-7 bg-[#111115] border border-white/[0.1] text-zinc-500 hover:text-rose-400 inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    value={row.message}
                    disabled={row.status === 'sent'}
                    onChange={(e) => updateDraftRow(row.id, { message: e.target.value })}
                    className="w-full p-2.5 bg-[#111115] border border-white/[0.12] text-xs text-zinc-100 focus:outline-none focus:border-amber-400 disabled:opacity-60"
                  />

                  {row.statusNote && (
                    <div className="text-[11px] font-mono text-zinc-400">{row.statusNote}</div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Dispatch Status Logs */}
        {dispatchLogs.length > 0 && (
          <div className="space-y-1.5 pt-2">
            <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
              <span>OUTREACH DISPATCH STATUS LOGS</span>
              <button
                type="button"
                onClick={() => setDispatchLogs([])}
                className="text-zinc-500 hover:text-white cursor-pointer"
              >
                Clear Logs
              </button>
            </div>
            <div className="border border-white/[0.08] bg-[#09090B] divide-y divide-white/[0.06] max-h-40 overflow-y-auto text-[11px] font-mono">
              {dispatchLogs.map((log) => (
                <div key={log.id} className="px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={log.ok ? 'text-emerald-400' : 'text-rose-400'}>
                      {log.ok ? `[OK ${log.httpStatus || 200}]` : `[ERR ${log.httpStatus || 'NET'}]`}
                    </span>
                    <span className="text-zinc-500">{log.timestamp}</span>
                    <span className="text-zinc-200 truncate">
                      {log.count} msg(s) · {log.productTitle} → {log.webhookHost}
                    </span>
                  </div>
                  <span className="text-zinc-400 truncate max-w-[340px]">{log.detail}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
