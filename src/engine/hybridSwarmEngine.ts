import { z } from 'zod';
import { SECTIONS_CATALOG, createSectionInstance } from '../data/sectionsCatalog';
import {
  addVaultProduct,
  archiveVaultOrder,
  archiveVaultProduct,
  adjustVaultProductBranchStock,
  createSupplierRfq,
  createVaultOrder,
  getVaultSnapshot,
  queryVaultCustomers,
  queryVaultSuppliers,
  removeVaultRfq,
  restoreVaultRecordFromSnapshot,
  updateVaultOrder,
  updateVaultProduct,
} from './realDataVault';
import { saveCmsRecord } from './cmsSyncGateway';
import { emitRawxActivity } from './rawxActivityBus';
import { auditTemplateQa } from './swarmEngine';
import type { AdminProduct, DiscountRule, OrderFulfillmentStatus } from '../types/admin';
import type { BranchId, MediaAssetItem, SectionInstance, TemplatePageKey } from '../types/builder';
import type { CmsMetaobjectRecord, VisualMemoryRecord } from '../types/platform';
import type { ScaleOrder, ScaleProduct } from '../types/scaleEnterprise';
import type {
  SwarmAgentId,
  SwarmDiffEntry,
  SwarmPromptLanguage,
  SwarmRollbackSnapshot,
  SwarmToolCallTrace,
} from '../types/swarm';

export interface CompactVaultContext {
  localLatencyMs: number;
  detectedLang: SwarmPromptLanguage;
  stats: {
    customersCount: number;
    suppliersCount: number;
    ordersCount: number;
    productsCount: number;
    rfqsCount: number;
    totalGmvBdt: number;
  };
  matchingProducts: {
    id: string;
    sku: string;
    title: string;
    priceBdt: number;
    fobUsd: number | null;
    stock: number;
    branchId: string;
  }[];
  matchingOrders: {
    id: string;
    orderNumber: string;
    customerName: string;
    status: string;
    fulfillmentStatus?: string | null;
    totalBdt: number;
    destination: string;
    skuSummary: string;
  }[];
  matchingSuppliers: {
    id: string;
    name: string;
    district: string;
    division: string;
    moq: number | null;
    sample72h: boolean;
  }[];
  matchingCustomers: {
    id: string;
    name: string;
    city: string | null;
    segment: string;
    lifetimeSpendBdt: number;
  }[];
  trainedVisualMemories: {
    id: string;
    title: string;
    suggestedSku: string;
    materialSpec: string;
    gsmOrMm: string;
  }[];
  activeSectionsSummary: {
    id: string;
    type: string;
    name: string;
    heading: string;
  }[];
}

export function detectPromptLanguage(prompt: string): SwarmPromptLanguage {
  const clean = prompt.trim();
  if (!clean) return 'en';
  const hasBanglaScript = /[\u0980-\u09FF]/.test(clean);
  const hasLatin = /[a-zA-Z]/.test(clean);
  if (hasBanglaScript && hasLatin) return 'mixed';
  if (hasBanglaScript) return 'bn';
  if (/\b(bangla|bengali|dhaka|eid|boishakh|taka|koro|dao|dekhao|banaw)\b/i.test(clean)) {
    return 'mixed';
  }
  return 'en';
}

export function isSingleIntentFastLookup(prompt: string, hasVisionAttachment: boolean): boolean {
  if (hasVisionAttachment) return false;
  const q = prompt.trim().toLowerCase();
  if (!q) return false;

  const isMutatingOrCreative =
    /\b(create|add|spawn|build|generate|make|launch|update|edit|patch|adjust|restock|dispatch|book|quote|rfq|discount|promo|campaign|eid|boishakh|section|hero|banner|copy|translate|bangla|write|draft)\b|তৈরি|যোগ|অর্ডার তৈরি|কুরিয়ার|বুক|ডিসকাউন্ট|সেকশন|ব্যানার|আপডেট|স্টক/.test(
      q
    );
  if (isMutatingOrCreative) return false;

  // Multi-clause / multi-domain queries should go to Gemini for synthesis
  const clauses = q.split(/\b(?:and|then|plus|also|with|এবং|তারপর|ও)\b/).length;
  if (clauses > 2) return false;

  return /\b(find|search|show|list|filter|check|pulse|moq|vip|top|count|who|where|status)\b|দেখাও|খুঁজ|সাপ্লায়ার|কাস্টমার|অর্ডার|স্টক/.test(
    q
  );
}

