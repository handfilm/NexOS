import React, { useMemo, useState } from 'react';
import { Check, Filter, Play, Search, Truck } from 'lucide-react';
import { useBuilderStore } from '../../store/builderStore';
import { OrderExportChannel, OrderFulfillmentStatus } from '../../types/admin';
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
  const t = getShellTokens(state.osVisualMode);
  const [statusFilter, setStatusFilter] = useState<'All' | OrderFulfillmentStatus>('All');
  const [channelFilter, setChannelFilter] = useState<'All' | OrderExportChannel>('All');
  const [query, setQuery] = useState('');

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
          <h1 className={`text-xl font-bold tracking-tight ${t.textPrimary}`}>Orders</h1>
          <div className={`text-xs font-mono mt-0.5 ${t.textMuted}`}>
            {filtered.length} records · D2C Dhaka COD &amp; B2B Export Queue
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className={`flex items-center gap-2 px-3 h-9 rounded-md border ${t.inputBg}`}>
            <Search className="w-3.5 h-3.5 text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter order # or buyer..."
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
              {st}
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
              {ch}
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
                <th className="py-2.5 px-4">Order</th>
                <th className="py-2.5 px-3">Buyer &amp; Destination</th>
                <th className="py-2.5 px-3">Channel</th>
                <th className="py-2.5 px-3">SKUs</th>
                <th className="py-2.5 px-3">Payment</th>
                <th className="py-2.5 px-3">Fulfillment</th>
                <th className="py-2.5 px-3 text-right">Total</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-xs">
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className={`py-8 text-center ${t.textMuted}`}>
                    No orders match active filters.
                  </td>
                </tr>
              )}
              {filtered.map((o) => (
                <tr key={o.id} className={`group ${t.rowHover} transition-colors`}>
                  <td className={`py-3 px-4 font-mono font-bold whitespace-nowrap ${t.textPrimary}`}>
                    {o.orderNumber}
                    <div className={`text-[10px] font-normal ${t.textMuted}`}>{o.createdAt}</div>
                  </td>
                  <td className="py-3 px-3">
                    <div className={`font-semibold ${t.textPrimary}`}>{o.company || o.customerName}</div>
                    <div className={`text-[11px] ${t.textMuted}`}>{o.destination}</div>
                  </td>
                  <td className={`py-3 px-3 font-mono whitespace-nowrap ${t.textSecondary}`}>
                    {o.channel}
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
                      {o.fulfillmentStatus}
                    </span>
                  </td>
                  <td className={`py-3 px-3 text-right font-mono font-bold tabular-nums whitespace-nowrap ${t.textPrimary}`}>
                    {o.totalDisplay}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1 opacity-75 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() =>
                          dispatch({
                            type: 'UPDATE_ORDER_STATUS',
                            payload: { id: o.id, status: nextStatus(o.fulfillmentStatus) },
                          })
                        }
                        title={`Advance to ${nextStatus(o.fulfillmentStatus)}`}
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
    </div>
  );
};
