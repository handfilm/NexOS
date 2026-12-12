import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  GitBranch,
  Globe,
  Monitor,
  RefreshCw,
  ShoppingBag,
  Smartphone,
} from 'lucide-react';
import { NATIVE_LIVE_SITES } from '../../data/liveSites';
import { useRealDataVault } from '../../engine/realDataVault';
import { useBuilderStore } from '../../store/builderStore';
import { SectionRenderer } from '../online-store/SectionRenderer';

export const NativeLiveBrowserModal: React.FC = () => {
  const { state, dispatch } = useBuilderStore();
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

  return (
    <div className="fixed inset-0 z-50 bg-[#050507] text-[#F4F4F5] flex flex-col overflow-hidden">
      {/* Native Browser Top Chrome with Bold Back Button */}
      <header className="min-h-14 shrink-0 bg-[#09090e] border-b border-white/10 px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => dispatch({ type: 'OPEN_LIVE_BROWSER', payload: { open: false } })}
            className="h-9 px-4 rounded-md bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-black tracking-wide inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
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

      {/* Quick Domain & Repo Switcher Rail */}
      <div className="shrink-0 bg-[#07070c] border-b border-white/10 px-4 py-2 flex items-center gap-2 overflow-x-auto scrollbar-none">
        {NATIVE_LIVE_SITES.map((site) => {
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
              className={`px-3 py-1.5 rounded-md text-xs font-mono whitespace-nowrap shrink-0 border cursor-pointer transition-colors ${
                active
                  ? 'bg-[#e11d48] border-[#e11d48] text-white font-bold'
                  : 'bg-[#09090e] border-white/10 text-zinc-300 hover:text-white hover:border-white/25'
              }`}
            >
              {site.domain}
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
              <div className="rounded-lg bg-[#09090e] border border-white/15 p-5 flex flex-wrap items-center justify-between gap-4">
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

              {/* Render Real RAWx Live Sections & Vault SKUs inside Browser Stage */}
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
                        {vault.stats.customersCount.toLocaleString()}+ Customers ·{' '}
                        {vault.stats.suppliersCount.toLocaleString()}+ Suppliers
                      </div>
                      <div className="text-[#facc15]">
                        {vault.stats.ordersCount}+ Orders · {vault.stats.productsCount}+ SKUs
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
