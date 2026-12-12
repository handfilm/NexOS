import React, { useState } from 'react';
import {
  ArrowRight,
  Brain,
  Camera,
  Cloud,
  CreditCard,
  Eye,
  Layers,
  Mic,
  Plus,
  RefreshCw,
  ShoppingBag,
  Type,
  X,
  Zap,
} from 'lucide-react';
import { queryVaultBrain, useRealDataVault } from '../../engine/realDataVault';
import { tr, trSectionName } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import {
  BulkImportEntity,
  IngestionPipelineTab,
  VaultQueryIntentResult,
} from '../../types/scaleEnterprise';
import { SwarmDirectiveId } from '../../types/swarm';
import { BulkCsvImportModal } from '../sync/BulkCsvImportModal';
import { RealDataEmptyBanner } from '../sync/RealDataEmptyBanner';

const PROMPT_CHIPS: {
  id: SwarmDirectiveId | 'scale_query';
  en: string;
  bn: string;
  queryText?: string;
}[] = [
  {
    id: 'scale_query',
    en: 'Find top B2B customers in Japan',
    bn: 'জাপানের সেরা B2B বায়ার',
    queryText: 'Find top 50 B2B customers in Japan',
  },
  {
    id: 'scale_query',
    en: 'Gazipur LWG Gold under 500 MOQ',
    bn: 'গাজীপুর LWG Gold সাপ্লায়ার',
    queryText: 'Show Gazipur LWG Gold suppliers under 500 MOQ',
  },
  {
    id: 'scale_query',
    en: 'List all LC Opened orders',
    bn: 'LC Opened অর্ডার তালিকা',
    queryText: 'List all LC Opened orders',
  },
  { id: 'full_storefront_build', en: 'Generate Storefront Sections', bn: 'স্টোরফ্রন্ট সেকশন তৈরি' },
  { id: 'spawn_vertical_drop', en: 'Create 15-SKU Drop', bn: '১৫-SKU ড্রপ তৈরি' },
  { id: 'run_qa_and_fix', en: 'Audit & Fix Schema', bn: 'অডিট ও স্কিমা ফিক্স' },
];

