import React from 'react';
import { Film, Globe, ShieldCheck, Layers, Sparkles, ArrowUpRight, FolderSync } from 'lucide-react';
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
      sub: 'xvideos-r2',
      ms: latenciesMs.handfilm ?? 28,
      metric: '10 CLIPS',
      color: 'text-[#eab308]',
      icon: <Film className="w-4 h-4 text-[#eab308]" />,
      onInspect: () => onOpenVault('roas'),
      onStudio: () => onOpenDriveStudio('ALL'),
    },
    {
      id: 'b2b',
      title: 'B2B EXPORT',
      sub: 'b2b.handsandhead.com',
      ms: latenciesMs.b2b ?? 34,
      metric: `${channelCounts.b2b ?? 0} SKUS`,
      color: 'text-[#10b981]',
      icon: <Globe className="w-4 h-4 text-[#10b981]" />,
      onInspect: () => onOpenDrawer({ kind: 'channel', channelId: 'b2b' }),
      onStudio: () => onSelectMod('ORDERS'),
    },
    {
      id: 'shop',
      title: 'SHOP VAULT',
      sub: 'shop.handsandhead.com',
      ms: latenciesMs.d2c ?? 31,
      metric: `${channelCounts.d2c ?? productsCount ?? 0} SKUS`,
      color: 'text-[#10b981]',
      icon: <Layers className="w-4 h-4 text-[#10b981]" />,
      onInspect: () => onOpenDrawer({ kind: 'channel', channelId: 'd2c' }),
      onStudio: () => onOpenDriveStudio('ALL'),
    },
    {
      id: 'rawx',
      title: 'RAWx',
      sub: 'LINGERIE · HARNESS',
      ms: latenciesMs.rawx ?? 26,
      metric: 'ROW 03',
      color: 'text-[#e11d48]',
      icon: <Sparkles className="w-4 h-4 text-[#e11d48]" />,
      onInspect: () => onOpenDriveStudio('Lingerie'),
      onStudio: () => onOpenDriveStudio('Harness'),
    },
    {
      id: 'arutemika',
      title: 'ARUTEMIKA',
      sub: 'INDEPENDENT EXPORTER',
      ms: latenciesMs.arutemika ?? 39,
      metric: `${channelCounts.arutemika ?? 0} MOLDS`,
      color: 'text-[#e11d48]',
      icon: <ShieldCheck className="w-4 h-4 text-[#e11d48]" />,
      onInspect: () => onOpenDrawer({ kind: 'channel', channelId: 'arutemika' }),
      onStudio: () => onSelectMod('SUPPLIERS'),
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 font-mono">
      {wings.map((w) => (
        <div
          key={w.id}
          onClick={w.onInspect}
          className="border border-[#242424] bg-[#111316] hover:border-zinc-500 p-3 flex flex-col justify-between gap-3 cursor-pointer transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-bold text-white truncate">
              {w.icon}
              <span className="truncate">{w.title}</span>
            </span>
            <span className="text-[10px] text-zinc-500 tabular-nums shrink-0">{w.ms}ms</span>
          </div>

          <div className="text-[10px] text-zinc-400 truncate">{w.sub}</div>

          <div className="flex items-center justify-between pt-2 border-t border-[#242424]">
            <span className={`text-xs font-bold tabular-nums ${w.color}`}>{w.metric}</span>
            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={w.onStudio}
                title={w.title}
                className="w-7 h-7 flex items-center justify-center border border-[#242424] bg-[#0a0a0a] hover:border-[#10b981] text-zinc-300 cursor-pointer"
              >
                <FolderSync className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={w.onInspect}
                title={w.title}
                className="w-7 h-7 flex items-center justify-center border border-[#242424] bg-[#0a0a0a] hover:border-white text-zinc-300 cursor-pointer"
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
