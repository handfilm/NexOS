import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  FolderPlus,
  Package,
  Plus,
  RotateCcw,
  Sparkles,
  Tag,
  Upload,
} from 'lucide-react';
import { STUDIO_IMAGES } from '../../../components/cockpit/adminStateStore';
import { Product } from '../../../services/nexusApi';
import { exportProductsToShopifyCsv } from '../../shopifyCsvBridge';
import { useCockpitStore } from '../../store/useCockpitStore';
import {
  BRAND_NAMESPACES,
  COCKPIT_LOCATIONS,
  CockpitLocation,
  CockpitProduct,
} from '../../types';
import {
  BulkActionItem,
  ComposableFilterChip,
  DataTableColumn,
  SavedViewTab,
  VirtualizedDataTable,
} from '../VirtualizedDataTable';
import { ProductStudioEditor, createBlankStudioProduct } from './ProductStudioEditor';
import { ShopifyCsvImportDialog } from './ShopifyCsvImportDialog';

export interface ProductsStudioWorkspaceProps {
  onOpenAssistant?: (prod?: Product) => void;
  onOpenTechPack?: () => void;
}

export const ProductsStudioWorkspace: React.FC<ProductsStudioWorkspaceProps> = ({
  onOpenAssistant,
  onOpenTechPack,
}) => {
  const hydrated = useCockpitStore((s) => s.hydrated);
  const activeBrand = useCockpitStore((s) => s.activeBrand);
  const products = useCockpitStore((s) => s.products);
  const collections = useCockpitStore((s) => s.collections);
  const selectedProductId = useCockpitStore((s) => s.selectedProductId);
  const setSelectedProductId = useCockpitStore((s) => s.setSelectedProductId);
  const requestGuardedAction = useCockpitStore((s) => s.requestGuardedAction);
  const lastUndo = useCockpitStore((s) => s.lastUndo);
  const executeUndo = useCockpitStore((s) => s.executeUndo);
  const notifyShell = useCockpitStore((s) => s.notifyShell);

  const bulkUpdateProductsStatus = useCockpitStore((s) => s.bulkUpdateProductsStatus);
  const bulkAddProductTag = useCockpitStore((s) => s.bulkAddProductTag);
  const bulkRemoveProductTag = useCockpitStore((s) => s.bulkRemoveProductTag);
  const bulkAssignCollectionToProducts = useCockpitStore((s) => s.bulkAssignCollectionToProducts);
  const bulkAdjustProductPricePct = useCockpitStore((s) => s.bulkAdjustProductPricePct);
  const bulkAdjustProductInventory = useCockpitStore((s) => s.bulkAdjustProductInventory);

  const [creatingProduct, setCreatingProduct] = useState<CockpitProduct | null>(null);
  const [csvImportOpen, setCsvImportOpen] = useState(false);

  // Contextual parameter bar for Tag / Collection / Custom Inventory Bulk Action
  const [bulkModal, setBulkModal] = useState<
    | null
    | { kind: 'add_tag' | 'remove_tag'; ids: string[]; clear: () => void }
    | { kind: 'assign_collection'; ids: string[]; clear: () => void }
    | { kind: 'adjust_stock'; ids: string[]; clear: () => void }
  >(null);
  const [bulkTagText, setBulkTagText] = useState('');
  const [bulkCollectionId, setBulkCollectionId] = useState('');
  const [bulkStockLoc, setBulkStockLoc] = useState<CockpitLocation>('Dhaka Floor 01');
  const [bulkStockDelta, setBulkStockDelta] = useState<number>(10);

  const scopedProducts = useMemo(
    () => (activeBrand === 'ALL' ? products : products.filter((p) => p.brandId === activeBrand)),
    [activeBrand, products]
  );

  const activeEditingProduct = useMemo(() => {
    if (creatingProduct) return creatingProduct;
    if (!selectedProductId) return null;
    return products.find((p) => p.id === selectedProductId) || null;
  }, [creatingProduct, products, selectedProductId]);

  const stats = useMemo(() => {
    let variantsCount = 0;
    let activeCount = 0;
    let lowStockCount = 0;
    let marginSum = 0;
    let mediaWarnCount = 0;

    for (const p of scopedProducts) {
      variantsCount += p.variants.length;
      if (p.status === 'Active') activeCount += 1;
      if (p.status !== 'Archived' && p.totalAvailable <= 20) lowStockCount += 1;
      const m = p.priceBdt > 0 ? ((p.priceBdt - p.costBdt) / p.priceBdt) * 100 : 0;
      marginSum += m;
      if (
        p.media.length === 0 ||
        p.media.some((x) => x.status !== 'ok' || !x.alt.trim() || x.url.includes('broken'))
      ) {
        mediaWarnCount += 1;
      }
    }

    return {
      totalProducts: scopedProducts.length,
      variantsCount,
      activeCount,
      lowStockCount,
      avgMarginPct: scopedProducts.length > 0 ? marginSum / scopedProducts.length : 0,
      mediaWarnCount,
    };
  }, [scopedProducts]);

  const brandMeta = BRAND_NAMESPACES.find((b) => b.id === activeBrand) || BRAND_NAMESPACES[0];

  const columns = useMemo<DataTableColumn<CockpitProduct>[]>(
    () => [
      {
        id: 'product',
        label: 'Product',
        widthPx: 290,
        sortAccessor: (p) => p.title,
        csvAccessor: (p) => p.title,
        render: (p, density) => {
          const thumb = p.media.find((m) => m.featured)?.url || p.media[0]?.url || STUDIO_IMAGES.wallet;
          return (
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={thumb}
                alt={p.title}
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = STUDIO_IMAGES.wallet;
                }}
                className={`${
                  density === 'compact' ? 'w-7 h-7' : 'w-9 h-9'
                } rounded-md object-cover border border-[#E3E3E3] bg-white shrink-0`}
              />
              <div className="min-w-0">
                <div className="font-semibold text-[#1A1A1A] truncate">{p.title}</div>
                {density === 'comfortable' && (
                  <div className="text-[11px] text-[#616161] truncate">{p.subtitle}</div>
                )}
              </div>
            </div>
          );
        },
      },
      {
        id: 'sku',
        label: 'SKU',
        widthPx: 132,
        sortAccessor: (p) => p.sku,
        csvAccessor: (p) => p.sku,
        render: (p) => <span className="font-mono text-[11px] font-semibold text-[#1A1A1A]">{p.sku}</span>,
      },
      {
        id: 'brandWing',
        label: 'Brand · Wing',
        widthPx: 140,
        sortAccessor: (p) => `${p.brandId}-${p.wing}`,
        csvAccessor: (p) => `${p.brandId} · ${p.wing}`,
        render: (p) => (
          <span className="text-[#525252] truncate">
            {p.brandId === 'HANDS_AND_HEAD' ? 'H&H' : p.brandId} · {p.wing}
          </span>
        ),
      },
      {
        id: 'status',
        label: 'Status',
        widthPx: 88,
        sortAccessor: (p) => p.status,
        csvAccessor: (p) => p.status,
        render: (p) => (
          <span
            className={`font-semibold ${
              p.status === 'Active'
                ? 'text-[#008060]'
                : p.status === 'Draft'
                  ? 'text-[#B45309]'
                  : 'text-[#616161]'
            }`}
          >
            {p.status}
          </span>
        ),
      },
      {
        id: 'priceMargin',
        label: 'Price & Margin',
        widthPx: 145,
        align: 'right',
        sortAccessor: (p) => p.priceBdt,
        csvAccessor: (p) => p.priceBdt,
        render: (p) => {
          const margin = p.priceBdt > 0 ? ((p.priceBdt - p.costBdt) / p.priceBdt) * 100 : 0;
          return (
            <div className="tabular-nums text-right">
              <div className="font-semibold text-[#1A1A1A]">৳{p.priceBdt.toLocaleString()}</div>
              <div className="text-[10px] text-[#616161]">{margin.toFixed(1)}% margin</div>
            </div>
          );
        },
      },
      {
        id: 'inventory',
        label: 'Inventory',
        widthPx: 145,
        align: 'right',
        sortAccessor: (p) => p.totalAvailable,
        csvAccessor: (p) => p.totalAvailable,
        render: (p) => (
          <div className="tabular-nums text-right">
            <div
              className={`font-semibold ${
                p.totalAvailable === 0
                  ? 'text-[#B91C1C]'
                  : p.totalAvailable <= 20
                    ? 'text-[#B45309]'
                    : 'text-[#1A1A1A]'
              }`}
            >
              {p.totalAvailable.toLocaleString()} avail
            </div>
            <div className="text-[10px] text-[#616161]">
              {p.totalCommitted} comm · {p.totalIncoming} inc
            </div>
          </div>
        ),
      },
      {
        id: 'variants',
        label: 'Variants',
        widthPx: 80,
        align: 'right',
        sortAccessor: (p) => p.variants.length,
        csvAccessor: (p) => p.variants.length,
        render: (p) => <span className="tabular-nums text-[#303030]">{p.variants.length}</span>,
      },
      {
        id: 'spec',
        label: 'Atelier Spec',
        widthPx: 165,
        sortAccessor: (p) => p.metafields.hardwareGrade,
        csvAccessor: (p) =>
          `${p.metafields.hardwareGrade} · ${p.metafields.fabricGsm ? `${p.metafields.fabricGsm}GSM` : `${p.metafields.hideThicknessMm || 1.8}mm`}`,
        render: (p) => (
          <div className="truncate text-[#525252]">
            {p.metafields.hardwareGrade} ·{' '}
            {p.metafields.fabricGsm
              ? `${p.metafields.fabricGsm} GSM`
              : `${p.metafields.hideThicknessMm ?? 1.8}mm`}
          </div>
        ),
      },
      {
        id: 'moq',
        label: 'MOQ',
        widthPx: 76,
        align: 'right',
        defaultVisible: true,
        sortAccessor: (p) => p.metafields.moq,
        csvAccessor: (p) => p.metafields.moq,
        render: (p) => <span className="tabular-nums text-[#616161]">{p.metafields.moq} pcs</span>,
      },
      {
        id: 'sales30d',
        label: '30d Sales',
        widthPx: 120,
        align: 'right',
        sortAccessor: (p) => p.sales30dBdt,
        csvAccessor: (p) => p.sales30dBdt,
        render: (p) => (
          <span className="tabular-nums font-medium text-[#1A1A1A]">
            ৳{p.sales30dBdt.toLocaleString()}
          </span>
        ),
      },
    ],
    []
  );

  const savedViews = useMemo<SavedViewTab<CockpitProduct>[]>(
    () => [
      { id: 'all', label: 'All', predicate: () => true },
      { id: 'active', label: 'Active', predicate: (p) => p.status === 'Active' },
      { id: 'draft', label: 'Draft', predicate: (p) => p.status === 'Draft' },
      { id: 'archived', label: 'Archived', predicate: (p) => p.status === 'Archived' },
      {
        id: 'low_stock',
        label: 'Low Stock',
        predicate: (p) => p.status !== 'Archived' && p.totalAvailable <= 20,
      },
      {
        id: 'export_sla',
        label: 'Export / AQL 1.5',
        predicate: (p) => p.metafields.aqlLevel === 'AQL 1.5' || p.channels.includes('B2B Wholesale'),
      },
    ],
    []
  );

  const filterChips = useMemo<ComposableFilterChip<CockpitProduct>[]>(
    () => [
      { id: 'wing-leather', label: 'Leather', group: 'Wing', predicate: (p) => p.wing === 'Leather' },
      { id: 'wing-harness', label: 'Harness', group: 'Wing', predicate: (p) => p.wing === 'Harness' },
      { id: 'wing-lingerie', label: 'Lingerie', group: 'Wing', predicate: (p) => p.wing === 'Lingerie' },
      { id: 'wing-rmg', label: 'RMG', group: 'Wing', predicate: (p) => p.wing === 'RMG' },
      { id: 'hw-316l', label: '316L Steel', group: 'Hardware', predicate: (p) => p.metafields.hardwareGrade === '316L' },
      { id: 'hw-516l', label: '516L Steel', group: 'Hardware', predicate: (p) => p.metafields.hardwareGrade === '516L' },
      { id: 'hw-brass', label: 'Solid Brass', group: 'Hardware', predicate: (p) => p.metafields.hardwareGrade === 'Solid Brass' },
      { id: 'ch-b2b', label: 'B2B Wholesale', group: 'Channel', predicate: (p) => p.channels.includes('B2B Wholesale') },
      { id: 'ch-rawx', label: 'RAWx Drop', group: 'Channel', predicate: (p) => p.channels.includes('RAWx Drop') },
      {
        id: 'media-warn',
        label: 'Media Diagnostics Warning',
        group: 'Health',
        predicate: (p) =>
          p.media.length === 0 ||
          p.media.some((m) => m.status !== 'ok' || !m.alt.trim() || m.url.includes('broken')),
      },
    ],
    []
  );

  const bulkActions = useMemo<BulkActionItem<CockpitProduct>[]>(
    () => [
      {
        id: 'bulk-active',
        label: 'Set Active',
        tone: 'primary',
        onExecute: (rows, clear) => {
          const n = bulkUpdateProductsStatus(
            rows.map((r) => r.id),
            'Active'
          );
          notifyShell(`Set ${n} product(s) to Active`, 'success');
          clear();
        },
      },
      {
        id: 'bulk-draft',
        label: 'Set Draft',
        onExecute: (rows, clear) => {
          const n = bulkUpdateProductsStatus(
            rows.map((r) => r.id),
            'Draft'
          );
          notifyShell(`Moved ${n} product(s) to Draft`, 'warning');
          clear();
        },
      },
      {
        id: 'bulk-archive',
        label: 'Archive',
        tone: 'danger',
        onExecute: (rows, clear) => {
          const n = bulkUpdateProductsStatus(
            rows.map((r) => r.id),
            'Archived'
          );
          notifyShell(`Archived ${n} product(s)`, 'warning');
          clear();
        },
      },
      {
        id: 'bulk-add-tag',
        label: '+ Add Tag',
        onExecute: (rows, clear) => {
          setBulkTagText('');
          setBulkModal({ kind: 'add_tag', ids: rows.map((r) => r.id), clear });
        },
      },
      {
        id: 'bulk-rem-tag',
        label: '- Remove Tag',
        onExecute: (rows, clear) => {
          setBulkTagText('');
          setBulkModal({ kind: 'remove_tag', ids: rows.map((r) => r.id), clear });
        },
      },
      {
        id: 'bulk-assign-col',
        label: 'Assign Collection',
        onExecute: (rows, clear) => {
          setBulkCollectionId(collections[0]?.id || '');
          setBulkModal({ kind: 'assign_collection', ids: rows.map((r) => r.id), clear });
        },
      },
      {
        id: 'bulk-price-up',
        label: 'Price +5%',
        onExecute: (rows, clear) => {
          const n = bulkAdjustProductPricePct(
            rows.map((r) => r.id),
            5
          );
          notifyShell(`Increased pricing +5% on ${n} product(s)`, 'success');
          clear();
        },
      },
      {
        id: 'bulk-stock',
        label: 'Adjust Inventory',
        onExecute: (rows, clear) => {
          setBulkStockLoc('Dhaka Floor 01');
          setBulkStockDelta(10);
          setBulkModal({ kind: 'adjust_stock', ids: rows.map((r) => r.id), clear });
        },
      },
      {
        id: 'bulk-shopify-csv',
        label: 'Shopify CSV Export',
        onExecute: (rows) => {
          exportProductsToShopifyCsv(
            rows,
            `hands-and-head-selected-${rows.length}-shopify.csv`
          );
          notifyShell(`Exported ${rows.length} selected product(s) to Shopify CSV`, 'success');
        },
      },
    ],
    [
      bulkAdjustProductPricePct,
      bulkUpdateProductsStatus,
      collections,
      notifyShell,
    ]
  );

  // If editing or creating a product, show full 7-section ProductStudioEditor
  if (activeEditingProduct) {
    return (
      <ProductStudioEditor
        product={activeEditingProduct}
        isNew={Boolean(creatingProduct)}
        onClose={() => {
          requestGuardedAction('Return to Products List', () => {
            setCreatingProduct(null);
            setSelectedProductId(null);
          });
        }}
        onSwitchProduct={(newId) => {
          requestGuardedAction('Switch Product Editor', () => {
            setCreatingProduct(null);
            setSelectedProductId(newId);
          });
        }}
        onOpenAssistant={onOpenAssistant}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Studio Action Bar & Metrics Summary */}
      <div className="bg-white border border-[#E3E3E3] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Package className="w-4 h-4 text-[#008060]" />
              <h2 className="text-base font-bold text-[#1A1A1A]">
                Products Studio · {brandMeta.label}
              </h2>
            </div>
            <p className="text-xs text-[#616161] mt-0.5">
              Shopify-Parity+ 7-Section Catalog Engine · Variant Matrix · 5-Location Stock Ledger · Shopify CSV Bridge
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {lastUndo && (
              <button
                type="button"
                onClick={executeUndo}
                className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] font-semibold text-[#303030] inline-flex items-center gap-1.5 cursor-pointer"
                title={lastUndo.label}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Undo
              </button>
            )}
            <button
              type="button"
              onClick={() => exportProductsToShopifyCsv(scopedProducts)}
              className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] font-semibold text-[#303030] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Shopify CSV
            </button>
            <button
              type="button"
              onClick={() => setCsvImportOpen(true)}
              className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] font-semibold text-[#303030] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Import CSV
            </button>
            {onOpenTechPack && (
              <button
                type="button"
                onClick={onOpenTechPack}
                className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] font-semibold text-[#303030] cursor-pointer"
              >
                Tech-Pack PO
              </button>
            )}
            {onOpenAssistant && (
              <button
                type="button"
                onClick={() => onOpenAssistant()}
                className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] font-semibold text-[#303030] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#008060]" />
                AI Copy
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const brand = activeBrand === 'ALL' ? 'HANDS_AND_HEAD' : activeBrand;
                setCreatingProduct(createBlankStudioProduct(brand));
              }}
              className="px-3.5 py-1.5 rounded-lg bg-[#008060] hover:bg-[#006E52] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Product
            </button>
          </div>
        </div>

        {/* Live Telemetry Strip (Zero-Pill inline tabular typography) */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-[#EFEFEF] text-xs">
          <div>
            <div className="text-[11px] text-[#616161]">Scoped Catalog</div>
            <div className="text-sm font-bold text-[#1A1A1A] tabular-nums">
              {stats.totalProducts.toLocaleString()} products · {stats.variantsCount.toLocaleString()} variants
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#616161]">Published Active</div>
            <div className="text-sm font-bold text-[#008060] tabular-nums">
              {stats.activeCount.toLocaleString()} active SKUs
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#616161]">Low Stock Alerts (&le;20)</div>
            <div className="text-sm font-bold text-[#B45309] tabular-nums">
              {stats.lowStockCount.toLocaleString()} SKUs
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#616161]">Avg Gross Margin</div>
            <div className="text-sm font-bold text-[#1A1A1A] tabular-nums">
              {stats.avgMarginPct.toFixed(1)}%
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#616161]">Media Health Diagnostics</div>
            <div
              className={`text-sm font-bold tabular-nums ${
                stats.mediaWarnCount > 0 ? 'text-[#B45309]' : 'text-[#008060]'
              }`}
            >
              {stats.mediaWarnCount > 0 ? `${stats.mediaWarnCount} need alt/URL fix` : '100% healthy'}
            </div>
          </div>
        </div>
      </div>

      {/* Inline Bulk Parameter Popover Bar */}
      {bulkModal && (
        <div className="bg-white border border-[#008060] rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs shadow-sm">
          {bulkModal.kind === 'add_tag' || bulkModal.kind === 'remove_tag' ? (
            <>
              <div className="flex items-center gap-2 font-semibold text-[#1A1A1A]">
                <Tag className="w-4 h-4 text-[#008060]" />
                <span>
                  {bulkModal.kind === 'add_tag' ? 'Add tag to' : 'Remove tag from'}{' '}
                  {bulkModal.ids.length} product(s):
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  autoFocus
                  value={bulkTagText}
                  onChange={(e) => setBulkTagText(e.target.value)}
                  placeholder="Enter tag name (e.g. Export Q4)"
                  className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] w-56"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!bulkTagText.trim()) return;
                    const count =
                      bulkModal.kind === 'add_tag'
                        ? bulkAddProductTag(bulkModal.ids, bulkTagText)
                        : bulkRemoveProductTag(bulkModal.ids, bulkTagText);
                    notifyShell(
                      `${bulkModal.kind === 'add_tag' ? 'Added' : 'Removed'} tag "${bulkTagText}" across ${count} product(s)`,
                      'success'
                    );
                    bulkModal.clear();
                    setBulkModal(null);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-[#008060] text-white font-semibold cursor-pointer"
                >
                  Apply Tag
                </button>
                <button
                  type="button"
                  onClick={() => setBulkModal(null)}
                  className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </>
          ) : bulkModal.kind === 'assign_collection' ? (
            <>
              <div className="flex items-center gap-2 font-semibold text-[#1A1A1A]">
                <FolderPlus className="w-4 h-4 text-[#008060]" />
                <span>Assign {bulkModal.ids.length} product(s) to collection:</span>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={bulkCollectionId}
                  onChange={(e) => setBulkCollectionId(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] bg-white"
                >
                  {collections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.mode})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    if (!bulkCollectionId) return;
                    const n = bulkAssignCollectionToProducts(bulkModal.ids, bulkCollectionId);
                    notifyShell(`Assigned ${n} product(s) to collection`, 'success');
                    bulkModal.clear();
                    setBulkModal(null);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-[#008060] text-white font-semibold cursor-pointer"
                >
                  Assign
                </button>
                <button
                  type="button"
                  onClick={() => setBulkModal(null)}
                  className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 font-semibold text-[#1A1A1A]">
                <AlertTriangle className="w-4 h-4 text-[#B45309]" />
                <span>Bulk Adjust Inventory for {bulkModal.ids.length} primary SKU(s):</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={bulkStockLoc}
                  onChange={(e) => setBulkStockLoc(e.target.value as CockpitLocation)}
                  className="px-2.5 py-1.5 rounded-lg border border-[#D4D4D4] bg-white"
                >
                  {COCKPIT_LOCATIONS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  value={bulkStockDelta}
                  onChange={(e) => setBulkStockDelta(Number(e.target.value) || 0)}
                  className="w-24 px-2.5 py-1.5 rounded-lg border border-[#D4D4D4] tabular-nums font-semibold"
                />
                <button
                  type="button"
                  onClick={() => {
                    const n = bulkAdjustProductInventory({
                      productIds: bulkModal.ids,
                      location: bulkStockLoc,
                      delta: bulkStockDelta,
                      reason: bulkStockDelta >= 0 ? 'Restock' : 'Correction',
                      reference: 'BULK-STUDIO-ADJ',
                    });
                    notifyShell(`Logged stock movement across ${n} product(s)`, 'success');
                    bulkModal.clear();
                    setBulkModal(null);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-[#008060] text-white font-semibold cursor-pointer"
                >
                  Commit Ledger Adjustment
                </button>
                <button
                  type="button"
                  onClick={() => setBulkModal(null)}
                  className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Virtualized High-Scale Product Table */}
      <VirtualizedDataTable
        tableId={`products-studio-${activeBrand}`}
        rows={scopedProducts}
        getRowId={(p) => p.id}
        columns={columns}
        loading={!hydrated}
        searchPlaceholder="Search SKU, product title, category, vendor, HS code, hardware (316L/516L/Brass), or tags..."
        searchTextAccessor={(p) =>
          `${p.sku} ${p.title} ${p.subtitle} ${p.category} ${p.vendor} ${p.wing} ${p.hsCode} ${p.metafields.hardwareGrade} ${p.tags.join(' ')} ${p.variants.map((v) => v.sku).join(' ')}`
        }
        savedViews={savedViews}
        filterChips={filterChips}
        bulkActions={bulkActions}
        exportFilename={`hands-and-head-products-${activeBrand.toLowerCase()}.csv`}
        viewportHeightPx={520}
        defaultPageSize={100}
        onRowActivate={(p) => {
          setCreatingProduct(null);
          setSelectedProductId(p.id);
        }}
      />

      <ShopifyCsvImportDialog
        open={csvImportOpen}
        onClose={() => setCsvImportOpen(false)}
      />
    </div>
  );
};