export function buildCompactVaultContext(params: {
  prompt: string;
  activeTemplateKey: TemplatePageKey;
  templates: Record<TemplatePageKey, SectionInstance[]>;
  visualMemories: VisualMemoryRecord[];
}): CompactVaultContext {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const snap = getVaultSnapshot();
  const q = params.prompt.trim().toLowerCase();
  const tokens = q.split(/[\s,.;:!?/]+/).filter((w) => w.length >= 2);

  const scoreText = (haystack: string): number => {
    const low = haystack.toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (low.includes(tok)) score += 1;
    }
    return score;
  };

  const matchingProducts = [...snap.products]
    .filter((p) => !p.archived)
    .sort((a, b) => scoreText(`${b.sku} ${b.title} ${b.category} ${b.gsmOrMm || ''}`) - scoreText(`${a.sku} ${a.title} ${a.category} ${a.gsmOrMm || ''}`))
    .slice(0, 10)
    .map((p) => ({
      id: p.id,
      sku: p.sku,
      title: p.title,
      priceBdt: p.priceBdt,
      fobUsd: p.fobUsd,
      stock: p.stock,
      branchId: p.branchId,
    }));

  const matchingOrders = [...snap.orders]
    .filter((o) => !o.archived)
    .sort((a, b) => scoreText(`${b.orderNumber} ${b.customerName} ${b.destination} ${b.status}`) - scoreText(`${a.orderNumber} ${a.customerName} ${a.destination} ${a.status}`))
    .slice(0, 8)
    .map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      customerName: o.customerName,
      status: o.status,
      fulfillmentStatus: o.fulfillmentStatus,
      totalBdt: o.totalBdt,
      destination: o.destination,
      skuSummary: o.skuSummary,
    }));

  const supQuery = queryVaultSuppliers({
    query: tokens.find((t) => !['supplier', 'suppliers', 'factory', 'moq'].includes(t)) || '',
    division: 'All',
    district: 'All',
    compliance: 'All',
    maxMoq: null,
    only72hSample: false,
    page: 1,
    pageSize: 8,
  });

  const custQuery = queryVaultCustomers({
    query: tokens.find((t) => !['customer', 'customers', 'buyer', 'buyers', 'vip'].includes(t)) || '',
    segment: 'All',
    branch: 'ALL',
    sortBy: 'ltv_desc',
    page: 1,
    pageSize: 6,
  });

  const trainedVisualMemories = params.visualMemories
    .filter((m) => m.trainedInLocalBrain)
    .slice(0, 6)
    .map((m) => ({
      id: m.id,
      title: m.title,
      suggestedSku: m.suggestedSku,
      materialSpec: m.materialSpec,
      gsmOrMm: m.gsmOrMm,
    }));

  const activeSectionsSummary = (params.templates[params.activeTemplateKey] || [])
    .slice(0, 10)
    .map((s) => ({
      id: s.id,
      type: s.type,
      name: s.name,
      heading: s.props.heading,
    }));

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    localLatencyMs: Math.max(1, Math.round(t1 - t0)),
    detectedLang: detectPromptLanguage(params.prompt),
    stats: {
      customersCount: snap.stats.customersCount,
      suppliersCount: snap.stats.suppliersCount,
      ordersCount: snap.stats.ordersCount,
      productsCount: snap.stats.productsCount,
      rfqsCount: snap.stats.rfqsCount,
      totalGmvBdt: snap.stats.totalGmvBdt,
    },
    matchingProducts,
    matchingOrders,
    matchingSuppliers: supQuery.pageItems.map((s) => ({
      id: s.id,
      name: s.name,
      district: s.district,
      division: s.division,
      moq: s.moq,
      sample72h: s.sample72h,
    })),
    matchingCustomers: custQuery.pageItems.map((c) => ({
      id: c.id,
      name: c.company || c.name,
      city: c.city,
      segment: c.segment,
      lifetimeSpendBdt: c.lifetimeSpendBdt,
    })),
    trainedVisualMemories,
    activeSectionsSummary,
  };
}

export function createPreRunSnapshot(params: {
  runId: string;
  labelEn: string;
  labelBn: string;
  templates: Record<TemplatePageKey, SectionInstance[]>;
  metaobjects: CmsMetaobjectRecord[];
  discounts: DiscountRule[];
  builderProducts: AdminProduct[];
}): SwarmRollbackSnapshot {
  return {
    runId: params.runId,
    capturedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    labelEn: params.labelEn,
    labelBn: params.labelBn,
    reverted: false,
    templates: JSON.parse(JSON.stringify(params.templates)) as Record<TemplatePageKey, SectionInstance[]>,
    metaobjects: JSON.parse(JSON.stringify(params.metaobjects)),
    discounts: JSON.parse(JSON.stringify(params.discounts)),
    builderProducts: JSON.parse(JSON.stringify(params.builderProducts)),
    createdVaultProductIds: [],
    updatedVaultProducts: {},
    createdVaultOrderIds: [],
    updatedVaultOrders: {},
    createdRfqIds: [],
  };
}

const createOrUpdateProductSchema = z.object({
  sku: z.string().min(2).max(120),
  title: z.string().min(2).max(280),
  titleBn: z.string().max(280).optional(),
  category: z.string().max(160).optional(),
  brandMark: z.string().max(120).optional(),
  branchId: z.enum(['BD_D2C', 'EU_WHOLESALE', 'JP_EXPORT']).optional(),
  specLabel: z.string().max(200).optional(),
  gsmOrMm: z.string().max(80).optional(),
  hardwareGrade: z.string().max(120).optional(),
  moq: z.number().int().min(1).max(100000).optional(),
  priceBdt: z.number().min(0),
  fobUsd: z.number().min(0).optional(),
  stock: z.number().int().min(0).optional(),
});

const adjustStockSchema = z.object({
  skuOrId: z.string().min(1).max(120),
  branchId: z.enum(['BD_D2C', 'EU_WHOLESALE', 'JP_EXPORT']).default('BD_D2C'),
  delta: z.number().int().min(-10000).max(10000),
  reason: z.string().max(200).optional(),
});

const createDraftOrderSchema = z.object({
  customerName: z.string().min(1).max(200),
  customerPhone: z.string().max(60).optional(),
  sku: z.string().min(1).max(120),
  productTitle: z.string().max(240).optional(),
  qty: z.number().int().min(1).max(10000),
  unitPriceBdt: z.number().min(0).optional(),
  branchId: z.enum(['BD_D2C', 'EU_WHOLESALE', 'JP_EXPORT']).optional(),
  destination: z.string().max(240).optional(),
  paymentMethod: z.string().max(100).optional(),
  status: z.string().max(64).optional(),
});

