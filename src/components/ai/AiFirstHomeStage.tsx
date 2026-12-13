import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  AudioLines,
  BookOpen,
  Brain,
  Check,
  Cloud,
  Code2,
  Cpu,
  Eye,
  Factory,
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
  Sparkles,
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
import { LiveWebsiteDomainDock } from '../rawx/LiveWebsiteDomainDock';
import { RawxLiveActivityWidget } from '../rawx/RawxLiveActivityWidget';
import {
  CatalogueHudTab,
  SuperMassiveCatalogueDrawer,
} from '../rawx/SuperMassiveCatalogueDrawer';
import { BulkCsvImportModal } from '../sync/BulkCsvImportModal';
import { RealDataEmptyBanner } from '../sync/RealDataEmptyBanner';
import { HoverDetailCardButton } from '../ui/HoverDetailCardButton';
import { LiveLoopVideoLayer } from '../ui/LiveLoopVideoLayer';
import { SwarmLiveStreamPanel } from './SwarmLiveStreamPanel';

type ContextScopeId = 'customers' | 'suppliers' | 'orders' | 'rawx' | 'vision';

interface MainPanelCard {
  id: string;
  title: string;
  metric: string;
  accentLabel?: string;
  mediaUrl: string;
  accentHex: string;
  icon: React.ReactNode;
  active?: boolean;
  onClick: () => void;
}

interface MinimalistHoverCard {
  id: string;
  title: string;
  badge: string;
  metric: string;
  hoverDetail: string;
  hoverSub: string;
  actionLabel: string;
  accentHex: string;
  icon: React.ReactNode;
  onClick: () => void;
}

interface AiFirstHomeStageProps {
  showClassicOverview?: boolean;
  onSwitchToClassic?: () => void;
}

