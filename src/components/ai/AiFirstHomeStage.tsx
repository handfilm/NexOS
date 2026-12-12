import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  AudioLines,
  BarChart3,
  Brain,
  Check,
  Cloud,
  Code2,
  Cpu,
  CreditCard,
  Eye,
  Factory,
  Globe,
  History,
  ImagePlus,
  Layers,
  Mic,
  Package,
  PanelRight,
  Plus,
  ShoppingBag,
  Shuffle,
  SlidersHorizontal,
  Smartphone,
  Store,
  Terminal,
  Upload,
  Users,
  Webhook,
  X,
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
import { ClassicWorkspace } from '../classic/ClassicWorkspace';
import { RawxLiveActivityWidget } from '../rawx/RawxLiveActivityWidget';
import { BulkCsvImportModal } from '../sync/BulkCsvImportModal';
import { RealDataEmptyBanner } from '../sync/RealDataEmptyBanner';
import { HoverDetailCardButton } from '../ui/HoverDetailCardButton';

type ContextScopeId = 'customers' | 'suppliers' | 'orders' | 'rawx' | 'vision';

const CONTEXT_SCOPES: { id: ContextScopeId; label: string; labelBn: string; countMeta: string }[] = [
  { id: 'customers', label: 'Customers Vault', labelBn: 'কাস্টমার ভল্ট', countMeta: '15,265+' },
  { id: 'suppliers', label: 'Suppliers Network', labelBn: 'সাপ্লায়ার নেটওয়ার্ক', countMeta: '2,761+' },
  { id: 'orders', label: 'Active Orders', labelBn: 'অ্যাক্টিভ অর্ডার', countMeta: '50+' },
  { id: 'rawx', label: 'RAWx Theme Blocks', labelBn: 'RAWx থিম ব্লক', countMeta: '18 Stages' },
  { id: 'vision', label: 'Visual Memory', labelBn: 'ভিশন মেমরি', countMeta: 'READ-IQ' },
];

const QUICK_STARTERS: {
  id: SwarmDirectiveId | 'scale_query';
  en: string;
  bn: string;
  queryText?: string;
}[] = [
  {
    id: 'scale_query',
    en: 'Top B2B buyers in Japan',
    bn: 'জাপানের সেরা B2B বায়ার',
    queryText: 'Find top 50 B2B customers in Japan',
  },
  {
    id: 'scale_query',
    en: 'Gazipur LWG Gold < 500 MOQ',
    bn: 'গাজীপুর LWG Gold <৫০০ MOQ',
    queryText: 'Show Gazipur LWG Gold suppliers under 500 MOQ',
  },
  {
    id: 'full_storefront_build',
    en: 'Build RAWx storefront',
    bn: 'RAWx স্টোরফ্রন্ট তৈরি',
  },
  {
    id: 'run_qa_and_fix',
    en: 'Audit & fix theme',
    bn: 'অডিট ও ফিক্স',
  },
];

interface AiFirstHomeStageProps {
  showClassicOverview?: boolean;
  onSwitchToClassic?: () => void;
}

