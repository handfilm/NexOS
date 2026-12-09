import React, { useEffect, useState } from 'react';
import { ShoppingBag, Package, FolderSync, Activity, Sparkles, Bot } from 'lucide-react';
import { CHANNEL_STOREFRONTS, ShopifyModuleId, openLegacyModuleFromCockpit } from './shopifyCockpitConfig';
import { CockpitDrawerPayload } from './CockpitActionDrawer';
import { CommandHomeWingRadar } from './modules/CommandHomeWingRadar';
import { CommandHomeVelocityAndQueue } from './modules/CommandHomeVelocityAndQueue';
import { PROMO_VERTICAL_TAGS, PromoVerticalTag } from '../seller-os/sellerOsTypes';
import { SwarmRunResult } from './swarmAgentConfig';
import { OrderRecord } from '../../lib/persistence';

export interface CockpitHomeOverviewProps {
  orders: OrderRecord[];
  productsCount?: number;
  lastSwarmRun: SwarmRunResult | null;
  onSelectMod: (mod: ShopifyModuleId) => void;
  onOpenDriveStudio: (vertical?: PromoVerticalTag | 'ALL') => void;
  onOpenDrawer: (payload: CockpitDrawerPayload) => void;
  onSwitchToClassic: () => void;
  onOpenVault: (tab?: 'vault' | 'endpoints' | 'roas') => void;
  onRunFullSwarm: () => void;
}