export interface WorkspaceToolExecutionResult {
  toolResponse: Record<string, unknown>;
  traceUpdate: Partial<SwarmToolCallTrace>;
  diffs: SwarmDiffEntry[];
  templatePatch?: {
    templateKey: TemplatePageKey;
    nextSections: SectionInstance[];
    selectedSectionId?: string;
  };
  newMetaobject?: CmsMetaobjectRecord;
  newDiscount?: DiscountRule;
  newBuilderProduct?: AdminProduct;
  orderStatusPatch?: { id: string; status: OrderFulfillmentStatus };
}

function sanitizeNoItalics(text: string): string {
  return String(text || '').replace(/\b(italic|oblique)\b/gi, 'Clean').trim();
}

export function executeWorkspaceToolCall(params: {
  toolId: string;
  name: string;
  args: Record<string, unknown>;
  snapshot: SwarmRollbackSnapshot;
  activeTemplateKey: TemplatePageKey;
  activeBranch: BranchId;
  templates: Record<TemplatePageKey, SectionInstance[]>;
  mediaPool: MediaAssetItem[];
  shuffleIteration: number;
}): WorkspaceToolExecutionResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const { name, args, snapshot } = params;
  const snap = getVaultSnapshot();
  const diffs: SwarmDiffEntry[] = [];

  if (name === 'search_vault_catalog') {
    const q = String(args['query'] || '').toLowerCase();
    const branchFilter = String(args['branchId'] || 'ALL');
    const lowStockOnly = Boolean(args['lowStockOnly']);
    const matched = snap.products.filter((p) => {
      if (p.archived) return false;
      if (branchFilter !== 'ALL' && p.branchId !== branchFilter) return false;
      if (lowStockOnly && p.stock > 20) return false;
      if (!q) return true;
      return (
        p.sku.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.gsmOrMm || '').toLowerCase().includes(q)
      );
    });
    const elapsed = Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0));
    return {
      toolResponse: {
        ok: true,
        totalMatched: matched.length,
        items: matched.slice(0, 12).map((p) => ({
          id: p.id,
          sku: p.sku,
          title: p.title,
          priceBdt: p.priceBdt,
          fobUsd: p.fobUsd,
          stock: p.stock,
          branchId: p.branchId,
        })),
      },
      traceUpdate: {
        status: 'Applied',
        affectedCount: matched.length,
        durationMs: elapsed,
        resultSummaryEn: `Found ${matched.length} SKUs in Vault`,
        resultSummaryBn: `ভল্টে ${matched.length}টি SKU পাওয়া গেছে`,
      },
      diffs,
    };
  }

  if (name === 'create_or_update_product') {
    const parsed = createOrUpdateProductSchema.safeParse({
      ...args,
      moq: args['moq'] !== undefined ? Number(args['moq']) : undefined,
      priceBdt: Number(args['priceBdt'] ?? 2850),
      fobUsd: args['fobUsd'] !== undefined ? Number(args['fobUsd']) : undefined,
      stock: args['stock'] !== undefined ? Number(args['stock']) : undefined,
    });
    if (!parsed.success) {
      return {
        toolResponse: { ok: false, error: 'Invalid product arguments' },
        traceUpdate: {
          status: 'Error',
          resultSummaryEn: 'Invalid product payload',
          resultSummaryBn: 'পণ্য ইনপুট বৈধ নয়',
        },
        diffs,
      };
    }

    const d = parsed.data;
    const existing = snap.products.find((p) => p.sku.toLowerCase() === d.sku.trim().toLowerCase());
    const branchId: Exclude<BranchId, 'ALL'> =
      d.branchId || (params.activeBranch === 'ALL' ? 'BD_D2C' : params.activeBranch);

    if (existing) {
      if (!snapshot.updatedVaultProducts[existing.id]) {
        snapshot.updatedVaultProducts[existing.id] = JSON.parse(JSON.stringify(existing)) as Record<string, unknown>;
      }
      const nextStock = d.stock !== undefined ? d.stock : existing.stock;
      const updated = updateVaultProduct(existing.id, {
        title: d.title,
        priceBdt: Math.round(d.priceBdt),
        fobUsd: d.fobUsd ?? existing.fobUsd,
        stock: nextStock,
        specLabel: d.specLabel ?? existing.specLabel,
        gsmOrMm: d.gsmOrMm ?? existing.gsmOrMm,
        hardwareGrade: d.hardwareGrade ?? existing.hardwareGrade,
        customFields: {
          ...(existing.customFields || {}),
          ...(d.titleBn ? { titleBn: d.titleBn } : {}),
        },
      });
      diffs.push({
        id: `diff-prd-${existing.id}`,
        entityType: 'product',
        entityId: existing.id,
        label: `${existing.sku} · ${d.title}`,
        action: 'updated',
        fields: [
          { field: 'priceBdt', before: `৳${existing.priceBdt}`, after: `৳${Math.round(d.priceBdt)}` },
          { field: 'stock', before: String(existing.stock), after: String(nextStock) },
        ],
      });
      const elapsed = Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0));
      return {
        toolResponse: { ok: true, action: 'updated', product: updated },
        traceUpdate: {
          status: 'Applied',
          affectedCount: 1,
          durationMs: elapsed,
          resultSummaryEn: `Updated SKU ${existing.sku} (৳${Math.round(d.priceBdt)})`,
          resultSummaryBn: `${existing.sku} আপডেট হয়েছে (৳${Math.round(d.priceBdt)})`,
        },
        diffs,
      };
    }

    const media = params.mediaPool[(params.shuffleIteration + snap.products.length) % params.mediaPool.length];
    const stockQty = d.stock ?? 60;
    const created: ScaleProduct = addVaultProduct({
      sku: d.sku.trim().toUpperCase(),
      title: d.title.trim(),
      handle: d.sku.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      collection: d.brandMark || 'RAWx',
      category: d.category || 'Heavyweight Apparel',
      brandMark: d.brandMark || 'RAWx',
      branchId,
      specLabel: d.specLabel || d.gsmOrMm || '420 GSM Loopback',
      gsmOrMm: d.gsmOrMm || '420 GSM',
      hardwareGrade: d.hardwareGrade || '316L Stainless Steel',
      moq: d.moq ?? 30,
      leadTimeDays: 14,
      priceBdt: Math.round(d.priceBdt),
      fobUsd: d.fobUsd ?? Math.max(8, Math.round(d.priceBdt / 120)),
      stock: stockQty,
      supplierId: null,
      mediaUrl: media?.url || null,
      tags: ['SWARM-CREATED', branchId],
      customFields: d.titleBn ? { titleBn: d.titleBn } : undefined,
    });
    snapshot.createdVaultProductIds.push(created.id);

    const builderProd: AdminProduct = {
      id: created.id,
      sku: created.sku,
      title: created.title,
      category: created.category,
      brandMark: created.brandMark,
      branchId: created.branchId,
      specLabel: created.specLabel,
      gsmOrMm: created.gsmOrMm,
      hardwareGrade: created.hardwareGrade,
      moq: created.moq,
      leadTimeDays: created.leadTimeDays,
      priceBdt: created.priceBdt,
      fobUsd: created.fobUsd,
      stock: created.stock,
      status: created.status,
      mediaId: media?.id || 'm-01',
      mediaUrl: created.mediaUrl,
    };

    diffs.push({
      id: `diff-prd-${created.id}`,
      entityType: 'product',
      entityId: created.id,
      label: `${created.sku} · ${created.title}`,
      action: 'created',
      fields: [
        { field: 'sku', before: '—', after: created.sku },
        { field: 'priceBdt', before: '—', after: `৳${created.priceBdt.toLocaleString()}` },
        { field: 'stock', before: '0', after: String(created.stock) },
      ],
    });

    const elapsed = Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0));
    return {
      toolResponse: { ok: true, action: 'created', product: created },
      traceUpdate: {
        status: 'Applied',
        affectedCount: 1,
        durationMs: elapsed,
        resultSummaryEn: `Created ${created.sku} · ৳${created.priceBdt.toLocaleString()} · ${created.stock} pcs`,
        resultSummaryBn: `নতুন SKU তৈরি: ${created.sku} · ৳${created.priceBdt.toLocaleString()}`,
      },
      diffs,
      newBuilderProduct: builderProd,
    };
  }

  if (name === 'adjust_branch_stock') {
    const parsed = adjustStockSchema.safeParse({
      ...args,
      delta: Number(args['delta'] ?? 0),
    });
    if (!parsed.success) {
      return {
        toolResponse: { ok: false, error: 'Invalid stock adjustment payload' },
        traceUpdate: { status: 'Error', resultSummaryEn: 'Invalid stock args', resultSummaryBn: 'স্টক ইনপুট ত্রুটি' },
        diffs,
      };
    }
    const target = snap.products.find(
      (p) =>
        p.id === parsed.data.skuOrId ||
        p.sku.toLowerCase() === parsed.data.skuOrId.trim().toLowerCase()
    );
    if (!target) {
      return {
        toolResponse: { ok: false, error: `SKU ${parsed.data.skuOrId} not found` },
        traceUpdate: { status: 'Skipped', resultSummaryEn: `SKU ${parsed.data.skuOrId} not found`, resultSummaryBn: `SKU পাওয়া যায়নি` },
        diffs,
      };
    }
    if (!snapshot.updatedVaultProducts[target.id]) {
      snapshot.updatedVaultProducts[target.id] = JSON.parse(JSON.stringify(target)) as Record<string, unknown>;
    }
    const updated = adjustVaultProductBranchStock(
      target.id,
      parsed.data.branchId,
      parsed.data.delta,
      parsed.data.reason || 'Hybrid Swarm Adjustment'
    );
    if (updated) {
      diffs.push({
        id: `diff-stk-${target.id}`,
        entityType: 'product',
        entityId: target.id,
        label: `${target.sku} (${parsed.data.branchId})`,
        action: 'updated',
        fields: [
          { field: 'stock', before: String(target.stock), after: String(updated.stock) },
        ],
      });
    }
    const elapsed = Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0));
    return {
      toolResponse: { ok: true, sku: target.sku, branchId: parsed.data.branchId, nextStock: updated?.stock ?? target.stock },
      traceUpdate: {
        status: 'Applied',
        affectedCount: 1,
        durationMs: elapsed,
        resultSummaryEn: `${target.sku} ${parsed.data.branchId} stock -> ${updated?.stock ?? target.stock}`,
        resultSummaryBn: `${target.sku} (${parsed.data.branchId}) স্টক -> ${updated?.stock ?? target.stock}`,
      },
      diffs,
    };
  }

  if (name === 'query_orders') {
    const q = String(args['query'] || '').toLowerCase();
    const statusFilter = String(args['status'] || '').toLowerCase();
    const maxRows = Math.min(20, Math.max(1, Number(args['limit'] || 8)));
    const matched = snap.orders.filter((o) => {
      if (o.archived) return false;
      if (statusFilter) {
        const matchSt =
          (o.status || '').toLowerCase().includes(statusFilter) ||
          (o.paymentStatus || '').toLowerCase().includes(statusFilter) ||
          (o.fulfillmentStatus || '').toLowerCase().includes(statusFilter);
        if (!matchSt) return false;
      }
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.destination.toLowerCase().includes(q) ||
        o.skuSummary.toLowerCase().includes(q)
      );
    });
    const elapsed = Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0));
    return {
      toolResponse: {
        ok: true,
        totalMatched: matched.length,
        orders: matched.slice(0, maxRows).map((o) => ({
          id: o.id,
          orderNumber: o.orderNumber,
          customerName: o.customerName,
          status: o.status,
          fulfillmentStatus: o.fulfillmentStatus,
          totalBdt: o.totalBdt,
          destination: o.destination,
          skuSummary: o.skuSummary,
        })),
      },
      traceUpdate: {
        status: 'Applied',
        affectedCount: matched.length,
        durationMs: elapsed,
        resultSummaryEn: `Queried ${matched.length} orders`,
        resultSummaryBn: `${matched.length}টি অর্ডার পাওয়া গেছে`,
      },
      diffs,
    };
  }

  if (name === 'create_draft_order') {
    const parsed = createDraftOrderSchema.safeParse({
      ...args,
      qty: Number(args['qty'] ?? 1),
      unitPriceBdt: args['unitPriceBdt'] !== undefined ? Number(args['unitPriceBdt']) : undefined,
    });
    if (!parsed.success) {
      return {
        toolResponse: { ok: false, error: 'Invalid order payload' },
        traceUpdate: { status: 'Error', resultSummaryEn: 'Invalid order args', resultSummaryBn: 'অর্ডার ইনপুট ত্রুটি' },
        diffs,
      };
    }
    const d = parsed.data;
    const branchId: Exclude<BranchId, 'ALL'> =
      d.branchId || (params.activeBranch === 'ALL' ? 'BD_D2C' : params.activeBranch);
    const created: ScaleOrder = createVaultOrder({
      customerName: d.customerName,
      customerPhone: d.customerPhone || null,
      sku: d.sku,
      productTitle: d.productTitle,
      qty: d.qty,
      unitPriceBdt: d.unitPriceBdt || 0,
      branchId,
      channel: 'Hybrid Swarm',
      destination: d.destination || 'Dhaka, Bangladesh',
      paymentMethod: d.paymentMethod || 'COD / bKash',
      status: d.status || 'Pending',
    });
    snapshot.createdVaultOrderIds.push(created.id);
    diffs.push({
      id: `diff-ord-${created.id}`,
      entityType: 'order',
      entityId: created.id,
      label: `${created.orderNumber} · ${created.customerName}`,
      action: 'created',
      fields: [
        { field: 'skuSummary', before: '—', after: created.skuSummary },
        { field: 'totalBdt', before: '—', after: created.totalDisplay },
      ],
    });
    const elapsed = Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0));
    return {
      toolResponse: { ok: true, order: created },
      traceUpdate: {
        status: 'Applied',
        affectedCount: 1,
        durationMs: elapsed,
        resultSummaryEn: `Created ${created.orderNumber} (${created.totalDisplay})`,
        resultSummaryBn: `নতুন অর্ডার ${created.orderNumber} (${created.totalDisplay})`,
      },
      diffs,
    };
  }

  if (name === 'update_order_status') {
    const ref = String(args['orderIdOrNumber'] || '').trim().toLowerCase();
    const target = snap.orders.find(
      (o) => o.id.toLowerCase() === ref || o.orderNumber.toLowerCase() === ref
    );
    if (!target) {
      return {
        toolResponse: { ok: false, error: `Order ${args['orderIdOrNumber']} not found` },
        traceUpdate: { status: 'Skipped', resultSummaryEn: 'Order not found', resultSummaryBn: 'অর্ডার পাওয়া যায়নি' },
        diffs,
      };
    }
    if (!snapshot.updatedVaultOrders[target.id]) {
      snapshot.updatedVaultOrders[target.id] = JSON.parse(JSON.stringify(target)) as Record<string, unknown>;
    }
    const nextStatus = args['status'] ? String(args['status']) : target.status;
    const nextFulfillment = args['fulfillmentStatus']
      ? String(args['fulfillmentStatus'])
      : target.fulfillmentStatus || 'In Production';
    updateVaultOrder(target.id, {
      status: nextStatus,
      fulfillmentStatus: nextFulfillment,
    });
    diffs.push({
      id: `diff-ord-upd-${target.id}`,
      entityType: 'order',
      entityId: target.id,
      label: target.orderNumber,
      action: 'updated',
      fields: [
        { field: 'status', before: target.status, after: nextStatus },
        { field: 'fulfillment', before: target.fulfillmentStatus || '—', after: nextFulfillment },
      ],
    });
    const elapsed = Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0));
    return {
      toolResponse: { ok: true, orderNumber: target.orderNumber, status: nextStatus, fulfillmentStatus: nextFulfillment },
      traceUpdate: {
        status: 'Applied',
        affectedCount: 1,
        durationMs: elapsed,
        resultSummaryEn: `${target.orderNumber} -> ${nextFulfillment}`,
        resultSummaryBn: `${target.orderNumber} -> ${nextFulfillment}`,
      },
      diffs,
      orderStatusPatch: { id: target.id, status: nextFulfillment as OrderFulfillmentStatus },
    };
  }

  if (name === 'search_suppliers') {
    const res = queryVaultSuppliers({
      query: String(args['query'] || ''),
      division: 'All',
      district: String(args['district'] || 'All'),
      compliance: 'All',
      maxMoq: args['maxMoq'] !== undefined && args['maxMoq'] !== null ? Number(args['maxMoq']) : null,
      only72hSample: Boolean(args['only72hSample']),
      page: 1,
      pageSize: 8,
    });
    const elapsed = Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0));
    return {
      toolResponse: {
        ok: true,
        totalMatched: res.totalMatched,
        suppliers: res.pageItems.map((s) => ({
          id: s.id,
          name: s.name,
          district: s.district,
          division: s.division,
          moq: s.moq,
          leadTimeDays: s.leadTimeDays,
          capacityMonthly: s.capacityMonthly,
          sample72h: s.sample72h,
        })),
      },
      traceUpdate: {
        status: 'Applied',
        affectedCount: res.totalMatched,
        durationMs: elapsed,
        resultSummaryEn: `Matched ${res.totalMatched.toLocaleString()} suppliers`,
        resultSummaryBn: `${res.totalMatched.toLocaleString()} জন সাপ্লায়ার মিলেছে`,
      },
      diffs,
    };
  }

  if (name === 'create_supplier_rfq') {
    const supQuery = String(args['supplierIdOrName'] || '').trim().toLowerCase();
    const matchedSup =
      snap.suppliers.find(
        (s) => s.id.toLowerCase() === supQuery || s.name.toLowerCase().includes(supQuery)
      ) || snap.suppliers[0];
    const rfq = createSupplierRfq({
      supplierId: matchedSup?.id || 'sup-direct',
      supplierName: matchedSup?.name || String(args['supplierIdOrName'] || 'Verified RMG Partner'),
      sku: String(args['sku'] || 'RAWx-CUSTOM'),
      quantity: Math.max(1, Number(args['quantity'] || 100)),
      targetFobUsd: Number(args['targetFobUsd'] || 14),
      sample72hRequested: Boolean(args['sample72hRequested']),
      notes: String(args['notes'] || 'Created by Hybrid Swarm Orchestrator'),
    });
    snapshot.createdRfqIds.push(rfq.id);
    emitRawxActivity({
      type: 'SECTION_UPDATED',
      title: `Swarm RFQ Created · ${rfq.id}`,
      detail: `${rfq.supplierName} · ${rfq.sku} ×${rfq.quantity} @ $${rfq.targetFobUsd}`,
      routeOrSku: `RFQ // ${rfq.id}`,
      actor: 'Supplier Agent',
    });
    diffs.push({
      id: `diff-rfq-${rfq.id}`,
      entityType: 'rfq',
      entityId: rfq.id,
      label: `${rfq.id} · ${rfq.supplierName || 'Supplier'}`,
      action: 'created',
      fields: [
        { field: 'sku', before: '—', after: `${rfq.sku || ''} ×${rfq.quantity}` },
        { field: 'targetFobUsd', before: '—', after: `$${rfq.targetFobUsd}` },
      ],
    });
    const elapsed = Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0));
    return {
      toolResponse: { ok: true, rfq },
      traceUpdate: {
        status: 'Applied',
        affectedCount: 1,
        durationMs: elapsed,
        resultSummaryEn: `Created ${rfq.id} for ${rfq.supplierName}`,
        resultSummaryBn: `RFQ তৈরি: ${rfq.id} (${rfq.supplierName})`,
      },
      diffs,
    };
  }

  if (name === 'upsert_theme_section') {
    const rawTpl = String(args['templateKey'] || params.activeTemplateKey);
    const templateKey: TemplatePageKey = (
      ['Home', 'Collection', 'Product', 'Story'].includes(rawTpl) ? rawTpl : params.activeTemplateKey
    ) as TemplatePageKey;
    const requestedType = String(args['sectionType'] || 'featured_drop_grid');
    const def =
      SECTIONS_CATALOG.find((c) => c.type === requestedType) ||
      SECTIONS_CATALOG.find((c) => c.type === 'featured_drop_grid') ||
      SECTIONS_CATALOG[0];

    const currentList = params.templates[templateKey] || [];
    const forbidden = new Set(currentList.slice(-2).map((s) => s.media.primaryId));
    const inst = createSectionInstance(def, params.shuffleIteration + currentList.length * 3, forbidden);

    const heading = sanitizeNoItalics(String(args['heading'] || inst.props.heading));
    const subheading = sanitizeNoItalics(String(args['subheading'] || inst.props.subheading));
    const eyebrow = sanitizeNoItalics(String(args['eyebrow'] || inst.props.eyebrow));
    const subtitleEn = sanitizeNoItalics(String(args['subtitleEn'] || subheading));
    const subtitleBn = sanitizeNoItalics(String(args['subtitleBn'] || subheading));
    const ctaLabel = sanitizeNoItalics(String(args['ctaLabel'] || inst.props.ctaLabel));
    const accentRaw = String(args['accentTone'] || 'crimson');
    const accentTone = (['crimson', 'gold', 'obsidian', 'chalk'].includes(accentRaw)
      ? accentRaw
      : 'crimson') as 'crimson' | 'gold' | 'obsidian' | 'chalk';
    const boundSkuCodes = Array.isArray(args['boundSkuCodes'])
      ? args['boundSkuCodes'].map((s) => String(s))
      : undefined;

    const patchedSection: SectionInstance = {
      ...inst,
      props: {
        ...inst.props,
        eyebrow,
        heading,
        subheading,
        subtitleEn,
        subtitleBn,
        ctaLabel,
        accentTone,
        ...(boundSkuCodes ? { boundSkuCodes } : {}),
        customJsonMeta: {
          ...(inst.props.customJsonMeta || {}),
          builtBy: 'HYBRID-SWARM',
          bilingualSynced: true,
        },
      },
    };

    const nextSections =
      patchedSection.category === 'cinema_hero'
        ? [patchedSection, ...currentList]
        : [...currentList, patchedSection];
    const qa = auditTemplateQa(nextSections);

    emitRawxActivity({
      type: 'SECTION_UPDATED',
      title: `Theme Section Added · ${templateKey}`,
      detail: `${heading} (${subtitleBn.slice(0, 36)}) · QA ${qa.passedCount}/${qa.totalChecks}`,
      routeOrSku: `/stage/${templateKey.toLowerCase()}`,
      actor: 'SECTION-ARCHITECT',
    });

    diffs.push({
      id: `diff-sec-${patchedSection.id}`,
      entityType: 'section',
      entityId: patchedSection.id,
      label: `${templateKey} · ${patchedSection.name}`,
      action: 'created',
      fields: [
        { field: 'heading', before: '—', after: heading },
        { field: 'subtitleBn', before: '—', after: subtitleBn },
      ],
    });

    const elapsed = Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0));
    return {
      toolResponse: {
        ok: true,
        sectionId: patchedSection.id,
        templateKey,
        qaPassed: `${qa.passedCount}/${qa.totalChecks}`,
      },
      traceUpdate: {
        status: 'Applied',
        affectedCount: 1,
        durationMs: elapsed,
        resultSummaryEn: `Added "${heading}" to ${templateKey} (EN + BN)`,
        resultSummaryBn: `${templateKey}-এ "${subtitleBn}" সেকশন যুক্ত হয়েছে`,
      },
      diffs,
      templatePatch: {
        templateKey,
        nextSections,
        selectedSectionId: patchedSection.id,
      },
    };
  }

  if (name === 'upsert_cms_metaobject_or_discount') {
    const kindRaw = String(args['kind'] || 'metaobject_material_spec');
    const title = String(args['title'] || 'Swarm Atelier Spec');
    const titleBn = String(args['titleBn'] || title);
    const code = String(args['code'] || `SWARM${Date.now().toString().slice(-4)}`).toUpperCase();

    if (kindRaw === 'discount_rule') {
      const pct = Math.min(80, Math.max(1, Number(args['discountPct'] || 15)));
      const branchScope = (
        ['ALL', 'BD_D2C', 'EU_WHOLESALE', 'JP_EXPORT'].includes(String(args['branchScope']))
          ? String(args['branchScope'])
          : 'ALL'
      ) as BranchId;
      const discount: DiscountRule = {
        id: `disc-sw-${Date.now().toString(36)}`,
        code,
        title,
        type: 'Percentage',
        valueLabel: `${pct}% OFF`,
        minRequirement: String(args['specSummary'] || 'No minimum'),
        redemptions: 0,
        active: true,
        branchScope,
      };
      void saveCmsRecord('price_rules', {
        id: discount.id,
        title: discount.title,
        code: discount.code,
        ruleKind: 'promo_code',
        discountType: 'percentage',
        discountValue: pct,
        branchScope,
        active: true,
      }).catch(() => {});

      diffs.push({
        id: `diff-disc-${discount.id}`,
        entityType: 'discount',
        entityId: discount.id,
        label: `Promo ${discount.code}`,
        action: 'created',
        fields: [
          { field: 'value', before: '—', after: `${pct}% OFF (${branchScope})` },
        ],
      });

      const elapsed = Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0));
      return {
        toolResponse: { ok: true, discount },
        traceUpdate: {
          status: 'Applied',
          affectedCount: 1,
          durationMs: elapsed,
          resultSummaryEn: `Created promo ${discount.code} (${pct}% OFF)`,
          resultSummaryBn: `ডিসকাউন্ট কোড ${discount.code} (${pct}% ছাড়) তৈরি`,
        },
        diffs,
        newDiscount: discount,
      };
    }

    const metaKind =
      kindRaw === 'metaobject_size_chart'
        ? 'size_chart'
        : kindRaw === 'metaobject_lookbook'
          ? 'lookbook_chapter'
          : kindRaw === 'metaobject_compliance'
            ? 'compliance_dossier'
            : 'material_spec';
    const meta: CmsMetaobjectRecord = {
      id: `meta-sw-${Date.now().toString(36)}`,
      handle: code.toLowerCase().replace(/[^a-z0-9-]+/g, '-'),
      kind: metaKind,
      title,
      titleBn,
      status: 'Published',
      updatedAt: 'Just now',
      fields: [
        { key: 'spec', label: 'Specification', value: String(args['specSummary'] || 'Verified Atelier Standard') },
        { key: 'engine', label: 'Synced By', value: 'Hybrid Swarm + Firestore' },
      ],
    };

    diffs.push({
      id: `diff-meta-${meta.id}`,
      entityType: 'metaobject',
      entityId: meta.id,
      label: `${meta.handle}`,
      action: 'created',
      fields: [
        { field: 'title', before: '—', after: `${title} / ${titleBn}` },
      ],
    });

    const elapsed = Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0));
    return {
      toolResponse: { ok: true, metaobject: meta },
      traceUpdate: {
        status: 'Applied',
        affectedCount: 1,
        durationMs: elapsed,
        resultSummaryEn: `Published CMS metaobject ${meta.handle}`,
        resultSummaryBn: `CMS মেটাঅবজেক্ট ${meta.handle} প্রকাশিত হয়েছে`,
      },
      diffs,
      newMetaobject: meta,
    };
  }

  return {
    toolResponse: { ok: false, error: `Unsupported workspace tool ${name}` },
    traceUpdate: { status: 'Skipped', resultSummaryEn: `Skipped ${name}`, resultSummaryBn: `স্কিপড ${name}` },
    diffs,
  };
}