export const AiFirstHomeStage: React.FC<AiFirstHomeStageProps> = ({
  showClassicOverview = false,
  onSwitchToClassic,
}) => {
  const { state, dispatch, executeSwarmDirective, activeTenant, activePlan, resolveMedia } =
    useBuilderStore();
  const scale = useRealDataVault();
  const locale = state.locale;
  const bn = locale === 'bn';

  const [plusOpen, setPlusOpen] = useState(false);
  const [recentsOpen, setRecentsOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [attachedScopes, setAttachedScopes] = useState<ContextScopeId[]>([
    'customers',
    'suppliers',
    'rawx',
  ]);
  const [attachedImageName, setAttachedImageName] = useState<string | null>(null);
  const [scaleQueryResult, setScaleQueryResult] = useState<VaultQueryIntentResult | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importEntity, setImportEntity] = useState<BulkImportEntity>('customers');
  const [importPipeline, setImportPipeline] = useState<IngestionPipelineTab>('dropzone');

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const isLocal = state.swarm.brainMode === 'local';
  const homeSections = state.templates.Home || [];

  const toggleScope = (id: ContextScopeId) => {
    setAttachedScopes((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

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

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const prompt = state.swarm.customPrompt.trim();
    if (!prompt && attachedScopes.length === 0) {
      runPromptOrScaleQuery('Generate Storefront Sections', 'full_storefront_build');
      return;
    }
    runPromptOrScaleQuery(prompt || 'Audit & Fix Schema', 'custom');
  };

  const handleVoiceDictation = () => {
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) {
      window.dispatchEvent(new CustomEvent('nexus:open-voice'));
      return;
    }
    try {
      const rec = new Rec();
      rec.lang = bn ? 'bn-BD' : 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setListening(true);
      rec.onresult = (ev) => {
        const text = ev.results?.[0]?.[0]?.transcript || '';
        if (text) {
          const next = state.swarm.customPrompt ? `${state.swarm.customPrompt} ${text}` : text;
          dispatch({ type: 'SET_SWARM_PROMPT', payload: next });
        }
      };
      rec.onerror = () => {
        setListening(false);
        window.dispatchEvent(new CustomEvent('nexus:open-voice'));
      };
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
      window.dispatchEvent(new CustomEvent('nexus:open-voice'));
    }
  };

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachedImageName(file.name);
    if (!attachedScopes.includes('vision')) {
      setAttachedScopes((prev) => [...prev, 'vision']);
    }
    dispatch({
      type: 'SET_TOAST',
      payload: bn
        ? `${file.name} কনটেক্সটে যুক্ত হয়েছে`
        : `${file.name} attached to vision context`,
    });
    e.target.value = '';
  };

  const panelShortcuts = useMemo(
    () => [
      {
        id: 'Orders',
        title: bn ? 'অর্ডার ও ডিসপ্যাচ' : 'Orders',
        subtitle: `${scale.stats.ordersCount} active D2C & export orders`,
        kicker: 'Fulfillment',
        icon: <ShoppingBag className="w-4 h-4" />,
        onClick: () => dispatch({ type: 'SET_NAV', payload: { nav: 'Orders' } }),
      },
      {
        id: 'Products',
        title: bn ? 'প্রোডাক্ট ও SKU' : 'Products',
        subtitle: `${scale.stats.productsCount} RAWx & leather SKUs`,
        kicker: 'Catalog',
        icon: <Package className="w-4 h-4" />,
        onClick: () => dispatch({ type: 'SET_NAV', payload: { nav: 'Products' } }),
      },
      {
        id: 'Customers',
        title: bn ? 'কাস্টমার CRM' : 'Customers',
        subtitle: `${scale.stats.customersCount.toLocaleString()}+ verified buyer accounts`,
        kicker: 'CRM Vault',
        icon: <Users className="w-4 h-4" />,
        onClick: () => dispatch({ type: 'SET_NAV', payload: { nav: 'Customers' } }),
      },
      {
        id: 'Suppliers',
        title: bn ? 'সাপ্লায়ার' : 'Suppliers',
        subtitle: `${scale.stats.suppliersCount.toLocaleString()}+ Bengal factories & tanneries`,
        kicker: 'Supply Chain',
        icon: <Factory className="w-4 h-4" />,
        onClick: () => dispatch({ type: 'SET_NAV', payload: { nav: 'Suppliers' } }),
      },
      {
        id: 'Online Store',
        title: bn ? 'থিম ও স্টোরফ্রন্ট' : 'Storefront Studio',
        subtitle: '18 live RAWx stages & visual block builder',
        kicker: 'CMS & Theme',
        icon: <Store className="w-4 h-4" />,
        onClick: () => dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'Builder Studio' }),
      },
      {
        id: 'Eye',
        title: 'Eye of AI',
        subtitle: 'Camera scanner, READ-IQ OCR & QA tolerances',
        kicker: 'Vision Core',
        icon: <Eye className="w-4 h-4 text-amber-300/90" />,
        onClick: () => dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'Eye of AI' }),
      },
      {
        id: 'Analytics',
        title: bn ? 'অ্যানালিটিক্স' : 'Analytics',
        subtitle: `৳${scale.stats.totalGmvBdt.toLocaleString()} gross order pipeline`,
        kicker: 'Telemetry',
        icon: <BarChart3 className="w-4 h-4" />,
        onClick: () => dispatch({ type: 'SET_NAV', payload: { nav: 'Analytics' } }),
      },
      {
        id: 'Agentic',
        title: bn ? 'এজেন্টিক সোয়ার্ম' : 'Agentic Swarm',
        subtitle: 'Multi-agent pipeline trace & workflow vault',
        kicker: 'Swarm Engine',
        icon: <Cpu className="w-4 h-4" />,
        onClick: () => dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'Swarm Focus' }),
      },
      {
        id: 'SaaS',
        title: bn ? 'SaaS ও ওয়েবহুক' : 'SaaS & Webhooks',
        subtitle: `Plans from ৳499/mo · Nagad & PayPal`,
        kicker: 'Monetization',
        icon: <Webhook className="w-4 h-4" />,
        onClick: () => dispatch({ type: 'SET_NAV', payload: { nav: 'SaaS Sales' } }),
      },
      {
        id: 'Android',
        title: bn ? 'অ্যান্ড্রয়েড OS' : 'Android Stage',
        subtitle: 'Mobile thumb navigation & swipe dispatch',
        kicker: 'Mobile',
        icon: <Smartphone className="w-4 h-4" />,
        onClick: () => dispatch({ type: 'SET_ANDROID_MODE', payload: true }),
      },
      {
        id: 'Live',
        title: bn ? 'লাইভ সাইট ব্রাউজার' : 'Live RAWx Domain',
        subtitle: 'Inspect rawx.handsandhead.com inside workspace',
        kicker: 'Preview',
        icon: <Globe className="w-4 h-4" />,
        onClick: () =>
          dispatch({ type: 'OPEN_LIVE_BROWSER', payload: { open: true, siteId: 'rawx_storefront' } }),
      },
      {
        id: 'Classic',
        title: bn ? 'ক্লাসিক মোড' : 'Classic Mode',
        subtitle: 'Switch to Classic Nexus Terminal shell',
        kicker: 'OS Shell',
        icon: <Terminal className="w-4 h-4" />,
        onClick: () => {
          if (onSwitchToClassic) onSwitchToClassic();
          else {
            const w = window as unknown as { setOsVersion?: (v: string) => void };
            w.setOsVersion?.('classic');
          }
        },
      },
    ],
    [bn, dispatch, onSwitchToClassic, scale.stats]
  );

  return (
    <div className="space-y-8 pb-10">
      {/* TOP AGENTIC FLOW — Minimal Headline + Big Advanced Context Box */}
      <section className="max-w-3xl mx-auto pt-3 sm:pt-5 space-y-5">
        <div className="text-center space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-100 text-balance">
            {bn ? `${activeTenant.name}-এ স্বাগতম` : `Welcome to ${activeTenant.name}`}
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400">
            {bn
              ? 'ক্লাউড বা লোকাল ব্রেইন দিয়ে স্টোর, অর্ডার ও RAWx ডিজাইন পরিচালনা করুন'
              : 'Command inventory, 15K+ buyers, factories, and RAWx storefront from one context box'}
          </p>
        </div>

        {/* BIG CONTEXT BOX */}
        <form
          onSubmit={handleSubmit}
          className="relative rounded-2xl bg-[#0c0c12] border border-white/[0.11] focus-within:border-white/[0.24] shadow-[0_20px_60px_-24px_rgba(0,0,0,0.85)] p-3.5 sm:p-4 transition-colors"
        >
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            onChange={handleImagePick}
            className="hidden"
          />

          <textarea
            rows={3}
            value={state.swarm.customPrompt}
            onChange={(e) => dispatch({ type: 'SET_SWARM_PROMPT', payload: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            placeholder={
              bn
                ? 'প্রোডাক্ট বর্ণনা, PO টেক-প্যাক, বায়ার কুয়েরি বা স্টোরফ্রন্ট নির্দেশ লিখুন...'
                : 'Describe a product, paste a B2B PO spec, query 15K customers / 2.7K factories, or command RAWx...'
            }
            className="w-full min-h-[84px] max-h-56 resize-y bg-transparent text-sm sm:text-[15px] leading-relaxed text-zinc-100 placeholder:text-zinc-500 outline-none px-1"
          />

          {/* Attached Advanced Context Chips (only shown when attached) */}
          {(attachedScopes.length > 0 || attachedImageName) && (
            <div className="flex flex-wrap items-center gap-1.5 px-1 pt-1.5 pb-2">
              {attachedScopes.map((scopeId) => {
                const sc = CONTEXT_SCOPES.find((x) => x.id === scopeId);
                if (!sc) return null;
                return (
                  <button
                    key={scopeId}
                    type="button"
                    onClick={() => toggleScope(scopeId)}
                    title="Click to remove context"
                    className="px-2 py-0.5 rounded-md bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[11px] font-mono text-zinc-300 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <span>{bn ? sc.labelBn : sc.label}</span>
                    <span className="text-zinc-500">{sc.countMeta}</span>
                    <X className="w-3 h-3 text-zinc-500" />
                  </button>
                );
              })}

              {attachedImageName && (
                <button
                  type="button"
                  onClick={() => setAttachedImageName(null)}
                  className="px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.10] text-[11px] font-mono text-amber-200/90 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-3 h-3" />
                  <span className="max-w-[140px] truncate">{attachedImageName}</span>
                  <X className="w-3 h-3 text-zinc-400" />
                </button>
              )}
            </div>
          )}

          {/* Icon-Only Action Bar Inside Context Box with Hover Detail Cards */}
          <div className="pt-2.5 border-t border-white/[0.07] flex items-center justify-between gap-2 relative">
            <div className="flex items-center gap-1">
              {/* + Attach Advanced Context & Data Vault */}
              <div className="relative">
                <HoverDetailCardButton
                  onClick={() => {
                    setPlusOpen((v) => !v);
                    setRecentsOpen(false);
                    setAdvancedOpen(false);
                  }}
                  title={bn ? 'কনটেক্সট ও ফাইল যুক্ত করুন' : 'Attach Context & Files'}
                  subtitle={
                    bn
                      ? 'ডাটা ভল্ট, CSV, ছবি বা সেকশন প্রিসেট যুক্ত করুন'
                      : 'Scope prompts to 15K buyers, 2.7K suppliers, images, or CSV imports'
                  }
                  kicker="Context Input"
                  side="top"
                  align="left"
                  active={plusOpen}
                >
                  <Plus className="w-4 h-4" />
                </HoverDetailCardButton>

                {plusOpen && (
                  <div className="absolute left-0 bottom-11 w-64 rounded-xl bg-[#111117] border border-white/[0.12] shadow-2xl p-2 z-[9995] space-y-1">
                    <div className="px-2 py-1 text-[10px] font-mono text-zinc-500">
                      {bn ? 'কনটেক্সট স্কোপ' : 'DATA & STUDIO CONTEXT'}
                    </div>
                    {CONTEXT_SCOPES.map((sc) => {
                      const on = attachedScopes.includes(sc.id);
                      return (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => toggleScope(sc.id)}
                          className="w-full px-2 py-1.5 rounded-lg hover:bg-white/[0.06] flex items-center justify-between text-xs text-zinc-200 cursor-pointer"
                        >
                          <span>{bn ? sc.labelBn : sc.label}</span>
                          <span className="flex items-center gap-1.5 font-mono text-[10px] text-zinc-400">
                            <span>{sc.countMeta}</span>
                            {on && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                          </span>
                        </button>
                      );
                    })}

                    <div className="pt-1 mt-1 border-t border-white/[0.08] space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setPlusOpen(false);
                          imageInputRef.current?.click();
                        }}
                        className="w-full px-2 py-1.5 rounded-lg hover:bg-white/[0.06] flex items-center gap-2 text-xs text-zinc-200 cursor-pointer"
                      >
                        <ImagePlus className="w-3.5 h-3.5 text-zinc-400" />
                        <span>{bn ? 'ছবি / স্যাম্পল স্ক্যান' : 'Attach Specimen Image'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPlusOpen(false);
                          setImportPipeline('dropzone');
                          setImportEntity('customers');
                          setImportOpen(true);
                        }}
                        className="w-full px-2 py-1.5 rounded-lg hover:bg-white/[0.06] flex items-center gap-2 text-xs text-zinc-200 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5 text-zinc-400" />
                        <span>{bn ? 'CSV / শিট ইমপোর্ট' : 'Import CSV / Sheet'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* THE EYE — Eye of AI Camera Vision & OCR */}
              <HoverDetailCardButton
                onClick={() => dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'Eye of AI' })}
                title="Eye of AI"
                subtitle={
                  bn
                    ? 'লাইভ ক্যামেরা HUD, READ-IQ OCR এবং কোয়ালিটি স্ক্যানার'
                    : 'Open live camera HUD, READ-IQ OCR extractor & leather/stitch QA'
                }
                kicker="Vision Core"
                meta={`${state.visualMemories.length} Nodes`}
                side="top"
                align="left"
              >
                <Eye className="w-4 h-4 text-zinc-200" />
              </HoverDetailCardButton>

              {/* Voice Dictation Mic */}
              <HoverDetailCardButton
                onClick={handleVoiceDictation}
                title={listening ? 'Listening...' : bn ? 'ভয়েস ডিকটেশন' : 'Voice Dictation'}
                subtitle={
                  bn
                    ? 'সরাসরি মুখে বলে কনটেক্সট বক্সে কমান্ড লিখুন'
                    : 'Speak a product inquiry, SKU query, or command directly into the prompt'
                }
                kicker="Voice Input"
                side="top"
                align="center"
                active={listening}
              >
                <Mic className={`w-4 h-4 ${listening ? 'text-rose-400' : ''}`} />
              </HoverDetailCardButton>

              {/* Voice PO Audio Studio */}
              <HoverDetailCardButton
                onClick={() => window.dispatchEvent(new CustomEvent('nexus:open-voice'))}
                title={bn ? 'ভয়েস PO ইঞ্জিন' : 'Voice PO Audio'}
                subtitle={
                  bn
                    ? 'অডিও নোট থেকে স্বয়ংক্রিয় টেক-প্যাক ও PO তৈরি করুন'
                    : 'Extract B2B factory specs and purchase orders from audio notes'
                }
                kicker="Audio Engine"
                side="top"
                align="center"
              >
                <AudioLines className="w-4 h-4" />
              </HoverDetailCardButton>

              {/* Recents */}
              <div className="relative">
                <HoverDetailCardButton
                  onClick={() => {
                    setRecentsOpen((v) => !v);
                    setPlusOpen(false);
                    setAdvancedOpen(false);
                  }}
                  title={bn ? 'সাম্প্রতিক প্রম্পট' : 'Recent Prompts'}
                  subtitle={
                    bn
                      ? 'পূর্বে চালানো প্রম্পট ও ওয়ার্কফ্লো পুনরায় ব্যবহার করুন'
                      : 'Re-run recent store commands and vault queries'
                  }
                  kicker="History"
                  side="top"
                  align="center"
                  active={recentsOpen}
                >
                  <History className="w-4 h-4" />
                </HoverDetailCardButton>

                {recentsOpen && (
                  <div className="absolute left-0 bottom-11 w-72 rounded-xl bg-[#111117] border border-white/[0.12] shadow-2xl p-1.5 z-[9995] space-y-0.5">
                    <div className="px-2 py-1 text-[10px] font-mono text-zinc-500">RECENTS</div>
                    {state.swarm.recentPrompts.map((rp) => (
                      <button
                        key={rp}
                        type="button"
                        onClick={() => {
                          dispatch({ type: 'SET_SWARM_PROMPT', payload: rp });
                          setRecentsOpen(false);
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-zinc-300 hover:bg-white/[0.06] hover:text-zinc-100 truncate cursor-pointer"
                      >
                        {rp}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Advanced Engine Parameters */}
              <div className="relative">
                <HoverDetailCardButton
                  onClick={() => {
                    setAdvancedOpen((v) => !v);
                    setPlusOpen(false);
                    setRecentsOpen(false);
                  }}
                  title={bn ? 'অ্যাডভান্সড কন্ট্রোল' : 'Advanced Parameters'}
                  subtitle={
                    bn
                      ? 'ডিস্ট্যান্ট শাফল, স্ন্যাপশট সেভ ও JSON এক্সপোর্ট'
                      : 'Trigger distant-step shuffle, save snapshot, or open JSON pack'
                  }
                  kicker="Engine Tools"
                  side="top"
                  align="center"
                  active={advancedOpen}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                </HoverDetailCardButton>

                {advancedOpen && (
                  <div className="absolute left-0 bottom-11 w-64 rounded-xl bg-[#111117] border border-white/[0.12] shadow-2xl p-2 z-[9995] space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        dispatch({ type: 'SHUFFLE_TEMPLATE_DRAMATIC' });
                        setAdvancedOpen(false);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/[0.06] flex items-center justify-between text-xs text-zinc-200 cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Shuffle className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Distant Reel Shuffle</span>
                      </span>
                      <span className="font-mono text-[10px] text-zinc-500">+1/+200/+30</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        dispatch({ type: 'SET_JSON_DRAWER_OPEN', payload: true });
                        setAdvancedOpen(false);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/[0.06] flex items-center justify-between text-xs text-zinc-200 cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Code2 className="w-3.5 h-3.5 text-zinc-400" />
                        <span>JSON Theme Schema</span>
                      </span>
                      <span className="font-mono text-[10px] text-zinc-500">Export</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        dispatch({ type: 'SET_PRO_SYNC_DRAWER_OPEN', payload: true });
                        setAdvancedOpen(false);
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/[0.06] flex items-center justify-between text-xs text-zinc-200 cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Layers className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Pro Edge Sync Vault</span>
                      </span>
                      <span className="font-mono text-[10px] text-emerald-400/80">Synced</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Swarm Sidekick Dock Toggle */}
              <HoverDetailCardButton
                onClick={() => dispatch({ type: 'TOGGLE_SWARM_DOCK' })}
                title={bn ? 'সোয়ার্ম সাইডকিক প্যানেল' : 'Swarm Sidekick Dock'}
                subtitle={
                  bn
                    ? 'ডানপাশে লাইভ এজেন্টিক সোয়ার্ম প্যানেল খুলুন'
                    : 'Toggle live multi-agent trace drawer beside your workspace'
                }
                kicker="Sidekick Panel"
                side="top"
                align="center"
                active={state.swarmDockOpen}
              >
                <PanelRight className="w-4 h-4" />
              </HoverDetailCardButton>
            </div>

            {/* Right: Brain Toggle + Subtle Execute Button */}
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="inline-flex p-0.5 rounded-lg bg-[#07070a] border border-white/[0.08]">
                <HoverDetailCardButton
                  onClick={() => dispatch({ type: 'SET_SWARM_BRAIN_MODE', payload: 'local' })}
                  title="Local Brain (Zero-API)"
                  subtitle="Deterministic zero-latency execution across local vault"
                  kicker="Execution Engine"
                  meta={`${state.swarm.lastExecutionMs}ms`}
                  side="top"
                  align="right"
                  active={isLocal}
                  className="w-7 h-7"
                >
                  <Brain className="w-3.5 h-3.5" />
                </HoverDetailCardButton>
                <HoverDetailCardButton
                  onClick={() => dispatch({ type: 'SET_SWARM_BRAIN_MODE', payload: 'cloud' })}
                  title="Cloud Gemini Swarm"
                  subtitle="Multi-step schema synthesis and multimodal analysis"
                  kicker="Execution Engine"
                  meta="Cloud"
                  side="top"
                  align="right"
                  active={!isLocal}
                  className="w-7 h-7"
                >
                  <Cloud className="w-3.5 h-3.5" />
                </HoverDetailCardButton>
              </div>

              <HoverDetailCardButton
                onClick={() => handleSubmit()}
                title={bn ? 'এখনই চালান' : 'Run Context Command'}
                subtitle={
                  state.swarm.running
                    ? 'Swarm pipeline is executing...'
                    : 'Execute prompt against real store vault and storefront blocks'
                }
                kicker="Enter"
                side="top"
                align="right"
                className="w-8 h-8 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 border-zinc-200 hover:text-zinc-950"
              >
                <ArrowUp className="w-4 h-4 text-zinc-950" />
              </HoverDetailCardButton>
            </div>
          </div>
        </form>

        {/* Quiet Quick Prompt Starters */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {QUICK_STARTERS.map((chip, i) => (
            <button
              key={`${chip.id}-${i}`}
              type="button"
              onClick={() =>
                chip.id === 'scale_query' && chip.queryText
                  ? runPromptOrScaleQuery(chip.queryText, 'custom')
                  : runPromptOrScaleQuery(chip.en, chip.id as SwarmDirectiveId)
              }
              className="px-3 py-1.5 rounded-lg bg-[#0c0c11] hover:bg-[#14141d] border border-white/[0.08] hover:border-white/[0.16] text-xs text-zinc-400 hover:text-zinc-100 cursor-pointer whitespace-nowrap transition-colors"
            >
              {bn ? chip.bn : chip.en}
            </button>
          ))}
        </div>

        {/* Scale Query Result Box (if active) */}
        {scaleQueryResult && scaleQueryResult.matched && (
          <div className="rounded-xl bg-[#0c0c12] border border-white/[0.12] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-zinc-100">
                  {bn ? scaleQueryResult.titleBn : scaleQueryResult.titleEn}
                </div>
                <div className="text-[11px] font-mono text-zinc-400 tabular-nums">
                  {scaleQueryResult.latencyMs}ms · {scaleQueryResult.summaryTokens.join(' · ')}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    dispatch({ type: 'SET_NAV', payload: { nav: scaleQueryResult.targetNav } })
                  }
                  className="h-7 px-3 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Open {scaleQueryResult.targetNav}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setScaleQueryResult(null)}
                  aria-label="Clear query result"
                  className="w-7 h-7 rounded-lg bg-[#14141c] border border-white/[0.08] text-zinc-400 hover:text-zinc-100 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="divide-y divide-white/[0.06] rounded-lg bg-[#08080c] border border-white/[0.08]">
              {scaleQueryResult.previewRows.map((row) => (
                <div
                  key={row.id}
                  onClick={() =>
                    dispatch({ type: 'SET_NAV', payload: { nav: scaleQueryResult.targetNav } })
                  }
                  className="px-3 py-2 flex items-center justify-between gap-3 hover:bg-white/[0.04] cursor-pointer text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-zinc-100 truncate">{row.primary}</div>
                    <div className="text-[11px] font-mono text-zinc-500 truncate">{row.secondary}</div>
                  </div>
                  <div className="text-right shrink-0 font-mono">
                    <div className="font-semibold text-zinc-200 tabular-nums">{row.metric}</div>
                    <div className="text-[10px] text-zinc-500">{row.badge}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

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

      {/* 3 CLEAN PRIMARY CARDS BELOW CONTEXT BOX (Matching Reference Clean Look & Subtle Palette) */}
      <section className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'Eye of AI' })}
          className="group text-left p-5 rounded-xl bg-[#0c0c11] hover:bg-[#111118] border border-white/[0.08] hover:border-white/[0.16] transition-colors cursor-pointer flex items-start justify-between gap-3"
        >
          <div className="space-y-1.5">
            <div className="text-sm font-semibold text-zinc-100">
              {bn ? 'Eye of AI ও ক্যাটালগ' : 'Eye of AI & Inventory'}
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {bn
                ? 'লাইভ ক্যামেরায় স্যাম্পল স্ক্যান ও SKU তৈরি করুন'
                : 'Scan physical samples via live camera HUD and READ-IQ'}
            </p>
            <div className="text-[11px] font-mono text-zinc-500 pt-1 tabular-nums">
              {state.visualMemories.length} vision nodes · {scale.stats.productsCount} SKUs
            </div>
          </div>
          <span className="w-9 h-9 rounded-lg bg-[#14141d] border border-white/[0.08] text-zinc-200 group-hover:text-white flex items-center justify-center shrink-0">
            <Eye className="w-4 h-4" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'Builder Studio' })}
          className="group text-left p-5 rounded-xl bg-[#0c0c11] hover:bg-[#111118] border border-white/[0.08] hover:border-white/[0.16] transition-colors cursor-pointer flex items-start justify-between gap-3"
        >
          <div className="space-y-1.5">
            <div className="text-sm font-semibold text-zinc-100">
              {bn ? 'স্টোরফ্রন্ট ডিজাইন' : 'Choose store design'}
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {bn
                ? '১৮টি RAWx স্টেজ ও রিয়েল-টাইম সেকশন এডিট করুন'
                : 'Edit modular RAWx blocks, design tokens, and live stages'}
            </p>
            <div className="text-[11px] font-mono text-zinc-500 pt-1 tabular-nums">
              18 live stages · {homeSections.length} blocks
            </div>
          </div>
          <span className="w-9 h-9 rounded-lg bg-[#14141d] border border-white/[0.08] text-zinc-300 group-hover:text-white flex items-center justify-center shrink-0">
            <Store className="w-4 h-4" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => dispatch({ type: 'SET_BILLING_MODAL', payload: { open: true, planId: 'growth' } })}
          className="group text-left p-5 rounded-xl bg-[#0c0c11] hover:bg-[#111118] border border-white/[0.08] hover:border-white/[0.16] transition-colors cursor-pointer flex items-start justify-between gap-3"
        >
          <div className="space-y-1.5">
            <div className="text-sm font-semibold text-zinc-100">
              {bn ? 'পেমেন্ট ও ওয়েবহুক' : 'Set up payments'}
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {bn
                ? 'নগদ BDT, PayPal USD ও অর্ডার অ্যালার্ট সক্রিয় করুন'
                : 'Enable Nagad BDT, PayPal USD, and live order webhooks'}
            </p>
            <div className="text-[11px] font-mono text-zinc-500 pt-1 tabular-nums">
              ৳{activePlan.priceBdt.toLocaleString()}/mo · {activePlan.name}
            </div>
          </div>
          <span className="w-9 h-9 rounded-lg bg-[#14141d] border border-white/[0.08] text-zinc-300 group-hover:text-white flex items-center justify-center shrink-0">
            <CreditCard className="w-4 h-4" />
          </span>
        </button>
      </section>

      {/* ALL OTHER PANELS FLOW CLEANLY BELOW */}
      <section className="max-w-5xl mx-auto space-y-5">
        {/* Clean Icon-Only Workspace Panel Launcher Strip (Mouse-Over Detail Cards) */}
        <div className="rounded-xl bg-[#0c0c11] border border-white/[0.08] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-medium text-zinc-400">
            {bn ? 'অন্যান্য প্যানেল' : 'All Panels'}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {panelShortcuts.map((item) => (
              <HoverDetailCardButton
                key={item.id}
                onClick={item.onClick}
                title={item.title}
                subtitle={item.subtitle}
                kicker={item.kicker}
                side="top"
                align="center"
                className="w-9 h-9 bg-[#121219] border-white/[0.07] hover:border-white/[0.18]"
              >
                {item.icon}
              </HoverDetailCardButton>
            ))}
          </div>
        </div>

        {/* Classic Workspace Overview Panels (if Classic Workspace visual mode active) OR Clean Operations + Visual Strip */}
        {showClassicOverview ? (
          <ClassicWorkspace />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 rounded-xl bg-[#0c0c11] border border-white/[0.08] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-200 flex items-center gap-2">
                  <ShoppingBag className="w-3.5 h-3.5 text-zinc-400" />
                  <span>{bn ? 'অর্ডার ও পাইপলাইন' : 'Orders & Pipeline'}</span>
                </span>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'SET_NAV', payload: { nav: 'Orders' } })}
                  className="text-[11px] font-mono text-zinc-400 hover:text-zinc-100 inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>{scale.stats.ordersCount}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-[#121219] border border-white/[0.06]">
                  <div className="text-[10px] font-mono text-zinc-500">PIPELINE GMV</div>
                  <div className="text-base font-semibold text-zinc-100 tabular-nums mt-0.5">
                    ৳{scale.stats.totalGmvBdt.toLocaleString()}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#121219] border border-white/[0.06]">
                  <div className="text-[10px] font-mono text-zinc-500">OPEN PO / AOV</div>
                  <div className="text-base font-semibold text-zinc-200 tabular-nums mt-0.5">
                    {scale.stats.openProductionOrders} · ৳{Math.round(scale.stats.avgOrderValueBdt / 1000)}K
                  </div>
                </div>
              </div>

              <div className="divide-y divide-white/[0.05] text-xs">
                {scale.orders.slice(0, 3).map((ord) => (
                  <div
                    key={ord.id}
                    onClick={() => dispatch({ type: 'SET_NAV', payload: { nav: 'Orders' } })}
                    className="py-2 flex items-center justify-between gap-2 hover:bg-white/[0.03] px-1 rounded cursor-pointer"
                  >
                    <span className="font-mono text-zinc-300 truncate">
                      {ord.orderNumber} · {ord.company || ord.customerName}
                    </span>
                    <span className="font-mono text-zinc-400 shrink-0 tabular-nums">
                      {ord.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl bg-[#0c0c11] border border-white/[0.08] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-200 flex items-center gap-2">
                  <Layers className="w-3.5 h-3.5 text-zinc-400" />
                  <span>{bn ? 'স্টোরফ্রন্ট নোড' : 'RAWx Sections'} · {state.activeTemplateKey}</span>
                </span>
                <HoverDetailCardButton
                  onClick={() => dispatch({ type: 'SHUFFLE_TEMPLATE_DRAMATIC' })}
                  title={tr(locale, 'dramaticShuffleTitle')}
                  subtitle="Cycle storefront visual slots using distant-stride offsets"
                  kicker="Visual Shuffle"
                  side="top"
                  align="right"
                  className="w-7 h-7"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                </HoverDetailCardButton>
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
                      className="group text-left rounded-lg bg-[#08080c] border border-white/[0.08] hover:border-white/[0.20] overflow-hidden cursor-pointer transition-colors"
                    >
                      <div className="relative h-20 bg-black overflow-hidden">
                        <img
                          src={media.url}
                          alt={sec.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover opacity-85 group-hover:opacity-100 group-hover:scale-105 transition-all duration-300"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                      </div>
                      <div className="px-2.5 py-1.5">
                        <div className="text-[11px] font-medium text-zinc-200 truncate">
                          {trSectionName(locale, sec.type, sec.name)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
        {/* Live RAWx Cross-Tab Activity Feed */}
        <RawxLiveActivityWidget maxRows={6} />
      </section>

      <BulkCsvImportModal
        open={importOpen}
        defaultEntity={importEntity}
        defaultPipeline={importPipeline}
        onClose={() => setImportOpen(false)}
      />
    </div>
  );
};
