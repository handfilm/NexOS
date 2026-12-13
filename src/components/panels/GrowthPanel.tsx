import React, { useMemo } from 'react';
import { Megaphone, Zap } from 'lucide-react';
import {
  LOCKED_CORE_AD_SPEND,
  LOCKED_CORE_CAMPAIGNS,
  LOCKED_CORE_FUNNEL_EVENTS,
} from '../../data/lockedCodebaseCore';
import { useRealDataVault } from '../../engine/realDataVault';
import { useBuilderStore } from '../../store/builderStore';

export const GrowthPanel: React.FC = () => {
  const { state, executeSwarmDirective } = useBuilderStore();
  const vault = useRealDataVault();
  const bn = state.locale === 'bn';

  const adStats = useMemo(() => {
    const totalSpend = LOCKED_CORE_AD_SPEND.reduce((s, r) => s + r.spend_bdt, 0);
    const totalImpressions = LOCKED_CORE_AD_SPEND.reduce((s, r) => s + r.impressions, 0);
    const totalClicks = LOCKED_CORE_AD_SPEND.reduce((s, r) => s + r.clicks, 0);
    const totalPurchases = LOCKED_CORE_AD_SPEND.reduce((s, r) => s + r.purchases, 0);
    const totalAttributed = LOCKED_CORE_AD_SPEND.reduce((s, r) => s + r.attributed_revenue_bdt, 0);
    const ctrPct = totalImpressions > 0 ? Number(((totalClicks / totalImpressions) * 100).toFixed(2)) : 0;
    const roas = totalSpend > 0 ? Number((totalAttributed / totalSpend).toFixed(2)) : 0;
    return {
      totalSpend,
      totalImpressions,
      totalClicks,
      totalPurchases,
      totalAttributed,
      ctrPct,
      roas,
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black tracking-tight text-white">
            {bn ? 'গ্রোথ ও ক্যাম্পেইন লেজার' : 'Growth, Campaigns & Ad Spend'}
          </h1>
          <div className="text-xs font-mono text-zinc-400 mt-0.5">
            {LOCKED_CORE_CAMPAIGNS.length} {bn ? 'ক্যাম্পেইন' : 'campaigns'} ·{' '}
            {LOCKED_CORE_AD_SPEND.length} {bn ? 'দৈনিক অ্যাড রেকর্ড' : 'daily ad spend records'} ·{' '}
            {vault.stats.ordersCount} {bn ? 'মোট অর্ডার' : 'orders'}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            executeSwarmDirective(
              'bind_regional_markets',
              'Optimize storefront SKUs across active channels'
            );
          }}
          className="h-9 px-3.5 rounded-md bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Zap className="w-3.5 h-3.5" />
          <span>{bn ? 'AI দিয়ে SKU সিঙ্ক' : 'Sync SKUs to Feeds'}</span>
        </button>
      </div>

      {/* Real Codebase Ad Spend & Campaign KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-lg bg-[#09090e] border border-white/10 p-4">
          <div className="text-[11px] font-mono text-zinc-400">
            {bn ? 'মোট অ্যাড ব্যয়' : 'TOTAL AD SPEND'}
          </div>
          <div className="text-2xl font-black text-white tabular-nums mt-1">
            ৳{adStats.totalSpend.toLocaleString()}
          </div>
          <div className="text-[11px] font-mono text-zinc-400 mt-1">
            {adStats.totalImpressions.toLocaleString()} impressions · CTR {adStats.ctrPct}%
          </div>
        </div>

        <div className="rounded-lg bg-[#09090e] border border-white/10 p-4">
          <div className="text-[11px] font-mono text-zinc-400">
            {bn ? 'ট্র্যাকড ক্লিক ও পারচেজ' : 'TRACKED CLICKS & PURCHASES'}
          </div>
          <div className="text-2xl font-black text-white tabular-nums mt-1">
            {adStats.totalClicks.toLocaleString()} / {adStats.totalPurchases}
          </div>
          <div className="text-[11px] font-mono text-[#facc15] mt-1">
            {LOCKED_CORE_FUNNEL_EVENTS.length} recorded funnel events
          </div>
        </div>

        <div className="rounded-lg bg-[#09090e] border border-white/10 p-4">
          <div className="text-[11px] font-mono text-zinc-400">
            {bn ? 'অ্যাট্রিবিউটেড রেভিনিউ / ROAS' : 'ATTRIBUTED REVENUE / ROAS'}
          </div>
          <div className="text-2xl font-black text-[#10b981] tabular-nums mt-1">
            ৳{adStats.totalAttributed.toLocaleString()} ({adStats.roas}x)
          </div>
          <div className="text-[11px] font-mono text-zinc-400 mt-1">
            Store Orders GMV: ৳{vault.stats.totalGmvBdt.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Codebase Campaigns */}
      <div className="space-y-3">
        <div className="text-xs font-mono uppercase tracking-wider text-zinc-400">
          {bn ? 'কোডবেস ক্যাম্পেইনস' : 'Campaigns'} ({LOCKED_CORE_CAMPAIGNS.length})
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {LOCKED_CORE_CAMPAIGNS.map((camp) => (
            <div
              key={camp.id}
              className="rounded-lg border border-white/15 p-4 bg-[#09090e] space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-md bg-[#101018] border border-white/10 flex items-center justify-center text-[#facc15]">
                    <Megaphone className="w-4 h-4" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-white">{camp.name}</div>
                    <div className="text-[10px] font-mono text-zinc-400">
                      {camp.status || '—'} · {camp.timestamp.slice(0, 10)} · {camp.promoCode || 'No promo code'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-xs font-mono">
                <div>
                  <div className="text-[10px] text-zinc-500">RECIPIENTS</div>
                  <div className="text-white font-bold tabular-nums mt-0.5">
                    {camp.recipientCount.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-500">ORDERS</div>
                  <div className="text-[#facc15] font-bold tabular-nums mt-0.5">
                    {camp.attributedOrdersCount}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-500">REVENUE</div>
                  <div className="text-[#10b981] font-bold tabular-nums mt-0.5">
                    ৳{camp.attributedRevenue.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Daily Ad Spend Ledger */}
      <div className="rounded-lg border border-white/10 bg-[#09090e] overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 text-xs font-bold text-white">
          {bn ? 'দৈনিক অ্যাড স্পেন্ড লগ' : `Daily Ad Spend Records (${LOCKED_CORE_AD_SPEND.length})`}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse font-mono">
            <thead>
              <tr className="border-b border-white/10 bg-[#050507] text-[10px] text-zinc-400">
                <th className="py-2.5 px-4">DATE</th>
                <th className="py-2.5 px-3">CLIP / CAMPAIGN</th>
                <th className="py-2.5 px-3">CHANNEL</th>
                <th className="py-2.5 px-3 text-right">SPEND</th>
                <th className="py-2.5 px-3 text-right">IMPR.</th>
                <th className="py-2.5 px-3 text-right">CLICKS</th>
                <th className="py-2.5 px-4 text-right">ATTR. REV</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {LOCKED_CORE_AD_SPEND.map((row) => (
                <tr key={row.id} className="hover:bg-white/[0.03]">
                  <td className="py-2.5 px-4 text-zinc-300">{row.spend_date}</td>
                  <td className="py-2.5 px-3 text-white font-sans font-medium">{row.clip_title}</td>
                  <td className="py-2.5 px-3 text-[#facc15]">{row.channel}</td>
                  <td className="py-2.5 px-3 text-right text-zinc-200 tabular-nums">
                    ৳{row.spend_bdt.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-3 text-right text-zinc-400 tabular-nums">
                    {row.impressions.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-3 text-right text-zinc-400 tabular-nums">
                    {row.clicks.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-4 text-right text-[#10b981] font-bold tabular-nums">
                    ৳{row.attributed_revenue_bdt.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
