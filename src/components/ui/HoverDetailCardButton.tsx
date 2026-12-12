import React, { useState } from 'react';

interface HoverDetailCardButtonProps {
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  title: string;
  subtitle?: string;
  kicker?: string;
  meta?: string;
  active?: boolean;
  side?: 'top' | 'bottom';
  align?: 'left' | 'center' | 'right';
  className?: string;
  ariaLabel?: string;
  ariaPressed?: boolean;
  ariaExpanded?: boolean;
  children: React.ReactNode;
}

export const HoverDetailCardButton: React.FC<HoverDetailCardButtonProps> = ({
  onClick,
  title,
  subtitle,
  kicker,
  meta,
  active = false,
  side = 'bottom',
  align = 'center',
  className = '',
  ariaLabel,
  ariaPressed,
  ariaExpanded,
  children,
}) => {
  const [hovered, setHovered] = useState(false);

  const posSide = side === 'top' ? 'bottom-full mb-2.5' : 'top-full mt-2.5';
  const posAlign =
    align === 'left'
      ? 'left-0'
      : align === 'right'
        ? 'right-0'
        : 'left-1/2 -translate-x-1/2';

  return (
    <div
      className="relative inline-flex shrink-0"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          setHovered(false);
          onClick?.(e);
        }}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        aria-label={ariaLabel || title}
        aria-pressed={ariaPressed}
        aria-expanded={ariaExpanded}
        className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/30 ${
          active
            ? 'bg-white/[0.12] text-zinc-100 border border-white/[0.16]'
            : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] border border-transparent'
        } ${className}`}
      >
        {children}
      </button>

      {hovered && (
        <div
          role="tooltip"
          className={`pointer-events-none absolute ${posSide} ${posAlign} w-60 rounded-xl bg-[#111117]/95 backdrop-blur-md border border-white/[0.12] p-3 shadow-2xl z-[9995] text-left`}
        >
          {(kicker || meta) && (
            <div className="flex items-center justify-between gap-2 mb-1">
              {kicker ? (
                <span className="text-[10px] font-mono text-zinc-400 tracking-wide">
                  {kicker}
                </span>
              ) : (
                <span />
              )}
              {meta && (
                <span className="text-[10px] font-mono text-zinc-500 tabular-nums">
                  {meta}
                </span>
              )}
            </div>
          )}
          <div className="text-xs font-semibold text-zinc-100 leading-snug">{title}</div>
          {subtitle && (
            <div className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
