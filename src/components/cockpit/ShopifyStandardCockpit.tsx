import React, { useEffect, useState } from 'react';
import { Home, ShoppingBag, Package, Users, Factory, Store, Wallet, Sparkles, Sun, Moon } from 'lucide-react';
import { SHOPIFY_NAV_ITEMS, ShopifyModuleId, openLegacyModuleFromCockpit } from './shopifyCockpitConfig';
import { ShopifyPrimaryModules } from './ShopifyPrimaryModules';
import { ShopifySalesChannelsView, ShopifyFinanceView, ShopifyAiSettingsView } from './ShopifyChannelsAndFinance';
import { CockpitActionDrawer, CockpitDrawerPayload } from './CockpitActionDrawer';
import { GlobalCommandPalette } from './GlobalCommandPalette';
import { SwarmStatusStrip } from './SwarmStatusStrip';
import { SwarmAgentId, SwarmRunResult, mapSwarmPatchesToProducts } from './swarmAgentConfig';
import { PromoVerticalTag, SellerOsProduct, sanitizeChannelIsolation } from '../seller-os/sellerOsTypes';
import { buildDefaultVolumeLadder, publishApprovedCatalog } from '../../services/driveCatalogPublisher';
import { CustomerRecord, OrderRecord, ProductRecord } from '../../lib/persistence';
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
  SUPPLIERS: <Factory className="w-4 h-4" />,
  CHANNELS: <Store className="w-4 h-4" />,
  FINANCE: <Wallet className="w-4 h-4" />,
  AI_SETTINGS: <Sparkles className="w-4 h-4" />,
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
  const [activeMod, setActiveMod] = useState<ShopifyModuleId>('HOME');
  const [selectedVertical, setSelectedVertical] = useState<PromoVerticalTag | 'ALL'>('ALL');
  const [drawerPayload, setDrawerPayload] = useState<CockpitDrawerPayload>(null);
  const [cmdPaletteOpen, setCmdPaletteOpen] = useState(false);
  const [runningAgent, setRunningAgent] = useState<SwarmAgentId | null>(null);
  const [lastSwarmRun, setLastSwarmRun] = useState<SwarmRunResult | null>(null);
  const [swarmError, setSwarmError] = useState<string | null>(null);
  const [swarmApplying, setSwarmApplying] = useState(false);
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : true
  );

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

  const toggleTheme = () => {
    const w = window as any;
    if (w.NexTheme?.toggle) w.NexTheme.toggle();
    setIsDark(document.documentElement.classList.contains('dark'));
  };

  const openDriveStudio = (vertical: PromoVerticalTag | 'ALL' = 'ALL') => {
    setSelectedVertical(vertical);
    setActiveMod('PRODUCTS');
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
    } catch (err: any) {
      setSwarmError(err?.message || 'Unable to execute AI Swarm right now.');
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
    } catch (err: any) {
      setSwarmError(err?.message || 'Failed applying Swarm updates.');
    } finally {
      setSwarmApplying(false);
    }
  };

  const badgeCounts = {
    orders: String(orders.length),
    products: String(products.length || 'STUDIO'),
    customers: (customers.length || 15286).toLocaleString(),
    suppliers: '2,749',
    channels: '3',
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#0a0a0a] text-zinc-100">
      <header className="h-12 shrink-0 border-b border-[#242424] bg-[#0a0a0a] px-3 sm:px-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 bg-[#e11d48] flex items-center justify-center font-mono text-xs font-black text-white shrink-0">
            H&amp;H
          </div>
          <div className="truncate">
            <span className="font-mono text-xs font-bold tracking-wider uppercase text-white">HANDS &amp; HEAD</span>
            <span className="hidden sm:inline font-mono text-[10px] text-zinc-400 ml-2">Storyboard Command Cockpit</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            title="Toggle Dark / Light Mode"
            className="p-1.5 border border-[#242424] bg-[#111316] text-zinc-300 hover:text-white cursor-pointer"
          >
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>

          <div className="inline-flex items-center p-0.5 border border-[#242424] bg-[#111316]">
            <button
              type="button"
              onClick={onSwitchToClassic}
              className="px-2.5 py-1 font-mono text-[10px] font-bold text-zinc-400 hover:text-white cursor-pointer"
            >
              Classic OS
            </button>
            <button
              type="button"
              className="px-2.5 py-1 font-mono text-[10px] font-bold bg-[#e11d48] text-white cursor-pointer"
            >
              Cockpit OS
            </button>
          </div>
        </div>
      </header>

      <SwarmStatusStrip
        running={runningAgent !== null}
        lastRun={lastSwarmRun}
        onRunFullSwarm={() => {
          setActiveMod('AI_SETTINGS');
          void runSwarm('all');
        }}
        onOpenSwarmHub={() => setActiveMod('AI_SETTINGS')}
        onOpenCommandPalette={() => setCmdPaletteOpen(true)}
      />

      <div className="flex-1 min-h-0 flex overflow-hidden">
        <aside className="w-52 shrink-0 border-r border-[#242424] bg-[#0a0a0a] overflow-y-auto p-2 space-y-1 hidden md:block">
          {SHOPIFY_NAV_ITEMS.map((item) => {
            const active = activeMod === item.id;
            const badge = item.badgeKey ? badgeCounts[item.badgeKey] : undefined;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveMod(item.id)}
                className={`w-full text-left px-2.5 py-2 border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#111316] border-[#e11d48] text-white'
                    : 'border-transparent hover:bg-[#111316] text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className={active ? 'text-[#e11d48]' : ''}>{ICONS[item.id]}</span>
                  <div className="min-w-0">
                    <div className="font-mono text-[11px] font-bold truncate">{item.label}</div>
                    <div className="font-mono text-[9px] text-zinc-500 truncate">{item.subLabel}</div>
                  </div>
                </div>
                {badge && (
                  <span className="px-1.5 py-0.5 bg-[#0a0a0a] border border-[#242424] font-mono text-[9px] text-zinc-300 shrink-0 tabular-nums">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        <main className="flex-1 min-w-0 overflow-y-auto bg-[#0a0a0a]">
          <div className="md:hidden border-b border-[#242424] px-2 py-1.5 flex items-center gap-1 overflow-x-auto">
            {SHOPIFY_NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveMod(item.id)}
                className={`px-2.5 py-1 border font-mono text-[10px] whitespace-nowrap cursor-pointer ${
                  activeMod === item.id ? 'bg-[#e11d48] border-[#e11d48] text-white font-bold' : 'bg-[#111316] border-[#242424] text-zinc-400'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="p-3 sm:p-5 pb-20 max-w-[1600px] mx-auto">
            {(activeMod === 'HOME' ||
              activeMod === 'ORDERS' ||
              activeMod === 'PRODUCTS' ||
              activeMod === 'CUSTOMERS' ||
              activeMod === 'SUPPLIERS') && (
              <ShopifyPrimaryModules
                activeMod={activeMod}
                orders={orders}
                customers={customers}
                productsCount={products.length}
                initialVertical={selectedVertical}
                lastSwarmRun={lastSwarmRun}
                onSelectMod={setActiveMod}
                onOpenDriveStudio={openDriveStudio}
                onOpenDrawer={setDrawerPayload}
                onRunFullSwarm={() => {
                  setActiveMod('AI_SETTINGS');
                  void runSwarm('all');
                }}
                onSwitchToClassic={onSwitchToClassic}
                onOpenTechPack={onOpenTechPack}
                onOpenAssistant={onOpenAssistant}
                onOpenVault={onOpenVault}
              />
            )}
            {activeMod === 'CHANNELS' && (
              <ShopifySalesChannelsView
                onOpenDriveStudio={() => openDriveStudio('ALL')}
                onOpenDrawer={setDrawerPayload}
              />
            )}
            {activeMod === 'FINANCE' && (
              <ShopifyFinanceView
                onSwitchToClassic={onSwitchToClassic}
                onOpenLogistics={() => openLegacyModuleFromCockpit('LogisticsSettlementHub', onSwitchToClassic)}
                onOpenDrawer={setDrawerPayload}
              />
            )}
            {activeMod === 'AI_SETTINGS' && (
              <ShopifyAiSettingsView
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
          </div>
        </main>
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
        onNavigateModule={setActiveMod}
        onSelectPromoVertical={(v) => openDriveStudio(v)}
        onRunAgent={(agentId) => {
          setActiveMod('AI_SETTINGS');
          void runSwarm(agentId);
        }}
        onOpenDrawer={setDrawerPayload}
        onOpenVault={onOpenVault}
        onSwitchToClassic={onSwitchToClassic}
      />
    </div>
  );
};
