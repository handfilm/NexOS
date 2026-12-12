import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Download,
  Eye,
  FileText,
  Printer,
  Search,
  Square,
  Upload,
  X,
} from 'lucide-react';
import {
  exportScaleEntity,
  updateScaleOrdersStatus,
  useScaleEnterprise,
} from '../../engine/scaleDataStore';
import { useBuilderStore } from '../../store/builderStore';
import {
  ScaleOrder,
  ScaleOrderChannel,
  ScaleOrderStatus,
} from '../../types/scaleEnterprise';
import { BulkCsvImportModal } from '../sync/BulkCsvImportModal';

const ORDER_STATUS_TABS: ('All' | ScaleOrderStatus)[] = [
  'All',
  'Paid',
  'LC Opened',
  'In Production',
  'QA Passed ±1.2mm',
  'Shipped',
  'Delivered',
];

const CHANNEL_FILTERS: ('All' | ScaleOrderChannel)[] = [
  'All',
  'Dhaka D2C',
  'EU Wholesale',
  'Japan Export',
  'RAWx Drop',
];

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function downloadPrintableDocument(order: ScaleOrder, docKind: 'INVOICE' | 'PACKING LIST') {
  const rowsHtml = order.lineItems
    .map(
      (li, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td><strong>${escapeHtml(li.sku)}</strong></td>
        <td>${escapeHtml(li.title)} (${escapeHtml(li.gsmOrMm)})</td>
        <td style="text-align:right">${li.qty}</td>
        ${
          docKind === 'INVOICE'
            ? `<td style="text-align:right">৳${li.unitPriceBdt.toLocaleString()}</td>
               <td style="text-align:right"><strong>৳${(li.qty * li.unitPriceBdt).toLocaleString()}</strong></td>`
            : `<td style="text-align:right">CTN-${String(idx + 1).padStart(2, '0')}</td>
               <td style="text-align:right">${(li.qty * 0.45).toFixed(1)} kg</td>`
        }
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>HANDS & HEAD ${escapeHtml(docKind)} · ${escapeHtml(order.orderNumber)}</title>
<style>
  * { box-sizing: border-box; font-style: normal !important; }
  body { font-family: ui-sans-serif, system-ui, sans-serif; margin: 32px; color: #09090e; background: #fff; }
  .head { display: flex; justify-content: space-between; border-bottom: 2px solid #09090e; padding-bottom: 14px; margin-bottom: 20px; }
  .brand { font-size: 20px; font-weight: 900; letter-spacing: -0.02em; }
  .meta { font-family: ui-monospace, monospace; font-size: 12px; color: #3f3f46; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; font-size: 12px; }
  .box { border: 1px solid #d4d4d8; padding: 12px; border-radius: 6px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 10px; }
  th, td { border-bottom: 1px solid #e4e4e7; padding: 9px 8px; text-align: left; }
  th { font-family: ui-monospace, monospace; font-size: 11px; text-transform: uppercase; background: #f4f4f5; }
  .tot { margin-top: 16px; text-align: right; font-family: ui-monospace, monospace; font-size: 14px; font-weight: 700; }
  .foot { margin-top: 32px; border-top: 1px solid #e4e4e7; padding-top: 10px; font-family: ui-monospace, monospace; font-size: 11px; color: #52525b; display: flex; justify-content: space-between; }
</style>
</head>
<body>
  <div class="head">
    <div>
      <div class="brand">HANDS &amp; HEAD · RAWx</div>
      <div class="meta">Road 11, Banani · Hazaribagh Unit 04, Dhaka 1213, Bangladesh</div>
    </div>
    <div style="text-align:right">
      <div class="brand">${escapeHtml(docKind)}</div>
      <div class="meta">${escapeHtml(order.orderNumber)} · ${escapeHtml(order.isoDate.slice(0, 10))}</div>
    </div>
  </div>
  <div class="grid">
    <div class="box">
      <div class="meta">CONSIGNEE / BUYER (${escapeHtml(order.customerId)})</div>
      <div style="font-weight:700;margin-top:4px">${escapeHtml(order.company || order.customerName)}</div>
      <div>${escapeHtml(order.customerName)} · ${escapeHtml(order.customerEmail)}</div>
      <div>${escapeHtml(order.destination)}</div>
    </div>
    <div class="box">
      <div class="meta">ASSIGNED FACTORY &amp; TERMS</div>
      <div style="font-weight:700;margin-top:4px">${escapeHtml(order.supplierId)} · ${escapeHtml(order.supplierName)}</div>
      <div>Incoterm: ${escapeHtml(order.incoterm)} · Payment: ${escapeHtml(order.paymentMethod)}</div>
      <div>QA Tolerance: ±1.2mm · Status: ${escapeHtml(order.status)}</div>
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>SKU</th>
        <th>Specification</th>
        <th style="text-align:right">Qty</th>
        ${
          docKind === 'INVOICE'
            ? '<th style="text-align:right">Unit (BDT)</th><th style="text-align:right">Subtotal</th>'
            : '<th style="text-align:right">Carton</th><th style="text-align:right">Est. Weight</th>'
        }
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="tot">
    TOTAL UNITS: ${order.totalUnits.toLocaleString()} · GRAND TOTAL: ৳${order.totalBdt.toLocaleString()} (${escapeHtml(order.totalDisplay)})
  </div>
  <div class="foot">
    <span>ARCH // RAKIB HIMON · admin.handsandhead.com</span>
    <span>Generated ${escapeHtml(new Date().toISOString().slice(0, 10))}</span>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `HH_${docKind.replace(/\s+/g, '_')}_${order.orderNumber}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const OrdersScaleView: React.FC = () => {
  const { state, dispatch } = useBuilderStore();
  const scale = useScaleEnterprise();
  const bn = state.locale === 'bn';

  const [statusTab, setStatusTab] = useState<'All' | ScaleOrderStatus>('All');
  const [channelFilter, setChannelFilter] = useState<'All' | ScaleOrderChannel>('All');
  const [query, setQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeOrder, setActiveOrder] = useState<ScaleOrder | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scale.orders.filter((o) => {
      if (state.activeBranch !== 'ALL' && o.branchId !== state.activeBranch) return false;
      if (statusTab !== 'All' && o.status !== statusTab) return false;
      if (channelFilter !== 'All' && o.channel !== channelFilter) return false;
      if (q) {
        const line = `${o.orderNumber} ${o.customerId} ${o.customerName} ${o.company || ''} ${o.supplierId} ${o.skuSummary} ${o.destination}`.toLowerCase();
        if (!line.includes(q)) return false;
      }
      return true;
    });
  }, [scale.orders, state.activeBranch, statusTab, channelFilter, query]);

  const gmvFilteredBdt = useMemo(
    () => filtered.reduce((sum, o) => sum + o.totalBdt, 0),
    [filtered]
  );
  const aovFilteredBdt = filtered.length > 0 ? Math.round(gmvFilteredBdt / filtered.length) : 0;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filtered.length && filtered.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((o) => o.id));
    }
  };

  const handleBulkStatus = (nextStatus: ScaleOrderStatus) => {
    if (selectedIds.length === 0) return;
    updateScaleOrdersStatus(selectedIds, nextStatus);
    dispatch({
      type: 'SET_TOAST',
      payload: bn
        ? `${selectedIds.length}টি অর্ডার "${nextStatus}"-এ আপডেট হয়েছে`
        : `Updated ${selectedIds.length} orders to ${nextStatus}`,
    });
    setSelectedIds([]);
  };

  const badgeClass = (st: ScaleOrderStatus) => {
    if (st === 'Delivered' || st === 'Paid') return 'text-[#10b981]';
    if (st === 'QA Passed ±1.2mm' || st === 'Shipped') return 'text-[#38bdf8]';
    if (st === 'LC Opened' || st === 'In Production') return 'text-[#facc15]';
    return 'text-[#e11d48]';
  };

  const currentActiveOrder = activeOrder
    ? scale.orders.find((o) => o.id === activeOrder.id) || activeOrder
    : null;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white">
            {bn ? 'অর্ডার ও B2B এক্সপোর্ট PO' : 'Orders & Export PO Ledger'}{' '}
            <span className="font-mono text-[#facc15] tabular-nums">
              ({scale.stats.ordersCount})
            </span>
          </h1>
          <div className="text-xs font-mono text-zinc-400 mt-0.5 tabular-nums">
            GMV ৳{gmvFilteredBdt.toLocaleString()} · AOV ৳{aovFilteredBdt.toLocaleString()} ·{' '}
            {filtered.length} visible
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 px-3 h-9 rounded-md bg-[#09090e] border border-white/15">
            <Search className="w-3.5 h-3.5 text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={bn ? 'ORD-1001, বায়ার, SUP-XXXX, SKU...' : 'Search ORD-1001, buyer, SUP-XXXX, SKU...'}
              className="bg-transparent text-xs text-white placeholder:text-zinc-500 outline-none w-52"
            />
          </div>

          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="h-9 px-3 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/15 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-[#facc15]" />
            <span>{bn ? 'CSV ইম্পোর্ট' : 'Import CSV'}</span>
          </button>

          <button
            type="button"
            onClick={() => exportScaleEntity('orders', 'csv')}
            className="h-9 px-2.5 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/15 text-xs font-mono text-[#10b981] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>.CSV</span>
          </button>
        </div>
      </div>

      {/* Status + Channel Filter Bar */}
      <div className="p-3 rounded-lg border border-white/10 bg-[#09090e] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {ORDER_STATUS_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusTab(tab)}
              className={`px-2.5 py-1.5 rounded text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                statusTab === tab
                  ? 'bg-[#e11d48] text-white'
                  : 'text-zinc-300 hover:bg-white/5'
              }`}
            >
              {tab === 'All' ? `All ${scale.stats.ordersCount}` : tab}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {CHANNEL_FILTERS.map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setChannelFilter(ch)}
              className={`px-2 py-1 rounded text-[11px] font-mono cursor-pointer whitespace-nowrap transition-colors ${
                channelFilter === ch
                  ? 'bg-[#facc15] text-[#050507] font-bold'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {ch}
            </button>
          ))}
        </div>
      </div>

      {/* Bulk Action Strip */}
      {selectedIds.length > 0 && (
        <div className="p-2.5 rounded-lg bg-[#101018] border border-[#facc15]/40 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-mono font-bold text-[#facc15] tabular-nums">
            {selectedIds.length} SELECTED
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {(['LC Opened', 'In Production', 'QA Passed ±1.2mm', 'Shipped', 'Delivered'] as ScaleOrderStatus[]).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => handleBulkStatus(st)}
                  className="px-2.5 py-1 rounded bg-[#050507] hover:bg-[#e11d48] border border-white/15 text-[11px] font-mono text-white cursor-pointer transition-colors"
                >
                  Set {st}
                </button>
              )
            )}
          </div>
        </div>
      )}

      {/* Orders Table */}
      <div className="rounded-lg border border-white/10 bg-[#09090e] overflow-hidden">
        <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-[#050507] border-b border-white/10">
              <tr className="text-[11px] font-mono text-zinc-400">
                <th className="py-2.5 px-3 w-8">
                  <button
                    type="button"
                    onClick={toggleSelectAll}
                    aria-label="Select all orders"
                    className="text-zinc-400 hover:text-white cursor-pointer"
                  >
                    {selectedIds.length > 0 && selectedIds.length === filtered.length ? (
                      <CheckSquare className="w-3.5 h-3.5 text-[#facc15]" />
                    ) : (
                      <Square className="w-3.5 h-3.5" />
                    )}
                  </button>
                </th>
                <th className="py-2.5 px-3">Order</th>
                <th className="py-2.5 px-3">Customer / Dest</th>
                <th className="py-2.5 px-3">Assigned Factory</th>
                <th className="py-2.5 px-3">SKUs</th>
                <th className="py-2.5 px-3">Payment / Terms</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Total</th>
                <th className="py-2.5 px-4 text-right">Docs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-xs">
              {filtered.map((o) => {
                const checked = selectedIds.includes(o.id);
                return (
                  <tr
                    key={o.id}
                    onClick={() => setActiveOrder(o)}
                    className="group hover:bg-[#101018] transition-colors cursor-pointer"
                  >
                    <td className="py-2.5 px-3" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => toggleSelect(o.id)}
                        aria-label={`Select ${o.orderNumber}`}
                        className="text-zinc-400 hover:text-white cursor-pointer"
                      >
                        {checked ? (
                          <CheckSquare className="w-3.5 h-3.5 text-[#facc15]" />
                        ) : (
                          <Square className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </td>
                    <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                      <div className="font-bold text-white">{o.orderNumber}</div>
                      <div className="text-[10px] text-zinc-500">{o.createdAt}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-white">
                        {o.company || o.customerName}
                      </div>
                      <div className="text-[11px] font-mono text-zinc-500">
                        {o.customerId} · {o.destination}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                      <div className="text-[#facc15] text-[11px] font-bold">{o.supplierId}</div>
                      <div className="text-[10px] text-zinc-400 max-w-[170px] truncate">
                        {o.supplierName}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-zinc-300 max-w-[200px] truncate">
                      {o.skuSummary}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-zinc-400 whitespace-nowrap">
                      {o.paymentMethod} · {o.incoterm}
                    </td>
                    <td className={`py-2.5 px-3 font-mono font-semibold whitespace-nowrap ${badgeClass(o.status)}`}>
                      {o.status}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-white whitespace-nowrap">
                      {o.totalDisplay}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setActiveOrder(o)}
                          title="Inspect PO Dossier"
                          aria-label="Inspect order"
                          className="w-7 h-7 rounded bg-[#050507] border border-white/15 flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadPrintableDocument(o, 'INVOICE')}
                          title="Download Invoice (.html print-ready)"
                          aria-label="Download Invoice"
                          className="w-7 h-7 rounded bg-[#050507] border border-white/15 flex items-center justify-center text-[#facc15] hover:bg-[#facc15] hover:text-[#050507] cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Detail + Line Items + Supplier + Printable Invoice/Packing Drawer */}
      {currentActiveOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex justify-end"
          onClick={() => setActiveOrder(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg h-full bg-[#09090e] border-l border-white/15 text-white p-5 flex flex-col justify-between overflow-y-auto shadow-2xl"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div>
                  <div className="text-[11px] font-mono text-[#facc15]">
                    {currentActiveOrder.channel} · {currentActiveOrder.incoterm}
                  </div>
                  <div className="text-lg font-mono font-bold">{currentActiveOrder.orderNumber}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveOrder(null)}
                  aria-label="Close order drawer"
                  className="w-8 h-8 rounded bg-[#050507] border border-white/15 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded bg-[#050507] border border-white/10 space-y-1">
                  <div className="text-[10px] font-mono text-zinc-500">CUSTOMER ({currentActiveOrder.customerId})</div>
                  <div className="font-bold text-white">
                    {currentActiveOrder.company || currentActiveOrder.customerName}
                  </div>
                  <div className="text-zinc-400">{currentActiveOrder.destination}</div>
                </div>
                <div className="p-3 rounded bg-[#050507] border border-white/10 space-y-1">
                  <div className="text-[10px] font-mono text-zinc-500">ASSIGNED SUPPLIER ({currentActiveOrder.supplierId})</div>
                  <div className="font-bold text-[#facc15]">{currentActiveOrder.supplierName}</div>
                  <div className="text-zinc-400 font-mono">
                    {currentActiveOrder.paymentMethod} · {currentActiveOrder.totalUnits} pcs
                  </div>
                </div>
              </div>

              {/* Line Items */}
              <div className="rounded-lg border border-white/10 bg-[#050507] overflow-hidden">
                <div className="px-3 py-2 border-b border-white/10 text-[10px] font-mono text-zinc-400">
                  LINE ITEMS ({currentActiveOrder.lineItems.length})
                </div>
                <div className="divide-y divide-white/5 text-xs">
                  {currentActiveOrder.lineItems.map((li, idx) => (
                    <div key={`${li.sku}-${idx}`} className="p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-white truncate">{li.title}</div>
                        <div className="text-[11px] font-mono text-zinc-400">
                          {li.sku} · {li.gsmOrMm} · {li.qty} pcs
                        </div>
                      </div>
                      <div className="font-mono font-bold text-white tabular-nums shrink-0">
                        ৳{(li.qty * li.unitPriceBdt).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Update Stage */}
              <div className="space-y-2">
                <div className="text-[10px] font-mono text-zinc-500 uppercase">FULFILLMENT / QA STAGE</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(ORDER_STATUS_TABS.slice(1) as ScaleOrderStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => updateScaleOrdersStatus([currentActiveOrder.id], st)}
                      className={`py-2 px-2.5 rounded border text-xs font-semibold cursor-pointer transition-colors ${
                        currentActiveOrder.status === st
                          ? 'bg-[#e11d48] border-[#e11d48] text-white'
                          : 'bg-[#050507] border-white/10 text-zinc-300 hover:text-white'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Printable Docs */}
              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => downloadPrintableDocument(currentActiveOrder, 'INVOICE')}
                  className="h-9 px-3 rounded bg-[#facc15] text-[#050507] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Commercial Invoice</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadPrintableDocument(currentActiveOrder, 'PACKING LIST')}
                  className="h-9 px-3 rounded bg-[#101018] border border-white/15 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-[#10b981]" />
                  <span>Packing List</span>
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 flex justify-between text-[10px] font-mono text-zinc-500">
              <span>HANDS &amp; HEAD · {currentActiveOrder.branchId}</span>
              <span>৳{currentActiveOrder.totalBdt.toLocaleString()}</span>
            </div>
          </div>
        </div>
      )}

      <BulkCsvImportModal
        open={importOpen}
        defaultEntity="orders"
        onClose={() => setImportOpen(false)}
      />
    </div>
  );
};
