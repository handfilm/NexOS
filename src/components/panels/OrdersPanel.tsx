import React, { useMemo, useState } from 'react';
import { Check, Eye, Filter, Play, Search, Truck, X } from 'lucide-react';
import { tr, trChannel, trOrderStatus } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { AdminOrder, OrderExportChannel, OrderFulfillmentStatus } from '../../types/admin';
import { getShellTokens } from '../layout/themeTokens';

const STATUS_FILTERS: ('All' | OrderFulfillmentStatus)[] = [
  'All',
  'Unfulfilled',
  'In Production',
  'In Transit',
  'Fulfilled',
];

const CHANNEL_FILTERS: ('All' | OrderExportChannel)[] = [
  'All',
  'Dhaka D2C',
  'EU Wholesale',
  'Japan Export',
  'RAWx Drop',
];

export const OrdersPanel: React.FC = () => {
  const { state, dispatch } = useBuilderStore();
  const locale = state.locale;
  const t = getShellTokens(state.osVisualMode);
  const [statusFilter, setStatusFilter] = useState<'All' | OrderFulfillmentStatus>('All');
  const [channelFilter, setChannelFilter] = useState<'All' | OrderExportChannel>('All');
  const [query, setQuery] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const selectedOrder: AdminOrder | null =
    state.orders.find((o) => o.id === selectedOrderId) || null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.orders.filter((o) => {
      if (state.activeBranch !== 'ALL' && o.branchId !== state.activeBranch) return false;
      if (statusFilter !== 'All' && o.fulfillmentStatus !== statusFilter) return false;
      if (channelFilter !== 'All' && o.channel !== channelFilter) return false;
      if (
        q &&
        !o.orderNumber.toLowerCase().includes(q) &&
        !o.customerName.toLowerCase().includes(q) &&
        !(o.company || '').toLowerCase().includes(q) &&
        !o.skuSummary.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.orders, state.activeBranch, statusFilter, channelFilter, query]);

  const nextStatus = (current: OrderFulfillmentStatus): OrderFulfillmentStatus => {
    if (current === 'Unfulfilled') return 'In Production';
    if (current === 'In Production') return 'In Transit';
    if (current === 'In Transit') return 'Fulfilled';
    return 'Unfulfilled';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className={`text-xl font-bold tracking-tight ${t.textPrimary}`}>{tr(locale, 'ordersTitle')}</h1>
          <div className={`text-xs font-mono mt-0.5 ${t.textMuted}`}>
            {filtered.length} {tr(locale, 'ordersSubtitle')}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className={`flex items-center gap-2 px-3 h-9 rounded-md border ${t.inputBg}`}>
            <Search className="w-3.5 h-3.5 text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr(locale, 'filterOrdersPlaceholder')}
              className="bg-transparent text-xs outline-none w-44"
            />
          </div>
        </div>
      </div>

      {/* Filter Bars */}
      <div className={`p-3 rounded-lg border ${t.border} ${t.surfaceBg} flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex flex-wrap items-center gap-1">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-2.5 py-1.5 rounded text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                statusFilter === st ? 'bg-[#e11d48] text-white' : `${t.textSecondary} ${t.rowHover}`
              }`}
            >
              {trOrderStatus(locale, st)}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <Filter className={`w-3.5 h-3.5 ${t.textMuted}`} />
          {CHANNEL_FILTERS.map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setChannelFilter(ch)}
              className={`px-2 py-1 rounded text-[11px] font-mono cursor-pointer whitespace-nowrap transition-colors ${
                channelFilter === ch ? 'bg-[#facc15] text-[#050507] font-bold' : `${t.textMuted} ${t.rowHover}`
              }`}
            >
              {trChannel(locale, ch)}
            </button>
          ))}
        </div>
      </div>

      {/* Queue Table */}
      <div className={`rounded-lg border ${t.border} ${t.surfaceBg} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className={`border-b ${t.border} text-[11px] font-mono ${t.textMuted}`}>
                <th className="py-2.5 px-4">{tr(locale, 'thOrder')}</th>
                <th className="py-2.5 px-3">{tr(locale, 'thBuyerDest')}</th>
                <th className="py-2.5 px-3">{tr(locale, 'thChannel')}</th>
                <th className="py-2.5 px-3">{tr(locale, 'thSkus')}</th>
                <th className="py-2.5 px-3">{tr(locale, 'thPayment')}</th>
                <th className="py-2.5 px-3">{tr(locale, 'thFulfillment')}</th>
                <th className="py-2.5 px-3 text-right">{tr(locale, 'thTotal')}</th>
                <th className="py-2.5 px-4 text-right">{tr(locale, 'thAction')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-xs">
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className={`py-8 text-center ${t.textMuted}`}>
                    {tr(locale, 'noOrdersMatch')}
                  </td>
                </tr>
              )}
              {filtered.map((o) => (
                <tr
                  key={o.id}
                  onClick={() => setSelectedOrderId(o.id)}
                  className={`group ${t.rowHover} transition-colors cursor-pointer`}
                >
                  <td className={`py-3 px-4 font-mono font-bold whitespace-nowrap ${t.textPrimary}`}>
                    {o.orderNumber}
                    <div className={`text-[10px] font-normal ${t.textMuted}`}>{o.createdAt}</div>
                  </td>
                  <td className="py-3 px-3">
                    <div className={`font-semibold ${t.textPrimary}`}>{o.company || o.customerName}</div>
                    <div className={`text-[11px] ${t.textMuted}`}>{o.destination}</div>
                  </td>
                  <td className={`py-3 px-3 font-mono whitespace-nowrap ${t.textSecondary}`}>
                    {trChannel(locale, o.channel)}
                  </td>
                  <td className={`py-3 px-3 font-mono ${t.textSecondary}`}>
                    {o.skuSummary}
                  </td>
                  <td className={`py-3 px-3 font-mono whitespace-nowrap ${t.textSecondary}`}>
                    {o.paymentStatus}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span
                      className={`text-xs font-mono font-semibold ${
                        o.fulfillmentStatus === 'Fulfilled'
                          ? 'text-[#10b981]'
                          : o.fulfillmentStatus === 'In Transit'
                            ? 'text-[#38bdf8]'
                            : o.fulfillmentStatus === 'In Production'
                              ? 'text-[#facc15]'
                              : 'text-[#e11d48]'
                      }`}
                    >
                      {trOrderStatus(locale, o.fulfillmentStatus)}
                    </span>
                  </td>
                  <td className={`py-3 px-3 text-right font-mono font-bold tabular-nums whitespace-nowrap ${t.textPrimary}`}>
                    {o.totalDisplay}
                  </td>
                  <td
                    onClick={(e) => e.stopPropagation()}
                    className="py-3 px-4 text-right whitespace-nowrap"
                  >
                    <div className="inline-flex items-center gap-1 opacity-75 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => setSelectedOrderId(o.id)}
                        title={tr(locale, 'orderDrawerTitle')}
                        aria-label={tr(locale, 'orderDrawerTitle')}
                        className="w-7 h-7 rounded border border-white/15 flex items-center justify-center hover:bg-white/10 cursor-pointer transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          dispatch({
                            type: 'UPDATE_ORDER_STATUS',
                            payload: { id: o.id, status: nextStatus(o.fulfillmentStatus) },
                          })
                        }
                        title={`${tr(locale, 'advanceTo')} ${trOrderStatus(locale, nextStatus(o.fulfillmentStatus))}`}
                        aria-label="Advance fulfillment stage"
                        className="w-7 h-7 rounded border border-white/15 flex items-center justify-center hover:bg-[#e11d48] hover:text-white hover:border-[#e11d48] cursor-pointer transition-colors"
                      >
                        {o.fulfillmentStatus === 'In Transit' ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : o.fulfillmentStatus === 'In Production' ? (
                          <Truck className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Detail Drawer */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex justify-end"
          onClick={() => setSelectedOrderId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-[#09090e] border-l border-white/15 text-white p-5 flex flex-col justify-between overflow-y-auto shadow-2xl"
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div>
                  <div className="text-[10px] font-mono text-[#facc15] uppercase">
                    {tr(locale, 'orderDrawerTitle')}
                  </div>
                  <div className="text-lg font-mono font-bold">{selectedOrder.orderNumber}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedOrderId(null)}
                  title="Close"
                  aria-label="Close order drawer"
                  className="w-8 h-8 rounded bg-[#050507] border border-white/15 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="p-3 rounded bg-[#050507] border border-white/10 space-y-1">
                  <div className="text-[10px] font-mono text-zinc-500">{tr(locale, 'thBuyerDest')}</div>
                  <div className="font-bold text-sm">{selectedOrder.company || selectedOrder.customerName}</div>
                  <div className="text-zinc-400">{selectedOrder.destination}</div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 rounded bg-[#050507] border border-white/10">
                    <div className="text-[10px] font-mono text-zinc-500">{tr(locale, 'thChannel')}</div>
                    <div className="font-semibold mt-0.5">{trChannel(locale, selectedOrder.channel)}</div>
                  </div>
                  <div className="p-3 rounded bg-[#050507] border border-white/10">
                    <div className="text-[10px] font-mono text-zinc-500">{tr(locale, 'thTotal')}</div>
                    <div className="font-mono font-bold text-[#facc15] tabular-nums mt-0.5">
                      {selectedOrder.totalDisplay}
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded bg-[#050507] border border-white/10 space-y-1">
                  <div className="text-[10px] font-mono text-zinc-500">{tr(locale, 'thSkus')}</div>
                  <div className="font-mono text-zinc-200">{selectedOrder.skuSummary}</div>
                  <div className="text-[11px] font-mono text-zinc-400 pt-1">
                    {tr(locale, 'thPayment')}: {selectedOrder.paymentStatus} · {selectedOrder.createdAt}
                  </div>
                </div>

                <div className="space-y-2 pt-2">
                  <div className="text-[10px] font-mono text-zinc-500 uppercase">
                    {tr(locale, 'thFulfillment')}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['Unfulfilled', 'In Production', 'In Transit', 'Fulfilled'] as OrderFulfillmentStatus[]).map(
                      (stage) => (
                        <button
                          key={stage}
                          type="button"
                          onClick={() =>
                            dispatch({
                              type: 'UPDATE_ORDER_STATUS',
                              payload: { id: selectedOrder.id, status: stage },
                            })
                          }
                          className={`py-2 px-2.5 rounded border text-xs font-semibold cursor-pointer transition-colors ${
                            selectedOrder.fulfillmentStatus === stage
                              ? 'bg-[#e11d48] border-[#e11d48] text-white'
                              : 'bg-[#050507] border-white/10 text-zinc-400 hover:text-white'
                          }`}
                        >
                          {trOrderStatus(locale, stage)}
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 flex items-center justify-between text-[10px] font-mono text-zinc-500">
              <span>HANDS &amp; HEAD · {selectedOrder.branchId}</span>
              <span>৳{selectedOrder.totalBdt.toLocaleString()}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
