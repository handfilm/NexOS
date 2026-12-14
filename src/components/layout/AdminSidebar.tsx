import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Check,
  ChevronsUpDown,
  Cpu,
  CreditCard,
  Factory,
  Film,
  Globe,
  HardDrive,
  Home,
  Package,
  Percent,
  Plus,
  Send,
  Settings,
  ShoppingBag,
  Store,
  Terminal,
  TrendingUp,
  Users,
  Webhook,
} from 'lucide-react';
import { SAAS_PLANS } from '../../data/seedPlatform';
import { useRealDataVault } from '../../engine/realDataVault';
import { trNav, trSubView } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { OnlineStoreSubView, PrimaryNavId } from '../../types/builder';
import { getShellTokens } from './themeTokens';

interface AdminSidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSwitchToClassic?: () => void;
}

const PRIMARY_ITEMS: { id: PrimaryNavId; icon: React.ReactNode }[] = [
  { id: 'Home', icon: <Home className="w-4 h-4" /> },
  { id: 'Orders', icon: <ShoppingBag className="w-4 h-4" /> },
  { id: 'Products', icon: <Package className="w-4 h-4" /> },
  { id: 'Customers', icon: <Users className="w-4 h-4" /> },
  { id: 'Suppliers', icon: <Factory className="w-4 h-4" /> },
  { id: 'Growth', icon: <TrendingUp className="w-4 h-4" /> },
  { id: 'Discounts', icon: <Percent className="w-4 h-4" /> },
  { id: 'Content', icon: <Film className="w-4 h-4" /> },
  { id: 'Media Vault', icon: <HardDrive className="w-4 h-4" /> },
  { id: 'Markets', icon: <Globe className="w-4 h-4" /> },
  { id: 'Analytics', icon: <BarChart3 className="w-4 h-4" /> },
  { id: 'Online Store', icon: <Store className="w-4 h-4" /> },
  { id: 'POS', icon: <CreditCard className="w-4 h-4" /> },
  { id: 'Agentic', icon: <Cpu className="w-4 h-4" /> },
  { id: 'POD Outreach', icon: <Send className="w-4 h-4" /> },
  { id: 'SaaS Sales', icon: <Webhook className="w-4 h-4" /> },
];

