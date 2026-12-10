import React, { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Search,
  Download,
  Upload,
  Columns,
  ArrowUpDown,
  MoreHorizontal,
  GripVertical,
  CheckCircle2,
  X,
  LayoutGrid,
  Table as TableIcon,
  List,
  Trash2,
  Sparkles,
  FileSpreadsheet,
} from 'lucide-react';
import { ProductsSubTab } from '../shopifyCockpitConfig';
import {
  AdminCollectionItem,
  AdminPersistedState,
  AdminProductItem,
  PurchaseOrderLine,
  PurchaseOrderRecord,
  STUDIO_IMAGES,
} from '../adminStateStore';
import { saveProduct } from '../../../lib/persistence';
import { MultiSiteDriveStudio } from '../../seller-os/MultiSiteDriveStudio';
import { CatalogCockpitView } from './CatalogCockpitView';
import { PromoVerticalTag } from '../../seller-os/sellerOsTypes';
import { Product } from '../../../services/nexusApi';

export interface ShopifyProductsWorkspaceProps {
  subTab: ProductsSubTab;
  onChangeSubTab: (t: ProductsSubTab) => void;
  adminState: AdminPersistedState;
  onUpdateAdminState: (updater: (prev: AdminPersistedState) => AdminPersistedState) => void;
  initialVertical: PromoVerticalTag | 'ALL';
  onOpenAssistant: (prod?: Product) => void;
  onOpenTechPack: () => void;
  onOpenVoice: () => void;
}

type ProductColKey = 'product' | 'status' | 'inventory' | 'sales30d' | 'category' | 'vendor' | 'channels' | 'price';

const DEFAULT_COLUMNS: { key: ProductColKey; label: string; visible: boolean }[] = [
  { key: 'product', label: 'Product', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'inventory', label: 'Inventory', visible: true },
  { key: 'sales30d', label: '30d Sales', visible: true },
  { key: 'category', label: 'Category', visible: true },
  { key: 'vendor', label: 'Vendor', visible: true },
  { key: 'channels', label: 'Channels', visible: true },
  { key: 'price', label: 'Price', visible: true },
];

