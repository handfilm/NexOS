import React, { useState } from 'react';
import { Plus, FileText, QrCode, Megaphone } from 'lucide-react';
import { ShopifyModuleId, openLegacyModuleFromCockpit } from './shopifyCockpitConfig';
import { CockpitHomeOverview } from './CockpitHomeOverview';
import { CockpitDrawerPayload } from './CockpitActionDrawer';
import { MultiSiteDriveStudio } from '../seller-os/MultiSiteDriveStudio';
import { PromoVerticalTag } from '../seller-os/sellerOsTypes';
import { OrdersCockpitView } from './modules/OrdersCockpitView';
import { CatalogCockpitView } from './modules/CatalogCockpitView';
import { CockpitCustomersView } from './modules/CockpitCustomersView';
import { SuppliersCockpitView } from './modules/SuppliersCockpitView';
import { FactorySlaCockpitView } from './modules/FactorySlaCockpitView';
import { SwarmRunResult } from './swarmAgentConfig';
import { CustomerRecord, OrderRecord } from '../../lib/persistence';
import { Product } from '../../services/nexusApi';

export interface ShopifyPrimaryModulesProps {
  activeMod: 'HOME' | 'ORDERS' | 'PRODUCTS' | 'CUSTOMERS' | 'SUPPLIERS';
  orders: OrderRecord[];
  customers: CustomerRecord[];
  productsCount?: number;
  initialVertical: PromoVerticalTag | 'ALL';
  lastSwarmRun: SwarmRunResult | null;
  onSelectMod: (mod: ShopifyModuleId) => void;
  onOpenDriveStudio: (vertical?: PromoVerticalTag | 'ALL') => void;
  onOpenDrawer: (payload: CockpitDrawerPayload) => void;
  onRunFullSwarm: () => void;
  onSwitchToClassic: () => void;
  onOpenTechPack: () => void;
  onOpenAssistant: (prod?: Product) => void;
  onOpenVault: (tab?: 'vault' | 'endpoints' | 'roas') => void;
}

