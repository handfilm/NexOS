import React, { useEffect, useState } from 'react';
import { Globe, ExternalLink, FolderSync, Sparkles, Mic, ShieldCheck, TrendingUp } from 'lucide-react';
import { CHANNEL_STOREFRONTS } from './shopifyCockpitConfig';
import { VaultAndReorderCockpitView } from './modules/VaultAndReorderCockpitView';
import { FinanceCockpitPanel } from './modules/FinanceCockpitPanel';
import { CockpitDrawerPayload } from './CockpitActionDrawer';
import { AgenticSwarmHub } from './AgenticSwarmHub';
import { SwarmAgentId, SwarmRunResult } from './swarmAgentConfig';

export interface ChannelsTabProps {
  onOpenDriveStudio: () => void;
  onOpenDrawer: (payload: CockpitDrawerPayload) => void;
}

export const ShopifySalesChannelsView: React.FC<ChannelsTabProps> = ({
  onOpenDriveStudio,
  onOpenDrawer,
}) => {
  const [counts, setCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    Promise.all(
      CHANNEL_STOREFRONTS.map(async (ch) => {
        try {
          const r = await fetch(ch.feedUrl);
          if (!r.ok) return [ch.id, 0, 0] as const;
          const d = await r.json();
          const rawxCount = Array.isArray(d?.row03RawxHook) ? d.row03RawxHook.length : 0;
          const count =
            typeof d?.count === 'number'
              ? d.count
              : (d?.row01Manufacturing?.length || 0) + rawxCount;
          return [ch.id, count, rawxCount] as const;
        } catch {
          return [ch.id, 0, 0] as const;
        }
      })
    ).then((entries) => {
      const next: Record<string, number> = {};
      for (const [id, count, rawxCount] of entries) {
        next[id] = count;
        if (id === 'b2b') next.rawx = rawxCount;
      }
      setCounts(next);
    });
  }, []);

  const cards = [
    {
      id: 'b2b' as const,
      drawerId: 'b2b' as const,
      title: 'B2B EXPORT',
      domain: 'b2b.handsandhead.com',
      feedUrl: '/api/seller-os/feeds/b2b-catalog.json',
      accent: 'lime' as const,
      badge: null,
    },
    {
      id: 'arutemika' as const,
      drawerId: 'arutemika' as const,
      title: 'ARUTEMIKA',
      domain: 'arutemika.com',
      feedUrl: '/api/seller-os/feeds/arutemika-export.json',
      accent: 'crimson' as const,
      badge: 'INDEPENDENT EXPORTER • TECH BY HANDS & HEAD',
    },
    {
      id: 'd2c' as const,
      drawerId: 'd2c' as const,
      title: 'SHOP VAULT',
      domain: 'shop.handsandhead.com',
      feedUrl: '/api/seller-os/feeds/shop-catalog.json',
      accent: 'lime' as const,
      badge: null,
    },
    {
      id: 'rawx' as const,
      drawerId: 'b2b' as const,
      title: 'RAWx',
      domain: 'rawx.handsandhead.com',
      feedUrl: '/api/seller-os/feeds/b2b-catalog.json',
      accent: 'crimson' as const,
      badge: null,
    },
  ];

  return (
    <div className="space-y-5 font-mono">
      <div className="flex items-center justify-between border border-[#242424] bg-[#111316] px-3 py-2">
        <span className="text-xs font-bold uppercase tracking-wider text-white">SALES CHANNELS</span>
        <button
          type="button"
          onClick={onOpenDriveStudio}
          className="px-2.5 py-1 bg-[#10b981] text-black font-bold uppercase text-[10px] cursor-pointer"
        >
          DRIVE STUDIO
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {cards.map((ch) => {
          const isCrimson = ch.accent === 'crimson';
          return (
            <div key={ch.id} className="border border-[#242424] bg-[#111316] p-4 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Globe className={`w-4 h-4 shrink-0 ${isCrimson ? 'text-[#e11d48]' : 'text-[#10b981]'}`} />
                  <span className="text-xs font-bold uppercase text-white truncate">{ch.title}</span>
                </div>
                <span className="text-[10px] font-bold uppercase text-[#10b981] shrink-0">● LIVE</span>
              </div>

              <div className="space-y-1.5">
                <div className="text-[28px] leading-none font-bold text-white tabular-nums">
                  {counts[ch.id] ?? 0}
                  <span className="ml-1.5 text-[10px] font-normal text-zinc-400">SKUS</span>
                </div>
                <div className="text-[10px] text-zinc-400 truncate">{ch.domain}</div>
                {ch.badge && (
                  <div className="inline-block px-1.5 py-0.5 border border-[#e11d48]/40 bg-[#0a0a0a] text-[9px] text-[#e11d48] uppercase">
                    {ch.badge}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-[#242424]">
                <button
                  type="button"
                  title="Sync & Inspect"
                  aria-label="Sync & Inspect"
                  onClick={() => onOpenDrawer({ kind: 'channel', channelId: ch.drawerId })}
                  className="w-7 h-7 inline-flex items-center justify-center bg-[#10b981] text-black cursor-pointer"
                >
                  <FolderSync className="w-3.5 h-3.5" />
                </button>
                <a
                  href={ch.feedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open JSON Feed"
                  aria-label="Open JSON Feed"
                  className="w-7 h-7 inline-flex items-center justify-center border border-[#242424] bg-[#0a0a0a] text-zinc-200 hover:border-zinc-500"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export interface FinanceTabProps {
  onSwitchToClassic: () => void;
  onOpenLogistics: () => void;
  onOpenDrawer: (payload: CockpitDrawerPayload) => void;
}

export const ShopifyFinanceView: React.FC<FinanceTabProps> = ({
  onSwitchToClassic,
  onOpenLogistics,
  onOpenDrawer,
}) => {
  const [subView, setSubView] = useState<'ledger' | 'remittance'>('ledger');

  if (subView === 'remittance') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between border border-[#242424] bg-[#111316] px-3 py-2">
          <span className="font-mono text-xs text-white uppercase font-bold">COD REMITTANCE</span>
          <button
            type="button"
            onClick={() => setSubView('ledger')}
            className="px-2.5 py-1 border border-[#242424] bg-[#0a0a0a] text-zinc-300 font-mono text-[10px] uppercase cursor-pointer"
          >
            BACK
          </button>
        </div>
        <VaultAndReorderCockpitView subTab="FULL_VAULT" />
      </div>
    );
  }

  return (
    <FinanceCockpitPanel
      onSwitchToClassic={onSwitchToClassic}
      onOpenLogistics={onOpenLogistics}
      onOpenDrawer={onOpenDrawer}
      onOpenRemittanceEngine={() => setSubView('remittance')}
    />
  );
};

export interface AiSettingsTabProps {
  runningAgent: SwarmAgentId | null;
  lastSwarmRun: SwarmRunResult | null;
  swarmError: string | null;
  swarmApplying: boolean;
  onRunAgent: (agentId: SwarmAgentId) => void;
  onApplySwarmChanges: () => void;
  onOpenDriveStudio: () => void;
  onOpenAssistant: () => void;
  onOpenVoice: () => void;
  onOpenVault: (tab: 'vault' | 'endpoints' | 'roas') => void;
}

export const ShopifyAiSettingsView: React.FC<AiSettingsTabProps> = ({
  runningAgent,
  lastSwarmRun,
  swarmError,
  swarmApplying,
  onRunAgent,
  onApplySwarmChanges,
  onOpenDriveStudio,
  onOpenAssistant,
  onOpenVoice,
  onOpenVault,
}) => (
  <div className="space-y-5 font-mono">
    <AgenticSwarmHub
      runningAgent={runningAgent}
      lastRun={lastSwarmRun}
      errorMsg={swarmError}
      applying={swarmApplying}
      onRunAgent={onRunAgent}
      onApplyChanges={onApplySwarmChanges}
      onOpenDriveStudio={onOpenDriveStudio}
    />

    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <button
        type="button"
        onClick={onOpenAssistant}
        className="border border-[#242424] bg-[#111316] hover:border-[#e11d48] p-3 flex items-center justify-between gap-2 cursor-pointer"
      >
        <span className="text-[11px] text-white font-bold uppercase flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#e11d48]" /> GEMINI AI
        </span>
        <span className="w-7 h-7 inline-flex items-center justify-center bg-[#e11d48] text-white text-[10px] font-bold">
          ↗
        </span>
      </button>

      <button
        type="button"
        onClick={onOpenVoice}
        className="border border-[#242424] bg-[#111316] hover:border-[#10b981] p-3 flex items-center justify-between gap-2 cursor-pointer"
      >
        <span className="text-[11px] text-white font-bold uppercase flex items-center gap-2">
          <Mic className="w-4 h-4 text-[#10b981]" /> VOICE POS
        </span>
        <span className="w-7 h-7 inline-flex items-center justify-center bg-[#10b981] text-black text-[10px] font-bold">
          ↗
        </span>
      </button>

      <button
        type="button"
        onClick={() => onOpenVault('roas')}
        className="border border-[#242424] bg-[#111316] hover:border-[#eab308] p-3 flex items-center justify-between gap-2 cursor-pointer"
      >
        <span className="text-[11px] text-white font-bold uppercase flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-[#eab308]" /> AD ROAS
        </span>
        <span className="w-7 h-7 inline-flex items-center justify-center border border-[#eab308]/50 text-[#eab308] text-[10px] font-bold">
          ↗
        </span>
      </button>

      <button
        type="button"
        onClick={() => onOpenVault('vault')}
        className="border border-[#242424] bg-[#111316] hover:border-[#10b981] p-3 flex items-center justify-between gap-2 cursor-pointer"
      >
        <span className="text-[11px] text-white font-bold uppercase flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#10b981]" /> R2 VAULT
        </span>
        <span className="w-7 h-7 inline-flex items-center justify-center border border-[#242424] bg-[#0a0a0a] text-zinc-200 text-[10px] font-bold">
          ↗
        </span>
      </button>
    </div>
  </div>
);
