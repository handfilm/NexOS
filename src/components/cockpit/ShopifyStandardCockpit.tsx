import React, { useEffect, useState } from 'react';
import {
  Home,
  ShoppingBag,
  Package,
  Users,
  TrendingUp,
  Image as ImageIcon,
  Globe,
  BarChart3,
  Bot,
  Store,
  Factory,
  Wallet,
  Settings,
  Search,
  Bell,
  Sparkles,
  Menu,
  X,
  CheckCircle2,
  Share2,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useCockpitStore } from '../../cockpit-os/store/useCockpitStore';
import { BrandSwitcher } from '../../cockpit-os/components/BrandSwitcher';
import { UnsavedChangesBar } from '../../cockpit-os/components/UnsavedChangesBar';
import { SidekickDrawer } from '../../cockpit-os/components/SidekickDrawer';
import { HighScaleOperationsLedger } from '../../cockpit-os/components/HighScaleOperationsLedger';
import {
  AnalyticsSubTab,
  CustomersSubTab,
  GrowthSubTab,
  OnlineStoreSubTab,
  OrdersSubTab,
  ProductsSubTab,
  SHOPIFY_NAV_ITEMS,
  SettingsSubTab,
  ShopifyModuleId,
  openLegacyModuleFromCockpit,
} from './shopifyCockpitConfig';
import {
  AdminPersistedState,
  commitOrderInventory,
  loadAdminState,
  saveAdminState,
} from './adminStateStore';
import { ShopifyHomeView } from './ShopifyHomeView';
import { DockableSidekickBar } from './DockableSidekickBar';
import { SidekickActionSuggestion } from './sidekickEngine';
import { ShopifyOrdersWorkspace } from './modules/ShopifyOrdersWorkspace';
import { ShopifyProductsWorkspace } from './modules/ShopifyProductsWorkspace';
import { ShopifyCustomersWorkspace } from './modules/ShopifyCustomersWorkspace';
import { ShopifyGrowthWorkspace } from './modules/ShopifyGrowthWorkspace';
import { ShopifyContentWorkspace } from './modules/ShopifyContentWorkspace';
import { ShopifyMarketsWorkspace } from './modules/ShopifyMarketsWorkspace';
import { ShopifyAnalyticsWorkspace } from './modules/ShopifyAnalyticsWorkspace';
import { ShopifyAgenticWorkspace } from './modules/ShopifyAgenticWorkspace';
import { ShopifyOnlineStoreWorkspace } from './modules/ShopifyOnlineStoreWorkspace';
import { ShopifySettingsWorkspace } from './modules/ShopifySettingsWorkspace';
import { ShopifySalesChannelsView, ShopifyFinanceView } from './ShopifyChannelsAndFinance';
import { SuppliersCockpitView } from './modules/SuppliersCockpitView';
import { FactorySlaCockpitView } from './modules/FactorySlaCockpitView';
import { CockpitActionDrawer, CockpitDrawerPayload } from './CockpitActionDrawer';
import { GlobalCommandPalette } from './GlobalCommandPalette';
import { SwarmAgentId, SwarmRunResult, mapSwarmPatchesToProducts } from './swarmAgentConfig';
import { PromoVerticalTag, SellerOsProduct, sanitizeChannelIsolation } from '../seller-os/sellerOsTypes';
import { buildDefaultVolumeLadder, publishApprovedCatalog } from '../../services/driveCatalogPublisher';
import {
  CustomerRecord,
  OrderRecord,
  ProductRecord,
  createOrderTimelineEvent,
  saveOrder,
} from '../../lib/persistence';
import { Product } from '../../services/nexusApi';

export interface ShopifyStandardCockpitProps {
  customers: CustomerRecord[];
  products: ProductRecord[];
  orders: OrderRecord[];
  onSwitchToClassic: () => void;
  onOpenTechPack: () => void;
  onOpenVoice: () => void;
  onOpenAssistant: (prod?: Product) => void;
  onOpenVault: (tab?: 'vault' | 'endpoints' | 'roas') => void;
}

const ICONS: Record<ShopifyModuleId, React.ReactNode> = {
  HOME: <Home className="w-4 h-4" />,
  ORDERS: <ShoppingBag className="w-4 h-4" />,
  PRODUCTS: <Package className="w-4 h-4" />,
  CUSTOMERS: <Users className="w-4 h-4" />,
  GROWTH: <TrendingUp className="w-4 h-4" />,
  CONTENT: <ImageIcon className="w-4 h-4" />,
  MARKETS: <Globe className="w-4 h-4" />,
  ANALYTICS: <BarChart3 className="w-4 h-4" />,
  AGENTIC: <Bot className="w-4 h-4" />,
  ONLINE_STORE: <Store className="w-4 h-4" />,
  CHANNELS: <Share2 className="w-4 h-4" />,
  SUPPLIERS: <Factory className="w-4 h-4" />,
  FINANCE: <Wallet className="w-4 h-4" />,
  AI_SETTINGS: <Sparkles className="w-4 h-4" />,
  SETTINGS: <Settings className="w-4 h-4" />,
};

