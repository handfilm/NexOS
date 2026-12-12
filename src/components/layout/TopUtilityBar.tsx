import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  Languages,
  Layers,
  Maximize2,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Shuffle,
  X,
  Zap,
} from 'lucide-react';
import { BRANCH_DEFINITIONS } from '../../data/mockStoreData';
import {
  tr,
  trBranchLabel,
  trBranchShort,
  trOsMode,
  trShellMode,
} from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { OsVisualMode, ShellMode } from '../../types/builder';

interface TopUtilityBarProps {
  mobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
}

const SHELL_MODES: ShellMode[] = [
  'Admin Overview',
  'Section Marketplace',
  'Theme & Section Customizer',
];

const OS_MODES: OsVisualMode[] = ['Classic OS', 'Cinematic OS', 'Builder Studio'];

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
      {/* Left: Collapse + Brand Mark + Branch Switcher */}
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
        >
          <span className="w-7 h-7 rounded-md bg-[#e11d48] text-white font-black text-[11px] tracking-tighter flex items-center justify-center">
            HH
          </span>
          <span className="hidden sm:inline font-display text-sm font-extrabold tracking-tight text-white whitespace-nowrap">
            HANDS &amp; HEAD
          </span>
        </button>

        {/* Store & Branch Switcher */}
        <div ref={branchRef} className="relative">
          <button
            type="button"
            onClick={() => setBranchOpen((v) => !v)}
            aria-haspopup="listbox"
            aria-expanded={branchOpen}
            className="h-8 px-2.5 rounded-md bg-[#0C0C10] hover:bg-[#14141B] border border-white/15 text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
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
              className="absolute left-0 top-10 w-72 bg-[#0C0C10] border border-white/15 rounded-lg shadow-2xl p-1.5 z-50 space-y-0.5"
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
                      selected ? 'bg-[#14141B] text-white' : 'text-zinc-300 hover:bg-white/5'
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
        className="flex-1 max-w-md h-8 px-3 rounded-md bg-[#0C0C10] hover:bg-[#14141B] border border-white/15 text-zinc-400 text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors min-w-0"
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
          <span className="truncate">{tr(locale, 'searchPlaceholder')}</span>
        </span>
        <kbd className="hidden lg:inline-block px-1.5 py-0.5 rounded bg-[#050507] text-[10px] font-mono text-zinc-400 border border-white/10 shrink-0">
          ⌘K
        </kbd>
      </button>

      {/* Right: Shell Mode + OS Mode + Bangla Toggle + Icon Triggers + Profile Badge */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Instant Shell Mode Switcher */}
        <div className="hidden xl:inline-flex items-center p-0.5 rounded-md bg-[#0C0C10] border border-white/10">
          {SHELL_MODES.map((m) => {
            const active = state.shellMode === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => dispatch({ type: 'SET_SHELL_MODE', payload: m })}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                  active ? 'bg-[#e11d48] text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {trShellMode(locale, m)}
              </button>
            );
          })}
        </div>

        {/* OS Visual Mode Switcher */}
        <div className="hidden lg:inline-flex items-center p-0.5 rounded-md bg-[#0C0C10] border border-white/10">
          {OS_MODES.map((om) => {
            const active = state.osVisualMode === om;
            return (
              <button
                key={om}
                type="button"
                onClick={() => dispatch({ type: 'SET_OS_VISUAL_MODE', payload: om })}
                className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer whitespace-nowrap transition-colors ${
                  active ? 'bg-white text-[#050507] font-semibold' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {trOsMode(locale, om)}
              </button>
            );
          })}
        </div>

        {/* Prominent EN / বাংলা Language Toggle Button */}
        <div
          role="group"
          aria-label="Language toggle"
          className="inline-flex items-center p-0.5 rounded-md bg-[#0C0C10] border border-white/15 shrink-0"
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

        {/* Compact Icon-Only Triggers */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => dispatch({ type: 'TOGGLE_SWARM_DOCK' })}
            title={tr(locale, 'swarmDockToggleTitle')}
            aria-label={tr(locale, 'swarmDockToggleTitle')}
            className={`w-8 h-8 rounded-md border flex items-center justify-center cursor-pointer transition-all hover:scale-105 ${
              state.swarmDockOpen || state.swarm.running
                ? 'bg-[#e11d48] border-[#e11d48] text-white'
                : 'bg-[#0C0C10] hover:bg-[#14141B] border-white/10 text-[#facc15] hover:border-[#facc15]/50'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => dispatch({ type: 'SHUFFLE_TEMPLATE_DRAMATIC' })}
            title={tr(locale, 'dramaticShuffleTitle')}
            aria-label={tr(locale, 'dramaticShuffleTitle')}
            className="w-8 h-8 rounded-md bg-[#0C0C10] hover:bg-[#14141B] border border-white/10 text-zinc-300 hover:text-[#facc15] flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
          >
            <Shuffle className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_JSON_DRAWER_OPEN', payload: true })}
            title={tr(locale, 'jsonSchemaTitle')}
            aria-label={tr(locale, 'jsonSchemaTitle')}
            className="w-8 h-8 rounded-md bg-[#0C0C10] hover:bg-[#14141B] border border-white/10 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() =>
              dispatch({ type: 'SET_SHELL_MODE', payload: 'Theme & Section Customizer' })
            }
            title={tr(locale, 'openCustomizerTitle')}
            aria-label={tr(locale, 'openCustomizerTitle')}
            className="hidden sm:flex w-8 h-8 rounded-md bg-[#0C0C10] hover:bg-[#14141B] border border-white/10 text-zinc-300 hover:text-[#e11d48] items-center justify-center cursor-pointer transition-transform hover:scale-105"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Profile Badge */}
        <button
          type="button"
          onClick={() => dispatch({ type: 'SET_NAV', payload: { nav: 'Settings' } })}
          title="RH · Rakib Himon"
          className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-md bg-[#0C0C10] hover:bg-[#14141B] border border-white/10 cursor-pointer shrink-0"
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
