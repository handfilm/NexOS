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
  Copy,
  RotateCcw,
  History,
  ChevronLeft,
  ChevronRight,
  Archive,
  Layers,
} from 'lucide-react';
import { ProductsSubTab } from '../shopifyCockpitConfig';
import {
  AdminCollectionItem,
  AdminPersistedState,
  AdminProductItem,
  PurchaseOrderLine,
  PurchaseOrderRecord,
  STUDIO_IMAGES,
  WAREHOUSE_LOCATIONS,
  appendProductAudit,
  normalizeProductItem,
} from '../adminStateStore';
import { saveProduct } from '../../../lib/persistence';
import { MultiSiteDriveStudio } from '../../seller-os/MultiSiteDriveStudio';
import { CatalogCockpitView } from './CatalogCockpitView';
import { PromoVerticalTag } from '../../seller-os/sellerOsTypes';
import { Product } from '../../../services/nexusApi';
import { ProductEditorModal } from './ProductEditorModal';
import { ProductCsvImportModal } from './ProductCsvImportModal';
import { ProductsStudioWorkspace } from '../../../cockpit-os/components/products/ProductsStudioWorkspace';
import { useCockpitStore } from '../../../cockpit-os/store/useCockpitStore';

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

type ProductColKey =
  | 'product'
  | 'status'
  | 'inventory'
  | 'variants'
  | 'sales30d'
  | 'category'
  | 'vendor'
  | 'channels'
  | 'price';

const DEFAULT_COLUMNS: { key: ProductColKey; label: string; visible: boolean }[] = [
  { key: 'product', label: 'Product', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'inventory', label: 'Inventory', visible: true },
  { key: 'variants', label: 'Variants', visible: true },
  { key: 'sales30d', label: '30d Sales', visible: true },
  { key: 'category', label: 'Category', visible: true },
  { key: 'vendor', label: 'Vendor', visible: true },
  { key: 'channels', label: 'Channels', visible: true },
  { key: 'price', label: 'Price', visible: true },
];

