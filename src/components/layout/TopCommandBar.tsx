import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Check,
  Cpu,
  CreditCard,
  Eye,
  Globe,
  Languages,
  Layers,
  LayoutGrid,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Terminal,
  X,
  Zap,
} from 'lucide-react';
import { NATIVE_LIVE_SITES } from '../../data/liveSites';
import { LOCKED_CODEBASE_CORE } from '../../data/lockedCodebaseCore';
import { BRANCH_DEFINITIONS } from '../../data/mockStoreData';
import { useCmsGateway } from '../../engine/cmsSyncGateway';
import { useRealDataVault } from '../../engine/realDataVault';
import { tr, trBranchLabel, trBranchShort, trOsMode } from '../../i18n/translations';
import { playOrderDopamineRing } from '../../services/dopamineAudio';
import { useBuilderStore } from '../../store/builderStore';
import { OsVisualMode } from '../../types/builder';
import { HoverDetailCardButton } from '../ui/HoverDetailCardButton';

interface TopCommandBarProps {
  mobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
  onSwitchToClassic?: () => void;
  onOpenQuickAdd?: () => void;
}

const WORKSPACE_MODES: {
  mode: OsVisualMode;
  kicker: string;
  titleEn: string;
  titleBn: string;
  descEn: string;
  descBn: string;
  renderIcon: (active: boolean) => React.ReactNode;
}[] = [
  {
    mode: 'AI Command Stage',
    kicker: 'Home Stage',
    titleEn: 'Agentic Command Flow',
    titleBn: 'এজেন্টিক কমান্ড ফ্লো',
    descEn: 'Big context box on top with all workspace panels cleanly arranged below.',
    descBn: 'বড় কনটেক্সট বক্স ও নিচে সব ওয়ার্কস্পেস প্যানেল।',
    renderIcon: (active) => (
      <Sparkles className={`w-3.5 h-3.5 ${active ? 'text-zinc-100' : ''}`} />
    ),
  },
  {
    mode: 'Classic OS',
    kicker: 'Overview Mode',
    titleEn: 'Classic Workspace',
    titleBn: 'ক্লাসিক ওয়ার্কস্পেস',
    descEn: 'Agentic prompt on top with KPI ledger, snapshot vault, and order controls.',
    descBn: 'অপারেশন KPI, স্ন্যাপশট ভল্ট ও অর্ডার কন্ট্রোল।',
    renderIcon: (active) => (
      <LayoutGrid className={`w-3.5 h-3.5 ${active ? 'text-zinc-100' : ''}`} />
    ),
  },
  {
    mode: 'Eye of AI',
    kicker: 'Vision Core',
    titleEn: 'Eye of AI Camera',
    titleBn: 'Eye of AI ক্যামেরা',
    descEn: 'Live viewfinder, READ-IQ OCR extraction, and quality tolerance scan.',
    descBn: 'লাইভ ক্যামেরা, READ-IQ OCR ও কোয়ালিটি স্ক্যান।',
    renderIcon: (active) => (
      <Eye className={`w-4 h-4 ${active ? 'text-amber-300' : 'text-zinc-200'}`} />
    ),
  },
  {
    mode: 'Builder Studio',
    kicker: 'Storefront OS',
    titleEn: 'RAWx Theme Studio',
    titleBn: 'RAWx থিম স্টুডিও',
    descEn: 'Block-level storefront customizer, 18 live stages, and design tokens.',
    descBn: 'ব্লক কাস্টমাইজার, ১৮টি স্টেজ ও ডিজাইন টোকেন।',
    renderIcon: (active) => (
      <Zap className={`w-3.5 h-3.5 ${active ? 'text-zinc-100' : ''}`} />
    ),
  },
  {
    mode: 'Swarm Focus',
    kicker: 'Multi-Agent',
    titleEn: 'Agentic Swarm',
    titleBn: 'এজেন্টিক সোয়ার্ম',
    descEn: 'Local Brain 8ms orchestration and multi-agent pipeline trace.',
    descBn: 'লোকাল ব্রেইন ও মাল্টি-এজেন্ট অটোমেশন।',
    renderIcon: (active) => (
      <Cpu className={`w-3.5 h-3.5 ${active ? 'text-zinc-100' : ''}`} />
    ),
  },
  {
    mode: 'Billing Studio',
    kicker: 'Monetization',
    titleEn: 'SaaS Plans & Webhooks',
    titleBn: 'SaaS প্ল্যান ও বিলিং',
    descEn: 'BDT Nagad & PayPal billing checkout with webhook provisioning.',
    descBn: 'নগদ ও PayPal পেমেন্ট ও ওয়েবহুক সেটআপ।',
    renderIcon: (active) => (
      <CreditCard className={`w-3.5 h-3.5 ${active ? 'text-zinc-100' : ''}`} />
    ),
  },
];