export function applyServerCourierDiffToVault(params: {
  serverResult: Record<string, unknown>;
  snapshot: SwarmRollbackSnapshot;
}): { diffs: SwarmDiffEntry[]; orderPatch?: { id: string; status: OrderFulfillmentStatus } } {
  const res = params.serverResult;
  const orderNumber = String(res['orderNumber'] || '');
  const trackingCode = String(res['trackingCode'] || '');
  const provider = String(res['provider'] || 'steadfast');
  const consignmentId = String(res['consignmentId'] || '');
  const snap = getVaultSnapshot();
  const matched = snap.orders.find((o) => o.orderNumber.toLowerCase() === orderNumber.toLowerCase());
  const diffs: SwarmDiffEntry[] = [];

  if (matched) {
    if (!params.snapshot.updatedVaultOrders[matched.id]) {
      params.snapshot.updatedVaultOrders[matched.id] = JSON.parse(JSON.stringify(matched)) as Record<string, unknown>;
    }
    updateVaultOrder(matched.id, {
      courier: provider.toUpperCase(),
      trackingNumber: trackingCode,
      consignmentId,
      fulfillmentStatus: 'In Transit',
    });
    diffs.push({
      id: `diff-cour-${matched.id}`,
      entityType: 'courier',
      entityId: matched.id,
      label: `${matched.orderNumber} · ${provider.toUpperCase()}`,
      action: 'dispatched',
      fields: [
        { field: 'tracking', before: matched.trackingNumber || '—', after: trackingCode },
        { field: 'fulfillment', before: matched.fulfillmentStatus || 'unfulfilled', after: 'In Transit' },
      ],
    });
    return { diffs, orderPatch: { id: matched.id, status: 'In Transit' } };
  }

  diffs.push({
    id: `diff-cour-${trackingCode}`,
    entityType: 'courier',
    entityId: trackingCode,
    label: `${provider.toUpperCase()} · ${orderNumber}`,
    action: 'dispatched',
    fields: [{ field: 'tracking', before: '—', after: trackingCode }],
  });
  return { diffs };
}