export const AiFirstHomeStage: React.FC<AiFirstHomeStageProps> = ({
  showClassicOverview = false,
  onSwitchToClassic,
}) => {
  const { state, dispatch, executeSwarmDirective, escalateToGemini, activePlan, resolveMedia } =
    useBuilderStore();
  const scale = useRealDataVault();
  const locale = state.locale;
  const bn = locale === 'bn';

  const [plusOpen, setPlusOpen] = useState(false);
  const [recentsOpen, setRecentsOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [attachedScopes, setAttachedScopes] = useState<ContextScopeId[]>([]);
  const [attachedImageName, setAttachedImageName] = useState<string | null>(null);
  const [attachedImageDataUrl, setAttachedImageDataUrl] = useState<string | null>(null);
  const [voiceTranscript, setVoiceTranscript] = useState<string | null>(null);
  const [scaleQueryResult, setScaleQueryResult] = useState<VaultQueryIntentResult | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importEntity, setImportEntity] = useState<BulkImportEntity>('customers');
  const [importPipeline, setImportPipeline] = useState<IngestionPipelineTab>('dropzone');
  const [catalogueOpen, setCatalogueOpen] = useState(false);
  const [catalogueTab, setCatalogueTab] = useState<CatalogueHudTab>('wings');

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const brainMode = state.swarm.brainMode;
  const homeSections = state.templates.Home || [];

  const contextScopes = useMemo(
    () => [
      {
        id: 'customers' as ContextScopeId,
        label: 'Customers Vault',
        labelBn: 'কাস্টমার ভল্ট',
        countMeta: `${scale.stats.customersCount.toLocaleString()}`,
      },
      {
        id: 'suppliers' as ContextScopeId,
        label: 'Suppliers Network',
        labelBn: 'সাপ্লায়ার নেটওয়ার্ক',
        countMeta: `${scale.stats.suppliersCount.toLocaleString()}`,
      },
      {
        id: 'orders' as ContextScopeId,
        label: 'Active Orders',
        labelBn: 'অ্যাক্টিভ অর্ডার',
        countMeta: `${scale.stats.ordersCount}`,
      },
      {
        id: 'rawx' as ContextScopeId,
        label: 'RAWx Theme Blocks',
        labelBn: 'RAWx থিম ব্লক',
        countMeta: '18 Stages',
      },
      {
        id: 'vision' as ContextScopeId,
        label: 'Visual Memory',
        labelBn: 'ভিশন মেমরি',
        countMeta: 'READ-IQ',
      },
    ],
    [scale.stats.customersCount, scale.stats.ordersCount, scale.stats.suppliersCount]
  );

  const toggleScope = (id: ContextScopeId) => {
    setAttachedScopes((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const runPromptOrScaleQuery = (rawPrompt: string, directive: SwarmDirectiveId = 'custom') => {
    const trimmed = rawPrompt.trim();
    const hasVision = Boolean(attachedImageDataUrl);
    if (directive === 'custom' && trimmed && !hasVision && brainMode !== 'cloud') {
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
    executeSwarmDirective(directive, trimmed, {
      imageDataUrl: attachedImageDataUrl || undefined,
      voiceTranscript: voiceTranscript || undefined,
    });
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const prompt = state.swarm.customPrompt.trim();
    if (!prompt && attachedScopes.length === 0 && !attachedImageDataUrl) {
      runPromptOrScaleQuery('Generate Storefront Sections', 'full_storefront_build');
      return;
    }
    runPromptOrScaleQuery(
      prompt || (attachedImageDataUrl ? 'Inspect attached specimen image, create SKU & storefront section' : 'Audit & Fix Schema'),
      'custom'
    );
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
          setVoiceTranscript(text);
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
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : null;
      setAttachedImageDataUrl(dataUrl);
    };
    reader.readAsDataURL(file);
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

  // 8 Main Panels rendered with Animated Hover + Live Video Playback layered inside every card
  const mainVerticalPanels: MainPanelCard[] = useMemo(
    () => [
      {
        id: 'Orders',
        title: bn ? 'অর্ডার' : 'Orders',
        metric: `${scale.stats.ordersCount}`,
        accentLabel: `৳${Math.round(scale.stats.totalGmvBdt / 1000).toLocaleString()}K GMV`,
        mediaUrl: resolveMedia('media-rawx-duffel').url,
        accentHex: '#e11d48',
        icon: <ShoppingBag className="w-4 h-4" />,
        active: state.activeNav === 'Orders',
        onClick: () => dispatch({ type: 'SET_NAV', payload: { nav: 'Orders' } }),
      },
      {
        id: 'Products',
        title: bn ? 'প্রোডাক্ট' : 'Products',
        metric: `${scale.stats.productsCount}`,
        accentLabel: 'Codebase Catalog',
        mediaUrl: resolveMedia('media-rawx-hoodie').url,
        accentHex: '#facc15',
        icon: <Package className="w-4 h-4" />,
        active: state.activeNav === 'Products',
        onClick: () => dispatch({ type: 'SET_NAV', payload: { nav: 'Products' } }),
      },
      {
        id: 'Customers',
        title: bn ? 'কাস্টমার' : 'Customers',
        metric: `${scale.stats.customersCount.toLocaleString()}`,
        accentLabel: 'Codebase Buyers',
        mediaUrl: resolveMedia('media-hh-wallet').url,
        accentHex: '#10b981',
        icon: <Users className="w-4 h-4" />,
        active: state.activeNav === 'Customers',
        onClick: () => dispatch({ type: 'SET_NAV', payload: { nav: 'Customers' } }),
      },
      {
        id: 'Suppliers',
        title: bn ? 'সাপ্লায়ার' : 'Suppliers',
        metric: `${scale.stats.suppliersCount.toLocaleString()}`,
        accentLabel: 'Bonded RMG Directory',
        mediaUrl: resolveMedia('media-handfilm-bench').url,
        accentHex: '#38bdf8',
        icon: <Factory className="w-4 h-4" />,
        active: state.activeNav === 'Suppliers',
        onClick: () => dispatch({ type: 'SET_NAV', payload: { nav: 'Suppliers' } }),
      },
      {
        id: 'Online Store',
        title: bn ? 'স্টোরফ্রন্ট' : 'Storefront Studio',
        metric: '18 Stages',
        accentLabel: 'RAWx Theme Studio',
        mediaUrl: resolveMedia('media-atelier-hero').url,
        accentHex: '#e11d48',
        icon: <Store className="w-4 h-4" />,
        active: state.osVisualMode === 'Builder Studio',
        onClick: () => dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'Builder Studio' }),
      },
      {
        id: 'Eye',
        title: 'Eye of AI',
        metric: `${state.visualMemories.length} Nodes`,
        accentLabel: 'READ-IQ Vision HUD',
        mediaUrl: resolveMedia('media-handfilm-portrait').url,
        accentHex: '#facc15',
        icon: <Eye className="w-4 h-4" />,
        active: state.osVisualMode === 'Eye of AI',
        onClick: () => dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'Eye of AI' }),
      },
      {
        id: 'Analytics',
        title: bn ? 'অ্যানালিটিক্স' : 'Analytics',
        metric: `${state.analytics.conversionRatePct}%`,
        accentLabel: `${state.analytics.sessions30d.toLocaleString()} Sessions`,
        mediaUrl: resolveMedia('media-rawx-hardware').url,
        accentHex: '#10b981',
        icon: <Sparkles className="w-4 h-4" />,
        active: state.activeNav === 'Analytics',
        onClick: () => dispatch({ type: 'SET_NAV', payload: { nav: 'Analytics' } }),
      },
      {
        id: 'Agentic',
        title: bn ? 'এজেন্টিক সোয়ার্ম' : 'Agentic Swarm',
        metric: '6 Agents',
        accentLabel: `${state.swarm.lastExecutionMs}ms Local Brain`,
        mediaUrl: resolveMedia('media-hh-belt').url,
        accentHex: '#fb923c',
        icon: <Cpu className="w-4 h-4" />,
        active: state.osVisualMode === 'Swarm Focus',
        onClick: () => dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'Swarm Focus' }),
      },
    ],
    [
      bn,
      dispatch,
      resolveMedia,
      scale.stats.customersCount,
      scale.stats.ordersCount,
      scale.stats.productsCount,
      scale.stats.suppliersCount,
      scale.stats.totalGmvBdt,
      state.activeNav,
      state.analytics.conversionRatePct,
      state.analytics.sessions30d,
      state.osVisualMode,
      state.swarm.lastExecutionMs,
      state.visualMemories.length,
    ]
  );

  // Last 3 Panels: Ultra-minimal text at rest, expanding smoothly on mouse hover
  const lastThreePanels: MinimalistHoverCard[] = useMemo(
    () => [
      {
        id: 'SaaS',
        title: bn ? 'SaaS ও ওয়েবহুক' : 'SaaS & Webhooks',
        badge: 'PLAN',
        metric: `৳${activePlan.priceBdt.toLocaleString()}/mo`,
        hoverDetail: `${activePlan.name} · Nagad BDT & PayPal USD`,
        hoverSub: 'Live Order Webhook Provisioning',
        actionLabel: 'Open Billing',
        accentHex: '#10b981',
        icon: <Webhook className="w-4 h-4" />,
        onClick: () => dispatch({ type: 'SET_NAV', payload: { nav: 'SaaS Sales' } }),
      },
      {
        id: 'Android',
        title: bn ? 'অ্যান্ড্রয়েড স্টেজ' : 'Android Stage',
        badge: '390PX',
        metric: 'Mobile OS',
        hoverDetail: 'Thumb Dispatch & Mobile Commerce OS',
        hoverSub: 'Swipe Fulfillment · Voice PO Engine',
        actionLabel: 'Launch Mobile',
        accentHex: '#38bdf8',
        icon: <Smartphone className="w-4 h-4" />,
        onClick: () => dispatch({ type: 'SET_ANDROID_MODE', payload: true }),
      },
      {
        id: 'Classic',
        title: bn ? 'ক্লাসিক মোড' : 'Classic Mode',
        badge: 'NEXUS',
        metric: 'Legacy Shell',
        hoverDetail: 'Classic Terminal & Codebase Vault',
        hoverSub: `${scale.stats.customersCount.toLocaleString()} Customers · Direct Connection`,
        actionLabel: 'Switch Shell',
        accentHex: '#facc15',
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
    [activePlan.name, activePlan.priceBdt, bn, dispatch, onSwitchToClassic, scale.stats.customersCount]
  );

  return (
    <div className="space-y-8 pb-10">
      {/* SHORT DREAM TITLE + ZERO-TEXT COMMAND INPUT */}
      <section className="max-w-3xl mx-auto pt-2 sm:pt-4 space-y-4">
        <div className="flex items-baseline justify-between gap-3 px-1">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-zinc-100 leading-none">
            {bn ? 'আপনার স্বপ্ন কমান্ড করুন' : 'Prompt your Dream'}
          </h1>
          <span className="text-[11px] font-mono text-zinc-500 whitespace-nowrap shrink-0">
            HANDS &amp; HEAD × RAWx
          </span>
        </div>

        <form
          onSubmit={handleSubmit}
          className="relative rounded-2xl hh-card-box focus-within:border-white/[0.28] shadow-[0_20px_60px_-24px_rgba(0,0,0,0.85)] p-3.5 sm:p-4"
        >
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            onChange={handleImagePick}
            className="hidden"
          />

          <div className="relative flex items-start gap-2.5 px-1">
            <span
              aria-hidden="true"
              className="text-xl leading-none text-zinc-400 select-none pt-1 shrink-0"
            >
              ⌕
            </span>
            <textarea
              rows={2}
              value={state.swarm.customPrompt}
              onChange={(e) => dispatch({ type: 'SET_SWARM_PROMPT', payload: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              aria-label="Command input"
              placeholder=""
              className="w-full min-h-[60px] max-h-52 resize-y bg-transparent text-sm sm:text-[15px] leading-relaxed text-zinc-100 outline-none pt-0.5"
            />
          </div>

          {/* Context chips only shown when explicitly attached via + menu */}
          {(attachedScopes.length > 0 || attachedImageName) && (
            <div className="flex flex-wrap items-center gap-1.5 px-1 pt-2 pb-1">
              {attachedScopes.map((scopeId) => {
                const sc = contextScopes.find((x) => x.id === scopeId);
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
                  onClick={() => {
                    setAttachedImageName(null);
                    setAttachedImageDataUrl(null);
                  }}
                  className="px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.10] text-[11px] font-mono text-amber-200/90 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {attachedImageDataUrl ? (
                    <img
                      src={attachedImageDataUrl}
                      alt={attachedImageName}
                      className="w-4 h-4 rounded object-cover"
                    />
                  ) : (
                    <Eye className="w-3 h-3" />
                  )}
                  <span className="max-w-[140px] truncate">{attachedImageName}</span>
                  <X className="w-3 h-3 text-zinc-400" />
                </button>
              )}

              {voiceTranscript && (
                <button
                  type="button"
                  onClick={() => setVoiceTranscript(null)}
                  className="px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.10] text-[11px] font-mono text-rose-300 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Mic className="w-3 h-3" />
                  <span className="max-w-[140px] truncate">{voiceTranscript}</span>
                  <X className="w-3 h-3 text-zinc-400" />
                </button>
              )}
            </div>
          )}

          {/* Icon-Only Action Bar Inside Context Box */}
          <div className="pt-2.5 mt-2 border-t border-white/[0.07] flex items-center justify-between gap-2 relative">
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
                      : `Scope prompts to ${scale.stats.customersCount.toLocaleString()} buyers, ${scale.stats.suppliersCount.toLocaleString()} suppliers, images, or CSV`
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
                    {contextScopes.map((sc) => {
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
                    : 'Speak a product inquiry, SKU query, or command directly'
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

            {/* Right: 3-Way Brain Toggle (Hybrid / Local / Gemini) + Execute Button */}
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="inline-flex p-0.5 rounded-lg bg-[#07070a] border border-white/[0.08]">
                <HoverDetailCardButton
                  onClick={() => dispatch({ type: 'SET_SWARM_BRAIN_MODE', payload: 'hybrid' })}
                  title={bn ? 'হাইব্রিড অটো (লোকাল + জেমিনি)' : 'Hybrid Auto (Local + Gemini)'}
                  subtitle={
                    bn
                      ? 'সাধারণ খোঁজ <15ms-এ লোকাল ভল্টে এবং জটিল/মাল্টি-টুল কমান্ড জেমিনি স্ট্রিমে চলে'
                      : 'Instant <15ms Vault lookups + live Gemini tool-calling for mutations & vision'
                  }
                  kicker="Execution Engine"
                  meta="Auto"
                  side="top"
                  align="right"
                  active={brainMode === 'hybrid'}
                  className="w-7 h-7"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                </HoverDetailCardButton>
                <HoverDetailCardButton
                  onClick={() => dispatch({ type: 'SET_SWARM_BRAIN_MODE', payload: 'local' })}
                  title="Local Brain (Zero-API)"
                  subtitle="Deterministic zero-latency execution across local vault"
                  kicker="Execution Engine"
                  meta={`${state.swarm.lastExecutionMs}ms`}
                  side="top"
                  align="right"
                  active={brainMode === 'local'}
                  className="w-7 h-7"
                >
                  <Brain className="w-3.5 h-3.5" />
                </HoverDetailCardButton>
                <HoverDetailCardButton
                  onClick={() => dispatch({ type: 'SET_SWARM_BRAIN_MODE', payload: 'cloud' })}
                  title="Cloud Gemini Swarm"
                  subtitle="Direct Gemini SSE tool-calling and multimodal analysis"
                  kicker="Execution Engine"
                  meta="Cloud"
                  side="top"
                  align="right"
                  active={brainMode === 'cloud'}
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

        {/* Live Hybrid Swarm Stream, Tool Trace & Field Diff Panel */}
        <SwarmLiveStreamPanel />

        {/* Scale Query Result Box (if active) */}
        {scaleQueryResult && scaleQueryResult.matched && (
          <div className="rounded-xl hh-card-box p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-zinc-100">
                  {bn ? scaleQueryResult.titleBn : scaleQueryResult.titleEn}
                </div>
                <div className="text-[11px] font-mono text-zinc-400 tabular-nums">
                  {scaleQueryResult.latencyMs}ms · {scaleQueryResult.summaryTokens.join(' · ')}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const currentPrompt = state.swarm.customPrompt.trim() || scaleQueryResult.titleEn;
                    setScaleQueryResult(null);
                    escalateToGemini(currentPrompt, {
                      imageDataUrl: attachedImageDataUrl || undefined,
                      voiceTranscript: voiceTranscript || undefined,
                    });
                  }}
                  className="h-7 px-3 rounded-lg bg-[#e11d48] hover:bg-[#be123c] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{bn ? 'জেমিনিতে পাঠান' : 'Escalate to Gemini'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    dispatch({ type: 'SET_NAV', payload: { nav: scaleQueryResult.targetNav } })
                  }
                  className="h-7 px-3 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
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

      {/* ANIMATED HUD LAUNCH BAR — SUPER MASSIVE CATALOGUE */}
      <section aria-label="Super Massive Catalogue HUD" className="max-w-5xl mx-auto">
        <div className="rounded-2xl hh-card-box hh-hud-scan p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-[#101019] border border-white/[0.12] text-[#facc15] flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <span className="font-display text-base sm:text-lg font-bold tracking-tight text-white truncate">
                  Super Massive Catalogue
                </span>
                <span
                  aria-hidden="true"
                  className="w-6 h-1 rounded-full bg-[#e11d48] hh-motion-indicator shrink-0"
                />
              </div>
              <div className="text-[11px] font-mono text-zinc-400 tabular-nums truncate">
                5 Wings · 6 Stories · 18 Chapters · {scale.stats.productsCount} SKUs · Step +1/+200/+30
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {(['wings', 'stories', 'chapters', 'skus'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setCatalogueTab(tab);
                  setCatalogueOpen(true);
                }}
                className="h-8 px-3 rounded-lg bg-[#101019] hover:bg-white/[0.08] border border-white/[0.09] text-[11px] font-mono text-zinc-300 hover:text-white uppercase cursor-pointer transition-colors"
              >
                {tab}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setCatalogueTab('wings');
                setCatalogueOpen(true);
              }}
              className="h-8 px-3.5 rounded-lg bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Open HUD</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* 2x3 VERTICAL ANIMATED REAL WEB PHOTO GRID (RAWx, ARUTEMIKA, STORYBOARD, HANDS & HEAD, B2B, SHOP) */}
      <LiveWebsiteDomainDock />

      {/* ALL NEXT PANELS — ANIMATED HOVER + LIVE LOOPING VIDEO PLAYBACK */}
      <section aria-label="Main Panels" className="group max-w-5xl mx-auto space-y-3.5">
        <div className="flex items-center justify-between pb-2 border-b border-white/[0.09] px-0.5">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-zinc-200">
            <span className="hh-status-dot bg-[#facc15]" aria-hidden="true" />
            <span>{bn ? 'কমান্ড ও স্টুডিও মডিউল' : 'Workspace & Command Modules'}</span>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-mono text-zinc-500 tabular-nums">
            <span className="hh-hover-fade hidden sm:inline">Live codebase sync · 0 mock fields</span>
            <span>8 Modules</span>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {mainVerticalPanels.map((panel) => (
          <button
            key={panel.id}
            type="button"
            onClick={panel.onClick}
            className={`group relative text-left rounded-2xl overflow-hidden cursor-pointer min-h-[264px] flex flex-col justify-between hh-card-box ${
              panel.active ? 'hh-card-box-active' : ''
            }`}
          >
            {/* Full-Bleed Live Looping Video Layer */}
            <div className="absolute inset-0">
              <LiveLoopVideoLayer
                posterUrl={panel.mediaUrl}
                alt={panel.title}
                accentHex={panel.accentHex}
                opacityClassName="opacity-70 group-hover:opacity-95"
              />
            </div>

            {/* Top Bar: Icon + Active Motion Indicator */}
            <div className="relative z-10 p-5 flex items-center justify-between">
              <span className="w-9 h-9 rounded-xl bg-[#090910]/85 border border-white/[0.12] text-zinc-100 flex items-center justify-center">
                {panel.icon}
              </span>
              <span
                aria-hidden="true"
                style={{ backgroundColor: panel.accentHex }}
                className="w-6 h-1 rounded-full opacity-80 group-hover:w-10 group-hover:opacity-100 transition-all duration-200 hh-motion-indicator"
              />
            </div>

            {/* Bottom Title + Metric */}
            <div className="relative z-10 p-5 pt-2 flex items-end justify-between gap-2">
              <div className="min-w-0">
                {panel.accentLabel && (
                  <div className="text-[10px] font-mono text-zinc-300/90 truncate mb-0.5">
                    {panel.accentLabel}
                  </div>
                )}
                <div className="text-base font-bold tracking-tight text-white truncate">
                  {panel.title}
                </div>
                <div className="text-xl font-display font-bold text-zinc-100 tabular-nums leading-tight mt-0.5">
                  {panel.metric}
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-zinc-300 group-hover:text-white group-hover:translate-x-1 transition-all shrink-0 mb-1" />
            </div>
          </button>
        ))}
        </div>
      </section>

      {/* LAST 3 CARDS — ULTRA-MINIMAL TEXT AT REST WITH MOUSE-HOVER DETAIL REVEAL */}
      <section aria-label="Additional Panels" className="group max-w-5xl mx-auto space-y-3.5">
        <div className="flex items-center justify-between pb-2 border-b border-white/[0.09] px-0.5">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-zinc-200">
            <span className="hh-status-dot bg-[#38bdf8]" aria-hidden="true" />
            <span>{bn ? 'এজ ও সিস্টেম শেল' : 'Edge & System Shells'}</span>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-mono text-zinc-500 tabular-nums">
            <span className="hh-hover-fade hidden sm:inline">Hover card to reveal specs</span>
            <span>3 Shells</span>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          {lastThreePanels.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={card.onClick}
              className="group text-left rounded-2xl p-5 flex flex-col justify-between cursor-pointer overflow-hidden hh-card-box"
            >
              {/* Ultra-Minimal Resting Header: Icon + Short Title + Short Tag */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-[#101019] border border-white/[0.10] text-zinc-200 group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                    {card.icon}
                  </span>
                  <span className="text-sm font-semibold text-zinc-100 truncate">
                    {card.title}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] font-mono text-zinc-500 group-hover:text-zinc-300 transition-colors">
                    {card.badge}
                  </span>
                  <span
                    aria-hidden="true"
                    style={{ backgroundColor: card.accentHex }}
                    className="w-4 h-1 rounded-full opacity-60 group-hover:w-7 group-hover:opacity-100 transition-all duration-200 hh-motion-indicator"
                  />
                </div>
              </div>

              {/* Smooth Hover / Focus Expansion Reveal */}
              <div className="grid grid-rows-[0fr] group-hover:grid-rows-[1fr] group-focus-visible:grid-rows-[1fr] transition-[grid-template-rows] duration-200 ease-out">
                <div className="overflow-hidden">
                  <div className="pt-4 mt-4 border-t border-white/[0.07] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-base font-display font-bold text-white tabular-nums">
                        {card.metric}
                      </span>
                      <span className="text-[11px] font-mono text-[#facc15] inline-flex items-center gap-1">
                        <span>{card.actionLabel}</span>
                        <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                    <div className="text-xs font-medium text-zinc-200 truncate">
                      {card.hoverDetail}
                    </div>
                    <div className="text-[11px] font-mono text-zinc-400 truncate">
                      {card.hoverSub}
                    </div>
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* OPERATIONS & LIVE TELEMETRY BELOW */}
      <section className="max-w-5xl mx-auto space-y-5">
        {showClassicOverview ? (
          <ClassicWorkspace />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="group lg:col-span-5 rounded-xl hh-section-shell overflow-hidden">
              <div className="px-4 py-3 hh-section-head flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-zinc-200 flex items-center gap-2">
                  <span className="hh-status-dot bg-[#e11d48]" aria-hidden="true" />
                  <ShoppingBag className="w-3.5 h-3.5 text-zinc-400" />
                  <span>{bn ? 'অর্ডার ও পাইপলাইন' : 'Orders & Pipeline'}</span>
                </span>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'SET_NAV', payload: { nav: 'Orders' } })}
                  className="text-[11px] font-mono text-zinc-400 hover:text-zinc-100 inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <span className="hh-hover-fade text-zinc-500 mr-1 hidden sm:inline">View all</span>
                  <span>{scale.stats.ordersCount}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              <div className="p-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-[#0d0d16] border border-white/[0.08]">
                    <div className="text-[10px] font-mono text-zinc-500">PIPELINE GMV</div>
                    <div className="text-base font-semibold text-zinc-100 tabular-nums mt-0.5">
                      ৳{scale.stats.totalGmvBdt.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#0d0d16] border border-white/[0.08]">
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
                      className="py-2 flex items-center justify-between gap-2 hh-row-interactive hover:bg-white/[0.035] px-1.5 rounded cursor-pointer"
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
            </div>

            <div className="group lg:col-span-7 rounded-xl hh-section-shell overflow-hidden">
              <div className="px-4 py-2.5 hh-section-head flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-zinc-200 flex items-center gap-2">
                  <span className="hh-status-dot bg-[#facc15]" aria-hidden="true" />
                  <Layers className="w-3.5 h-3.5 text-zinc-400" />
                  <span>{bn ? 'স্টোরফ্রন্ট নোড' : 'RAWx Sections'} · {state.activeTemplateKey}</span>
                </span>
                <div className="flex items-center gap-2">
                  <span className="hh-hover-fade text-[10px] font-mono text-zinc-500 hidden sm:inline">
                    {homeSections.length} sections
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
              </div>

              <div className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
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
                      className="group/sec text-left rounded-lg overflow-hidden cursor-pointer hh-card-box"
                    >
                      <div className="relative h-20 bg-black overflow-hidden">
                        <img
                          src={media.url}
                          alt={sec.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover opacity-85 group-hover/sec:opacity-100 group-hover/sec:scale-105 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                      </div>
                      <div className="px-2.5 py-1.5 flex items-center justify-between gap-1.5">
                        <div className="text-[11px] font-medium text-zinc-200 truncate">
                          {trSectionName(locale, sec.type, sec.name)}
                        </div>
                        <ArrowRight className="w-3 h-3 text-zinc-500 opacity-0 group-hover/sec:opacity-100 transition-opacity shrink-0" />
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

      <SuperMassiveCatalogueDrawer
        open={catalogueOpen}
        initialTab={catalogueTab}
        onClose={() => setCatalogueOpen(false)}
      />
    </div>
  );
};
