import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { syncEntityFromUrl, useRealDataVault } from '../engine/realDataVault';
import { tr } from '../i18n/translations';
import { BuilderStoreProvider, useBuilderStore } from '../store/builderStore';
import { AgenticSwarmDeck } from './ai/AgenticSwarmDeck';
import { AiFirstHomeStage } from './ai/AiFirstHomeStage';
import { ClassicWorkspace } from './classic/ClassicWorkspace';
import { AdminSidebar } from './layout/AdminSidebar';
import { CommandSearchModal } from './layout/CommandSearchModal';
import { TopCommandBar } from './layout/TopCommandBar';
import { getShellTokens } from './layout/themeTokens';
import { JsonSchemaDrawer } from './online-store/JsonSchemaDrawer';
import { OnlineStoreHub } from './online-store/OnlineStoreHub';
import { AnalyticsPanel } from './panels/AnalyticsPanel';
import { ContentPanel } from './panels/ContentPanel';
import { CustomersPanel } from './panels/CustomersPanel';
import { DiscountsPanel } from './panels/DiscountsPanel';
import { GrowthPanel } from './panels/GrowthPanel';
import { MarketsPanel } from './panels/MarketsPanel';
import { OrdersPanel } from './panels/OrdersPanel';
import { ProductsPanel } from './panels/ProductsPanel';
import { SettingsPanel } from './panels/SettingsPanel';
import { AndroidMobileStage } from './mobile/AndroidMobileStage';
import { NativeLiveBrowserModal } from './rawx/NativeLiveBrowserModal';
import { FloatingRawxDeck } from './rawx/FloatingRawxDeck';
import { BillingNagadPaypalModal, BillingStudioPanel } from './saas/BillingNagadPaypalModal';
import { GoogleAuthModal } from './saas/GoogleAuthModal';
import { ProSyncDrawer } from './saas/ProSyncDrawer';
import { SaasSalesLandingPage } from './saas/SaasSalesLandingPage';
import { ShopifyBridgeDrawer } from './saas/ShopifyBridgeDrawer';
import { SuppliersScaleView } from './suppliers/SuppliersScaleView';
import { EyeOfAiStudio } from './vision/EyeOfAiStudio';
import { QuickAddEntityKind, UniversalQuickAddModal } from './cms/UniversalQuickAddModal';
import { RetailPosTerminalPanel } from './pos/RetailPosTerminalPanel';
import { MediaVaultCommandCenter } from './media-vault/MediaVaultCommandCenter';
import { SubdomainMode } from '../types/mediaVault';

interface HandsAndHeadPlatformProps {
  onSwitchToClassic?: () => void;
  onSwitchSubdomain?: (mode: SubdomainMode) => void;
}

