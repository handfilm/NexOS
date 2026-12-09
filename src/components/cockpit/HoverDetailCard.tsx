import React, { useState } from 'react';

export interface HoverSpecRow {
  label: string;
  value: string;
  highlight?: boolean;
}

export interface HoverCardAction {
  id: string;
  label: string;
  icon?: React.ReactNode;
  tone?: 'crimson' | 'lime' | 'neutral';
  onClick: (e: React.MouseEvent) => void;
}

export interface HoverDetailCardProps {
  aspect?: 'square' | 'portrait' | 'compact';
  accent?: 'crimson' | 'lime';
  topLeftBadge?: React.ReactNode;
  topRightBadge?: React.ReactNode;
  statusDot?: 'lime' | 'crimson' | 'amber' | 'zinc';
  imageUrl?: string;
  imageAlt?: string;
  emblem?: React.ReactNode;
  layer1Title: string;
  layer1Metric: string;
  layer1MetricSub?: string;
  overlayTitle?: string;
  overlaySubtitle?: string;
  specs?: HoverSpecRow[];
  tags?: string[];
  actions?: HoverCardAction[];
  selected?: boolean;
  onCardClick?: () => void;
  children?: React.ReactNode;
  className?: string;
}

export const HoverDetailCard: React.FC<HoverDetailCardProps> = ({
  aspect = 'square',
  accent = 'lime',
  topLeftBadge,
  topRightBadge,
  statusDot,
  imageUrl,
  imageAlt = '',
  emblem,
  layer1Title,
  layer1Metric,
  layer1MetricSub,
  overlayTitle,
  overlaySubtitle,
  specs = [],
  tags = [],
  actions = [],
  selected = false,
  onCardClick,
  children,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [tapExpanded, setTapExpanded] = useState(false);

  const aspectClass =
    aspect === 'portrait'
      ? 'aspect-[4/5]'
      : aspect === 'compact'
        ? 'min-h-[144px]'
        : 'aspect-square';

  const borderAccentClass =
    accent === 'crimson' ? 'border-[#e11d48]' : 'border-[#10b981]';

  const dotClass =
    statusDot === 'crimson'
      ? 'bg-[#e11d48]'
      : statusDot === 'lime'
        ? 'bg-[#10b981]'
        : statusDot === 'amber'
          ? 'bg-amber-400'
          : 'bg-zinc-500';

  const handleContainerClick = () => {
    if (onCardClick) {
      onCardClick();
      return;
    }
    setTapExpanded((prev) => !prev);
  };

  return (
    <div
      onClick={handleContainerClick}
      onMouseLeave={() => setTapExpanded(false)}
      className={`group relative overflow-hidden bg-[#121212] border transition-colors select-none cursor-pointer ${aspectClass} ${
        selected
          ? 'border-[#e11d48] ring-1 ring-[#e11d48]'
          : 'border-[#242424] hover:border-[#3a3a3a]'
      } ${className}`}
    >
      {/* ── LAYER 1: Default Minimal Icon / 4:5 Photo + 1 Telemetry Metric ── */}
      {imageUrl && !imgFailed ? (
        <img
          src={imageUrl}
          alt={imageAlt || layer1Title}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-[#161616] to-[#0a0a0a]">
          {emblem}
        </div>
      )}

      {/* Subtle dark gradient scrim at top & bottom for legibility */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-transparent to-[#0a0a0a]/60 pointer-events-none" />

      {/* Top Strip: Status Dot / Badges */}
      <div className="relative z-10 flex items-center justify-between gap-1.5 p-2.5">
        <div className="flex items-center gap-1.5 min-w-0">
          {statusDot && (
            <span className={`w-2 h-2 shrink-0 ${dotClass}`} aria-hidden="true" />
          )}
          {topLeftBadge}
        </div>
        {topRightBadge && <div className="shrink-0">{topRightBadge}</div>}
      </div>

      {/* Bottom Strip: 2-3 Word Label + Single Live Metric */}
      <div className="absolute inset-x-0 bottom-0 z-10 p-3 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-100 truncate">
            {layer1Title}
          </div>
          {layer1MetricSub && (
            <div className="font-mono text-[10px] text-zinc-400 truncate mt-0.5 tabular-nums">
              {layer1MetricSub}
            </div>
          )}
        </div>
        <div className="font-mono text-xs font-bold text-white tabular-nums whitespace-nowrap shrink-0">
          {layer1Metric}
        </div>
      </div>

      {/* ── LAYER 2: Mouse-Over Hover / Mobile Tap High-Contrast HUD Overlay ── */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`absolute inset-0 z-20 bg-[#0a0a0a]/95 border-2 ${borderAccentClass} p-3 flex flex-col justify-between transition-opacity duration-150 ${
          tapExpanded
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto'
        }`}
      >
        <div className="min-h-0 overflow-y-auto scrollbar-none space-y-2">
          <div className="flex items-start justify-between gap-2 border-b border-[#242424] pb-1.5">
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-white truncate">
                {overlayTitle || layer1Title}
              </div>
              {overlaySubtitle && (
                <div className="font-mono text-[10px] text-zinc-400 truncate">
                  {overlaySubtitle}
                </div>
              )}
            </div>
            {tapExpanded && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setTapExpanded(false);
                }}
                className="text-[10px] font-mono text-zinc-400 hover:text-white px-1 border border-[#242424]"
              >
                ESC
              </button>
            )}
          </div>

          {specs.length > 0 && (
            <div className="space-y-1">
              {specs.map((row, idx) => (
                <div
                  key={`${row.label}-${idx}`}
                  className="flex items-center justify-between gap-2 text-[10px] font-mono"
                >
                  <span className="text-zinc-500 uppercase truncate">{row.label}</span>
                  <span
                    className={`truncate tabular-nums font-medium ${
                      row.highlight ? 'text-[#10b981]' : 'text-zinc-200'
                    }`}
                  >
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          )}

          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {tags.slice(0, 4).map((t) => (
                <span
                  key={t}
                  className="px-1.5 py-0.5 text-[9px] font-mono uppercase bg-[#121212] border border-[#242424] text-zinc-300 whitespace-nowrap"
                >
                  {t}
                </span>
              ))}
            </div>
          )}

          {children}
        </div>

        {actions.length > 0 && (
          <div className="pt-2 border-t border-[#242424] grid grid-cols-2 gap-1.5 shrink-0">
            {actions.map((act) => {
              const btnTone =
                act.tone === 'crimson'
                  ? 'bg-[#e11d48] hover:bg-[#be123c] text-white border-[#e11d48]'
                  : act.tone === 'lime'
                    ? 'bg-[#10b981] hover:bg-[#059669] text-black font-bold border-[#10b981]'
                    : 'bg-[#121212] hover:bg-[#1e1e1e] text-zinc-200 border-[#242424]';
              return (
                <button
                  key={act.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    act.onClick(e);
                  }}
                  className={`flex items-center justify-center gap-1 px-2 py-1.5 border text-[10px] font-mono uppercase tracking-wider whitespace-nowrap transition-colors cursor-pointer ${btnTone}`}
                >
                  {act.icon}
                  <span className="truncate">{act.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
