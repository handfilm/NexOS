import React from 'react';
import { RefreshCw } from 'lucide-react';

export interface ViewSwitcherButton {
  id: string;
  label: string;
  icon: React.ReactNode;
  active: boolean;
  onClick: () => void;
}

export interface CockpitCommandStripProps {
  icon: React.ReactNode;
  title: string;
  countText: string;
  accent?: 'crimson' | 'lime';
  viewSwitchers?: ViewSwitcherButton[];
  primaryAction?: {
    label: string;
    icon?: React.ReactNode;
    onClick: () => void;
    tone?: 'crimson' | 'lime' | 'neutral';
    disabled?: boolean;
  };
  secondaryAction?: {
    label: string;
    icon?: React.ReactNode;
    onClick: () => void;
  };
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export const CockpitCommandStrip: React.FC<CockpitCommandStripProps> = ({
  icon,
  title,
  countText,
  accent = 'lime',
  viewSwitchers = [],
  primaryAction,
  secondaryAction,
  onRefresh,
  isRefreshing = false,
}) => {
  const pillColor =
    accent === 'crimson'
      ? 'border-[#e11d48]/50 text-[#e11d48] bg-[#e11d48]/10'
      : 'border-[#10b981]/50 text-[#10b981] bg-[#10b981]/10';

  const primaryToneClass =
    primaryAction?.tone === 'crimson'
      ? 'bg-[#e11d48] hover:bg-[#be123c] text-white border-[#e11d48]'
      : primaryAction?.tone === 'neutral'
        ? 'bg-[#121212] hover:bg-[#1b1b1b] text-zinc-100 border-[#242424]'
        : 'bg-[#10b981] hover:bg-[#059669] text-black font-bold border-[#10b981]';

  return (
    <header className="h-[44px] min-h-[44px] max-h-[44px] w-full bg-[#0a0a0a] border-b border-[#242424] px-3 sm:px-4 flex items-center justify-between gap-2 shrink-0">
      {/* Left: [Module Icon] [UPPERCASE TITLE] [Live Count Pill] */}
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-zinc-300 shrink-0 flex items-center">{icon}</span>
        <h1 className="text-xs font-bold uppercase tracking-[0.12em] text-zinc-100 truncate whitespace-nowrap">
          {title}
        </h1>
        <span
          className={`px-1.5 py-0.5 border text-[10px] font-mono font-bold uppercase tracking-wider tabular-nums whitespace-nowrap shrink-0 ${pillColor}`}
        >
          {countText}
        </span>
      </div>

      {/* Right: [Icon-Only View Switchers + Primary Action] */}
      <div className="flex items-center gap-1.5 shrink-0">
        {viewSwitchers.length > 0 && (
          <div className="flex items-center border border-[#242424] bg-[#121212]">
            {viewSwitchers.map((vs) => (
              <button
                key={vs.id}
                type="button"
                title={vs.label}
                aria-label={vs.label}
                onClick={vs.onClick}
                className={`h-7 w-7 flex items-center justify-center transition-colors cursor-pointer ${
                  vs.active
                    ? 'bg-[#e11d48] text-white'
                    : 'text-zinc-400 hover:text-white hover:bg-[#1a1a1a]'
                }`}
              >
                {vs.icon}
              </button>
            ))}
          </div>
        )}

        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            title="Refresh Module Data"
            aria-label="Refresh Module Data"
            className="h-7 w-7 flex items-center justify-center border border-[#242424] bg-[#121212] text-zinc-400 hover:text-white hover:border-zinc-600 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#10b981]' : ''}`} />
          </button>
        )}

        {secondaryAction && (
          <button
            type="button"
            onClick={secondaryAction.onClick}
            className="hidden sm:inline-flex h-7 items-center gap-1.5 px-2.5 border border-[#242424] bg-[#121212] hover:bg-[#1a1a1a] text-[10px] font-mono uppercase tracking-wider text-zinc-200 whitespace-nowrap cursor-pointer"
          >
            {secondaryAction.icon}
            <span>{secondaryAction.label}</span>
          </button>
        )}

        {primaryAction && (
          <button
            type="button"
            disabled={primaryAction.disabled}
            onClick={primaryAction.onClick}
            className={`h-7 inline-flex items-center gap-1.5 px-2.5 border text-[10px] font-mono uppercase tracking-wider whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50 ${primaryToneClass}`}
          >
            {primaryAction.icon}
            <span>{primaryAction.label}</span>
          </button>
        )}
      </div>
    </header>
  );
};