const ONLINE_STORE_SUBVIEWS: OnlineStoreSubView[] = [
  'Themes',
  'Pages',
  'Preferences',
  'Section Library',
  'Live Customizer',
];

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  mobileOpen,
  onCloseMobile,
  onSwitchToClassic,
}) => {
  const { state, dispatch, activeTenant, activePlan } = useBuilderStore();
  const scale = useRealDataVault();
  const t = getShellTokens(state.osVisualMode);
  const [tenantMenuOpen, setTenantMenuOpen] = useState(false);
  const tenantMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!tenantMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (tenantMenuRef.current && !tenantMenuRef.current.contains(e.target as Node)) {
        setTenantMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [tenantMenuOpen]);

  const badgeFor = (id: PrimaryNavId): string | null => {
    if (id === 'Orders') return String(scale.stats.ordersCount);
    if (id === 'Products') return String(scale.stats.productsCount);
    if (id === 'Customers') return scale.stats.customersCount.toLocaleString();
    if (id === 'Suppliers') return scale.stats.suppliersCount.toLocaleString();
    if (id === 'Discounts') return String(state.discounts.filter((d) => d.active).length);
    return null;
  };

  const handleSelectNav = (nav: PrimaryNavId, subView?: OnlineStoreSubView) => {
    dispatch({ type: 'SET_NAV', payload: { nav, subView } });
    onCloseMobile();
  };

  return (
    <aside
      className={`${
        mobileOpen ? 'fixed inset-y-14 left-0 z-40 flex' : 'hidden md:flex'
      } ${
        state.sidebarCollapsed ? 'w-16 px-2' : 'w-60 px-3'
      } shrink-0 ${t.railBg} border-r ${t.border} flex-col justify-between overflow-y-auto py-3 transition-all duration-150`}
    >
      <nav className="space-y-1.5">
        {PRIMARY_ITEMS.map((item) => {
          const active =
            state.activeNav === item.id &&
            state.osVisualMode !== 'Billing Studio' &&
            state.osVisualMode !== 'Eye of AI';
          const badge = badgeFor(item.id);
          const itemLabel = trNav(state.locale, item.id);

          return (
            <div key={item.id} className="space-y-1">
              <button
                type="button"
                title={state.sidebarCollapsed ? itemLabel : undefined}
                onClick={() => handleSelectNav(item.id)}
                className={`group w-full ${
                  state.sidebarCollapsed ? 'px-2 justify-center' : 'px-2.5 justify-between'
                } py-2 rounded-lg text-[13px] flex items-center gap-2 cursor-pointer whitespace-nowrap hh-card-box ${
                  active ? 'hh-card-box-active text-zinc-100 font-semibold' : `${t.textSecondary} font-medium`
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`transition-colors ${
                      active ? 'text-[#e11d48]' : 'text-zinc-500 group-hover:text-zinc-200'
                    }`}
                  >
                    {item.icon}
                  </span>
                  {!state.sidebarCollapsed && <span className="truncate">{itemLabel}</span>}
                </span>
                {!state.sidebarCollapsed && (
                  <span className="flex items-center gap-1.5 shrink-0">
                    {badge && (
                      <span className={`text-[11px] font-mono tabular-nums ${t.textMuted}`}>
                        {badge}
                      </span>
                    )}
                    {active && (
                      <span
                        aria-hidden="true"
                        className="w-3.5 h-1 rounded-full bg-[#e11d48] hh-motion-indicator"
                      />
                    )}
                  </span>
                )}
              </button>

              {!state.sidebarCollapsed && item.id === 'Online Store' && active && (
                <div className="pl-2.5 my-1 space-y-1">
                  {ONLINE_STORE_SUBVIEWS.map((sub) => {
                    const subActive = state.onlineStoreSubView === sub;
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => handleSelectNav('Online Store', sub)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs cursor-pointer whitespace-nowrap flex items-center justify-between gap-2 hh-card-box ${
                          subActive
                            ? 'hh-card-box-active text-zinc-100 font-semibold'
                            : `${t.textSecondary}`
                        }`}
                      >
                        <span className="truncate">{trSubView(state.locale, sub)}</span>
                        {subActive && (
                          <span
                            aria-hidden="true"
                            className="w-2.5 h-1 rounded-full bg-[#e11d48] hh-motion-indicator shrink-0"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        <button
          type="button"
          title={state.sidebarCollapsed ? trNav(state.locale, 'Settings') : undefined}
          onClick={() => handleSelectNav('Settings')}
          className={`group w-full ${
            state.sidebarCollapsed ? 'px-2 justify-center' : 'px-2.5 justify-between'
          } py-2 rounded-lg text-[13px] flex items-center gap-2.5 cursor-pointer whitespace-nowrap hh-card-box ${
            state.activeNav === 'Settings' &&
            state.osVisualMode !== 'Billing Studio' &&
            state.osVisualMode !== 'Eye of AI'
              ? 'hh-card-box-active text-zinc-100 font-semibold'
              : `${t.textSecondary} font-medium`
          }`}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Settings
              className={`w-4 h-4 shrink-0 ${
                state.activeNav === 'Settings' ? 'text-[#e11d48]' : 'text-zinc-500 group-hover:text-zinc-200'
              }`}
            />
            {!state.sidebarCollapsed && <span>{trNav(state.locale, 'Settings')}</span>}
          </span>
          {!state.sidebarCollapsed &&
            state.activeNav === 'Settings' &&
            state.osVisualMode !== 'Billing Studio' &&
            state.osVisualMode !== 'Eye of AI' && (
              <span
                aria-hidden="true"
                className="w-3.5 h-1 rounded-full bg-[#e11d48] hh-motion-indicator shrink-0"
              />
            )}
        </button>
      </nav>

      {/* Bottom-Left Multi-Store Account Switcher + Active SaaS Plan Badge */}
      <div ref={tenantMenuRef} className={`pt-3 mt-3 border-t ${t.border} relative space-y-2`}>
        {tenantMenuOpen && !state.sidebarCollapsed && (
          <div className="absolute bottom-28 left-0 right-0 bg-[#111117] border border-white/[0.12] rounded-xl shadow-2xl p-1.5 z-50 space-y-1">
            <div className="px-2 py-1 text-[10px] font-mono text-zinc-500">
              {state.locale === 'bn' ? 'মাল্টি-স্টোর টেন্যান্ট' : 'MULTI-STORE TENANTS'}
            </div>
            {state.tenants.map((ten) => {
              const plan = SAAS_PLANS.find((p) => p.id === ten.planId) || SAAS_PLANS[0];
              const isCurrent = ten.id === activeTenant.id;
              return (
                <button
                  key={ten.id}
                  type="button"
                  onClick={() => {
                    dispatch({ type: 'SWITCH_TENANT', payload: ten.id });
                    setTenantMenuOpen(false);
                  }}
                  className={`w-full text-left px-2 py-1.5 rounded-lg flex items-center justify-between gap-2 text-xs cursor-pointer ${
                    isCurrent ? 'bg-white/[0.08] text-zinc-100' : 'text-zinc-300 hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-medium truncate">{ten.name}</div>
                    <div className="text-[10px] font-mono text-zinc-500 truncate">
                      {ten.badgeCode} · ৳{plan.priceBdt}
                    </div>
                  </div>
                  {isCurrent && <Check className="w-3.5 h-3.5 text-zinc-200 shrink-0" />}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setTenantMenuOpen(false);
                dispatch({ type: 'SET_AUTH_MODAL_OPEN', payload: true });
              }}
              className="w-full px-2 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.10] text-zinc-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{state.locale === 'bn' ? 'নতুন স্টোর তৈরি করুন' : 'Create New Store'}</span>
            </button>
          </div>
        )}

        {!state.sidebarCollapsed ? (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => setTenantMenuOpen((v) => !v)}
              className="w-full px-2.5 py-2 rounded-lg hh-card-box flex items-center justify-between gap-2 cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0 text-left">
                <span className="w-6 h-6 rounded-md bg-[#16161e] border border-white/[0.10] text-[10px] font-mono font-semibold text-zinc-200 flex items-center justify-center shrink-0">
                  {activeTenant.badgeCode.slice(0, 3)}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-zinc-100 truncate">{activeTenant.name}</div>
                  <div className="text-[10px] font-mono text-zinc-500 tabular-nums truncate">
                    ৳{activePlan.priceBdt.toLocaleString()} · {activePlan.name}
                  </div>
                </div>
              </div>
              <ChevronsUpDown className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
            </button>

            <div className="flex items-center justify-between px-1">
              <button
                type="button"
                onClick={() => dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'Billing Studio' })}
                className="text-[10px] font-mono text-zinc-400 hover:text-zinc-100 inline-flex items-center gap-1 cursor-pointer"
              >
                <CreditCard className="w-3 h-3" />
                <span>{state.locale === 'bn' ? 'প্ল্যান ম্যানেজার' : 'Billing & Plans'}</span>
              </button>
              <span className="text-[9px] font-mono tracking-wider text-zinc-600 select-none">
                RAKIB HIMON
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                if (onSwitchToClassic) {
                  onSwitchToClassic();
                } else {
                  const w = window as unknown as { setOsVersion?: (v: string) => void };
                  w.setOsVersion?.('classic');
                }
              }}
              className="w-full h-8 px-2.5 rounded-lg hh-card-box text-[11px] font-mono text-zinc-300 hover:text-zinc-100 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Terminal className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span>{state.locale === 'bn' ? 'ক্লাসিক মোড প্যানেল' : 'Switch to Classic Mode'}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => {
                onCloseMobile();
                if (onSwitchToClassic) {
                  onSwitchToClassic();
                } else {
                  const w = window as unknown as { setOsVersion?: (v: string) => void };
                  w.setOsVersion?.('classic');
                }
              }}
              title={state.locale === 'bn' ? 'ক্লাসিক মোড প্যানেল' : 'Switch to Classic Mode'}
              aria-label="Switch to Classic Mode"
              className="w-full py-2 rounded-lg hh-card-box text-zinc-300 hover:text-zinc-100 flex items-center justify-center cursor-pointer"
            >
              <Terminal className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_AUTH_MODAL_OPEN', payload: true })}
              title={`${activeTenant.name} · ৳${activePlan.priceBdt}`}
              aria-label="Switch Store Tenant"
              className="w-full py-2 rounded-lg hh-card-box text-[10px] font-mono font-semibold text-zinc-300 flex items-center justify-center cursor-pointer"
            >
              {activeTenant.badgeCode.slice(0, 3)}
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