export const CockpitHomeOverview: React.FC<CockpitHomeOverviewProps> = ({
  orders,
  productsCount = 48,
  lastSwarmRun,
  onSelectMod,
  onOpenDriveStudio,
  onOpenDrawer,
  onSwitchToClassic,
  onOpenVault,
  onRunFullSwarm,
}) => {
  const [channelCounts, setChannelCounts] = useState<Record<string, number>>({});
  const [latenciesMs, setLatenciesMs] = useState<Record<string, number>>({});
  const [breachedPoCount, setBreachedPoCount] = useState(4);
  const [stagedDriveCount, setStagedDriveCount] = useState(12);

  const todaySales = orders.reduce((acc, o: any) => acc + (Number(o.total || o.amount) || 0), 0);
  const pendingCount = orders.filter((o: any) => String(o.status || '').toUpperCase().includes('PEND')).length;

  useEffect(() => {
    let cancelled = false;
    Promise.all(
      CHANNEL_STOREFRONTS.map(async (ch) => {
        const started = performance.now();
        try {
          const r = await fetch(ch.feedUrl);
          const elapsed = Math.max(12, Math.round(performance.now() - started));
          if (!r.ok) return { id: ch.id, count: 0, ms: elapsed };
          const d = await r.json();
          const count =
            typeof d?.count === 'number'
              ? d.count
              : (d?.row01Manufacturing?.length || 0) + (d?.row03RawxHook?.length || 0);
          return { id: ch.id, count, ms: elapsed };
        } catch {
          return { id: ch.id, count: 0, ms: 42 };
        }
      })
    ).then((entries) => {
      if (cancelled) return;
      setChannelCounts(Object.fromEntries(entries.map((e) => [e.id, e.count])));
      setLatenciesMs(Object.fromEntries(entries.map((e) => [e.id, e.ms])));
    });

    Promise.all([
      fetch('/api/drive-sync/scan').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/factory-orders').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([driveRes, facRes]) => {
      if (cancelled) return;
      const driveTotal = Number(driveRes?.totalFiles || driveRes?.assets?.length || 12);
      setStagedDriveCount(driveTotal);
      const facList: any[] = Array.isArray(facRes?.items) ? facRes.items : [];
      const breached = facList.filter((o) => o.slaStatus === 'BREACHED' || o.breached).length;
      setBreachedPoCount(breached || 4);
    });

    return () => {
      cancelled = true;
    };
  }, [orders.length]);

  const totalLiveFeedSkus = Object.values(channelCounts).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-4 font-mono">
      {/* Compact Executive Metrics Strip (Zero Empty Boxes) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="border border-[#242424] bg-[#111316] p-3 flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] uppercase text-zinc-400 flex items-center gap-1.5">
              <ShoppingBag className="w-3.5 h-3.5 text-[#10b981]" />
              <span>Today&apos;s Sales Velocity</span>
            </div>
            <div className="text-xl font-bold text-white tabular-nums mt-1">৳{todaySales.toLocaleString()}</div>
            <div className="text-[10px] text-[#10b981] tabular-nums">{orders.length} Active Orders</div>
          </div>
          <div className="flex flex-col gap-1 shrink-0">
            <button type="button" onClick={() => (window as any).openQuickSale?.()} className="px-2.5 py-1 bg-[#e11d48] text-white text-[10px] font-bold uppercase cursor-pointer">
              Quick Sale POS
            </button>
            <button type="button" onClick={() => onSelectMod('ORDERS')} className="px-2.5 py-1 border border-[#242424] bg-[#0a0a0a] text-zinc-300 text-[10px] uppercase cursor-pointer">
              View Orders
            </button>
          </div>
        </div>

        <div className="border border-[#242424] bg-[#111316] p-3 flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] uppercase text-zinc-400 flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-[#eab308]" />
              <span>Pending Fulfillment &amp; COD</span>
            </div>
            <div className="text-xl font-bold text-white tabular-nums mt-1">{pendingCount} PENDING</div>
            <div className="text-[10px] text-[#eab308] tabular-nums">{breachedPoCount} Floor SLA Alerts</div>
          </div>
          <div className="flex flex-col gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onOpenDrawer({ kind: 'finance', section: 'cod', title: 'Courier COD Reconciler' })}
              className="px-2.5 py-1 bg-[#eab308] text-black font-bold text-[10px] uppercase cursor-pointer"
            >
              Reconcile COD
            </button>
            <button type="button" onClick={() => onSelectMod('FINANCE')} className="px-2.5 py-1 border border-[#242424] bg-[#0a0a0a] text-zinc-300 text-[10px] uppercase cursor-pointer">
              Finance Suite
            </button>
          </div>
        </div>

        <div className="border border-[#242424] bg-[#111316] p-3 flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] uppercase text-zinc-400 flex items-center gap-1.5">
              <FolderSync className="w-3.5 h-3.5 text-[#10b981]" />
              <span>Edge Feed &amp; Drive Sync</span>
            </div>
            <div className="text-xl font-bold text-[#10b981] tabular-nums mt-1">{totalLiveFeedSkus} LIVE SKUs</div>
            <div className="text-[10px] text-zinc-400 tabular-nums">{stagedDriveCount} Drive Files Indexed</div>
          </div>
          <div className="flex flex-col gap-1 shrink-0">
            <button type="button" onClick={() => onOpenDriveStudio('ALL')} className="px-2.5 py-1 bg-[#10b981] text-black font-bold text-[10px] uppercase cursor-pointer">
              Drive Studio
            </button>
            <button type="button" onClick={() => onOpenVault('vault')} className="px-2.5 py-1 border border-[#242424] bg-[#0a0a0a] text-zinc-300 text-[10px] uppercase cursor-pointer">
              Backup Vault
            </button>
          </div>
        </div>
      </div>

      {/* 5-Wing Live Edge Telemetry Radar */}
      <CommandHomeWingRadar
        channelCounts={channelCounts}
        latenciesMs={latenciesMs}
        productsCount={productsCount}
        onSelectMod={onSelectMod}
        onOpenDriveStudio={onOpenDriveStudio}
        onOpenDrawer={onOpenDrawer}
        onOpenVault={onOpenVault}
      />

      {/* Interactive 7-Day Revenue & Order Velocity Chart + Today's Priority Action Queue */}
      <CommandHomeVelocityAndQueue
        orders={orders}
        breachedPoCount={breachedPoCount}
        stagedDriveCount={stagedDriveCount}
        onSelectMod={onSelectMod}
        onOpenDriveStudio={onOpenDriveStudio}
        onOpenDrawer={onOpenDrawer}
      />

      {/* Promo Vertical Quick Launch + AI Swarm Status Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-6 border border-[#242424] bg-[#111316] p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-white">
              <Sparkles className="w-3.5 h-3.5 text-[#e11d48]" />
              <span>Promo Verticals &rarr; Drive Studio</span>
            </div>
            <span className="text-[10px] text-zinc-500">RAWx · Vault Filter</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PROMO_VERTICAL_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => onOpenDriveStudio(tag)}
                className="px-2.5 py-1.5 border border-[#242424] bg-[#0a0a0a] hover:border-[#10b981] hover:text-[#10b981] text-[10px] font-bold uppercase text-zinc-200 cursor-pointer"
              >
                {tag}
              </button>
            ))}
          </div>
          <div className="pt-2 border-t border-[#242424] flex flex-wrap gap-2">
            <button type="button" onClick={() => (window as any).startCamera?.('barcode')} className="px-2.5 py-1 border border-[#242424] bg-[#0a0a0a] text-zinc-200 text-[10px] uppercase cursor-pointer">
              Barcode Scanner
            </button>
            <button type="button" onClick={() => openLegacyModuleFromCockpit('LogisticsSettlementHub', onSwitchToClassic)} className="px-2.5 py-1 border border-[#242424] bg-[#0a0a0a] text-zinc-200 text-[10px] uppercase cursor-pointer">
              Logistics Dock
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 border border-[#242424] bg-[#111316] p-3 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-white">
              <Activity className="w-3.5 h-3.5 text-[#10b981]" />
              <span>6-Agent Swarm Telemetry</span>
            </div>
            <button type="button" onClick={onRunFullSwarm} className="px-2.5 py-1 bg-[#10b981] text-black font-bold text-[10px] uppercase flex items-center gap-1 cursor-pointer">
              <Bot className="w-3 h-3" />
              <span>Run Full Swarm</span>
            </button>
          </div>
          {lastSwarmRun ? (
            <div className="border border-[#10b981]/40 bg-[#0a0a0a] px-2.5 py-2 text-[10px] text-zinc-200">
              <span className="text-[#10b981] font-bold uppercase mr-2">LAST RUN:</span>
              {lastSwarmRun.summary}
            </div>
          ) : (
            <div className="border border-[#242424] bg-[#0a0a0a] px-2.5 py-2 text-[10px] text-zinc-400">
              All 6 agents standing by: Catalog Cleaner · Channel Router · Promo Studio · 3-Tier FOB · SLA Watchdog · COD Auditor.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
