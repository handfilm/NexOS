import React, { useEffect, useState } from 'react';
import {
  Globe,
  ExternalLink,
  FolderSync,
  Wallet,
  Truck,
  BarChart3,
  Sparkles,
  Mic,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { HoverDetailCard } from './HoverDetailCard';
import { CHANNEL_STOREFRONTS, openLegacyModuleFromCockpit } from './shopifyCockpitConfig';
import { VaultAndReorderCockpitView } from './modules/VaultAndReorderCockpitView';

export interface ChannelsTabProps {
  onOpenDriveStudio: () => void;
}

export const ShopifySalesChannelsView: React.FC<ChannelsTabProps> = ({ onOpenDriveStudio }) => {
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
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {CHANNEL_STOREFRONTS.map((ch) => (
          <HoverDetailCard
            key={ch.id}
            aspect="compact"
            accent={ch.accent}
            statusDot="lime"
            emblem={<Globe className="w-9 h-9 text-zinc-400" />}
            topLeftBadge={
              <span className="px-1.5 py-0.5 bg-[#0a0a0a]/90 border border-[#242424] font-mono text-[9px] text-zinc-200">
                {ch.badge}
              </span>
            }
            layer1Title={ch.domain}
            layer1Metric={`${counts[ch.id] ?? 0} LIVE`}
            layer1MetricSub={ch.name}
            overlayTitle={ch.name}
            overlaySubtitle={ch.domain}
            specs={[
              { label: 'Feed Endpoint', value: ch.feedUrl, highlight: true },
              {
                label: 'Isolation',
                value: ch.id === 'arutemika' ? 'Independent · No RAWx' : 'HANDS & HEAD Synced',
              },
            ]}
            actions={[
              {
                id: 'studio',
                label: 'Curate in Studio',
                icon: <FolderSync className="w-3 h-3" />,
                tone: 'lime',
                onClick: () => onOpenDriveStudio(),
              },
              {
                id: 'json',
                label: 'Open Feed',
                icon: <ExternalLink className="w-3 h-3" />,
                onClick: () => window.open(ch.feedUrl, '_blank', 'noopener,noreferrer'),
              },
            ]}
          />
        ))}
      </div>
      <div className="border border-[#242424] bg-[#121212] p-3 font-mono text-[11px] text-zinc-300 flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong className="text-white">Arutemika</strong> (arutemika.com) operates strictly as an Independent Real
          Leather Exporter — Tech by <strong className="text-[#10b981]">HANDS &amp; HEAD</strong>. Zero <strong className="text-white">RAWx</strong> tags cross into Arutemika feeds.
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
}

export const ShopifyFinanceView: React.FC<FinanceTabProps> = ({ onSwitchToClassic, onOpenLogistics }) => {
  const [subView, setSubView] = useState<'cards' | 'remittance'>('cards');

  if (subView === 'remittance') {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between border border-[#242424] bg-[#121212] px-3 py-2">
          <span className="font-mono text-xs text-white uppercase font-bold">Courier COD Remittance &amp; Vault</span>
          <button
            type="button"
            onClick={() => setSubView('cards')}
            className="px-2.5 py-1 border border-[#242424] bg-[#0a0a0a] text-zinc-300 font-mono text-[10px] cursor-pointer"
          >
            Back to Finance Cards
          </button>
        </div>
        <VaultAndReorderCockpitView subTab="FULL_VAULT" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <HoverDetailCard
        aspect="compact"
        accent="lime"
        statusDot="lime"
        emblem={<Wallet className="w-9 h-9 text-[#10b981]" />}
        layer1Title="ACCOUNTING ERP"
        layer1Metric="QBO · XERO"
        layer1MetricSub="account.handsandhead.com"
        overlayTitle="Accounting ERP Sync"
        overlaySubtitle="General Ledger, Tax & Invoices"
        actions={[
          {
            id: 'erp',
            label: 'Open Accounting',
            icon: <Wallet className="w-3 h-3" />,
            tone: 'lime',
            onClick: () => openLegacyModuleFromCockpit('Accounting', onSwitchToClassic),
          },
          {
            id: 'fx',
            label: 'FX Rates',
            onClick: () => openLegacyModuleFromCockpit('FXRates', onSwitchToClassic),
          },
        ]}
      />
      <HoverDetailCard
        aspect="compact"
        accent="crimson"
        statusDot="amber"
        emblem={<Truck className="w-9 h-9 text-[#e11d48]" />}
        layer1Title="COURIER COD"
        layer1Metric="REMITTANCE"
        layer1MetricSub="Steadfast · Pathao · RedX"
        overlayTitle="Courier COD Remittance"
        overlaySubtitle="Reconcile COD Payouts & Deadstock"
        actions={[
          {
            id: 'cod',
            label: 'COD Terminal',
            tone: 'crimson',
            onClick: () => setSubView('remittance'),
          },
          {
            id: 'dock',
            label: 'Settlement Dock',
            onClick: onOpenLogistics,
          },
        ]}
      />
      <HoverDetailCard
        aspect="compact"
        accent="lime"
        statusDot="lime"
        emblem={<BarChart3 className="w-9 h-9 text-zinc-300" />}
        layer1Title="ANALYTICS"
        layer1Metric="LIVE KPIs"
        layer1MetricSub="Revenue & Export Margin"
        overlayTitle="Business Analytics"
        overlaySubtitle="Velocity, Orders & Conversion"
        actions={[
          {
            id: 'an',
            label: 'Open Analytics',
            tone: 'lime',
            onClick: () => openLegacyModuleFromCockpit('Analytics', onSwitchToClassic),
          },
        ]}
      />
    </div>
  );
};

export interface AiSettingsTabProps {
  onOpenAssistant: () => void;
  onOpenVoice: () => void;
  onOpenVault: (tab: 'vault' | 'endpoints' | 'roas') => void;
}

export const ShopifyAiSettingsView: React.FC<AiSettingsTabProps> = ({
  onOpenAssistant,
  onOpenVoice,
  onOpenVault,
}) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
    <HoverDetailCard
      aspect="compact"
      accent="crimson"
      statusDot="lime"
      emblem={<Sparkles className="w-8 h-8 text-[#e11d48]" />}
      layer1Title="GEMINI AI"
      layer1Metric="ONLINE"
      layer1MetricSub="Sourcing & Spec Assistant"
      overlayTitle="Gemini AI Assistant"
      actions={[
        {
          id: 'ai',
          label: 'Open AI Chat',
          tone: 'crimson',
          onClick: onOpenAssistant,
        },
      ]}
    />
    <HoverDetailCard
      aspect="compact"
      accent="lime"
      statusDot="lime"
      emblem={<Mic className="w-8 h-8 text-[#10b981]" />}
      layer1Title="VOICE COMMANDS"
      layer1Metric="HANDS-FREE"
      layer1MetricSub="Voice POS & PO Capture"
      overlayTitle="Voice Assistant & Audio PO"
      actions={[
        {
          id: 'vpo',
          label: 'Audio PO',
          tone: 'lime',
          onClick: onOpenVoice,
        },
        {
          id: 'mic',
          label: 'Mic Toggle',
          onClick: () => (window as any).VoiceEngine?.toggle?.(),
        },
      ]}
    />
    <HoverDetailCard
      aspect="compact"
      accent="crimson"
      statusDot="lime"
      emblem={<TrendingUp className="w-8 h-8 text-amber-400" />}
      layer1Title="AD ROAS VAULT"
      layer1Metric="10-CLIP"
      layer1MetricSub="Meta Spend vs Live Orders"
      overlayTitle="10-Clip Ad ROAS Telemetry"
      actions={[
        {
          id: 'roas',
          label: 'Open ROAS',
          tone: 'crimson',
          onClick: () => onOpenVault('roas'),
        },
      ]}
    />
    <HoverDetailCard
      aspect="compact"
      accent="lime"
      statusDot="lime"
      emblem={<ShieldCheck className="w-8 h-8 text-[#10b981]" />}
      layer1Title="SYNC & BACKUP"
      layer1Metric="R2 MIRROR"
      layer1MetricSub="Dual-Site Snapshot Vault"
      overlayTitle="Sync Settings & R2 Snapshots"
      actions={[
        {
          id: 'vault',
          label: 'Backup Vault',
          tone: 'lime',
          onClick: () => onOpenVault('vault'),
        },
        {
          id: 'nodes',
          label: 'Endpoints',
          onClick: () => onOpenVault('endpoints'),
        },
      ]}
    />
  </div>
);
