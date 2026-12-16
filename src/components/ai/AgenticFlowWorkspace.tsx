import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Database,
  ExternalLink,
  Factory,
  FileText,
  Layers,
  MessageSquare,
  Package,
  Play,
  RefreshCw,
  Send,
  ShoppingBag,
  Shuffle,
  SkipForward,
  Sparkles,
  Target,
  Trash2,
  Users,
} from 'lucide-react';
import { isSingleIntentFastLookup } from '../../engine/hybridSwarmEngine';
import {
  DiscoveryProviderMode,
  LEAD_BATCH_LIMITS,
  LEAD_CATEGORIES,
  LEAD_SEGMENTS,
  LEAD_STATUSES,
  LeadCategoryFilter,
  LeadSegmentFilter,
  LeadStatus,
  RankedLeadItem,
  discoverAndRankVaultLeads,
  loadDiscoveryWebhookUrl,
  loadLeadStatusMap,
  saveDiscoveryWebhookUrl,
  saveLeadStatusMap,
} from '../../engine/leadDiscoveryEngine';
import {
  DRAFT_REVIEW_STATUSES,
  DraftMessageTone,
  DraftStatusLogEntry,
  ProductDraftQueueItem,
  ReviewDraftStatus,
  ShopDraftProduct,
  buildPersonalizedProductDraft,
  buildShopProductsCatalog,
  loadDraftQueue,
  loadDraftStatusLogs,
  loadPersistedExternalLeads,
  loadSyncedShopProductsRaw,
  saveDraftQueue,
  saveDraftStatusLogs,
  savePersistedExternalLeads,
  saveSyncedShopProductsRaw,
} from '../../engine/productDraftQueueEngine';
import { emitRawxActivity, RawxActivityEventType } from '../../engine/rawxActivityBus';
import {
  queryVaultCustomers,
  queryVaultSuppliers,
  useRealDataVault,
} from '../../engine/realDataVault';
import { useBuilderStore } from '../../store/builderStore';
import { ScaleCustomer, ScaleOrder, ScaleProduct, ScaleSupplier } from '../../types/scaleEnterprise';
import { formatSafeError, parseJsonSafely } from '../../utils/safeError';

export type FlowAgentId = 'order' | 'supplier' | 'catalog_crm' | 'rawx_stage' | 'discovery' | 'outreach';

const SWARM_OUTREACH_WEBHOOK_KEY = 'hh_swarm_outreach_webhook_v1';

type FlowStepPhase = 'idle' | 'command' | 'agent' | 'result';

interface AgentFlowResult {
  agentId: FlowAgentId;
  commandText: string;
  executedAt: string;
  latencyMs: number;
  headline: string;
  summaryMetrics: { label: string; value: string }[];
  orders?: ScaleOrder[];
  suppliers?: ScaleSupplier[];
  customers?: ScaleCustomer[];
  products?: ScaleProduct[];
  stageActionLabel?: string;
  activityPayload: {
    type: RawxActivityEventType;
    title: string;
    detail: string;
    routeOrSku: string;
    actor: string;
  };
  logged: boolean;
}

const SUPPLIER_MOQ_CAPS: { label: string; value: number | null }[] = [
  { label: 'Any MOQ', value: null },
  { label: 'MOQ <= 100', value: 100 },
  { label: 'MOQ <= 300', value: 300 },
  { label: 'MOQ <= 500', value: 500 },
];

const SUPPLIER_CAP_MINS: { label: string; value: number }[] = [
  { label: 'Any Cap', value: 0 },
  { label: '25K+/mo', value: 25000 },
  { label: '60K+/mo', value: 60000 },
];

const RAWX_PREVIEW_DOMAINS = [
  {
    id: 'rawx_storefront',
    label: 'RAWx',
    domain: 'rawx.handsandhead.com',
    accent: '#e11d48',
  },
  {
    id: 'arutemika_jp',
    label: 'Arutemika',
    domain: 'arutemika.com',
    accent: '#facc15',
  },
  {
    id: 'storyboard',
    label: 'Storyboard',
    domain: 'storyboard.handsandhead.com',
    accent: '#38bdf8',
  },
] as const;

interface AgenticFlowWorkspaceProps {
  compact?: boolean;
}

