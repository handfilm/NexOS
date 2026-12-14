import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Database,
  ExternalLink,
  Factory,
  Layers,
  MessageSquare,
  Package,
  Play,
  RefreshCw,
  Send,
  ShoppingBag,
  Shuffle,
  Sparkles,
  Users,
} from 'lucide-react';
import { isSingleIntentFastLookup } from '../../engine/hybridSwarmEngine';
import { emitRawxActivity, RawxActivityEventType } from '../../engine/rawxActivityBus';
import {
  queryVaultCustomers,
  queryVaultSuppliers,
  useRealDataVault,
} from '../../engine/realDataVault';
import { useBuilderStore } from '../../store/builderStore';
import { ScaleCustomer, ScaleOrder, ScaleProduct, ScaleSupplier } from '../../types/scaleEnterprise';
import { formatSafeError, parseJsonSafely } from '../../utils/safeError';

export type FlowAgentId = 'order' | 'supplier' | 'catalog_crm' | 'rawx_stage' | 'outreach';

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

  // Customer Outreach step state
  const [outreachQuery, setOutreachQuery] = useState('');
  const [outreachSegment, setOutreachSegment] = useState<string>('All');
  const [selectedCustomerIds, setSelectedCustomerIds] = useState<string[]>([]);
  const [outreachTemplate, setOutreachTemplate] = useState<string>(
    'Hi {{name}}, HANDS & HEAD has fresh restocks & priority allocation ready for {{segment}} buyers in {{city}}. Reply to reserve or view shop.handsandhead.com.'
  );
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

  const outreachMatches = useMemo(() => {
    return queryVaultCustomers({
      query: outreachQuery.trim(),
      segment: outreachSegment as 'All' | ScaleCustomer['segment'],
      branch: 'ALL',
      sortBy: 'ltv_desc',
      page: 1,
      pageSize: 20,
    });
  }, [outreachQuery, outreachSegment]);

  const selectedCustomers = useMemo(() => {
    const idSet = new Set(selectedCustomerIds);
    return outreachMatches.pageItems.filter((c) => idSet.has(c.id));
  }, [outreachMatches.pageItems, selectedCustomerIds]);

  const interpolateOutreachPreview = (cust: ScaleCustomer) =>
    outreachTemplate
      .replace(/\{\{\s*name\s*\}\}/gi, cust.name || cust.company || 'Partner')
      .replace(/\{\{\s*company\s*\}\}/gi, cust.company || cust.name || 'Partner')
      .replace(/\{\{\s*city\s*\}\}/gi, cust.city || cust.country || 'Dhaka')
      .replace(/\{\{\s*segment\s*\}\}/gi, cust.segment || 'VIP');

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
        id: 'outreach' as FlowAgentId,
        title: bn ? 'কাস্টমার আউটরিচ' : 'Customer Outreach',
        metric: `${selectedCustomerIds.length} Selected`,
        sub: 'Local Match · Preview · Confirm Send',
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
      selectedCustomerIds.length,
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

    if (agentId === 'outreach') {
      const searchStr =
        cmd && !/outreach|message|whatsapp|campaign|customer/i.test(cmd) ? cmd : outreachQuery;
      if (searchStr !== outreachQuery) setOutreachQuery(searchStr);
      const res = queryVaultCustomers({
        query: searchStr.trim(),
        segment: outreachSegment as 'All' | ScaleCustomer['segment'],
        branch: 'ALL',
        sortBy: 'ltv_desc',
        page: 1,
        pageSize: 20,
      });
      setOutreachConfirmed(false);
      finishWithResult({
        agentId: 'outreach',
        commandText: cmd || 'Customer Outreach Match & Preview',
        headline: `${res.totalMatched.toLocaleString()} Matching Customers (${res.queryMs}ms)`,
        summaryMetrics: [
          { label: 'Matched', value: `${res.totalMatched.toLocaleString()}` },
          { label: 'Queued', value: `${selectedCustomerIds.length}` },
          { label: 'Send Guard', value: outreachConfirmed ? 'Confirmed' : 'Review First' },
        ],
        customers: res.pageItems.slice(0, 4),
        activityPayload: {
          type: 'SECTION_UPDATED',
          title: `Outreach Step Prepared for ${res.totalMatched.toLocaleString()} Customers`,
          detail: 'Local customer match complete — awaiting explicit message review & confirmation.',
          routeOrSku: 'OUTREACH // REVIEW',
          actor: 'Customer Outreach Agent',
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

  const handleConfirmOutreachDispatch = async () => {
    setOutreachStatusMsg(null);
    if (!outreachConfirmed) {
      setOutreachStatusMsg({
        ok: false,
        text: bn
          ? 'পাঠানোর আগে রিভিউ ও কনফার্ম চেকবক্স টিক দিন।'
          : 'Check the review confirmation box before dispatching.',
      });
      return;
    }
    if (selectedCustomers.length === 0) {
      setOutreachStatusMsg({
        ok: false,
        text: bn ? 'অন্তত ১ জন কাস্টমার নির্বাচন করুন।' : 'Select at least one matched customer.',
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
      const payloadMessages = selectedCustomers.map((c) => ({
        customerId: c.id,
        name: c.name,
        company: c.company || '',
        email: c.email || '',
        phone: c.phone || '',
        segment: c.segment,
        message: interpolateOutreachPreview(c),
      }));

      const res = await fetch('/api/outreach/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          webhookUrl: hook,
          channel: 'swarm_customer_outreach',
          confirmed: true,
          messages: payloadMessages,
        }),
      });
      const raw = await res.text();
      const parsed = parseJsonSafely<Record<string, unknown>>(raw);
      if (!res.ok || !parsed?.ok) {
        throw new Error(formatSafeError(parsed?.error ?? parsed?.message ?? raw, `HTTP ${res.status}`));
      }
      setOutreachStatusMsg({
        ok: true,
        text: bn
          ? `${selectedCustomers.length} জন কাস্টমারকে কনফার্মড ডিসপ্যাচ সম্পন্ন (HTTP ${String(parsed.httpStatus || 200)})।`
          : `Dispatched ${selectedCustomers.length} confirmed message(s) (HTTP ${String(parsed.httpStatus || 200)}).`,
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
            onClick={() => runAgent('outreach', 'Customer Outreach')}
            className="px-2.5 py-1 rounded-md bg-[#101019] hover:bg-white/[0.08] border border-white/[0.08] text-[11px] font-mono text-zinc-300 hover:text-white cursor-pointer"
          >
            Customer Outreach
          </button>
        </div>
      </form>

      {/* 2. Specialized Agents Grid */}
      <div
        className={`grid gap-3 ${
          compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-5'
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
          <div className="space-y-3 rounded-lg bg-[#050507] border border-white/[0.1] p-3">
            {/* Step 1: Fast Local Customer Search */}
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={outreachQuery}
                onChange={(e) => {
                  setOutreachQuery(e.target.value);
                  setOutreachConfirmed(false);
                }}
                placeholder={bn ? 'কাস্টমার খুঁজুন (নাম, শহর, ইমেইল)...' : 'Local customer search (name, city, tag)...'}
                className="flex-1 min-w-[200px] h-8 px-2.5 bg-[#0d0d12] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#a855f7]"
              />
              {(['All', 'VIP D2C', 'B2B Key Account', 'EU Distributor', 'JP Concept Store'] as const).map((seg) => (
                <button
                  key={seg}
                  type="button"
                  onClick={() => {
                    setOutreachSegment(seg);
                    setOutreachConfirmed(false);
                  }}
                  className={`h-8 px-2.5 text-[11px] font-mono border cursor-pointer ${
                    outreachSegment === seg
                      ? 'bg-[#a855f7] border-[#a855f7] text-white font-semibold'
                      : 'bg-[#0d0d12] border-white/[0.1] text-zinc-300 hover:text-white'
                  }`}
                >
                  {seg}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  const ids = outreachMatches.pageItems.map((c) => c.id);
                  setSelectedCustomerIds(selectedCustomerIds.length === ids.length ? [] : ids);
                  setOutreachConfirmed(false);
                }}
                className="h-8 px-2.5 bg-[#101019] border border-white/[0.12] text-[11px] font-mono text-zinc-200 hover:text-white cursor-pointer"
              >
                {selectedCustomerIds.length > 0 ? 'Clear Selection' : `Select (${outreachMatches.pageItems.length})`}
              </button>
            </div>

            {/* Matching Customers List */}
            <div className="max-h-44 overflow-y-auto divide-y divide-white/[0.06] border border-white/[0.08] bg-[#09090B]">
              {outreachMatches.pageItems.length === 0 ? (
                <div className="p-3 text-xs text-zinc-500">No matching local customers found.</div>
              ) : (
                outreachMatches.pageItems.map((c) => {
                  const checked = selectedCustomerIds.includes(c.id);
                  return (
                    <label
                      key={c.id}
                      className="px-3 py-1.5 flex items-center justify-between gap-2 text-xs hover:bg-white/[0.03] cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setSelectedCustomerIds((prev) =>
                              prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                            );
                            setOutreachConfirmed(false);
                          }}
                          className="accent-[#a855f7]"
                        />
                        <span className="font-medium text-zinc-100 truncate">
                          {c.company ? `${c.company} (${c.name})` : c.name}
                        </span>
                        <span className="text-[11px] font-mono text-zinc-500 truncate">
                          {c.email || c.phone || c.city || '—'}
                        </span>
                      </span>
                      <span className="text-[11px] font-mono text-zinc-400 shrink-0 tabular-nums">
                        {c.segment} · ৳{c.lifetimeSpendBdt.toLocaleString()}
                      </span>
                    </label>
                  );
                })
              )}
            </div>

            {/* Step 2: Message Draft + Preview */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono text-zinc-400">
                  {bn ? 'মেসেজ টেমপ্লেট ({{name}}, {{company}}, {{city}}, {{segment}})' : 'Message Template ({{name}}, {{company}}, {{city}}, {{segment}})'}
                </div>
                <textarea
                  rows={3}
                  value={outreachTemplate}
                  onChange={(e) => {
                    setOutreachTemplate(e.target.value);
                    setOutreachConfirmed(false);
                  }}
                  className="w-full p-2.5 bg-[#0d0d12] border border-white/[0.12] text-xs text-zinc-100 focus:outline-none focus:border-[#a855f7]"
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                  <span>{bn ? 'লাইভ প্রিভিউ (১ম প্রাপক)' : 'Live Preview (First Selected)'}</span>
                  {selectedCustomers[0] && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(interpolateOutreachPreview(selectedCustomers[0])).catch(() => {});
                      }}
                      className="text-zinc-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                  )}
                </div>
                <div className="p-2.5 min-h-[76px] bg-[#09090B] border border-white/[0.08] text-xs text-zinc-200 whitespace-pre-wrap">
                  {selectedCustomers[0]
                    ? interpolateOutreachPreview(selectedCustomers[0])
                    : outreachMatches.pageItems[0]
                      ? interpolateOutreachPreview(outreachMatches.pageItems[0])
                      : 'Select a customer above to preview exact message.'}
                </div>
              </div>
            </div>

            {/* Step 3: Webhook / Apps Script URL + Explicit Confirmation Guard */}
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
                placeholder="https://script.google.com/macros/s/.../exec (Outreach Webhook)"
                className="flex-1 min-w-[260px] h-9 px-2.5 bg-[#0d0d12] border border-white/[0.12] text-xs font-mono text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#a855f7]"
              />
              <label className="inline-flex items-center gap-2 text-xs text-zinc-200 cursor-pointer px-2 py-1 border border-white/[0.1] bg-[#0d0d12]">
                <input
                  type="checkbox"
                  checked={outreachConfirmed}
                  onChange={(e) => setOutreachConfirmed(e.target.checked)}
                  className="accent-[#10b981]"
                />
                <span>{bn ? 'প্রিভিউ যাচাই ও পাঠাতে সম্মত' : 'Confirm preview & approve send'}</span>
              </label>
              <button
                type="button"
                disabled={outreachBusy || !outreachConfirmed || selectedCustomers.length === 0}
                onClick={handleConfirmOutreachDispatch}
                className="h-9 px-3.5 bg-[#10b981] hover:bg-[#059669] disabled:opacity-40 text-[#050507] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  {outreachBusy
                    ? 'Dispatching...'
                    : bn
                      ? `পাঠান (${selectedCustomers.length})`
                      : `Dispatch Confirmed (${selectedCustomers.length})`}
                </span>
              </button>
            </div>

            {outreachStatusMsg && (
              <div
                className={`px-3 py-2 text-xs font-mono border ${
                  outreachStatusMsg.ok
                    ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
                    : 'bg-rose-950/30 border-rose-500/40 text-rose-200'
                }`}
              >
                {outreachStatusMsg.text}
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
