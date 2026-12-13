import React from 'react';
import { ArrowUpRight, Globe } from 'lucide-react';
import { LIVE_DOMAIN_DOCK_SITES, NativeLiveSiteEntry } from '../../data/liveSites';
import { useBuilderStore } from '../../store/builderStore';

const DOMAIN_PREVIEW_MEDIA: Record<string, string> = {
  rawx_storefront: 'media-rawx-hoodie',
  arutemika_jp: 'media-handfilm-bench',
  storyboard: 'media-handfilm-portrait',
  handsandhead_hub: 'media-atelier-hero',
  b2b_export: 'media-rawx-duffel',
  shop_d2c: 'media-hh-wallet',
};

export const LiveWebsiteDomainDock: React.FC = () => {
  const { state, dispatch, resolveMedia } = useBuilderStore();

  const openSiteInStage = (site: NativeLiveSiteEntry) => {
    dispatch({
      type: 'OPEN_LIVE_BROWSER',
      payload: { open: true, siteId: site.id },
    });
  };

  return (
    <section aria-label="Live Website and Domain Dock" className="group max-w-5xl mx-auto space-y-3.5">
      <div className="flex items-center justify-between pb-2 border-b border-white/[0.09] px-0.5">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-zinc-200">
          <span className="hh-status-dot bg-[#e11d48]" aria-hidden="true" />
          <Globe className="w-3.5 h-3.5 text-zinc-400" />
          <span>Live Website &amp; Domain Dock</span>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-mono text-zinc-500 tabular-nums">
          <span className="hh-hover-fade hidden sm:inline">Instant native stage · ← BACK</span>
          <span>6 Domains</span>
        </div>
      </div>

      {/* 2x3 Vertical Animated Real Web Photo Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-5">
        {LIVE_DOMAIN_DOCK_SITES.map((site, idx) => {
          const isActive = state.liveBrowserOpen && state.liveBrowserSiteId === site.id;
          const media = resolveMedia(DOMAIN_PREVIEW_MEDIA[site.id] || 'media-atelier-hero');
          const accent = site.accentHex || '#e11d48';

          return (
            <button
              key={site.id}
              type="button"
              onClick={() => openSiteInStage(site)}
              className={`group relative aspect-[3/4] w-full text-left rounded-2xl overflow-hidden cursor-pointer flex flex-col justify-between hh-card-box ${
                isActive ? 'hh-card-box-active' : ''
              }`}
            >
              {/* Animated Full-Bleed Real Photography with Smooth Ken Burns Zoom/Pan */}
              <div className="absolute inset-0 bg-black overflow-hidden">
                <img
                  src={media.url}
                  alt={site.label}
                  referrerPolicy="no-referrer"
                  style={{ animationDelay: `${idx * -2.1}s` }}
                  className="w-full h-full object-cover opacity-80 group-hover:opacity-100 hh-ken-burns transition-opacity duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#07070c] via-[#07070c]/35 to-black/25" />
              </div>

              {/* Top Indicator */}
              <div className="relative z-10 p-4 flex items-center justify-between">
                <span className="text-[10px] font-mono tracking-wider text-zinc-300/90">
                  {site.badge}
                </span>
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: accent }}
                  className="w-6 h-1 rounded-full opacity-80 group-hover:w-10 group-hover:opacity-100 transition-all duration-200 hh-motion-indicator"
                />
              </div>

              {/* Bottom Crisp Domain Identity */}
              <div className="relative z-10 p-4 sm:p-5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base sm:text-lg font-display font-bold tracking-tight text-white truncate">
                    {site.label}
                  </span>
                  <ArrowUpRight className="w-4 h-4 text-zinc-300 group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
                </div>
                <div className="text-[11px] font-mono text-zinc-300/90 truncate">
                  {site.domain}
                </div>
                {site.id === 'arutemika_jp' && (
                  <div className="text-[10px] font-mono text-[#facc15] truncate pt-0.5">
                    Independent Real Leather Exporter
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
