import React from 'react';
import { BarChart3, Monitor, Smartphone, Tablet } from 'lucide-react';
import { useBuilderStore } from '../../store/builderStore';
import { getShellTokens } from '../layout/themeTokens';

export const AnalyticsPanel: React.FC = () => {
  const { state } = useBuilderStore();
  const t = getShellTokens(state.osVisualMode);
  const { analytics } = state;

  return (
    <div className="space-y-5">
      <div>
        <h1 className={`text-xl font-bold tracking-tight ${t.textPrimary}`}>Analytics</h1>
        <div className={`text-xs font-mono mt-0.5 ${t.textMuted}`}>
          Conversion Funnel · Viewport Share · Storefront Section Engagement
        </div>
      </div>

      {/* Top Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`p-4 rounded-lg border ${t.border} ${t.surfaceBg}`}>
          <div className={`text-[11px] font-mono ${t.textMuted}`}>30d Net Revenue</div>
          <div className={`text-2xl font-bold tabular-nums mt-1 ${t.textPrimary}`}>
            ৳{analytics.revenue30dBdt.toLocaleString()}
          </div>
        </div>
        <div className={`p-4 rounded-lg border ${t.border} ${t.surfaceBg}`}>
          <div className={`text-[11px] font-mono ${t.textMuted}`}>Sessions</div>
          <div className={`text-2xl font-bold tabular-nums mt-1 ${t.textPrimary}`}>
            {analytics.sessions30d.toLocaleString()}
          </div>
        </div>
        <div className={`p-4 rounded-lg border ${t.border} ${t.surfaceBg}`}>
          <div className={`text-[11px] font-mono ${t.textMuted}`}>Conversion Rate</div>
          <div className="text-2xl font-bold tabular-nums mt-1 text-[#10b981]">
            {analytics.conversionRatePct}%
          </div>
        </div>
        <div className={`p-4 rounded-lg border ${t.border} ${t.surfaceBg}`}>
          <div className={`text-[11px] font-mono ${t.textMuted}`}>Avg Order Value</div>
          <div className={`text-2xl font-bold tabular-nums mt-1 ${t.textPrimary}`}>
            ৳{analytics.avgOrderValueBdt.toLocaleString()}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Funnel */}
        <div className={`lg:col-span-6 p-4 rounded-lg border ${t.border} ${t.surfaceBg} space-y-4`}>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#e11d48]" />
            <span className={`text-xs font-bold ${t.textPrimary}`}>Storefront Conversion Funnel</span>
          </div>

          <div className="space-y-3">
            {analytics.funnelSteps.map((step) => (
              <div key={step.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className={t.textSecondary}>{step.label}</span>
                  <span className={`font-mono font-bold tabular-nums ${t.textPrimary}`}>
                    {step.sessions.toLocaleString()} · {step.pct}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#e11d48] rounded-full"
                    style={{ width: `${Math.max(4, step.pct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Viewport Share & Section Engagement */}
        <div className={`lg:col-span-6 p-4 rounded-lg border ${t.border} ${t.surfaceBg} space-y-5`}>
          <div>
            <div className={`text-xs font-bold mb-3 ${t.textPrimary}`}>Viewport Telemetry</div>
            <div className="grid grid-cols-3 gap-3">
              <div className={`p-3 rounded-md border ${t.border} ${t.surfaceElevatedBg}`}>
                <div className={`flex items-center gap-1.5 text-[11px] font-mono ${t.textMuted}`}>
                  <Smartphone className="w-3.5 h-3.5 text-[#e11d48]" /> Mobile
                </div>
                <div className={`text-lg font-bold tabular-nums mt-1 ${t.textPrimary}`}>
                  {analytics.viewportShare.mobile}%
                </div>
              </div>
              <div className={`p-3 rounded-md border ${t.border} ${t.surfaceElevatedBg}`}>
                <div className={`flex items-center gap-1.5 text-[11px] font-mono ${t.textMuted}`}>
                  <Monitor className="w-3.5 h-3.5 text-[#facc15]" /> Desktop
                </div>
                <div className={`text-lg font-bold tabular-nums mt-1 ${t.textPrimary}`}>
                  {analytics.viewportShare.desktop}%
                </div>
              </div>
              <div className={`p-3 rounded-md border ${t.border} ${t.surfaceElevatedBg}`}>
                <div className={`flex items-center gap-1.5 text-[11px] font-mono ${t.textMuted}`}>
                  <Tablet className="w-3.5 h-3.5 text-[#38bdf8]" /> Tablet
                </div>
                <div className={`text-lg font-bold tabular-nums mt-1 ${t.textPrimary}`}>
                  {analytics.viewportShare.tablet}%
                </div>
              </div>
            </div>
          </div>

          <div>
            <div className={`text-xs font-bold mb-2 ${t.textPrimary}`}>Section Engagement</div>
            <div className="divide-y divide-white/5 text-xs">
              {analytics.sectionEngagement.map((sec) => (
                <div key={sec.sectionName} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className={`font-semibold truncate ${t.textPrimary}`}>{sec.sectionName}</div>
                    <div className={`text-[11px] font-mono ${t.textMuted}`}>{sec.category}</div>
                  </div>
                  <div className="flex items-center gap-4 font-mono tabular-nums shrink-0">
                    <span className={t.textSecondary}>{sec.dwellSec}s dwell</span>
                    <span className="text-[#10b981] font-bold">{sec.ctrPct}% CTR</span>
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