export const ShopifyStandardCockpit: React.FC<ShopifyStandardCockpitProps> = ({
  customers,
  products,
  orders,
  onSwitchToClassic,
  onOpenTechPack,
  onOpenVoice,
  onOpenAssistant,
  onOpenVault,
}) => {
  const [adminState, setAdminState] = useState<AdminPersistedState>(() => loadAdminState());
  const [activeMod, setActiveMod] = useState<ShopifyModuleId>('HOME');
  const [ordersSubTab, setOrdersSubTab] = useState<OrdersSubTab>('orders');
  const [productsSubTab, setProductsSubTab] = useState<ProductsSubTab>('products');
  const [customersSubTab, setCustomersSubTab] = useState<CustomersSubTab>('customers');
  const [growthSubTab, setGrowthSubTab] = useState<GrowthSubTab>('autopilot');
  const [analyticsSubTab, setAnalyticsSubTab] = useState<AnalyticsSubTab>('analytics');
  const [onlineStoreSubTab, setOnlineStoreSubTab] = useState<OnlineStoreSubTab>('overview');
  const [settingsSubTab, setSettingsSubTab] = useState<SettingsSubTab>('general');
  const [suppliersTab, setSuppliersTab] = useState<'exporters' | 'sla'>('exporters');

  const [selectedVertical, setSelectedVertical] = useState<PromoVerticalTag | 'ALL'>('ALL');
  const [drawerPayload, setDrawerPayload] = useState<CockpitDrawerPayload>(null);
  const [cmdPaletteOpen, setCmdPaletteOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [actionToast, setActionToast] = useState<string | null>(null);
  const [recents, setRecents] = useState<string[]>([
    'Fulfill pending Dhaka courier orders',
    'Capture unpaid COD authorizations',
    'Open Theme Customizer & check Hero Banner',
    'Check low stock leather folios and create PO',
  ]);

  const [runningAgent, setRunningAgent] = useState<SwarmAgentId | null>(null);
  const [lastSwarmRun, setLastSwarmRun] = useState<SwarmRunResult | null>(null);
  const [swarmError, setSwarmError] = useState<string | null>(null);
  const [swarmApplying, setSwarmApplying] = useState(false);

  const updateAdminState = (updater: (prev: AdminPersistedState) => AdminPersistedState) => {
    setAdminState((prev) => {
      const next = updater(prev);
      saveAdminState(next);
      return next;
    });
  };

  const showToast = (msg: string) => {
    setActionToast(msg);
    setTimeout(() => setActionToast(null), 2600);
  };

  const hydrateCockpitStore = useCockpitStore((s) => s.hydrate);
  const activeBrand = useCockpitStore((s) => s.activeBrand);
  const sidebarCollapsed = useCockpitStore((s) => s.sidebarCollapsed);
  const toggleSidebarCollapsed = useCockpitStore((s) => s.toggleSidebarCollapsed);
  const sidekickDrawerOpen = useCockpitStore((s) => s.sidekickDrawerOpen);
  const toggleSidekickDrawer = useCockpitStore((s) => s.toggleSidekickDrawer);
  const requestGuardedAction = useCockpitStore((s) => s.requestGuardedAction);
  const storeProducts = useCockpitStore((s) => s.products);
  const storeOrders = useCockpitStore((s) => s.orders);
  const storeBuyers = useCockpitStore((s) => s.buyers);
  const setSelectedProductId = useCockpitStore((s) => s.setSelectedProductId);
  const setSelectedOrderId = useCockpitStore((s) => s.setSelectedOrderId);

  useEffect(() => {
    void hydrateCockpitStore();
  }, [hydrateCockpitStore]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navigateModule = (mod: ShopifyModuleId, subTab?: string) => {
    requestGuardedAction(`Navigate to ${mod}`, () => {
      setActiveMod(mod);
      setMobileNavOpen(false);
      if (subTab) {
        if (mod === 'ORDERS') setOrdersSubTab(subTab as OrdersSubTab);
        if (mod === 'PRODUCTS') setProductsSubTab(subTab as ProductsSubTab);
        if (mod === 'CUSTOMERS') setCustomersSubTab(subTab as CustomersSubTab);
        if (mod === 'GROWTH') setGrowthSubTab(subTab as GrowthSubTab);
        if (mod === 'ANALYTICS') setAnalyticsSubTab(subTab as AnalyticsSubTab);
        if (mod === 'ONLINE_STORE') setOnlineStoreSubTab(subTab as OnlineStoreSubTab);
        if (mod === 'SETTINGS') setSettingsSubTab(subTab as SettingsSubTab);
      }
    });
  };

  const openDriveStudio = (vertical: PromoVerticalTag | 'ALL' = 'ALL') => {
    setSelectedVertical(vertical);
    setActiveMod('PRODUCTS');
    setProductsSubTab('drive_studio');
  };

  const runSwarm = async (agentId: SwarmAgentId) => {
    setRunningAgent(agentId);
    setSwarmError(null);
    try {
      const res = await fetch('/api/cockpit/swarm-run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId, products: products.slice(0, 20) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) throw new Error(data?.error || `Swarm error (${res.status})`);
      setLastSwarmRun(data as SwarmRunResult);
      showToast('6-Agent Commerce Swarm completed');
    } catch (err: any) {
      setSwarmError(err?.message || 'Swarm error');
    } finally {
      setRunningAgent(null);
    }
  };

  const applySwarmChanges = async () => {
    if (!lastSwarmRun) return;
    setSwarmApplying(true);
    setSwarmError(null);
    try {
      const patches = Array.isArray(lastSwarmRun.productUpdates) ? lastSwarmRun.productUpdates : [];
      const rawItems = mapSwarmPatchesToProducts(patches, products as any[]);
      const toPublish: SellerOsProduct[] = rawItems.map((it) =>
        sanitizeChannelIsolation({
          ...(it as any),
          volumeLadder: buildDefaultVolumeLadder(it.fobPriceUsd, it.retailPriceBdt),
        })
      );
      if (toPublish.length > 0) await publishApprovedCatalog(toPublish);
      setLastSwarmRun({ ...lastSwarmRun, applied: true });
      showToast('Swarm catalog updates published');
    } catch (err: any) {
      setSwarmError(err?.message || 'Apply error');
    } finally {
      setSwarmApplying(false);
    }
  };

  const handleExecuteSidekickAction = async (action: SidekickActionSuggestion) => {
    if (action.actionType === 'navigate' && action.targetMod) {
      navigateModule(action.targetMod, action.subTab);
      return;
    }
    if (action.actionType === 'open_theme_customizer') {
      navigateModule('ONLINE_STORE', 'customizer');
      return;
    }
    if (action.actionType === 'open_quick_sale') {
      (window as any).openQuickSale?.();
      return;
    }
    if (action.actionType === 'open_techpack') {
      onOpenTechPack();
      return;
    }
    if (action.actionType === 'run_swarm') {
      navigateModule('AGENTIC');
      void runSwarm('all');
      return;
    }
    if (action.actionType === 'fulfill_orders') {
      const unfulfilled = orders.filter(
        (o) =>
          String(o.status || '').toLowerCase() !== 'cancelled' &&
          String(o.fulfillmentStatus || 'unfulfilled').toLowerCase() !== 'fulfilled'
      );
      const nowIso = new Date().toISOString();
      const fulfilledLines: { sku?: string; productId?: string; quantity: number }[] = [];

      for (const ord of unfulfilled) {
        const nextRev = (Number((ord as any)._rev) || 1) + 1;
        const evt = createOrderTimelineEvent(
          (ord as any).timeline,
          'fulfillment',
          'Batch fulfilled via Sidekick Assistant',
          'Sidekick AI',
          { rev: nextRev }
        );
        const updated = {
          ...(ord as any),
          fulfillmentStatus: 'fulfilled',
          status: 'completed',
          _rev: nextRev,
          updatedAt: nowIso,
          timeline: [...(Array.isArray((ord as any).timeline) ? (ord as any).timeline : []), evt],
        };
        if (Array.isArray((ord as any).items)) {
          for (const li of (ord as any).items) {
            fulfilledLines.push({
              sku: li.sku,
              productId: li.productId,
              quantity: Math.max(1, Number(li.quantity || li.qty) || 1),
            });
          }
        }
        window.dispatchEvent(new CustomEvent('nexus:save-order', { detail: updated }));
        await saveOrder(updated as any).catch(() => {});
      }

      if (fulfilledLines.length > 0) {
        updateAdminState((prev) => ({
          ...prev,
          products: commitOrderInventory(
            prev.products,
            fulfilledLines,
            'fulfill',
            'Sidekick AI'
          ).products,
        }));
      }

      navigateModule('ORDERS', 'orders');
      showToast(
        unfulfilled.length > 0
          ? `Fulfilled ${unfulfilled.length} pending order(s) & updated stock`
          : 'All active orders are already fulfilled'
      );
      return;
    }
    if (action.actionType === 'capture_payments') {
      const unpaid = orders.filter((o) => {
        const st = String(o.status || '').toLowerCase();
        const pay = String(o.paymentStatus || 'unpaid').toLowerCase();
        return st !== 'cancelled' && pay !== 'paid' && pay !== 'refunded';
      });
      const nowIso = new Date().toISOString();
      for (const ord of unpaid) {
        const nextRev = (Number((ord as any)._rev) || 1) + 1;
        const evt = createOrderTimelineEvent(
          (ord as any).timeline,
          'payment',
          'Captured pending payment via Sidekick Assistant',
          'Sidekick AI',
          { rev: nextRev }
        );
        const updated = {
          ...(ord as any),
          paymentStatus: 'paid',
          _rev: nextRev,
          updatedAt: nowIso,
          timeline: [...(Array.isArray((ord as any).timeline) ? (ord as any).timeline : []), evt],
        };
        window.dispatchEvent(new CustomEvent('nexus:save-order', { detail: updated }));
        await saveOrder(updated as any).catch(() => {});
      }
      navigateModule('ORDERS', 'orders');
      showToast(
        unpaid.length > 0
          ? `Captured ${unpaid.length} pending payment(s)`
          : 'All active payments are already settled'
      );
    }
  };

  const getActiveSubTab = (modId: ShopifyModuleId): string | undefined => {
    if (modId === 'ORDERS') return ordersSubTab;
    if (modId === 'PRODUCTS') return productsSubTab;
    if (modId === 'CUSTOMERS') return customersSubTab;
    if (modId === 'GROWTH') return growthSubTab;
    if (modId === 'ANALYTICS') return analyticsSubTab;
    if (modId === 'ONLINE_STORE') return onlineStoreSubTab;
    if (modId === 'SETTINGS') return settingsSubTab;
    return undefined;
  };

  const scopedStoreOrders =
    activeBrand === 'ALL' ? storeOrders : storeOrders.filter((o) => o.brandId === activeBrand);
  const scopedStoreProducts =
    activeBrand === 'ALL' ? storeProducts : storeProducts.filter((p) => p.brandId === activeBrand);
  const scopedStoreBuyers =
    activeBrand === 'ALL' ? storeBuyers : storeBuyers.filter((b) => b.brandId === activeBrand);

  const activeOrders = orders.filter((o) => String(o.status || '').toLowerCase() !== 'cancelled');
  const activeCatalogCount = adminState.products.filter((p) => p.status !== 'Archived').length;

  const liveOrdersTotal = scopedStoreOrders.length > 0 ? scopedStoreOrders.length : activeOrders.length;
  const liveProductsTotal =
    scopedStoreProducts.length > 0
      ? scopedStoreProducts.filter((p) => p.status !== 'Archived').length
      : Math.max(activeCatalogCount, products.length);
  const liveCustomersTotal =
    scopedStoreBuyers.length > 0 ? scopedStoreBuyers.length : customers.length || 15286;

  const badgeCounts: Record<string, string> = {
    orders: liveOrdersTotal.toLocaleString(),
    products: liveProductsTotal.toLocaleString(),
    customers: liveCustomersTotal.toLocaleString(),
    suppliers: '2,749',
    channels: '4',
  };

  const unfulfilledCount =
    scopedStoreOrders.length > 0
      ? scopedStoreOrders.filter((o) => o.fulfillmentStatus === 'Unfulfilled').length
      : activeOrders.filter(
          (o) => String(o.fulfillmentStatus || 'unfulfilled').toLowerCase() !== 'fulfilled'
        ).length;
  const unpaidCount =
    scopedStoreOrders.length > 0
      ? scopedStoreOrders.filter((o) => o.financialStatus === 'Pending' || o.financialStatus === 'Authorized').length
      : activeOrders.filter((o) => {
          const pay = String(o.paymentStatus || 'unpaid').toLowerCase();
          return pay !== 'paid' && pay !== 'refunded';
        }).length;
  const lowStockCount =
    scopedStoreProducts.length > 0
      ? scopedStoreProducts.filter((p) => p.status !== 'Archived' && p.totalAvailable <= 20).length
      : adminState.products.filter((p) => p.status !== 'Archived' && p.available <= 20).length;

  const isFullscreenCustomizer = activeMod === 'ONLINE_STORE' && onlineStoreSubTab === 'customizer';

  const topNavItems = SHOPIFY_NAV_ITEMS.filter((i) => i.id !== 'SETTINGS');
  const settingsNavItem = SHOPIFY_NAV_ITEMS.find((i) => i.id === 'SETTINGS');

  return (
    <div className="shopify-admin-shell fixed inset-0 z-40 flex flex-col bg-[#F1F1F1] text-[#303030] font-sans">
      {/* Shopify Admin Dark Top Bar */}
      <header className="h-14 shrink-0 bg-[#1A1A1A] text-white px-3 sm:px-4 flex items-center justify-between gap-3 z-40">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            className="md:hidden w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-zinc-200 cursor-pointer"
            aria-label="Toggle navigation"
          >
            {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            title={sidebarCollapsed ? 'Expand navigation rail' : 'Collapse navigation rail'}
            className="hidden md:flex w-8 h-8 rounded-lg hover:bg-white/10 items-center justify-center text-zinc-300 cursor-pointer shrink-0"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => navigateModule('HOME')}
            className="flex items-center gap-2.5 cursor-pointer shrink-0"
          >
            {/* Shopify Green Shopping Bag Mark */}
            <span className="w-7 h-7 rounded-lg bg-[#95BF47] flex items-center justify-center shadow-xs shrink-0">
              <ShoppingBag className="w-4 h-4 text-[#1A1A1A]" strokeWidth={2.4} />
            </span>
            <span className="text-sm font-bold tracking-tight text-white whitespace-nowrap hidden sm:inline">
              Hands &amp; Head
            </span>
          </button>

          <BrandSwitcher />
        </div>

        {/* Center Global Search Pill */}
        <button
          type="button"
          onClick={() => setCmdPaletteOpen(true)}
          className="flex-1 max-w-lg h-9 px-3 rounded-lg bg-[#303030] hover:bg-[#3B3B3B] border border-[#424242] text-zinc-300 text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            <span className="truncate">Search SKUs, orders, buyers, brands, Sidekick...</span>
          </span>
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-[#1A1A1A] text-[10px] font-mono text-zinc-300 border border-[#424242]">
            Ctrl K
          </kbd>
        </button>

        {/* Right Controls: Toast / Sidekick Drawer / Alerts / Classic Switcher / Owner */}
        <div className="flex items-center gap-2 relative">
          {actionToast && (
            <span className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#008060] text-white text-[11px] font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {actionToast}
            </span>
          )}

          <button
            type="button"
            onClick={toggleSidekickDrawer}
            title="Toggle Sidekick Drawer"
            className={`h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              sidekickDrawerOpen
                ? 'bg-[#95BF47] text-[#1A1A1A]'
                : 'hover:bg-[#303030] text-zinc-200'
            }`}
          >
            <Sparkles className={`w-4 h-4 ${sidekickDrawerOpen ? 'text-[#1A1A1A]' : 'text-[#95BF47]'}`} />
            <span className="hidden xl:inline">Sidekick</span>
          </button>

          <button
            type="button"
            onClick={() => setNotificationsOpen((v) => !v)}
            title="Alerts"
            className="w-8 h-8 rounded-lg hover:bg-[#303030] text-zinc-200 flex items-center justify-center relative cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {(unfulfilledCount > 0 || unpaidCount > 0 || lowStockCount > 0) && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#95BF47]" />
            )}
          </button>

          {notificationsOpen && (
            <div className="absolute right-0 top-11 w-72 bg-white text-[#303030] border border-[#D4D4D4] rounded-xl shadow-2xl p-3 z-50 text-xs space-y-2">
              <div className="font-bold border-b border-[#EBEBEB] pb-1.5 flex items-center justify-between">
                <span>Store Alerts</span>
                <button type="button" onClick={() => setNotificationsOpen(false)} className="text-[#616161] cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen(false);
                  navigateModule('ORDERS', 'orders');
                }}
                className="w-full text-left p-2 rounded-lg hover:bg-[#F7F7F7] cursor-pointer"
              >
                <div className="font-semibold">{unfulfilledCount} orders awaiting fulfillment</div>
                <div className="text-[11px] text-[#616161]">Dispatch via Steadfast or DHL</div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen(false);
                  navigateModule('ORDERS', 'orders');
                }}
                className="w-full text-left p-2 rounded-lg hover:bg-[#F7F7F7] cursor-pointer"
              >
                <div className="font-semibold">{unpaidCount} payments awaiting capture</div>
                <div className="text-[11px] text-[#616161]">Review COD &amp; authorized invoices</div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen(false);
                  navigateModule('PRODUCTS', 'inventory');
                }}
                className="w-full text-left p-2 rounded-lg hover:bg-[#F7F7F7] cursor-pointer"
              >
                <div className="font-semibold">{lowStockCount} low-stock SKUs (&le; 20 units)</div>
                <div className="text-[11px] text-[#616161]">Review inventory or create PO</div>
              </button>
            </div>
          )}

          {/* Classic OS | Cockpit OS Switcher */}
          <div className="hidden sm:inline-flex items-center p-0.5 rounded-lg bg-[#303030] border border-[#424242]">
            <button
              type="button"
              onClick={onSwitchToClassic}
              className="px-2.5 py-1 rounded-md text-[11px] font-semibold text-zinc-300 hover:text-white cursor-pointer whitespace-nowrap"
            >
              Classic OS
            </button>
            <button
              type="button"
              className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[#95BF47] text-[#1A1A1A] cursor-pointer whitespace-nowrap"
            >
              Cockpit OS
            </button>
          </div>

          <button
            type="button"
            onClick={() => navigateModule('SETTINGS', 'profile')}
            className="inline-flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-[#303030] cursor-pointer shrink-0"
          >
            <span className="w-7 h-7 rounded-md bg-[#008060] text-white text-xs font-bold flex items-center justify-center">
              RH
            </span>
            <span className="hidden lg:inline text-xs font-semibold text-white whitespace-nowrap">
              {adminState.settings.profile.name}
            </span>
          </button>
        </div>
      </header>

      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        {/* Collapsible Left Shopify Admin Navigation Rail */}
        <aside
          className={`${
            mobileNavOpen ? 'fixed inset-y-14 left-0 z-40 flex' : 'hidden md:flex'
          } ${
            sidebarCollapsed ? 'w-16 px-1.5' : 'w-60 px-2.5'
          } shrink-0 bg-[#EBEBEB] border-r border-[#DCDCDC] flex-col justify-between overflow-y-auto py-3 transition-all duration-150`}
        >
          <nav className="space-y-0.5">
            {topNavItems.map((item) => {
              const active = activeMod === item.id;
              const badge = item.badgeKey ? badgeCounts[item.badgeKey] : undefined;
              const currentSub = getActiveSubTab(item.id);
              return (
                <div key={item.id}>
                  <button
                    type="button"
                    title={sidebarCollapsed ? `${item.label}${badge ? ` (${badge})` : ''}` : undefined}
                    onClick={() => navigateModule(item.id)}
                    className={`w-full ${
                      sidebarCollapsed ? 'px-2 justify-center' : 'px-2.5 justify-between'
                    } py-1.5 rounded-lg text-[13px] flex items-center gap-2 cursor-pointer transition-colors ${
                      active
                        ? 'bg-white text-[#1A1A1A] font-semibold shadow-xs'
                        : 'text-[#4A4A4A] hover:bg-[#E1E1E1] hover:text-[#1A1A1A] font-medium'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className={active ? 'text-[#1A1A1A]' : 'text-[#616161]'}>{ICONS[item.id]}</span>
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                    </span>
                    {!sidebarCollapsed && badge && (
                      <span className="text-[11px] font-semibold text-[#525252] tabular-nums shrink-0">
                        {badge}
                      </span>
                    )}
                  </button>

                  {!sidebarCollapsed && active && item.subItems && item.subItems.length > 0 && (
                    <div className="ml-6 pl-2.5 border-l border-[#D4D4D4] my-1 space-y-0.5">
                      {item.subItems.map((sub) => {
                        const subActive = currentSub === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => navigateModule(item.id, sub.id)}
                            className={`w-full text-left px-2 py-1 rounded-md text-xs cursor-pointer ${
                              subActive
                                ? 'bg-white/80 text-[#1A1A1A] font-semibold'
                                : 'text-[#616161] hover:text-[#1A1A1A] hover:bg-[#E1E1E1]'
                            }`}
                          >
                            {sub.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Bottom Pinned Settings + Classic Fallback */}
          <div className="pt-3 mt-3 border-t border-[#DCDCDC] space-y-1">
            {settingsNavItem && (
              <div>
                <button
                  type="button"
                  title={sidebarCollapsed ? 'Settings' : undefined}
                  onClick={() => navigateModule('SETTINGS')}
                  className={`w-full ${
                    sidebarCollapsed ? 'px-2 justify-center' : 'px-2.5'
                  } py-1.5 rounded-lg text-[13px] flex items-center gap-2.5 cursor-pointer ${
                    activeMod === 'SETTINGS'
                      ? 'bg-white text-[#1A1A1A] font-semibold shadow-xs'
                      : 'text-[#4A4A4A] hover:bg-[#E1E1E1] font-medium'
                  }`}
                >
                  <Settings className="w-4 h-4 text-[#616161] shrink-0" />
                  {!sidebarCollapsed && <span>Settings</span>}
                </button>
                {!sidebarCollapsed && activeMod === 'SETTINGS' && settingsNavItem.subItems && (
                  <div className="ml-6 pl-2.5 border-l border-[#D4D4D4] my-1 space-y-0.5">
                    {settingsNavItem.subItems.map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => navigateModule('SETTINGS', sub.id)}
                        className={`w-full text-left px-2 py-1 rounded-md text-xs cursor-pointer ${
                          settingsSubTab === sub.id
                            ? 'bg-white/80 text-[#1A1A1A] font-semibold'
                            : 'text-[#616161] hover:text-[#1A1A1A]'
                        }`}
                      >
                        {sub.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={onSwitchToClassic}
              className="md:hidden w-full px-2.5 py-1.5 rounded-lg bg-[#303030] text-white text-xs font-semibold text-center cursor-pointer"
            >
              Switch to Classic OS
            </button>
          </div>
        </aside>

        {/* Main Workspace Canvas */}
        <main className="flex-1 min-w-0 overflow-y-auto bg-[#F1F1F1]">
          <UnsavedChangesBar />
          <div className="p-4 sm:p-6 pb-16 max-w-[1440px] mx-auto">
            {activeMod === 'HOME' && (
              <div className="space-y-8">
                <ShopifyHomeView
                  orders={orders}
                  customersCount={customers.length || 15286}
                  adminState={adminState}
                  recents={recents}
                  onPushRecent={(p) => setRecents((prev) => [p, ...prev.filter((x) => x !== p)].slice(0, 8))}
                  onNavigate={navigateModule}
                  onExecuteSidekickAction={(act) => void handleExecuteSidekickAction(act)}
                  onOpenVoice={onOpenVoice}
                />
                <HighScaleOperationsLedger
                  onOpenProduct={(productId) => {
                    setSelectedProductId(productId);
                    navigateModule('PRODUCTS', 'products');
                  }}
                  onOpenOrder={(orderId) => {
                    setSelectedOrderId(orderId);
                    navigateModule('ORDERS', 'orders');
                  }}
                />
              </div>
            )}

            {activeMod === 'ORDERS' && (
              <ShopifyOrdersWorkspace
                subTab={ordersSubTab}
                onChangeSubTab={setOrdersSubTab}
                orders={orders}
                adminState={adminState}
                onUpdateAdminState={updateAdminState}
                onOpenDrawer={setDrawerPayload}
                onOpenLogistics={() => openLegacyModuleFromCockpit('LogisticsSettlementHub', onSwitchToClassic)}
              />
            )}

            {activeMod === 'PRODUCTS' && (
              <ShopifyProductsWorkspace
                subTab={productsSubTab}
                onChangeSubTab={setProductsSubTab}
                adminState={adminState}
                onUpdateAdminState={updateAdminState}
                initialVertical={selectedVertical}
                onOpenAssistant={onOpenAssistant}
                onOpenTechPack={onOpenTechPack}
                onOpenVoice={onOpenVoice}
              />
            )}

            {activeMod === 'CUSTOMERS' && (
              <ShopifyCustomersWorkspace
                subTab={customersSubTab}
                onChangeSubTab={setCustomersSubTab}
                customers={customers}
                adminState={adminState}
                onUpdateAdminState={updateAdminState}
                onOpenLegacyB2B={() => openLegacyModuleFromCockpit('B2BDealEngine', onSwitchToClassic)}
              />
            )}

            {activeMod === 'GROWTH' && (
              <ShopifyGrowthWorkspace
                subTab={growthSubTab}
                onChangeSubTab={setGrowthSubTab}
                adminState={adminState}
                onUpdateAdminState={updateAdminState}
              />
            )}

            {activeMod === 'CONTENT' && (
              <ShopifyContentWorkspace adminState={adminState} onUpdateAdminState={updateAdminState} />
            )}

            {activeMod === 'MARKETS' && (
              <ShopifyMarketsWorkspace adminState={adminState} onUpdateAdminState={updateAdminState} />
            )}

            {activeMod === 'ANALYTICS' && (
              <ShopifyAnalyticsWorkspace
                subTab={analyticsSubTab}
                onChangeSubTab={setAnalyticsSubTab}
                orders={orders}
                adminState={adminState}
              />
            )}

            {(activeMod === 'AGENTIC' || activeMod === 'AI_SETTINGS') && (
              <ShopifyAgenticWorkspace
                adminState={adminState}
                onUpdateAdminState={updateAdminState}
                runningAgent={runningAgent}
                lastSwarmRun={lastSwarmRun}
                swarmError={swarmError}
                swarmApplying={swarmApplying}
                onRunAgent={(id) => void runSwarm(id)}
                onApplySwarmChanges={() => void applySwarmChanges()}
                onOpenDriveStudio={() => openDriveStudio('ALL')}
                onOpenAssistant={() => onOpenAssistant()}
                onOpenVoice={onOpenVoice}
                onOpenVault={(t) => onOpenVault(t)}
              />
            )}

            {activeMod === 'ONLINE_STORE' && (
              <ShopifyOnlineStoreWorkspace
                subTab={onlineStoreSubTab}
                onChangeSubTab={setOnlineStoreSubTab}
                adminState={adminState}
                onUpdateAdminState={updateAdminState}
              />
            )}

            {activeMod === 'CHANNELS' && (
              <div className="shopify-card p-4 bg-[#111316] text-zinc-100 rounded-xl overflow-hidden">
                <ShopifySalesChannelsView
                  onOpenDriveStudio={() => openDriveStudio('ALL')}
                  onOpenDrawer={setDrawerPayload}
                />
              </div>
            )}

            {activeMod === 'SUPPLIERS' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h1 className="text-[20px] font-bold text-[#303030] tracking-tight">Exporters &amp; Factory SLA</h1>
                    <p className="text-xs text-[#616161]">
                      2,749 Bangladesh certified exporters, leather ateliers &amp; floor line SLA tracking
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="inline-flex bg-[#E3E3E3] p-0.5 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setSuppliersTab('exporters')}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                          suppliersTab === 'exporters' ? 'bg-white text-[#303030]' : 'text-[#616161]'
                        }`}
                      >
                        Exporters (2,749)
                      </button>
                      <button
                        type="button"
                        onClick={() => setSuppliersTab('sla')}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                          suppliersTab === 'sla' ? 'bg-white text-[#303030]' : 'text-[#616161]'
                        }`}
                      >
                        Factory SLA Tracker
                      </button>
                    </div>
                    <button type="button" onClick={onOpenTechPack} className="shopify-btn-primary">
                      + Tech-Pack PO
                    </button>
                  </div>
                </div>

                <div className="shopify-card p-4 bg-[#111316] text-zinc-100 rounded-xl overflow-hidden">
                  {suppliersTab === 'exporters' ? (
                    <SuppliersCockpitView
                      onSelectSupplierDrawer={(supplier, initialTab) =>
                        setDrawerPayload({ kind: 'supplier', supplier, initialTab })
                      }
                    />
                  ) : (
                    <FactorySlaCockpitView onOpenTechPack={onOpenTechPack} />
                  )}
                </div>
              </div>
            )}

            {activeMod === 'FINANCE' && (
              <div className="shopify-card p-4 bg-[#111316] text-zinc-100 rounded-xl overflow-hidden">
                <ShopifyFinanceView
                  onSwitchToClassic={onSwitchToClassic}
                  onOpenLogistics={() => openLegacyModuleFromCockpit('LogisticsSettlementHub', onSwitchToClassic)}
                  onOpenDrawer={setDrawerPayload}
                />
              </div>
            )}

            {activeMod === 'SETTINGS' && (
              <ShopifySettingsWorkspace
                subTab={settingsSubTab}
                onChangeSubTab={setSettingsSubTab}
                adminState={adminState}
                onUpdateAdminState={updateAdminState}
                onSwitchToClassic={onSwitchToClassic}
                onOpenTechPack={onOpenTechPack}
                onOpenVoice={onOpenVoice}
                onOpenAssistant={() => onOpenAssistant()}
                onOpenVault={onOpenVault}
              />
            )}

            {/* Persistent Docked Sidekick Bar across sub-views when right drawer is closed */}
            {activeMod !== 'HOME' && !isFullscreenCustomizer && !sidekickDrawerOpen && (
              <DockableSidekickBar
                orders={orders}
                customersCount={customers.length || 15286}
                adminState={adminState}
                recents={recents}
                onPushRecent={(p) => setRecents((prev) => [p, ...prev.filter((x) => x !== p)].slice(0, 8))}
                onExecuteAction={(act) => void handleExecuteSidekickAction(act)}
                onOpenVoice={onOpenVoice}
              />
            )}
          </div>
        </main>

        {/* Right-Side State-Aware Sidekick Drawer */}
        <SidekickDrawer activeMod={activeMod} onNavigate={navigateModule} />
      </div>

      <CockpitActionDrawer
        payload={drawerPayload}
        onClose={() => setDrawerPayload(null)}
        onOpenDriveStudio={() => openDriveStudio('ALL')}
        onSwitchToClassic={onSwitchToClassic}
      />

      <GlobalCommandPalette
        open={cmdPaletteOpen}
        customers={customers}
        orders={orders}
        products={products}
        onClose={() => setCmdPaletteOpen(false)}
        onNavigateModule={(mod) =>
          navigateModule(
            mod,
            mod === 'PRODUCTS' ? 'products' : mod === 'ORDERS' ? 'orders' : undefined
          )
        }
        onSelectPromoVertical={(v) => openDriveStudio(v)}
        onRunAgent={(agentId) => {
          navigateModule('AGENTIC');
          void runSwarm(agentId);
        }}
        onOpenDrawer={setDrawerPayload}
        onOpenVault={onOpenVault}
        onSwitchToClassic={onSwitchToClassic}
      />
    </div>
  );
};
