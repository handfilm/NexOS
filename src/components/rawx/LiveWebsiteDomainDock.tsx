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
    <section aria-label="Live Website and Domain Dock" className="max-w-5xl mx-auto space-y-3">
      <div className="flex items-center justify-between px-0.5">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-zinc-200">
          <Globe className="w-3.5 h-3.5 text-zinc-400" />
          <span>Live Website &amp; Domain Dock</span>
        </div>
        <span className="text-[11px] font-mono text-zinc-500 tabular-nums">
          6 Connected Domains
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {LIVE_DOMAIN_DOCK_SITES.map((site) => {
          const isActive = state.liveBrowserOpen && state.liveBrowserSiteId === site.id;
          const media = resolveMedia(DOMAIN_PREVIEW_MEDIA[site.id] || 'media-atelier-hero');
          const accent = site.accentHex || '#e11d48';

          return (
            <button
              key={site.id}
              type="button"
              onClick={() => openSiteInStage(site)}
              className={`group text-left rounded-xl overflow-hidden cursor-pointer flex flex-col justify-between min-h-[124px] hh-card-box ${
                isActive ? 'hh-card-box-active' : ''
              }`}
            >
              {/* Subtle Live Domain Media Accent Strip */}
              <div className="relative h-12 w-full bg-black overflow-hidden">
                <img
                  src={media.url}
                  alt={site.label}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover opacity-65 group-hover:opacity-95 group-hover:scale-105 transition-all duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#090910] via-[#090910]/40 to-transparent" />
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: accent }}
                  className="absolute top-2.5 right-2.5 w-4 h-1 rounded-full opacity-75 group-hover:w-7 group-hover:opacity-100 transition-all duration-200 hh-motion-indicator"
                />
              </div>

              {/* Crisp Domain Name + URL */}
              <div className="p-3 pt-2 flex flex-col justify-between flex-1 gap-1.5">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-bold tracking-tight text-zinc-100 truncate">
                    {site.label}
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-zinc-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
                </div>
                <div className="text-[10px] font-mono text-zinc-500 group-hover:text-zinc-300 truncate transition-colors">
                  {site.domain}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
