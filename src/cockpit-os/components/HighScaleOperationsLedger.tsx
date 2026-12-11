import React, { useMemo, useState } from 'react';
import { CheckCircle2, Database, Layers, ShieldCheck, Users, Package, ShoppingBag, FileText } from 'lucide-react';
import { useCockpitStore } from '../store/useCockpitStore';
import {
  AuditLogEntry,
  BRAND_NAMESPACES,
  CockpitBuyer,
  CockpitOrder,
  CockpitProduct,
} from '../types';
import {
  BulkActionItem,
  ComposableFilterChip,
  DataTableColumn,
  SavedViewTab,
  VirtualizedDataTable,
} from './VirtualizedDataTable';

type LedgerTab = 'products' | 'orders' | 'buyers' | 'audit';

export interface HighScaleOperationsLedgerProps {
  onOpenProduct?: (productId: string) => void;
  onOpenOrder?: (orderId: string) => void;
}

export const HighScaleOperationsLedger: React.FC<HighScaleOperationsLedgerProps> = ({
  onOpenProduct,
  onOpenOrder,
}) => {
  const [activeTab, setActiveTab] = useState<LedgerTab>('products');
  const [chainReport, setChainReport] = useState<string | null>(null);

  const hydrated = useCockpitStore((s) => s.hydrated);
  const activeBrand = useCockpitStore((s) => s.activeBrand);
  const products = useCockpitStore((s) => s.products);
  const orders = useCockpitStore((s) => s.orders);
  const buyers = useCockpitStore((s) => s.buyers);
  const auditLog = useCockpitStore((s) => s.auditLog);
  const storageTelemetry = useCockpitStore((s) => s.storageTelemetry);

  const bulkUpdateProductsStatus = useCockpitStore((s) => s.bulkUpdateProductsStatus);
  const bulkAddProductTag = useCockpitStore((s) => s.bulkAddProductTag);
  const bulkAdjustProductPricePct = useCockpitStore((s) => s.bulkAdjustProductPricePct);
  const adjustInventorySafe = useCockpitStore((s) => s.adjustInventorySafe);
  const bulkFulfillOrders = useCockpitStore((s) => s.bulkFulfillOrders);
  const bulkCaptureOrders = useCockpitStore((s) => s.bulkCaptureOrders);
  const bulkTagBuyers = useCockpitStore((s) => s.bulkTagBuyers);
  const toggleBuyerMarketingConsent = useCockpitStore((s) => s.toggleBuyerMarketingConsent);
  const verifyAuditIntegrity = useCockpitStore((s) => s.verifyAuditIntegrity);
  const notifyShell = useCockpitStore((s) => s.notifyShell);

  const brandMeta = BRAND_NAMESPACES.find((b) => b.id === activeBrand) || BRAND_NAMESPACES[0];

  const scopedProducts = useMemo(
    () => (activeBrand === 'ALL' ? products : products.filter((p) => p.brandId === activeBrand)),
    [activeBrand, products]
  );
  const scopedOrders = useMemo(
    () => (activeBrand === 'ALL' ? orders : orders.filter((o) => o.brandId === activeBrand)),
    [activeBrand, orders]
  );
  const scopedBuyers = useMemo(
    () => (activeBrand === 'ALL' ? buyers : buyers.filter((b) => b.brandId === activeBrand)),
    [activeBrand, buyers]
  );
  const scopedAudit = useMemo(
    () => (activeBrand === 'ALL' ? auditLog : auditLog.filter((a) => a.brandId === activeBrand || a.brandId === 'ALL')),
    [activeBrand, auditLog]
  );

  const totalVariants = useMemo(
    () => scopedProducts.reduce((sum, p) => sum + p.variants.length, 0),
    [scopedProducts]
  );

  // --- PRODUCTS TABLE CONFIG ---
  const productColumns = useMemo<DataTableColumn<CockpitProduct>[]>(
    () => [
      {
        id: 'sku',
        label: 'SKU',
        widthPx: 132,
        sortAccessor: (p) => p.sku,
        csvAccessor: (p) => p.sku,
        render: (p) => (
          <div className="font-mono text-[11px] font-semibold text-[#1A1A1A] truncate">{p.sku}</div>
        ),
      },
      {
        id: 'title',
        label: 'Product & Spec',
        widthPx: 270,
        sortAccessor: (p) => p.title,
        csvAccessor: (p) => p.title,
        render: (p, density) => (
          <div className="min-w-0">
            <div className="font-semibold text-[#1A1A1A] truncate">{p.title}</div>
            {density === 'comfortable' && (
              <div className="text-[11px] text-[#616161] truncate">{p.subtitle}</div>
            )}
          </div>
        ),
      },
      {
        id: 'brand',
        label: 'Brand / Wing',
        widthPx: 140,
        sortAccessor: (p) => p.brandId,
        csvAccessor: (p) => `${p.brandId} / ${p.wing}`,
        render: (p) => (
          <div className="text-[#525252] truncate">
            {p.brandId === 'HANDS_AND_HEAD' ? 'H&H' : p.brandId} · {p.wing}
          </div>
        ),
      },
      {
        id: 'status',
        label: 'Status',
        widthPx: 92,
        sortAccessor: (p) => p.status,
        csvAccessor: (p) => p.status,
        render: (p) => (
          <span
            className={`font-semibold ${
              p.status === 'Active'
                ? 'text-[#0C5132]'
                : p.status === 'Draft'
                  ? 'text-[#B45309]'
                  : 'text-[#737373]'
            }`}
          >
            {p.status}
          </span>
        ),
      },
      {
        id: 'variants',
        label: 'Variants',
        widthPx: 80,
        align: 'right',
        sortAccessor: (p) => p.variants.length,
        csvAccessor: (p) => p.variants.length,
        render: (p) => <span className="tabular-nums font-medium">{p.variants.length}</span>,
      },
      {
        id: 'price',
        label: 'Price / Margin',
        widthPx: 132,
        align: 'right',
        sortAccessor: (p) => p.priceBdt,
        csvAccessor: (p) => p.priceBdt,
        render: (p) => {
          const marginPct = p.priceBdt > 0 ? Math.round(((p.priceBdt - p.costBdt) / p.priceBdt) * 100) : 0;
          return (
            <div className="tabular-nums">
              <span className="font-semibold text-[#1A1A1A]">৳{p.priceBdt.toLocaleString()}</span>
              <span className="text-[11px] text-[#616161] ml-1.5">{marginPct}%</span>
            </div>
          );
        },
      },
      {
        id: 'stock',
        label: 'Available / Committed',
        widthPx: 165,
        align: 'right',
        sortAccessor: (p) => p.totalAvailable,
        csvAccessor: (p) => p.totalAvailable,
        render: (p) => (
          <div className="inline-flex items-center gap-2 tabular-nums">
            <span className={p.totalAvailable <= 20 ? 'font-bold text-[#B45309]' : 'font-semibold text-[#1A1A1A]'}>
              {p.totalAvailable}
            </span>
            <span className="text-[#8A8A8A]">/ {p.totalCommitted}</span>
            <button
              type="button"
              title="Safe +10 Restock (compareQuantity checked)"
              onClick={(e) => {
                e.stopPropagation();
                const firstVar = p.variants[0];
                if (!firstVar) return;
                const liveQty = firstVar.stockByLocation['Dhaka Floor 01']?.available ?? 0;
                const res = adjustInventorySafe({
                  productId: p.id,
                  variantId: firstVar.id,
                  location: 'Dhaka Floor 01',
                  delta: 10,
                  compareQuantity: liveQty,
                  expectedVersion: p.version,
                  reason: 'Restock',
                  reference: 'QUICK-LEDGER-RESTOCK',
                });
                notifyShell(
                  res.ok
                    ? `Restocked +10 on ${firstVar.sku} (v${p.version} -> v${p.version + 1})`
                    : res.error || 'Concurrency conflict',
                  res.ok ? 'success' : 'error'
                );
              }}
              className="px-1.5 py-0.5 rounded border border-[#D4D4D4] bg-white hover:bg-[#F1F1F1] text-[10px] font-semibold text-[#1A1A1A] cursor-pointer"
            >
              +10
            </button>
          </div>
        ),
      },
      {
        id: 'domain',
        label: 'Domain Spec',
        widthPx: 180,
        csvAccessor: (p) =>
          p.metafields.fabricGsm
            ? `${p.metafields.fabricGsm} GSM · ${p.metafields.aqlLevel}`
            : `${p.metafields.hideType} · ${p.metafields.hardwareGrade}`,
        render: (p) => (
          <span className="text-[11px] text-[#525252] truncate">
            {p.metafields.fabricGsm
              ? `${p.metafields.fabricGsm} GSM · Nest ${p.metafields.gerberNestingPct}%`
              : `${p.metafields.hideThicknessMm}mm · ${p.metafields.hardwareGrade}`}
          </span>
        ),
      },
      {
        id: 'version',
        label: 'Ver',
        widthPx: 60,
        align: 'right',
        sortAccessor: (p) => p.version,
        csvAccessor: (p) => p.version,
        render: (p) => <span className="font-mono text-[11px] text-[#737373]">v{p.version}</span>,
      },
    ],
    [adjustInventorySafe, notifyShell]
  );

  const productSavedViews = useMemo<SavedViewTab<CockpitProduct>[]>(
    () => [
      { id: 'all', label: 'All', predicate: () => true },
      { id: 'active', label: 'Active', predicate: (p) => p.status === 'Active' },
      { id: 'draft', label: 'Draft', predicate: (p) => p.status === 'Draft' },
      { id: 'archived', label: 'Archived', predicate: (p) => p.status === 'Archived' },
      { id: 'low_stock', label: 'Low Stock', predicate: (p) => p.status !== 'Archived' && p.totalAvailable <= 20 },
      { id: 'export_sla', label: 'Export/SLA', predicate: (p) => p.tags.includes('Export-SLA') },
    ],
    []
  );

  const productFilterChips = useMemo<ComposableFilterChip<CockpitProduct>[]>(
    () => [
      { id: 'w-leather', group: 'Wing', label: 'Leather', predicate: (p) => p.wing === 'Leather' },
      { id: 'w-harness', group: 'Wing', label: 'Harness', predicate: (p) => p.wing === 'Harness' },
      { id: 'w-lingerie', group: 'Wing', label: 'Lingerie', predicate: (p) => p.wing === 'Lingerie' },
      { id: 'w-rmg', group: 'Wing', label: 'RMG', predicate: (p) => p.wing === 'RMG' },
      { id: 'hw-316', group: 'Hardware', label: '316L', predicate: (p) => p.metafields.hardwareGrade === '316L' },
      { id: 'hw-516', group: 'Hardware', label: '516L', predicate: (p) => p.metafields.hardwareGrade === '516L' },
      { id: 'hw-brass', group: 'Hardware', label: 'Solid Brass', predicate: (p) => p.metafields.hardwareGrade === 'Solid Brass' },
      { id: 'aql-15', group: 'QA', label: 'AQL 1.5', predicate: (p) => p.metafields.aqlLevel === 'AQL 1.5' },
    ],
    []
  );

  const productBulkActions = useMemo<BulkActionItem<CockpitProduct>[]>(
    () => [
      {
        id: 'set-active',
        label: 'Set Active',
        tone: 'primary',
        onExecute: (rows, clear) => {
          const n = bulkUpdateProductsStatus(rows.map((r) => r.id), 'Active');
          notifyShell(`Set ${n} product(s) to Active`, 'success');
          clear();
        },
      },
      {
        id: 'set-draft',
        label: 'Set Draft',
        onExecute: (rows, clear) => {
          const n = bulkUpdateProductsStatus(rows.map((r) => r.id), 'Draft');
          notifyShell(`Moved ${n} product(s) to Draft`, 'warning');
          clear();
        },
      },
      {
        id: 'tag-eudr',
        label: '+ Tag Export-SLA',
        onExecute: (rows, clear) => {
          const n = bulkAddProductTag(rows.map((r) => r.id), 'Export-SLA');
          notifyShell(`Tagged ${n} product(s) with Export-SLA`, 'success');
          clear();
        },
      },
      {
        id: 'price-up-5',
        label: 'Price +5%',
        onExecute: (rows, clear) => {
          const n = bulkAdjustProductPricePct(rows.map((r) => r.id), 5);
          notifyShell(`Increased pricing +5% across ${n} product(s)`, 'success');
          clear();
        },
      },
    ],
    [bulkAddProductTag, bulkAdjustProductPricePct, bulkUpdateProductsStatus, notifyShell]
  );

  // --- ORDERS TABLE CONFIG ---
  const orderColumns = useMemo<DataTableColumn<CockpitOrder>[]>(
    () => [
      {
        id: 'orderNumber',
        label: 'Order #',
        widthPx: 118,
        sortAccessor: (o) => o.orderNumber,
        csvAccessor: (o) => o.orderNumber,
        render: (o) => <span className="font-mono font-bold text-[#1A1A1A]">{o.orderNumber}</span>,
      },
      {
        id: 'date',
        label: 'Created',
        widthPx: 108,
        sortAccessor: (o) => o.createdAt,
        csvAccessor: (o) => o.createdAt.slice(0, 10),
        render: (o) => <span className="tabular-nums text-[#616161]">{o.createdAt.slice(0, 10)}</span>,
      },
      {
        id: 'buyer',
        label: 'Buyer / Company',
        widthPx: 220,
        sortAccessor: (o) => o.buyerName,
        csvAccessor: (o) => o.buyerCompany || o.buyerName,
        render: (o, density) => (
          <div className="min-w-0">
            <div className="font-semibold text-[#1A1A1A] truncate">{o.buyerCompany || o.buyerName}</div>
            {density === 'comfortable' && <div className="text-[11px] text-[#616161] truncate">{o.buyerEmail}</div>}
          </div>
        ),
      },
      {
        id: 'channel',
        label: 'Channel / Incoterm',
        widthPx: 155,
        sortAccessor: (o) => o.channel,
        csvAccessor: (o) => `${o.channel} (${o.incoterms})`,
        render: (o) => (
          <span className="text-[#525252]">
            {o.channel} · {o.incoterms}
          </span>
        ),
      },
      {
        id: 'financial',
        label: 'Payment',
        widthPx: 120,
        sortAccessor: (o) => o.financialStatus,
        csvAccessor: (o) => o.financialStatus,
        render: (o) => (
          <span
            className={`font-semibold ${
              o.financialStatus === 'Paid'
                ? 'text-[#0C5132]'
                : o.financialStatus === 'Refunded'
                  ? 'text-[#B91C1C]'
                  : 'text-[#B45309]'
            }`}
          >
            {o.financialStatus}
          </span>
        ),
      },
      {
        id: 'fulfillment',
        label: 'Fulfillment',
        widthPx: 125,
        sortAccessor: (o) => o.fulfillmentStatus,
        csvAccessor: (o) => o.fulfillmentStatus,
        render: (o) => (
          <span
            className={`font-semibold ${
              o.fulfillmentStatus === 'Fulfilled'
                ? 'text-[#0C5132]'
                : o.fulfillmentStatus === 'Unfulfilled'
                  ? 'text-[#B45309]'
                  : 'text-[#1D4ED8]'
            }`}
          >
            {o.fulfillmentStatus}
          </span>
        ),
      },
      {
        id: 'sla',
        label: 'SLA Stage',
        widthPx: 110,
        align: 'right',
        csvAccessor: (o) => `${o.slaCheckpoints.filter((c) => c.completed).length}/4`,
        render: (o) => {
          const done = o.slaCheckpoints.filter((c) => c.completed).length;
          return <span className="tabular-nums font-mono text-[#525252]">{done}/4 stages</span>;
        },
      },
      {
        id: 'total',
        label: 'Total',
        widthPx: 120,
        align: 'right',
        sortAccessor: (o) => o.totalBdt,
        csvAccessor: (o) => o.totalBdt,
        render: (o) => <span className="tabular-nums font-bold text-[#1A1A1A]">৳{o.totalBdt.toLocaleString()}</span>,
      },
    ],
    []
  );

  const orderSavedViews = useMemo<SavedViewTab<CockpitOrder>[]>(
    () => [
      { id: 'all', label: 'All', predicate: () => true },
      { id: 'unfulfilled', label: 'Unfulfilled', predicate: (o) => o.fulfillmentStatus === 'Unfulfilled' },
      { id: 'in_progress', label: 'In Progress', predicate: (o) => o.fulfillmentStatus === 'In Progress' || o.fulfillmentStatus === 'Partially Fulfilled' },
      { id: 'paid', label: 'Paid', predicate: (o) => o.financialStatus === 'Paid' },
      { id: 'pending', label: 'Pending Pay', predicate: (o) => o.financialStatus === 'Pending' || o.financialStatus === 'Authorized' },
      { id: 'export_sla', label: 'Export/SLA', predicate: (o) => o.isExportSla },
    ],
    []
  );

  const orderFilterChips = useMemo<ComposableFilterChip<CockpitOrder>[]>(
    () => [
      { id: 'inc-fob', group: 'Incoterm', label: 'FOB', predicate: (o) => o.incoterms === 'FOB' },
      { id: 'inc-ddp', group: 'Incoterm', label: 'DDP', predicate: (o) => o.incoterms === 'DDP' },
      { id: 'inc-exw', group: 'Incoterm', label: 'EXW', predicate: (o) => o.incoterms === 'EXW' },
      { id: 'inc-dom', group: 'Incoterm', label: 'Domestic', predicate: (o) => o.incoterms === 'DOMESTIC' },
      { id: 'hi-val', group: 'Value', label: '≥ ৳100k', predicate: (o) => o.totalBdt >= 100000 },
    ],
    []
  );

  const orderBulkActions = useMemo<BulkActionItem<CockpitOrder>[]>(
    () => [
      {
        id: 'bulk-fulfill',
        label: 'Mark Fulfilled',
        tone: 'primary',
        onExecute: (rows, clear) => {
          const n = bulkFulfillOrders(rows.map((r) => r.id));
          notifyShell(`Fulfilled ${n} order(s) & updated SLA milestones`, 'success');
          clear();
        },
      },
      {
        id: 'bulk-capture',
        label: 'Capture Payment',
        onExecute: (rows, clear) => {
          const n = bulkCaptureOrders(rows.map((r) => r.id));
          notifyShell(`Captured payment on ${n} order(s)`, 'success');
          clear();
        },
      },
    ],
    [bulkCaptureOrders, bulkFulfillOrders, notifyShell]
  );

  // --- BUYERS TABLE CONFIG ---
  const buyerColumns = useMemo<DataTableColumn<CockpitBuyer>[]>(
    () => [
      {
        id: 'name',
        label: 'Buyer / Organization',
        widthPx: 230,
        sortAccessor: (b) => b.name,
        csvAccessor: (b) => b.companyName || b.name,
        render: (b, density) => (
          <div className="min-w-0">
            <div className="font-semibold text-[#1A1A1A] truncate">{b.companyName || b.name}</div>
            {density === 'comfortable' && <div className="text-[11px] text-[#616161] truncate">{b.email}</div>}
          </div>
        ),
      },
      {
        id: 'type',
        label: 'Type & Segment',
        widthPx: 185,
        sortAccessor: (b) => b.buyerType,
        csvAccessor: (b) => `${b.buyerType} · ${b.segment}`,
        render: (b) => (
          <span className="text-[#525252]">
            {b.buyerType} · {b.segment}
          </span>
        ),
      },
      {
        id: 'location',
        label: 'Market',
        widthPx: 145,
        sortAccessor: (b) => b.country,
        csvAccessor: (b) => `${b.city}, ${b.country}`,
        render: (b) => <span className="text-[#525252]">{b.city}, {b.country}</span>,
      },
      {
        id: 'terms',
        label: 'Terms',
        widthPx: 100,
        sortAccessor: (b) => b.paymentTerms,
        csvAccessor: (b) => b.paymentTerms,
        render: (b) => <span className="font-medium text-[#303030]">{b.paymentTerms}</span>,
      },
      {
        id: 'orders',
        label: 'Orders',
        widthPx: 75,
        align: 'right',
        sortAccessor: (b) => b.ordersCount,
        csvAccessor: (b) => b.ordersCount,
        render: (b) => <span className="tabular-nums font-medium">{b.ordersCount}</span>,
      },
      {
        id: 'spend',
        label: 'Lifetime Spend',
        widthPx: 130,
        align: 'right',
        sortAccessor: (b) => b.lifetimeSpendBdt,
        csvAccessor: (b) => b.lifetimeSpendBdt,
        render: (b) => <span className="tabular-nums font-bold text-[#1A1A1A]">৳{b.lifetimeSpendBdt.toLocaleString()}</span>,
      },
      {
        id: 'consent',
        label: 'Marketing',
        widthPx: 110,
        align: 'right',
        csvAccessor: (b) => (b.marketingConsent ? 'Subscribed' : 'Opted out'),
        render: (b) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              const res = toggleBuyerMarketingConsent(b.id, b.version);
              notifyShell(res.ok ? `Updated consent for ${b.name}` : res.error || 'Conflict', res.ok ? 'success' : 'error');
            }}
            className={`text-[11px] font-semibold cursor-pointer hover:underline ${
              b.marketingConsent ? 'text-[#0C5132]' : 'text-[#737373]'
            }`}
          >
            {b.marketingConsent ? 'Subscribed' : 'Opted out'}
          </button>
        ),
      },
    ],
    [notifyShell, toggleBuyerMarketingConsent]
  );

  const buyerSavedViews = useMemo<SavedViewTab<CockpitBuyer>[]>(
    () => [
      { id: 'all', label: 'All', predicate: () => true },
      { id: 'b2b', label: 'B2B Wholesale', predicate: (b) => b.buyerType === 'B2B Wholesale' },
      { id: 'export', label: 'Export Distributors', predicate: (b) => b.buyerType === 'Export Distributor' },
      { id: 'd2c', label: 'D2C Patrons', predicate: (b) => b.buyerType === 'D2C Patron' },
      { id: 'vip', label: 'VIP & Key', predicate: (b) => b.segment === 'VIP' || b.segment === 'B2B Key Account' },
    ],
    []
  );

  const buyerBulkActions = useMemo<BulkActionItem<CockpitBuyer>[]>(
    () => [
      {
        id: 'tag-vip',
        label: '+ Tag Priority-Q4',
        tone: 'primary',
        onExecute: (rows, clear) => {
          const n = bulkTagBuyers(rows.map((r) => r.id), 'Priority-Q4');
          notifyShell(`Tagged ${n} buyer profile(s) with Priority-Q4`, 'success');
          clear();
        },
      },
    ],
    [bulkTagBuyers, notifyShell]
  );

  // --- AUDIT LOG TABLE CONFIG ---
  const auditColumns = useMemo<DataTableColumn<AuditLogEntry>[]>(
    () => [
      {
        id: 'seq',
        label: 'Seq',
        widthPx: 68,
        sortAccessor: (a) => a.seq,
        csvAccessor: (a) => a.seq,
        render: (a) => <span className="font-mono tabular-nums text-[#616161]">#{a.seq}</span>,
      },
      {
        id: 'time',
        label: 'Timestamp',
        widthPx: 155,
        sortAccessor: (a) => a.timestamp,
        csvAccessor: (a) => a.timestamp,
        render: (a) => <span className="font-mono text-[11px] text-[#616161]">{a.timestamp.replace('T', ' ').slice(0, 19)}</span>,
      },
      {
        id: 'entity',
        label: 'Entity / Action',
        widthPx: 200,
        sortAccessor: (a) => a.action,
        csvAccessor: (a) => `${a.entityType}:${a.action}`,
        render: (a) => (
          <span className="font-semibold text-[#1A1A1A]">
            {a.entityType} · {a.action}
          </span>
        ),
      },
      {
        id: 'summary',
        label: 'Mutation Summary',
        widthPx: 340,
        csvAccessor: (a) => a.summary,
        render: (a) => <span className="text-[#303030] truncate">{a.summary}</span>,
      },
      {
        id: 'hash',
        label: 'Local Chain Hash',
        widthPx: 130,
        align: 'right',
        csvAccessor: (a) => a.hash,
        render: (a) => <span className="font-mono text-[11px] text-[#0C5132]">{a.hash}</span>,
      },
    ],
    []
  );

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#1A1A1A] tracking-tight">
            High-Scale Operations Ledger — {brandMeta.label}
          </h2>
          <p className="text-xs text-[#616161] mt-0.5 tabular-nums">
            {scopedProducts.length.toLocaleString()} products ({totalVariants.toLocaleString()} variants) ·{' '}
            {scopedOrders.length.toLocaleString()} orders · {scopedBuyers.length.toLocaleString()} buyers ·{' '}
            {storageTelemetry.driver}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#E5E5E5] rounded-lg">
          {(
            [
              { id: 'products', label: 'Catalog', count: scopedProducts.length, icon: <Package className="w-3.5 h-3.5" /> },
              { id: 'orders', label: 'Orders', count: scopedOrders.length, icon: <ShoppingBag className="w-3.5 h-3.5" /> },
              { id: 'buyers', label: 'Buyers', count: scopedBuyers.length, icon: <Users className="w-3.5 h-3.5" /> },
              { id: 'audit', label: 'Audit Log', count: scopedAudit.length, icon: <FileText className="w-3.5 h-3.5" /> },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                  active ? 'bg-white text-[#1A1A1A] shadow-2xs' : 'text-[#525252] hover:text-[#1A1A1A]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                <span className="tabular-nums text-[11px] text-[#737373]">{tab.count.toLocaleString()}</span>
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'products' && (
        <VirtualizedDataTable
          tableId={`phase1-products-${activeBrand}`}
          rows={scopedProducts}
          getRowId={(p) => p.id}
          columns={productColumns}
          loading={!hydrated}
          searchPlaceholder="Search SKUs, titles, RMG GSM, hides, 316L/516L/Solid Brass, tags..."
          searchTextAccessor={(p) =>
            `${p.sku} ${p.title} ${p.subtitle} ${p.wing} ${p.category} ${p.vendor} ${p.tags.join(' ')} ${p.metafields.hardwareGrade} ${p.metafields.hideType}`
          }
          savedViews={productSavedViews}
          filterChips={productFilterChips}
          bulkActions={productBulkActions}
          exportFilename={`nexos-products-${activeBrand.toLowerCase()}.csv`}
          onRowActivate={(p) => onOpenProduct?.(p.id)}
        />
      )}

      {activeTab === 'orders' && (
        <VirtualizedDataTable
          tableId={`phase1-orders-${activeBrand}`}
          rows={scopedOrders}
          getRowId={(o) => o.id}
          columns={orderColumns}
          loading={!hydrated}
          searchPlaceholder="Search Order #, buyer name, email, company, tracking #, SKU..."
          searchTextAccessor={(o) =>
            `${o.orderNumber} ${o.buyerName} ${o.buyerEmail} ${o.buyerCompany || ''} ${o.trackingNumber || ''} ${o.incoterms} ${o.items.map((i) => i.sku).join(' ')}`
          }
          savedViews={orderSavedViews}
          filterChips={orderFilterChips}
          bulkActions={orderBulkActions}
          exportFilename={`nexos-orders-${activeBrand.toLowerCase()}.csv`}
          onRowActivate={(o) => onOpenOrder?.(o.id)}
        />
      )}

      {activeTab === 'buyers' && (
        <VirtualizedDataTable
          tableId={`phase1-buyers-${activeBrand}`}
          rows={scopedBuyers}
          getRowId={(b) => b.id}
          columns={buyerColumns}
          loading={!hydrated}
          searchPlaceholder="Search buyer name, company, email, country, segment, terms..."
          searchTextAccessor={(b) =>
            `${b.name} ${b.companyName || ''} ${b.email} ${b.country} ${b.city} ${b.segment} ${b.paymentTerms} ${b.tags.join(' ')}`
          }
          savedViews={buyerSavedViews}
          bulkActions={buyerBulkActions}
          exportFilename={`nexos-buyers-${activeBrand.toLowerCase()}.csv`}
        />
      )}

      {activeTab === 'audit' && (
        <div className="space-y-3">
          <div className="bg-white border border-[#E3E3E3] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-2.5 max-w-2xl">
              <Database className="w-4 h-4 text-[#008060] shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-[#1A1A1A]">Client-Side Append-Only Ledger Boundary</div>
                <p className="text-[#616161] text-[11px] leading-relaxed mt-0.5">
                  {storageTelemetry.boundaryNote}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {chainReport && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0C5132]">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {chainReport}
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  const res = verifyAuditIntegrity();
                  setChainReport(
                    res.valid
                      ? `Verified ${res.checked} entries intact`
                      : `Chain mismatch at seq #${res.brokenAtSeq}`
                  );
                }}
                className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F7F7F7] font-semibold text-[#1A1A1A] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#008060]" />
                <span>Verify Hash Chain</span>
              </button>
            </div>
          </div>

          <VirtualizedDataTable
            tableId={`phase1-audit-${activeBrand}`}
            rows={scopedAudit}
            getRowId={(a) => a.id}
            columns={auditColumns}
            loading={!hydrated}
            searchPlaceholder="Search audit entity, action, actor, summary, or hash..."
            searchTextAccessor={(a) => `${a.seq} ${a.entityType} ${a.entityId} ${a.action} ${a.actor} ${a.summary} ${a.hash}`}
            exportFilename={`nexos-audit-log-${activeBrand.toLowerCase()}.csv`}
            defaultPageSize={50}
          />
        </div>
      )}
    </section>
  );
};
