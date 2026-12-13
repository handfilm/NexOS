import React, { useMemo } from 'react';
import { BarChart3, Monitor, Smartphone, Tablet } from 'lucide-react';
import { LOCKED_CODEBASE_CORE } from '../../data/lockedCodebaseCore';
import { useRealDataVault } from '../../engine/realDataVault';
import { tr, trFunnelLabel } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { getShellTokens } from '../layout/themeTokens';

export const AnalyticsPanel: React.FC = () => {
  const { state } = useBuilderStore();
  const scale = useRealDataVault();
  const locale = state.locale;
  const bn = locale === 'bn';
  const t = getShellTokens(state.osVisualMode);
  const { analytics } = state;

  const channelMix = useMemo(() => {
    const map: Record<string, { orders: number; bdt: number }> = {};
    scale.orders.forEach((o) => {
      const ch = o.source || o.channel || 'Direct';
      if (!map[ch]) map[ch] = { orders: 0, bdt: 0 };
      map[ch].orders += 1;
      map[ch].bdt += o.totalBdt;
    });
    return Object.entries(map)
      .sort((a, b) => b[1].bdt - a[1].bdt)
      .map(([channel, data]) => ({
        channel,
        orders: data.orders,
        bdt: data.bdt,
        pct: scale.stats.totalGmvBdt > 0 ? Math.round((data.bdt / scale.stats.totalGmvBdt) * 100) : 0,
      }));
  }, [scale.orders, scale.stats.totalGmvBdt]);

  const orderStatusBreakdown = useMemo(() => {
    const paid = scale.orders.filter((o) => (o.paymentStatus || '').toLowerCase() === 'paid').length;
    const unpaid = scale.orders.filter((o) => (o.paymentStatus || '').toLowerCase() !== 'paid').length;
    const completed = scale.orders.filter(
      (o) => (o.status || '').toLowerCase() === 'completed' || (o.fulfillmentStatus || '').toLowerCase() === 'delivered' || (o.fulfillmentStatus || '').toLowerCase() === 'fulfilled'
    ).length;
    const open = scale.orders.length - completed;
    return { paid, unpaid, completed, open };
  }, [scale.orders]);

  const adSummary = useMemo(() => {
    const rows = LOCKED_CODEBASE_CORE.adSpend;
    return {
      spendBdt: rows.reduce((s, r) => s + r.spend_bdt, 0),
      impressions: rows.reduce((s, r) => s + r.impressions, 0),
      clicks: rows.reduce((s, r) => s + r.clicks, 0),
      purchases: rows.reduce((s, r) => s + r.purchases, 0),
      attributedBdt: rows.reduce((s, r) => s + r.attributed_revenue_bdt, 0),
      daysCount: rows.length,
    };
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2.5">
        <span className="hh-status-dot bg-[#10b981]" aria-hidden="true" />
        <div>
          <h1 className={`text-xl font-bold tracking-tight ${t.textPrimary}`}>
            {tr(locale, 'analyticsTitle')}
          </h1>
          <div className={`text-xs font-mono mt-0.5 tabular-nums ${t.textMuted}`}>
            {scale.stats.customersCount.toLocaleString()} CUST · {scale.stats.suppliersCount.toLocaleString()} SUP · {scale.stats.ordersCount} ORD · {scale.stats.productsCount} SKUs
          </div>
        </div>
      </div>

      {/* Real-time Computed Top Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="group p-4 rounded-lg hh-kpi-card">
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[11px] font-mono uppercase tracking-wider ${t.textMuted}`}>
              {bn ? 'লাইভ অর্ডার GMV' : 'ORDER GMV'}
            </span>
            <span className="hh-status-dot bg-[#e11d48]" aria-hidden="true" />
          </div>
          <div className={`text-2xl font-bold tabular-nums mt-1.5 ${t.textPrimary}`}>
            ৳{scale.stats.totalGmvBdt.toLocaleString()}
          </div>
          <div className="hh-reveal-grid">
            <div className="hh-reveal-inner pt-2 mt-2 border-t border-white/[0.06] text-[10px] font-mono text-zinc-500 tabular-nums">
              Across {scale.orders.length} codebase orders
            </div>
          </div>
        </div>
        <div className="group p-4 rounded-lg hh-kpi-card">
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[11px] font-mono uppercase tracking-wider ${t.textMuted}`}>
              {bn ? 'গড় অর্ডার মূল্য (AOV)' : 'COMPUTED AOV'}
            </span>
            <span className="hh-status-dot bg-zinc-400" aria-hidden="true" />
          </div>
          <div className={`text-2xl font-bold tabular-nums mt-1.5 ${t.textPrimary}`}>
            ৳{scale.stats.avgOrderValueBdt.toLocaleString()}
          </div>
          <div className="hh-reveal-grid">
            <div className="hh-reveal-inner pt-2 mt-2 border-t border-white/[0.06] text-[10px] font-mono text-zinc-500 tabular-nums">
              {orderStatusBreakdown.paid} paid · {orderStatusBreakdown.unpaid} unpaid
            </div>
          </div>
        </div>
        <div className="group p-4 rounded-lg hh-kpi-card">
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[11px] font-mono uppercase tracking-wider ${t.textMuted}`}>
              {bn ? '৫+ রিপিট বায়ার রেট' : 'REPEAT 5+ COHORT RATE'}
            </span>
            <span className="hh-status-dot bg-[#10b981]" aria-hidden="true" />
          </div>
          <div className="text-2xl font-bold tabular-nums mt-1.5 text-[#10b981]">
            {scale.stats.repeatRatePct}%
          </div>
          <div className="hh-reveal-grid">
            <div className="hh-reveal-inner pt-2 mt-2 border-t border-white/[0.06] text-[10px] font-mono text-zinc-500 tabular-nums">
              {scale.stats.repeatCustomersCount.toLocaleString()} repeat buyers
            </div>
          </div>
        </div>
        <div className="group p-4 rounded-lg hh-kpi-card">
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[11px] font-mono uppercase tracking-wider ${t.textMuted}`}>
              {bn ? 'গ্রাহক সঞ্চিত LTV' : 'CUSTOMER LIFETIME LTV'}
            </span>
            <span className="hh-status-dot bg-[#facc15]" aria-hidden="true" />
          </div>
          <div className="text-2xl font-bold tabular-nums mt-1.5 text-[#facc15]">
            ৳{Math.round(scale.stats.totalCustomerLtvBdt / 1000000).toLocaleString()}M
          </div>
          <div className="hh-reveal-grid">
            <div className="hh-reveal-inner pt-2 mt-2 border-t border-white/[0.06] text-[10px] font-mono text-zinc-500 tabular-nums">
              {scale.stats.customersCount.toLocaleString()} CRM profiles
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Live Order Channel GMV & Funnel */}
        <div className="group lg:col-span-6 rounded-lg hh-section-shell overflow-hidden">
          <div className="px-4 py-3 hh-section-head flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="hh-status-dot bg-[#e11d48]" aria-hidden="true" />
              <BarChart3 className="w-4 h-4 text-zinc-400 shrink-0" />
              <span className={`text-xs font-bold tracking-tight ${t.textPrimary} truncate`}>
                {bn ? 'অর্ডার চ্যানেল ব্রেকডাউন' : 'Order Source Revenue Split'}
              </span>
            </div>
            <span className="hh-hover-fade text-[10px] font-mono text-zinc-500 tabular-nums shrink-0">
              {channelMix.length} channels
            </span>
          </div>

          <div className="p-4 space-y-4">
            <div className="space-y-3">
              {channelMix.length === 0 && (
                <div className="p-3 rounded bg-[#050507] border border-white/[0.09] text-xs font-mono text-zinc-500">
                  0 orders recorded.
                </div>
              )}
              {channelMix.map((row) => (
                <div key={row.channel} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className={t.textSecondary}>{row.channel} ({row.orders} ORD)</span>
                    <span className={`font-mono font-bold tabular-nums ${t.textPrimary}`}>
                      ৳{row.bdt.toLocaleString()} · {row.pct}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                    <div
                      className="h-full bg-[#e11d48] rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      style={{ width: `${Math.max(4, row.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
              {analytics.funnelSteps.map((step) => (
                <div key={step.label} className="flex items-center justify-between text-xs">
                  <span className={t.textSecondary}>{trFunnelLabel(locale, step.label)}</span>
                  <span className={`font-mono font-bold tabular-nums ${t.textPrimary}`}>
                    {step.sessions.toLocaleString()} · {step.pct}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Order Fulfillment Ledger & Codebase Funnel Events */}
        <div className="group lg:col-span-6 rounded-lg hh-section-shell overflow-hidden">
          <div className="px-4 py-3 hh-section-head flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="hh-status-dot bg-[#facc15]" aria-hidden="true" />
              <span className={`text-xs font-bold tracking-tight ${t.textPrimary} truncate`}>
                {bn ? 'অর্ডার স্ট্যাটাস ও অ্যাড স্পেন্ড' : 'Order Settlement & Ad Spend Summary'}
              </span>
            </div>
            <span className="hh-hover-fade text-[10px] font-mono text-zinc-500 tabular-nums shrink-0">
              {adSummary.daysCount}D ledger
            </span>
          </div>

          <div className="p-4 space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-md border border-white/[0.09] bg-[#0d0d16]">
                <div className={`text-[11px] font-mono ${t.textMuted}`}>OPEN</div>
                <div className={`text-lg font-bold tabular-nums mt-1 ${t.textPrimary}`}>
                  {orderStatusBreakdown.open}
                </div>
              </div>
              <div className="p-3 rounded-md border border-white/[0.09] bg-[#0d0d16]">
                <div className={`text-[11px] font-mono ${t.textMuted}`}>COMPLETED</div>
                <div className="text-lg font-bold tabular-nums mt-1 text-[#10b981]">
                  {orderStatusBreakdown.completed}
                </div>
              </div>
              <div className="p-3 rounded-md border border-white/[0.09] bg-[#0d0d16]">
                <div className={`text-[11px] font-mono ${t.textMuted}`}>PAID / UNPAID</div>
                <div className={`text-lg font-bold tabular-nums mt-1 ${t.textPrimary}`}>
                  {orderStatusBreakdown.paid} / {orderStatusBreakdown.unpaid}
                </div>
              </div>
              <div className="p-3 rounded-md border border-white/[0.09] bg-[#0d0d16]">
                <div className={`text-[11px] font-mono ${t.textMuted}`}>AD SPEND ({adSummary.daysCount}D)</div>
                <div className="text-lg font-bold tabular-nums mt-1 text-[#facc15]">
                  ৳{adSummary.spendBdt.toLocaleString()}
                </div>
              </div>
            </div>

            <div>
              <div className={`text-[11px] font-mono uppercase tracking-wider mb-2 ${t.textMuted}`}>
                {bn ? 'কোডবেস ফানেল ইভেন্টস ও ক্যাম্পেইন' : 'Recorded Funnel Events & Campaigns'}
              </div>
              <div className="divide-y divide-white/[0.05] text-xs">
                {LOCKED_CODEBASE_CORE.funnelEvents.map((ev) => (
                  <div key={ev.id} className="py-2 flex items-center justify-between gap-2 hh-row-interactive hover:bg-white/[0.025] px-1 rounded">
                    <div className="min-w-0">
                      <div className={`font-semibold truncate ${t.textPrimary}`}>{ev.clip_title}</div>
                      <div className={`text-[11px] font-mono ${t.textMuted}`}>
                        {ev.event_type} · {ev.subdomain} · {ev.created_at.slice(0, 10)}
                      </div>
                    </div>
                    <div className="font-mono tabular-nums shrink-0 text-[#10b981] font-bold">
                      {ev.revenue_bdt > 0 ? `৳${ev.revenue_bdt.toLocaleString()}` : '—'}
                    </div>
                  </div>
                ))}
                {LOCKED_CODEBASE_CORE.campaigns.map((camp) => (
                  <div key={camp.id} className="py-2 flex items-center justify-between gap-2 hh-row-interactive hover:bg-white/[0.025] px-1 rounded">
                    <div className="min-w-0">
                      <div className={`font-semibold truncate ${t.textPrimary}`}>{camp.name}</div>
                      <div className={`text-[11px] font-mono ${t.textMuted}`}>
                        {camp.status || '—'} · {camp.recipientCount} recipients · {camp.promoCode || 'No promo'}
                      </div>
                    </div>
                    <div className="font-mono tabular-nums shrink-0 text-[#facc15] font-bold">
                      ৳{camp.attributedRevenue.toLocaleString()} ({camp.attributedOrdersCount} ord)
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