const ShellWorkspace: React.FC<HandsAndHeadPlatformProps> = ({
  onSwitchToClassic,
  onSwitchSubdomain,
}) => {
  const { state, dispatch } = useBuilderStore();
  const vault = useRealDataVault();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddEntity, setQuickAddEntity] = useState<QuickAddEntityKind>('order');
  const t = getShellTokens(state.osVisualMode);

  useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<QuickAddEntityKind | undefined>).detail;
      if (detail) setQuickAddEntity(detail);
      setQuickAddOpen(true);
    };
    window.addEventListener('hh:open-quick-add', handler);
    return () => window.removeEventListener('hh:open-quick-add', handler);
  }, []);

  useEffect(() => {
    const timers: ReturnType<typeof setInterval>[] = [];
    (['customers', 'suppliers', 'orders', 'products'] as const).forEach((ent) => {
      const cfg = vault.syncEndpoints[ent];
      if (cfg.url && cfg.autoSyncMinutes > 0) {
        const timer = setInterval(() => {
          void syncEntityFromUrl({
            entity: ent,
            url: cfg.url,
            mode: cfg.mode,
            sourceLabel: cfg.sourceLabel,
            autoSyncMinutes: cfg.autoSyncMinutes,
          });
        }, cfg.autoSyncMinutes * 60 * 1000);
        timers.push(timer);
      }
    });
    return () => {
      timers.forEach((id) => clearInterval(id));
    };
  }, [vault.syncEndpoints]);

  const renderPanel = () => {
    if (state.androidMode) {
      return <AndroidMobileStage onSwitchToClassic={onSwitchToClassic} />;
    }
    if (state.osVisualMode === 'Billing Studio') {
      return <BillingStudioPanel />;
    }
    if (state.osVisualMode === 'Eye of AI') {
      return <EyeOfAiStudio />;
    }

    switch (state.activeNav) {
      case 'Home':
        return (
          <AiFirstHomeStage
            showClassicOverview={state.osVisualMode === 'Classic OS'}
            onSwitchToClassic={onSwitchToClassic}
          />
        );
      case 'Orders':
        return <OrdersPanel />;
      case 'Products':
        return <ProductsPanel />;
      case 'Customers':
        return <CustomersPanel />;
      case 'Suppliers':
        return <SuppliersScaleView />;
      case 'Growth':
        return <GrowthPanel />;
      case 'Content':
        return <ContentPanel />;
      case 'Media Vault':
        return (
          <MediaVaultCommandCenter
            mode="embedded"
            initialSubdomain="xvideos"
            onSwitchSubdomain={onSwitchSubdomain}
          />
        );
      case 'Markets':
        return <MarketsPanel />;
      case 'Analytics':
        return <AnalyticsPanel />;
      case 'Online Store':
        return <OnlineStoreHub />;
      case 'POS':
        return <RetailPosTerminalPanel />;
      case 'Agentic':
        return <AgenticSwarmDeck variant="panel" />;
      case 'SaaS Sales':
        return <SaasSalesLandingPage />;
      case 'Discounts':
        return <DiscountsPanel />;
      case 'Settings':
        return <SettingsPanel />;
      default:
        return <AiFirstHomeStage />;
    }
  };

  return (
    <div
      className={`hh-platform-shell fixed inset-0 z-[9900] flex flex-col ${t.canvasBg} ${t.textPrimary} overflow-hidden`}
    >
      <TopCommandBar
        mobileMenuOpen={mobileMenuOpen}
        onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)}
        onSwitchToClassic={onSwitchToClassic}
        onOpenQuickAdd={() => {
          setQuickAddEntity('order');
          setQuickAddOpen(true);
        }}
      />

      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 top-14 z-30 bg-black/60 md:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}

        <AdminSidebar
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onSwitchToClassic={onSwitchToClassic}
        />

        <main
          className={`flex-1 min-w-0 overflow-y-auto ${
            state.activeNav === 'Online Store' &&
            state.onlineStoreSubView === 'Live Customizer' &&
            state.osVisualMode !== 'Billing Studio' &&
            state.osVisualMode !== 'Eye of AI'
              ? 'p-2 sm:p-3'
              : 'p-4 sm:p-6'
          }`}
        >
          <div
            className={`${
              state.activeNav === 'Online Store' &&
              state.onlineStoreSubView === 'Live Customizer' &&
              state.osVisualMode !== 'Billing Studio' &&
              state.osVisualMode !== 'Eye of AI'
                ? 'w-full space-y-2'
                : 'max-w-[1440px] mx-auto space-y-6'
            }`}
          >
            {renderPanel()}
          </div>
        </main>

        {state.swarmDockOpen && (
          <aside className="fixed inset-y-14 right-0 w-full max-w-[420px] xl:static xl:w-[420px] shrink-0 border-l border-white/10 bg-[#050507] z-30 shadow-2xl xl:shadow-none overflow-hidden">
            <AgenticSwarmDeck
              variant="dock"
              onCloseDock={() => dispatch({ type: 'SET_SWARM_DOCK_OPEN', payload: false })}
            />
          </aside>
        )}
      </div>

      {/* Subtle Legacy Bridge Trigger only when Classic OS fallback is passed */}
      {onSwitchToClassic && state.activeNav === 'Settings' && (
        <div className="fixed bottom-4 left-4 z-30 hidden md:block">
          <button
            type="button"
            onClick={onSwitchToClassic}
            title="Switch to Classic Nexus Shell"
            className={`px-2.5 py-1 rounded text-[10px] font-mono border ${t.border} ${t.surfaceBg} ${t.textMuted} hover:text-zinc-100 cursor-pointer`}
          >
            {tr(state.locale, 'classicTerminal')}
          </button>
        </div>
      )}

      <CommandSearchModal onSwitchToClassic={onSwitchToClassic} />
      <JsonSchemaDrawer />
      <GoogleAuthModal />
      <BillingNagadPaypalModal />
      <ProSyncDrawer />
      <NativeLiveBrowserModal />
      <ShopifyBridgeDrawer
        open={state.shopifyDrawerOpen}
        onClose={() => dispatch({ type: 'SET_SHOPIFY_DRAWER_OPEN', payload: false })}
      />
      <UniversalQuickAddModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        defaultEntity={quickAddEntity}
      />

      {state.activeNav === 'Home' &&
        !state.androidMode &&
        !state.liveBrowserOpen &&
        state.osVisualMode !== 'Billing Studio' &&
        state.osVisualMode !== 'Eye of AI' && <FloatingRawxDeck />}

      {state.toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 px-3.5 py-2 rounded-md bg-[#0C0C10] border border-[#e11d48] text-white text-xs font-mono shadow-2xl flex items-center gap-3">
          <span>{state.toastMessage}</span>
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_TOAST', payload: null })}
            title="Dismiss"
            aria-label="Dismiss notification"
            className="text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

export const HandsAndHeadPlatform: React.FC<HandsAndHeadPlatformProps> = ({
  onSwitchToClassic,
  onSwitchSubdomain,
}) => {
  return (
    <BuilderStoreProvider>
      <ShellWorkspace
        onSwitchToClassic={onSwitchToClassic}
        onSwitchSubdomain={onSwitchSubdomain}
      />
    </BuilderStoreProvider>
  );
};

export default HandsAndHeadPlatform;
