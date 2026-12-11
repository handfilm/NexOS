import React, { useMemo, useState } from 'react';
import {
  Plus,
  RotateCcw,
  ShoppingBag,
  Tag,
  Truck,
} from 'lucide-react';
import { useCockpitStore } from '../../store/useCockpitStore';
import {
  BRAND_NAMESPACES,
  CockpitDraftOrder,
  CockpitOrder,
  FinancialStatus,
  FulfillmentStatus,
  SalesChannelName,
} from '../../types';
import {
  BulkActionItem,
  ComposableFilterChip,
  DataTableColumn,
  SavedViewTab,
  VirtualizedDataTable,
} from '../VirtualizedDataTable';
import { DraftOrderBuilderModal } from './DraftOrderBuilderModal';
import { OrderDetailStudioWorkspace } from './OrderDetailStudioWorkspace';

export interface OrdersStudioWorkspaceProps {
  mode: 'orders' | 'drafts';
  onOpenLogistics?: () => void;
  onChangeMode?: (mode: 'orders' | 'drafts') => void;
}

export const OrdersStudioWorkspace: React.FC<OrdersStudioWorkspaceProps> = ({
  mode,
  onOpenLogistics,
  onChangeMode,
}) => {
  const hydrated = useCockpitStore((s) => s.hydrated);
  const activeBrand = useCockpitStore((s) => s.activeBrand);
  const orders = useCockpitStore((s) => s.orders);
  const draftOrders = useCockpitStore((s) => s.draftOrders);
  const selectedOrderId = useCockpitStore((s) => s.selectedOrderId);
  const setSelectedOrderId = useCockpitStore((s) => s.setSelectedOrderId);
  const requestGuardedAction = useCockpitStore((s) => s.requestGuardedAction);
  const lastUndo = useCockpitStore((s) => s.lastUndo);
  const executeUndo = useCockpitStore((s) => s.executeUndo);
  const notifyShell = useCockpitStore((s) => s.notifyShell);

  const bulkFulfillOrders = useCockpitStore((s) => s.bulkFulfillOrders);
  const bulkCaptureOrders = useCockpitStore((s) => s.bulkCaptureOrders);
  const bulkTagOrders = useCockpitStore((s) => s.bulkTagOrders);
  const convertDraftToOrder = useCockpitStore((s) => s.convertDraftToOrder);
  const upsertDraftOrder = useCockpitStore((s) => s.upsertDraftOrder);

  // Order multi-facet filter controls
  const [financialFilter, setFinancialFilter] = useState<'ALL' | FinancialStatus>('ALL');
  const [fulfillmentFilter, setFulfillmentFilter] = useState<'ALL' | FulfillmentStatus>('ALL');
  const [channelFilter, setChannelFilter] = useState<'ALL' | SalesChannelName>('ALL');
  const [datePreset, setDatePreset] = useState<'ALL' | 'TODAY' | '7D' | '30D' | '90D' | 'CUSTOM'>('ALL');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  // Draft builder modal state
  const [draftModalOpen, setDraftModalOpen] = useState(false);
  const [editingDraft, setEditingDraft] = useState<CockpitDraftOrder | null>(null);

  // Bulk tag inline prompt
  const [bulkTagIds, setBulkTagIds] = useState<{ ids: string[]; clear: () => void } | null>(null);
  const [bulkTagText, setBulkTagText] = useState('');

  const scopedOrdersBase = useMemo(
    () => (activeBrand === 'ALL' ? orders : orders.filter((o) => o.brandId === activeBrand)),
    [activeBrand, orders]
  );

  const scopedDrafts = useMemo(
    () => (activeBrand === 'ALL' ? draftOrders : draftOrders.filter((d) => d.brandId === activeBrand)),
    [activeBrand, draftOrders]
  );

  const filteredOrders = useMemo(() => {
    const now = Date.now();
    return scopedOrdersBase.filter((o) => {
      if (financialFilter !== 'ALL' && o.financialStatus !== financialFilter) return false;
      if (fulfillmentFilter !== 'ALL' && o.fulfillmentStatus !== fulfillmentFilter) return false;
      if (channelFilter !== 'ALL' && o.channel !== channelFilter) return false;

      if (datePreset !== 'ALL') {
        const ts = new Date(o.createdAt).getTime();
        if (datePreset === 'CUSTOM') {
          if (dateFrom) {
            const fromTs = new Date(dateFrom).getTime();
            if (Number.isFinite(fromTs) && ts < fromTs) return false;
          }
          if (dateTo) {
            const toTs = new Date(dateTo).getTime() + 86400000 - 1;
            if (Number.isFinite(toTs) && ts > toTs) return false;
          }
        } else {
          const ageDays = (now - ts) / 86400000;
          if (datePreset === 'TODAY' && ageDays > 1) return false;
          if (datePreset === '7D' && ageDays > 7) return false;
          if (datePreset === '30D' && ageDays > 30) return false;
          if (datePreset === '90D' && ageDays > 90) return false;
        }
      }
      return true;
    });
  }, [
    channelFilter,
    dateFrom,
    datePreset,
    dateTo,
    financialFilter,
    fulfillmentFilter,
    scopedOrdersBase,
  ]);

  const activeOrder = useMemo(
    () => (selectedOrderId ? orders.find((o) => o.id === selectedOrderId) || null : null),
    [orders, selectedOrderId]
  );

  const stats = useMemo(() => {
    let gmv = 0;
    let unfulfilled = 0;
    let unpaid = 0;
    let exportSla = 0;
    for (const o of scopedOrdersBase) {
      gmv += Math.max(0, o.totalBdt - o.refundedBdt);
      if (o.fulfillmentStatus === 'Unfulfilled' || o.fulfillmentStatus === 'Partially Fulfilled') {
        unfulfilled += 1;
      }
      if (o.financialStatus === 'Pending' || o.financialStatus === 'Authorized') {
        unpaid += 1;
      }
      if (o.isExportSla) exportSla += 1;
    }
    return {
      total: scopedOrdersBase.length,
      gmv,
      unfulfilled,
      unpaid,
      exportSla,
    };
  }, [scopedOrdersBase]);

  const brandMeta = BRAND_NAMESPACES.find((b) => b.id === activeBrand) || BRAND_NAMESPACES[0];

  const orderColumns = useMemo<DataTableColumn<CockpitOrder>[]>(
    () => [
      {
        id: 'orderNumber',
        label: 'Order',
        widthPx: 118,
        sortAccessor: (o) => o.orderNumber,
        csvAccessor: (o) => o.orderNumber,
        render: (o) => (
          <div className="font-mono text-xs font-bold text-[#1A1A1A]">{o.orderNumber}</div>
        ),
      },
      {
        id: 'date',
        label: 'Date',
        widthPx: 120,
        sortAccessor: (o) => new Date(o.createdAt).getTime(),
        csvAccessor: (o) => o.createdAt.slice(0, 10),
        render: (o) => (
          <span className="text-[11px] text-[#616161] tabular-nums">
            {new Date(o.createdAt).toLocaleDateString()}
          </span>
        ),
      },
      {
        id: 'buyer',
        label: 'Customer / B2B Buyer',
        widthPx: 230,
        sortAccessor: (o) => o.buyerCompany || o.buyerName,
        csvAccessor: (o) => o.buyerCompany || o.buyerName,
        render: (o, density) => (
          <div className="min-w-0">
            <div className="font-semibold text-[#1A1A1A] truncate">
              {o.buyerCompany || o.buyerName}
            </div>
            {density === 'comfortable' && (
              <div className="text-[10px] text-[#616161] truncate">{o.buyerEmail}</div>
            )}
          </div>
        ),
      },
      {
        id: 'channel',
        label: 'Channel · Brand',
        widthPx: 155,
        sortAccessor: (o) => o.channel,
        csvAccessor: (o) => `${o.brandId} · ${o.channel}`,
        render: (o) => (
          <span className="text-[#525252] truncate">
            {o.brandId === 'HANDS_AND_HEAD' ? 'H&H' : o.brandId} · {o.channel}
          </span>
        ),
      },
      {
        id: 'financial',
        label: 'Payment',
        widthPx: 128,
        sortAccessor: (o) => o.financialStatus,
        csvAccessor: (o) => o.financialStatus,
        render: (o) => (
          <span
            className={`font-semibold ${
              o.financialStatus === 'Paid'
                ? 'text-[#008060]'
                : o.financialStatus === 'Refunded' || o.financialStatus === 'Partially Refunded'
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
        widthPx: 135,
        sortAccessor: (o) => o.fulfillmentStatus,
        csvAccessor: (o) => o.fulfillmentStatus,
        render: (o) => (
          <span
            className={`font-semibold ${
              o.fulfillmentStatus === 'Fulfilled'
                ? 'text-[#008060]'
                : o.fulfillmentStatus === 'Partially Fulfilled'
                  ? 'text-[#2563EB]'
                  : 'text-[#B45309]'
            }`}
          >
            {o.fulfillmentStatus}
          </span>
        ),
      },
      {
        id: 'incoterms',
        label: 'Incoterm · SLA',
        widthPx: 130,
        sortAccessor: (o) => o.incoterms,
        csvAccessor: (o) => o.incoterms,
        render: (o) => {
          const done = o.slaCheckpoints.filter((c) => c.completed).length;
          return (
            <span className="font-mono text-[11px] text-[#303030]">
              {o.incoterms} · {done}/{o.slaCheckpoints.length} SLA
            </span>
          );
        },
      },
      {
        id: 'items',
        label: 'Items',
        widthPx: 72,
        align: 'right',
        sortAccessor: (o) => o.items.reduce((s, i) => s + i.quantity, 0),
        csvAccessor: (o) => o.items.reduce((s, i) => s + i.quantity, 0),
        render: (o) => (
          <span className="tabular-nums text-[#525252]">
            {o.items.reduce((s, i) => s + i.quantity, 0)} u
          </span>
        ),
      },
      {
        id: 'total',
        label: 'Total',
        widthPx: 120,
        align: 'right',
        sortAccessor: (o) => o.totalBdt,
        csvAccessor: (o) => o.totalBdt,
        render: (o) => (
          <span className="tabular-nums font-bold text-[#1A1A1A]">
            ৳{o.totalBdt.toLocaleString()}
          </span>
        ),
      },
    ],
    []
  );

  const orderSavedViews = useMemo<SavedViewTab<CockpitOrder>[]>(
    () => [
      { id: 'all', label: 'All', predicate: () => true },
      {
        id: 'unfulfilled',
        label: 'Unfulfilled',
        predicate: (o) => o.fulfillmentStatus === 'Unfulfilled',
      },
      {
        id: 'unpaid',
        label: 'Pending / Auth',
        predicate: (o) => o.financialStatus === 'Pending' || o.financialStatus === 'Authorized',
      },
      {
        id: 'partial',
        label: 'Partially Fulfilled',
        predicate: (o) => o.fulfillmentStatus === 'Partially Fulfilled',
      },
      {
        id: 'export_sla',
        label: 'Export / SLA',
        predicate: (o) => o.isExportSla,
      },
      {
        id: 'refunded',
        label: 'Refunds',
        predicate: (o) =>
          o.financialStatus === 'Refunded' || o.financialStatus === 'Partially Refunded',
      },
    ],
    []
  );

  const orderFilterChips = useMemo<ComposableFilterChip<CockpitOrder>[]>(
    () => [
      { id: 'inc-fob', label: 'FOB', group: 'Incoterms', predicate: (o) => o.incoterms === 'FOB' },
      { id: 'inc-exw', label: 'EXW', group: 'Incoterms', predicate: (o) => o.incoterms === 'EXW' },
      { id: 'inc-ddp', label: 'DDP', group: 'Incoterms', predicate: (o) => o.incoterms === 'DDP' },
      { id: 'ch-b2b', label: 'B2B Wholesale', group: 'Channel', predicate: (o) => o.channel === 'B2B Wholesale' },
      { id: 'hv-50k', label: 'High Value >= ৳50k', group: 'Value', predicate: (o) => o.totalBdt >= 50000 },
      {
        id: 'sla-open',
        label: 'Pending QC / AQL',
        group: 'SLA',
        predicate: (o) =>
          o.isExportSla && o.slaCheckpoints.some((c) => c.stage === 'QC / AQL 1.5' && !c.completed),
      },
    ],
    []
  );

  const orderBulkActions = useMemo<BulkActionItem<CockpitOrder>[]>(
    () => [
      {
        id: 'bulk-capture',
        label: 'Capture Payments',
        tone: 'primary',
        onExecute: (rows, clear) => {
          const n = bulkCaptureOrders(rows.map((r) => r.id));
          notifyShell(`Captured payments across ${n} order(s)`, 'success');
          clear();
        },
      },
      {
        id: 'bulk-fulfill',
        label: 'Batch Fulfill & Advance SLA',
        onExecute: (rows, clear) => {
          const n = bulkFulfillOrders(rows.map((r) => r.id));
          notifyShell(`Fulfilled ${n} order(s) and updated SLA`, 'success');
          clear();
        },
      },
      {
        id: 'bulk-tag',
        label: '+ Add Order Tag',
        onExecute: (rows, clear) => {
          setBulkTagText('');
          setBulkTagIds({ ids: rows.map((r) => r.id), clear });
        },
      },
    ],
    [bulkCaptureOrders, bulkFulfillOrders, notifyShell]
  );

  // Drafts table config
  const draftColumns = useMemo<DataTableColumn<CockpitDraftOrder>[]>(
    () => [
      {
        id: 'draftNumber',
        label: 'Draft #',
        widthPx: 115,
        sortAccessor: (d) => d.draftNumber,
        csvAccessor: (d) => d.draftNumber,
        render: (d) => <span className="font-mono font-bold text-[#1A1A1A]">{d.draftNumber}</span>,
      },
      {
        id: 'buyer',
        label: 'Buyer / B2B Account',
        widthPx: 250,
        sortAccessor: (d) => d.buyerName,
        csvAccessor: (d) => d.buyerName,
        render: (d, density) => (
          <div className="min-w-0">
            <div className="font-semibold text-[#1A1A1A] truncate">{d.buyerName}</div>
            {density === 'comfortable' && (
              <div className="text-[10px] text-[#616161] truncate">{d.buyerEmail}</div>
            )}
          </div>
        ),
      },
      {
        id: 'brandIncoterm',
        label: 'Brand · Incoterms',
        widthPx: 155,
        sortAccessor: (d) => d.incoterms,
        csvAccessor: (d) => `${d.brandId} · ${d.incoterms}`,
        render: (d) => (
          <span className="text-[#525252]">
            {d.brandId === 'HANDS_AND_HEAD' ? 'H&H' : d.brandId} · {d.incoterms}
          </span>
        ),
      },
      {
        id: 'channel',
        label: 'Channel',
        widthPx: 130,
        sortAccessor: (d) => d.channel,
        csvAccessor: (d) => d.channel,
        render: (d) => <span className="text-[#525252]">{d.channel}</span>,
      },
      {
        id: 'status',
        label: 'Status',
        widthPx: 110,
        sortAccessor: (d) => d.status,
        csvAccessor: (d) => d.status,
        render: (d) => (
          <span
            className={`font-semibold ${
              d.status === 'Converted'
                ? 'text-[#008060]'
                : d.status === 'Quote Sent'
                  ? 'text-[#2563EB]'
                  : 'text-[#B45309]'
            }`}
          >
            {d.status}
          </span>
        ),
      },
      {
        id: 'total',
        label: 'Quote Total',
        widthPx: 120,
        align: 'right',
        sortAccessor: (d) => d.totalBdt,
        csvAccessor: (d) => d.totalBdt,
        render: (d) => (
          <span className="tabular-nums font-bold text-[#1A1A1A]">
            ৳{d.totalBdt.toLocaleString()}
          </span>
        ),
      },
      {
        id: 'actions',
        label: 'Convert / Quote',
        widthPx: 195,
        align: 'right',
        render: (d) =>
          d.status === 'Converted' ? (
            <span className="text-[11px] font-semibold text-[#008060]">Converted</span>
          ) : (
            <div
              className="inline-flex items-center gap-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              {d.status === 'Open' && (
                <button
                  type="button"
                  onClick={() => {
                    upsertDraftOrder({ ...d, status: 'Quote Sent' });
                    notifyShell(`Marked quote ${d.draftNumber} as Sent`, 'success');
                  }}
                  className="px-2 py-1 rounded border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] text-[11px] font-semibold cursor-pointer"
                >
                  Send Quote
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const res = convertDraftToOrder(d.id);
                  if (res.ok && res.data) {
                    notifyShell(
                      `Converted ${d.draftNumber} -> ${res.data.orderNumber}`,
                      'success'
                    );
                    setSelectedOrderId(res.data.id);
                    onChangeMode?.('orders');
                  } else {
                    notifyShell(res.error || 'Conversion failed', 'error');
                  }
                }}
                className="px-2.5 py-1 rounded bg-[#008060] hover:bg-[#006E52] text-white text-[11px] font-semibold cursor-pointer"
              >
                Convert to Order
              </button>
            </div>
          ),
      },
    ],
    [convertDraftToOrder, notifyShell, onChangeMode, setSelectedOrderId, upsertDraftOrder]
  );

  // If an order is selected, open the full Order Detail Workspace
  if (activeOrder) {
    return (
      <OrderDetailStudioWorkspace
        order={activeOrder}
        onBack={() =>
          requestGuardedAction('Return to Orders List', () => setSelectedOrderId(null))
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Orders / Drafts Studio Header & Telemetry */}
      <div className="bg-white border border-[#E3E3E3] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#008060]" />
              <h2 className="text-base font-bold text-[#1A1A1A]">
                {mode === 'drafts' ? 'Draft Orders & B2B Quotes' : 'Orders & Fulfillment Command'} ·{' '}
                {brandMeta.label}
              </h2>
            </div>
            <p className="text-xs text-[#616161] mt-0.5">
              High-scale ledger · Incoterms (EXW/FOB/DDP) · Split Fulfillment · B2B/RMG Export SLA Checkpoints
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
            {onOpenLogistics && (
              <button
                type="button"
                onClick={onOpenLogistics}
                className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] font-semibold text-[#303030] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Truck className="w-3.5 h-3.5" />
                Courier Slips &amp; COD
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setEditingDraft(null);
                setDraftModalOpen(true);
              }}
              className="px-3.5 py-1.5 rounded-lg bg-[#008060] hover:bg-[#006E52] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              New Draft / B2B Quote
            </button>
          </div>
        </div>

        {/* Inline Tabular KPI Strip (Zero-Pill) */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-[#EFEFEF] text-xs">
          <div>
            <div className="text-[11px] text-[#616161]">Scoped Orders</div>
            <div className="text-sm font-bold text-[#1A1A1A] tabular-nums">
              {stats.total.toLocaleString()} orders
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#616161]">Net GMV</div>
            <div className="text-sm font-bold text-[#008060] tabular-nums">
              ৳{stats.gmv.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#616161]">Unfulfilled / Partial</div>
            <div className="text-sm font-bold text-[#B45309] tabular-nums">
              {stats.unfulfilled.toLocaleString()} awaiting dispatch
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#616161]">Pending / Auth Settlement</div>
            <div className="text-sm font-bold text-[#1A1A1A] tabular-nums">
              {stats.unpaid.toLocaleString()} invoices
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#616161]">B2B / Export SLA</div>
            <div className="text-sm font-bold text-[#2563EB] tabular-nums">
              {stats.exportSla.toLocaleString()} · {scopedDrafts.length} drafts
            </div>
          </div>
        </div>
      </div>

      {mode === 'orders' ? (
        <>
          {/* Multi-Facet Filter Bar: Financial, Fulfillment, Channel, Date Range */}
          <div className="bg-white border border-[#E3E3E3] rounded-xl p-3 flex flex-wrap items-center gap-2 text-xs">
            <select
              value={financialFilter}
              onChange={(e) => setFinancialFilter(e.target.value as 'ALL' | FinancialStatus)}
              aria-label="Filter by financial status"
              className="px-2.5 py-1.5 rounded-lg border border-[#D4D4D4] bg-white font-medium text-[#303030]"
            >
              <option value="ALL">Financial: All</option>
              <option value="Paid">Paid</option>
              <option value="Pending">Pending</option>
              <option value="Authorized">Authorized</option>
              <option value="Partially Refunded">Partially Refunded</option>
              <option value="Refunded">Refunded</option>
            </select>

            <select
              value={fulfillmentFilter}
              onChange={(e) => setFulfillmentFilter(e.target.value as 'ALL' | FulfillmentStatus)}
              aria-label="Filter by fulfillment status"
              className="px-2.5 py-1.5 rounded-lg border border-[#D4D4D4] bg-white font-medium text-[#303030]"
            >
              <option value="ALL">Fulfillment: All</option>
              <option value="Unfulfilled">Unfulfilled</option>
              <option value="In Progress">In Progress</option>
              <option value="Partially Fulfilled">Partially Fulfilled</option>
              <option value="Fulfilled">Fulfilled</option>
            </select>

            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value as 'ALL' | SalesChannelName)}
              aria-label="Filter by channel"
              className="px-2.5 py-1.5 rounded-lg border border-[#D4D4D4] bg-white font-medium text-[#303030]"
            >
              <option value="ALL">Channel: All</option>
              <option value="Online Store">Online Store</option>
              <option value="B2B Wholesale">B2B Wholesale</option>
              <option value="RAWx Drop">RAWx Drop</option>
              <option value="Arutemika">Arutemika</option>
            </select>

            <select
              value={datePreset}
              onChange={(e) =>
                setDatePreset(
                  e.target.value as 'ALL' | 'TODAY' | '7D' | '30D' | '90D' | 'CUSTOM'
                )
              }
              aria-label="Filter by date range"
              className="px-2.5 py-1.5 rounded-lg border border-[#D4D4D4] bg-white font-medium text-[#303030]"
            >
              <option value="ALL">Date Range: All</option>
              <option value="TODAY">Last 24 hours</option>
              <option value="7D">Last 7 days</option>
              <option value="30D">Last 30 days</option>
              <option value="90D">Last 90 days</option>
              <option value="CUSTOM">Custom Range...</option>
            </select>

            {datePreset === 'CUSTOM' && (
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="px-2 py-1 rounded-lg border border-[#D4D4D4]"
                />
                <span className="text-[#616161]">to</span>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="px-2 py-1 rounded-lg border border-[#D4D4D4]"
                />
              </div>
            )}

            {(financialFilter !== 'ALL' ||
              fulfillmentFilter !== 'ALL' ||
              channelFilter !== 'ALL' ||
              datePreset !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setFinancialFilter('ALL');
                  setFulfillmentFilter('ALL');
                  setChannelFilter('ALL');
                  setDatePreset('ALL');
                  setDateFrom('');
                  setDateTo('');
                }}
                className="px-2.5 py-1.5 rounded-lg bg-[#F1F1F1] hover:bg-[#E5E5E5] font-semibold text-[#303030] cursor-pointer"
              >
                Reset Facets
              </button>
            )}
          </div>

          {bulkTagIds && (
            <div className="bg-white border border-[#008060] rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-semibold text-[#1A1A1A]">
                <Tag className="w-4 h-4 text-[#008060]" />
                Add tag to {bulkTagIds.ids.length} selected order(s):
              </div>
              <div className="flex items-center gap-2">
                <input
                  autoFocus
                  value={bulkTagText}
                  onChange={(e) => setBulkTagText(e.target.value)}
                  placeholder="e.g. Priority-Dispatch"
                  className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] w-52"
                />
                <button
                  type="button"
                  onClick={() => {
                    const n = bulkTagOrders(bulkTagIds.ids, bulkTagText);
                    notifyShell(`Tagged ${n} order(s) with "${bulkTagText}"`, 'success');
                    bulkTagIds.clear();
                    setBulkTagIds(null);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-[#008060] text-white font-semibold cursor-pointer"
                >
                  Apply Tag
                </button>
                <button
                  type="button"
                  onClick={() => setBulkTagIds(null)}
                  className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <VirtualizedDataTable
            tableId={`orders-studio-${activeBrand}`}
            rows={filteredOrders}
            getRowId={(o) => o.id}
            columns={orderColumns}
            loading={!hydrated}
            searchPlaceholder="Search Order #, buyer name, company, email, tracking #, or item SKU..."
            searchTextAccessor={(o) =>
              `${o.orderNumber} ${o.buyerName} ${o.buyerEmail} ${o.buyerCompany || ''} ${o.trackingNumber || ''} ${o.incoterms} ${o.tags.join(' ')} ${o.items.map((i) => `${i.sku} ${i.title}`).join(' ')}`
            }
            savedViews={orderSavedViews}
            filterChips={orderFilterChips}
            bulkActions={orderBulkActions}
            exportFilename={`hands-and-head-orders-${activeBrand.toLowerCase()}.csv`}
            viewportHeightPx={520}
            defaultPageSize={100}
            onRowActivate={(o) => setSelectedOrderId(o.id)}
          />
        </>
      ) : (
        <VirtualizedDataTable
          tableId={`drafts-studio-${activeBrand}`}
          rows={scopedDrafts}
          getRowId={(d) => d.id}
          columns={draftColumns}
          loading={!hydrated}
          searchPlaceholder="Search draft #, buyer name, email, Incoterms, or line item SKU..."
          searchTextAccessor={(d) =>
            `${d.draftNumber} ${d.buyerName} ${d.buyerEmail} ${d.incoterms} ${d.channel} ${d.items.map((i) => `${i.sku} ${i.title}`).join(' ')}`
          }
          savedViews={[
            { id: 'all', label: 'All Drafts', predicate: () => true },
            { id: 'open', label: 'Open', predicate: (d) => d.status === 'Open' },
            { id: 'sent', label: 'Quote Sent', predicate: (d) => d.status === 'Quote Sent' },
            { id: 'converted', label: 'Converted', predicate: (d) => d.status === 'Converted' },
          ]}
          exportFilename={`hands-and-head-drafts-${activeBrand.toLowerCase()}.csv`}
          viewportHeightPx={500}
          defaultPageSize={50}
          onRowActivate={(d) => {
            setEditingDraft(d);
            setDraftModalOpen(true);
          }}
        />
      )}

      <DraftOrderBuilderModal
        open={draftModalOpen}
        initialDraft={editingDraft}
        onClose={() => {
          setDraftModalOpen(false);
          setEditingDraft(null);
        }}
        onConverted={(newOrderId) => {
          setSelectedOrderId(newOrderId);
          onChangeMode?.('orders');
        }}
      />
    </div>
  );
};
