import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Film,
  Layers,
  Package,
  Pause,
  Play,
  Search,
  ShoppingBag,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import { RAWX_18_STAGES } from '../../data/rawxHeavyTheme';
import { DISTANT_OFFSETS } from '../../engine/shuffler';
import { addVaultOrderFromStorefront, useRealDataVault } from '../../engine/realDataVault';
import { playOrderDopamineRing } from '../../services/dopamineAudio';
import { useBuilderStore } from '../../store/builderStore';
import { LiveLoopVideoLayer } from '../ui/LiveLoopVideoLayer';

export type CatalogueHudTab = 'wings' | 'stories' | 'chapters' | 'skus';

interface SuperMassiveCatalogueDrawerProps {
  open: boolean;
  onClose: () => void;
  initialTab?: CatalogueHudTab;
}

const RAWX_STORIES = [
  {
    id: 'story-orthodox',
    code: '01',
    title: 'Orthodox Raw',
    wing: 'RAWx Atelier',
    spec: '420 GSM · Loopback Concrete Cut',
    mediaId: 'media-rawx-hoodie',
    route: '/orthodox-raw',
    siteId: 'rawx_storefront',
    accent: '#e11d48',
  },
  {
    id: 'story-curves',
    code: '02',
    title: 'Curves & Cracks',
    wing: 'HANDFILM Dispatch',
    spec: '9:16 Vertical · Edge Burnish Study',
    mediaId: 'media-handfilm-portrait',
    route: '/curves-cracks',
    siteId: 'storyboard',
    accent: '#facc15',
  },
  {
    id: 'story-micro',
    code: '03',
    title: 'Micro Glutes & Eyes',
    wing: '3-Reel Sync',
    spec: 'Macro Stitch · 316L Hardware Lock',
    mediaId: 'media-rawx-hardware',
    route: '/micro-glutes-eyes',
    siteId: 'rawx_storefront',
    accent: '#e11d48',
  },
  {
    id: 'story-thong',
    code: '04',
    title: 'Thongs & Garter',
    wing: 'Sculpt Harness',
    spec: 'Full-Grain Strap · Hand Riveted',
    mediaId: 'media-hh-belt',
    route: '/collections/thongs-garter',
    siteId: 'rawx_storefront',
    accent: '#fb923c',
  },
  {
    id: 'story-bench',
    code: '05',
    title: 'Dhaka Bench 01',
    wing: 'Arutemika Export',
    spec: 'Independent Real Leather Exporter',
    mediaId: 'media-handfilm-bench',
    route: '/stories/dhaka-bench-01',
    siteId: 'arutemika_jp',
    accent: '#facc15',
  },
  {
    id: 'story-season06',
    code: '06',
    title: 'Season 06 Archive',
    wing: 'Hide & Steel Vault',
    spec: '2.4mm Vegetable-Tan Buffalo Hide',
    mediaId: 'media-rawx-duffel',
    route: '/archive/season-06',
    siteId: 'handsandhead_hub',
    accent: '#10b981',
  },
] as const;