export const AiFirstHomeStage: React.FC = () => {
  const { state, dispatch, executeSwarmDirective, activeTenant, activePlan, resolveMedia } =
    useBuilderStore();
  const scale = useRealDataVault();
  const locale = state.locale;
  const bn = locale === 'bn';
  const [recentsOpen, setRecentsOpen] = useState(false);
  const [scaleQueryResult, setScaleQueryResult] = useState<VaultQueryIntentResult | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importEntity, setImportEntity] = useState<BulkImportEntity>('customers');
  const [importPipeline, setImportPipeline] = useState<IngestionPipelineTab>('dropzone');

  const isLocal = state.swarm.brainMode === 'local';
  const homeSections = state.templates.Home || [];

  const runPromptOrScaleQuery = (rawPrompt: string, directive: SwarmDirectiveId = 'custom') => {
    const trimmed = rawPrompt.trim();
    if (directive === 'custom' && trimmed) {
      const qr = queryVaultBrain(trimmed);
      if (qr.matched) {
        setScaleQueryResult(qr);
        dispatch({ type: 'SET_SWARM_PROMPT', payload: trimmed });
        dispatch({
          type: 'SET_TOAST',
          payload: `${qr.titleEn} · ${qr.latencyMs}ms`,
        });
        return;
      }
    }
    setScaleQueryResult(null);
    executeSwarmDirective(directive, trimmed);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runPromptOrScaleQuery(state.swarm.customPrompt, 'custom');
  };

  return (
    <div className="space-y-6">
      {/* Top Center Generative AI Stage */}
      <div className="max-w-4xl mx-auto pt-2 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <span className="font-bold text-white">{activeTenant.name}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[#facc15] font-bold">RAWx</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {scale.stats.customersCount.toLocaleString()} CUST · {scale.stats.suppliersCount.toLocaleString()} SUP · {scale.stats.ordersCount} ORD
            </span>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-400 tabular-nums">
            <span>{isLocal ? `${state.swarm.lastExecutionMs}ms LOCAL` : 'CLOUD GEMINI'}</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_PRO_SYNC_DRAWER_OPEN', payload: true })}
              className="text-[#10b981] hover:underline cursor-pointer"
            >
              ↻ IDB SYNCED
            </button>
          </div>
        </div>

        {/* Central Glowing AI Prompt Input */}
        <form
          onSubmit={handleSubmit}
          className="relative rounded-xl bg-[#09090e] border border-white/15 focus-within:border-[#e11d48] shadow-[0_0_40px_-14px_rgba(225,29,72,0.45)] p-3 transition-colors"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={state.swarm.customPrompt}
              onChange={(e) => dispatch({ type: 'SET_SWARM_PROMPT', payload: e.target.value })}
              placeholder={
                bn
                  ? 'আপনার রিয়েল কাস্টমার, সাপ্লায়ার, অর্ডার বা সোয়ার্মকে নির্দেশ দিন...'
                  : 'Query real customers, suppliers, orders, or command Swarm...'
              }
              className="flex-1 h-11 px-2 bg-transparent text-sm text-white placeholder:text-zinc-500 outline-none"
            />
          </div>

          {/* Bottom Icon Action Bar inside Prompt */}
          <div className="pt-2.5 mt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 relative">
              <button
                type="button"
                onClick={() => setRecentsOpen((v) => !v)}
                title={bn ? 'সাম্প্রতিক প্রম্পট' : 'Recent prompts'}
                aria-label="Recents"
                className="h-8 px-2.5 rounded-md bg-[#101018] hover:bg-white/10 border border-white/10 text-xs text-zinc-300 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 text-zinc-400" />
                <span className="hidden sm:inline">{bn ? 'সাম্প্রতিক' : 'Recents'}</span>
              </button>

              <button
                type="button"
                onClick={() => dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'Eye of AI' })}
                title={bn ? 'Eye of AI ক্যামেরা স্ক্যান' : 'Scan via Eye of AI Camera'}
                aria-label="Eye of AI Camera"
                className="h-8 px-2.5 rounded-md bg-[#e11d48]/15 hover:bg-[#e11d48]/25 border border-[#e11d48]/40 text-xs text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Camera className="w-3.5 h-3.5 text-[#e11d48]" />
                <span className="hidden sm:inline font-semibold">
                  {bn ? 'ক্যামেরা' : 'Eye'}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  dispatch({
                    type: 'SET_NAV',
                    payload: { nav: 'Online Store', subView: 'Section Library' },
                  })
                }
                title={bn ? 'সেকশন যুক্ত করুন' : 'Attach section preset'}
                aria-label="Attach section"
                className="h-8 px-2.5 rounded-md bg-[#101018] hover:bg-white/10 border border-white/10 text-xs text-zinc-300 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-zinc-400" />
                <span className="hidden sm:inline">{bn ? 'যুক্ত' : 'Attach'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  runPromptOrScaleQuery('Show Gazipur LWG Gold suppliers under 500 MOQ', 'custom')
                }
                title={bn ? 'সাপ্লায়ার কুয়েরি' : 'Quick Supplier Query'}
                aria-label="Quick query"
                className="w-8 h-8 rounded-md bg-[#101018] hover:bg-white/10 border border-white/10 text-zinc-300 hover:text-[#facc15] flex items-center justify-center cursor-pointer"
              >
                <Mic className="w-3.5 h-3.5" />
              </button>

              {recentsOpen && (
                <div className="absolute left-0 top-10 w-72 rounded-lg bg-[#09090e] border border-white/15 shadow-2xl p-1.5 z-40 space-y-0.5">
                  {state.swarm.recentPrompts.map((rp) => (
                    <button
                      key={rp}
                      type="button"
                      onClick={() => {
                        dispatch({ type: 'SET_SWARM_PROMPT', payload: rp });
                        setRecentsOpen(false);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded text-xs text-zinc-300 hover:bg-white/5 hover:text-white truncate cursor-pointer"
                    >
                      {rp}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex p-0.5 rounded-md bg-[#050507] border border-white/10">
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'SET_SWARM_BRAIN_MODE', payload: 'local' })}
                  className={`px-2.5 py-1 rounded text-[11px] font-mono font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    isLocal ? 'bg-[#facc15] text-[#050507]' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Brain className="w-3 h-3" />
                  <span>LOCAL</span>
                </button>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'SET_SWARM_BRAIN_MODE', payload: 'cloud' })}
                  className={`px-2.5 py-1 rounded text-[11px] font-mono font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    !isLocal ? 'bg-[#e11d48] text-white' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Cloud className="w-3 h-3" />
                  <span>GEMINI</span>
                </button>
              </div>

              <button
                type="submit"
                className="h-8 px-3.5 rounded-md bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{state.swarm.running ? tr(locale, 'swarmRunningLabel') : tr(locale, 'swarmRunBtn')}</span>
              </button>
            </div>
          </div>
        </form>

        {/* Natural-Language Scale Query Result Box (executes directly against 15K/60/3K/36 IndexedDB) */}
        {scaleQueryResult && scaleQueryResult.matched && (
          <div className="rounded-lg bg-[#09090e] border border-[#facc15]/50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-white">
                  {bn ? scaleQueryResult.titleBn : scaleQueryResult.titleEn}
                </div>
                <div className="text-[11px] font-mono text-[#facc15] tabular-nums">
                  LOCAL BRAIN {scaleQueryResult.latencyMs}ms · {scaleQueryResult.summaryTokens.join(' · ')}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    dispatch({ type: 'SET_NAV', payload: { nav: scaleQueryResult.targetNav } })
                  }
                  className="h-7 px-3 rounded bg-[#e11d48] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Open {scaleQueryResult.targetNav}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setScaleQueryResult(null)}
                  aria-label="Clear query result"
                  className="w-7 h-7 rounded bg-[#101018] border border-white/10 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="divide-y divide-white/5 rounded bg-[#050507] border border-white/10">
              {scaleQueryResult.previewRows.map((row) => (
                <div
                  key={row.id}
                  onClick={() =>
                    dispatch({ type: 'SET_NAV', payload: { nav: scaleQueryResult.targetNav } })
                  }
                  className="px-3 py-2 flex items-center justify-between gap-3 hover:bg-[#101018] cursor-pointer text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">{row.primary}</div>
                    <div className="text-[11px] font-mono text-zinc-400 truncate">{row.secondary}</div>
                  </div>
                  <div className="text-right shrink-0 font-mono">
                    <div className="font-bold text-[#facc15] tabular-nums">{row.metric}</div>
                    <div className="text-[10px] text-[#10b981]">{row.badge}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Instant Prompt Chips */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {PROMPT_CHIPS.map((chip, i) => (
            <button
              key={`${chip.id}-${i}`}
              type="button"
              onClick={() =>
                chip.id === 'scale_query' && chip.queryText
                  ? runPromptOrScaleQuery(chip.queryText, 'custom')
                  : runPromptOrScaleQuery(chip.en, chip.id as SwarmDirectiveId)
              }
              className="px-3 py-1.5 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/10 hover:border-[#facc15]/50 text-xs font-medium text-zinc-200 hover:text-[#facc15] cursor-pointer whitespace-nowrap transition-colors"
            >
              {bn ? chip.bn : chip.en}
            </button>
          ))}
        </div>
      </div>

      {scale.stats.totalRecords === 0 && (
        <div className="max-w-5xl mx-auto">
          <RealDataEmptyBanner
            entity="all"
            onOpenPipeline={(pipe, ent) => {
              setImportPipeline(pipe);
              setImportEntity(ent || 'customers');
              setImportOpen(true);
            }}
          />
        </div>
      )}

      {/* 3 Action Cards Beneath Prompt Bar */}
      <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'Eye of AI' })}
          className="group text-left p-4 rounded-lg bg-[#09090e] hover:bg-[#101018] border border-white/10 hover:border-[#e11d48]/50 transition-all cursor-pointer flex items-start justify-between gap-3"
        >
          <div className="space-y-1">
            <div className="text-xs font-mono text-[#facc15] tabular-nums">
              {state.visualMemories.length} MEMORIES · READ-IQ
            </div>
            <div className="text-sm font-bold text-white">
              {bn ? 'Eye of AI দিয়ে স্ক্যান করুন' : 'Scan with Eye of AI'}
            </div>
            <div className="text-xs text-zinc-400">
              {bn ? 'লাইভ ক্যামেরা, SKU, ম্যাটেরিয়াল ও QA' : 'Live Camera, Material SKU & QA'}
            </div>
          </div>
          <span className="w-8 h-8 rounded-md bg-[#101018] border border-[#e11d48]/40 text-[#e11d48] group-hover:text-white group-hover:bg-[#e11d48] flex items-center justify-center shrink-0 transition-colors">
            <Eye className="w-4 h-4" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'Builder Studio' })}
          className="group text-left p-4 rounded-lg bg-[#09090e] hover:bg-[#101018] border border-white/10 hover:border-white/25 transition-all cursor-pointer flex items-start justify-between gap-3"
        >
          <div className="space-y-1">
            <div className="text-xs font-mono text-[#e11d48] tabular-nums">
              19+ BLOCKS · {scale.stats.productsCount} SKUs
            </div>
            <div className="text-sm font-bold text-white">
              {bn ? 'স্টোর থিম নির্বাচন করুন' : 'Choose Store Theme'}
            </div>
            <div className="text-xs text-zinc-400">
              {bn ? 'সেকশন কাস্টমাইজার ও JSON প্যাক' : 'Live Customizer & JSON Theme Pack'}
            </div>
          </div>
          <span className="w-8 h-8 rounded-md bg-[#101018] border border-white/10 text-zinc-300 group-hover:text-white flex items-center justify-center shrink-0">
            <Type className="w-4 h-4" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => dispatch({ type: 'SET_BILLING_MODAL', payload: { open: true, planId: 'growth' } })}
          className="group text-left p-4 rounded-lg bg-[#09090e] hover:bg-[#101018] border border-white/10 hover:border-[#facc15]/50 transition-all cursor-pointer flex items-start justify-between gap-3"
        >
          <div className="space-y-1">
            <div className="text-xs font-mono text-[#10b981] tabular-nums">
              ৳{activePlan.priceBdt.toLocaleString()} / MO
            </div>
            <div className="text-sm font-bold text-white">
              {bn ? 'নগদ ও PayPal সক্রিয় করুন' : 'Activate Nagad & PayPal'}
            </div>
            <div className="text-xs text-zinc-400">
              {bn ? 'BDT ও USD তাৎক্ষণিক সাবস্ক্রিপশন' : 'BDT mobile & USD checkout flow'}
            </div>
          </div>
          <span className="w-8 h-8 rounded-md bg-[#101018] border border-white/10 text-[#facc15] flex items-center justify-center shrink-0">
            <CreditCard className="w-4 h-4" />
          </span>
        </button>
      </div>

      {/* Live Synced Scale Telemetry & Active Section Strip */}
      <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 rounded-lg bg-[#09090e] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white flex items-center gap-2">
              <ShoppingBag className="w-3.5 h-3.5 text-[#e11d48]" />
              {bn ? 'লাইভ স্কেল অর্ডার ও GMV' : 'Live Ledger Telemetry'}
            </span>
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_NAV', payload: { nav: 'Orders' } })}
              className="text-[11px] font-mono text-zinc-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{scale.stats.ordersCount} ORD</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="p-3 rounded bg-[#101018] border border-white/10">
              <div className="text-[11px] font-mono text-zinc-500">LIVE ORDER GMV</div>
              <div className="text-lg font-bold text-white tabular-nums mt-0.5">
                ৳{scale.stats.totalGmvBdt.toLocaleString()}
              </div>
            </div>
            <div className="p-3 rounded bg-[#101018] border border-white/10">
              <div className="text-[11px] font-mono text-zinc-500">OPEN PO / AOV</div>
              <div className="text-lg font-bold text-[#facc15] tabular-nums mt-0.5">
                {scale.stats.openProductionOrders} · ৳{Math.round(scale.stats.avgOrderValueBdt / 1000)}K
              </div>
            </div>
          </div>

          <div className="divide-y divide-white/5 text-xs">
            {scale.orders.length === 0 && (
              <div className="py-3 text-[11px] font-mono text-zinc-500">
                0 real orders loaded. Connect Orders CSV, Google Sheet, or Shopify GraphQL.
              </div>
            )}
            {scale.orders.slice(0, 3).map((ord) => (
              <div
                key={ord.id}
                onClick={() => dispatch({ type: 'SET_NAV', payload: { nav: 'Orders' } })}
                className="py-2 flex items-center justify-between gap-2 hover:bg-white/5 px-1 rounded cursor-pointer"
              >
                <span className="font-mono text-zinc-200 truncate">
                  {ord.orderNumber} · {ord.company || ord.customerName}
                </span>
                <span className="font-mono text-[#facc15] shrink-0 tabular-nums">
                  {ord.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-lg bg-[#09090e] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white flex items-center gap-2">
              <Layers className="w-3.5 h-3.5 text-[#facc15]" />
              {bn ? 'সক্রিয় স্টোরফ্রন্ট সেকশন' : 'Live Template Nodes'} · {state.activeTemplateKey}
            </span>
            <button
              type="button"
              onClick={() => dispatch({ type: 'SHUFFLE_TEMPLATE_DRAMATIC' })}
              title={tr(locale, 'dramaticShuffleTitle')}
              aria-label="Shuffle"
              className="text-xs font-mono text-zinc-300 hover:text-[#facc15] cursor-pointer"
            >
              ↻ +1/+200/+30
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {homeSections.slice(0, 6).map((sec) => {
              const media = resolveMedia(sec.media.primaryId);
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    dispatch({ type: 'SELECT_SECTION', payload: sec.id });
                    dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'Builder Studio' });
                  }}
                  className="group text-left rounded bg-[#050507] border border-white/10 hover:border-[#e11d48]/60 overflow-hidden cursor-pointer transition-transform hover:-translate-y-0.5"
                >
                  <div className="relative h-20 bg-black overflow-hidden">
                    <img
                      src={media.url}
                      alt={sec.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    <span className="absolute bottom-1.5 left-2 text-[10px] font-mono text-[#facc15]">
                      {sec.media.primaryId}
                    </span>
                  </div>
                  <div className="px-2 py-1.5">
                    <div className="text-[11px] font-bold text-white truncate">
                      {trSectionName(locale, sec.type, sec.name)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <BulkCsvImportModal
        open={importOpen}
        defaultEntity={importEntity}
        defaultPipeline={importPipeline}
        onClose={() => setImportOpen(false)}
      />
    </div>
  );
};
