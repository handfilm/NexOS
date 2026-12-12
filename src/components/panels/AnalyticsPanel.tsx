import React, { useMemo } from 'react';
import { BarChart3, Monitor, Smartphone, Tablet } from 'lucide-react';
import { useRealDataVault } from '../../engine/realDataVault';
import { tr, trFunnelLabel, trViewport } from '../../i18n/translations';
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
      if (!map[o.channel]) map[o.channel] = { orders: 0, bdt: 0 };
      map[o.channel].orders += 1;
      map[o.channel].bdt += o.totalBdt;
    });
    return Object.entries(map).map(([channel, data]) => ({
      channel,
      orders: data.orders,
      bdt: data.bdt,
      pct: scale.stats.totalGmvBdt > 0 ? Math.round((data.bdt / scale.stats.totalGmvBdt) * 100) : 0,
    }));
  }, [scale.orders, scale.stats.totalGmvBdt]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className={`text-xl font-bold tracking-tight ${t.textPrimary}`}>
          {tr(locale, 'analyticsTitle')}
        </h1>
        <div className={`text-xs font-mono mt-0.5 ${t.textMuted}`}>
          {scale.stats.customersCount.toLocaleString()} CUST · {scale.stats.suppliersCount.toLocaleString()} SUP · {scale.stats.ordersCount} ORD · Live IndexedDB Cohort
        </div>
      </div>

      {/* Real-time Computed Top Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`p-4 rounded-lg border ${t.border} ${t.surfaceBg}`}>
          <div className={`text-[11px] font-mono ${t.textMuted}`}>
            {bn ? 'লাইভ অর্ডার GMV' : 'LIVE ORDER GMV'}
          </div>
          <div className={`text-2xl font-bold tabular-nums mt-1 ${t.textPrimary}`}>
            ৳{scale.stats.totalGmvBdt.toLocaleString()}
          </div>
        </div>
        <div className={`p-4 rounded-lg border ${t.border} ${t.surfaceBg}`}>
          <div className={`text-[11px] font-mono ${t.textMuted}`}>
            {bn ? 'গড় অর্ডার মূল্য (AOV)' : 'COMPUTED AOV'}
          </div>
          <div className={`text-2xl font-bold tabular-nums mt-1 ${t.textPrimary}`}>
            ৳{scale.stats.avgOrderValueBdt.toLocaleString()}
          </div>
        </div>
        <div className={`p-4 rounded-lg border ${t.border} ${t.surfaceBg}`}>
          <div className={`text-[11px] font-mono ${t.textMuted}`}>
            {bn ? '৫+ রিপিট বায়ার রেট' : 'REPEAT 5+ COHORT RATE'}
          </div>
          <div className="text-2xl font-bold tabular-nums mt-1 text-[#10b981]">
            {scale.stats.repeatRatePct}%
          </div>
        </div>
        <div className={`p-4 rounded-lg border ${t.border} ${t.surfaceBg}`}>
          <div className={`text-[11px] font-mono ${t.textMuted}`}>
            {bn ? 'গ্রাহক সঞ্চিত LTV' : 'CUSTOMER LIFETIME LTV'}
          </div>
          <div className={`text-2xl font-bold tabular-nums mt-1 text-[#facc15]`}>
            ৳{Math.round(scale.stats.totalCustomerLtvBdt / 1000000).toLocaleString()}M
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Live Order Channel GMV & Funnel */}
        <div className={`lg:col-span-6 p-4 rounded-lg border ${t.border} ${t.surfaceBg} space-y-4`}>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#e11d48]" />
            <span className={`text-xs font-bold ${t.textPrimary}`}>
              {bn ? 'লাইভ অর্ডার চ্যানেল ব্রেকডাউন' : 'Live Channel Revenue Split'}
            </span>
          </div>

          <div className="space-y-3">
            {channelMix.length === 0 && (
              <div className="p-3 rounded bg-[#050507] border border-white/10 text-xs font-mono text-zinc-500">
                0 orders in IndexedDB vault. Import or pull orders to inspect live channel mix.
              </div>
            )}
            {channelMix.map((row) => (
              <div key={row.channel} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className={t.textSecondary}>{row.channel} ({row.orders} ORD)</span>
                  <span className={`font-mono font-bold tabular-nums ${t.textPrimary}`}>
                    ৳{row.bdt.toLocaleString()} · {row.pct}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#e11d48] rounded-full"
                    style={{ width: `${Math.max(4, row.pct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-white/10 space-y-2.5">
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

        {/* Viewport Share & Section Engagement */}
        <div className={`lg:col-span-6 p-4 rounded-lg border ${t.border} ${t.surfaceBg} space-y-5`}>
          <div>
            <div className={`text-xs font-bold mb-3 ${t.textPrimary}`}>{tr(locale, 'viewportTelemetryTitle')}</div>
            <div className="grid grid-cols-3 gap-3">
              <div className={`p-3 rounded-md border ${t.border} ${t.surfaceElevatedBg}`}>
                <div className={`flex items-center gap-1.5 text-[11px] font-mono ${t.textMuted}`}>
                  <Smartphone className="w-3.5 h-3.5 text-[#e11d48]" /> {trViewport(locale, 'Mobile')}
                </div>
                <div className={`text-lg font-bold tabular-nums mt-1 ${t.textPrimary}`}>
                  {analytics.viewportShare.mobile}%
                </div>
              </div>
              <div className={`p-3 rounded-md border ${t.border} ${t.surfaceElevatedBg}`}>
                <div className={`flex items-center gap-1.5 text-[11px] font-mono ${t.textMuted}`}>
                  <Monitor className="w-3.5 h-3.5 text-[#facc15]" /> {trViewport(locale, 'Desktop')}
                </div>
                <div className={`text-lg font-bold tabular-nums mt-1 ${t.textPrimary}`}>
                  {analytics.viewportShare.desktop}%
                </div>
              </div>
              <div className={`p-3 rounded-md border ${t.border} ${t.surfaceElevatedBg}`}>
                <div className={`flex items-center gap-1.5 text-[11px] font-mono ${t.textMuted}`}>
                  <Tablet className="w-3.5 h-3.5 text-[#38bdf8]" /> {trViewport(locale, 'Tablet')}
                </div>
                <div className={`text-lg font-bold tabular-nums mt-1 ${t.textPrimary}`}>
                  {analytics.viewportShare.tablet}%
                </div>
              </div>
            </div>
          </div>

          <div>
            <div className={`text-xs font-bold mb-2 ${t.textPrimary}`}>{tr(locale, 'sectionEngagementTitle')}</div>
            <div className="divide-y divide-white/5 text-xs">
              {analytics.sectionEngagement.map((sec) => (
                <div key={sec.sectionName} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className={`font-semibold truncate ${t.textPrimary}`}>{sec.sectionName}</div>
                    <div className={`text-[11px] font-mono ${t.textMuted}`}>{sec.category}</div>
                  </div>
                  <div className="flex items-center gap-4 font-mono tabular-nums shrink-0">
                    <span className={t.textSecondary}>{sec.dwellSec}{tr(locale, 'dwellSuffix')}</span>
                    <span className="text-[#10b981] font-bold">{sec.ctrPct}{tr(locale, 'ctrSuffix')}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