export const ShopifyPrimaryModules: React.FC<ShopifyPrimaryModulesProps> = ({
  activeMod,
  orders,
  customers,
  productsCount = 48,
  initialVertical,
  lastSwarmRun,
  onSelectMod,
  onOpenDriveStudio,
  onOpenDrawer,
  onRunFullSwarm,
  onSwitchToClassic,
  onOpenTechPack,
  onOpenAssistant,
  onOpenVault,
}) => {
  const [productsTab, setProductsTab] = useState<'studio' | 'catalog'>('studio');
  const [suppliersTab, setSuppliersTab] = useState<'exporters' | 'sla'>('exporters');

  if (activeMod === 'HOME') {
    return (
      <CockpitHomeOverview
        orders={orders}
        productsCount={productsCount}
        lastSwarmRun={lastSwarmRun}
        onSelectMod={onSelectMod}
        onOpenDriveStudio={(v) => {
          setProductsTab('studio');
          onOpenDriveStudio(v);
        }}
        onOpenDrawer={onOpenDrawer}
        onSwitchToClassic={onSwitchToClassic}
        onOpenVault={onOpenVault}
        onRunFullSwarm={onRunFullSwarm}
      />
    );
  }

  if (activeMod === 'ORDERS') {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border border-[#242424] bg-[#111316] px-3 py-2">
          <span className="font-mono text-xs font-bold uppercase text-white">Orders, Quick Sale POS &amp; B2B Proforma Desk</span>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => (window as any).openQuickSale?.()}
              className="px-2.5 py-1 bg-[#e11d48] text-white font-mono text-[10px] font-bold uppercase flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>Quick Sale POS</span>
            </button>
            <button
              type="button"
              onClick={() => openLegacyModuleFromCockpit('LogisticsSettlementHub', onSwitchToClassic)}
              className="px-2.5 py-1 border border-[#242424] bg-[#0a0a0a] text-zinc-200 font-mono text-[10px] uppercase flex items-center gap-1 cursor-pointer"
            >
              <FileText className="w-3 h-3" />
              <span>Invoices &amp; Packing Slips</span>
            </button>
          </div>
        </div>
        <OrdersCockpitView
          orders={orders}
          subTab="TABLE"
          onSelectOrderDrawer={(order, initialTab) => onOpenDrawer({ kind: 'order', order, initialTab })}
        />
      </div>
    );
  }

  if (activeMod === 'PRODUCTS') {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border border-[#242424] bg-[#111316] px-3 py-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setProductsTab('studio')}
              className={`px-2.5 py-1 border font-mono text-[10px] uppercase cursor-pointer ${
                productsTab === 'studio' ? 'bg-[#10b981] border-[#10b981] text-black font-bold' : 'bg-[#0a0a0a] border-[#242424] text-zinc-300'
              }`}
            >
              Drive Product Studio
            </button>
            <button
              type="button"
              onClick={() => setProductsTab('catalog')}
              className={`px-2.5 py-1 border font-mono text-[10px] uppercase cursor-pointer ${
                productsTab === 'catalog' ? 'bg-[#e11d48] border-[#e11d48] text-white font-bold' : 'bg-[#0a0a0a] border-[#242424] text-zinc-300'
              }`}
            >
              All Products &amp; Margin Calc
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => openLegacyModuleFromCockpit('Inventory', onSwitchToClassic)}
              className="px-2.5 py-1 border border-[#242424] bg-[#0a0a0a] text-zinc-200 font-mono text-[10px] uppercase cursor-pointer"
            >
              Inventory Matrix
            </button>
            <button
              type="button"
              onClick={() => (window as any).startCamera?.('barcode')}
              className="px-2.5 py-1 border border-[#242424] bg-[#0a0a0a] text-[#10b981] font-mono text-[10px] uppercase flex items-center gap-1 cursor-pointer"
            >
              <QrCode className="w-3 h-3" />
              <span>Barcode Scanner</span>
            </button>
          </div>
        </div>
        {productsTab === 'studio' ? (
          <MultiSiteDriveStudio mode="embedded" initialVertical={initialVertical} />
        ) : (
          <CatalogCockpitView onOpenChat={(p) => onOpenAssistant(p)} onEditInSellerOs={() => setProductsTab('studio')} />
        )}
      </div>
    );
  }

  if (activeMod === 'CUSTOMERS') {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border border-[#242424] bg-[#111316] px-3 py-2">
          <span className="font-mono text-xs font-bold uppercase text-white">Customer Directory, VIP &amp; Wholesale (15,286 Patrons)</span>
          <button
            type="button"
            onClick={() => (window as any).openWhatsAppCampaignStudio?.()}
            className="px-2.5 py-1 bg-[#10b981] text-black font-mono text-[10px] font-bold uppercase flex items-center gap-1 cursor-pointer"
          >
            <Megaphone className="w-3 h-3" />
            <span>Classic WA Studio</span>
          </button>
        </div>
        <CockpitCustomersView customers={customers} />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border border-[#242424] bg-[#111316] px-3 py-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSuppliersTab('exporters')}
            className={`px-2.5 py-1 border font-mono text-[10px] uppercase cursor-pointer ${
              suppliersTab === 'exporters' ? 'bg-[#10b981] border-[#10b981] text-black font-bold' : 'bg-[#0a0a0a] border-[#242424] text-zinc-300'
            }`}
          >
            Garment &amp; Leather Exporters
          </button>
          <button
            type="button"
            onClick={() => setSuppliersTab('sla')}
            className={`px-2.5 py-1 border font-mono text-[10px] uppercase cursor-pointer ${
              suppliersTab === 'sla' ? 'bg-[#e11d48] border-[#e11d48] text-white font-bold' : 'bg-[#0a0a0a] border-[#242424] text-zinc-300'
            }`}
          >
            Factory Floor SLA
          </button>
        </div>
        <button
          type="button"
          onClick={onOpenTechPack}
          className="px-2.5 py-1 bg-[#e11d48] text-white font-mono text-[10px] font-bold uppercase cursor-pointer"
        >
          + Purchase Orders (Tech-Pack)
        </button>
      </div>
      {suppliersTab === 'exporters' ? (
        <SuppliersCockpitView onSelectSupplierDrawer={(supplier, initialTab) => onOpenDrawer({ kind: 'supplier', supplier, initialTab })} />
      ) : (
        <FactorySlaCockpitView onOpenTechPack={onOpenTechPack} />
      )}
    </div>
  );
};
