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
          if (!r.ok) return [ch.id, 0] as const;
          const d = await r.json();
          const count =
            typeof d?.count === 'number'
              ? d.count
              : (d?.row01Manufacturing?.length || 0) + (d?.row03RawxHook?.length || 0);
          return [ch.id, count] as const;
        } catch {
          return [ch.id, 0] as const;
        }
      })
    ).then((entries) => setCounts(Object.fromEntries(entries)));
  }, []);

  return (
    <div className="space-y-4 font-mono">
      <div className="border border-[#242424] bg-[#111316] overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#242424] bg-[#0a0a0a] text-[10px] text-zinc-400 uppercase">
              <th className="p-2.5">Domain</th>
              <th className="p-2.5">Storefront</th>
              <th className="p-2.5">Isolation &amp; Role</th>
              <th className="p-2.5 text-right">Live SKUs</th>
              <th className="p-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {CHANNEL_STOREFRONTS.map((ch) => (
              <tr key={ch.id} className="border-b border-[#242424] hover:bg-[#16191e]">
                <td className="p-2.5 font-bold text-white whitespace-nowrap flex items-center gap-1.5">
                  <Globe className={`w-3.5 h-3.5 ${ch.accent === 'crimson' ? 'text-[#e11d48]' : 'text-[#10b981]'}`} />
                  <span>{ch.domain}</span>
                </td>
                <td className="p-2.5 text-zinc-200">{ch.name}</td>
                <td className="p-2.5 text-[10px] text-zinc-400">
                  {ch.id === 'arutemika'
                    ? 'Independent Real Leather Exporter — Tech by HANDS & HEAD (Zero RAWx)'
                    : ch.summary}
                </td>
                <td className="p-2.5 text-right font-bold text-[#10b981] tabular-nums">{counts[ch.id] ?? 0}</td>
                <td className="p-2.5 text-right whitespace-nowrap space-x-1">
                  <button
                    type="button"
                    onClick={() => onOpenDrawer({ kind: 'channel', channelId: ch.id })}
                    className="px-2 py-1 bg-[#10b981] text-black font-bold text-[10px] uppercase inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FolderSync className="w-3 h-3" />
                    <span>Sync &amp; Inspect</span>
                  </button>
                  <a
                    href={ch.feedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2 py-1 border border-[#242424] bg-[#0a0a0a] text-zinc-200 text-[10px] uppercase inline-flex items-center gap-1"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Feed</span>
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="border border-[#242424] bg-[#111316] p-3 text-[11px] text-zinc-300 flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong className="text-white">Arutemika</strong> (arutemika.com) operates strictly as an Independent Real
          Leather Exporter — Tech by <strong className="text-[#10b981]">HANDS &amp; HEAD</strong>. Retail drops route to{' '}
          <strong className="text-[#10b981]">shop.handsandhead.com</strong> (Full Drop Vault).
        </span>
        <button
          type="button"
          onClick={onOpenDriveStudio}
          className="px-3 py-1.5 bg-[#10b981] text-black font-bold uppercase text-[10px] cursor-pointer"
        >
          Open Drive Product Studio
        </button>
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
      <div className="space-y-3">
        <div className="flex items-center justify-between border border-[#242424] bg-[#111316] px-3 py-2">
          <span className="font-mono text-xs text-white uppercase font-bold">Courier COD Remittance &amp; Material Vault</span>
          <button
            type="button"
            onClick={() => setSubView('ledger')}
            className="px-2.5 py-1 border border-[#242424] bg-[#0a0a0a] text-zinc-300 font-mono text-[10px] cursor-pointer"
          >
            Back to Finance Workbench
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
  <div className="space-y-4 font-mono">
    <AgenticSwarmHub
      runningAgent={runningAgent}
      lastRun={lastSwarmRun}
      errorMsg={swarmError}
      applying={swarmApplying}
      onRunAgent={onRunAgent}
      onApplyChanges={onApplySwarmChanges}
      onOpenDriveStudio={onOpenDriveStudio}
    />

    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
      <div className="border border-[#242424] bg-[#111316] p-3 flex items-center justify-between gap-2">
        <div>
          <div className="text-[10px] text-[#e11d48] font-bold uppercase flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" /> Gemini AI
          </div>
          <div className="text-[10px] text-zinc-400 mt-0.5">Sourcing &amp; Spec Assistant</div>
        </div>
        <button type="button" onClick={onOpenAssistant} className="px-2.5 py-1.5 bg-[#e11d48] text-white text-[10px] font-bold uppercase cursor-pointer">
          AI Chat
        </button>
      </div>

      <div className="border border-[#242424] bg-[#111316] p-3 flex items-center justify-between gap-2">
        <div>
          <div className="text-[10px] text-[#10b981] font-bold uppercase flex items-center gap-1">
            <Mic className="w-3.5 h-3.5" /> Voice POS
          </div>
          <div className="text-[10px] text-zinc-400 mt-0.5">Hands-Free Audio Capture</div>
        </div>
        <button type="button" onClick={onOpenVoice} className="px-2.5 py-1.5 bg-[#10b981] text-black text-[10px] font-bold uppercase cursor-pointer">
          Audio PO
        </button>
      </div>

      <div className="border border-[#242424] bg-[#111316] p-3 flex items-center justify-between gap-2">
        <div>
          <div className="text-[10px] text-[#eab308] font-bold uppercase flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" /> AD ROAS Vault
          </div>
          <div className="text-[10px] text-zinc-400 mt-0.5">HANDFILM 10-Clip Spend</div>
        </div>
        <button type="button" onClick={() => onOpenVault('roas')} className="px-2.5 py-1.5 border border-[#eab308]/50 text-[#eab308] text-[10px] font-bold uppercase cursor-pointer">
          Open ROAS
        </button>
      </div>

      <div className="border border-[#242424] bg-[#111316] p-3 flex items-center justify-between gap-2">
        <div>
          <div className="text-[10px] text-[#10b981] font-bold uppercase flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" /> R2 Mirror Vault
          </div>
          <div className="text-[10px] text-zinc-400 mt-0.5">Dual-Site Snapshots</div>
        </div>
        <button type="button" onClick={() => onOpenVault('vault')} className="px-2.5 py-1.5 border border-[#242424] bg-[#0a0a0a] text-zinc-200 text-[10px] font-bold uppercase cursor-pointer">
          Snapshots
        </button>
      </div>
    </div>
  </div>
);