export function revertSwarmVaultEntities(snapshot: SwarmRollbackSnapshot): { restoredCount: number } {
  let restoredCount = 0;
  for (const prodId of snapshot.createdVaultProductIds) {
    archiveVaultProduct(prodId);
    restoredCount += 1;
  }
  for (const [prodId, prev] of Object.entries(snapshot.updatedVaultProducts)) {
    restoreVaultRecordFromSnapshot('products', prodId, prev);
    restoredCount += 1;
  }
  for (const ordId of snapshot.createdVaultOrderIds) {
    archiveVaultOrder(ordId);
    restoredCount += 1;
  }
  for (const [ordId, prev] of Object.entries(snapshot.updatedVaultOrders)) {
    restoreVaultRecordFromSnapshot('orders', ordId, prev);
    restoredCount += 1;
  }
  for (const rfqId of snapshot.createdRfqIds || []) {
    if (removeVaultRfq(rfqId)) {
      restoredCount += 1;
    }
  }
  emitRawxActivity({
    type: 'SECTION_UPDATED',
    title: `Swarm Run Reverted · ${snapshot.labelEn}`,
    detail: `Restored ${restoredCount} Vault records + pre-run Theme Studio snapshot`,
    routeOrSku: `UNDO // ${snapshot.runId.slice(-6)}`,
    actor: 'Diff Rollback Engine',
  });
  return { restoredCount };
}

