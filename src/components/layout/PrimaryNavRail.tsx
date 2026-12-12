import React from 'react';
import {
  BarChart3,
  Film,
  Globe,
  Home,
  Package,
  Percent,
  Settings,
  ShoppingBag,
  Store,
  Users,
} from 'lucide-react';
import { trNav, trSubView } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { OnlineStoreSubView, PrimaryNavId } from '../../types/builder';
import { getShellTokens } from './themeTokens';

interface PrimaryNavRailProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const PRIMARY_ITEMS: { id: PrimaryNavId; icon: React.ReactNode }[] = [
  { id: 'Home', icon: <Home className="w-4 h-4" /> },
  { id: 'Orders', icon: <ShoppingBag className="w-4 h-4" /> },
  { id: 'Products', icon: <Package className="w-4 h-4" /> },
  { id: 'Customers', icon: <Users className="w-4 h-4" /> },
  { id: 'Content', icon: <Film className="w-4 h-4" /> },
  { id: 'Markets', icon: <Globe className="w-4 h-4" /> },
  { id: 'Analytics', icon: <BarChart3 className="w-4 h-4" /> },
  { id: 'Online Store', icon: <Store className="w-4 h-4" /> },
  { id: 'Discounts', icon: <Percent className="w-4 h-4" /> },
];

const ONLINE_STORE_SUBVIEWS: OnlineStoreSubView[] = [
  'Themes',
  'Pages',
  'Preferences',
  'Section Library',
  'Live Customizer',
  'AI Swarm',
];

export const PrimaryNavRail: React.FC<PrimaryNavRailProps> = ({
  mobileOpen,
  onCloseMobile,
}) => {
  const { state, dispatch } = useBuilderStore();
  const t = getShellTokens(state.osVisualMode);

  const scopedOrders =
    state.activeBranch === 'ALL'
      ? state.orders
      : state.orders.filter((o) => o.branchId === state.activeBranch);
  const scopedProducts =
    state.activeBranch === 'ALL'
      ? state.products
      : state.products.filter((p) => p.branchId === state.activeBranch);

  const badgeFor = (id: PrimaryNavId): string | null => {
    if (id === 'Orders') return String(scopedOrders.filter((o) => o.fulfillmentStatus !== 'Fulfilled').length);
    if (id === 'Products') return String(scopedProducts.length);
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
      <nav className="space-y-0.5">
        {PRIMARY_ITEMS.map((item) => {
          const active = state.activeNav === item.id;
          const badge = badgeFor(item.id);
          const itemLabel = trNav(state.locale, item.id);

          return (
            <div key={item.id}>
              <button
                type="button"
                title={state.sidebarCollapsed ? itemLabel : undefined}
                onClick={() => handleSelectNav(item.id)}
                className={`w-full ${
                  state.sidebarCollapsed ? 'px-2 justify-center' : 'px-2.5 justify-between'
                } py-2 rounded-md text-[13px] flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
                  active ? `${t.navActiveBg} font-semibold` : `${t.textSecondary} ${t.navHoverBg} font-medium`
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className={active ? 'text-[#e11d48]' : ''}>{item.icon}</span>
                  {!state.sidebarCollapsed && <span className="truncate">{itemLabel}</span>}
                </span>
                {!state.sidebarCollapsed && badge && (
                  <span className={`text-[11px] font-mono tabular-nums ${t.textMuted}`}>
                    {badge}
                  </span>
                )}
              </button>

              {!state.sidebarCollapsed && item.id === 'Online Store' && active && (
                <div className={`ml-5 pl-2.5 border-l ${t.border} my-1 space-y-0.5`}>
                  {ONLINE_STORE_SUBVIEWS.map((sub) => {
                    const subActive = state.onlineStoreSubView === sub;
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => handleSelectNav('Online Store', sub)}
                        className={`w-full text-left px-2 py-1.5 rounded text-xs cursor-pointer whitespace-nowrap transition-colors ${
                          subActive
                            ? 'text-[#e11d48] font-semibold bg-[#e11d48]/10'
                            : `${t.textSecondary} ${t.navHoverBg}`
                        }`}
                      >
                        {trSubView(state.locale, sub)}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Bottom Pinned Settings + Subtle Architect Watermark */}
      <div className={`pt-3 mt-3 border-t ${t.border} space-y-2`}>
        <button
          type="button"
          title={state.sidebarCollapsed ? trNav(state.locale, 'Settings') : undefined}
          onClick={() => handleSelectNav('Settings')}
          className={`w-full ${
            state.sidebarCollapsed ? 'px-2 justify-center' : 'px-2.5 justify-start'
          } py-2 rounded-md text-[13px] flex items-center gap-2.5 cursor-pointer transition-colors whitespace-nowrap ${
            state.activeNav === 'Settings'
              ? `${t.navActiveBg} font-semibold`
              : `${t.textSecondary} ${t.navHoverBg} font-medium`
          }`}
        >
          <Settings className={`w-4 h-4 shrink-0 ${state.activeNav === 'Settings' ? 'text-[#e11d48]' : ''}`} />
          {!state.sidebarCollapsed && <span>{trNav(state.locale, 'Settings')}</span>}
        </button>

        {!state.sidebarCollapsed && (
          <div className={`px-2.5 pt-1 text-[10px] font-mono tracking-wider ${t.textMuted} select-none`}>
            ARCH // RAKIB HIMON
          </div>
        )}
      </div>
    </aside>
  );
};