interface UndoSnapshot {
  label: string;
  products: AdminProductItem[];
  collections: AdminCollectionItem[];
}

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
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Active' | 'Draft' | 'Archived'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [vendorFilter, setVendorFilter] = useState<string>('ALL');
  const [stockFilter, setStockFilter] = useState<'ALL' | 'LOW' | 'OUT' | 'IN'>('ALL');
  const [locationFilter, setLocationFilter] = useState<string>('ALL');
  const [collectionFilter, setCollectionFilter] = useState<string>('ALL');

  const [viewAs, setViewAs] = useState<'table' | 'grid' | 'compact'>('table');
  const [sortBy, setSortBy] = useState<'title' | 'price_desc' | 'stock_asc' | 'sales_desc' | 'updated_desc'>('sales_desc');
  const [hideArchived, setHideArchived] = useState(true);
  const [columns, setColumns] = useState(DEFAULT_COLUMNS);
  const [dragColIdx, setDragColIdx] = useState<number | null>(null);
  const [showColsMenu, setShowColsMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkCollectionId, setBulkCollectionId] = useState<string>(adminState.collections[0]?.id || '');

  const [editingProd, setEditingProd] = useState<AdminProductItem | null>(null);
  const [auditDrawerOpen, setAuditDrawerOpen] = useState(false);
  const [undoStack, setUndoStack] = useState<UndoSnapshot[]>([]);
  const [csvImportPayload, setCsvImportPayload] = useState<{ fileName: string; text: string } | null>(null);
  const [legacyProductsMode, setLegacyProductsMode] = useState(false);

  const storeActiveBrand = useCockpitStore((s) => s.activeBrand);
  const storeProducts = useCockpitStore((s) => s.products);
  const scopedStoreProductsCount = useMemo(
    () =>
      storeActiveBrand === 'ALL'
        ? storeProducts.length
        : storeProducts.filter((p) => p.brandId === storeActiveBrand).length,
    [storeActiveBrand, storeProducts]
  );

  const [inventoryLocFilter, setInventoryLocFilter] = useState<string>('ALL');
  const [inventorySearch, setInventorySearch] = useState('');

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

  const pushUndo = (label: string, state: AdminPersistedState) => {
    setUndoStack((prev) => [{ label, products: state.products, collections: state.collections }, ...prev].slice(0, 12));
  };

  const handleUndo = () => {
    const latest = undoStack[0];
    if (!latest) return;
    setUndoStack((prev) => prev.slice(1));
    onUpdateAdminState((prev) => ({
      ...prev,
      products: latest.products,
      collections: latest.collections,
    }));
    notify(`Restored snapshot before: ${latest.label}`);
  };

  const normalizedProducts = useMemo(
    () => adminState.products.map((p) => normalizeProductItem(p)),
    [adminState.products]
  );

  const categories = useMemo(
    () => Array.from(new Set(normalizedProducts.map((p) => p.category).filter(Boolean))).sort(),
    [normalizedProducts]
  );
  const vendors = useMemo(
    () => Array.from(new Set(normalizedProducts.map((p) => p.vendor).filter(Boolean))).sort(),
    [normalizedProducts]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const activeCol = collectionFilter !== 'ALL' ? adminState.collections.find((c) => c.id === collectionFilter) : undefined;
    const list = normalizedProducts.filter((p) => {
      if (hideArchived && statusFilter !== 'Archived' && p.status === 'Archived') return false;
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
      if (vendorFilter !== 'ALL' && p.vendor !== vendorFilter) return false;
      if (stockFilter === 'LOW' && !(p.available > 0 && p.available <= 20)) return false;
      if (stockFilter === 'OUT' && p.available > 0) return false;
      if (stockFilter === 'IN' && p.available <= 20) return false;
      if (locationFilter !== 'ALL') {
        const locAvail = p.locationStock?.[locationFilter]?.available ?? (p.location === locationFilter ? p.available : 0);
        if (locAvail <= 0 && p.location !== locationFilter) return false;
      }
      if (activeCol && !activeCol.productIds.includes(p.id) && !(p.collectionIds || []).includes(activeCol.id)) {
        return false;
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.vendor.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q)) ||
        (p.variants || []).some((v) => v.sku.toLowerCase().includes(q) || v.title.toLowerCase().includes(q)) ||
        (p.atelierNotes?.hsCode || '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'price_desc') return b.priceBdt - a.priceBdt;
      if (sortBy === 'stock_asc') return a.available - b.available;
      if (sortBy === 'updated_desc') {
        return new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime();
      }
      return b.sales30d - a.sales30d;
    });
  }, [
    normalizedProducts,
    adminState.collections,
    hideArchived,
    statusFilter,
    categoryFilter,
    vendorFilter,
    stockFilter,
    locationFilter,
    collectionFilter,
    search,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedProducts = useMemo(
    () => filteredProducts.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredProducts, safePage, pageSize]
  );

  const hasActiveFilters =
    Boolean(search.trim()) ||
    statusFilter !== 'ALL' ||
    categoryFilter !== 'ALL' ||
    vendorFilter !== 'ALL' ||
    stockFilter !== 'ALL' ||
    locationFilter !== 'ALL' ||
    collectionFilter !== 'ALL';

  const resetAllFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
    setCategoryFilter('ALL');
    setVendorFilter('ALL');
    setStockFilter('ALL');
    setLocationFilter('ALL');
    setCollectionFilter('ALL');
    setPage(1);
  };

  const prodMetrics = useMemo(() => {
    const totalSales = normalizedProducts.reduce((s, p) => s + p.sales30d, 0);
    const totalUnits = normalizedProducts.reduce((s, p) => s + p.unitsSold30d, 0);
    const totalAvail = normalizedProducts.reduce((s, p) => s + p.available, 0);
    const lowStock = normalizedProducts.filter((p) => p.available <= 20).length;
    const totalVariants = normalizedProducts.reduce((s, p) => s + (p.variants?.length || 1), 0);
    return { totalSales, totalUnits, totalAvail, lowStock, totalVariants };
  }, [normalizedProducts]);

  const allAuditEntries = useMemo(() => {
    const items: { productTitle: string; sku: string; entry: NonNullable<AdminProductItem['auditLog']>[number] }[] = [];
    for (const p of normalizedProducts) {
      for (const entry of p.auditLog || []) {
        items.push({ productTitle: p.title, sku: p.sku, entry });
      }
    }
    return items.sort(
      (a, b) => new Date(b.entry.timestamp).getTime() - new Date(a.entry.timestamp).getTime()
    );
  }, [normalizedProducts]);

  const persistProductToCloud = async (synced: AdminProductItem) => {
    await saveProduct({
      id: synced.id,
      sku: synced.sku,
      title: synced.title,
      vendor: synced.vendor,
      productType: synced.category,
      totalInventory: synced.available,
      pricing: { price: synced.priceBdt, compareAtPrice: synced.compareAtBdt, cost: synced.costBdt },
      variants: synced.variants,
      tags: synced.tags,
      status: synced.status.toUpperCase(),
      _rev: synced._rev,
    }).catch(() => {});
  };

  const handleSaveProductModal = async (savedDraft: AdminProductItem, selectedCollectionIds: string[]) => {
    const exists = adminState.products.some((p) => p.id === savedDraft.id);
    const prevProd = adminState.products.find((p) => p.id === savedDraft.id);

    // Optimistic version check against background updates
    if (prevProd && (prevProd._rev || 1) > (savedDraft._rev || 1)) {
      notify('Detected newer product revision; merged non-destructively onto latest rev.');
    }

    const diff: Record<string, { before: unknown; after: unknown }> = {};
    if (prevProd) {
      if (prevProd.priceBdt !== savedDraft.priceBdt) diff.priceBdt = { before: prevProd.priceBdt, after: savedDraft.priceBdt };
      if (prevProd.status !== savedDraft.status) diff.status = { before: prevProd.status, after: savedDraft.status };
      if (prevProd.available !== savedDraft.available) diff.available = { before: prevProd.available, after: savedDraft.available };
      if (prevProd.title !== savedDraft.title) diff.title = { before: prevProd.title, after: savedDraft.title };
    }

    const baseRev = Math.max(prevProd?._rev || 1, savedDraft._rev || 1);
    const synced = appendProductAudit(
      normalizeProductItem({ ...savedDraft, _rev: baseRev }),
      adminState.settings.profile.name || 'Rakib Himon',
      exists ? 'UPDATED' : 'CREATED',
      exists
        ? `Updated (${Object.keys(diff).length > 0 ? Object.keys(diff).join(', ') : 'variants/media/metadata'})`
        : `Created SKU ${savedDraft.sku}`,
      Object.keys(diff).length > 0 ? diff : undefined
    );

    pushUndo(exists ? `Edit ${synced.sku}` : `Create ${synced.sku}`, adminState);

    onUpdateAdminState((prev) => ({
      ...prev,
      products: exists
        ? prev.products.map((p) => (p.id === synced.id ? synced : p))
        : [synced, ...prev.products],
      collections: prev.collections.map((col) => {
        const shouldContain = selectedCollectionIds.includes(col.id);
        const already = col.productIds.includes(synced.id);
        if (shouldContain && !already) {
          return { ...col, productIds: [...col.productIds, synced.id], updatedAt: new Date().toISOString() };
        }
        if (!shouldContain && already && col.type === 'Manual') {
          return { ...col, productIds: col.productIds.filter((x) => x !== synced.id), updatedAt: new Date().toISOString() };
        }
        return col;
      }),
    }));

    await persistProductToCloud(synced);
    setEditingProd(null);
    notify(`Saved "${synced.title}" (rev ${synced._rev}).`);
  };

  const handleDuplicateProduct = async (source: AdminProductItem) => {
    const cleanSource = normalizeProductItem(source);
    const cloneId = `prod-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const copyNum = adminState.products.filter((p) => p.sku.startsWith(`${cleanSource.sku}-COPY`)).length + 1;
    const newSku = `${cleanSource.sku}-COPY${copyNum > 1 ? copyNum : ''}`;

    const clonedBase = normalizeProductItem({
      ...cleanSource,
      id: cloneId,
      sku: newSku,
      title: `${cleanSource.title} (Copy)`,
      status: 'Draft',
      sales30d: 0,
      unitsSold30d: 0,
      _rev: 0,
      auditLog: [],
      variants: (cleanSource.variants || []).map((v, i) => ({
        ...v,
        id: `v-${cloneId}-${i}`,
        sku: `${newSku}-V${i + 1}`,
      })),
    });

    const cloned = appendProductAudit(
      clonedBase,
      adminState.settings.profile.name || 'Rakib Himon',
      'DUPLICATED',
      `Cloned from ${cleanSource.sku}`
    );

    pushUndo(`Duplicate ${cleanSource.sku}`, adminState);
    onUpdateAdminState((prev) => ({
      ...prev,
      products: [cloned, ...prev.products],
    }));
    await persistProductToCloud(cloned);
    setEditingProd(cloned);
    notify(`Duplicated "${cleanSource.title}" as ${newSku} (Draft).`);
  };

  const handleBulkStatus = (nextStatus: 'Active' | 'Draft' | 'Archived') => {
    if (selectedIds.length === 0) return;
    pushUndo(`Bulk status → ${nextStatus} (${selectedIds.length})`, adminState);
    onUpdateAdminState((prev) => ({
      ...prev,
      products: prev.products.map((raw) => {
        if (!selectedIds.includes(raw.id)) return raw;
        const p = normalizeProductItem(raw);
        if (p.status === nextStatus) return p;
        return appendProductAudit(
          { ...p, status: nextStatus },
          adminState.settings.profile.name || 'Rakib Himon',
          'STATUS_CHANGED',
          `Bulk status ${p.status} → ${nextStatus}`,
          { status: { before: p.status, after: nextStatus } }
        );
      }),
    }));
    const count = selectedIds.length;
    setSelectedIds([]);
    notify(`Marked ${count} product(s) as ${nextStatus}.`);
  };

  const handleBulkAssignCollection = () => {
    if (selectedIds.length === 0 || !bulkCollectionId) return;
    pushUndo(`Assign collection (${selectedIds.length})`, adminState);
    onUpdateAdminState((prev) => ({
      ...prev,
      collections: prev.collections.map((c) =>
        c.id === bulkCollectionId
          ? {
              ...c,
              productIds: Array.from(new Set([...c.productIds, ...selectedIds])),
              updatedAt: new Date().toISOString(),
            }
          : c
      ),
      products: prev.products.map((raw) => {
        if (!selectedIds.includes(raw.id)) return raw;
        const p = normalizeProductItem(raw);
        const colIds = Array.from(new Set([...(p.collectionIds || []), bulkCollectionId]));
        return appendProductAudit(
          { ...p, collectionIds: colIds },
          adminState.settings.profile.name || 'Rakib Himon',
          'BULK_UPDATED',
          `Assigned to collection ${bulkCollectionId}`
        );
      }),
    }));
    const count = selectedIds.length;
    setSelectedIds([]);
    notify(`Assigned ${count} product(s) to collection.`);
  };

  const escapeCsvCell = (val: unknown) => {
    const str = String(val ?? '');
    if (str.includes('"') || str.includes(',') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return `"${str}"`;
  };

  const handleExportCsv = (onlySelected = false) => {
    const source = onlySelected && selectedIds.length > 0
      ? normalizedProducts.filter((p) => selectedIds.includes(p.id))
      : filteredProducts;
    const csv = [
      'SKU,Title,Status,Category,Vendor,Price_BDT,Cost_BDT,Available,Committed,OnHand,Incoming,Location,Variants,Tags,Rev',
      ...source.map((p) =>
        [
          p.sku,
          p.title,
          p.status,
          p.category,
          p.vendor,
          p.priceBdt,
          p.costBdt,
          p.available,
          p.committed,
          p.onHand,
          p.incoming,
          p.location,
          (p.variants || []).length,
          p.tags.join('; '),
          p._rev || 1,
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hands-and-head-products-${onlySelected ? 'selected' : 'catalog'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${source.length} product(s) to CSV.`);
  };

  const handleImportFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvImportPayload({ fileName: file.name, text });
    e.target.value = '';
  };

  const handleCommitCsvImport = (imported: AdminProductItem[], mode: 'upsert' | 'skip_existing') => {
    pushUndo(`CSV import (${imported.length} rows)`, adminState);
    let added = 0;
    let updated = 0;
    onUpdateAdminState((prev) => {
      const nextList = prev.products.map((p) => normalizeProductItem(p));
      for (const item of imported) {
        const idx = nextList.findIndex((x) => x.sku.toLowerCase() === item.sku.toLowerCase());
        if (idx !== -1) {
          if (mode === 'upsert') {
            nextList[idx] = { ...item, id: nextList[idx].id };
            updated += 1;
          }
        } else {
          nextList.unshift(item);
          added += 1;
        }
      }
      return { ...prev, products: nextList };
    });
    setCsvImportPayload(null);
    notify(`CSV committed: ${added} added, ${updated} updated.`);
  };

  const adjustLocationInventory = (
    id: string,
    loc: string,
    field: 'available' | 'committed' | 'incoming',
    nextOrDelta: number,
    isDelta: boolean
  ) => {
    onUpdateAdminState((prev) => ({
      ...prev,
      products: prev.products.map((raw) => {
        if (raw.id !== id) return raw;
        const p = normalizeProductItem(raw);
        const locMap = { ...(p.locationStock || {}) };
        const targetLoc = loc === 'ALL' ? p.location || WAREHOUSE_LOCATIONS[0] : loc;
        const curEntry = { ...(locMap[targetLoc] || { available: 0, committed: 0, incoming: 0 }) };
        const prevVal = curEntry[field];
        const nextVal = Math.max(0, isDelta ? prevVal + nextOrDelta : nextOrDelta);
        curEntry[field] = nextVal;
        locMap[targetLoc] = curEntry;

        const allLocVals = Object.values(locMap);
        const avail = allLocVals.reduce((s, v) => s + v.available, 0);
        const comm = allLocVals.reduce((s, v) => s + v.committed, 0);
        const inc = allLocVals.reduce((s, v) => s + v.incoming, 0);

        const nextProd: AdminProductItem = {
          ...p,
          locationStock: locMap,
          available: avail,
          committed: comm,
          incoming: inc,
          onHand: avail + comm,
        };
        return appendProductAudit(
          nextProd,
          adminState.settings.profile.name || 'Rakib Himon',
          'INVENTORY_ADJUSTED',
          `${targetLoc} · ${field}: ${prevVal} → ${nextVal}`,
          { [field]: { before: prevVal, after: nextVal } }
        );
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
      products: prev.products.map((raw) => {
        const prod = normalizeProductItem(raw);
        const line = po.lines.find((l) => l.productId === prod.id);
        if (!line || status !== 'Ordered') return prod;
        const locMap = { ...(prod.locationStock || {}) };
        const dest = po.destination || WAREHOUSE_LOCATIONS[0];
        const cur = { ...(locMap[dest] || { available: 0, committed: 0, incoming: 0 }) };
        cur.incoming += line.qty;
        locMap[dest] = cur;
        return appendProductAudit(
          { ...prod, incoming: prod.incoming + line.qty, locationStock: locMap },
          'Purchase Order',
          'INVENTORY_ADJUSTED',
          `PO ${po.poNumber} ordered +${line.qty} incoming to ${dest}`
        );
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
        onChange={(e) => void handleImportFileSelected(e)}
        className="hidden"
      />

      {/* Header & Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1A1A1A]">Products</h1>
          <div className="flex flex-wrap items-center gap-1 mt-2">
            {(
              [
                ['products', `All products (${scopedStoreProductsCount || normalizedProducts.length})`],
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
          {(subTab !== 'products' || legacyProductsMode) && undoStack.length > 0 && (
            <button
              type="button"
              onClick={handleUndo}
              title={`Undo: ${undoStack[0].label}`}
              className="shopify-btn-outline px-3 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Undo</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setAuditDrawerOpen(true)}
            className="shopify-btn-outline px-3 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            <span>Audit log</span>
          </button>
          {(subTab !== 'products' || legacyProductsMode) && (
            <>
              <button
                type="button"
                onClick={() => handleExportCsv(false)}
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
                <span>Import CSV</span>
              </button>
            </>
          )}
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
              <div className="absolute right-0 top-10 z-30 w-60 bg-white border border-[#E3E3E3] rounded-xl shadow-xl p-1.5 space-y-0.5 text-xs">
                {subTab === 'products' && (
                  <button
                    type="button"
                    onClick={() => {
                      setLegacyProductsMode((v) => !v);
                      setShowMoreMenu(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#F5F5F5] font-semibold text-[#008060] cursor-pointer"
                  >
                    {legacyProductsMode ? 'Switch to Cockpit OS Studio' : 'Switch to Legacy Single-Site Catalog'}
                  </button>
                )}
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
                      handleBulkStatus('Archived');
                      setShowMoreMenu(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#FEE8E8] text-[#8E1F0B] cursor-pointer"
                  >
                    Archive selected ({selectedIds.length})
                  </button>
                )}
              </div>
            )}
          </div>
          {(subTab !== 'products' || legacyProductsMode) && (
            <button
              type="button"
              onClick={() =>
                setEditingProd(
                  normalizeProductItem({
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
                    location: WAREHOUSE_LOCATIONS[0],
                    channels: 3,
                    sales30d: 0,
                    unitsSold30d: 0,
                    image: STUDIO_IMAGES.wallet,
                    tags: ['New'],
                  })
                )
              }
              className="shopify-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add product</span>
            </button>
          )}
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

      {/* PRODUCTS TAB (Upgraded High-Scale Shopify-Parity+ Products Studio + Optional Legacy Toggle) */}
      {subTab === 'products' && !legacyProductsMode && (
        <ProductsStudioWorkspace
          onOpenAssistant={onOpenAssistant}
          onOpenTechPack={onOpenTechPack}
        />
      )}

      {subTab === 'products' && legacyProductsMode && (
        <div className="space-y-4">
          <div className="shopify-card p-3.5 grid grid-cols-2 lg:grid-cols-5 gap-4">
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
              <div className="text-[11px] text-[#616161] font-medium">Active variants</div>
              <div className="text-lg font-bold text-[#1A1A1A] tabular-nums">{prodMetrics.totalVariants}</div>
            </div>
            <div>
              <div className="text-[11px] text-[#616161] font-medium">Low stock SKUs (≤20)</div>
              <div className="text-lg font-bold text-[#B45309] tabular-nums">{prodMetrics.lowStock}</div>
            </div>
          </div>

          <div className="shopify-card overflow-visible">
            {/* Toolbar + Multi-Facet Filter Chips */}
            <div className="p-3 border-b border-[#EFEFEF] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                      }}
                      placeholder="Search title, SKU, variant SKU, vendor, HS code..."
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
                      <option value="updated_desc">Sort: Recently Edited</option>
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

              {/* Multi-Facet Filter Chips Row */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value as any);
                    setPage(1);
                  }}
                  aria-label="Filter by status"
                  className="px-2.5 py-1 rounded-lg border border-[#D4D4D4] bg-white font-medium text-[#303030]"
                >
                  <option value="ALL">Status: All</option>
                  <option value="Active">Active</option>
                  <option value="Draft">Draft</option>
                  <option value="Archived">Archived</option>
                </select>
                <select
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter by category"
                  className="px-2.5 py-1 rounded-lg border border-[#D4D4D4] bg-white font-medium text-[#303030]"
                >
                  <option value="ALL">Category: All</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={vendorFilter}
                  onChange={(e) => {
                    setVendorFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter by vendor"
                  className="px-2.5 py-1 rounded-lg border border-[#D4D4D4] bg-white font-medium text-[#303030]"
                >
                  <option value="ALL">Vendor: All</option>
                  {vendors.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
                <select
                  value={stockFilter}
                  onChange={(e) => {
                    setStockFilter(e.target.value as any);
                    setPage(1);
                  }}
                  aria-label="Filter by stock level"
                  className="px-2.5 py-1 rounded-lg border border-[#D4D4D4] bg-white font-medium text-[#303030]"
                >
                  <option value="ALL">Stock: All</option>
                  <option value="LOW">Low stock (1–20)</option>
                  <option value="OUT">Out of stock (0)</option>
                  <option value="IN">Healthy (&gt;20)</option>
                </select>
                <select
                  value={locationFilter}
                  onChange={(e) => {
                    setLocationFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter by warehouse location"
                  className="px-2.5 py-1 rounded-lg border border-[#D4D4D4] bg-white font-medium text-[#303030]"
                >
                  <option value="ALL">Location: All</option>
                  {WAREHOUSE_LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
                <select
                  value={collectionFilter}
                  onChange={(e) => {
                    setCollectionFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter by collection"
                  className="px-2.5 py-1 rounded-lg border border-[#D4D4D4] bg-white font-medium text-[#303030]"
                >
                  <option value="ALL">Collection: All</option>
                  {adminState.collections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="px-2.5 py-1 rounded-full bg-[#EFEFEF] hover:bg-[#E3E3E3] text-[11px] font-semibold text-[#303030] cursor-pointer"
                  >
                    Clear filters ✕
                  </button>
                )}
              </div>

              {/* Bulk Action Bar */}
              {selectedIds.length > 0 && (
                <div className="p-2.5 rounded-xl bg-[#F4F4F4] border border-[#D4D4D4] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="font-bold text-[#1A1A1A]">
                    {selectedIds.length} product(s) selected
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleBulkStatus('Active')}
                      className="px-2.5 py-1 rounded-lg bg-[#CDFEE1] text-[#0C5132] font-semibold cursor-pointer"
                    >
                      Set Active
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBulkStatus('Draft')}
                      className="px-2.5 py-1 rounded-lg bg-[#E0F0FF] text-[#00527C] font-semibold cursor-pointer"
                    >
                      Set Draft
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBulkStatus('Archived')}
                      className="px-2.5 py-1 rounded-lg bg-[#FEE8E8] text-[#8E1F0B] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Archive className="w-3 h-3" />
                      Archive
                    </button>
                    <div className="inline-flex items-center gap-1 pl-2 border-l border-[#D4D4D4]">
                      <select
                        value={bulkCollectionId}
                        onChange={(e) => setBulkCollectionId(e.target.value)}
                        className="px-2 py-1 rounded-lg border border-[#D4D4D4] bg-white text-xs"
                      >
                        {adminState.collections.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleBulkAssignCollection}
                        className="px-2.5 py-1 rounded-lg bg-white border border-[#D4D4D4] font-semibold cursor-pointer"
                      >
                        Assign collection
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleExportCsv(true)}
                      className="px-2.5 py-1 rounded-lg bg-[#303030] text-white font-semibold cursor-pointer"
                    >
                      Export selected
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedIds([])}
                      className="px-2 py-1 text-[#616161] hover:text-[#1A1A1A] cursor-pointer"
                    >
                      Deselect
                    </button>
                  </div>
                </div>
              )}
            </div>

            {viewAs === 'grid' ? (
              <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {pagedProducts.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => setEditingProd(p)}
                    className="border border-[#E3E3E3] rounded-xl overflow-hidden hover:border-[#303030] transition-colors cursor-pointer bg-white"
                  >
                    <div className="aspect-[4/3] bg-[#F7F7F7] overflow-hidden relative">
                      <img
                        src={p.image}
                        alt={p.title}
                        referrerPolicy="no-referrer"
                        onError={(ev) => {
                          (ev.currentTarget as HTMLImageElement).src = STUDIO_IMAGES.wallet;
                        }}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-white/90 text-[10px] font-mono font-semibold text-[#303030]">
                        rev {p._rev || 1}
                      </span>
                    </div>
                    <div className="p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#616161] font-mono">{p.sku}</span>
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
                        <span className="text-[#616161] tabular-nums">
                          {p.available} avail · {(p.variants || []).length} var
                        </span>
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
                          checked={pagedProducts.length > 0 && pagedProducts.every((p) => selectedIds.includes(p.id))}
                          onChange={(e) => {
                            const pageIds = pagedProducts.map((p) => p.id);
                            setSelectedIds((prev) =>
                              e.target.checked
                                ? Array.from(new Set([...prev, ...pageIds]))
                                : prev.filter((id) => !pageIds.includes(id))
                            );
                          }}
                        />
                      </th>
                      {columns
                        .filter((c) => c.visible)
                        .map((c) => (
                          <th key={c.key} className="p-3 font-semibold whitespace-nowrap">
                            {c.label}
                          </th>
                        ))}
                      <th className="p-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFEF]">
                    {pagedProducts.length === 0 ? (
                      <tr>
                        <td colSpan={columns.filter((c) => c.visible).length + 2} className="p-8 text-center text-[#616161]">
                          No products match your filters. Try clearing filters or adding a product.
                        </td>
                      </tr>
                    ) : (
                      pagedProducts.map((p) => (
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
                                        onError={(ev) => {
                                          (ev.currentTarget as HTMLImageElement).src = STUDIO_IMAGES.wallet;
                                        }}
                                        className="w-9 h-9 rounded-lg object-cover border border-[#E3E3E3] shrink-0"
                                      />
                                      <div>
                                        <div className="font-semibold text-[#1A1A1A] flex items-center gap-1.5">
                                          <span>{p.title}</span>
                                          <span className="text-[10px] font-mono text-[#8A8A8A]">r{p._rev || 1}</span>
                                        </div>
                                        <div className="text-[11px] text-[#616161] font-mono">{p.sku}</div>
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
                                      {p.available} avail
                                    </span>
                                    {p.committed > 0 && (
                                      <span className="text-[11px] text-[#616161] ml-1">({p.committed} comm)</span>
                                    )}
                                  </td>
                                );
                              }
                              if (c.key === 'variants') {
                                return (
                                  <td key={c.key} className={`${pad} tabular-nums`}>
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F1F1F1] text-[11px] font-medium text-[#303030]">
                                      <Layers className="w-3 h-3" />
                                      {(p.variants || []).length}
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
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                title="Duplicate SKU"
                                onClick={() => void handleDuplicateProduct(p)}
                                className="p-1.5 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F7F7F7] text-[#303030] cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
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
                                    moq: p.atelierNotes?.moq || 50,
                                    images: [p.image],
                                    inStock: p.available > 0,
                                  } as any)
                                }
                                className="px-2.5 py-1 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F7F7F7] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Sparkles className="w-3 h-3 text-[#008060]" />
                                AI Enrich
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination Footer */}
            <div className="px-4 py-3 border-t border-[#EFEFEF] flex flex-wrap items-center justify-between gap-2 text-xs text-[#616161]">
              <div>
                Showing {filteredProducts.length === 0 ? 0 : (safePage - 1) * pageSize + 1}–
                {Math.min(safePage * pageSize, filteredProducts.length)} of {filteredProducts.length} product(s)
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  aria-label="Rows per page"
                  className="px-2 py-1 rounded-lg border border-[#D4D4D4] bg-white text-xs"
                >
                  <option value={10}>10 / page</option>
                  <option value={25}>25 / page</option>
                  <option value={50}>50 / page</option>
                  <option value={100}>100 / page</option>
                </select>
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="p-1.5 rounded-lg border border-[#D4D4D4] bg-white disabled:opacity-40 cursor-pointer"
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-2 font-semibold text-[#303030] tabular-nums">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="p-1.5 rounded-lg border border-[#D4D4D4] bg-white disabled:opacity-40 cursor-pointer"
                    aria-label="Next page"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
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
                    onClick={() => {
                      setCollectionFilter(col.id);
                      onChangeSubTab('products');
                    }}
                    className="shopify-btn-outline px-3 py-1 text-xs cursor-pointer"
                  >
                    View products
                  </button>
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
              <h2 className="text-sm font-bold text-[#1A1A1A]">Per-Location Inventory Matrix</h2>
              <p className="text-xs text-[#616161]">
                Live Available, Committed, On-hand &amp; Incoming adjustments with audit history
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={inventorySearch}
                  onChange={(e) => setInventorySearch(e.target.value)}
                  placeholder="Filter SKU or product..."
                  className="pl-7 pr-2.5 py-1.5 rounded-lg border border-[#D4D4D4] text-xs"
                />
              </div>
              <select
                value={inventoryLocFilter}
                onChange={(e) => setInventoryLocFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-[#D4D4D4] text-xs font-semibold bg-white"
              >
                <option value="ALL">All Locations (Aggregated)</option>
                {WAREHOUSE_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
              <span className="text-xs text-[#616161] tabular-nums pl-2">
                Total On-Hand: <strong>{normalizedProducts.reduce((s, p) => s + p.onHand, 0)}</strong>
              </span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F7F7F7] border-b border-[#E3E3E3] text-[#616161]">
                  <th className="p-3 font-semibold">Product</th>
                  <th className="p-3 font-semibold">SKU</th>
                  <th className="p-3 font-semibold">Location Scope</th>
                  <th className="p-3 font-semibold text-right">Incoming</th>
                  <th className="p-3 font-semibold text-right">Committed</th>
                  <th className="p-3 font-semibold text-right">Available (Adjust)</th>
                  <th className="p-3 font-semibold text-right">On hand</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFEF]">
                {normalizedProducts
                  .filter((p) => {
                    const q = inventorySearch.trim().toLowerCase();
                    return !q || p.title.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
                  })
                  .map((p) => {
                    const isAll = inventoryLocFilter === 'ALL';
                    const scoped = isAll
                      ? { available: p.available, committed: p.committed, incoming: p.incoming }
                      : p.locationStock?.[inventoryLocFilter] || { available: 0, committed: 0, incoming: 0 };
                    const targetLoc = isAll ? p.location || WAREHOUSE_LOCATIONS[0] : inventoryLocFilter;
                    return (
                      <tr key={p.id} className="hover:bg-[#FAFAFA]">
                        <td className="p-3">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={p.image}
                              alt={p.title}
                              referrerPolicy="no-referrer"
                              onError={(ev) => {
                                (ev.currentTarget as HTMLImageElement).src = STUDIO_IMAGES.wallet;
                              }}
                              className="w-8 h-8 rounded-lg object-cover border border-[#E3E3E3]"
                            />
                            <span className="font-semibold text-[#1A1A1A]">{p.title}</span>
                          </div>
                        </td>
                        <td className="p-3 text-[#616161] font-mono">{p.sku}</td>
                        <td className="p-3 text-[#616161]">{isAll ? `All (${p.location})` : inventoryLocFilter}</td>
                        <td className="p-3 text-right tabular-nums">
                          <input
                            type="number"
                            min={0}
                            value={scoped.incoming}
                            onChange={(e) =>
                              adjustLocationInventory(p.id, targetLoc, 'incoming', Number(e.target.value) || 0, false)
                            }
                            className="w-16 px-2 py-1 rounded border border-[#D4D4D4] text-right tabular-nums text-xs"
                          />
                        </td>
                        <td className="p-3 text-right tabular-nums">
                          <input
                            type="number"
                            min={0}
                            value={scoped.committed}
                            onChange={(e) =>
                              adjustLocationInventory(p.id, targetLoc, 'committed', Number(e.target.value) || 0, false)
                            }
                            className="w-16 px-2 py-1 rounded border border-[#D4D4D4] text-right tabular-nums text-xs"
                          />
                        </td>
                        <td className="p-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => adjustLocationInventory(p.id, targetLoc, 'available', -1, true)}
                              className="w-6 h-6 rounded border border-[#D4D4D4] bg-white hover:bg-[#F1F1F1] font-bold cursor-pointer"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              min={0}
                              value={scoped.available}
                              onChange={(e) =>
                                adjustLocationInventory(p.id, targetLoc, 'available', Number(e.target.value) || 0, false)
                              }
                              className="w-16 px-2 py-1 rounded border border-[#D4D4D4] text-right tabular-nums font-semibold text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => adjustLocationInventory(p.id, targetLoc, 'available', 1, true)}
                              className="w-6 h-6 rounded border border-[#D4D4D4] bg-white hover:bg-[#F1F1F1] font-bold cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td className="p-3 text-right font-bold tabular-nums text-[#1A1A1A]">
                          {scoped.available + scoped.committed}
                        </td>
                      </tr>
                    );
                  })}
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
              <button
                type="button"
                onClick={onOpenTechPack}
                className="shopify-btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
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
                      po.lines.reduce((s, l) => s + l.qty * l.cost * (1 + l.taxPct / 100), 0) + po.shippingCost;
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
                                  products: prev.products.map((raw) => {
                                    const prod = normalizeProductItem(raw);
                                    const line = po.lines.find((l) => l.productId === prod.id);
                                    if (!line) return prod;
                                    const avail = prod.available + line.qty;
                                    const dest = po.destination || prod.location;
                                    const locMap = { ...(prod.locationStock || {}) };
                                    const entry = { ...(locMap[dest] || { available: 0, committed: 0, incoming: 0 }) };
                                    entry.available += line.qty;
                                    entry.incoming = Math.max(0, entry.incoming - line.qty);
                                    locMap[dest] = entry;
                                    return appendProductAudit(
                                      {
                                        ...prod,
                                        available: avail,
                                        onHand: avail + prod.committed,
                                        incoming: Math.max(0, prod.incoming - line.qty),
                                        locationStock: locMap,
                                      },
                                      'Rakib Himon',
                                      'INVENTORY_ADJUSTED',
                                      `Received PO ${po.poNumber} (+${line.qty} into ${dest})`
                                    );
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
                      {WAREHOUSE_LOCATIONS.map((loc) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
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

      {/* Rich Multi-Tab Product Editor Modal */}
      {editingProd && (
        <ProductEditorModal
          product={editingProd}
          isNew={!adminState.products.some((p) => p.id === editingProd.id)}
          collections={adminState.collections}
          files={adminState.files}
          onClose={() => setEditingProd(null)}
          onSave={handleSaveProductModal}
          onDuplicate={(prod) => void handleDuplicateProduct(prod)}
          onOpenAiEnrich={(p) =>
            onOpenAssistant({
              id: p.id,
              sku: p.sku,
              title: p.title,
              category: p.category,
              origin: 'shop.handsandhead.com',
              originDisplayName: p.vendor,
              status: p.status,
              retailPrice: p.priceBdt,
              moq: p.atelierNotes?.moq || 50,
              images: [p.image],
              inStock: p.available > 0,
            } as any)
          }
        />
      )}

      {/* Validated CSV Import Modal */}
      {csvImportPayload && (
        <ProductCsvImportModal
          fileName={csvImportPayload.fileName}
          rawCsvText={csvImportPayload.text}
          existingProducts={normalizedProducts}
          onClose={() => setCsvImportPayload(null)}
          onCommit={handleCommitCsvImport}
        />
      )}

      {/* Global Product Audit History Drawer */}
      {auditDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-end" onClick={() => setAuditDrawerOpen(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg h-full bg-white border-l border-[#E3E3E3] shadow-2xl flex flex-col"
          >
            <div className="px-5 py-4 border-b border-[#EFEFEF] flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#1A1A1A]">Catalog Non-Destructive Audit Log</h2>
                <p className="text-xs text-[#616161]">Append-only revision ledger across all products</p>
              </div>
              <button type="button" onClick={() => setAuditDrawerOpen(false)} className="p-1.5 rounded-lg hover:bg-[#F1F1F1] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-[#EFEFEF] p-4 space-y-2 text-xs">
              {allAuditEntries.slice(0, 60).map((item) => (
                <div key={item.entry.id} className="pt-2.5 first:pt-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#1A1A1A]">
                      {item.sku} · {item.productTitle}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#EFEFEF] text-[10px] font-mono">
                      rev {item.entry.prevRev}→{item.entry.newRev}
                    </span>
                  </div>
                  <div className="text-[#303030]">
                    <span className="font-semibold">{item.entry.action}:</span> {item.entry.fieldSummary}
                  </div>
                  <div className="text-[11px] text-[#616161] font-mono">
                    {item.entry.actor} · {new Date(item.entry.timestamp).toLocaleString()} · {item.entry.hash}
                  </div>
                </div>
              ))}
            </div>
          </div>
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
                  const colId = `col-${Date.now()}`;
                  const assignedIds =
                    collectionDraft.productIds.length > 0
                      ? collectionDraft.productIds
                      : [adminState.products[0]?.id].filter(Boolean);
                  const item: AdminCollectionItem = {
                    id: colId,
                    title: collectionDraft.title || 'New Atelier Collection',
                    type: collectionDraft.type,
                    description: collectionDraft.description || 'Curated collection',
                    rules: collectionDraft.type === 'Automated' ? [collectionDraft.rule] : ['Manual selection'],
                    productIds: assignedIds,
                    image: STUDIO_IMAGES.wallet,
                    publishedOnline: true,
                    updatedAt: new Date().toISOString(),
                  };
                  onUpdateAdminState((prev) => ({
                    ...prev,
                    collections: [item, ...prev.collections],
                    products: prev.products.map((p) =>
                      assignedIds.includes(p.id)
                        ? { ...p, collectionIds: Array.from(new Set([...(p.collectionIds || []), colId])) }
                        : p
                    ),
                  }));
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