export async function consumeSseResponse(
  response: Response,
  onEvent: (event: string, data: Record<string, unknown>) => void | Promise<void>
): Promise<void> {
  if (!response.body) throw new Error('Empty SSE stream body');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let sepIdx = buffer.indexOf('\n\n');
    while (sepIdx !== -1) {
      const rawBlock = buffer.slice(0, sepIdx);
      buffer = buffer.slice(sepIdx + 2);
      sepIdx = buffer.indexOf('\n\n');

      let eventName = 'message';
      const dataLines: string[] = [];
      for (const line of rawBlock.split('\n')) {
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trim());
        }
      }
      if (dataLines.length > 0) {
        try {
          const parsed = JSON.parse(dataLines.join('\n')) as Record<string, unknown>;
          await onEvent(eventName, parsed);
        } catch {
          // Ignore malformed chunk
        }
      }
    }
  }
}

export function mapToolNameToSwarmAgent(name: string): SwarmAgentId {
  switch (name) {
    case 'upsert_theme_section':
      return 'SECTION-ARCHITECT';
    case 'upsert_cms_metaobject_or_discount':
      return 'CMS-METAOBJECT';
    case 'search_vault_catalog':
    case 'create_or_update_product':
    case 'adjust_branch_stock':
    case 'query_orders':
    case 'create_draft_order':
    case 'update_order_status':
    case 'quote_courier_rates':
    case 'dispatch_courier_shipment':
      return 'COMMERCE-SYNC';
    default:
      return 'ORCHESTRATOR';
  }
}