export const SuperMassiveCatalogueDrawer: React.FC<SuperMassiveCatalogueDrawerProps> = ({
  open,
  onClose,
  initialTab = 'wings',
}) => {
  const { state, dispatch, resolveMedia } = useBuilderStore();
  const vault = useRealDataVault();
  const bn = state.locale === 'bn';

  const [activeTab, setActiveTab] = useState<CatalogueHudTab>(initialTab);
  const [skuSearch, setSkuSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState<string>('ALL');
  const [autoDirector, setAutoDirector] = useState(true);
  const [hudStep, setHudStep] = useState(0);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!open || !autoDirector) return;
    const id = window.setInterval(() => {
      setHudStep((prev) => (prev + 1) % DISTANT_OFFSETS.length);
    }, 2400);
    return () => window.clearInterval(id);
  }, [open, autoDirector]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const wingsData = useMemo(
    () => [
      {
        id: 'wing-rawx',
        title: 'RAWx — Hide & Steel',
        domain: 'rawx.handsandhead.com',
        metric: '18 Stages · 420 GSM',
        spec: '3-Reel Sync · 5-Rail Cinema · Heavyweight Capsule',
        mediaId: 'media-rawx-hoodie',
        accent: '#e11d48',
        siteId: 'rawx_storefront',
      },
      {
        id: 'wing-arutemika',
        title: 'ARUTEMIKA',
        domain: 'arutemika.com',
        metric: 'Independent Leather Exporter',
        spec: 'Tech by HANDS & HEAD · Tokyo & EU Structural Molds',
        mediaId: 'media-handfilm-bench',
        accent: '#facc15',
        siteId: 'arutemika_jp',
      },
      {
        id: 'wing-storyboard',
        title: 'STORYBOARD',
        domain: 'storyboard.handsandhead.com',
        metric: `${state.mediaPool.length} Reels · HANDFILM`,
        spec: '9:16 Cinema Reels · Whisper Captions · Lookbook Archive',
        mediaId: 'media-handfilm-portrait',
        accent: '#38bdf8',
        siteId: 'storyboard',
      },
      {
        id: 'wing-b2b',
        title: 'B2B Export Wing',
        domain: 'b2b.handsandhead.com',
        metric: `${vault.stats.suppliersCount.toLocaleString()} Suppliers`,
        spec: 'LWG Gold Tannery · ISO 9001 · FOB Chattogram & LC',
        mediaId: 'media-rawx-duffel',
        accent: '#10b981',
        siteId: 'b2b_export',
      },
      {
        id: 'wing-shop',
        title: 'SHOP Vault Wing',
        domain: 'shop.handsandhead.com',
        metric: `${vault.stats.customersCount.toLocaleString()} Customers`,
        spec: 'Same-Day Dhaka Dispatch · Nagad BDT · Loyalty CRM',
        mediaId: 'media-hh-wallet',
        accent: '#fb923c',
        siteId: 'shop_d2c',
      },
    ],
    [state.mediaPool.length, vault.stats.customersCount, vault.stats.suppliersCount]
  );

  const filteredProducts = useMemo(() => {
    const q = skuSearch.trim().toLowerCase();
    return vault.products.filter((p) => {
      if (branchFilter !== 'ALL' && p.branchId !== branchFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.gsmOrMm || '').toLowerCase().includes(q)
      );
    });
  }, [vault.products, skuSearch, branchFilter]);

  if (!open) return null;

  const currentOffset = DISTANT_OFFSETS[hudStep % DISTANT_OFFSETS.length];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Super Massive Catalogue HUD"
      className="fixed inset-0 z-[9985] bg-[#050507]/96 backdrop-blur-md text-zinc-100 flex flex-col overflow-hidden"
    >
      {/* Animated HUD Top Frame */}
      <header className="shrink-0 bg-[#08080e] border-b border-white/[0.10] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 hh-hud-scan">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3.5 rounded-lg bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-transform active:scale-95"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{bn ? '← ফিরে যান' : '← BACK'}</span>
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-white truncate">
                SUPER MASSIVE CATALOGUE
              </span>
              <span className="text-[11px] font-mono text-[#facc15] tabular-nums shrink-0">
                STEP +{currentOffset}
              </span>
            </div>
            <div className="text-[11px] font-mono text-zinc-400 tabular-nums truncate">
              {vault.stats.customersCount.toLocaleString()} CUST ·{' '}
              {vault.stats.suppliersCount.toLocaleString()} SUP ·{' '}
              {vault.stats.ordersCount} ORD · {vault.stats.productsCount} SKUS · 18 STAGES
            </div>
          </div>
        </div>

        {/* HUD Live Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setAutoDirector((v) => !v)}
            className={`h-8 px-3 rounded-lg text-[11px] font-mono inline-flex items-center gap-1.5 cursor-pointer hh-card-box ${
              autoDirector ? 'hh-card-box-active text-[#10b981]' : 'text-zinc-400'
            }`}
          >
            {autoDirector ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{autoDirector ? 'HUD LIVE' : 'HUD PAUSED'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setHudStep((s) => (s + 1) % DISTANT_OFFSETS.length);
              dispatch({ type: 'SHUFFLE_TEMPLATE_DRAMATIC' });
            }}
            className="h-8 px-3 rounded-lg hh-card-box text-[11px] font-mono text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5 text-[#facc15]" />
            <span>+{currentOffset} SHUFFLE</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'Builder Studio' });
            }}
            className="h-8 px-3 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Studio</span>
          </button>
        </div>
      </header>

      {/* HUD Navigation Tabs + Reel Offset Strip */}
      <div className="shrink-0 bg-[#07070c] border-b border-white/[0.08] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Catalogue views" className="flex items-center gap-1.5 overflow-x-auto">
          {(
            [
              { id: 'wings', label: 'Wings (5)', icon: <Layers className="w-3.5 h-3.5" /> },
              { id: 'stories', label: 'Stories (6)', icon: <Film className="w-3.5 h-3.5" /> },
              { id: 'chapters', label: 'Chapters (18)', icon: <BookOpen className="w-3.5 h-3.5" /> },
              {
                id: 'skus',
                label: `SKUs (${vault.products.length})`,
                icon: <Package className="w-3.5 h-3.5" />,
              },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap hh-card-box ${
                  active ? 'hh-card-box-active text-white' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="hidden md:flex items-center gap-2 text-[10px] font-mono text-zinc-500 tabular-nums">
          <span>REEL STRIDE</span>
          {DISTANT_OFFSETS.map((off, i) => (
            <button
              key={off}
              type="button"
              onClick={() => setHudStep(i)}
              className={`px-1.5 py-0.5 rounded cursor-pointer transition-colors ${
                hudStep === i
                  ? 'bg-[#e11d48] text-white font-semibold'
                  : 'text-zinc-500 hover:text-zinc-200'
              }`}
            >
              +{off}
            </button>
          ))}
        </div>
      </div>

      {/* Main Animated HUD Content Viewport */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-6xl mx-auto relative">
          {/* HUD Corner Markers */}
          <span
            aria-hidden="true"
            className="pointer-events-none fixed bottom-4 left-4 w-4 h-4 border-b border-l border-[#e11d48]/50 hidden sm:block"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none fixed bottom-4 right-4 w-4 h-4 border-b border-r border-[#facc15]/50 hidden sm:block"
          />

          {/* 1. WINGS */}
          {activeTab === 'wings' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {wingsData.map((wing) => {
                const media = resolveMedia(wing.mediaId);
                return (
                  <button
                    key={wing.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      dispatch({
                        type: 'OPEN_LIVE_BROWSER',
                        payload: { open: true, siteId: wing.siteId },
                      });
                    }}
                    className="group text-left rounded-2xl overflow-hidden min-h-[280px] flex flex-col justify-between cursor-pointer hh-card-box relative"
                  >
                    <div className="absolute inset-0">
                      <LiveLoopVideoLayer
                        posterUrl={media.url}
                        alt={wing.title}
                        accentHex={wing.accent}
                        opacityClassName="opacity-70 group-hover:opacity-95"
                      />
                    </div>
                    <div className="relative z-10 p-5 flex items-center justify-between">
                      <span className="text-[11px] font-mono text-zinc-300">{wing.domain}</span>
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: wing.accent }}
                        className="w-7 h-1 rounded-full hh-motion-indicator"
                      />
                    </div>
                    <div className="relative z-10 p-5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-lg font-display font-bold text-white">
                          {wing.title}
                        </span>
                        <ArrowUpRight className="w-4 h-4 text-zinc-300 group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                      </div>
                      <div className="text-xs font-mono text-[#facc15]">{wing.metric}</div>
                      <div className="text-xs text-zinc-300">{wing.spec}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* 2. STORIES */}
          {activeTab === 'stories' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-5">
              {RAWX_STORIES.map((story, idx) => {
                const mediaIdx = (idx + hudStep) % Math.max(1, state.mediaPool.length);
                const dynamicMedia =
                  hudStep === 0 ? resolveMedia(story.mediaId) : resolveMedia(state.mediaPool[mediaIdx]?.id);
                return (
                  <button
                    key={story.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      dispatch({
                        type: 'OPEN_LIVE_BROWSER',
                        payload: { open: true, siteId: story.siteId },
                      });
                    }}
                    className="group relative aspect-[3/4] text-left rounded-2xl overflow-hidden flex flex-col justify-between cursor-pointer hh-card-box"
                  >
                    <div className="absolute inset-0">
                      <LiveLoopVideoLayer
                        posterUrl={dynamicMedia.url}
                        alt={story.title}
                        accentHex={story.accent}
                        opacityClassName="opacity-75 group-hover:opacity-100"
                      />
                    </div>
                    <div className="relative z-10 p-4 flex items-center justify-between">
                      <span className="text-[11px] font-mono text-zinc-200">
                        {story.code} · {story.wing}
                      </span>
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: story.accent }}
                        className="w-6 h-1 rounded-full hh-motion-indicator"
                      />
                    </div>
                    <div className="relative z-10 p-4 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-base sm:text-lg font-display font-bold text-white">
                          {story.title}
                        </span>
                        <ArrowUpRight className="w-4 h-4 text-zinc-300 group-hover:text-white" />
                      </div>
                      <div className="text-[11px] font-mono text-zinc-300 truncate">
                        {story.spec}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* 3. CHAPTERS (18 RAWx STAGES) */}
          {activeTab === 'chapters' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {RAWX_18_STAGES.map((stage, idx) => {
                const asset =
                  state.mediaPool[(idx + hudStep) % Math.max(1, state.mediaPool.length)];
                const resolved = resolveMedia(asset?.id);
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      dispatch({ type: 'SET_TEMPLATE_KEY', payload: stage.templateKey });
                      dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'Builder Studio' });
                    }}
                    className="group text-left rounded-xl overflow-hidden cursor-pointer hh-card-box flex items-stretch min-h-[112px]"
                  >
                    <div className="w-24 shrink-0 bg-black overflow-hidden relative">
                      <img
                        src={resolved.url}
                        alt={stage.label}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover opacity-80 group-hover:opacity-100 group-hover:scale-105 transition-all duration-300"
                      />
                    </div>
                    <div className="p-3.5 flex-1 min-w-0 flex flex-col justify-between">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono text-[#facc15] tabular-nums">
                          CH {stage.badge} · {stage.templateKey}
                        </span>
                        <ArrowUpRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-white shrink-0" />
                      </div>
                      <div className="text-sm font-bold text-white truncate">{stage.label}</div>
                      <div className="text-[10px] font-mono text-zinc-400 truncate">
                        {stage.path} · {stage.highlightSectionType}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* 4. SKUS (LOCKED VAULT PRODUCTS) */}
          {activeTab === 'skus' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex items-center gap-2 px-3 h-9 rounded-lg hh-card-box flex-1 max-w-sm">
                  <Search className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <input
                    type="text"
                    value={skuSearch}
                    onChange={(e) => setSkuSearch(e.target.value)}
                    placeholder="Filter SKU, GSM, Leather..."
                    aria-label="Filter SKU"
                    className="bg-transparent text-xs text-zinc-100 outline-none flex-1"
                  />
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {(['ALL', 'BD_D2C', 'EU_WHOLESALE', 'JP_EXPORT'] as const).map((br) => (
                    <button
                      key={br}
                      type="button"
                      onClick={() => setBranchFilter(br)}
                      className={`h-8 px-2.5 rounded-lg text-[11px] font-mono cursor-pointer hh-card-box ${
                        branchFilter === br
                          ? 'hh-card-box-active text-white font-semibold'
                          : 'text-zinc-400'
                      }`}
                    >
                      {br === 'ALL' ? 'All Branches' : br}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {filteredProducts.map((prod) => (
                  <div
                    key={prod.id}
                    className="group rounded-xl overflow-hidden hh-card-box flex flex-col justify-between"
                  >
                    <div className="relative h-44 bg-black overflow-hidden flex items-center justify-center">
                      {prod.mediaUrl ? (
                        <img
                          src={prod.mediaUrl}
                          alt={prod.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover opacity-85 group-hover:opacity-100 group-hover:scale-105 transition-all duration-300"
                        />
                      ) : (
                        <span className="text-xs font-mono text-zinc-600">{prod.sku}</span>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#090910] via-transparent to-transparent" />
                      <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-[10px] font-mono text-zinc-300 tabular-nums">
                        <span>{prod.sku}</span>
                        <span>{prod.gsmOrMm || '—'}</span>
                      </div>
                    </div>

                    <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="text-xs font-bold text-white truncate">{prod.title}</div>
                        <div className="text-[11px] font-mono text-zinc-400 tabular-nums mt-0.5">
                          {[
                            `৳${prod.priceBdt.toLocaleString()}`,
                            prod.fobUsd != null ? `FOB $${prod.fobUsd}` : null,
                            prod.moq != null ? `MOQ ${prod.moq}` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={async () => {
                            await addVaultOrderFromStorefront({
                              product: prod,
                              qty: 1,
                              channel: 'RAWx Catalogue HUD',
                              destination: 'Dhaka, Bangladesh',
                            });
                            if (state.soundAlertEnabled) playOrderDopamineRing('order');
                            dispatch({
                              type: 'SET_TOAST',
                              payload: `Order queued: ${prod.sku}`,
                            });
                          }}
                          className="flex-1 h-8 rounded-lg bg-[#e11d48] hover:bg-[#be123c] text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <ShoppingBag className="w-3 h-3" />
                          <span>Order</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            dispatch({ type: 'SET_NAV', payload: { nav: 'Products' } });
                          }}
                          className="h-8 px-2.5 rounded-lg bg-[#12121b] hover:bg-white/[0.10] border border-white/[0.08] text-[11px] font-mono text-zinc-300 cursor-pointer"
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
