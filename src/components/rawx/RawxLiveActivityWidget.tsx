import React, { useMemo, useState } from 'react';
import { Activity, ExternalLink, Radio, Zap } from 'lucide-react';
import {
  RawxActivityEventType,
  simulateRandomRawxActivity,
  useRawxActivityFeed,
} from '../../engine/rawxActivityBus';
import { useBuilderStore } from '../../store/builderStore';

const EVENT_TYPE_OPTIONS: { id: 'ALL' | RawxActivityEventType; label: string }[] = [
  { id: 'ALL', label: 'All' },
  { id: 'STORY_VIEW', label: 'STORY_VIEW' },
  { id: 'REEL_SHUFFLE', label: 'REEL_SHUFFLE' },
  { id: 'SECTION_UPDATED', label: 'SECTION_UPDATED' },
  { id: 'SKU_PUSHED', label: 'SKU_PUSHED' },
  { id: 'THEME_PUBLISHED', label: 'THEME_PUBLISHED' },
  { id: 'LIVE_DOMAIN_OPENED', label: 'LIVE_DOMAIN_OPENED' },
];

function badgeStyleFor(type: RawxActivityEventType): string {
  switch (type) {
    case 'THEME_PUBLISHED':
      return 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30';
    case 'SKU_PUSHED':
      return 'bg-rose-500/10 text-rose-300 border-rose-500/30';
    case 'REEL_SHUFFLE':
      return 'bg-amber-400/10 text-amber-200 border-amber-400/30';
    case 'STORY_VIEW':
    case 'LIVE_DOMAIN_OPENED':
      return 'bg-sky-400/10 text-sky-300 border-sky-400/30';
    case 'SECTION_UPDATED':
    default:
      return 'bg-white/[0.06] text-zinc-300 border-white/[0.12]';
  }
}

interface RawxLiveActivityWidgetProps {
  compact?: boolean;
  maxRows?: number;
}

export const RawxLiveActivityWidget: React.FC<RawxLiveActivityWidgetProps> = ({
  compact = false,
  maxRows = 6,
}) => {
  const { state, dispatch } = useBuilderStore();
  const events = useRawxActivityFeed();
  const [filterType, setFilterType] = useState<'ALL' | RawxActivityEventType>('ALL');
  const bn = state.locale === 'bn';

  const visibleEvents = useMemo(() => {
    const filtered =
      filterType === 'ALL' ? events : events.filter((e) => e.type === filterType);
    return filtered.slice(0, maxRows);
  }, [events, filterType, maxRows]);

  const handleSimulate = () => {
    const created = simulateRandomRawxActivity();
    dispatch({
      type: 'SET_TOAST',
      payload: `RAWx Bus: ${created.type} · ${created.routeOrSku}`,
    });
  };

  return (
    <div className="group rounded-xl hh-section-shell overflow-hidden">
      {/* Header Bar */}
      <div className="px-4 py-3 hh-section-head flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="hh-status-dot bg-[#10b981]" aria-hidden="true" />
          <span className="w-7 h-7 rounded-lg bg-[#0d0d16] border border-white/[0.09] text-emerald-400/90 flex items-center justify-center shrink-0">
            <Activity className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-zinc-100 truncate">
                {bn ? 'RAWx লাইভ অ্যাক্টিভিটি' : 'RAWx Live Activity'}
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-400/90 tabular-nums shrink-0">
                <Radio className="w-3 h-3" />
                <span>{events.length}/200</span>
              </span>
            </div>
            {!compact && (
              <div className="text-[11px] font-mono text-zinc-500 truncate">
                BroadcastChannel(rawx_admin_bus) · rawx_activity_log_v2
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleSimulate}
            className="h-8 px-3 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Zap className="w-3 h-3" />
            <span>SIMULATE RAWx EVENT ⚡</span>
          </button>

          <button
            type="button"
            onClick={() =>
              dispatch({
                type: 'OPEN_LIVE_BROWSER',
                payload: { open: true, siteId: 'rawx_storefront' },
              })
            }
            title="Open Live RAWx Domain"
            aria-label="Open Live RAWx Domain"
            className="w-8 h-8 rounded-lg bg-[#0d0d16] hover:bg-white/[0.08] border border-white/[0.09] text-zinc-300 hover:text-zinc-100 flex items-center justify-center cursor-pointer transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Filter Strip */}
      {!compact && (
        <div className="px-4 py-2 border-b border-white/[0.07] bg-[#08080e] flex items-center gap-1 overflow-x-auto [scrollbar-width:none]">
          {EVENT_TYPE_OPTIONS.map((opt) => {
            const active = filterType === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilterType(opt.id)}
                className={`px-2 py-1 rounded-md text-[10px] font-mono whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-white/[0.12] text-zinc-100 font-semibold'
                    : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.04]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Real-Time Event Rows */}
      <div className="divide-y divide-white/[0.05] max-h-[340px] overflow-y-auto">
        {visibleEvents.map((evt) => (
          <div
            key={evt.id}
            className="px-4 py-2.5 hh-row-interactive hover:bg-white/[0.03] flex flex-wrap sm:flex-nowrap items-start justify-between gap-2.5"
          >
            <div className="min-w-0 space-y-1 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-1.5 py-0.5 rounded border text-[10px] font-mono font-semibold whitespace-nowrap ${badgeStyleFor(
                    evt.type
                  )}`}
                >
                  {evt.type}
                </span>
                <span className="text-xs font-medium text-zinc-100 truncate">
                  {evt.title}
                </span>
              </div>
              <div className="text-[11px] text-zinc-400 truncate">{evt.detail}</div>
            </div>

            <div className="text-left sm:text-right shrink-0 space-y-0.5 font-mono">
              <div className="text-[11px] text-zinc-200 truncate max-w-[200px]">
                {evt.routeOrSku}
              </div>
              <div className="text-[10px] text-zinc-500 tabular-nums">
                {evt.timeDisplay} · {evt.source === 'cross_tab' ? 'Cross-Tab' : evt.actor}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
