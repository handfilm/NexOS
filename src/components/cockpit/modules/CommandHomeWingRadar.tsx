import React from 'react';
import { Film, Globe, ShieldCheck, Layers, Sparkles, ArrowUpRight } from 'lucide-react';
import { ShopifyModuleId } from '../shopifyCockpitConfig';
import { PromoVerticalTag } from '../../seller-os/sellerOsTypes';
import { CockpitDrawerPayload } from '../CockpitActionDrawer';

export interface CommandHomeWingRadarProps {
  channelCounts: Record<string, number>;
  latenciesMs: Record<string, number>;
  productsCount: number;
  onSelectMod: (mod: ShopifyModuleId) => void;
  onOpenDriveStudio: (vertical?: PromoVerticalTag | 'ALL') => void;
  onOpenDrawer: (payload: CockpitDrawerPayload) => void;
  onOpenVault: (tab?: 'vault' | 'endpoints' | 'roas') => void;
}

export const CommandHomeWingRadar: React.FC<CommandHomeWingRadarProps> = ({
  channelCounts,
  latenciesMs,
  productsCount,
  onSelectMod,
  onOpenDriveStudio,
  onOpenDrawer,
  onOpenVault,
}) => {
  const wings = [
    {
      id: 'handfilm',
      title: 'HANDFILM',
      subtitle: 'Storyboard · Cue · GapCut · xvideos-r2',
      badge: `${latenciesMs.handfilm ?? 28}ms · R2 MEDIA`,
      metric: '10 CLIPS LIVE',
      accent: 'gold' as const,
      icon: <Film className="w-4 h-4 text-[#eab308]" />,
      primaryLabel: 'Open Video Studio',
      onPrimary: () => onOpenDriveStudio('ALL'),
      secondaryLabel: 'Ad ROAS Vault',
      onSecondary: () => onOpenVault('roas'),
    },
    {
      id: 'hh-b2b',
      title: 'HANDS & HEAD B2B',
      subtitle: 'b2b.handsandhead.com · Core Export',
      badge: `${latenciesMs.b2b ?? 34}ms · ${channelCounts.b2b ?? 0} SKUs`,
      metric: `${channelCounts.b2b ?? 0} LIVE SKUs`,
      accent: 'emerald' as const,
      icon: <Globe className="w-4 h-4 text-[#10b981]" />,
      primaryLabel: 'Inspect B2B',
      onPrimary: () => onOpenDrawer({ kind: 'channel', channelId: 'b2b' }),
      secondaryLabel: '3-Tier FOB',
      onSecondary: () => onSelectMod('ORDERS'),
    },
    {
      id: 'hh-shop',
      title: 'HANDS & HEAD VAULT',
      subtitle: 'shop.handsandhead.com · Full Drop Vault',
      badge: `${latenciesMs.d2c ?? 31}ms · ${channelCounts.d2c ?? 0} SKUs`,
      metric: `${channelCounts.d2c ?? productsCount ?? 0} LIVE`,
      accent: 'emerald' as const,
      icon: <Layers className="w-4 h-4 text-[#10b981]" />,
      primaryLabel: 'Inspect Vault',
      onPrimary: () => onOpenDrawer({ kind: 'channel', channelId: 'd2c' }),
      secondaryLabel: 'Drive Drop',
      onSecondary: () => onOpenDriveStudio('ALL'),
    },
    {
      id: 'rawx',
      title: 'RAWx',
      subtitle: 'Lingerie · Hub [SERIOUS / CANDY] · Harness',
      badge: `${latenciesMs.rawx ?? 26}ms · 280 GSM`,
      metric: 'ROW 03 HOOK',
      accent: 'crimson' as const,
      icon: <Sparkles className="w-4 h-4 text-[#e11d48]" />,
      primaryLabel: 'Lingerie Drop',
      onPrimary: () => onOpenDriveStudio('Lingerie'),
      secondaryLabel: 'Harness',
      onSecondary: () => onOpenDriveStudio('Harness'),
    },
    {
      id: 'arutemika',
      title: 'Arutemika',
      subtitle: 'arutemika.com · Independent Real Leather Exporter',
      badge: `${latenciesMs.arutemika ?? 39}ms · NO RAWx`,
      metric: `${channelCounts.arutemika ?? 0} MOLDS`,
      accent: 'crimson' as const,
      icon: <ShieldCheck className="w-4 h-4 text-[#e11d48]" />,
      primaryLabel: 'Export Desk',
      onPrimary: () => onOpenDrawer({ kind: 'channel', channelId: 'arutemika' }),
      secondaryLabel: 'Tech: HANDS & HEAD',
      onSecondary: () => onSelectMod('SUPPLIERS'),
    },
  ];

  return (
    <section className="border border-[#242424] bg-[#111316] p-3 space-y-2.5 font-mono">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242424] pb-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-white">
            5-Wing Live Edge Telemetry Radar
          </span>
          <span className="text-[10px] text-zinc-400 tabular-nums">
            HANDFILM · HANDS &amp; HEAD · RAWx · Arutemika (Isolated Exporter)
          </span>
        </div>
        <button
          type="button"
          onClick={() => onSelectMod('CHANNELS')}
          className="text-[10px] text-[#10b981] hover:underline uppercase flex items-center gap-1 cursor-pointer"
        >
          <span>All Storefronts</span>
          <ArrowUpRight className="w-3 h-3" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
        {wings.map((w) => {
          const borderAccent =
            w.accent === 'crimson'
              ? 'border-[#e11d48]/40 hover:border-[#e11d48]'
              : w.accent === 'gold'
                ? 'border-[#eab308]/40 hover:border-[#eab308]'
                : 'border-[#10b981]/40 hover:border-[#10b981]';
          const metricColor =
            w.accent === 'crimson'
              ? 'text-[#e11d48]'
              : w.accent === 'gold'
                ? 'text-[#eab308]'
                : 'text-[#10b981]';

          return (
            <div
              key={w.id}
              className={`bg-[#0a0a0a] border ${borderAccent} p-2.5 flex flex-col justify-between gap-2 transition-colors`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="flex items-center gap-1.5 font-bold text-[11px] text-white truncate">
                    {w.icon}
                    <span className="truncate">{w.title}</span>
                  </span>
                  <span className="text-[9px] text-zinc-400 tabular-nums whitespace-nowrap shrink-0">
                    {w.badge}
                  </span>
                </div>
                <div className="text-[10px] text-zinc-400 truncate">{w.subtitle}</div>
                <div className={`text-xs font-bold tabular-nums pt-0.5 ${metricColor}`}>
                  {w.metric}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1 pt-1 border-t border-[#242424]">
                <button
                  type="button"
                  onClick={w.onPrimary}
                  className="px-1.5 py-1 bg-[#111316] border border-[#242424] hover:border-zinc-400 text-[9px] font-bold uppercase text-zinc-100 truncate cursor-pointer"
                >
                  {w.primaryLabel}
                </button>
                <button
                  type="button"
                  onClick={w.onSecondary}
                  className="px-1.5 py-1 bg-[#111316] border border-[#242424] hover:border-zinc-400 text-[9px] uppercase text-zinc-400 hover:text-white truncate cursor-pointer"
                >
                  {w.secondaryLabel}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
