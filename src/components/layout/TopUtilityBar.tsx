import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Languages,
  Layers,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  X,
} from 'lucide-react';
import { BRANCH_DEFINITIONS } from '../../data/mockStoreData';
import { tr, trBranchLabel, trBranchShort, trOsMode } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { OsVisualMode } from '../../types/builder';

interface TopUtilityBarProps {
  mobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
}

const ICON_OS_MODES: { mode: OsVisualMode; glyph: string }[] = [
  { mode: 'Classic OS', glyph: '▣' },
  { mode: 'Cinematic OS', glyph: '◈' },
  { mode: 'Builder Studio', glyph: '⚡' },
  { mode: 'Swarm Focus', glyph: '✦' },
];

export const TopUtilityBar: React.FC<TopUtilityBarProps> = ({
  mobileMenuOpen,
  onToggleMobileMenu,
}) => {
  const { state, dispatch } = useBuilderStore();
  const locale = state.locale;
  const [branchOpen, setBranchOpen] = useState(false);
  const branchRef = useRef<HTMLDivElement | null>(null);

  const activeBranchDef =
    BRANCH_DEFINITIONS.find((b) => b.id === state.activeBranch) || BRANCH_DEFINITIONS[0];

  useEffect(() => {
    if (!branchOpen) return;
    const onDown = (e: MouseEvent) => {
      if (branchRef.current && !branchRef.current.contains(e.target as Node)) {
        setBranchOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [branchOpen]);

  return (
    <header className="h-14 shrink-0 bg-[#050507] text-[#F4F4F5] border-b border-white/10 px-3 sm:px-4 flex items-center justify-between gap-2 sm:gap-3 z-40">
      {/* Left: Collapse + Bold HANDS & HEAD / RAWx Brand + Branch Switcher */}
      <div className="flex items-center gap-2 min-w-0 shrink-0">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          title={tr(locale, 'toggleNavTitle')}
          aria-label={tr(locale, 'toggleNavTitle')}
          className="md:hidden w-8 h-8 rounded-md hover:bg-white/10 flex items-center justify-center text-zinc-300 cursor-pointer"
        >
          {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={() => dispatch({ type: 'TOGGLE_SIDEBAR' })}
          title={state.sidebarCollapsed ? tr(locale, 'expandRail') : tr(locale, 'collapseRail')}
          aria-label={tr(locale, 'toggleNavTitle')}
          className="hidden md:flex w-8 h-8 rounded-md hover:bg-white/10 items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
        >
          {state.sidebarCollapsed ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>

        <button
          type="button"
          onClick={() => dispatch({ type: 'SET_NAV', payload: { nav: 'Home' } })}
          className="flex items-center gap-2 cursor-pointer shrink-0 pr-1"
          title="HANDS & HEAD · RAWx · ARCH // RAKIB HIMON"
        >
          <span className="w-7 h-7 rounded-md bg-[#e11d48] text-white font-black text-[11px] tracking-tighter flex items-center justify-center">
            HH
          </span>
          <div className="hidden sm:flex items-center gap-1.5">
            <span className="font-display text-sm font-black tracking-tight text-white whitespace-nowrap">
              HANDS &amp; HEAD
            </span>
            <span className="px-1.5 py-0.5 rounded bg-[#0e0e15] border border-[#facc15]/40 text-[10px] font-black tracking-tight text-[#facc15] whitespace-nowrap">
              RAWx
            </span>
            <span className="hidden 2xl:inline text-[9px] font-mono text-zinc-500 tracking-wider whitespace-nowrap pl-1">
              ARCH // RAKIB HIMON
            </span>
          </div>
        </button>

        {/* Store & Branch Switcher */}
        <div ref={branchRef} className="relative">
          <button
            type="button"
            onClick={() => setBranchOpen((v) => !v)}
            aria-haspopup="listbox"
            aria-expanded={branchOpen}
            className="h-8 px-2.5 rounded-md bg-[#09090e] hover:bg-[#0e0e15] border border-white/15 text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Layers className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
            <span className="max-w-[140px] truncate">
              {trBranchShort(locale, activeBranchDef.id, activeBranchDef.shortLabel)}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          </button>

          {branchOpen && (
            <div
              role="listbox"
              className="absolute left-0 top-10 w-72 bg-[#09090e] border border-white/15 rounded-lg shadow-2xl p-1.5 z-50 space-y-0.5"
            >
              {BRANCH_DEFINITIONS.map((br) => {
                const selected = br.id === state.activeBranch;
                return (
                  <button
                    key={br.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      dispatch({ type: 'SET_BRANCH', payload: br.id });
                      setBranchOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-md flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      selected ? 'bg-[#0e0e15] text-white' : 'text-zinc-300 hover:bg-white/5'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">
                        {trBranchLabel(locale, br.id, br.label)}
                      </div>
                      <div className="text-[11px] font-mono text-zinc-500 truncate">
                        {br.domain} · {br.currency}
                      </div>
                    </div>
                    {selected && <Check className="w-3.5 h-3.5 text-[#facc15] shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Center: Global Command Search */}
      <button
        type="button"
        onClick={() => dispatch({ type: 'SET_COMMAND_OPEN', payload: true })}
        className="flex-1 max-w-md h-8 px-3 rounded-md bg-[#09090e] hover:bg-[#0e0e15] border border-white/15 text-zinc-400 text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors min-w-0"
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
          <span className="truncate">{tr(locale, 'searchPlaceholder')}</span>
        </span>
        <kbd className="hidden lg:inline-block px-1.5 py-0.5 rounded bg-[#050507] text-[10px] font-mono text-zinc-400 border border-white/10 shrink-0">
          ⌘K
        </kbd>
      </button>

      {/* Right: Icon-Only Mode Switcher (▣ ◈ ⚡ ✦) + Quick Action Icons (↻ ↓ ✕) + EN/বাংলা + Profile */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Strict Icon-Only OS Mode Switcher (title + aria-label tooltips only) */}
        <div
          role="group"
          aria-label="Workspace mode"
          className="inline-flex items-center p-0.5 rounded-md bg-[#09090e] border border-white/15"
        >
          {ICON_OS_MODES.map(({ mode, glyph }) => {
            const active = state.osVisualMode === mode;
            const tooltip = trOsMode(locale, mode);
            return (
              <button
                key={mode}
                type="button"
                onClick={() => dispatch({ type: 'SET_OS_VISUAL_MODE', payload: mode })}
                title={tooltip}
                aria-label={tooltip}
                aria-pressed={active}
                className={`w-7 h-7 rounded text-xs font-mono flex items-center justify-center cursor-pointer transition-colors ${
                  active
                    ? mode === 'Builder Studio' || mode === 'Swarm Focus'
                      ? 'bg-[#e11d48] text-white font-bold'
                      : 'bg-[#facc15] text-[#050507] font-bold'
                    : 'text-zinc-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <span aria-hidden="true">{glyph}</span>
              </button>
            );
          })}
        </div>

        {/* Quick Action Icons: ↻ Shuffle, ↓ JSON Export/Pack, ✕ Reset */}
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => dispatch({ type: 'SHUFFLE_TEMPLATE_DRAMATIC' })}
            title={tr(locale, 'dramaticShuffleTitle')}
            aria-label={tr(locale, 'dramaticShuffleTitle')}
            className="w-8 h-8 rounded-md bg-[#09090e] hover:bg-[#0e0e15] border border-white/15 text-zinc-300 hover:text-[#facc15] hover:border-[#facc15]/50 text-xs font-mono flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
          >
            <span aria-hidden="true">↻</span>
          </button>

          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_JSON_DRAWER_OPEN', payload: true })}
            title={tr(locale, 'jsonSchemaTitle')}
            aria-label={tr(locale, 'jsonSchemaTitle')}
            className="w-8 h-8 rounded-md bg-[#09090e] hover:bg-[#0e0e15] border border-white/15 text-zinc-300 hover:text-white hover:border-white/30 text-xs font-mono flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
          >
            <span aria-hidden="true">↓</span>
          </button>

          <button
            type="button"
            onClick={() => dispatch({ type: 'RESET_WORKSPACE_UI' })}
            title={tr(locale, 'resetWorkspaceTitle')}
            aria-label={tr(locale, 'resetWorkspaceTitle')}
            className="w-8 h-8 rounded-md bg-[#09090e] hover:bg-[#0e0e15] border border-white/15 text-zinc-400 hover:text-[#e11d48] hover:border-[#e11d48]/50 text-xs font-mono flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>

        {/* EN / বাংলা Language Toggle */}
        <div
          role="group"
          aria-label="Language toggle"
          className="inline-flex items-center p-0.5 rounded-md bg-[#09090e] border border-white/15 shrink-0"
        >
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_LOCALE', payload: 'en' })}
            title="English (Default)"
            className={`px-2 py-1 rounded text-[11px] font-mono font-bold cursor-pointer transition-colors ${
              locale === 'en'
                ? 'bg-white text-[#050507]'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_LOCALE', payload: 'bn' })}
            title="বাংলা (Bangla)"
            className={`px-2 py-1 rounded text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
              locale === 'bn'
                ? 'bg-[#facc15] text-[#050507]'
                : 'text-zinc-300 hover:text-[#facc15]'
            }`}
          >
            <Languages className="w-3 h-3 shrink-0" />
            <span>বাংলা</span>
          </button>
        </div>

        {/* Profile Badge */}
        <button
          type="button"
          onClick={() => dispatch({ type: 'SET_NAV', payload: { nav: 'Settings' } })}
          title="RH · Rakib Himon · ARCH // RAKIB HIMON"
          className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-md bg-[#09090e] hover:bg-[#0e0e15] border border-white/15 cursor-pointer shrink-0"
        >
          <span className="w-6 h-6 rounded bg-[#e11d48] text-white font-mono text-[10px] font-bold flex items-center justify-center">
            RH
          </span>
          <span className="hidden md:inline text-xs font-semibold text-zinc-200 whitespace-nowrap">
            Rakib Himon
          </span>
        </button>
      </div>
    </header>
  );
};