export const ShopifyProductsWorkspace: React.FC<ShopifyProductsWorkspaceProps> = ({
  subTab,
  onChangeSubTab,
  adminState,
  onUpdateAdminState,
  initialVertical,
  onOpenAssistant,
  onOpenTechPack,
  onOpenVoice,
}) => {
  const [search, setSearch] = useState('');
  const [viewAs, setViewAs] = useState<'table' | 'grid' | 'compact'>('table');
  const [sortBy, setSortBy] = useState<'title' | 'price_desc' | 'stock_asc' | 'sales_desc'>('sales_desc');
  const [hideArchived, setHideArchived] = useState(true);
  const [columns, setColumns] = useState(DEFAULT_COLUMNS);
  const [dragColIdx, setDragColIdx] = useState<number | null>(null);
  const [showColsMenu, setShowColsMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingProd, setEditingProd] = useState<AdminProductItem | null>(null);
  const [newCollectionModal, setNewCollectionModal] = useState(false);
  const [collectionDraft, setCollectionDraft] = useState({
    title: '',
    type: 'Manual' as 'Manual' | 'Automated',
    description: '',
    rule: 'Category equals Leather Goods',
    productIds: [] as string[],
  });
  const [poMode, setPoMode] = useState<'list' | 'create' | 'empty'>(
    adminState.purchaseOrders.length > 0 ? 'list' : 'empty'
  );
  const [poForm, setPoForm] = useState({
    supplierName: 'Bengal Tannery & Craft Ltd.',
    supplierId: 'sup-bengal-01',
    destination: 'Dhaka Atelier Vault',
    estimatedArrival: '2026-12-28',
    referenceNumber: `REF-${Date.now().toString().slice(-4)}`,
    noteToSupplier: 'Include EUDR hide origin sheet & REACH Annex XVII test summary.',
    paymentTerms: '50% Advance · 50% on QC',
    currency: 'BDT (৳)',
    tagsText: 'Restock, Leather, Q4',
    shippingCost: 3500,
    productSearch: '',
    lines: [
      {
        id: 'line-init-1',
        productId: adminState.products[0]?.id || 'prod-hh-wlt-01',
        sku: adminState.products[0]?.sku || 'HH-WLT-01',
        title: adminState.products[0]?.title || 'Full-Grain Aniline Bi-Fold Wallet',
        supplierSku: 'BT-WLT-01',
        qty: 50,
        cost: 1120,
        taxPct: 5,
      },
    ] as PurchaseOrderLine[],
  });
  const [toast, setToast] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = adminState.products.filter((p) => {
      if (hideArchived && p.status === 'Archived') return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.vendor.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'price_desc') return b.priceBdt - a.priceBdt;
      if (sortBy === 'stock_asc') return a.available - b.available;
      return b.sales30d - a.sales30d;
    });
  }, [adminState.products, hideArchived, search, sortBy]);

  const prodMetrics = useMemo(() => {
    const totalSales = adminState.products.reduce((s, p) => s + p.sales30d, 0);
    const totalUnits = adminState.products.reduce((s, p) => s + p.unitsSold30d, 0);
    const totalAvail = adminState.products.reduce((s, p) => s + p.available, 0);
    const lowStock = adminState.products.filter((p) => p.available <= 20).length;
    return { totalSales, totalUnits, totalAvail, lowStock };
  }, [adminState.products]);

  const handleSaveProductModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProd) return;
    const exists = adminState.products.some((p) => p.id === editingProd.id);
    const synced: AdminProductItem = {
      ...editingProd,
      onHand: editingProd.available + editingProd.committed,
    };
    onUpdateAdminState((prev) => ({
      ...prev,
      products: exists
        ? prev.products.map((p) => (p.id === synced.id ? synced : p))
        : [synced, ...prev.products],
    }));
    await saveProduct({
      id: synced.id,
      sku: synced.sku,
      title: synced.title,
      vendor: synced.vendor,
      productType: synced.category,
      totalInventory: synced.available,
      pricing: { price: synced.priceBdt },
      status: synced.status.toUpperCase(),
    }).catch(() => {});
    setEditingProd(null);
    notify(`Saved "${synced.title}".`);
  };

  const handleExportCsv = () => {
    const csv = [
      'SKU,Title,Status,Category,Vendor,Price_BDT,Available,Committed,OnHand,Incoming',
      ...adminState.products.map(
        (p) =>
          `"${p.sku}","${p.title}","${p.status}","${p.category}","${p.vendor}",${p.priceBdt},${p.available},${p.committed},${p.onHand},${p.incoming}`
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hands-and-head-products-inventory.csv';
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${adminState.products.length} products to CSV.`);
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length > 1) {
      const imported: AdminProductItem[] = lines.slice(1).map((line, i) => {
        const cols = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
        return {
          id: `prod-imp-${Date.now()}-${i}`,
          sku: cols[0] || `HH-IMP-${i + 1}`,
          title: cols[1] || `Imported SKU ${i + 1}`,
          status: (cols[2] as any) || 'Active',
          category: cols[3] || 'Leather Goods',
          vendor: cols[4] || 'HANDS & HEAD',
          priceBdt: Number(cols[5]) || 2400,
          costBdt: Math.round((Number(cols[5]) || 2400) * 0.42),
          available: Number(cols[6]) || 25,
          committed: Number(cols[7]) || 0,
          onHand: Number(cols[8]) || Number(cols[6]) || 25,
          incoming: Number(cols[9]) || 0,
          location: 'Dhaka Atelier Vault',
          channels: 3,
          sales30d: 0,
          unitsSold30d: 0,
          image: STUDIO_IMAGES.wallet,
          tags: ['Imported'],
        };
      });
      onUpdateAdminState((prev) => ({ ...prev, products: [...imported, ...prev.products] }));
      notify(`Imported ${imported.length} products from ${file.name}.`);
    }
    e.target.value = '';
  };

  const adjustInventoryField = (
    id: string,
    field: 'available' | 'committed' | 'incoming',
    delta: number
  ) => {
    onUpdateAdminState((prev) => ({
      ...prev,
      products: prev.products.map((p) => {
        if (p.id !== id) return p;
        const nextVal = Math.max(0, p[field] + delta);
        const next = { ...p, [field]: nextVal };
        next.onHand = next.available + next.committed;
        return next;
      }),
    }));
  };

  const setInventoryExact = (
    id: string,
    field: 'available' | 'committed' | 'incoming',
    val: number
  ) => {
    onUpdateAdminState((prev) => ({
      ...prev,
      products: prev.products.map((p) => {
        if (p.id !== id) return p;
        const next = { ...p, [field]: Math.max(0, val) };
        next.onHand = next.available + next.committed;
        return next;
      }),
    }));
  };

  const poTotals = useMemo(() => {
    const subtotal = poForm.lines.reduce((s, l) => s + l.qty * l.cost, 0);
    const taxes = poForm.lines.reduce((s, l) => s + l.qty * l.cost * (l.taxPct / 100), 0);
    const total = subtotal + taxes + (Number(poForm.shippingCost) || 0);
    const units = poForm.lines.reduce((s, l) => s + l.qty, 0);
    return { subtotal, taxes, total, units };
  }, [poForm]);

  const handleSavePO = (status: 'Draft' | 'Ordered') => {
    const po: PurchaseOrderRecord = {
      id: `po-${Date.now()}`,
      poNumber: `PO-2026-${Math.floor(8900 + Math.random() * 900)}`,
      status,
      supplierName: poForm.supplierName,
      supplierId: poForm.supplierId,
      destination: poForm.destination,
      estimatedArrival: poForm.estimatedArrival,
      referenceNumber: poForm.referenceNumber,
      noteToSupplier: poForm.noteToSupplier,
      paymentTerms: poForm.paymentTerms,
      currency: poForm.currency,
      tags: poForm.tagsText.split(',').map((t) => t.trim()).filter(Boolean),
      shippingCost: Number(poForm.shippingCost) || 0,
      lines: poForm.lines,
      createdAt: new Date().toISOString(),
    };
    onUpdateAdminState((prev) => ({
      ...prev,
      purchaseOrders: [po, ...prev.purchaseOrders],
      products: prev.products.map((prod) => {
        const line = po.lines.find((l) => l.productId === prod.id);
        return line && status === 'Ordered' ? { ...prod, incoming: prod.incoming + line.qty } : prod;
      }),
    }));
    setPoMode('list');
    notify(`Purchase order ${po.poNumber} saved (${status}).`);
  };

  return (
    <div className="space-y-4">
      <input
        ref={importInputRef}
        type="file"
        accept=".csv"
        onChange={(e) => void handleImportCsv(e)}
        className="hidden"
      />

      {/* Header & Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1A1A1A]">Products</h1>
          <div className="flex flex-wrap items-center gap-1 mt-2">
            {(
              [
                ['products', 'All products'],
                ['collections', `Collections (${adminState.collections.length})`],
                ['inventory', 'Inventory'],
                ['purchase_orders', `Purchase orders (${adminState.purchaseOrders.length})`],
                ['drive_studio', 'Drive Studio'],
                ['catalog', 'Federated Catalog'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => onChangeSubTab(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  subTab === id
                    ? 'bg-[#303030] text-white'
                    : 'bg-white border border-[#E3E3E3] text-[#303030] hover:bg-[#F7F7F7]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="shopify-btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="shopify-btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import</span>
          </button>
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowMoreMenu((v) => !v)}
              className="shopify-btn-outline px-3 py-2 text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <span>More actions</span>
              <MoreHorizontal className="w-3.5 h-3.5" />
            </button>
            {showMoreMenu && (
              <div className="absolute right-0 top-10 z-30 w-56 bg-white border border-[#E3E3E3] rounded-xl shadow-xl p-1.5 space-y-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    onChangeSubTab('drive_studio');
                    setShowMoreMenu(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#F5F5F5] cursor-pointer"
                >
                  Open Google Drive Studio
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenTechPack();
                    setShowMoreMenu(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#F5F5F5] cursor-pointer"
                >
                  Open Tech-Pack PO Engine
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenAssistant();
                    setShowMoreMenu(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#F5F5F5] cursor-pointer"
                >
                  AI Product Copy Assistant
                </button>
                {selectedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateAdminState((prev) => ({
                        ...prev,
                        products: prev.products.map((p) =>
                          selectedIds.includes(p.id) ? { ...p, status: 'Archived' } : p
                        ),
                      }));
                      setSelectedIds([]);
                      setShowMoreMenu(false);
                      notify('Archived selected products.');
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#FEE8E8] text-[#8E1F0B] cursor-pointer"
                  >
                    Archive selected ({selectedIds.length})
                  </button>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() =>
              setEditingProd({
                id: `prod-${Date.now()}`,
                sku: `HH-${Math.floor(100 + Math.random() * 899)}`,
                title: '',
                status: 'Active',
                category: 'Leather Goods',
                vendor: 'HANDS & HEAD',
                priceBdt: 2600,
                costBdt: 1050,
                available: 40,
                committed: 0,
                onHand: 40,
                incoming: 0,
                location: 'Dhaka Atelier Vault',
                channels: 3,
                sales30d: 0,
                unitsSold30d: 0,
                image: STUDIO_IMAGES.wallet,
                tags: ['New'],
              })
            }
            className="shopify-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add product</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-xl bg-[#CDFEE1] border border-[#95E4B8] text-[#0C5132] text-xs font-semibold flex items-center justify-between">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            {toast}
          </span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Existing Engines Preserved Seamlessly */}
      {subTab === 'drive_studio' && <MultiSiteDriveStudio mode="embedded" initialVertical={initialVertical} />}

      {subTab === 'catalog' && (
        <div className="bg-[#0a0a0a] rounded-xl overflow-hidden border border-[#242424]">
          <CatalogCockpitView onOpenChat={(p) => onOpenAssistant(p)} onEditInSellerOs={() => onChangeSubTab('drive_studio')} />
        </div>
      )}

      {/* PRODUCTS TAB */}
      {subTab === 'products' && (
        <div className="space-y-4">
          <div className="shopify-card p-3.5 grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <div className="text-[11px] text-[#616161] font-medium">30-day product sales</div>
              <div className="text-lg font-bold text-[#1A1A1A] tabular-nums">৳{prodMetrics.totalSales.toLocaleString()}</div>
            </div>
            <div>
              <div className="text-[11px] text-[#616161] font-medium">30-day units sold</div>
              <div className="text-lg font-bold text-[#1A1A1A] tabular-nums">{prodMetrics.totalUnits}</div>
            </div>
            <div>
              <div className="text-[11px] text-[#616161] font-medium">Available stock units</div>
              <div className="text-lg font-bold text-[#1A1A1A] tabular-nums">{prodMetrics.totalAvail}</div>
            </div>
            <div>
              <div className="text-[11px] text-[#616161] font-medium">Low stock SKUs (≤20)</div>
              <div className="text-lg font-bold text-[#B45309] tabular-nums">{prodMetrics.lowStock}</div>
            </div>
          </div>

          <div className="shopify-card overflow-visible">
            {/* Toolbar */}
            <div className="p-3 border-b border-[#EFEFEF] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter products by title, SKU, vendor..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#D4D4D4] text-xs"
                  />
                </div>
                <div className="inline-flex items-center p-0.5 bg-[#F1F1F1] rounded-lg border border-[#E3E3E3]">
                  <button
                    type="button"
                    title="Table view"
                    onClick={() => setViewAs('table')}
                    className={`p-1.5 rounded-md cursor-pointer ${viewAs === 'table' ? 'bg-white shadow-2xs text-[#1A1A1A]' : 'text-[#616161]'}`}
                  >
                    <TableIcon className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Grid view"
                    onClick={() => setViewAs('grid')}
                    className={`p-1.5 rounded-md cursor-pointer ${viewAs === 'grid' ? 'bg-white shadow-2xs text-[#1A1A1A]' : 'text-[#616161]'}`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Compact view"
                    onClick={() => setViewAs('compact')}
                    className={`p-1.5 rounded-md cursor-pointer ${viewAs === 'compact' ? 'bg-white shadow-2xs text-[#1A1A1A]' : 'text-[#616161]'}`}
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Right-aligned Sort by / Hide archived / Draggable Columns Popover */}
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#303030] cursor-pointer px-2 py-1 rounded-lg hover:bg-[#F7F7F7]">
                  <input
                    type="checkbox"
                    checked={hideArchived}
                    onChange={(e) => setHideArchived(e.target.checked)}
                  />
                  <span>Hide archived</span>
                </label>

                <div className="inline-flex items-center gap-1 border border-[#D4D4D4] rounded-lg px-2 py-1 bg-white">
                  <ArrowUpDown className="w-3.5 h-3.5 text-[#616161]" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as any)}
                    aria-label="Sort products"
                    className="border-0 text-xs font-semibold text-[#303030] bg-transparent cursor-pointer focus:outline-none"
                  >
                    <option value="sales_desc">Sort: 30d Sales</option>
                    <option value="title">Sort: Title A–Z</option>
                    <option value="price_desc">Sort: Highest Price</option>
                    <option value="stock_asc">Sort: Lowest Stock</option>
                  </select>
                </div>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowColsMenu((v) => !v)}
                    className="shopify-btn-outline px-2.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Columns className="w-3.5 h-3.5" />
                    <span>Columns</span>
                  </button>
                  {showColsMenu && (
                    <div className="absolute right-0 top-9 z-40 w-60 bg-white border border-[#E3E3E3] rounded-xl shadow-xl p-2.5 space-y-1.5">
                      <div className="text-[11px] font-semibold text-[#616161] px-1">Drag to reorder · Toggle visibility</div>
                      {columns.map((col, idx) => (
                        <div
                          key={col.key}
                          draggable
                          onDragStart={() => setDragColIdx(idx)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => {
                            if (dragColIdx === null || dragColIdx === idx) return;
                            const copy = [...columns];
                            const [moved] = copy.splice(dragColIdx, 1);
                            copy.splice(idx, 0, moved);
                            setColumns(copy);
                            setDragColIdx(null);
                          }}
                          className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-[#F7F7F7] text-xs cursor-grab"
                        >
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={col.visible}
                              onChange={() =>
                                setColumns((prev) =>
                                  prev.map((c) => (c.key === col.key ? { ...c, visible: !c.visible } : c))
                                )
                              }
                            />
                            <span className="font-medium text-[#303030]">{col.label}</span>
                          </label>
                          <GripVertical className="w-3.5 h-3.5 text-[#8A8A8A]" />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {viewAs === 'grid' ? (
              <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {filteredProducts.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => setEditingProd(p)}
                    className="border border-[#E3E3E3] rounded-xl overflow-hidden hover:border-[#303030] transition-colors cursor-pointer bg-white"
                  >
                    <div className="aspect-[4/3] bg-[#F7F7F7] overflow-hidden">
                      <img src={p.image} alt={p.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    </div>
                    <div className="p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#616161]">{p.sku}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            p.status === 'Active' ? 'bg-[#CDFEE1] text-[#0C5132]' : 'bg-[#FFF1E3] text-[#5E4200]'
                          }`}
                        >
                          {p.status}
                        </span>
                      </div>
                      <div className="font-bold text-xs text-[#1A1A1A] truncate">{p.title}</div>
                      <div className="flex items-center justify-between text-xs pt-1">
                        <span className="font-bold tabular-nums">৳{p.priceBdt.toLocaleString()}</span>
                        <span className="text-[#616161] tabular-nums">{p.available} in stock</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F7F7F7] border-b border-[#E3E3E3] text-[#616161]">
                      <th className="p-3 w-8">
                        <input
                          type="checkbox"
                          checked={filteredProducts.length > 0 && selectedIds.length === filteredProducts.length}
                          onChange={(e) =>
                            setSelectedIds(e.target.checked ? filteredProducts.map((p) => p.id) : [])
                          }
                        />
                      </th>
                      {columns.filter((c) => c.visible).map((c) => (
                        <th key={c.key} className="p-3 font-semibold whitespace-nowrap">
                          {c.label}
                        </th>
                      ))}
                      <th className="p-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFEF]">
                    {filteredProducts.map((p) => (
                      <tr
                        key={p.id}
                        onClick={() => setEditingProd(p)}
                        className="hover:bg-[#FAFAFA] cursor-pointer"
                      >
                        <td className={viewAs === 'compact' ? 'p-2' : 'p-3'} onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(p.id)}
                            onChange={() =>
                              setSelectedIds((prev) =>
                                prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                              )
                            }
                          />
                        </td>
                        {columns
                          .filter((c) => c.visible)
                          .map((c) => {
                            const pad = viewAs === 'compact' ? 'p-2' : 'p-3';
                            if (c.key === 'product') {
                              return (
                                <td key={c.key} className={pad}>
                                  <div className="flex items-center gap-2.5">
                                    <img
                                      src={p.image}
                                      alt={p.title}
                                      referrerPolicy="no-referrer"
                                      className="w-9 h-9 rounded-lg object-cover border border-[#E3E3E3] shrink-0"
                                    />
                                    <div>
                                      <div className="font-semibold text-[#1A1A1A]">{p.title}</div>
                                      <div className="text-[11px] text-[#616161]">{p.sku}</div>
                                    </div>
                                  </div>
                                </td>
                              );
                            }
                            if (c.key === 'status') {
                              return (
                                <td key={c.key} className={pad}>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                      p.status === 'Active'
                                        ? 'bg-[#CDFEE1] text-[#0C5132]'
                                        : p.status === 'Draft'
                                          ? 'bg-[#E0F0FF] text-[#00527C]'
                                          : 'bg-[#EFEFEF] text-[#616161]'
                                    }`}
                                  >
                                    {p.status}
                                  </span>
                                </td>
                              );
                            }
                            if (c.key === 'inventory') {
                              return (
                                <td key={c.key} className={`${pad} tabular-nums`}>
                                  <span className={p.available <= 20 ? 'text-[#8E1F0B] font-semibold' : 'text-[#303030]'}>
                                    {p.available} in stock
                                  </span>
                                </td>
                              );
                            }
                            if (c.key === 'sales30d') {
                              return (
                                <td key={c.key} className={`${pad} tabular-nums`}>
                                  ৳{p.sales30d.toLocaleString()}
                                </td>
                              );
                            }
                            if (c.key === 'category') return <td key={c.key} className={`${pad} text-[#616161]`}>{p.category}</td>;
                            if (c.key === 'vendor') return <td key={c.key} className={`${pad} text-[#616161]`}>{p.vendor}</td>;
                            if (c.key === 'channels') return <td key={c.key} className={`${pad} tabular-nums`}>{p.channels}</td>;
                            return (
                              <td key={c.key} className={`${pad} font-semibold tabular-nums`}>
                                ৳{p.priceBdt.toLocaleString()}
                              </td>
                            );
                          })}
                        <td className="p-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenAssistant({
                                id: p.id,
                                sku: p.sku,
                                title: p.title,
                                category: p.category,
                                origin: 'shop.handsandhead.com',
                                originDisplayName: p.vendor,
                                status: p.status,
                                retailPrice: p.priceBdt,
                                moq: 50,
                                images: [p.image],
                                inStock: p.available > 0,
                              } as any)
                            }
                            className="px-2.5 py-1 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F7F7F7] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Sparkles className="w-3 h-3 text-[#008060]" />
                            AI Enrich
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* COLLECTIONS TAB */}
      {subTab === 'collections' && (
        <div className="shopify-card overflow-hidden">
          <div className="p-4 border-b border-[#EFEFEF] flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#1A1A1A]">Collections</h2>
              <p className="text-xs text-[#616161]">Group products manually or via automated rules for storefront &amp; B2B feeds</p>
            </div>
            <button
              type="button"
              onClick={() => setNewCollectionModal(true)}
              className="shopify-btn-primary px-3.5 py-2 text-xs cursor-pointer"
            >
              + Create collection
            </button>
          </div>
          <div className="divide-y divide-[#EFEFEF]">
            {adminState.collections.map((col) => (
              <div key={col.id} className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-[#FAFAFA]">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={col.image}
                    alt={col.title}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-xl object-cover border border-[#E3E3E3] shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-[#1A1A1A]">{col.title}</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#EFEFEF] text-[11px] font-semibold text-[#303030]">
                        {col.type}
                      </span>
                    </div>
                    <p className="text-xs text-[#616161] mt-0.5">{col.description}</p>
                    <div className="text-[11px] text-[#8A8A8A] mt-1">
                      Rules: {col.rules.join(' · ')} · {col.productIds.length} products
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateAdminState((prev) => ({
                        ...prev,
                        collections: prev.collections.map((c) =>
                          c.id === col.id ? { ...c, publishedOnline: !c.publishedOnline } : c
                        ),
                      }))
                    }
                    className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                      col.publishedOnline ? 'bg-[#CDFEE1] text-[#0C5132]' : 'bg-[#FFF1E3] text-[#5E4200]'
                    }`}
                  >
                    {col.publishedOnline ? 'Published' : 'Hidden'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* INVENTORY TAB */}
      {subTab === 'inventory' && (
        <div className="shopify-card overflow-hidden">
          <div className="p-4 border-b border-[#EFEFEF] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#1A1A1A]">Inventory Matrix</h2>
              <p className="text-xs text-[#616161]">Live Available, Committed, On-hand &amp; Incoming adjustments across locations</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#616161] tabular-nums">
                Total On-Hand: <strong>{adminState.products.reduce((s, p) => s + p.onHand, 0)}</strong>
              </span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F7F7F7] border-b border-[#E3E3E3] text-[#616161]">
                  <th className="p-3 font-semibold">Product</th>
                  <th className="p-3 font-semibold">SKU</th>
                  <th className="p-3 font-semibold">Location</th>
                  <th className="p-3 font-semibold text-right">Incoming</th>
                  <th className="p-3 font-semibold text-right">Committed</th>
                  <th className="p-3 font-semibold text-right">Available (Adjust)</th>
                  <th className="p-3 font-semibold text-right">On hand</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFEF]">
                {adminState.products.map((p) => (
                  <tr key={p.id} className="hover:bg-[#FAFAFA]">
                    <td className="p-3">
                      <div className="flex items-center gap-2.5">
                        <img src={p.image} alt={p.title} referrerPolicy="no-referrer" className="w-8 h-8 rounded-lg object-cover border border-[#E3E3E3]" />
                        <span className="font-semibold text-[#1A1A1A]">{p.title}</span>
                      </div>
                    </td>
                    <td className="p-3 text-[#616161] font-mono">{p.sku}</td>
                    <td className="p-3 text-[#616161]">{p.location}</td>
                    <td className="p-3 text-right tabular-nums">
                      <input
                        type="number"
                        min={0}
                        value={p.incoming}
                        onChange={(e) => setInventoryExact(p.id, 'incoming', Number(e.target.value) || 0)}
                        className="w-16 px-2 py-1 rounded border border-[#D4D4D4] text-right tabular-nums text-xs"
                      />
                    </td>
                    <td className="p-3 text-right tabular-nums">
                      <input
                        type="number"
                        min={0}
                        value={p.committed}
                        onChange={(e) => setInventoryExact(p.id, 'committed', Number(e.target.value) || 0)}
                        className="w-16 px-2 py-1 rounded border border-[#D4D4D4] text-right tabular-nums text-xs"
                      />
                    </td>
                    <td className="p-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => adjustInventoryField(p.id, 'available', -1)}
                          className="w-6 h-6 rounded border border-[#D4D4D4] bg-white hover:bg-[#F1F1F1] font-bold cursor-pointer"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min={0}
                          value={p.available}
                          onChange={(e) => setInventoryExact(p.id, 'available', Number(e.target.value) || 0)}
                          className="w-16 px-2 py-1 rounded border border-[#D4D4D4] text-right tabular-nums font-semibold text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => adjustInventoryField(p.id, 'available', 1)}
                          className="w-6 h-6 rounded border border-[#D4D4D4] bg-white hover:bg-[#F1F1F1] font-bold cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </td>
                    <td className="p-3 text-right font-bold tabular-nums text-[#1A1A1A]">{p.onHand}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PURCHASE ORDERS TAB */}
      {subTab === 'purchase_orders' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPoMode('list')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  poMode === 'list' ? 'bg-[#303030] text-white' : 'bg-white border border-[#E3E3E3]'
                }`}
              >
                Saved POs ({adminState.purchaseOrders.length})
              </button>
              <button
                type="button"
                onClick={() => setPoMode('create')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  poMode === 'create' ? 'bg-[#303030] text-white' : 'bg-white border border-[#E3E3E3]'
                }`}
              >
                + Create purchase order
              </button>
              <button
                type="button"
                onClick={() => setPoMode('empty')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  poMode === 'empty' ? 'bg-[#303030] text-white' : 'bg-white border border-[#E3E3E3]'
                }`}
              >
                Empty view
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={onOpenVoice} className="shopify-btn-secondary px-3 py-1.5 text-xs cursor-pointer">
                Voice PO Ingestion
              </button>
              <button type="button" onClick={onOpenTechPack} className="shopify-btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer">
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Tech-Pack PO Engine</span>
              </button>
            </div>
          </div>

          {poMode === 'empty' ? (
            <div className="shopify-card p-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#F1F1F1] mx-auto flex items-center justify-center text-[#616161]">
                <FileSpreadsheet className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-[#1A1A1A]">Manage your purchase orders</h2>
              <p className="text-xs text-[#616161] max-w-md mx-auto">
                Track incoming inventory from Bangladeshi tanneries and garment exporters, calculate landed taxes, and update stock upon arrival.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setPoMode('create')}
                  className="shopify-btn-primary px-4 py-2 text-xs cursor-pointer"
                >
                  Create purchase order
                </button>
              </div>
            </div>
          ) : poMode === 'list' ? (
            <div className="shopify-card overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F7F7F7] border-b border-[#E3E3E3] text-[#616161]">
                    <th className="p-3 font-semibold">PO #</th>
                    <th className="p-3 font-semibold">Supplier</th>
                    <th className="p-3 font-semibold">Destination</th>
                    <th className="p-3 font-semibold">Status</th>
                    <th className="p-3 font-semibold">ETA</th>
                    <th className="p-3 font-semibold text-right">Total</th>
                    <th className="p-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEFEF]">
                  {adminState.purchaseOrders.map((po) => {
                    const poTotal =
                      po.lines.reduce((s, l) => s + l.qty * l.cost * (1 + l.taxPct / 100), 0) +
                      po.shippingCost;
                    return (
                      <tr key={po.id} className="hover:bg-[#FAFAFA]">
                        <td className="p-3 font-bold text-[#1A1A1A]">{po.poNumber}</td>
                        <td className="p-3 text-[#303030]">{po.supplierName}</td>
                        <td className="p-3 text-[#616161]">{po.destination}</td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              po.status === 'Received'
                                ? 'bg-[#CDFEE1] text-[#0C5132]'
                                : po.status === 'Ordered'
                                  ? 'bg-[#E0F0FF] text-[#00527C]'
                                  : 'bg-[#FFF1E3] text-[#5E4200]'
                            }`}
                          >
                            {po.status}
                          </span>
                        </td>
                        <td className="p-3 text-[#616161] tabular-nums">{po.estimatedArrival}</td>
                        <td className="p-3 text-right font-semibold tabular-nums">৳{Math.round(poTotal).toLocaleString()}</td>
                        <td className="p-3 text-right">
                          {po.status !== 'Received' && (
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateAdminState((prev) => ({
                                  ...prev,
                                  purchaseOrders: prev.purchaseOrders.map((x) =>
                                    x.id === po.id ? { ...x, status: 'Received' } : x
                                  ),
                                  products: prev.products.map((prod) => {
                                    const line = po.lines.find((l) => l.productId === prod.id);
                                    if (!line) return prod;
                                    const avail = prod.available + line.qty;
                                    return {
                                      ...prod,
                                      available: avail,
                                      onHand: avail + prod.committed,
                                      incoming: Math.max(0, prod.incoming - line.qty),
                                    };
                                  }),
                                }));
                                notify(`Received ${po.poNumber} into ${po.destination}.`);
                              }}
                              className="px-2.5 py-1 rounded-full bg-[#303030] text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Receive inventory
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            /* Full 2-Column Create Purchase Order Form */
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
              <div className="lg:col-span-2 space-y-4">
                <div className="shopify-card p-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <label className="block font-semibold text-[#303030]">
                    Supplier
                    <select
                      value={poForm.supplierName}
                      onChange={(e) => setPoForm({ ...poForm, supplierName: e.target.value })}
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                    >
                      <option>Bengal Tannery &amp; Craft Ltd.</option>
                      <option>Dhaka Apex Leather Exports</option>
                      <option>Gazipur Compact Knitwear Mills</option>
                      <option>Savar LWG Certified Tannery</option>
                    </select>
                  </label>
                  <label className="block font-semibold text-[#303030]">
                    Destination
                    <select
                      value={poForm.destination}
                      onChange={(e) => setPoForm({ ...poForm, destination: e.target.value })}
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                    >
                      <option>Dhaka Atelier Vault</option>
                      <option>Gazipur Bonded Hub</option>
                      <option>Banani Flagship Showroom</option>
                    </select>
                  </label>
                </div>

                <div className="shopify-card p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#1A1A1A]">Add products</span>
                    <div className="flex items-center gap-2">
                      <input
                        value={poForm.productSearch}
                        onChange={(e) => setPoForm({ ...poForm, productSearch: e.target.value })}
                        placeholder="Search SKU to add..."
                        className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const match =
                            adminState.products.find(
                              (p) =>
                                !poForm.productSearch ||
                                p.title.toLowerCase().includes(poForm.productSearch.toLowerCase()) ||
                                p.sku.toLowerCase().includes(poForm.productSearch.toLowerCase())
                            ) || adminState.products[0];
                          if (!match) return;
                          setPoForm((prev) => ({
                            ...prev,
                            lines: [
                              ...prev.lines,
                              {
                                id: `pol-${Date.now()}`,
                                productId: match.id,
                                sku: match.sku,
                                title: match.title,
                                supplierSku: `SUP-${match.sku}`,
                                qty: 25,
                                cost: match.costBdt,
                                taxPct: 5,
                              },
                            ],
                          }));
                        }}
                        className="shopify-btn-secondary px-3 py-1.5 text-xs cursor-pointer"
                      >
                        + Add line
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#E3E3E3] text-[#616161]">
                          <th className="py-2 font-semibold">Product</th>
                          <th className="py-2 font-semibold">Supplier SKU</th>
                          <th className="py-2 font-semibold text-right">Qty</th>
                          <th className="py-2 font-semibold text-right">Cost</th>
                          <th className="py-2 font-semibold text-right">Tax %</th>
                          <th className="py-2 font-semibold text-right">Total</th>
                          <th className="py-2"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFEFEF]">
                        {poForm.lines.map((line) => (
                          <tr key={line.id}>
                            <td className="py-2 pr-2 font-semibold text-[#303030]">{line.title}</td>
                            <td className="py-2 pr-2">
                              <input
                                value={line.supplierSku}
                                onChange={(e) =>
                                  setPoForm((p) => ({
                                    ...p,
                                    lines: p.lines.map((l) =>
                                      l.id === line.id ? { ...l, supplierSku: e.target.value } : l
                                    ),
                                  }))
                                }
                                className="w-24 px-2 py-1 rounded border border-[#D4D4D4] text-xs"
                              />
                            </td>
                            <td className="py-2 text-right">
                              <input
                                type="number"
                                min={1}
                                value={line.qty}
                                onChange={(e) =>
                                  setPoForm((p) => ({
                                    ...p,
                                    lines: p.lines.map((l) =>
                                      l.id === line.id ? { ...l, qty: Math.max(1, Number(e.target.value) || 1) } : l
                                    ),
                                  }))
                                }
                                className="w-16 px-2 py-1 rounded border border-[#D4D4D4] text-right tabular-nums"
                              />
                            </td>
                            <td className="py-2 text-right">
                              <input
                                type="number"
                                min={0}
                                value={line.cost}
                                onChange={(e) =>
                                  setPoForm((p) => ({
                                    ...p,
                                    lines: p.lines.map((l) =>
                                      l.id === line.id ? { ...l, cost: Math.max(0, Number(e.target.value) || 0) } : l
                                    ),
                                  }))
                                }
                                className="w-20 px-2 py-1 rounded border border-[#D4D4D4] text-right tabular-nums"
                              />
                            </td>
                            <td className="py-2 text-right">
                              <input
                                type="number"
                                min={0}
                                value={line.taxPct}
                                onChange={(e) =>
                                  setPoForm((p) => ({
                                    ...p,
                                    lines: p.lines.map((l) =>
                                      l.id === line.id ? { ...l, taxPct: Math.max(0, Number(e.target.value) || 0) } : l
                                    ),
                                  }))
                                }
                                className="w-14 px-2 py-1 rounded border border-[#D4D4D4] text-right tabular-nums"
                              />
                            </td>
                            <td className="py-2 text-right font-semibold tabular-nums">
                              ৳{Math.round(line.qty * line.cost * (1 + line.taxPct / 100)).toLocaleString()}
                            </td>
                            <td className="py-2 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  setPoForm((p) => ({ ...p, lines: p.lines.filter((l) => l.id !== line.id) }))
                                }
                                className="text-[#8A8A8A] hover:text-[#8E1F0B] cursor-pointer p-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="shopify-card p-4 space-y-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block font-semibold text-[#303030]">
                      Estimated arrival
                      <input
                        type="date"
                        value={poForm.estimatedArrival}
                        onChange={(e) => setPoForm({ ...poForm, estimatedArrival: e.target.value })}
                        className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                      />
                    </label>
                    <label className="block font-semibold text-[#303030]">
                      Reference number
                      <input
                        value={poForm.referenceNumber}
                        onChange={(e) => setPoForm({ ...poForm, referenceNumber: e.target.value })}
                        className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                      />
                    </label>
                  </div>
                  <label className="block font-semibold text-[#303030]">
                    Note to supplier
                    <textarea
                      rows={2}
                      value={poForm.noteToSupplier}
                      onChange={(e) => setPoForm({ ...poForm, noteToSupplier: e.target.value })}
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                    />
                  </label>
                </div>
              </div>

              {/* Right Column: Cost Summary + Terms + Tags */}
              <div className="space-y-4 text-xs">
                <div className="shopify-card p-4 space-y-3">
                  <div className="text-sm font-bold text-[#1A1A1A]">Cost summary</div>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between text-[#616161]">
                      <span>Items ({poTotals.units} units)</span>
                      <span className="tabular-nums">৳{Math.round(poTotals.subtotal).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-[#616161]">
                      <span>Taxes (Included)</span>
                      <span className="tabular-nums">৳{Math.round(poTotals.taxes).toLocaleString()}</span>
                    </div>
                    <label className="flex items-center justify-between text-[#616161] pt-1">
                      <span>Shipping / Freight</span>
                      <input
                        type="number"
                        min={0}
                        value={poForm.shippingCost}
                        onChange={(e) => setPoForm({ ...poForm, shippingCost: Number(e.target.value) || 0 })}
                        className="w-24 px-2 py-1 rounded border border-[#D4D4D4] text-right tabular-nums"
                      />
                    </label>
                    <div className="flex justify-between pt-2 border-t border-[#EFEFEF] text-sm font-bold text-[#1A1A1A]">
                      <span>Total</span>
                      <span className="tabular-nums">৳{Math.round(poTotals.total).toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                <div className="shopify-card p-4 space-y-3">
                  <label className="block font-semibold text-[#303030]">
                    Payment terms
                    <select
                      value={poForm.paymentTerms}
                      onChange={(e) => setPoForm({ ...poForm, paymentTerms: e.target.value })}
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                    >
                      <option>50% Advance · 50% on QC</option>
                      <option>Net 30</option>
                      <option>Net 45</option>
                      <option>Letter of Credit (L/C)</option>
                    </select>
                  </label>
                  <label className="block font-semibold text-[#303030]">
                    Supplier currency
                    <select
                      value={poForm.currency}
                      onChange={(e) => setPoForm({ ...poForm, currency: e.target.value })}
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                    >
                      <option>BDT (৳)</option>
                      <option>USD ($)</option>
                      <option>EUR (€)</option>
                    </select>
                  </label>
                  <label className="block font-semibold text-[#303030]">
                    Tags
                    <input
                      value={poForm.tagsText}
                      onChange={(e) => setPoForm({ ...poForm, tagsText: e.target.value })}
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                    />
                  </label>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleSavePO('Draft')}
                    className="flex-1 shopify-btn-secondary py-2.5 text-xs cursor-pointer"
                  >
                    Save as draft
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSavePO('Ordered')}
                    className="flex-1 shopify-btn-primary py-2.5 text-xs cursor-pointer"
                  >
                    Mark as ordered
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Product Create / Edit Modal */}
      {editingProd && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4" onClick={() => setEditingProd(null)}>
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleSaveProductModal(e)}
            className="w-full max-w-lg bg-white rounded-2xl border border-[#E3E3E3] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#EFEFEF] flex items-center justify-between">
              <h2 className="text-base font-bold text-[#1A1A1A]">
                {adminState.products.some((p) => p.id === editingProd.id) ? 'Edit product' : 'Add product'}
              </h2>
              <button type="button" onClick={() => setEditingProd(null)} className="p-1 rounded-lg hover:bg-[#F1F1F1] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <label className="block font-semibold text-[#303030]">
                Title
                <input
                  required
                  value={editingProd.title}
                  onChange={(e) => setEditingProd({ ...editingProd, title: e.target.value })}
                  placeholder="Full-Grain Leather Bi-Fold Wallet"
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block font-semibold text-[#303030]">
                  SKU
                  <input
                    required
                    value={editingProd.sku}
                    onChange={(e) => setEditingProd({ ...editingProd, sku: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                  />
                </label>
                <label className="block font-semibold text-[#303030]">
                  Status
                  <select
                    value={editingProd.status}
                    onChange={(e) => setEditingProd({ ...editingProd, status: e.target.value as any })}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                  >
                    <option value="Active">Active</option>
                    <option value="Draft">Draft</option>
                    <option value="Archived">Archived</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <label className="block font-semibold text-[#303030]">
                  Price (৳)
                  <input
                    type="number"
                    min={0}
                    value={editingProd.priceBdt}
                    onChange={(e) => setEditingProd({ ...editingProd, priceBdt: Number(e.target.value) || 0 })}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                  />
                </label>
                <label className="block font-semibold text-[#303030]">
                  Cost (৳)
                  <input
                    type="number"
                    min={0}
                    value={editingProd.costBdt}
                    onChange={(e) => setEditingProd({ ...editingProd, costBdt: Number(e.target.value) || 0 })}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                  />
                </label>
                <label className="block font-semibold text-[#303030]">
                  Available Qty
                  <input
                    type="number"
                    min={0}
                    value={editingProd.available}
                    onChange={(e) => setEditingProd({ ...editingProd, available: Number(e.target.value) || 0 })}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block font-semibold text-[#303030]">
                  Category
                  <input
                    value={editingProd.category}
                    onChange={(e) => setEditingProd({ ...editingProd, category: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                  />
                </label>
                <label className="block font-semibold text-[#303030]">
                  Vendor
                  <input
                    value={editingProd.vendor}
                    onChange={(e) => setEditingProd({ ...editingProd, vendor: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                  />
                </label>
              </div>
              <label className="block font-semibold text-[#303030]">
                Studio Media Asset
                <select
                  value={editingProd.image}
                  onChange={(e) => setEditingProd({ ...editingProd, image: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                >
                  <option value={STUDIO_IMAGES.wallet}>Aniline Leather Wallet</option>
                  <option value={STUDIO_IMAGES.belt}>Brushed Brass Belt</option>
                  <option value={STUDIO_IMAGES.tee}>RAWx 280 GSM Tee</option>
                  <option value={STUDIO_IMAGES.folio}>Cognac Passport Folio</option>
                  <option value={STUDIO_IMAGES.heroBanner}>Atelier Showroom</option>
                </select>
              </label>
            </div>
            <div className="px-5 py-3.5 border-t border-[#EFEFEF] flex justify-end gap-2 bg-[#FAFAFA]">
              <button type="button" onClick={() => setEditingProd(null)} className="shopify-btn-secondary px-4 py-2 text-xs cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="shopify-btn-primary px-4 py-2 text-xs cursor-pointer">
                Save product
              </button>
            </div>
          </form>
        </div>
      )}

      {/* + Create Collection Modal */}
      {newCollectionModal && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4" onClick={() => setNewCollectionModal(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-2xl border border-[#E3E3E3] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#EFEFEF] flex items-center justify-between">
              <h2 className="text-base font-bold text-[#1A1A1A]">Create collection</h2>
              <button type="button" onClick={() => setNewCollectionModal(false)} className="p-1 rounded-lg hover:bg-[#F1F1F1] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <label className="block font-semibold text-[#303030]">
                Collection title
                <input
                  value={collectionDraft.title}
                  onChange={(e) => setCollectionDraft({ ...collectionDraft, title: e.target.value })}
                  placeholder="e.g. Winter Travel Essentials"
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                />
              </label>
              <label className="block font-semibold text-[#303030]">
                Description
                <textarea
                  rows={2}
                  value={collectionDraft.description}
                  onChange={(e) => setCollectionDraft({ ...collectionDraft, description: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                />
              </label>
              <div className="flex gap-4 pt-1">
                <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="radio"
                    checked={collectionDraft.type === 'Manual'}
                    onChange={() => setCollectionDraft({ ...collectionDraft, type: 'Manual' })}
                  />
                  Manual
                </label>
                <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="radio"
                    checked={collectionDraft.type === 'Automated'}
                    onChange={() => setCollectionDraft({ ...collectionDraft, type: 'Automated' })}
                  />
                  Automated
                </label>
              </div>
              {collectionDraft.type === 'Automated' ? (
                <label className="block font-semibold text-[#303030]">
                  Rule condition
                  <input
                    value={collectionDraft.rule}
                    onChange={(e) => setCollectionDraft({ ...collectionDraft, rule: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                  />
                </label>
              ) : (
                <div className="space-y-1.5">
                  <div className="font-semibold text-[#303030]">Assign products</div>
                  <div className="max-h-36 overflow-y-auto border border-[#E3E3E3] rounded-lg divide-y divide-[#EFEFEF]">
                    {adminState.products.map((p) => (
                      <label key={p.id} className="flex items-center gap-2 px-3 py-2 hover:bg-[#FAFAFA] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={collectionDraft.productIds.includes(p.id)}
                          onChange={() =>
                            setCollectionDraft((d) => ({
                              ...d,
                              productIds: d.productIds.includes(p.id)
                                ? d.productIds.filter((x) => x !== p.id)
                                : [...d.productIds, p.id],
                            }))
                          }
                        />
                        <span>{p.title}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="px-5 py-3.5 border-t border-[#EFEFEF] flex justify-end gap-2 bg-[#FAFAFA]">
              <button type="button" onClick={() => setNewCollectionModal(false)} className="shopify-btn-secondary px-4 py-2 text-xs cursor-pointer">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const item: AdminCollectionItem = {
                    id: `col-${Date.now()}`,
                    title: collectionDraft.title || 'New Atelier Collection',
                    type: collectionDraft.type,
                    description: collectionDraft.description || 'Curated collection',
                    rules: collectionDraft.type === 'Automated' ? [collectionDraft.rule] : ['Manual selection'],
                    productIds: collectionDraft.productIds.length > 0 ? collectionDraft.productIds : [adminState.products[0]?.id].filter(Boolean),
                    image: STUDIO_IMAGES.wallet,
                    publishedOnline: true,
                    updatedAt: new Date().toISOString(),
                  };
                  onUpdateAdminState((prev) => ({ ...prev, collections: [item, ...prev.collections] }));
                  setNewCollectionModal(false);
                  notify(`Collection "${item.title}" created.`);
                }}
                className="shopify-btn-primary px-4 py-2 text-xs cursor-pointer"
              >
                Save collection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
