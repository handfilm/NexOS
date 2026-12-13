import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  Film,
  GitBranch,
  Globe,
  Monitor,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
} from 'lucide-react';
import { LIVE_DOMAIN_DOCK_SITES, NATIVE_LIVE_SITES } from '../../data/liveSites';
import { useRealDataVault } from '../../engine/realDataVault';
import { useBuilderStore } from '../../store/builderStore';
import { SectionRenderer } from '../online-store/SectionRenderer';

export const NativeLiveBrowserModal: React.FC = () => {
  const { state, dispatch, resolveMedia } = useBuilderStore();
  const vault = useRealDataVault();
  const bn = state.locale === 'bn';

  const [renderMode, setRenderMode] = useState<'iframe' | 'studio_mirror'>('iframe');
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [reloadNonce, setReloadNonce] = useState(0);

  const activeSite = useMemo(
    () =>
      NATIVE_LIVE_SITES.find((s) => s.id === state.liveBrowserSiteId) || NATIVE_LIVE_SITES[0],
    [state.liveBrowserSiteId]
  );

  if (!state.liveBrowserOpen) return null;

  const isArutemika = activeSite.id === 'arutemika_jp';
  const isStoryboard = activeSite.id === 'storyboard';

  return (
    <div className="fixed inset-0 z-[9990] bg-[#050507] text-[#F4F4F5] flex flex-col overflow-hidden">
      {/* Native Browser Top Chrome with Instant ← BACK Control */}
      <header className="min-h-14 shrink-0 bg-[#09090e] border-b border-white/10 px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => dispatch({ type: 'OPEN_LIVE_BROWSER', payload: { open: false } })}
            className="h-9 px-4 rounded-md bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-black tracking-wide inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-transform active:scale-95"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{bn ? '← ফিরে যান' : '← BACK'}</span>
          </button>

          <div className="hidden sm:flex items-center gap-2 text-xs font-mono">
            <span className="font-bold text-white">{activeSite.label}</span>
            <span aria-hidden="true" className="text-zinc-600">·</span>
            <span className="text-[#facc15]">{activeSite.badge}</span>
          </div>
        </div>

        {/* Center URL Address Bar */}
        <div className="flex-1 max-w-xl h-9 px-3 rounded-md bg-[#050507] border border-white/15 flex items-center justify-between gap-2 min-w-[200px]">
          <div className="flex items-center gap-2 min-w-0">
            {activeSite.kind === 'repo' ? (
              <GitBranch className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
            ) : (
              <Globe className="w-3.5 h-3.5 text-[#10b981] shrink-0" />
            )}
            <span className="text-xs font-mono text-zinc-200 truncate">{activeSite.url}</span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              title="Reload stage"
              aria-label="Reload stage"
              className="w-6 h-6 rounded hover:bg-white/10 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Right Controls: Live Mirror vs Live Iframe + Device Switcher */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex p-0.5 rounded-md bg-[#050507] border border-white/10 text-[11px] font-mono">
            <button
              type="button"
              onClick={() => setRenderMode('studio_mirror')}
              className={`px-2.5 py-1 rounded font-bold cursor-pointer whitespace-nowrap ${
                renderMode === 'studio_mirror'
                  ? 'bg-[#facc15] text-[#050507]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {bn ? 'স্টুডিও মিরর' : 'LIVE MIRROR'}
            </button>
            <button
              type="button"
              onClick={() => setRenderMode('iframe')}
              className={`px-2.5 py-1 rounded font-bold cursor-pointer whitespace-nowrap ${
                renderMode === 'iframe'
                  ? 'bg-[#e11d48] text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              LIVE IFRAME
            </button>
          </div>

          <div className="inline-flex p-0.5 rounded-md bg-[#050507] border border-white/10">
            <button
              type="button"
              onClick={() => setDevice('desktop')}
              title="Desktop 1440px"
              aria-label="Desktop viewport"
              className={`w-8 h-7 rounded flex items-center justify-center cursor-pointer ${
                device === 'desktop' ? 'bg-white text-[#050507]' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDevice('mobile')}
              title="Android 390px"
              aria-label="Mobile viewport"
              className={`w-8 h-7 rounded flex items-center justify-center cursor-pointer ${
                device === 'mobile' ? 'bg-white text-[#050507]' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Quick Domain Dock Switcher Rail inside Native Stage */}
      <div className="shrink-0 bg-[#07070c] border-b border-white/10 px-4 py-2 flex items-center gap-2 overflow-x-auto scrollbar-none">
        {LIVE_DOMAIN_DOCK_SITES.map((site) => {
          const active = site.id === activeSite.id;
          return (
            <button
              key={site.id}
              type="button"
              onClick={() =>
                dispatch({
                  type: 'OPEN_LIVE_BROWSER',
                  payload: { open: true, siteId: site.id },
                })
              }
              className={`px-3 py-1.5 rounded-lg text-xs font-mono whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2 hh-card-box ${
                active ? 'hh-card-box-active text-white font-bold' : 'text-zinc-300'
              }`}
            >
              <span>{site.label}</span>
              <span className="text-[10px] text-zinc-500">{site.domain}</span>
              {active && (
                <span
                  aria-hidden="true"
                  className="w-3 h-1 rounded-full bg-[#e11d48] hh-motion-indicator"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Main Viewport Stage */}
      <div className="flex-1 min-h-0 overflow-y-auto bg-[#030305] p-3 sm:p-5 flex justify-center">
        <div
          className={`h-full min-h-[540px] rounded-xl border border-white/15 bg-[#050507] overflow-hidden flex flex-col transition-all ${
            device === 'mobile' ? 'w-[390px] max-w-full' : 'w-full max-w-[1440px]'
          }`}
        >
          {renderMode === 'iframe' ? (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="px-4 py-2 bg-[#09090e] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-zinc-400">
                <span>
                  {bn
                    ? 'লাইভ ডোমেইন এম্বেড মোড (নিরাপত্তা হেডার ব্লক করলে LIVE MIRROR ব্যবহার করুন)'
                    : 'Live iframe embed stage — switch to LIVE MIRROR if external X-Frame headers block embedding'}
                </span>
                <button
                  type="button"
                  onClick={() => setRenderMode('studio_mirror')}
                  className="text-[#facc15] hover:underline font-bold cursor-pointer inline-flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>{bn ? 'লাইভ মিররে সুইচ করুন' : 'Switch to Live Mirror'}</span>
                </button>
              </div>
              <iframe
                key={`${activeSite.url}-${reloadNonce}`}
                src={activeSite.url}
                title={activeSite.label}
                className="w-full flex-1 bg-white border-0 min-h-[520px]"
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              />
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
              {/* Interactive Studio Mirror Banner */}
              <div className="rounded-xl bg-[#090910] border border-white/15 p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1.5 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#facc15]">
                    <span>{activeSite.badge}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-zinc-400">{activeSite.domain}</span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-black text-white">{activeSite.label}</h2>
                  <p className="text-xs text-zinc-300 leading-relaxed">{activeSite.summary}</p>
                  <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-mono text-[#10b981]">
                    {activeSite.highlightMetrics.map((m) => (
                      <span key={m}>{m}</span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      dispatch({ type: 'OPEN_LIVE_BROWSER', payload: { open: false } });
                      dispatch({
                        type: 'SET_NAV',
                        payload: { nav: 'Online Store', subView: 'Live Customizer' },
                      });
                    }}
                    className="h-9 px-3.5 rounded-md bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    {bn ? 'হেভি বিল্ডারে এডিট করুন' : 'Edit in Heavy Studio'}
                  </button>
                </div>
              </div>

              {/* Domain-Specific Native Stage Views */}
              {activeSite.kind === 'repo' ? (
                <div className="rounded-lg bg-[#09090e] border border-white/10 p-5 space-y-4 font-mono text-xs">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <span className="font-bold text-white">{activeSite.domain}</span>
                    <span className="text-[#10b981]">main · Verified Core</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
                    <div className="p-3 rounded bg-[#050507] border border-white/10 space-y-1">
                      <div className="text-zinc-500">LOCKED DATA CORE</div>
                      <div className="text-white font-bold">
                        {vault.stats.customersCount.toLocaleString()} Customers ·{' '}
                        {vault.stats.suppliersCount.toLocaleString()} Suppliers
                      </div>
                      <div className="text-[#facc15]">
                        {vault.stats.ordersCount} Orders · {vault.stats.productsCount} SKUs
                      </div>
                    </div>
                    <div className="p-3 rounded bg-[#050507] border border-white/10 space-y-1">
                      <div className="text-zinc-500">ACTIVE THEME SCHEMA</div>
                      <div className="text-white font-bold">
                        {state.templates.Home.length} Home Blocks · Mood: {state.rawxMoodId}
                      </div>
                      <div className="text-[#10b981]">Zero Italics · ARCH // RAKIB HIMON</div>
                    </div>
                  </div>
                </div>
              ) : isArutemika ? (
                <div className="space-y-4">
                  <div className="rounded-xl bg-[#090910] border border-white/10 p-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <ShieldCheck className="w-5 h-5 text-[#facc15]" />
                      <div>
                        <div className="text-sm font-bold text-white">
                          Arutemika — Independent Real Leather Exporter
                        </div>
                        <div className="text-xs font-mono text-zinc-400">
                          arutemika.com · Tech by HANDS &amp; HEAD · Tokyo &amp; EU Structural Mold Series
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-mono text-[#10b981] tabular-nums">
                      7–10 Day Sample Turnaround
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {vault.products
                      .filter((p) => p.category === 'Full-Grain Leather' || p.branchId === 'JP_EXPORT')
                      .slice(0, 6)
                      .map((p) => (
                        <div
                          key={p.id}
                          className="rounded-xl overflow-hidden hh-card-box flex flex-col"
                        >
                          <div className="h-44 bg-black overflow-hidden relative flex items-center justify-center">
                            {p.mediaUrl ? (
                              <img
                                src={p.mediaUrl}
                                alt={p.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="text-xs font-mono text-zinc-600">{p.sku}</span>
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-[#090910] via-transparent to-transparent" />
                          </div>
                          <div className="p-3.5 space-y-1">
                            <div className="text-xs font-bold text-white truncate">{p.title}</div>
                            <div className="text-[11px] font-mono text-zinc-400 tabular-nums">
                              {[p.sku, p.gsmOrMm, p.fobUsd != null ? `FOB $${p.fobUsd}` : `৳${p.priceBdt.toLocaleString()}`]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              ) : isStoryboard ? (
                <div className="space-y-4">
                  <div className="rounded-xl bg-[#090910] border border-white/10 p-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <Film className="w-5 h-5 text-[#38bdf8]" />
                      <div>
                        <div className="text-sm font-bold text-white">
                          STORYBOARD · HANDFILM Visual Archive
                        </div>
                        <div className="text-xs font-mono text-zinc-400">
                          storyboard.handsandhead.com · 9:16 Cinema Reels &amp; Lookbook Plates
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-mono text-[#38bdf8] tabular-nums">
                      {state.mediaPool.length} Master Frames
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                    {state.mediaPool.slice(0, 10).map((asset) => {
                      const resolved = resolveMedia(asset.id);
                      return (
                        <div
                          key={resolved.id}
                          className="rounded-xl overflow-hidden hh-card-box flex flex-col"
                        >
                          <div className="aspect-[3/4] bg-black overflow-hidden relative">
                            <img
                              src={resolved.url}
                              alt={resolved.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-[#090910] via-transparent to-transparent" />
                          </div>
                          <div className="p-3 space-y-1">
                            <div className="text-xs font-semibold text-white truncate">
                              {resolved.title}
                            </div>
                            <div className="text-[10px] font-mono text-zinc-400 truncate">
                              {resolved.brand} · {resolved.specTag}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {(state.templates.Home || [])
                    .filter((s) => s.visible)
                    .slice(0, 4)
                    .map((sec) => (
                      <SectionRenderer
                        key={sec.id}
                        section={sec}
                        viewport={device === 'mobile' ? 'Mobile' : 'Desktop'}
                        selected={false}
                        designTokens={state.rawxDesignTokens}
                      />
                    ))}

                  <div className="rounded-lg bg-[#09090e] border border-white/10 p-4 flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 text-zinc-300 font-mono">
                      <ShoppingBag className="w-4 h-4 text-[#facc15]" />
                      <span>
                        {vault.stats.productsCount} SKUs live on {activeSite.domain}
                      </span>
                    </span>
                    <span className="font-mono text-zinc-500">ARCH // RAKIB HIMON</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
