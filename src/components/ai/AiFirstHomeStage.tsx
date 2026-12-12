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
  Zap,
} from 'lucide-react';
import { tr, trOrderStatus, trSectionName } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { SwarmDirectiveId } from '../../types/swarm';

const PROMPT_CHIPS: { id: SwarmDirectiveId; en: string; bn: string }[] = [
  { id: 'full_storefront_build', en: 'Generate Storefront Sections', bn: 'স্টোরফ্রন্ট সেকশন তৈরি' },
  { id: 'bind_regional_markets', en: 'Sync BDT/USD Markets', bn: 'BDT/USD মার্কেট সিঙ্ক' },
  { id: 'spawn_vertical_drop', en: 'Create 15-SKU Drop', bn: '১৫-SKU ড্রপ তৈরি' },
  { id: 'run_qa_and_fix', en: 'Audit & Fix Schema', bn: 'অডিট ও স্কিমা ফিক্স' },
];

export const AiFirstHomeStage: React.FC = () => {
  const { state, dispatch, executeSwarmDirective, activeTenant, activePlan, resolveMedia } =
    useBuilderStore();
  const locale = state.locale;
  const [recentsOpen, setRecentsOpen] = useState(false);

  const isLocal = state.swarm.brainMode === 'local';
  const homeSections = state.templates.Home || [];
  const grossRevenue = state.orders.reduce((sum, o) => sum + o.totalBdt, 0);
  const unfulfilledCount = state.orders.filter((o) => o.fulfillmentStatus !== 'Fulfilled').length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeSwarmDirective('custom', state.swarm.customPrompt);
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
              {homeSections.length} {locale === 'bn' ? 'সেকশন' : 'sections'}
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
              ↻ {state.lastSyncAt}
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
                locale === 'bn'
                  ? 'Eye of AI বা সোয়ার্মকে নির্দেশ দিন...'
                  : 'Ask Eye of AI or Swarm...'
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
                title={locale === 'bn' ? 'সাম্প্রতিক প্রম্পট' : 'Recent prompts'}
                aria-label="Recents"
                className="h-8 px-2.5 rounded-md bg-[#101018] hover:bg-white/10 border border-white/10 text-xs text-zinc-300 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 text-zinc-400" />
                <span className="hidden sm:inline">{locale === 'bn' ? 'সাম্প্রতিক' : 'Recents'}</span>
              </button>

              <button
                type="button"
                onClick={() => dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'Eye of AI' })}
                title={locale === 'bn' ? 'Eye of AI ক্যামেরা স্ক্যান' : 'Scan via Eye of AI Camera'}
                aria-label="Eye of AI Camera"
                className="h-8 px-2.5 rounded-md bg-[#e11d48]/15 hover:bg-[#e11d48]/25 border border-[#e11d48]/40 text-xs text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Camera className="w-3.5 h-3.5 text-[#e11d48]" />
                <span className="hidden sm:inline font-semibold">
                  {locale === 'bn' ? 'ক্যামেরা' : 'Eye'}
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
                title={locale === 'bn' ? 'সেকশন যুক্ত করুন' : 'Attach section preset'}
                aria-label="Attach section"
                className="h-8 px-2.5 rounded-md bg-[#101018] hover:bg-white/10 border border-white/10 text-xs text-zinc-300 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-zinc-400" />
                <span className="hidden sm:inline">{locale === 'bn' ? 'যুক্ত' : 'Attach'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  dispatch({
                    type: 'SET_SWARM_PROMPT',
                    payload: 'Create 15-SKU Drop + Sync BDT/USD Markets',
                  })
                }
                title={locale === 'bn' ? 'ভয়েস টেমপ্লেট প্রম্পট' : 'Dictate quick drop prompt'}
                aria-label="Voice prompt"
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
              {/* Dual Mode Brain Toggle: Local Brain vs Cloud Gemini */}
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

        {/* Cloud Gemini Honest Error Alert + 1-Click Local Brain Fallback */}
        {state.swarm.cloudError && (
          <div className="rounded-lg bg-[#101018] border border-[#e11d48]/50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-zinc-200">{state.swarm.cloudError}</span>
            <button
              type="button"
              onClick={() => {
                dispatch({ type: 'SET_SWARM_BRAIN_MODE', payload: 'local' });
                executeSwarmDirective(state.swarm.activeDirective || 'custom', state.swarm.customPrompt);
              }}
              className="px-3 py-1 rounded bg-[#facc15] text-[#050507] font-bold cursor-pointer whitespace-nowrap"
            >
              Run via Local Brain
            </button>
          </div>
        )}

        {/* Instant Prompt Chips */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {PROMPT_CHIPS.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => executeSwarmDirective(chip.id)}
              className="px-3 py-1.5 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/10 hover:border-[#facc15]/50 text-xs font-medium text-zinc-200 hover:text-[#facc15] cursor-pointer whitespace-nowrap transition-colors"
            >
              {locale === 'bn' ? chip.bn : chip.en}
            </button>
          ))}
        </div>
      </div>

      {/* 3 Clean Interactive Setup / Action Cards Beneath Prompt Bar */}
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
              {locale === 'bn' ? 'Eye of AI দিয়ে স্ক্যান করুন' : 'Scan with Eye of AI'}
            </div>
            <div className="text-xs text-zinc-400">
              {locale === 'bn'
                ? 'লাইভ ক্যামেরা, SKU, ম্যাটেরিয়াল ও QA'
                : 'Live Camera, Material SKU & QA'}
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
              19+ BLOCKS
            </div>
            <div className="text-sm font-bold text-white">
              {locale === 'bn' ? 'স্টোর থিম নির্বাচন করুন' : 'Choose Store Theme'}
            </div>
            <div className="text-xs text-zinc-400">
              {locale === 'bn' ? 'সেকশন কাস্টমাইজার ও JSON প্যাক' : 'Live Customizer & JSON Theme Pack'}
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
              {locale === 'bn' ? 'নগদ ও PayPal সক্রিয় করুন' : 'Activate Nagad & PayPal'}
            </div>
            <div className="text-xs text-zinc-400">
              {locale === 'bn' ? 'BDT ও USD তাৎক্ষণিক সাবস্ক্রিপশন' : 'BDT mobile & USD checkout flow'}
            </div>
          </div>
          <span className="w-8 h-8 rounded-md bg-[#101018] border border-white/10 text-[#facc15] flex items-center justify-center shrink-0">
            <CreditCard className="w-4 h-4" />
          </span>
        </button>
      </div>

      {/* Live Synced Telemetry & Active Section Strip */}
      <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 rounded-lg bg-[#09090e] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white flex items-center gap-2">
              <ShoppingBag className="w-3.5 h-3.5 text-[#e11d48]" />
              {locale === 'bn' ? 'সিঙ্কড অর্ডার ও রাজস্ব' : 'Synced Store Telemetry'}
            </span>
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_NAV', payload: { nav: 'Orders' } })}
              className="text-[11px] font-mono text-zinc-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{state.orders.length}</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="p-3 rounded bg-[#101018] border border-white/10">
              <div className="text-[11px] font-mono text-zinc-500">{tr(locale, 'grossPipeline')}</div>
              <div className="text-lg font-bold text-white tabular-nums mt-0.5">
                ৳{grossRevenue.toLocaleString()}
              </div>
            </div>
            <div className="p-3 rounded bg-[#101018] border border-white/10">
              <div className="text-[11px] font-mono text-zinc-500">{tr(locale, 'fulfillmentQueue')}</div>
              <div className="text-lg font-bold text-[#facc15] tabular-nums mt-0.5">
                {unfulfilledCount}
              </div>
            </div>
          </div>

          <div className="divide-y divide-white/5 text-xs">
            {state.orders.slice(0, 3).map((ord) => (
              <div key={ord.id} className="py-2 flex items-center justify-between gap-2">
                <span className="font-mono text-zinc-200 truncate">
                  {ord.orderNumber} · {ord.customerName}
                </span>
                <span className="font-mono text-zinc-400 shrink-0 tabular-nums">
                  {trOrderStatus(locale, ord.fulfillmentStatus)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-lg bg-[#09090e] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white flex items-center gap-2">
              <Layers className="w-3.5 h-3.5 text-[#facc15]" />
              {locale === 'bn' ? 'সক্রিয় স্টোরফ্রন্ট সেকশন' : 'Live Template Nodes'} · {state.activeTemplateKey}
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
    </div>
  );
};