export const AgenticFlowWorkspace: React.FC<AgenticFlowWorkspaceProps> = ({ compact = false }) => {
  const { state, dispatch, executeSwarmDirective, escalateToGemini } = useBuilderStore();
  const vault = useRealDataVault();
  const bn = state.locale === 'bn';

  const [selectedAgent, setSelectedAgent] = useState<FlowAgentId>('order');
  const [commandInput, setCommandInput] = useState('');
  const [phase, setPhase] = useState<FlowStepPhase>('result');

  // Supplier Agent filter controls
  const [supRegion, setSupRegion] = useState<string>('All');
  const [supMaxMoq, setSupMaxMoq] = useState<number | null>(null);
  const [supMinCap, setSupMinCap] = useState<number>(0);

  // Order Agent filter controls
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('All');

  // Catalog & CRM filter controls
  const [crmFocus, setCrmFocus] = useState<'all' | 'skus' | 'customers'>('all');

  // Product-Driven Message Draft & Review Queue state
  const [syncedShopRaw, setSyncedShopRaw] = useState<Record<string, unknown>[]>(() =>
    loadSyncedShopProductsRaw()
  );
  const [shopSyncBusy, setShopSyncBusy] = useState(false);
  const [shopSyncFeedback, setShopSyncFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [productPickerQuery, setProductPickerQuery] = useState('');
  const [selectedDraftProductId, setSelectedDraftProductId] = useState<string>('');
  const [selectedLeadIdsForDraft, setSelectedLeadIdsForDraft] = useState<string[]>([]);
  const [draftLeadSearch, setDraftLeadSearch] = useState('');
  const [draftTone, setDraftTone] = useState<DraftMessageTone>('drop');
  const [draftNote, setDraftNote] = useState('New drop now live on shop.handsandhead.com');
  const [aiDraftBusy, setAiDraftBusy] = useState(false);
  const [draftQueue, setDraftQueue] = useState<ProductDraftQueueItem[]>(() => loadDraftQueue());
  const [draftStatusLogs, setDraftStatusLogs] = useState<DraftStatusLogEntry[]>(() =>
    loadDraftStatusLogs()
  );
  const [queueStatusFilter, setQueueStatusFilter] = useState<'All' | ReviewDraftStatus>('All');
  const [copiedDraftId, setCopiedDraftId] = useState<string | null>(null);
  const [outreachWebhookUrl, setOutreachWebhookUrl] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      return window.localStorage.getItem(SWARM_OUTREACH_WEBHOOK_KEY) || '';
    } catch {
      return '';
    }
  });
  const [outreachConfirmed, setOutreachConfirmed] = useState(false);
  const [outreachBusy, setOutreachBusy] = useState(false);
  const [outreachStatusMsg, setOutreachStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Customer Discovery & Top Lead Ranking state
  const [leadCategory, setLeadCategory] = useState<LeadCategoryFilter>('All');
  const [leadSegment, setLeadSegment] = useState<LeadSegmentFilter>('All');
  const [leadStatusFilter, setLeadStatusFilter] = useState<'All' | LeadStatus>('All');
  const [leadBatchLimit, setLeadBatchLimit] = useState<number>(20);
  const [leadQuery, setLeadQuery] = useState('');
  const [discoveryProvider, setDiscoveryProvider] = useState<DiscoveryProviderMode>('vault_only');
  const [discoveryWebhookUrl, setDiscoveryWebhookUrl] = useState<string>(() => loadDiscoveryWebhookUrl());
  const [leadStatusMap, setLeadStatusMap] = useState<Record<string, LeadStatus>>(() => loadLeadStatusMap());
  const [externalLeads, setExternalLeads] = useState<RankedLeadItem[]>(() =>
    loadPersistedExternalLeads()
  );
  const [discoveryCitations, setDiscoveryCitations] = useState<Array<{ url: string; title?: string }>>([]);
  const [discoveryBusy, setDiscoveryBusy] = useState(false);
  const [discoveryError, setDiscoveryError] = useState<string | null>(null);
  const [serverKeyCaps, setServerKeyCaps] = useState<{ geminiConfigured: boolean; claudeConfigured: boolean }>({
    geminiConfigured: false,
    claudeConfigured: false,
  });

  useEffect(() => {
    saveDraftQueue(draftQueue);
  }, [draftQueue]);

  useEffect(() => {
    saveDraftStatusLogs(draftStatusLogs);
  }, [draftStatusLogs]);

  useEffect(() => {
    savePersistedExternalLeads(externalLeads);
  }, [externalLeads]);

  useEffect(() => {
    let active = true;
    fetch('/api/gemini/swarm/discovery-status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.ok) {
          setServerKeyCaps({
            geminiConfigured: Boolean(data.geminiConfigured),
            claudeConfigured: Boolean(data.claudeConfigured),
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const localLeadDiscovery = useMemo(() => {
    return discoverAndRankVaultLeads({
      category: leadCategory,
      segment: leadSegment,
      query: leadQuery,
      batchLimit: leadBatchLimit,
      orders: vault.orders,
      products: vault.products,
      statusOverrides: leadStatusMap,
    });
  }, [leadCategory, leadSegment, leadQuery, leadBatchLimit, vault.orders, vault.products, leadStatusMap]);

  const rankedLeadQueue = useMemo(() => {
    const merged: RankedLeadItem[] = [];
    const seen = new Set<string>();
    const addLead = (item: RankedLeadItem) => {
      const k = `${item.id}:${item.name.toLowerCase()}`;
      if (seen.has(k)) return;
      seen.add(k);
      merged.push({
        ...item,
        status: leadStatusMap[item.id] || item.status,
      });
    };
    externalLeads.forEach(addLead);
    localLeadDiscovery.leads.forEach(addLead);
    merged.sort((a, b) => b.score - a.score);
    const filtered =
      leadStatusFilter === 'All'
        ? merged
        : merged.filter((l) => l.status === leadStatusFilter);
    return filtered.slice(0, leadBatchLimit);
  }, [externalLeads, localLeadDiscovery.leads, leadStatusMap, leadStatusFilter, leadBatchLimit]);

  const updateLeadStatus = (leadId: string, nextStatus: LeadStatus) => {
    setLeadStatusMap((prev) => {
      const next = { ...prev, [leadId]: nextStatus };
      saveLeadStatusMap(next);
      return next;
    });
  };

  const shopDraftCatalog: ShopDraftProduct[] = useMemo(() => {
    return buildShopProductsCatalog(syncedShopRaw, vault.products);
  }, [syncedShopRaw, vault.products]);

  const filteredShopProducts = useMemo(() => {
    const q = productPickerQuery.trim().toLowerCase();
    if (!q) return shopDraftCatalog;
    return shopDraftCatalog.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.sizes.join(' ').toLowerCase().includes(q) ||
        p.productUrl.toLowerCase().includes(q)
    );
  }, [shopDraftCatalog, productPickerQuery]);

  useEffect(() => {
    if (!selectedDraftProductId && shopDraftCatalog.length > 0) {
      setSelectedDraftProductId(shopDraftCatalog[0].id);
    }
  }, [shopDraftCatalog, selectedDraftProductId]);

  const activeDraftProduct = useMemo(
    () => shopDraftCatalog.find((p) => p.id === selectedDraftProductId) || shopDraftCatalog[0] || null,
    [shopDraftCatalog, selectedDraftProductId]
  );

  const topLeadsForDrafting = useMemo(() => {
    const q = draftLeadSearch.trim().toLowerCase();
    const base = rankedLeadQueue;
    if (!q) return base;
    return base.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        (l.company || '').toLowerCase().includes(q) ||
        l.category.toLowerCase().includes(q) ||
        l.segment.toLowerCase().includes(q) ||
        (l.city || '').toLowerCase().includes(q)
    );
  }, [rankedLeadQueue, draftLeadSearch]);

  const selectedTopLeads = useMemo(() => {
    const idSet = new Set(selectedLeadIdsForDraft);
    return rankedLeadQueue.filter((l) => idSet.has(l.id));
  }, [rankedLeadQueue, selectedLeadIdsForDraft]);

  const filteredDraftQueue = useMemo(() => {
    if (queueStatusFilter === 'All') return draftQueue;
    return draftQueue.filter((d) => d.status === queueStatusFilter);
  }, [draftQueue, queueStatusFilter]);

  const approvedDrafts = useMemo(
    () => draftQueue.filter((d) => d.status === 'Approved'),
    [draftQueue]
  );

  const appendDraftLog = (entries: Omit<DraftStatusLogEntry, 'id' | 'timestamp'>[]) => {
    const ts = new Date().toISOString();
    const mapped: DraftStatusLogEntry[] = entries.map((e, idx) => ({
      ...e,
      id: `dlog_${Date.now().toString(36)}_${idx}`,
      timestamp: ts,
    }));
    setDraftStatusLogs((prev) => [...mapped, ...prev].slice(0, 120));
  };

  const supplierRegions = useMemo(() => {
    const counts = new Map<string, number>();
    vault.suppliers.forEach((s) => {
      if (s.district) counts.set(s.district, (counts.get(s.district) || 0) + 1);
    });
    const top = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 7)
      .map(([d]) => d);
    return ['All', ...top];
  }, [vault.suppliers]);

  const orderStatusFilters = useMemo(() => {
    const seen = new Set<string>();
    vault.orders.forEach((o) => {
      if (o.status) seen.add(o.status);
      if (o.paymentStatus) seen.add(o.paymentStatus);
      if (o.fulfillmentStatus) seen.add(o.fulfillmentStatus);
    });
    return ['All', ...Array.from(seen)];
  }, [vault.orders]);

  const [lastResult, setLastResult] = useState<AgentFlowResult | null>(() => {
    const t0 = performance.now();
    const topOrders = vault.orders.slice(0, 5);
    const t1 = performance.now();
    return {
      agentId: 'order',
      commandText: 'Order Pulse Check',
      executedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      latencyMs: Math.max(0.4, Number((t1 - t0).toFixed(1))),
      headline: `${vault.stats.ordersCount} Orders Synced · ৳${vault.stats.totalGmvBdt.toLocaleString()} GMV`,
      summaryMetrics: [
        { label: 'Orders', value: `${vault.stats.ordersCount}` },
        { label: 'Pipeline GMV', value: `৳${Math.round(vault.stats.totalGmvBdt / 1000).toLocaleString()}K` },
        { label: 'Open', value: `${vault.stats.openProductionOrders}` },
      ],
      orders: topOrders,
      activityPayload: {
        type: 'SECTION_UPDATED',
        title: `Order Agent Checked ${vault.stats.ordersCount} Orders & Revenue Pulse`,
        detail: `GMV ৳${vault.stats.totalGmvBdt.toLocaleString()} · Open ${vault.stats.openProductionOrders} · AOV ৳${vault.stats.avgOrderValueBdt.toLocaleString()}`,
        routeOrSku: 'ORDERS // PULSE',
        actor: 'Order Agent',
      },
      logged: false,
    };
  });

  const agentCards = useMemo(
    () => [
      {
        id: 'order' as FlowAgentId,
        title: bn ? 'অর্ডার এজেন্ট' : 'Order Agent',
        metric: `${vault.stats.ordersCount} Orders`,
        sub: `৳${Math.round(vault.stats.totalGmvBdt / 1000).toLocaleString()}K GMV · ${vault.stats.openProductionOrders} Open`,
        accentHex: '#e11d48',
        icon: <ShoppingBag className="w-4 h-4" />,
      },
      {
        id: 'supplier' as FlowAgentId,
        title: bn ? 'সাপ্লায়ার এজেন্ট' : 'Supplier Agent',
        metric: `${vault.stats.suppliersCount.toLocaleString()} Suppliers`,
        sub: 'Capacity · MOQ · District Filter',
        accentHex: '#38bdf8',
        icon: <Factory className="w-4 h-4" />,
      },
      {
        id: 'catalog_crm' as FlowAgentId,
        title: bn ? 'ক্যাটালগ ও CRM এজেন্ট' : 'Catalog & CRM Agent',
        metric: `${vault.stats.productsCount} SKUs · ${vault.stats.customersCount.toLocaleString()}`,
        sub: 'SKUs · Buyers · LTV Segments',
        accentHex: '#10b981',
        icon: <Users className="w-4 h-4" />,
      },
      {
        id: 'rawx_stage' as FlowAgentId,
        title: bn ? 'RAWx স্টেজ এজেন্ট' : 'RAWx Stage Agent',
        metric: '3 Domains · 18 Stages',
        sub: 'RAWx · Arutemika · Storyboard',
        accentHex: '#facc15',
        icon: <Layers className="w-4 h-4" />,
      },
      {
        id: 'discovery' as FlowAgentId,
        title: bn ? 'লিড ডিসকভারি ও র‍্যাংকিং' : 'Lead Discovery',
        metric: `${rankedLeadQueue.length} Top Ranked`,
        sub: 'Score · Rank · AI / CRM',
        accentHex: '#f59e0b',
        icon: <Target className="w-4 h-4" />,
      },
      {
        id: 'outreach' as FlowAgentId,
        title: bn ? 'প্রোডাক্ট ড্রাফট ও রিভিউ' : 'Product Drafts & Review',
        metric: `${draftQueue.length} Queue · ${approvedDrafts.length} Appr`,
        sub: 'shop.handsandhead.com · Leads',
        accentHex: '#a855f7',
        icon: <MessageSquare className="w-4 h-4" />,
      },
    ],
    [
      bn,
      vault.stats.customersCount,
      vault.stats.openProductionOrders,
      vault.stats.ordersCount,
      vault.stats.productsCount,
      vault.stats.suppliersCount,
      vault.stats.totalGmvBdt,
      rankedLeadQueue.length,
      draftQueue.length,
      approvedDrafts.length,
    ]
  );

  const runAgent = (
    agentId: FlowAgentId,
    rawCmd?: string,
    overrides?: {
      supRegion?: string;
      supMaxMoq?: number | null;
      supMinCap?: number;
      orderStatus?: string;
      stageDomainId?: 'rawx_storefront' | 'arutemika_jp' | 'storyboard';
      stageMode?: 'shuffle' | 'section' | 'preview';
    }
  ) => {
    const cmd = (rawCmd ?? commandInput).trim();
    setSelectedAgent(agentId);
    setPhase('command');

    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const finishWithResult = (res: Omit<AgentFlowResult, 'executedAt' | 'latencyMs' | 'logged'>, autoLog = false) => {
      const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const built: AgentFlowResult = {
        ...res,
        executedAt: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        latencyMs: Math.max(0.3, Number((t1 - t0).toFixed(1))),
        logged: autoLog,
      };
      setPhase('agent');
      window.setTimeout(() => {
        setLastResult(built);
        setPhase('result');
      }, 90);
    };

    if (agentId === 'order') {
      const statusTarget = overrides?.orderStatus ?? orderStatusFilter;
      const q = cmd.toLowerCase();
      const matched = vault.orders.filter((o) => {
        if (statusTarget !== 'All') {
          const st = (o.status || '').toLowerCase();
          const ps = (o.paymentStatus || '').toLowerCase();
          const fs = (o.fulfillmentStatus || '').toLowerCase();
          const t = statusTarget.toLowerCase();
          if (st !== t && ps !== t && fs !== t) return false;
        }
        if (!q || /order|pulse|revenue|gmv|check/.test(q)) {
          if (statusTarget === 'All' && /paid|unpaid|open|completed|delivered|fulfilled|unfulfilled/.test(q)) {
            if (/unpaid/.test(q)) return (o.paymentStatus || '').toLowerCase() === 'unpaid';
            if (/paid/.test(q)) return (o.paymentStatus || '').toLowerCase() === 'paid';
            if (/open/.test(q)) return (o.status || '').toLowerCase() === 'open';
            if (/completed/.test(q)) return (o.status || '').toLowerCase() === 'completed';
            if (/unfulfilled/.test(q)) return (o.fulfillmentStatus || '').toLowerCase() === 'unfulfilled';
            if (/delivered|fulfilled/.test(q)) return (o.fulfillmentStatus || '').toLowerCase() === 'delivered' || (o.fulfillmentStatus || '').toLowerCase() === 'fulfilled';
          }
          return true;
        }
        return (
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          (o.company || '').toLowerCase().includes(q) ||
          o.skuSummary.toLowerCase().includes(q) ||
          o.destination.toLowerCase().includes(q)
        );
      });

      const subsetGmv = matched.reduce((acc, o) => acc + o.totalBdt, 0);
      const openCount = matched.filter(
        (o) => (o.status || '').toLowerCase() === 'open'
      ).length;

      finishWithResult({
        agentId: 'order',
        commandText: cmd || `Orders · ${statusTarget}`,
        headline: `${matched.length} Matched Orders · ৳${subsetGmv.toLocaleString()}`,
        summaryMetrics: [
          { label: 'Matched', value: `${matched.length}/${vault.stats.ordersCount}` },
          { label: 'Volume GMV', value: `৳${subsetGmv.toLocaleString()}` },
          { label: 'Open', value: `${openCount}` },
        ],
        orders: matched.slice(0, 6),
        activityPayload: {
          type: 'SECTION_UPDATED',
          title: `Order Agent: ${matched.length} Orders Checked (${statusTarget})`,
          detail: `Revenue Pulse ৳${subsetGmv.toLocaleString()} · ${openCount} Open Orders`,
          routeOrSku: matched[0]?.orderNumber || 'ORDERS // VAULT',
          actor: 'Order Agent',
        },
      });
      return;
    }

    if (agentId === 'supplier') {
      const regionVal = overrides?.supRegion ?? supRegion;
      const moqVal = overrides?.supMaxMoq !== undefined ? overrides.supMaxMoq : supMaxMoq;
      const minCapVal = overrides?.supMinCap ?? supMinCap;

      let qClean = cmd;
      let inferredDistrict = regionVal;
      for (const dist of supplierRegions) {
        if (dist !== 'All' && cmd.toLowerCase().includes(dist.toLowerCase())) {
          inferredDistrict = dist;
          qClean = qClean.replace(new RegExp(dist, 'ig'), '').trim();
          break;
        }
      }
      const moqMatch = cmd.match(/moq\s*<=?\s*(\d+)/i);
      const effectiveMoq = moqMatch ? Number(moqMatch[1]) : moqVal;
      if (moqMatch) {
        qClean = qClean.replace(moqMatch[0], '').trim();
      }

      const res = queryVaultSuppliers({
        query: /supplier|factory|filter|search|check|moq|cap/i.test(qClean) && qClean.length < 24 ? '' : qClean,
        division: 'All',
        district: inferredDistrict,
        compliance: 'All',
        maxMoq: effectiveMoq,
        only72hSample: false,
        page: 1,
        pageSize: 60,
      });

      const capacityFiltered = res.pageItems.filter(
        (s) => minCapVal === 0 || (s.capacityMonthly != null && s.capacityMonthly >= minCapVal)
      );

      finishWithResult({
        agentId: 'supplier',
        commandText:
          cmd ||
          `Region: ${inferredDistrict}${effectiveMoq ? ` · MOQ <= ${effectiveMoq}` : ''}${minCapVal ? ` · Cap >= ${minCapVal.toLocaleString()}` : ''}`,
        headline: `${res.totalMatched.toLocaleString()} Suppliers Found (${res.queryMs}ms)`,
        summaryMetrics: [
          { label: 'Matched', value: `${res.totalMatched.toLocaleString()}/${vault.stats.suppliersCount.toLocaleString()}` },
          { label: 'Bonded RMG', value: `${res.lwgGoldCount.toLocaleString()}` },
          { label: 'With Lead Time', value: `${res.sample72hCount.toLocaleString()}` },
        ],
        suppliers: capacityFiltered.slice(0, 6),
        activityPayload: {
          type: 'SECTION_UPDATED',
          title: `Supplier Agent Queried ${res.totalMatched.toLocaleString()} Suppliers`,
          detail: `Region ${inferredDistrict} · ${effectiveMoq ? `MOQ <= ${effectiveMoq}` : 'All MOQ'} · ${res.lwgGoldCount} Bonded/Audited`,
          routeOrSku: `SUPPLIERS // ${inferredDistrict.toUpperCase()}`,
          actor: 'Supplier Agent',
        },
      });
      return;
    }

    if (agentId === 'catalog_crm') {
      const q = cmd.toLowerCase();
      const searchClean = /catalog|crm|sku|customer|buyer|check|all/i.test(q) && q.length < 20 ? '' : cmd;

      const custRes = queryVaultCustomers({
        query: searchClean,
        segment: 'All',
        branch: 'ALL',
        sortBy: 'ltv_desc',
        page: 1,
        pageSize: 5,
      });

      const matchedProducts = vault.products.filter((p) => {
        if (!searchClean) return true;
        const s = searchClean.toLowerCase();
        return (
          p.sku.toLowerCase().includes(s) ||
          p.title.toLowerCase().includes(s) ||
          p.collection.toLowerCase().includes(s) ||
          (p.gsmOrMm || '').toLowerCase().includes(s) ||
          p.category.toLowerCase().includes(s)
        );
      });

      finishWithResult({
        agentId: 'catalog_crm',
        commandText: cmd || `Catalog (${vault.stats.productsCount} SKUs) & CRM (${vault.stats.customersCount.toLocaleString()} Customers)`,
        headline: `${matchedProducts.length} SKUs & ${custRes.totalMatched.toLocaleString()} Buyers Matched`,
        summaryMetrics: [
          { label: 'SKUs', value: `${matchedProducts.length}/${vault.stats.productsCount}` },
          { label: 'Customers', value: `${custRes.totalMatched.toLocaleString()}` },
          { label: 'Repeat Rate', value: `${custRes.repeatRatePct}%` },
        ],
        products: matchedProducts.slice(0, 4),
        customers: custRes.pageItems.slice(0, 4),
        activityPayload: {
          type: 'SKU_PUSHED',
          title: `Catalog & CRM Agent Synced ${matchedProducts.length} SKUs & ${custRes.totalMatched.toLocaleString()} Buyers`,
          detail: `Top SKU: ${matchedProducts[0]?.sku || '—'} · CRM Pool LTV ৳${Math.round(custRes.totalLtvBdt / 1_000_000).toLocaleString()}M`,
          routeOrSku: matchedProducts[0]?.sku ? `SKU // ${matchedProducts[0].sku}` : 'CRM // VAULT',
          actor: 'Catalog & CRM Agent',
        },
      });
      return;
    }

    if (agentId === 'discovery') {
      const nextQ = cmd && !/discover|lead|rank|prospect/i.test(cmd) ? cmd : leadQuery;
      if (nextQ !== leadQuery) setLeadQuery(nextQ);
      setDiscoveryError(null);
      finishWithResult({
        agentId: 'discovery',
        commandText: cmd || `Lead Discovery · ${leadCategory} · Top ${leadBatchLimit}`,
        headline: `${rankedLeadQueue.length} Ranked Leads (${leadCategory} · ${leadSegment})`,
        summaryMetrics: [
          { label: 'Ranked', value: `${rankedLeadQueue.length}` },
          { label: 'Top Matches', value: `${rankedLeadQueue.filter((l) => l.status === 'Top Match').length}` },
          { label: 'Batch Cap', value: `${leadBatchLimit}` },
        ],
        activityPayload: {
          type: 'SECTION_UPDATED',
          title: `Lead Discovery Ranked ${rankedLeadQueue.length} Prospects (${leadCategory})`,
          detail: `Top score ${rankedLeadQueue[0]?.score ?? 0}/100 · Segment ${leadSegment}`,
          routeOrSku: `LEADS // ${leadCategory.toUpperCase()}`,
          actor: 'Lead Discovery Agent',
        },
      });
      return;
    }

    if (agentId === 'outreach') {
      const searchStr =
        cmd && !/outreach|message|whatsapp|campaign|customer|draft|review|product/i.test(cmd)
          ? cmd
          : productPickerQuery;
      if (searchStr !== productPickerQuery) setProductPickerQuery(searchStr);
      finishWithResult({
        agentId: 'outreach',
        commandText: cmd || 'Product-Driven Message Draft & Review Queue',
        headline: `${shopDraftCatalog.length} Synced Products · ${draftQueue.length} Drafts in Review Queue`,
        summaryMetrics: [
          { label: 'Products', value: `${shopDraftCatalog.length}` },
          { label: 'Top Leads', value: `${rankedLeadQueue.length}` },
          { label: 'Approved', value: `${approvedDrafts.length}` },
        ],
        activityPayload: {
          type: 'SECTION_UPDATED',
          title: `Product Draft Queue Opened (${draftQueue.length} Drafts · ${approvedDrafts.length} Approved)`,
          detail: `${shopDraftCatalog.length} synced products · ${rankedLeadQueue.length} Top Leads ready`,
          routeOrSku: activeDraftProduct?.title || 'DRAFT // REVIEW',
          actor: 'Product Draft Agent',
        },
      });
      return;
    }

    // RAWx Stage Agent: Shuffle, Section Update, or Live Domain Preview (RAWx / Arutemika / Storyboard)
    const mode = overrides?.stageMode ?? (/arutemika|storyboard|rawx/i.test(cmd) ? 'preview' : 'shuffle');
    const domainId =
      overrides?.stageDomainId ??
      (/arutemika/i.test(cmd)
        ? 'arutemika_jp'
        : /storyboard/i.test(cmd)
          ? 'storyboard'
          : 'rawx_storefront');

    if (mode === 'shuffle') {
      dispatch({ type: 'SHUFFLE_TEMPLATE_DRAMATIC' });
      const evt = emitRawxActivity({
        type: 'REEL_SHUFFLE',
        title: `RAWx Stage Agent Shuffled ${state.activeTemplateKey} Reels (+1/+200/+30)`,
        detail: `Cycled ${state.templates[state.activeTemplateKey]?.length || 0} sections without neighbor repeats`,
        routeOrSku: `/stage/${state.activeTemplateKey.toLowerCase()}`,
        actor: 'RAWx Stage Agent',
      });
      finishWithResult(
        {
          agentId: 'rawx_stage',
          commandText: cmd || 'Shuffle RAWx Reels (+1/+200/+30)',
          headline: `Reels Shuffled · Logged to RAWx লাইভ অ্যাক্টিভিটি`,
          summaryMetrics: [
            { label: 'Template', value: state.activeTemplateKey },
            { label: 'Stride', value: '+1/+200/+30' },
            { label: 'Event ID', value: evt.timeDisplay },
          ],
          stageActionLabel: 'Open Live RAWx Stage',
          activityPayload: {
            type: 'REEL_SHUFFLE',
            title: evt.title,
            detail: evt.detail,
            routeOrSku: evt.routeOrSku,
            actor: 'RAWx Stage Agent',
          },
        },
        true
      );
      return;
    }

    if (mode === 'section') {
      dispatch({ type: 'RUN_QA_AUTO_FIX' });
      const evt = emitRawxActivity({
        type: 'SECTION_UPDATED',
        title: `RAWx Stage Agent Updated ${state.activeTemplateKey} Sections`,
        detail: `Zero italics verified · Schema synced for RAWx, Arutemika & Storyboard`,
        routeOrSku: `/sections/${state.activeTemplateKey.toLowerCase()}`,
        actor: 'RAWx Stage Agent',
      });
      finishWithResult(
        {
          agentId: 'rawx_stage',
          commandText: cmd || 'Update Stage Sections & Verify Schema',
          headline: `Sections Patched · Logged to RAWx লাইভ অ্যাক্টিভিটি`,
          summaryMetrics: [
            { label: 'Sections', value: `${state.templates[state.activeTemplateKey]?.length || 0}` },
            { label: 'Italics', value: '0 Violations' },
            { label: 'Event Time', value: evt.timeDisplay },
          ],
          stageActionLabel: 'Inspect Studio Canvas',
          activityPayload: {
            type: 'SECTION_UPDATED',
            title: evt.title,
            detail: evt.detail,
            routeOrSku: evt.routeOrSku,
            actor: 'RAWx Stage Agent',
          },
        },
        true
      );
      return;
    }

    // Live domain preview: RAWx, Arutemika, Storyboard
    const chosenSite = RAWX_PREVIEW_DOMAINS.find((d) => d.id === domainId) || RAWX_PREVIEW_DOMAINS[0];
    const evt = emitRawxActivity({
      type: 'LIVE_DOMAIN_OPENED',
      title: `RAWx Stage Agent Launched ${chosenSite.label} Preview`,
      detail:
        chosenSite.id === 'arutemika_jp'
          ? 'Arutemika (Independent Real Leather Exporter · arutemika.com) opened in native stage'
          : `${chosenSite.domain} opened inside native stage with instant ← BACK`,
      routeOrSku: chosenSite.domain,
      actor: 'RAWx Stage Agent',
    });

    dispatch({
      type: 'OPEN_LIVE_BROWSER',
      payload: { open: true, siteId: chosenSite.id },
    });

    finishWithResult(
      {
        agentId: 'rawx_stage',
        commandText: cmd || `Preview ${chosenSite.label} (${chosenSite.domain})`,
        headline: `${chosenSite.label} Stage Mounted · Logged to Feed`,
        summaryMetrics: [
          { label: 'Domain', value: chosenSite.domain },
          { label: 'Stage', value: chosenSite.label },
          { label: 'Time', value: evt.timeDisplay },
        ],
        activityPayload: {
          type: 'LIVE_DOMAIN_OPENED',
          title: evt.title,
          detail: evt.detail,
          routeOrSku: evt.routeOrSku,
          actor: 'RAWx Stage Agent',
        },
      },
      true
    );
  };

  const handleSmartCommandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = commandInput.trim();
    const q = raw.toLowerCase();
    if (
      raw &&
      state.swarm.brainMode !== 'local' &&
      !isSingleIntentFastLookup(raw, false) &&
      /\b(create|add|spawn|build|generate|make|launch|update|edit|patch|adjust|restock|dispatch|book|quote|rfq|discount|promo|campaign|eid|boishakh|section|hero|banner|copy|translate|bangla|write|draft)\b|তৈরি|যোগ|অর্ডার তৈরি|কুরিয়ার|বুক|ডিসকাউন্ট|সেকশন|ব্যানার|আপডেট|স্টক/.test(
        q
      )
    ) {
      dispatch({ type: 'SET_SWARM_PROMPT', payload: raw });
      executeSwarmDirective('custom', raw);
      return;
    }
    if (/discover|prospect|lead|rank|t-?shirt|hoodie|trouser|sweatshirt/.test(q)) {
      runAgent('discovery', commandInput);
      return;
    }
    if (/outreach|whatsapp|notify|blast|follow[- ]?up|restock alert/.test(q)) {
      runAgent('outreach', commandInput);
      return;
    }
    if (/supplier|factory|moq|gazipur|savar|dhaka|chattogram|lwg|capacity/.test(q)) {
      runAgent('supplier', commandInput);
      return;
    }
    if (/sku|product|catalog|customer|buyer|crm|japan|eu|vip|gsm|leather/.test(q)) {
      runAgent('catalog_crm', commandInput);
      return;
    }
    if (/shuffle|reel|stage|section|rawx|arutemika|storyboard|preview|domain/.test(q)) {
      runAgent('rawx_stage', commandInput);
      return;
    }
    if (/order|gmv|revenue|po|paid|lc|shipped/.test(q)) {
      runAgent('order', commandInput);
      return;
    }
    runAgent(selectedAgent, commandInput);
  };

  const handleRunExternalDiscovery = async () => {
    setDiscoveryError(null);
    if (discoveryProvider === 'vault_only') {
      setExternalLeads([]);
      setDiscoveryCitations([]);
      runAgent('discovery', leadQuery || `Vault Discovery · ${leadCategory}`);
      return;
    }

    if (discoveryProvider === 'webhook' && !/^https:\/\/.+/i.test(discoveryWebhookUrl.trim())) {
      setDiscoveryError('Enter a valid public https:// discovery webhook or endpoint URL.');
      return;
    }

    setDiscoveryBusy(true);
    try {
      const localSummary = localLeadDiscovery.leads.slice(0, 10).map((l) => ({
        name: l.name,
        company: l.company,
        segment: l.segment,
        category: l.category,
        score: l.score,
      }));

      const res = await fetch('/api/gemini/swarm/discover-leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: leadCategory,
          segment: leadSegment,
          query: leadQuery.trim(),
          batchLimit: leadBatchLimit,
          provider: discoveryProvider,
          webhookUrl: discoveryWebhookUrl.trim(),
          localCandidates: localSummary,
        }),
      });
      const raw = await res.text();
      const parsed = parseJsonSafely<Record<string, unknown>>(raw);
      if (!res.ok || parsed?.ok === false) {
        throw new Error(formatSafeError(parsed?.error ?? parsed?.message ?? raw, `Discovery failed (HTTP ${res.status})`));
      }
      const returnedLeads = Array.isArray(parsed?.leads)
        ? (parsed.leads as Array<Omit<RankedLeadItem, 'status'> & { status?: LeadStatus }>).map((l) => ({
            ...l,
            status: (leadStatusMap[l.id] || l.status || (l.score >= 80 ? 'Top Match' : 'New')) as LeadStatus,
          }))
        : [];
      setExternalLeads(returnedLeads);
      setDiscoveryCitations(
        Array.isArray(parsed?.citations) ? (parsed.citations as Array<{ url: string; title?: string }>) : []
      );
      runAgent('discovery', leadQuery || `${discoveryProvider} · ${leadCategory}`);
    } catch (err: unknown) {
      setDiscoveryError(formatSafeError(err, 'Lead discovery request failed.'));
    } finally {
      setDiscoveryBusy(false);
    }
  };

  const handleSendLeadToOutreach = (lead: RankedLeadItem) => {
    updateLeadStatus(lead.id, 'Drafted');
    setSelectedLeadIdsForDraft((prev) => (prev.includes(lead.id) ? prev : [lead.id, ...prev]));
    setOutreachConfirmed(false);
    runAgent('outreach', `Draft · ${lead.company || lead.name}`);
  };

  const handleSyncShopProducts = async () => {
    setShopSyncBusy(true);
    setShopSyncFeedback(null);
    try {
      const res = await fetch('/api/admin/pod/sync-shop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const raw = await res.text();
      const parsed = parseJsonSafely<{
        ok?: boolean;
        products?: Record<string, unknown>[];
        sourceUrl?: string;
        error?: unknown;
      }>(raw);
      if (!res.ok || !parsed?.ok || !Array.isArray(parsed.products)) {
        throw new Error(
          formatSafeError(
            parsed?.error ?? (raw && !raw.trim().startsWith('<') ? raw : null),
            `HTTP ${res.status} syncing shop.handsandhead.com`
          )
        );
      }
      setSyncedShopRaw(parsed.products);
      saveSyncedShopProductsRaw(parsed.products);
      if (parsed.products[0]?.['id']) {
        setSelectedDraftProductId(String(parsed.products[0]['id']));
      }
      setShopSyncFeedback({
        ok: true,
        text: `Synced ${parsed.products.length} product(s) from ${parsed.sourceUrl || 'shop.handsandhead.com'}.`,
      });
    } catch (err: unknown) {
      setShopSyncFeedback({
        ok: false,
        text: formatSafeError(err, 'Failed to sync shop.handsandhead.com products.'),
      });
    } finally {
      setShopSyncBusy(false);
    }
  };

  const enqueueGeneratedDrafts = (rows: ProductDraftQueueItem[], sourceLabel: string) => {
    setDraftQueue((prev) => [...rows, ...prev]);
    rows.forEach((r) => updateLeadStatus(r.leadId, 'Drafted'));
    appendDraftLog(
      rows.map((r) => ({
        draftId: r.id,
        leadName: r.company ? `${r.company} (${r.leadName})` : r.leadName,
        productTitle: r.productTitle,
        status: 'Draft',
        note: `Created via ${sourceLabel}`,
      }))
    );
    setOutreachConfirmed(false);
    setOutreachStatusMsg({
      ok: true,
      text: bn
        ? `${rows.length}টি ড্রাফট রিভিউ কিউ-তে যোগ হয়েছে। পাঠানোর আগে অ্যাপ্রুভ করুন।`
        : `Generated ${rows.length} draft(s) in Review Queue with status "Draft". Approve before sending.`,
    });
  };

  const handleGenerateTemplateDrafts = () => {
    setOutreachStatusMsg(null);
    if (!activeDraftProduct) {
      setOutreachStatusMsg({ ok: false, text: 'Select or sync a product first.' });
      return;
    }
    if (selectedTopLeads.length === 0) {
      setOutreachStatusMsg({ ok: false, text: 'Select at least one Top Lead to draft for.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const newRows: ProductDraftQueueItem[] = selectedTopLeads.map((lead) => ({
      id: `drf_${Date.now().toString(36)}_${lead.id}`,
      leadId: lead.id,
      customerId: lead.customerId,
      leadName: lead.name,
      company: lead.company,
      email: lead.email,
      phone: lead.phone,
      segment: lead.segment,
      category: lead.category,
      score: lead.score,
      matchReason: lead.matchReason,
      productId: activeDraftProduct.id,
      productTitle: activeDraftProduct.title,
      productCategory: activeDraftProduct.category,
      productPrice: activeDraftProduct.priceDisplay,
      productSizes: activeDraftProduct.sizes,
      productUrl: activeDraftProduct.productUrl,
      tone: draftTone,
      message: buildPersonalizedProductDraft({
        lead,
        product: activeDraftProduct,
        tone: draftTone,
        note: draftNote,
      }),
      status: 'Draft',
      createdAt: nowIso,
      updatedAt: nowIso,
    }));
    enqueueGeneratedDrafts(newRows, 'Product Template');
  };

  const handleGenerateGeminiDrafts = async () => {
    setOutreachStatusMsg(null);
    if (!activeDraftProduct || selectedTopLeads.length === 0) {
      setOutreachStatusMsg({
        ok: false,
        text: 'Select a synced product and at least one Top Lead first.',
      });
      return;
    }
    setAiDraftBusy(true);
    try {
      const res = await fetch('/api/gemini/swarm/draft-messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product: activeDraftProduct,
          tone: draftTone,
          note: draftNote.trim(),
          leads: selectedTopLeads.map((l) => ({
            leadId: l.id,
            name: l.name,
            company: l.company || '',
            segment: l.segment,
            category: l.category,
            city: l.city || '',
            country: l.country || '',
            matchReason: l.matchReason,
          })),
        }),
      });
      const raw = await res.text();
      const parsed = parseJsonSafely<{
        ok?: boolean;
        drafts?: Array<{ leadId: string; message: string }>;
        error?: unknown;
      }>(raw);
      if (!res.ok || !parsed?.ok || !Array.isArray(parsed.drafts)) {
        throw new Error(
          formatSafeError(parsed?.error ?? raw, `AI draft request failed (HTTP ${res.status})`)
        );
      }
      const msgByLead = new Map(parsed.drafts.map((d) => [d.leadId, d.message]));
      const nowIso = new Date().toISOString();
      const newRows: ProductDraftQueueItem[] = selectedTopLeads.map((lead) => ({
        id: `drf_${Date.now().toString(36)}_${lead.id}`,
        leadId: lead.id,
        customerId: lead.customerId,
        leadName: lead.name,
        company: lead.company,
        email: lead.email,
        phone: lead.phone,
        segment: lead.segment,
        category: lead.category,
        score: lead.score,
        matchReason: lead.matchReason,
        productId: activeDraftProduct.id,
        productTitle: activeDraftProduct.title,
        productCategory: activeDraftProduct.category,
        productPrice: activeDraftProduct.priceDisplay,
        productSizes: activeDraftProduct.sizes,
        productUrl: activeDraftProduct.productUrl,
        tone: draftTone,
        message:
          msgByLead.get(lead.id) ||
          buildPersonalizedProductDraft({
            lead,
            product: activeDraftProduct,
            tone: draftTone,
            note: draftNote,
          }),
        status: 'Draft',
        createdAt: nowIso,
        updatedAt: nowIso,
      }));
      enqueueGeneratedDrafts(newRows, 'Gemini AI');
    } catch (err: unknown) {
      setOutreachStatusMsg({
        ok: false,
        text: formatSafeError(err, 'AI draft generation failed.'),
      });
    } finally {
      setAiDraftBusy(false);
    }
  };

  const updateDraftMessageText = (draftId: string, nextText: string) => {
    setDraftQueue((prev) =>
      prev.map((row) =>
        row.id === draftId ? { ...row, message: nextText, updatedAt: new Date().toISOString() } : row
      )
    );
  };

  const setDraftReviewStatus = (draftId: string, nextStatus: ReviewDraftStatus, note?: string) => {
    const target = draftQueue.find((d) => d.id === draftId);
    setDraftQueue((prev) =>
      prev.map((row) =>
        row.id === draftId
          ? {
              ...row,
              status: nextStatus,
              statusNote: note || row.statusNote,
              updatedAt: new Date().toISOString(),
            }
          : row
      )
    );
    if (target && target.status !== nextStatus) {
      appendDraftLog([
        {
          draftId: target.id,
          leadName: target.company ? `${target.company} (${target.leadName})` : target.leadName,
          productTitle: target.productTitle,
          status: nextStatus,
          note: note || `Marked ${nextStatus} by operator`,
        },
      ]);
    }
  };

  const removeDraftFromQueue = (draftId: string) => {
    setDraftQueue((prev) => prev.filter((d) => d.id !== draftId));
  };

  const copyDraftMessage = (row: ProductDraftQueueItem) => {
    navigator.clipboard.writeText(row.message).catch(() => {});
    setCopiedDraftId(row.id);
    window.setTimeout(() => setCopiedDraftId((cur) => (cur === row.id ? null : cur)), 1600);
  };

  const handleConfirmOutreachDispatch = async () => {
    setOutreachStatusMsg(null);
    if (!outreachConfirmed) {
      setOutreachStatusMsg({
        ok: false,
        text: bn
          ? 'পাঠানোর আগে রিভিউ ও কনফার্ম চেকবক্স টিক দিন।'
          : 'Check the explicit approval confirmation box before dispatching.',
      });
      return;
    }
    if (approvedDrafts.length === 0) {
      setOutreachStatusMsg({
        ok: false,
        text: bn
          ? 'পাঠানোর জন্য অন্তত ১টি Approved ড্রাফট প্রয়োজন।'
          : 'Approve at least one draft in the Review Queue before dispatching.',
      });
      return;
    }
    const hook = outreachWebhookUrl.trim();
    if (!/^https:\/\/.+/i.test(hook)) {
      setOutreachStatusMsg({
        ok: false,
        text: bn
          ? 'বৈধ https:// Webhook বা Apps Script URL দিন।'
          : 'Enter a valid public https:// Webhook or Apps Script URL.',
      });
      return;
    }
    try {
      window.localStorage.setItem(SWARM_OUTREACH_WEBHOOK_KEY, hook);
    } catch {}

    setOutreachBusy(true);
    try {
      const payloadMessages = approvedDrafts.map((d) => ({
        draftId: d.id,
        leadId: d.leadId,
        customerId: d.customerId || d.leadId,
        name: d.leadName,
        company: d.company || '',
        email: d.email || '',
        phone: d.phone || '',
        segment: d.segment,
        productId: d.productId,
        productTitle: d.productTitle,
        productUrl: d.productUrl,
        message: d.message,
      }));

      const res = await fetch('/api/outreach/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          webhookUrl: hook,
          channel: 'agentic_product_draft_queue',
          confirmed: true,
          messages: payloadMessages,
        }),
      });
      const raw = await res.text();
      const parsed = parseJsonSafely<Record<string, unknown>>(raw);
      if (!res.ok || !parsed?.ok) {
        throw new Error(formatSafeError(parsed?.error ?? parsed?.message ?? raw, `HTTP ${res.status}`));
      }
      const dispatchedAt = new Date().toISOString();
      const httpCode = String(parsed.httpStatus || 200);
      const sentIds = new Set(approvedDrafts.map((d) => d.id));
      setDraftQueue((prev) =>
        prev.map((row) =>
          sentIds.has(row.id)
            ? {
                ...row,
                status: 'Dispatched',
                statusNote: `Dispatched HTTP ${httpCode}`,
                dispatchedAt,
                updatedAt: dispatchedAt,
              }
            : row
        )
      );
      appendDraftLog(
        approvedDrafts.map((d) => ({
          draftId: d.id,
          leadName: d.company ? `${d.company} (${d.leadName})` : d.leadName,
          productTitle: d.productTitle,
          status: 'Dispatched',
          note: `Dispatched to webhook (HTTP ${httpCode})`,
        }))
      );
      emitRawxActivity({
        type: 'SECTION_UPDATED',
        title: `Dispatched ${approvedDrafts.length} Approved Product Draft(s)`,
        detail: `${approvedDrafts[0]?.productTitle || 'Product Outreach'} · HTTP ${httpCode}`,
        routeOrSku: approvedDrafts[0]?.productUrl || 'OUTREACH // DISPATCH',
        actor: 'Product Draft Agent',
      });
      setOutreachStatusMsg({
        ok: true,
        text: bn
          ? `${approvedDrafts.length}টি Approved ড্রাফট ডিসপ্যাচ সম্পন্ন (HTTP ${httpCode})।`
          : `Dispatched ${approvedDrafts.length} approved draft(s) and logged as Dispatched (HTTP ${httpCode}).`,
      });
      setOutreachConfirmed(false);
    } catch (err: unknown) {
      setOutreachStatusMsg({
        ok: false,
        text: formatSafeError(err, 'Outreach dispatch failed.'),
      });
    } finally {
      setOutreachBusy(false);
    }
  };

  const handleApplyAndLogToFeed = () => {
    if (!lastResult) return;
    if (!lastResult.logged) {
      emitRawxActivity({
        ...lastResult.activityPayload,
        source: 'in_app',
      });
      setLastResult({ ...lastResult, logged: true });
    }
    dispatch({
      type: 'SET_TOAST',
      payload: bn
        ? 'RAWx লাইভ অ্যাক্টিভিটি ফিডে লগ হয়েছে'
        : `Applied & logged by ${lastResult.activityPayload.actor}`,
    });
  };

  const activeAgentMeta = agentCards.find((a) => a.id === selectedAgent) || agentCards[0];

  return (
    <section className="space-y-4">
      {/* Locked Vault Bar + AI ASSISTANT Identity */}
      <div className="rounded-xl hh-section-shell p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-lg bg-[#e11d48] text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="text-sm font-bold text-white truncate">
              {bn ? 'এজেন্টিক ফ্লো ও ৪-এজেন্ট সোয়ার্ম' : 'Agent Swarm & Agentic Flow'}
            </div>
            <div className="text-[11px] font-mono text-zinc-400 tabular-nums truncate">
              AI ASSISTANT · {vault.stats.customersCount.toLocaleString()} CUST ·{' '}
              {vault.stats.suppliersCount.toLocaleString()} SUP · {vault.stats.ordersCount} ORD ·{' '}
              {vault.stats.productsCount} SKUS
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] font-mono text-zinc-400 shrink-0">
          <Database className="w-3.5 h-3.5 text-[#10b981]" />
          <span>{vault.stats.indexBuildMs}ms Indexed Vault</span>
        </div>
      </div>

      {/* 1. Short Command Trigger Bar */}
      <form
        onSubmit={handleSmartCommandSubmit}
        className="rounded-xl hh-section-shell p-3.5 space-y-3"
      >
        <div className="flex items-center gap-2">
          <div className="flex-1 flex items-center gap-2.5 px-3 h-10 rounded-lg bg-[#050507] border border-white/[0.12] focus-within:border-[#e11d48]">
            <span aria-hidden="true" className="text-lg leading-none text-zinc-400 shrink-0">
              ⌕
            </span>
            <input
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              aria-label="Agentic command input"
              placeholder={
                bn
                  ? 'অর্ডার, সাপ্লায়ার MOQ, SKU বা RAWx স্টেজ কমান্ড লিখুন...'
                  : 'Ask Order, Supplier MOQ, SKU/CRM, or RAWx Stage Agent...'
              }
              className="flex-1 bg-transparent text-xs text-zinc-100 placeholder:text-zinc-500 outline-none"
            />
          </div>

          <button
            type="submit"
            className="h-10 px-4 rounded-lg bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{bn ? 'ফ্লো চালান' : 'Run Flow'}</span>
          </button>
        </div>

        {/* Short Instant Command Triggers */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => runAgent('order', 'Orders & Revenue Pulse')}
            className="px-2.5 py-1 rounded-md bg-[#101019] hover:bg-white/[0.08] border border-white/[0.08] text-[11px] font-mono text-zinc-300 hover:text-white cursor-pointer"
          >
            Orders Pulse
          </button>
          <button
            type="button"
            onClick={() => runAgent('supplier', 'Gazipur MOQ <= 300', { supRegion: 'Gazipur', supMaxMoq: 300 })}
            className="px-2.5 py-1 rounded-md bg-[#101019] hover:bg-white/[0.08] border border-white/[0.08] text-[11px] font-mono text-zinc-300 hover:text-white cursor-pointer"
          >
            Gazipur MOQ &lt;= 300
          </button>
          <button
            type="button"
            onClick={() => runAgent('catalog_crm', 'Japan & Hide SKUs')}
            className="px-2.5 py-1 rounded-md bg-[#101019] hover:bg-white/[0.08] border border-white/[0.08] text-[11px] font-mono text-zinc-300 hover:text-white cursor-pointer"
          >
            CRM &amp; Hide SKUs
          </button>
          <button
            type="button"
            onClick={() => runAgent('rawx_stage', 'Shuffle RAWx Reels', { stageMode: 'shuffle' })}
            className="px-2.5 py-1 rounded-md bg-[#101019] hover:bg-white/[0.08] border border-white/[0.08] text-[11px] font-mono text-zinc-300 hover:text-white cursor-pointer"
          >
            Shuffle RAWx Reels
          </button>
          <button
            type="button"
            onClick={() => runAgent('discovery', 'Top Lead Discovery')}
            className="px-2.5 py-1 rounded-md bg-[#101019] hover:bg-white/[0.08] border border-white/[0.08] text-[11px] font-mono text-zinc-300 hover:text-white cursor-pointer"
          >
            Top Lead Discovery
          </button>
          <button
            type="button"
            onClick={() => runAgent('outreach', 'Product Drafts & Review Queue')}
            className="px-2.5 py-1 rounded-md bg-[#101019] hover:bg-white/[0.08] border border-white/[0.08] text-[11px] font-mono text-zinc-300 hover:text-white cursor-pointer"
          >
            Drafts &amp; Review ({draftQueue.length})
          </button>
        </div>
      </form>

      {/* 2. Specialized Agents Grid */}
      <div
        className={`grid gap-3 ${
          compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6'
        }`}
      >
        {agentCards.map((ag) => {
          const active = selectedAgent === ag.id;
          return (
            <button
              key={ag.id}
              type="button"
              onClick={() => runAgent(ag.id)}
              className={`group text-left rounded-xl p-4 flex flex-col justify-between gap-3 cursor-pointer hh-card-box ${
                active ? 'hh-card-box-active' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="w-8 h-8 rounded-lg bg-[#101019] border border-white/[0.10] text-zinc-200 group-hover:text-white flex items-center justify-center">
                  {ag.icon}
                </span>
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: ag.accentHex }}
                  className={`h-1 rounded-full transition-all duration-200 hh-motion-indicator ${
                    active ? 'w-9 opacity-100' : 'w-5 opacity-60 group-hover:w-8 group-hover:opacity-100'
                  }`}
                />
              </div>

              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-bold text-white truncate">{ag.title}</div>
                <div className="text-sm font-display font-bold text-zinc-100 tabular-nums truncate">
                  {ag.metric}
                </div>
                <div className="text-[11px] font-mono text-zinc-400 truncate">{ag.sub}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* 3. Step-by-Step Agentic Flow Execution Stage (Command -> Agent -> Result) */}
      <div className="rounded-xl hh-section-shell p-4 space-y-4">
        {/* Step-by-Step Pipeline Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.09]">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span
              className={`px-2.5 py-1 rounded-md border ${
                phase === 'command'
                  ? 'bg-[#e11d48] text-white border-[#e11d48]'
                  : 'bg-[#101019] text-zinc-200 border-white/[0.10]'
              }`}
            >
              1. Command
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-zinc-600" />
            <span
              className={`px-2.5 py-1 rounded-md border ${
                phase === 'agent'
                  ? 'bg-[#facc15] text-[#050507] border-[#facc15] font-bold'
                  : 'bg-[#101019] text-zinc-200 border-white/[0.10]'
              }`}
            >
              2. {activeAgentMeta.title}
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-zinc-600" />
            <span
              className={`px-2.5 py-1 rounded-md border ${
                phase === 'result'
                  ? 'bg-[#10b981]/15 text-[#10b981] border-[#10b981]/40 font-semibold'
                  : 'bg-[#101019] text-zinc-400 border-white/[0.10]'
              }`}
            >
              3. Result {lastResult ? `(${lastResult.latencyMs}ms)` : ''}
            </span>
          </div>

          {lastResult && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const p = commandInput.trim() || lastResult.commandText || lastResult.headline;
                  dispatch({ type: 'SET_SWARM_PROMPT', payload: p });
                  escalateToGemini(p);
                }}
                className="h-8 px-3 rounded-lg bg-[#101019] hover:bg-white/[0.08] border border-white/[0.14] text-[#facc15] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{bn ? 'হাইব্রিড সোয়ার্ম চালান' : 'Escalate to Gemini'}</span>
              </button>
              <button
                type="button"
                onClick={handleApplyAndLogToFeed}
                className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  lastResult.logged
                    ? 'bg-[#10b981]/15 border border-[#10b981]/40 text-[#10b981]'
                    : 'bg-[#e11d48] hover:bg-[#be123c] text-white'
                }`}
              >
                {lastResult.logged ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>{bn ? 'ফিডে লগ হয়েছে' : 'Logged to Feed'}</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>{bn ? 'অ্যাডমিন ফিডে লগ করুন' : 'Apply & Log to Feed'}</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Interactive Agent-Specific Controls */}
        {selectedAgent === 'order' && (
          <div className="flex flex-wrap items-center gap-1.5">
            {orderStatusFilters.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setOrderStatusFilter(st);
                  runAgent('order', `Orders · ${st}`, { orderStatus: st });
                }}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono cursor-pointer border transition-colors ${
                  orderStatusFilter === st
                    ? 'bg-[#e11d48] text-white border-[#e11d48]'
                    : 'bg-[#050507] text-zinc-400 border-white/[0.08] hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        )}

        {selectedAgent === 'supplier' && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {supplierRegions.map((reg) => (
                <button
                  key={reg}
                  type="button"
                  onClick={() => {
                    setSupRegion(reg);
                    runAgent('supplier', `Suppliers · ${reg}`, { supRegion: reg });
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono cursor-pointer border transition-colors ${
                    supRegion === reg
                      ? 'bg-[#38bdf8] text-[#050507] border-[#38bdf8] font-bold'
                      : 'bg-[#050507] text-zinc-400 border-white/[0.08] hover:text-white'
                  }`}
                >
                  {reg}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {SUPPLIER_MOQ_CAPS.map((m) => (
                <button
                  key={m.label}
                  type="button"
                  onClick={() => {
                    setSupMaxMoq(m.value);
                    runAgent('supplier', `Suppliers · ${supRegion} · ${m.label}`, { supMaxMoq: m.value });
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono cursor-pointer border transition-colors ${
                    supMaxMoq === m.value
                      ? 'bg-[#facc15] text-[#050507] border-[#facc15] font-bold'
                      : 'bg-[#050507] text-zinc-400 border-white/[0.08] hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
              {SUPPLIER_CAP_MINS.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => {
                    setSupMinCap(c.value);
                    runAgent('supplier', `Suppliers · ${c.label}`, { supMinCap: c.value });
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono cursor-pointer border transition-colors ${
                    supMinCap === c.value
                      ? 'bg-white text-[#050507] border-white font-bold'
                      : 'bg-[#050507] text-zinc-400 border-white/[0.08] hover:text-white'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {selectedAgent === 'catalog_crm' && (
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'SKUs + Customers' },
                { id: 'skus', label: `${vault.stats.productsCount} SKUs Only` },
                { id: 'customers', label: `${vault.stats.customersCount.toLocaleString()} Customers Only` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setCrmFocus(opt.id);
                  if (!lastResult || lastResult.agentId !== 'catalog_crm') {
                    runAgent('catalog_crm');
                  }
                }}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono cursor-pointer border transition-colors ${
                  crmFocus === opt.id
                    ? 'bg-[#10b981] text-[#050507] border-[#10b981] font-bold'
                    : 'bg-[#050507] text-zinc-400 border-white/[0.08] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {selectedAgent === 'rawx_stage' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => runAgent('rawx_stage', 'Shuffle Reels (+1/+200/+30)', { stageMode: 'shuffle' })}
              className="h-8 px-3 rounded-lg bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Shuffle Reels</span>
            </button>
            <button
              type="button"
              onClick={() => runAgent('rawx_stage', 'Sync Stage Sections', { stageMode: 'section' })}
              className="h-8 px-3 rounded-lg bg-[#101019] hover:bg-white/[0.08] border border-white/[0.12] text-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#facc15]" />
              <span>Update Sections</span>
            </button>
            {RAWX_PREVIEW_DOMAINS.map((dom) => (
              <button
                key={dom.id}
                type="button"
                onClick={() =>
                  runAgent('rawx_stage', `Preview ${dom.label}`, {
                    stageMode: 'preview',
                    stageDomainId: dom.id,
                  })
                }
                className="h-8 px-3 rounded-lg bg-[#101019] hover:bg-white/[0.08] border border-white/[0.12] text-zinc-200 text-xs font-mono inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ExternalLink className="w-3 h-3" style={{ color: dom.accent }} />
                <span>{dom.label}</span>
              </button>
            ))}
          </div>
        )}

        {selectedAgent === 'outreach' && (
          <div className="space-y-4 rounded-lg bg-[#050507] border border-white/[0.1] p-3.5">
            {/* Step 1: Synced Product Picker (shop.handsandhead.com + Store Vault) */}
            <div className="space-y-2 border-b border-white/[0.08] pb-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-white">
                  1. {bn ? 'সিঙ্কড প্রোডাক্ট বাছাই করুন (shop.handsandhead.com)' : 'Select Synced Product (shop.handsandhead.com)'}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={productPickerQuery}
                    onChange={(e) => setProductPickerQuery(e.target.value)}
                    placeholder="Filter title, category, size..."
                    aria-label="Filter synced products"
                    className="h-8 px-2.5 w-48 bg-[#0d0d12] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#a855f7]"
                  />
                  <button
                    type="button"
                    disabled={shopSyncBusy}
                    onClick={handleSyncShopProducts}
                    className="h-8 px-3 bg-[#101019] hover:bg-white/[0.08] border border-white/[0.14] text-xs font-mono text-zinc-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${shopSyncBusy ? 'animate-spin' : ''}`} />
                    <span>{shopSyncBusy ? 'Syncing...' : 'Sync shop.handsandhead.com'}</span>
                  </button>
                </div>
              </div>

              {shopSyncFeedback && (
                <div
                  className={`px-3 py-1.5 text-[11px] font-mono border ${
                    shopSyncFeedback.ok
                      ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
                      : 'bg-rose-950/30 border-rose-500/40 text-rose-200'
                  }`}
                >
                  {shopSyncFeedback.text}
                </div>
              )}

              {filteredShopProducts.length === 0 ? (
                <div className="p-4 border border-white/[0.08] bg-[#09090B] text-xs text-zinc-400 flex flex-wrap items-center justify-between gap-2">
                  <span>No matching synced products loaded. Click &ldquo;Sync shop.handsandhead.com&rdquo; or clear the search filter.</span>
                </div>
              ) : (
                <div className="space-y-2">
                  <select
                    aria-label="Select synced product"
                    value={activeDraftProduct?.id || ''}
                    onChange={(e) => setSelectedDraftProductId(e.target.value)}
                    className="w-full h-9 px-3 bg-[#0d0d12] border border-white/[0.14] text-xs text-white focus:outline-none focus:border-[#a855f7] cursor-pointer"
                  >
                    {filteredShopProducts.slice(0, 80).map((p) => (
                      <option key={p.id} value={p.id} className="bg-[#09090B] text-zinc-100">
                        {p.title} · {p.category} · {p.priceDisplay} ·{' '}
                        {p.sizes.length > 0 ? p.sizes.join('/') : p.stockLabel}
                      </option>
                    ))}
                  </select>

                  {activeDraftProduct && (
                    <div className="p-3 border border-white/[0.09] bg-[#09090B] flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="font-semibold text-white truncate">
                          {activeDraftProduct.title}
                        </div>
                        <div className="text-[11px] font-mono text-zinc-400 tabular-nums">
                          {activeDraftProduct.category} · {activeDraftProduct.priceDisplay} ·{' '}
                          {activeDraftProduct.variantsSummary} · {activeDraftProduct.source}
                        </div>
                        <a
                          href={activeDraftProduct.productUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] font-mono text-sky-400 hover:text-sky-300 inline-flex items-center gap-1 break-all"
                        >
                          <span>{activeDraftProduct.productUrl}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      </div>
                      <div className="text-right font-mono text-[11px] tabular-nums shrink-0 text-zinc-300">
                        <div>{activeDraftProduct.available ? 'In Stock' : 'Limited / Out'}</div>
                        <div className="text-zinc-500">{activeDraftProduct.variantsCount} variant(s)</div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Step 2: Select Top Leads + Generate Personalized Drafts */}
            <div className="space-y-2 border-b border-white/[0.08] pb-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-white">
                  2. {bn ? 'টপ লিড নির্বাচন ও ড্রাফট তৈরি' : 'Select Top Leads & Generate Personalized Drafts'}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="text"
                    value={draftLeadSearch}
                    onChange={(e) => setDraftLeadSearch(e.target.value)}
                    placeholder="Filter Top Leads..."
                    aria-label="Filter Top Leads for drafting"
                    className="h-8 px-2.5 w-44 bg-[#0d0d12] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#a855f7]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const top5 = topLeadsForDrafting.slice(0, 5).map((l) => l.id);
                      setSelectedLeadIdsForDraft(top5);
                    }}
                    className="h-8 px-2.5 bg-[#101019] border border-white/[0.12] text-[11px] font-mono text-zinc-200 hover:text-white cursor-pointer whitespace-nowrap"
                  >
                    Select Top 5
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const allIds = topLeadsForDrafting.map((l) => l.id);
                      const allPicked =
                        allIds.length > 0 && allIds.every((id) => selectedLeadIdsForDraft.includes(id));
                      setSelectedLeadIdsForDraft(allPicked ? [] : allIds);
                    }}
                    className="h-8 px-2.5 bg-[#101019] border border-white/[0.12] text-[11px] font-mono text-zinc-200 hover:text-white cursor-pointer whitespace-nowrap"
                  >
                    {selectedLeadIdsForDraft.length > 0
                      ? `Clear (${selectedLeadIdsForDraft.length})`
                      : `Select All (${topLeadsForDrafting.length})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => runAgent('discovery', leadQuery || 'Top Leads')}
                    className="h-8 px-2.5 bg-[#101019] border border-white/[0.12] text-[11px] font-mono text-amber-300 hover:text-white cursor-pointer whitespace-nowrap"
                  >
                    Open Lead Discovery
                  </button>
                </div>
              </div>

              <div className="max-h-44 overflow-y-auto divide-y divide-white/[0.06] border border-white/[0.08] bg-[#09090B]">
                {topLeadsForDrafting.length === 0 ? (
                  <div className="p-3 text-xs text-zinc-500">
                    No Top Leads match your filter. Adjust filters in Lead Discovery or run AI/Webhook discovery.
                  </div>
                ) : (
                  topLeadsForDrafting.map((lead, idx) => {
                    const checked = selectedLeadIdsForDraft.includes(lead.id);
                    return (
                      <label
                        key={lead.id}
                        className="px-3 py-1.5 flex items-center justify-between gap-2 text-xs hover:bg-white/[0.03] cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedLeadIdsForDraft((prev) =>
                                prev.includes(lead.id)
                                  ? prev.filter((x) => x !== lead.id)
                                  : [...prev, lead.id]
                              )
                            }
                            className="accent-[#a855f7]"
                          />
                          <span className="font-mono text-[11px] text-zinc-500 tabular-nums shrink-0">
                            #{String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="font-medium text-zinc-100 truncate">
                            {lead.company ? `${lead.company} (${lead.name})` : lead.name}
                          </span>
                          <span className="text-[11px] font-mono text-zinc-500 truncate">
                            {lead.email || lead.phone || lead.city || 'Profile'}
                          </span>
                        </span>
                        <span className="text-[11px] font-mono text-zinc-400 shrink-0 tabular-nums">
                          {lead.score}/100 · {lead.segment} · {lead.status}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <select
                  aria-label="Draft message tone"
                  value={draftTone}
                  onChange={(e) => setDraftTone(e.target.value as DraftMessageTone)}
                  className="h-9 px-2.5 bg-[#0d0d12] border border-white/[0.12] text-xs font-mono text-zinc-200 focus:outline-none focus:border-[#a855f7] cursor-pointer"
                >
                  <option value="drop">Tone: New Drop Launch</option>
                  <option value="restock">Tone: Restock Update</option>
                  <option value="vip">Tone: VIP Priority Preview</option>
                  <option value="b2b">Tone: B2B Sourcing Pitch</option>
                </select>
                <input
                  type="text"
                  value={draftNote}
                  onChange={(e) => setDraftNote(e.target.value)}
                  placeholder="Optional highlight (promo code, sample ETA, dispatch window)..."
                  aria-label="Draft personalization note"
                  className="flex-1 min-w-[220px] h-9 px-3 bg-[#0d0d12] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#a855f7]"
                />
                <button
                  type="button"
                  disabled={!activeDraftProduct || selectedTopLeads.length === 0}
                  onClick={handleGenerateTemplateDrafts}
                  className="h-9 px-3.5 bg-[#a855f7] hover:bg-[#9333ea] disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Generate Drafts ({selectedTopLeads.length})</span>
                </button>
                <button
                  type="button"
                  disabled={aiDraftBusy || !activeDraftProduct || selectedTopLeads.length === 0}
                  onClick={handleGenerateGeminiDrafts}
                  className="h-9 px-3.5 bg-[#101019] hover:bg-white/[0.08] border border-white/[0.14] disabled:opacity-40 text-[#facc15] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{aiDraftBusy ? 'Writing...' : 'AI Drafts (Gemini)'}</span>
                </button>
              </div>
            </div>

            {/* Step 3: Persistent Review Queue (Draft / Approved / Skipped / Dispatched) */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-white">
                  3. Review Queue ({draftQueue.length}) — Edit, Approve, Skip or Copy (No Auto-Send)
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {(['All', ...DRAFT_REVIEW_STATUSES] as const).map((st) => {
                    const count =
                      st === 'All'
                        ? draftQueue.length
                        : draftQueue.filter((d) => d.status === st).length;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setQueueStatusFilter(st)}
                        className={`px-2 py-0.5 text-[11px] font-mono border cursor-pointer tabular-nums whitespace-nowrap ${
                          queueStatusFilter === st
                            ? 'bg-zinc-100 border-zinc-100 text-[#050507] font-semibold'
                            : 'bg-[#0d0d12] border-white/[0.08] text-zinc-400 hover:text-white'
                        }`}
                      >
                        {st} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="max-h-[420px] overflow-y-auto divide-y divide-white/[0.08] border border-white/[0.09] bg-[#09090B]">
                {filteredDraftQueue.length === 0 ? (
                  <div className="p-5 text-center text-xs text-zinc-500">
                    Review Queue is empty for &ldquo;{queueStatusFilter}&rdquo;. Pick a synced product and Top Leads above to generate drafts.
                  </div>
                ) : (
                  filteredDraftQueue.map((row) => (
                    <div key={row.id} className="p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-white">
                              {row.company ? `${row.company} (${row.leadName})` : row.leadName}
                            </span>
                            <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
                              {row.segment} · Score {row.score}/100 · {row.email || row.phone || 'Contact via Profile'}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-zinc-400 flex flex-wrap items-center gap-1.5">
                            <span className="text-zinc-200">{row.productTitle}</span>
                            <span aria-hidden="true">·</span>
                            <span>{row.productPrice}</span>
                            {row.productSizes.length > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Sizes: {row.productSizes.join(', ')}</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <a
                              href={row.productUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sky-400 hover:text-sky-300 inline-flex items-center gap-1"
                            >
                              <span>shop.handsandhead.com</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        </div>

                        <div
                          className={`text-[11px] font-mono px-2 py-0.5 border shrink-0 ${
                            row.status === 'Approved'
                              ? 'border-emerald-500/50 bg-emerald-950/30 text-emerald-300'
                              : row.status === 'Dispatched'
                                ? 'border-sky-500/50 bg-sky-950/30 text-sky-300'
                                : row.status === 'Skipped'
                                  ? 'border-zinc-700 bg-zinc-900 text-zinc-400'
                                  : 'border-amber-500/50 bg-amber-950/30 text-amber-300'
                          }`}
                        >
                          {row.status}
                        </div>
                      </div>

                      <textarea
                        rows={3}
                        aria-label={`Draft message for ${row.leadName}`}
                        value={row.message}
                        disabled={row.status === 'Dispatched'}
                        onChange={(e) => updateDraftMessageText(row.id, e.target.value)}
                        className="w-full p-2.5 bg-[#0d0d12] border border-white/[0.12] text-xs text-zinc-100 focus:outline-none focus:border-[#a855f7] disabled:opacity-70"
                      />

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[10px] font-mono text-zinc-500 tabular-nums">
                          Updated {new Date(row.updatedAt).toLocaleString()}
                          {row.statusNote ? ` · ${row.statusNote}` : ''}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => copyDraftMessage(row)}
                            className="h-7 px-2.5 bg-[#101019] hover:bg-white/[0.08] border border-white/[0.12] text-[11px] font-mono text-zinc-200 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <Copy className="w-3 h-3" />
                            <span>{copiedDraftId === row.id ? 'Copied' : 'Copy'}</span>
                          </button>

                          {row.status !== 'Dispatched' && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftReviewStatus(
                                    row.id,
                                    row.status === 'Approved' ? 'Draft' : 'Approved'
                                  )
                                }
                                className={`h-7 px-2.5 border text-[11px] font-mono inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                                  row.status === 'Approved'
                                    ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-300'
                                    : 'bg-[#101019] hover:bg-emerald-950/40 border-white/[0.12] hover:border-emerald-500/50 text-zinc-200 hover:text-emerald-200'
                                }`}
                              >
                                <Check className="w-3 h-3" />
                                <span>{row.status === 'Approved' ? 'Unapprove' : 'Approve'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setDraftReviewStatus(
                                    row.id,
                                    row.status === 'Skipped' ? 'Draft' : 'Skipped'
                                  )
                                }
                                className="h-7 px-2.5 bg-[#101019] hover:bg-white/[0.08] border border-white/[0.12] text-[11px] font-mono text-zinc-300 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                <SkipForward className="w-3 h-3" />
                                <span>{row.status === 'Skipped' ? 'Restore Draft' : 'Skip'}</span>
                              </button>
                            </>
                          )}

                          <button
                            type="button"
                            aria-label={`Remove draft for ${row.leadName}`}
                            onClick={() => removeDraftFromQueue(row.id)}
                            className="h-7 px-2 bg-[#101019] hover:bg-rose-950/40 border border-white/[0.1] hover:border-rose-500/40 text-zinc-400 hover:text-rose-300 inline-flex items-center cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Explicit Approval & Dispatch Guard */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="url"
                  value={outreachWebhookUrl}
                  onChange={(e) => {
                    setOutreachWebhookUrl(e.target.value);
                    try {
                      window.localStorage.setItem(SWARM_OUTREACH_WEBHOOK_KEY, e.target.value);
                    } catch {}
                  }}
                  placeholder="https://script.google.com/macros/s/.../exec (Approved Outreach Webhook)"
                  aria-label="Outreach dispatch webhook URL"
                  className="flex-1 min-w-[260px] h-9 px-2.5 bg-[#0d0d12] border border-white/[0.12] text-xs font-mono text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#a855f7]"
                />
                <label className="inline-flex items-center gap-2 text-xs text-zinc-200 cursor-pointer px-2.5 h-9 border border-white/[0.1] bg-[#0d0d12]">
                  <input
                    type="checkbox"
                    checked={outreachConfirmed}
                    onChange={(e) => setOutreachConfirmed(e.target.checked)}
                    className="accent-[#10b981]"
                  />
                  <span className="whitespace-nowrap">Confirm &amp; authorize send</span>
                </label>
                <button
                  type="button"
                  disabled={outreachBusy || !outreachConfirmed || approvedDrafts.length === 0}
                  onClick={handleConfirmOutreachDispatch}
                  className="h-9 px-3.5 bg-[#10b981] hover:bg-[#059669] disabled:opacity-40 text-[#050507] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {outreachBusy
                      ? 'Dispatching...'
                      : `Dispatch Approved (${approvedDrafts.length})`}
                  </span>
                </button>
              </div>

              {outreachStatusMsg && (
                <div
                  role="status"
                  className={`px-3 py-2 text-xs font-mono border ${
                    outreachStatusMsg.ok
                      ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
                      : 'bg-rose-950/30 border-rose-500/40 text-rose-200'
                  }`}
                >
                  {outreachStatusMsg.text}
                </div>
              )}

              {/* Persistent Draft Status Audit Log */}
              {draftStatusLogs.length > 0 && (
                <div className="pt-2 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3 h-3" />
                      <span>Draft Status Log ({draftStatusLogs.length})</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setDraftStatusLogs([])}
                      className="text-zinc-400 hover:text-white underline cursor-pointer"
                    >
                      Clear Log
                    </button>
                  </div>
                  <div className="max-h-32 overflow-y-auto divide-y divide-white/[0.06] border border-white/[0.08] bg-[#09090B]">
                    {draftStatusLogs.slice(0, 25).map((entry) => (
                      <div
                        key={entry.id}
                        className="px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono"
                      >
                        <span className="text-zinc-200 truncate">
                          [{entry.status}] {entry.leadName} · {entry.productTitle} — {entry.note}
                        </span>
                        <span className="text-zinc-500 tabular-nums shrink-0">
                          {new Date(entry.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {selectedAgent === 'discovery' && (
          <div className="space-y-3 rounded-lg bg-[#050507] border border-white/[0.1] p-3.5">
            {/* Search Criteria + Provider + Batch Limit Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={leadQuery}
                onChange={(e) => setLeadQuery(e.target.value)}
                placeholder={
                  bn
                    ? 'খুঁজুন (T-shirt, hoodie, EU buyer, Dhaka, company...)'
                    : 'Search criteria (T-shirt, hoodie, B2B buyer, city, tag...)'
                }
                aria-label="Lead discovery search criteria"
                className="flex-1 min-w-[200px] h-9 px-3 bg-[#0d0d12] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#f59e0b]"
              />

              <select
                aria-label="Discovery source"
                value={discoveryProvider}
                onChange={(e) => {
                  setDiscoveryProvider(e.target.value as DiscoveryProviderMode);
                  setDiscoveryError(null);
                }}
                className="h-9 px-2.5 bg-[#0d0d12] border border-white/[0.12] text-xs font-mono text-zinc-200 focus:outline-none focus:border-[#f59e0b] cursor-pointer"
              >
                <option value="vault_only">Store + CRM Vault (Local)</option>
                <option value="gemini">
                  Gemini AI Search {serverKeyCaps.geminiConfigured ? '(Connected)' : '(Server Secret)'}
                </option>
                <option value="claude">
                  Claude AI {serverKeyCaps.claudeConfigured ? '(Connected)' : '(Server Secret)'}
                </option>
                <option value="webhook">Discovery Webhook / Endpoint</option>
              </select>

              <select
                aria-label="Batch limit"
                value={leadBatchLimit}
                onChange={(e) => setLeadBatchLimit(Number(e.target.value))}
                className="h-9 px-2.5 bg-[#0d0d12] border border-white/[0.12] text-xs font-mono text-zinc-200 tabular-nums focus:outline-none focus:border-[#f59e0b] cursor-pointer"
              >
                {LEAD_BATCH_LIMITS.map((lim) => (
                  <option key={lim} value={lim}>
                    Top {lim} Batch
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={discoveryBusy}
                onClick={handleRunExternalDiscovery}
                className="h-9 px-3.5 bg-[#f59e0b] hover:bg-[#d97706] disabled:opacity-50 text-[#050507] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Target className="w-3.5 h-3.5" />
                <span>{discoveryBusy ? 'Discovering...' : 'Discover & Rank'}</span>
              </button>
            </div>

            {discoveryProvider === 'webhook' && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="url"
                  value={discoveryWebhookUrl}
                  onChange={(e) => {
                    setDiscoveryWebhookUrl(e.target.value);
                    saveDiscoveryWebhookUrl(e.target.value);
                  }}
                  placeholder="https://script.google.com/macros/s/.../exec or https://... Lead Discovery Webhook"
                  aria-label="Lead discovery webhook URL"
                  className="flex-1 min-w-[260px] h-8 px-2.5 bg-[#0d0d12] border border-white/[0.12] text-xs font-mono text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#f59e0b]"
                />
              </div>
            )}

            {/* Category Filters */}
            <div className="flex flex-wrap items-center gap-1.5">
              {LEAD_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setLeadCategory(cat)}
                  className={`px-2.5 py-1 text-[11px] font-mono border cursor-pointer transition-colors whitespace-nowrap ${
                    leadCategory === cat
                      ? 'bg-[#f59e0b] border-[#f59e0b] text-[#050507] font-bold'
                      : 'bg-[#0d0d12] border-white/[0.1] text-zinc-300 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Segment + Status Filters */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {LEAD_SEGMENTS.map((seg) => (
                  <button
                    key={seg}
                    type="button"
                    onClick={() => setLeadSegment(seg)}
                    className={`px-2 py-0.5 text-[11px] font-mono border cursor-pointer transition-colors whitespace-nowrap ${
                      leadSegment === seg
                        ? 'bg-zinc-100 border-zinc-100 text-[#050507] font-semibold'
                        : 'bg-[#0d0d12] border-white/[0.08] text-zinc-400 hover:text-white'
                    }`}
                  >
                    {seg}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {(['All', ...LEAD_STATUSES] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setLeadStatusFilter(st)}
                    className={`px-2 py-0.5 text-[11px] font-mono border cursor-pointer transition-colors whitespace-nowrap ${
                      leadStatusFilter === st
                        ? 'bg-[#e11d48] border-[#e11d48] text-white font-semibold'
                        : 'bg-[#0d0d12] border-white/[0.08] text-zinc-400 hover:text-white'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {discoveryError && (
              <div
                role="alert"
                className="px-3 py-2 text-xs font-mono border border-rose-500/50 bg-rose-950/30 text-rose-200 break-words"
              >
                {formatSafeError(discoveryError, 'Lead discovery error.')}
              </div>
            )}

            {/* Queue Metadata Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-zinc-400 tabular-nums border-b border-white/[0.08] pb-2">
              <span>
                Showing {rankedLeadQueue.length} ranked leads · Scanned {localLeadDiscovery.scannedCount} vault records in{' '}
                {localLeadDiscovery.queryMs}ms
              </span>
              {externalLeads.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setExternalLeads([]);
                    setDiscoveryCitations([]);
                  }}
                  className="text-zinc-300 hover:text-white underline cursor-pointer"
                >
                  Clear AI/Webhook Results ({externalLeads.length})
                </button>
              )}
            </div>

            {/* Top Lead Ranking Queue (Zero Fake Items When Empty) */}
            <div className="max-h-96 overflow-y-auto divide-y divide-white/[0.07] border border-white/[0.09] bg-[#09090B]">
              {rankedLeadQueue.length === 0 ? (
                <div className="p-6 text-center text-xs text-zinc-500">
                  No matching prospects or customers found for &ldquo;{leadCategory}&rdquo; ({leadSegment}). Adjust filters, search criteria, or run AI/Webhook discovery.
                </div>
              ) : (
                rankedLeadQueue.map((lead, idx) => (
                  <div
                    key={lead.id}
                    className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono text-zinc-500 tabular-nums shrink-0">
                          #{String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="font-semibold text-white truncate">
                          {lead.company ? `${lead.company} (${lead.name})` : lead.name}
                        </span>
                        <span className="font-mono text-[11px] text-amber-300 tabular-nums shrink-0 inline-flex items-center gap-1">
                          <Award className="w-3 h-3" />
                          {lead.score}/100
                        </span>
                        <span className="text-[11px] font-mono text-zinc-400">
                          {lead.source} · {lead.category} · {lead.segment}
                        </span>
                      </div>

                      <div className="text-[11px] text-zinc-300 leading-snug">
                        {lead.matchReason}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-zinc-400">
                        <span>{lead.email || lead.phone || 'Contact via Storefront/Profile'}</span>
                        {(lead.city || lead.country) && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{[lead.city, lead.country].filter(Boolean).join(', ')}</span>
                          </>
                        )}
                        {lead.sourceUrl && /^https?:\/\//i.test(lead.sourceUrl) && (
                          <>
                            <span aria-hidden="true">·</span>
                            <a
                              href={lead.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sky-400 hover:text-sky-300 inline-flex items-center gap-1"
                            >
                              <span>Source</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        aria-label={`Status for ${lead.name}`}
                        value={lead.status}
                        onChange={(e) => updateLeadStatus(lead.id, e.target.value as LeadStatus)}
                        className={`h-8 px-2 border text-[11px] font-mono cursor-pointer focus:outline-none ${
                          lead.status === 'Top Match'
                            ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-300'
                            : lead.status === 'Drafted'
                              ? 'bg-amber-950/40 border-amber-500/50 text-amber-300'
                              : lead.status === 'Reviewed'
                                ? 'bg-sky-950/40 border-sky-500/50 text-sky-300'
                                : 'bg-[#0d0d12] border-white/[0.12] text-zinc-300'
                        }`}
                      >
                        {LEAD_STATUSES.map((st) => (
                          <option key={st} value={st} className="bg-[#09090B] text-zinc-100">
                            {st}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => handleSendLeadToOutreach(lead)}
                        className="h-8 px-2.5 bg-[#0d0d12] hover:bg-[#e11d48] border border-white/[0.14] hover:border-[#e11d48] text-zinc-200 hover:text-white text-[11px] font-mono inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Send className="w-3 h-3" />
                        <span>Draft</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {discoveryCitations.length > 0 && (
              <div className="pt-1 flex flex-wrap items-center gap-2 text-[11px] font-mono text-zinc-400">
                <span>Web Sources:</span>
                {discoveryCitations.map((cit, i) => (
                  <a
                    key={`${cit.url}-${i}`}
                    href={cit.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sky-400 hover:text-sky-300 underline truncate max-w-[220px]"
                  >
                    {cit.title || cit.url}
                  </a>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Live Result Summary + Data Rows */}
        {lastResult && (
          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-white">{lastResult.headline}</div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono tabular-nums">
                {lastResult.summaryMetrics.map((m) => (
                  <span key={m.label} className="text-zinc-400">
                    {m.label}: <strong className="text-zinc-100">{m.value}</strong>
                  </span>
                ))}
              </div>
            </div>

            {/* Order Results */}
            {lastResult.orders && lastResult.orders.length > 0 && (
              <div className="divide-y divide-white/[0.06] rounded-lg bg-[#050507] border border-white/[0.09]">
                {lastResult.orders.map((ord) => (
                  <div
                    key={ord.id}
                    onClick={() => dispatch({ type: 'SET_NAV', payload: { nav: 'Orders' } })}
                    className="px-3 py-2 flex items-center justify-between gap-3 hover:bg-white/[0.035] hh-row-interactive cursor-pointer text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-mono font-semibold text-zinc-100 truncate">
                        {ord.orderNumber} · {ord.company || ord.customerName}
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate">
                        {ord.skuSummary} · {ord.destination}
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono tabular-nums">
                      <div className="text-zinc-100 font-semibold">{ord.totalDisplay}</div>
                      <div className="text-[10px] text-[#facc15]">{ord.status}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Supplier Results */}
            {lastResult.suppliers && (
              <div className="divide-y divide-white/[0.06] rounded-lg bg-[#050507] border border-white/[0.08]">
                {lastResult.suppliers.length === 0 ? (
                  <div className="p-3 text-xs text-zinc-500">
                    No suppliers match active region/MOQ/capacity filters.
                  </div>
                ) : (
                  lastResult.suppliers.map((sup, idx) => (
                    <div
                      key={sup.id}
                      onClick={() => dispatch({ type: 'SET_NAV', payload: { nav: 'Suppliers' } })}
                      className="px-3 py-2 flex items-center justify-between gap-3 hover:bg-white/[0.035] hh-row-interactive cursor-pointer text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-zinc-100 truncate">
                          <span className="font-mono text-[11px] font-normal text-zinc-500 tabular-nums mr-2">
                            {String(sup.numericIndex ?? idx + 1).padStart(2, '0')}
                          </span>
                          {sup.name}
                        </div>
                        <div className="text-[11px] font-mono text-zinc-400 truncate">
                          {sup.district || '—'} · {sup.division || '—'} · {sup.compliance.join(', ') || '—'}
                        </div>
                      </div>
                      <div className="text-right shrink-0 font-mono tabular-nums">
                        <div className="text-[#38bdf8] font-semibold">
                          {sup.moqDisplay || (sup.moq != null ? `MOQ ${sup.moq}` : '—')}
                        </div>
                        <div className="text-[10px] text-zinc-400">
                          {sup.capacityDisplay || (sup.capacityMonthly != null ? `${sup.capacityMonthly.toLocaleString()}/mo` : '—')}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Catalog & CRM Results */}
            {(lastResult.products || lastResult.customers) && (
              <div className={`grid gap-3 ${compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
                {crmFocus !== 'customers' && lastResult.products && (
                  <div className="divide-y divide-white/[0.06] rounded-lg bg-[#050507] border border-white/[0.09]">
                    <div className="px-3 py-1.5 text-[10px] font-mono text-zinc-500 flex items-center gap-1.5">
                      <Package className="w-3 h-3" />
                      <span>MATCHED SKUS ({lastResult.products.length})</span>
                    </div>
                    {lastResult.products.map((prod) => (
                      <div
                        key={prod.id}
                        onClick={() => dispatch({ type: 'SET_NAV', payload: { nav: 'Products' } })}
                        className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-white/[0.035] hh-row-interactive cursor-pointer text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-zinc-100 truncate">{prod.title}</div>
                          <div className="text-[10px] font-mono text-zinc-400 truncate">
                            {prod.sku} · {prod.gsmOrMm || prod.category}
                          </div>
                        </div>
                        <div className="font-mono text-right shrink-0 tabular-nums">
                          <div className="text-[#facc15] font-semibold">
                            ৳{prod.priceBdt.toLocaleString()}
                          </div>
                          <div className="text-[10px] text-zinc-500">{prod.stock} stk</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {crmFocus !== 'skus' && lastResult.customers && (
                  <div className="divide-y divide-white/[0.06] rounded-lg bg-[#050507] border border-white/[0.09]">
                    <div className="px-3 py-1.5 text-[10px] font-mono text-zinc-500 flex items-center gap-1.5">
                      <Users className="w-3 h-3" />
                      <span>MATCHED CRM BUYERS ({vault.stats.customersCount.toLocaleString()})</span>
                    </div>
                    {lastResult.customers.map((cust) => (
                      <div
                        key={cust.id}
                        onClick={() => dispatch({ type: 'SET_NAV', payload: { nav: 'Customers' } })}
                        className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-white/[0.035] hh-row-interactive cursor-pointer text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-zinc-100 truncate">
                            {cust.company || cust.name}
                          </div>
                          <div className="text-[10px] font-mono text-zinc-400 truncate">
                            {[cust.city, cust.country].filter(Boolean).join(', ') || '—'} · {cust.segment}
                          </div>
                        </div>
                        <div className="font-mono text-right shrink-0 tabular-nums">
                          <div className="text-[#10b981] font-semibold">
                            ৳{cust.lifetimeSpendBdt.toLocaleString()}
                          </div>
                          <div className="text-[10px] text-zinc-500">{cust.ordersCount} ord</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
