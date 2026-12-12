import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Languages,
  Layers,
  Lock,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { LOCKED_CODEBASE_CORE } from '../../data/lockedCodebaseCore';
import { BRANCH_DEFINITIONS } from '../../data/mockStoreData';
import { useRealDataVault } from '../../engine/realDataVault';
import { tr, trBranchLabel, trBranchShort, trOsMode } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { OsVisualMode } from '../../types/builder';

interface TopCommandBarProps {
  mobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
}

const ICON_OS_MODES: { mode: OsVisualMode; glyph: string }[] = [
  { mode: 'Classic OS', glyph: '▣' },
  { mode: 'AI Command Stage', glyph: '◈' },
  { mode: 'Eye of AI', glyph: '👁' },
  { mode: 'Builder Studio', glyph: '⚡' },
  { mode: 'Swarm Focus', glyph: '✦' },
  { mode: 'Billing Studio', glyph: '💳' },
];

export const TopCommandBar: React.FC<TopCommandBarProps> = ({
  mobileMenuOpen,
  onToggleMobileMenu,
}) => {
  const { state, dispatch, activePlan } = useBuilderStore();
  const vault = useRealDataVault();
  const locale = state.locale;
  const [branchOpen, setBranchOpen] = useState(false);
  const [coreLockOpen, setCoreLockOpen] = useState(false);
  const branchRef = useRef<HTMLDivElement | null>(null);
  const coreLockRef = useRef<HTMLDivElement | null>(null);

  const activeBranchDef =
    BRANCH_DEFINITIONS.find((b) => b.id === state.activeBranch) || BRANCH_DEFINITIONS[0];

  useEffect(() => {
    if (!branchOpen && !coreLockOpen) return;
    const onDown = (e: MouseEvent) => {
      if (branchRef.current && !branchRef.current.contains(e.target as Node)) {
        setBranchOpen(false);
      }
      if (coreLockRef.current && !coreLockRef.current.contains(e.target as Node)) {
        setCoreLockOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [branchOpen, coreLockOpen]);

  return (
    <header className="h-14 shrink-0 bg-[#050507] text-[#F4F4F5] border-b border-white/10 px-3 sm:px-4 flex items-center justify-between gap-2 sm:gap-3 z-40">
      {/* Left: Collapse + HANDS & HEAD / RAWx Brand + Branch Switcher */}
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
            <span className="text-[11px] font-black tracking-tight text-[#facc15] whitespace-nowrap">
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
            className="h-8 px-2.5 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/10 text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Layers className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
            <span className="max-w-[130px] truncate">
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
                      selected ? 'bg-[#101018] text-white' : 'text-zinc-300 hover:bg-white/5'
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
        className="flex-1 max-w-[200px] lg:max-w-[250px] xl:max-w-xs h-8 px-2.5 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/10 text-zinc-400 text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors min-w-0"
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
          <span className="truncate">{tr(locale, 'searchPlaceholder')}</span>
        </span>
        <kbd className="hidden xl:inline-block px-1.5 py-0.5 rounded bg-[#050507] text-[10px] font-mono text-zinc-400 border border-white/10 shrink-0">
          ⌘K
        </kbd>
      </button>

      {/* Immutable Codebase Core Lock Badge */}
      <div ref={coreLockRef} className="relative hidden md:block shrink-0">
        <button
          type="button"
          onClick={() => setCoreLockOpen((v) => !v)}
          aria-expanded={coreLockOpen}
          title={`${LOCKED_CODEBASE_CORE.badgeLabel} · ${vault.stats.customersCount.toLocaleString()} Customers · ${vault.stats.suppliersCount.toLocaleString()} Suppliers · ${vault.stats.ordersCount} Orders · ${vault.stats.productsCount} Products`}
          className="h-7 px-2.5 rounded-md bg-[#09090e] hover:bg-[#101018] border border-[#10b981]/45 text-[10px] font-mono font-bold text-[#10b981] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
        >
          <Lock className="w-3 h-3 shrink-0" />
          <span>{LOCKED_CODEBASE_CORE.badgeLabel}</span>
        </button>

        {coreLockOpen && (
          <div className="absolute right-0 top-9 w-80 bg-[#09090e] border border-[#10b981]/40 rounded-lg shadow-2xl p-3 z-50 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold text-[#10b981]">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{LOCKED_CODEBASE_CORE.badgeLabel}</span>
              </div>
              <span className="text-[10px] font-mono text-[#facc15] bg-[#101018] px-1.5 py-0.5 rounded border border-white/10">
                READ-ONLY CORE
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
              <div className="p-2 rounded bg-[#050507] border border-white/10">
                <div className="text-zinc-500 text-[10px]">CUSTOMERS</div>
                <div className="text-white font-bold tabular-nums">
                  {vault.stats.customersCount.toLocaleString()}+
                </div>
              </div>
              <div className="p-2 rounded bg-[#050507] border border-white/10">
                <div className="text-zinc-500 text-[10px]">SUPPLIERS</div>
                <div className="text-white font-bold tabular-nums">
                  {vault.stats.suppliersCount.toLocaleString()}+
                </div>
              </div>
              <div className="p-2 rounded bg-[#050507] border border-white/10">
                <div className="text-zinc-500 text-[10px]">ORDERS</div>
                <div className="text-white font-bold tabular-nums">
                  {vault.stats.ordersCount}+
                </div>
              </div>
              <div className="p-2 rounded bg-[#050507] border border-white/10">
                <div className="text-zinc-500 text-[10px]">PRODUCTS</div>
                <div className="text-white font-bold tabular-nums">
                  {vault.stats.productsCount}+
                </div>
              </div>
            </div>

            <div className="text-[10px] font-mono text-zinc-400 leading-relaxed">
              Synced across Home, Orders, Products, Customers, Suppliers, Analytics, Local Brain &amp; Agentic Swarm. User imports append cleanly via baseRecords + userAdditions.
            </div>

            <button
              type="button"
              onClick={() => {
                setCoreLockOpen(false);
                dispatch({ type: 'SET_PRO_SYNC_DRAWER_OPEN', payload: true });
              }}
              className="w-full h-7 rounded bg-[#101018] hover:bg-white/10 border border-white/15 text-[11px] font-mono font-bold text-[#facc15] cursor-pointer"
            >
              Open Vault Sync &amp; CSV Merge
            </button>
          </div>
        )}
      </div>

      {/* Right: 6 Icon-Only Modes (▣ ◈ 👁 ⚡ ✦ 💳) + Pro Data Sync + Actions (↻ ↓ ✕) + EN/বাংলা + Auth Profile */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Strict Icon-Only 6-Mode Switcher */}
        <div
          role="group"
          aria-label="Workspace mode"
          className="inline-flex items-center p-0.5 rounded-md bg-[#09090e] border border-white/10"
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
                    ? mode === 'Builder Studio' || mode === 'Swarm Focus' || mode === 'Eye of AI'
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

        {/* Pro Data Sync Trigger (↻ SYNCED) */}
        <button
          type="button"
          onClick={() => dispatch({ type: 'SET_PRO_SYNC_DRAWER_OPEN', payload: true })}
          title={locale === 'bn' ? 'প্রো ডেটা সিঙ্ক ড্রয়ার' : 'Pro Data Sync & Edge Backup'}
          aria-label="Pro Data Sync"
          className="hidden sm:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/10 text-[11px] font-mono text-[#10b981] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
        >
          <RefreshCw className="w-3 h-3" />
          <span className="font-bold">SYNCED</span>
        </button>

        {/* Quick Action Icons: ↻ Shuffle, ↓ JSON Pack, ✕ Reset */}
        <div className="hidden md:inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => dispatch({ type: 'SHUFFLE_TEMPLATE_DRAMATIC' })}
            title={tr(locale, 'dramaticShuffleTitle')}
            aria-label={tr(locale, 'dramaticShuffleTitle')}
            className="w-8 h-8 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/10 text-zinc-300 hover:text-[#facc15] text-xs font-mono flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
          >
            <span aria-hidden="true">↻</span>
          </button>

          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_JSON_DRAWER_OPEN', payload: true })}
            title={tr(locale, 'jsonSchemaTitle')}
            aria-label={tr(locale, 'jsonSchemaTitle')}
            className="w-8 h-8 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/10 text-zinc-300 hover:text-white text-xs font-mono flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
          >
            <span aria-hidden="true">↓</span>
          </button>

          <button
            type="button"
            onClick={() => dispatch({ type: 'RESET_WORKSPACE_UI' })}
            title={tr(locale, 'resetWorkspaceTitle')}
            aria-label={tr(locale, 'resetWorkspaceTitle')}
            className="w-8 h-8 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/10 text-zinc-400 hover:text-[#e11d48] text-xs font-mono flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>

        {/* EN / বাংলা Toggle */}
        <div
          role="group"
          aria-label="Language toggle"
          className="inline-flex items-center p-0.5 rounded-md bg-[#09090e] border border-white/10 shrink-0"
        >
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_LOCALE', payload: 'en' })}
            title="English"
            className={`px-1.5 py-1 rounded text-[11px] font-mono font-bold cursor-pointer transition-colors ${
              locale === 'en' ? 'bg-white text-[#050507]' : 'text-zinc-400 hover:text-white'
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_LOCALE', payload: 'bn' })}
            title="বাংলা"
            className={`px-1.5 py-1 rounded text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
              locale === 'bn' ? 'bg-[#facc15] text-[#050507]' : 'text-zinc-300 hover:text-[#facc15]'
            }`}
          >
            <Languages className="w-3 h-3 shrink-0" />
            <span className="hidden lg:inline">বাংলা</span>
          </button>
        </div>

        {/* Top-Right Google Account & Store Switcher Trigger */}
        <button
          type="button"
          onClick={() => dispatch({ type: 'SET_AUTH_MODAL_OPEN', payload: true })}
          title={`${state.account.displayName} · ${state.account.email} · ৳${activePlan.priceBdt}`}
          aria-label="Account and Store Switcher"
          className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/10 cursor-pointer shrink-0 transition-colors"
        >
          {state.account.photoUrl ? (
            <img
              src={state.account.photoUrl}
              alt={state.account.displayName}
              referrerPolicy="no-referrer"
              className="w-6 h-6 rounded object-cover"
            />
          ) : (
            <span className="w-6 h-6 rounded bg-[#e11d48] text-white font-mono text-[10px] font-bold flex items-center justify-center">
              {state.account.initials}
            </span>
          )}
          <div className="hidden md:block text-left leading-tight">
            <div className="text-xs font-semibold text-zinc-100 whitespace-nowrap">
              {state.account.displayName}
            </div>
            <div className="text-[10px] font-mono text-[#facc15] tabular-nums whitespace-nowrap">
              ৳{activePlan.priceBdt.toLocaleString()} · {activePlan.name}
            </div>
          </div>
        </button>
      </div>
    </header>
  );
};