export const TopCommandBar: React.FC<TopCommandBarProps> = ({
  mobileMenuOpen,
  onToggleMobileMenu,
  onSwitchToClassic,
  onOpenQuickAdd,
}) => {
  const { state, dispatch, activePlan } = useBuilderStore();
  const vault = useRealDataVault();
  const cms = useCmsGateway();
  const locale = state.locale;
  const bn = locale === 'bn';

  const syncLabel =
    cms.syncState === 'synced'
      ? bn
        ? 'সিঙ্কড'
        : 'Synced'
      : cms.syncState === 'syncing'
        ? bn
          ? 'সিঙ্ক হচ্ছে'
          : 'Syncing'
        : bn
          ? 'লোকাল'
          : 'Local';

  const [branchOpen, setBranchOpen] = useState(false);
  const [coreLockOpen, setCoreLockOpen] = useState(false);
  const [liveMenuOpen, setLiveMenuOpen] = useState(false);
  const branchRef = useRef<HTMLDivElement | null>(null);
  const coreLockRef = useRef<HTMLDivElement | null>(null);
  const liveMenuRef = useRef<HTMLDivElement | null>(null);

  const handleSwitchToClassicPanel = () => {
    if (onSwitchToClassic) {
      onSwitchToClassic();
      return;
    }
    const w = window as unknown as { setOsVersion?: (v: string) => void };
    if (typeof w.setOsVersion === 'function') {
      w.setOsVersion('classic');
      return;
    }
    dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'Classic OS' });
  };

  const activeBranchDef =
    BRANCH_DEFINITIONS.find((b) => b.id === state.activeBranch) || BRANCH_DEFINITIONS[0];

  useEffect(() => {
    if (!branchOpen && !coreLockOpen && !liveMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (branchRef.current && !branchRef.current.contains(e.target as Node)) {
        setBranchOpen(false);
      }
      if (coreLockRef.current && !coreLockRef.current.contains(e.target as Node)) {
        setCoreLockOpen(false);
      }
      if (liveMenuRef.current && !liveMenuRef.current.contains(e.target as Node)) {
        setLiveMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [branchOpen, coreLockOpen, liveMenuOpen]);

  return (
    <header className="h-14 shrink-0 bg-[#08080c] text-zinc-100 border-b border-white/[0.08] px-3 sm:px-4 flex items-center justify-between gap-2 z-40">
      {/* Left Zone: Nav toggle + Brand + Icon Branch Selector */}
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          title={tr(locale, 'toggleNavTitle')}
          aria-label={tr(locale, 'toggleNavTitle')}
          className="md:hidden w-8 h-8 rounded-lg hover:bg-white/[0.06] flex items-center justify-center text-zinc-400 hover:text-zinc-100 cursor-pointer"
        >
          {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>

        <div className="hidden md:inline-flex">
          <HoverDetailCardButton
            onClick={() => dispatch({ type: 'TOGGLE_SIDEBAR' })}
            title={state.sidebarCollapsed ? tr(locale, 'expandRail') : tr(locale, 'collapseRail')}
            subtitle={bn ? 'বাম সাইডবার খুলুন বা লুকান' : 'Expand or collapse workspace sidebar navigation'}
            kicker="Navigation"
            align="left"
            ariaLabel={tr(locale, 'toggleNavTitle')}
          >
            {state.sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </HoverDetailCardButton>
        </div>

        <button
          type="button"
          onClick={() => {
            dispatch({ type: 'SET_ANDROID_MODE', payload: false });
            dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'AI Command Stage' });
            dispatch({ type: 'SET_NAV', payload: { nav: 'Home' } });
          }}
          className="flex items-center cursor-pointer shrink-0 pr-1"
          title="HANDS & HEAD × RAWx"
        >
          <span className="font-display text-base sm:text-lg font-bold tracking-tight text-zinc-100 whitespace-nowrap leading-none">
            HANDS &amp; HEAD × RAWx
          </span>
        </button>

        {/* Subtle Icon-First Branch Selector */}
        <div ref={branchRef} className="relative">
          <HoverDetailCardButton
            onClick={() => setBranchOpen((v) => !v)}
            title={trBranchLabel(locale, activeBranchDef.id, activeBranchDef.label)}
            subtitle={`${activeBranchDef.domain} · ${activeBranchDef.currency}`}
            kicker="Active Branch"
            meta={trBranchShort(locale, activeBranchDef.id, activeBranchDef.shortLabel)}
            active={branchOpen}
            align="left"
            ariaExpanded={branchOpen}
          >
            <Layers className="w-4 h-4" />
          </HoverDetailCardButton>

          {branchOpen && (
            <div
              role="listbox"
              className="absolute left-0 top-10 w-72 bg-[#111117] border border-white/[0.12] rounded-xl shadow-2xl p-1.5 z-[9995] space-y-0.5"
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
                    className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      selected ? 'bg-white/[0.08] text-zinc-100' : 'text-zinc-300 hover:bg-white/[0.05]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium truncate">
                        {trBranchLabel(locale, br.id, br.label)}
                      </div>
                      <div className="text-[11px] font-mono text-zinc-500 truncate">
                        {br.domain} · {br.currency}
                      </div>
                    </div>
                    {selected && <Check className="w-3.5 h-3.5 text-zinc-200 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Center Zone: Zero-Text Search Trigger (⌕ only) + Universal + New */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => dispatch({ type: 'SET_COMMAND_OPEN', payload: true })}
          title={tr(locale, 'commandIndex')}
          aria-label={tr(locale, 'commandIndex')}
          className="h-8 px-3 rounded-lg hh-card-box text-zinc-300 hover:text-zinc-100 text-xs flex items-center justify-between gap-3 cursor-pointer shrink-0 min-w-[72px] sm:min-w-[140px]"
        >
          <span className="text-base leading-none text-zinc-300" aria-hidden="true">
            ⌕
          </span>
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-[#050508] text-[10px] font-mono text-zinc-500 border border-white/[0.08] shrink-0">
            ⌘K
          </kbd>
        </button>

        <button
          type="button"
          onClick={() => {
            if (onOpenQuickAdd) {
              onOpenQuickAdd();
            } else {
              window.dispatchEvent(new CustomEvent('hh:open-quick-add', { detail: 'order' }));
            }
          }}
          title={bn ? 'ইউনিভার্সাল + নতুন এন্ট্রি' : 'Universal Quick-Add (+ New)'}
          className="h-8 px-2.5 rounded-lg bg-[#0d0d16] hover:bg-white/[0.08] border border-white/[0.12] text-zinc-100 text-xs font-medium inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span className="hidden sm:inline whitespace-nowrap">{bn ? 'নতুন' : 'New'}</span>
        </button>
      </div>

      {/* Right Zone: Icon-Only Workspace Modes (including Eye of AI) + Utilities + Classic Toggle + Profile */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Core Vault Lock — Icon Only with Mouse-Over Detail Card */}
        <div ref={coreLockRef} className="relative hidden sm:inline-flex">
          <HoverDetailCardButton
            onClick={() => setCoreLockOpen((v) => !v)}
            title="Lifetime CMS Sync"
            subtitle={`${vault.stats.customersCount.toLocaleString()} Customers · ${vault.stats.suppliersCount.toLocaleString()} Suppliers · ${vault.stats.ordersCount} Orders · ${vault.stats.productsCount} Products`}
            kicker={cms.userEmail ? `${cms.role || 'viewer'} · ${cms.userEmail}` : 'Local Vault + IDB'}
            meta={syncLabel.toUpperCase()}
            active={coreLockOpen}
            align="right"
            ariaExpanded={coreLockOpen}
          >
            <ShieldCheck
              className={`w-4 h-4 ${
                cms.syncState === 'synced'
                  ? 'text-emerald-400/90'
                  : cms.syncState === 'syncing'
                    ? 'text-amber-300'
                    : 'text-zinc-300'
              }`}
            />
          </HoverDetailCardButton>

          {coreLockOpen && (
            <div className="absolute right-0 top-10 w-80 bg-[#111117] border border-white/[0.12] rounded-xl shadow-2xl p-3.5 z-[9995] space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
                <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-100">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400/90" />
                  <span>{LOCKED_CODEBASE_CORE.badgeLabel}</span>
                </div>
                <span className="text-[10px] font-mono text-zinc-400 uppercase">{syncLabel}</span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                <div className="p-2 rounded-lg bg-[#08080c] border border-white/[0.06]">
                  <div className="text-zinc-500 text-[10px]">CUSTOMERS</div>
                  <div className="text-zinc-100 font-semibold tabular-nums">
                    {vault.stats.customersCount.toLocaleString()}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-[#08080c] border border-white/[0.06]">
                  <div className="text-zinc-500 text-[10px]">SUPPLIERS</div>
                  <div className="text-zinc-100 font-semibold tabular-nums">
                    {vault.stats.suppliersCount.toLocaleString()}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-[#08080c] border border-white/[0.06]">
                  <div className="text-zinc-500 text-[10px]">ORDERS</div>
                  <div className="text-zinc-100 font-semibold tabular-nums">
                    {vault.stats.ordersCount}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-[#08080c] border border-white/[0.06]">
                  <div className="text-zinc-500 text-[10px]">PRODUCTS</div>
                  <div className="text-zinc-100 font-semibold tabular-nums">
                    {vault.stats.productsCount}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setCoreLockOpen(false);
                  dispatch({ type: 'SET_PRO_SYNC_DRAWER_OPEN', payload: true });
                }}
                className="w-full h-8 rounded-lg bg-[#181822] hover:bg-white/[0.08] border border-white/[0.10] text-xs font-medium text-zinc-200 cursor-pointer transition-colors"
              >
                Open Vault Sync &amp; CSV Merge
              </button>
            </div>
          )}
        </div>

        {/* 6 Icon-Only Workspace Modes (including prominent Eye of AI icon) */}
        <div
          role="group"
          aria-label="Workspace modes"
          className="inline-flex items-center p-0.5 rounded-lg bg-[#111117] border border-white/[0.08]"
        >
          {WORKSPACE_MODES.map((wm) => {
            const active =
              state.osVisualMode === wm.mode && !state.androidMode;
            return (
              <HoverDetailCardButton
                key={wm.mode}
                onClick={() => {
                  dispatch({ type: 'SET_ANDROID_MODE', payload: false });
                  dispatch({ type: 'SET_OS_VISUAL_MODE', payload: wm.mode });
                }}
                title={bn ? wm.titleBn : wm.titleEn}
                subtitle={bn ? wm.descBn : wm.descEn}
                kicker={wm.kicker}
                active={active}
                align="right"
                ariaLabel={trOsMode(locale, wm.mode)}
                ariaPressed={active}
                className="w-7 h-7 rounded-md"
              >
                {wm.renderIcon(active)}
              </HoverDetailCardButton>
            );
          })}
        </div>

        {/* Live Storefronts Icon Button */}
        <div ref={liveMenuRef} className="relative inline-flex">
          <HoverDetailCardButton
            onClick={() => setLiveMenuOpen((v) => !v)}
            title={bn ? 'লাইভ ওয়েবসাইট ও রেপো' : 'Live Domains & Repositories'}
            subtitle={bn ? 'ইন-অ্যাপ ব্রাউজারে লাইভ RAWx ও অন্যান্য সাইট দেখুন' : 'Inspect rawx.handsandhead.com and connected portals in-app'}
            kicker="Live Bridge"
            active={liveMenuOpen}
            align="right"
            ariaExpanded={liveMenuOpen}
          >
            <Globe className="w-4 h-4" />
          </HoverDetailCardButton>

          {liveMenuOpen && (
            <div className="absolute right-0 top-10 w-80 bg-[#111117] border border-white/[0.12] rounded-xl shadow-2xl p-1.5 z-[9995] space-y-0.5">
              <div className="px-2.5 py-1 text-[10px] font-mono text-zinc-500">
                {bn ? 'লাইভ ডোমেইন ও রেপো' : 'NATIVE LIVE SITES'}
              </div>
              {NATIVE_LIVE_SITES.map((site) => (
                <button
                  key={site.id}
                  type="button"
                  onClick={() => {
                    setLiveMenuOpen(false);
                    dispatch({
                      type: 'OPEN_LIVE_BROWSER',
                      payload: { open: true, siteId: site.id },
                    });
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-white/[0.06] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-zinc-100 truncate">{site.label}</div>
                    <div className="text-[10px] font-mono text-zinc-500 truncate">{site.domain}</div>
                  </div>
                  <span className="text-[10px] font-mono text-zinc-400 shrink-0">{site.badge}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Android Commerce OS Icon Button */}
        <HoverDetailCardButton
          onClick={() => dispatch({ type: 'SET_ANDROID_MODE', payload: !state.androidMode })}
          title={bn ? 'অ্যান্ড্রয়েড কমার্স OS' : 'Android Mobile Stage'}
          subtitle={bn ? 'থাম্ব-রেডি মোবাইল অর্ডার ডিসপ্যাচ ও লাইভ পালস' : 'Thumb-first mobile dispatch queue and live storefront view'}
          kicker="Mobile OS"
          active={state.androidMode}
          align="right"
          ariaPressed={state.androidMode}
        >
          <Smartphone className="w-4 h-4" />
        </HoverDetailCardButton>

        {/* Order Dopamine Ring Icon Button */}
        <div className="hidden md:inline-flex">
          <HoverDetailCardButton
            onClick={() => {
              if (!state.soundAlertEnabled) {
                dispatch({ type: 'SET_SOUND_ALERT', payload: true });
              }
              playOrderDopamineRing('order');
              dispatch({
                type: 'SET_TOAST',
                payload: 'Order Ring 🔔 armed',
              });
            }}
            title={bn ? 'অর্ডার অ্যালার্ট রিং' : 'Order Alert Chime'}
            subtitle={bn ? 'লাইভ অর্ডার ও ওয়েবহুক অডিও সিগন্যাল টেস্ট করুন' : 'Test instant audio order notification & webhook telemetry'}
            kicker="Audio Telemetry"
            align="right"
          >
            <Bell className="w-4 h-4" />
          </HoverDetailCardButton>
        </div>

        {/* Language Toggle Icon Button */}
        <HoverDetailCardButton
          onClick={() => dispatch({ type: 'TOGGLE_LOCALE' })}
          title={bn ? 'Switch to English' : 'বাংলায় পরিবর্তন করুন'}
          subtitle={bn ? 'বর্তমান ভাষা: বাংলা' : 'Current language: English · Click for বাংলা'}
          kicker="Locale"
          meta={bn ? 'BN' : 'EN'}
          align="right"
        >
          <Languages className="w-4 h-4" />
        </HoverDetailCardButton>

        {/* Always-Visible Subtle Classic Mode | Cockpit Toggle */}
        <div
          role="group"
          aria-label="OS Mode Switcher"
          className="inline-flex items-center p-0.5 rounded-lg bg-[#111117] border border-white/[0.10] shrink-0"
        >
          <HoverDetailCardButton
            onClick={handleSwitchToClassicPanel}
            title={bn ? 'ক্লাসিক মোড প্যানেল' : 'Switch to Classic Mode'}
            subtitle={bn ? 'মূল ক্লাসিক নেক্সাস টার্মিনাল প্যানেলে ফিরে যান' : 'Open the Classic Terminal panel shell without losing any data'}
            kicker="OS Shell"
            align="right"
            className="w-auto px-2 h-7 gap-1.5 text-[11px] font-medium text-zinc-300 hover:text-zinc-100"
          >
            <Terminal className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            <span className="whitespace-nowrap">{bn ? 'ক্লাসিক' : 'Classic'}</span>
          </HoverDetailCardButton>

          <button
            type="button"
            onClick={() => {
              dispatch({ type: 'SET_ANDROID_MODE', payload: false });
              dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'AI Command Stage' });
              dispatch({ type: 'SET_NAV', payload: { nav: 'Home' } });
            }}
            title="Active: Cockpit OS"
            aria-pressed="true"
            className="hidden sm:inline-flex h-7 px-2 rounded-md text-[11px] font-medium bg-white/[0.12] text-zinc-100 items-center cursor-pointer whitespace-nowrap"
          >
            Cockpit
          </button>
        </div>

        {/* Profile Avatar with Hover Detail Card */}
        <HoverDetailCardButton
          onClick={() => dispatch({ type: 'SET_AUTH_MODAL_OPEN', payload: true })}
          title={state.account.displayName}
          subtitle={`${state.account.email} · ${activePlan.name} (৳${activePlan.priceBdt.toLocaleString()}/mo)`}
          kicker="Merchant Account"
          align="right"
          ariaLabel="Account and Store Switcher"
          className="w-8 h-8 p-0 overflow-hidden border border-white/[0.10]"
        >
          {state.account.photoUrl ? (
            <img
              src={state.account.photoUrl}
              alt={state.account.displayName}
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-md object-cover"
            />
          ) : (
            <span className="w-7 h-7 rounded-md bg-[#1a1a24] text-zinc-100 font-mono text-[10px] font-semibold flex items-center justify-center">
              {state.account.initials}
            </span>
          )}
        </HoverDetailCardButton>
      </div>
    </header>
  );
};
