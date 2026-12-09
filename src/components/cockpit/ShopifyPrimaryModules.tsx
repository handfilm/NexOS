import React, { useState } from 'react';
import {
  ShoppingBag,
  Package,
  FolderSync,
  Plus,
  FileText,
  QrCode,
  Megaphone,
} from 'lucide-react';
import { HoverDetailCard } from './HoverDetailCard';
import { ShopifyModuleId, openLegacyModuleFromCockpit } from './shopifyCockpitConfig';
import { MultiSiteDriveStudio } from '../seller-os/MultiSiteDriveStudio';
import { OrdersCockpitView } from './modules/OrdersCockpitView';
import { CatalogCockpitView } from './modules/CatalogCockpitView';
import { CustomersCockpitView } from './modules/CustomersCockpitView';
import { SuppliersCockpitView } from './modules/SuppliersCockpitView';
import { FactorySlaCockpitView } from './modules/FactorySlaCockpitView';
import { CustomerRecord, OrderRecord } from '../../lib/persistence';
import { Product } from '../../services/nexusApi';

export interface ShopifyPrimaryModulesProps {
  activeMod: 'HOME' | 'ORDERS' | 'PRODUCTS' | 'CUSTOMERS' | 'SUPPLIERS';
  orders: OrderRecord[];
  customers: CustomerRecord[];
  onSelectMod: (mod: ShopifyModuleId) => void;
  onSwitchToClassic: () => void;
  onOpenTechPack: () => void;
  onOpenAssistant: (prod?: Product) => void;
  onOpenVault: (tab?: 'vault' | 'endpoints' | 'roas') => void;
}

export const ShopifyPrimaryModules: React.FC<ShopifyPrimaryModulesProps> = ({
  activeMod,
  orders,
  customers,
  onSelectMod,
  onSwitchToClassic,
  onOpenTechPack,
  onOpenAssistant,
  onOpenVault,
}) => {
  const [productsTab, setProductsTab] = useState<'studio' | 'catalog'>('studio');
  const [suppliersTab, setSuppliersTab] = useState<'exporters' | 'sla'>('exporters');

  const todaySales = orders.reduce((acc, o: any) => acc + (Number(o.total || o.amount) || 0), 0);
  const pendingCount = orders.filter((o: any) => String(o.status || '').toUpperCase().includes('PEND')).length;

  if (activeMod === 'HOME') {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <HoverDetailCard
            aspect="compact"
            accent="lime"
            statusDot="lime"
            emblem={<ShoppingBag className="w-8 h-8 text-[#10b981]" />}
            layer1Title="TODAY'S SALES"
            layer1Metric={`৳${todaySales.toLocaleString()}`}
            layer1MetricSub={`${orders.length} Active Orders`}
            overlayTitle="Sales & Order Velocity"
            actions={[
              { id: 'qs', label: 'Quick Sale POS', tone: 'lime', onClick: () => (window as any).openQuickSale?.() },
              { id: 'ord', label: 'View Orders', onClick: () => onSelectMod('ORDERS') },
            ]}
          />
          <HoverDetailCard
            aspect="compact"
            accent="crimson"
            statusDot="amber"
            emblem={<Package className="w-8 h-8 text-[#e11d48]" />}
            layer1Title="PENDING ORDERS"
            layer1Metric={`${pendingCount}`}
            layer1MetricSub="Awaiting Dispatch / COD"
            overlayTitle="Fulfillment Queue"
            actions={[
              { id: 'orders', label: 'All Orders', tone: 'crimson', onClick: () => onSelectMod('ORDERS') },
              {
                id: 'cod',
                label: 'COD Dock',
                onClick: () => openLegacyModuleFromCockpit('LogisticsSettlementHub', onSwitchToClassic),
              },
            ]}
          />
          <HoverDetailCard
            aspect="compact"
            accent="lime"
            statusDot="lime"
            emblem={<FolderSync className="w-8 h-8 text-[#10b981]" />}
            layer1Title="SYNC STATUS"
            layer1Metric="ACTIVE"
            layer1MetricSub="Drive · Firestore · R2 Edge"
            overlayTitle="Multi-Site Sync Health"
            actions={[
              {
                id: 'studio',
                label: 'Drive Studio',
                tone: 'lime',
                onClick: () => {
                  setProductsTab('studio');
                  onSelectMod('PRODUCTS');
                },
              },
              { id: 'vault', label: 'Backup Vault', onClick: () => onOpenVault('vault') },
            ]}
          />
        </div>

        <div className="border border-[#242424] bg-[#121212] p-3 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs font-bold uppercase text-white">Quick Merchant Actions</span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setProductsTab('studio');
                onSelectMod('PRODUCTS');
              }}
              className="px-3 py-1.5 bg-[#10b981] text-black font-mono text-[10px] font-bold uppercase cursor-pointer"
            >
              Open Drive Product Studio
            </button>
            <button
              type="button"
              onClick={() => (window as any).openQuickSale?.()}
              className="px-3 py-1.5 bg-[#e11d48] text-white font-mono text-[10px] font-bold uppercase cursor-pointer"
            >
              + Quick Sale POS
            </button>
            <button
              type="button"
              onClick={() => (window as any).startCamera?.('barcode')}
              className="px-3 py-1.5 border border-[#242424] bg-[#0a0a0a] text-zinc-200 font-mono text-[10px] uppercase cursor-pointer"
            >
              Barcode Scanner
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (activeMod === 'ORDERS') {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border border-[#242424] bg-[#121212] px-3 py-2">
          <span className="font-mono text-xs font-bold uppercase text-white">Orders, Quick Sale POS &amp; Packing Slips</span>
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
        <OrdersCockpitView orders={orders} subTab="CARDS" />
      </div>
    );
  }

  if (activeMod === 'PRODUCTS') {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border border-[#242424] bg-[#121212] px-3 py-2">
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
              All Products &amp; Inventory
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
          <MultiSiteDriveStudio mode="embedded" />
        ) : (
          <CatalogCockpitView onOpenChat={(p) => onOpenAssistant(p)} onEditInSellerOs={() => setProductsTab('studio')} />
        )}
      </div>
    );
  }

  if (activeMod === 'CUSTOMERS') {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border border-[#242424] bg-[#121212] px-3 py-2">
          <span className="font-mono text-xs font-bold uppercase text-white">Customer Directory, VIP &amp; Wholesale</span>
          <button
            type="button"
            onClick={() => (window as any).openWhatsAppCampaignStudio?.()}
            className="px-2.5 py-1 bg-[#10b981] text-black font-mono text-[10px] font-bold uppercase flex items-center gap-1 cursor-pointer"
          >
            <Megaphone className="w-3 h-3" />
            <span>WhatsApp Broadcast</span>
          </button>
        </div>
        <CustomersCockpitView customers={customers} />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border border-[#242424] bg-[#121212] px-3 py-2">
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
      {suppliersTab === 'exporters' ? <SuppliersCockpitView /> : <FactorySlaCockpitView onOpenTechPack={onOpenTechPack} />}
    </div>
  );
};
