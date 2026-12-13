import React, { useMemo, useState } from 'react';
import {
  Archive,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Columns,
  Download,
  Eye,
  FileText,
  History,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Square,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import {
  archiveVaultOrder,
  createVaultOrder,
  exportVaultEntity,
  restoreVaultOrder,
  updateVaultOrdersStatus,
  useRealDataVault,
} from '../../engine/realDataVault';
import { useBuilderStore } from '../../store/builderStore';
import { BranchId } from '../../types/builder';
import {
  IngestionPipelineTab,
  ScaleOrder,
  ScaleOrderStatus,
} from '../../types/scaleEnterprise';
import { RevisionsDrawer } from '../cms/RevisionsDrawer';
import { BulkCsvImportModal } from '../sync/BulkCsvImportModal';
import { RealDataEmptyBanner } from '../sync/RealDataEmptyBanner';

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
        <td><strong>${escapeHtml(li.sku || '—')}</strong></td>
        <td>${escapeHtml(li.title)}${li.gsmOrMm ? ` (${escapeHtml(li.gsmOrMm)})` : ''}</td>
        <td style="text-align:right">${li.qty}</td>
        ${
          docKind === 'INVOICE'
            ? `<td style="text-align:right">৳${li.unitPriceBdt.toLocaleString()}</td>
               <td style="text-align:right"><strong>৳${(li.qty * li.unitPriceBdt).toLocaleString()}</strong></td>`
            : `<td style="text-align:right">${escapeHtml(li.variantId || '—')}</td>
               <td style="text-align:right">${li.qty} pcs</td>`
        }
      </tr>`
    )
    .join('');

  const dateStr = (order.isoDate || order.createdAt || '').slice(0, 10) || '—';
  const contactLine = [order.customerName, order.customerEmail, order.customerPhone]
    .filter(Boolean)
    .join(' · ') || '—';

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
      <div class="meta">Road 11, Banani · Dhaka 1213, Bangladesh</div>
    </div>
    <div style="text-align:right">
      <div class="brand">${escapeHtml(docKind)}</div>
      <div class="meta">${escapeHtml(order.orderNumber)} · ${escapeHtml(dateStr)}</div>
    </div>
  </div>
  <div class="grid">
    <div class="box">
      <div class="meta">CUSTOMER (${escapeHtml(order.customerId || '—')})</div>
      <div style="font-weight:700;margin-top:4px">${escapeHtml(order.company || order.customerName || '—')}</div>
      <div>${escapeHtml(contactLine)}</div>
      <div>${escapeHtml(order.customerAddress || order.destination || '—')}</div>
    </div>
    <div class="box">
      <div class="meta">ORDER &amp; FULFILLMENT DETAILS</div>
      <div style="font-weight:700;margin-top:4px">${escapeHtml(order.source || order.channel || '—')}</div>
      <div>Payment: ${escapeHtml(order.paymentMethod || '—')} (${escapeHtml(order.paymentStatus || '—')})</div>
      <div>Status: ${escapeHtml(order.status || '—')} · Fulfillment: ${escapeHtml(order.fulfillmentStatus || '—')}</div>
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>SKU</th>
        <th>Item</th>
        <th style="text-align:right">Qty</th>
        ${
          docKind === 'INVOICE'
            ? '<th style="text-align:right">Unit (BDT)</th><th style="text-align:right">Subtotal</th>'
            : '<th style="text-align:right">Variant</th><th style="text-align:right">Units</th>'
        }
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="tot">
    TOTAL UNITS: ${order.totalUnits.toLocaleString()} · GRAND TOTAL: ৳${order.totalBdt.toLocaleString()}
  </div>
  <div class="foot">
    <span>admin.handsandhead.com</span>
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
  const vault = useRealDataVault();
  const bn = state.locale === 'bn';

  const [statusTab, setStatusTab] = useState<string>('All');
  const [channelFilter, setChannelFilter] = useState<string>('All');
  const [archivedMode, setArchivedMode] = useState<'active' | 'archived'>('active');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [showCustomCols, setShowCustomCols] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeOrder, setActiveOrder] = useState<ScaleOrder | null>(null);
  const [revTarget, setRevTarget] = useState<{ id: string; title: string } | null>(null);
  const [newOrderOpen, setNewOrderOpen] = useState(false);
  const [ordCustomerName, setOrdCustomerName] = useState('');
  const [ordCustomerEmail, setOrdCustomerEmail] = useState('');
  const [ordSku, setOrdSku] = useState('');
  const [ordQty, setOrdQty] = useState(1);
  const [ordUnitPrice, setOrdUnitPrice] = useState(0);
  const [ordBranch, setOrdBranch] = useState<Exclude<BranchId, 'ALL'>>('BD_D2C');
  const [ordDestination, setOrdDestination] = useState('Dhaka, Bangladesh');
  const [importOpen, setImportOpen] = useState(false);
  const [importPipeline, setImportPipeline] = useState<IngestionPipelineTab>('dropzone');

  const customCols = vault.customColumns.orders || [];
  const visibleCustomCols = showCustomCols ? customCols : [];

  const statusTabs = useMemo(() => {
    const s = new Set<string>();
    vault.orders.forEach((o) => {
      if (o.status) s.add(o.status);
    });
    return ['All', ...Array.from(s)];
  }, [vault.orders]);

  const channelTabs = useMemo(() => {
    const s = new Set<string>();
    vault.orders.forEach((o) => {
      const ch = o.source || o.channel;
      if (ch) s.add(ch);
    });
    return ['All', ...Array.from(s)];
  }, [vault.orders]);

  const editableStatuses = useMemo(() => {
    const s = new Set<string>(['open', 'completed']);
    vault.orders.forEach((o) => {
      if (o.status) s.add(o.status);
    });
    return Array.from(s);
  }, [vault.orders]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return vault.orders.filter((o) => {
      if (archivedMode === 'active' && o.archived) return false;
      if (archivedMode === 'archived' && !o.archived) return false;
      if (state.activeBranch !== 'ALL' && o.branchId !== state.activeBranch) return false;
      if (statusTab !== 'All' && o.status !== statusTab) return false;
      const ch = o.source || o.channel;
      if (channelFilter !== 'All' && ch !== channelFilter) return false;
      if (q) {
        const extra = o.customFields ? Object.values(o.customFields).join(' ') : '';
        const line = `${o.orderNumber} ${o.customerId} ${o.customerName} ${o.company || ''} ${o.customerEmail || ''} ${o.customerPhone || ''} ${o.skuSummary} ${o.destination} ${o.courier || ''} ${o.trackingNumber || ''} ${extra}`.toLowerCase();
        if (!line.includes(q)) return false;
      }
      return true;
    });
  }, [vault.orders, archivedMode, state.activeBranch, statusTab, channelFilter, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageItems = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page, pageSize]
  );

  const gmvFilteredBdt = useMemo(
    () => filtered.reduce((sum, o) => sum + o.totalBdt, 0),
    [filtered]
  );
  const aovFilteredBdt = filtered.length > 0 ? Math.round(gmvFilteredBdt / filtered.length) : 0;

  const openPipeline = (pipe: IngestionPipelineTab) => {
    setImportPipeline(pipe);
    setImportOpen(true);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === pageItems.length && pageItems.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(pageItems.map((o) => o.id));
    }
  };

  const handleBulkStatus = (nextStatus: ScaleOrderStatus) => {
    if (selectedIds.length === 0) return;
    updateVaultOrdersStatus(selectedIds, nextStatus);
    dispatch({
      type: 'SET_TOAST',
      payload: bn
        ? `${selectedIds.length}টি অর্ডার "${nextStatus}"-এ আপডেট হয়েছে`
        : `Updated ${selectedIds.length} orders to ${nextStatus}`,
    });
    setSelectedIds([]);
  };

  const badgeClass = (st: string) => {
    const low = st.toLowerCase();
    if (low === 'completed' || low === 'delivered' || low === 'fulfilled' || low === 'paid') return 'text-[#10b981]';
    if (low === 'open' || low === 'pending') return 'text-[#facc15]';
    return 'text-[#e11d48]';
  };

  const currentActiveOrder = activeOrder
    ? vault.orders.find((o) => o.id === activeOrder.id) || activeOrder
    : null;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <span className="hh-status-dot bg-[#facc15]" aria-hidden="true" />
            <span>
              {bn ? 'অর্ডার লেজার' : 'Orders Ledger'}{' '}
              <span className="font-mono text-[#facc15] tabular-nums">
                ({vault.stats.ordersCount.toLocaleString()})
              </span>
            </span>
          </h1>
          <div className="text-xs font-mono text-zinc-400 mt-0.5 tabular-nums">
            GMV ৳{gmvFilteredBdt.toLocaleString()} · AOV ৳{aovFilteredBdt.toLocaleString()} ·{' '}
            {filtered.length.toLocaleString()} matched
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 px-3 h-9 rounded-md bg-[#09090e] border border-white/15">
            <Search className="w-3.5 h-3.5 text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder={bn ? 'ORD, বায়ার, SKU, ফোন...' : 'Search ORD, buyer, SKU, phone...'}
              className="bg-transparent text-xs text-white placeholder:text-zinc-500 outline-none w-52"
            />
          </div>

          {customCols.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCustomCols((v) => !v)}
              className={`h-9 px-3 rounded-md border text-xs font-mono inline-flex items-center gap-1.5 cursor-pointer ${
                showCustomCols
                  ? 'bg-[#101018] border-[#facc15]/50 text-[#facc15]'
                  : 'bg-[#09090e] border-white/15 text-zinc-300'
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              <span>+{customCols.length} Cols</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => openPipeline('dropzone')}
            className="h-9 px-3 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/15 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-[#facc15]" />
            <span>{bn ? 'ডেটা যুক্ত' : 'Connect / Import'}</span>
          </button>

          <button
            type="button"
            disabled={vault.orders.length === 0}
            onClick={() => exportVaultEntity('orders', 'csv')}
            className="h-9 px-2.5 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/15 text-xs font-mono text-[#10b981] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            <span>.CSV</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const firstProd = vault.products.find((p) => !p.archived);
              if (firstProd && !ordSku) {
                setOrdSku(firstProd.sku);
                setOrdUnitPrice(firstProd.priceBdt);
              }
              setNewOrderOpen(true);
            }}
            className="h-9 px-3.5 rounded-md bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{bn ? 'নতুন অর্ডার' : 'New Order'}</span>
          </button>
        </div>
      </div>

      {vault.orders.length === 0 ? (
        <RealDataEmptyBanner entity="orders" onOpenPipeline={openPipeline} />
      ) : (
        <>
          {/* Status + Archive + Channel Filter Bar */}
          <div className="p-3 rounded-lg hh-section-shell flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              <div className="inline-flex p-0.5 mr-2 rounded bg-[#06060b] border border-white/[0.09] text-[11px] font-mono">
                <button
                  type="button"
                  onClick={() => {
                    setArchivedMode('active');
                    setPage(1);
                  }}
                  className={`px-2 py-1 rounded cursor-pointer ${
                    archivedMode === 'active' ? 'bg-white text-[#06060b] font-bold' : 'text-zinc-400'
                  }`}
                >
                  {bn ? 'সক্রিয়' : 'Active'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setArchivedMode('archived');
                    setPage(1);
                  }}
                  className={`px-2 py-1 rounded cursor-pointer ${
                    archivedMode === 'archived' ? 'bg-white text-[#06060b] font-bold' : 'text-zinc-400'
                  }`}
                >
                  {bn ? 'আর্কাইভ' : 'Archived'} ({vault.orders.filter((o) => o.archived).length})
                </button>
              </div>
              {statusTabs.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setStatusTab(tab);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1.5 rounded text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                    statusTab === tab
                      ? 'bg-[#e11d48] text-white'
                      : 'text-zinc-300 hover:bg-white/5'
                  }`}
                >
                  {tab === 'All' ? `All ${vault.stats.ordersCount}` : tab}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {channelTabs.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => {
                    setChannelFilter(ch);
                    setPage(1);
                  }}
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
                {editableStatuses.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => handleBulkStatus(st)}
                    className="px-2.5 py-1 rounded bg-[#050507] hover:bg-[#e11d48] border border-white/15 text-[11px] font-mono text-white cursor-pointer transition-colors"
                  >
                    Set {st}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Orders Table with Pagination */}
          <div className="rounded-lg hh-section-shell overflow-hidden">
            <div className="hh-section-head px-4 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="hh-status-dot bg-[#10b981]" aria-hidden="true" />
                <span className="text-xs font-semibold text-white">
                  {bn ? 'অর্ডার রেকর্ডস' : 'Order Records'}
                </span>
                <span className="hh-hover-fade text-[11px] font-mono text-zinc-500 hidden sm:inline">
                  · {bn ? 'বিস্তারিত ও ইনভয়েসের জন্য সারিতে ক্লিক করুন' : 'Click row for dossier & invoice'}
                </span>
              </div>
              <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
                {filtered.length.toLocaleString()} {bn ? 'টি' : 'orders'}
              </span>
            </div>
            <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-[#08080e] border-b border-white/[0.09]">
                  <tr className="text-[11px] font-mono text-zinc-400">
                    <th className="py-2.5 px-3 w-8">
                      <button
                        type="button"
                        onClick={toggleSelectAll}
                        aria-label="Select page orders"
                        className="text-zinc-400 hover:text-white cursor-pointer"
                      >
                        {selectedIds.length > 0 && selectedIds.length === pageItems.length ? (
                          <CheckSquare className="w-3.5 h-3.5 text-[#facc15]" />
                        ) : (
                          <Square className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </th>
                    <th className="py-2.5 px-3">Order</th>
                    <th className="py-2.5 px-3">Customer / Contact</th>
                    <th className="py-2.5 px-3">Source / Payment</th>
                    <th className="py-2.5 px-3">SKUs</th>
                    <th className="py-2.5 px-3">Status / Fulfillment</th>
                    {visibleCustomCols.map((col) => (
                      <th key={col} className="py-2.5 px-3 text-[#facc15] whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                    <th className="py-2.5 px-3 text-right">Total</th>
                    <th className="py-2.5 px-4 text-right">Docs</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-xs">
                  {pageItems.map((o) => {
                    const checked = selectedIds.includes(o.id);
                    return (
                      <tr
                        key={o.id}
                        onClick={() => setActiveOrder(o)}
                        className="group hh-row-interactive hover:bg-white/[0.035] cursor-pointer"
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
                          <div className="text-[10px] text-zinc-500">{o.createdAt || '—'}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-white">
                            {o.company || o.customerName || '—'}
                          </div>
                          <div className="text-[11px] font-mono text-zinc-500 max-w-[230px] truncate">
                            {[o.customerPhone, o.customerEmail, o.destination !== '—' ? o.destination : '']
                              .filter(Boolean)
                              .join(' · ') || '—'}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                          <div className="text-[#facc15] text-[11px] font-bold">
                            {o.source || o.channel || '—'}
                          </div>
                          <div className="text-[10px] text-zinc-400 max-w-[170px] truncate">
                            {[o.paymentMethod, o.paymentStatus].filter(Boolean).join(' · ') || '—'}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-zinc-300 max-w-[200px] truncate">
                          {o.skuSummary || '—'}
                        </td>
                        <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                          <div className={`font-semibold ${badgeClass(o.status)}`}>{o.status}</div>
                          <div className="text-[10px] text-zinc-500">
                            {o.fulfillmentStatus || '—'}
                          </div>
                        </td>
                        {visibleCustomCols.map((col) => (
                          <td
                            key={col}
                            className="py-2.5 px-3 font-mono text-[11px] text-zinc-300 whitespace-nowrap max-w-[180px] truncate"
                          >
                            {o.customFields?.[col] || '—'}
                          </td>
                        ))}
                        <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-white whitespace-nowrap">
                          {o.totalDisplay}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setActiveOrder(o)}
                              title="Inspect Order Dossier"
                              aria-label="Inspect order"
                              className="w-7 h-7 rounded bg-[#050507] border border-white/15 flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setRevTarget({ id: o.id, title: o.orderNumber })}
                              title="Revisions"
                              aria-label="Order revisions"
                              className="w-7 h-7 rounded bg-[#050507] border border-white/15 flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
                            >
                              <History className="w-3.5 h-3.5" />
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

            {/* Pagination Footer */}
            <div className="px-4 py-2.5 bg-[#08080e] border-t border-white/[0.09] flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-zinc-400">
              <span className="tabular-nums">
                Showing {filtered.length === 0 ? 0 : (page - 1) * pageSize + 1}–
                {Math.min(page * pageSize, filtered.length)} of {filtered.length.toLocaleString()}
              </span>
              <div className="flex items-center gap-2">
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  aria-label="Rows per page"
                  className="h-7 px-2 rounded bg-[#101018] border border-white/15 text-[11px] text-zinc-200 outline-none"
                >
                  <option value={25}>25 / page</option>
                  <option value={50}>50 / page</option>
                  <option value={100}>100 / page</option>
                  <option value={250}>250 / page</option>
                </select>
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  aria-label="Previous page"
                  className="w-7 h-7 rounded bg-[#101018] border border-white/15 flex items-center justify-center text-zinc-300 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="tabular-nums text-[11px]">
                  {page} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  aria-label="Next page"
                  className="w-7 h-7 rounded bg-[#101018] border border-white/15 flex items-center justify-center text-zinc-300 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Order Detail Drawer */}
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
                    {currentActiveOrder.source || currentActiveOrder.channel || '—'} ·{' '}
                    {currentActiveOrder.createdAt || '—'}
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
                  <div className="text-[10px] font-mono text-zinc-500">
                    CUSTOMER ({currentActiveOrder.customerId || '—'})
                  </div>
                  <div className="font-bold text-white">
                    {currentActiveOrder.company || currentActiveOrder.customerName || '—'}
                  </div>
                  <div className="font-mono text-zinc-400">
                    {currentActiveOrder.customerPhone || '—'}
                  </div>
                  <div className="font-mono text-zinc-400">
                    {currentActiveOrder.customerEmail || '—'}
                  </div>
                  <div className="text-zinc-300 pt-0.5">
                    {currentActiveOrder.customerAddress || currentActiveOrder.destination || '—'}
                  </div>
                </div>
                <div className="p-3 rounded bg-[#050507] border border-white/10 space-y-1">
                  <div className="text-[10px] font-mono text-zinc-500">
                    PAYMENT &amp; DISPATCH
                  </div>
                  <div className="font-bold text-[#facc15]">
                    {currentActiveOrder.paymentMethod || '—'} ·{' '}
                    {currentActiveOrder.paymentStatus || '—'}
                  </div>
                  <div className="text-zinc-300 font-mono">
                    Fulfillment: {currentActiveOrder.fulfillmentStatus || '—'}
                  </div>
                  <div className="text-zinc-400 font-mono">
                    Courier: {currentActiveOrder.courier || '—'}
                  </div>
                  <div className="text-zinc-400 font-mono">
                    Tracking: {currentActiveOrder.trackingNumber || '—'}
                  </div>
                </div>
              </div>

              {/* Financial Breakdown from Codebase Record */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                <div className="p-2.5 rounded bg-[#050507] border border-white/10">
                  <div className="text-[10px] text-zinc-500">SUBTOTAL</div>
                  <div className="font-bold mt-0.5">
                    {currentActiveOrder.subtotalBdt != null
                      ? `৳${currentActiveOrder.subtotalBdt.toLocaleString()}`
                      : '—'}
                  </div>
                </div>
                <div className="p-2.5 rounded bg-[#050507] border border-white/10">
                  <div className="text-[10px] text-zinc-500">SHIPPING</div>
                  <div className="font-bold mt-0.5">
                    {currentActiveOrder.shippingBdt != null
                      ? `৳${currentActiveOrder.shippingBdt.toLocaleString()}`
                      : '—'}
                  </div>
                </div>
                <div className="p-2.5 rounded bg-[#050507] border border-white/10">
                  <div className="text-[10px] text-zinc-500">PAID</div>
                  <div className="font-bold text-[#10b981] mt-0.5">
                    {currentActiveOrder.paidAmountBdt != null
                      ? `৳${currentActiveOrder.paidAmountBdt.toLocaleString()}`
                      : '—'}
                  </div>
                </div>
                <div className="p-2.5 rounded bg-[#050507] border border-white/10">
                  <div className="text-[10px] text-zinc-500">DUE</div>
                  <div className="font-bold text-[#facc15] mt-0.5">
                    {currentActiveOrder.dueAmountBdt != null
                      ? `৳${currentActiveOrder.dueAmountBdt.toLocaleString()}`
                      : '—'}
                  </div>
                </div>
              </div>

              {currentActiveOrder.notes && (
                <div className="p-3 rounded bg-[#050507] border border-white/10 text-xs">
                  <div className="text-[10px] font-mono text-zinc-500 mb-1">ORDER NOTES</div>
                  <div className="text-zinc-300">{currentActiveOrder.notes}</div>
                </div>
              )}

              {currentActiveOrder.customFields &&
                Object.keys(currentActiveOrder.customFields).length > 0 && (
                  <div className="p-3 rounded bg-[#050507] border border-white/10 divide-y divide-white/5 text-xs font-mono">
                    {Object.entries(currentActiveOrder.customFields).map(([k, v]) => (
                      <div key={k} className="py-1 flex items-center justify-between gap-2">
                        <span className="text-zinc-400 truncate">{k}</span>
                        <span className="text-zinc-200 truncate max-w-[220px]">{v || '—'}</span>
                      </div>
                    ))}
                  </div>
                )}

              {/* Line Items */}
              <div className="rounded-lg border border-white/10 bg-[#050507] overflow-hidden">
                <div className="px-3 py-2 border-b border-white/10 text-[10px] font-mono text-zinc-400">
                  LINE ITEMS ({currentActiveOrder.lineItems.length})
                </div>
                <div className="divide-y divide-white/5 text-xs">
                  {currentActiveOrder.lineItems.map((li, idx) => (
                    <div key={`${li.sku}-${idx}`} className="p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-white truncate">{li.title || '—'}</div>
                        <div className="text-[11px] font-mono text-zinc-400">
                          {li.sku || '—'} · {li.qty} pcs · ৳{li.unitPriceBdt.toLocaleString()}
                        </div>
                      </div>
                      <div className="font-mono font-bold text-white tabular-nums shrink-0">
                        ৳{(li.qty * li.unitPriceBdt).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {currentActiveOrder.timeline && currentActiveOrder.timeline.length > 0 && (
                <div className="rounded-lg border border-white/10 bg-[#050507] overflow-hidden">
                  <div className="px-3 py-2 border-b border-white/10 text-[10px] font-mono text-zinc-400">
                    ORDER TIMELINE ({currentActiveOrder.timeline.length})
                  </div>
                  <div className="divide-y divide-white/5 text-xs">
                    {currentActiveOrder.timeline.map((ev, idx) => (
                      <div key={idx} className="p-2.5 flex items-center justify-between gap-2">
                        <div className="text-zinc-200">{ev.event || '—'}</div>
                        <div className="text-[10px] font-mono text-zinc-500 shrink-0">
                          {[ev.by, ev.at ? ev.at.slice(0, 10) : ''].filter(Boolean).join(' · ') || '—'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="text-[10px] font-mono text-zinc-500 uppercase">ORDER STATUS</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {editableStatuses.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => updateVaultOrdersStatus([currentActiveOrder.id], st)}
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
              <button
                type="button"
                onClick={() => {
                  setActiveOrder(null);
                  dispatch({ type: 'SET_NAV', payload: { nav: 'POS' } });
                }}
                className="w-full h-9 px-3 rounded bg-[#0d0d16] hover:bg-[#141422] border border-[#facc15]/40 text-[#facc15] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Truck className="w-3.5 h-3.5" />
                <span>
                  {bn
                    ? 'Steadfast / Pathao / RedX / DHL / FedEx বুকিং'
                    : 'Book Courier (Steadfast / Pathao / RedX / DHL / FedEx)'}
                </span>
              </button>
              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRevTarget({ id: currentActiveOrder.id, title: currentActiveOrder.orderNumber })}
                  className="h-9 px-3 rounded bg-[#0d0d16] border border-white/15 text-zinc-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <History className="w-3.5 h-3.5 text-[#facc15]" />
                  <span>{bn ? 'রিভিশন' : 'Revisions'}</span>
                </button>
                {currentActiveOrder.archived ? (
                  <button
                    type="button"
                    onClick={() => {
                      restoreVaultOrder(currentActiveOrder.id);
                      setActiveOrder(null);
                    }}
                    className="h-9 px-3 rounded bg-[#0d0d16] border border-[#10b981]/40 text-[#10b981] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{bn ? 'রিস্টোর' : 'Restore Order'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      archiveVaultOrder(currentActiveOrder.id);
                      setActiveOrder(null);
                    }}
                    className="h-9 px-3 rounded bg-[#0d0d16] border border-white/15 text-zinc-300 hover:text-[#e11d48] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>{bn ? 'সফট আর্কাইভ' : 'Archive Order'}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 flex justify-between text-[10px] font-mono text-zinc-500">
              <span>HANDS &amp; HEAD · {currentActiveOrder.branchId}</span>
              <span>৳{currentActiveOrder.totalBdt.toLocaleString()}</span>
            </div>
          </div>
        </div>
      )}

      {newOrderOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setNewOrderOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              if (!ordCustomerName.trim() || !ordSku.trim()) return;
              const created = createVaultOrder({
                customerName: ordCustomerName,
                customerEmail: ordCustomerEmail || null,
                sku: ordSku,
                qty: ordQty,
                unitPriceBdt: ordUnitPrice,
                branchId: ordBranch,
                destination: ordDestination,
              });
              setNewOrderOpen(false);
              setOrdCustomerName('');
              setOrdCustomerEmail('');
              setActiveOrder(created);
              dispatch({
                type: 'SET_TOAST',
                payload: `Order ${created.orderNumber} synced across CRM & Branch Stock`,
              });
            }}
            className="w-full max-w-md rounded-xl bg-[#08080e] border border-white/[0.09] p-5 space-y-3 text-white shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.09]">
              <span className="text-sm font-bold">{bn ? 'নতুন অর্ডার তৈরি করুন' : 'Create Synced Order'}</span>
              <button type="button" onClick={() => setNewOrderOpen(false)} className="text-zinc-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              value={ordCustomerName}
              onChange={(e) => setOrdCustomerName(e.target.value)}
              placeholder={bn ? 'গ্রাহকের নাম *' : 'Customer Name *'}
              className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 outline-none"
            />
            <input
              type="email"
              value={ordCustomerEmail}
              onChange={(e) => setOrdCustomerEmail(e.target.value)}
              placeholder="Email (matches existing CRM profile)"
              className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 outline-none"
            />
            <select
              value={ordSku}
              onChange={(e) => {
                const val = e.target.value;
                setOrdSku(val);
                const found = vault.products.find((p) => p.sku === val);
                if (found) setOrdUnitPrice(found.priceBdt);
              }}
              className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 font-mono outline-none"
            >
              <option value="">Select SKU *</option>
              {vault.products
                .filter((p) => !p.archived)
                .map((p) => (
                  <option key={p.id} value={p.sku}>
                    {p.sku} · {p.title} (৳{p.priceBdt.toLocaleString()})
                  </option>
                ))}
            </select>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                min={1}
                value={ordQty}
                onChange={(e) => setOrdQty(Number(e.target.value))}
                placeholder="Qty"
                className="h-9 px-3 rounded bg-[#06060b] border border-white/15 font-mono outline-none"
              />
              <input
                type="number"
                min={0}
                value={ordUnitPrice}
                onChange={(e) => setOrdUnitPrice(Number(e.target.value))}
                placeholder="Unit BDT"
                className="h-9 px-3 rounded bg-[#06060b] border border-white/15 font-mono outline-none"
              />
              <select
                value={ordBranch}
                onChange={(e) => setOrdBranch(e.target.value as Exclude<BranchId, 'ALL'>)}
                className="h-9 px-2 rounded bg-[#06060b] border border-white/15 font-mono outline-none"
              >
                <option value="BD_D2C">BD_D2C</option>
                <option value="EU_WHOLESALE">GLOBAL_B2B</option>
                <option value="JP_EXPORT">JAPAN_EXPORT</option>
              </select>
            </div>
            <input
              type="text"
              value={ordDestination}
              onChange={(e) => setOrdDestination(e.target.value)}
              placeholder="Destination"
              className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 outline-none"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setNewOrderOpen(false)} className="h-8 px-3 rounded bg-[#0d0d16] border border-white/[0.09] text-zinc-300 cursor-pointer">
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
              <button type="submit" className="h-8 px-4 rounded bg-[#e11d48] text-white font-bold cursor-pointer">
                {bn ? 'অর্ডার সংরক্ষণ' : 'Create & Sync'}
              </button>
            </div>
          </form>
        </div>
      )}

      {revTarget && (
        <RevisionsDrawer
          open={Boolean(revTarget)}
          collection="orders"
          docId={revTarget.id}
          title={revTarget.title}
          onClose={() => setRevTarget(null)}
        />
      )}

      <BulkCsvImportModal
        open={importOpen}
        defaultEntity="orders"
        defaultPipeline={importPipeline}
        onClose={() => setImportOpen(false)}
      />
    </div>
  );
};
