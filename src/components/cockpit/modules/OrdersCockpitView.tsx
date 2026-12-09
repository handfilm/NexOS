import React, { useEffect, useState } from 'react';
import { ReceiptText, Table, Edit3, FileText, PackageCheck, X, ClipboardList } from 'lucide-react';
import { CockpitCommandStrip } from '../CockpitCommandStrip';
import { Orders } from '../../BuyerDashboard/Orders';
import { OrderRecord, saveOrder } from '../../../lib/persistence';

export interface OrdersCockpitViewProps {
  orders: OrderRecord[];
  subTab?: string;
  onSelectOrderDrawer?: (order: OrderRecord, initialTab?: 'actions' | 'proforma') => void;
}

interface OrderLineItemLike {
  sku?: string;
  title?: string;
  variantTitle?: string;
  quantity?: number;
  price?: number;
  total?: number;
}

export const OrdersCockpitView: React.FC<OrdersCockpitViewProps> = ({
  orders,
  subTab = 'TABLE',
  onSelectOrderDrawer,
}) => {
  const [viewMode, setViewMode] = useState<'table' | 'full'>(subTab === 'FULL_LEDGER' ? 'full' : 'table');
  const [editOrder, setEditOrder] = useState<OrderRecord | null>(null);
  const [docModal, setDocModal] = useState<{ type: 'INVOICE' | 'PACKING SLIP'; order: OrderRecord } | null>(null);

  useEffect(() => {
    if (subTab === 'FULL_LEDGER') setViewMode('full');
    else setViewMode('table');
  }, [subTab]);

  const patchOrderStatus = async (order: OrderRecord, status: string, fulfillmentStatus: string) => {
    await saveOrder({ ...order, status, fulfillmentStatus, updatedAt: new Date().toISOString() });
    setEditOrder(null);
  };

  return (
    <div className="flex flex-col min-h-full bg-[#0a0a0a] text-zinc-100 font-mono">
      <CockpitCommandStrip
        icon={<ReceiptText className="w-4 h-4 text-[#10b981]" />}
        title="ORDERS"
        countText={`${orders.length}`}
        accent="lime"
        viewSwitchers={[
          { id: 'table', label: 'Table', icon: <Table className="w-3.5 h-3.5" />, active: viewMode === 'table', onClick: () => setViewMode('table') },
          { id: 'full', label: 'Ledger', icon: <ReceiptText className="w-3.5 h-3.5" />, active: viewMode === 'full', onClick: () => setViewMode('full') },
        ]}
        primaryAction={{
          label: viewMode === 'table' ? 'LEDGER' : 'TABLE',
          tone: 'neutral',
          onClick: () => setViewMode((v) => (v === 'table' ? 'full' : 'table')),
        }}
      />

      {viewMode === 'full' ? (
        <div className="p-3 sm:p-5 pb-24 max-w-[1600px] w-full mx-auto">
          <Orders />
        </div>
      ) : (
        <div className="p-3 sm:p-4 pb-24 max-w-[1600px] w-full mx-auto">
          <div className="border border-[#242424] bg-[#111316] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#242424] bg-[#0a0a0a] text-[10px] text-zinc-400 uppercase">
                  <th className="p-2.5">Order</th>
                  <th className="p-2.5">Buyer</th>
                  <th className="p-2.5">Items</th>
                  <th className="p-2.5">Pay</th>
                  <th className="p-2.5">Stage</th>
                  <th className="p-2.5 text-right">Total</th>
                  <th className="p-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((ord) => {
                  const snap = (ord.customerSnapshot || {}) as Record<string, unknown>;
                  const lineItems = Array.isArray(ord.lineItems) ? (ord.lineItems as OrderLineItemLike[]) : [];
                  const buyerName = String(ord.customerName || snap.name || 'Walk-in Buyer');
                  const itemCount = lineItems.length > 0 ? lineItems.reduce((s, li) => s + Number(li.quantity || 1), 0) : 1;
                  const isPaid = String(ord.paymentStatus || '').toLowerCase() === 'paid';
                  const lineSummary =
                    lineItems.length > 0
                      ? lineItems.map((li) => `${li.sku || li.title || 'SKU'} ×${li.quantity || 1}`).join(', ')
                      : String(ord.t || 'Leather Goods');

                  return (
                    <tr
                      key={ord.id || ord.orderNumber}
                      onClick={() => onSelectOrderDrawer?.(ord, 'actions')}
                      className="border-b border-[#242424] hover:bg-[#16191e] cursor-pointer"
                    >
                      <td className="p-2.5 font-bold text-white whitespace-nowrap">{String(ord.orderNumber || ord.id)}</td>
                      <td className="p-2.5">
                        <div className="text-zinc-100 font-bold truncate max-w-[180px]">{buyerName}</div>
                        <div className="text-[10px] text-zinc-400">{String(snap.city || 'Dhaka')}</div>
                      </td>
                      <td className="p-2.5 text-zinc-300 truncate max-w-[200px]">
                        {itemCount}× · {lineSummary}
                      </td>
                      <td className="p-2.5 whitespace-nowrap">
                        <span className={`text-[10px] font-bold uppercase ${isPaid ? 'text-[#10b981]' : 'text-[#eab308]'}`}>
                          {String(ord.paymentStatus || 'pending')}
                        </span>
                      </td>
                      <td className="p-2.5 text-[10px] uppercase text-zinc-300 whitespace-nowrap">
                        {String(ord.fulfillmentStatus || 'unfulfilled')}
                      </td>
                      <td className="p-2.5 text-right font-bold text-[#10b981] tabular-nums whitespace-nowrap">
                        ৳{Number(ord.total || 0).toLocaleString()}
                      </td>
                      <td className="p-2.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title="Invoice"
                            aria-label="Invoice"
                            onClick={() => setDocModal({ type: 'INVOICE', order: ord })}
                            className="w-7 h-7 inline-flex items-center justify-center bg-[#10b981] text-black cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Packing Slip"
                            aria-label="Packing Slip"
                            onClick={() => setDocModal({ type: 'PACKING SLIP', order: ord })}
                            className="w-7 h-7 inline-flex items-center justify-center border border-[#e11d48]/50 bg-[#0a0a0a] text-[#e11d48] cursor-pointer"
                          >
                            <PackageCheck className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Proforma Quote"
                            aria-label="Proforma Quote"
                            onClick={() => onSelectOrderDrawer?.(ord, 'proforma')}
                            className="w-7 h-7 inline-flex items-center justify-center border border-[#eab308]/50 bg-[#0a0a0a] text-[#eab308] cursor-pointer"
                          >
                            <ClipboardList className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Fulfill"
                            aria-label="Fulfill"
                            onClick={() => (onSelectOrderDrawer ? onSelectOrderDrawer(ord, 'actions') : setEditOrder(ord))}
                            className="w-7 h-7 inline-flex items-center justify-center border border-[#242424] bg-[#0a0a0a] text-zinc-200 hover:border-zinc-500 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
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
      )}

      {editOrder && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setEditOrder(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm bg-[#0a0a0a] border border-[#e11d48] p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#242424] pb-2">
              <span className="text-xs font-bold uppercase text-white">{String(editOrder.orderNumber || editOrder.id)}</span>
              <button type="button" onClick={() => setEditOrder(null)} className="text-zinc-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-1 gap-2">
              <button type="button" onClick={() => patchOrderStatus(editOrder, 'open', 'unfulfilled')} className="py-2 border border-[#242424] bg-[#111316] text-xs uppercase text-zinc-200 cursor-pointer">UNFULFILLED</button>
              <button type="button" onClick={() => patchOrderStatus(editOrder, 'cutting_authorized', 'cutting')} className="py-2 border border-[#eab308]/50 bg-[#eab308]/10 text-xs uppercase text-[#eab308] cursor-pointer">CUTTING / DISPATCH</button>
              <button type="button" onClick={() => patchOrderStatus(editOrder, 'completed', 'fulfilled')} className="py-2 border border-[#10b981] bg-[#10b981] text-xs font-bold uppercase text-black cursor-pointer">FULFILLED</button>
            </div>
          </div>
        </div>
      )}

      {docModal && (() => {
        const snap = (docModal.order.customerSnapshot || {}) as Record<string, unknown>;
        const items = Array.isArray(docModal.order.lineItems) ? (docModal.order.lineItems as OrderLineItemLike[]) : [];
        return (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setDocModal(null)}>
            <div onClick={(e) => e.stopPropagation()} className="w-full max-w-lg bg-[#0a0a0a] border border-[#10b981] p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-[#242424] pb-2">
                <span className="font-bold uppercase text-[#10b981]">HANDS &amp; HEAD · {docModal.type}</span>
                <button type="button" onClick={() => setDocModal(null)} className="text-zinc-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
              <div className="space-y-1 text-zinc-300">
                <div>ORDER: {String(docModal.order.orderNumber || docModal.order.id)}</div>
                <div>BUYER: {String(docModal.order.customerName || snap.name || 'Buyer')}</div>
                <div>ADDRESS: {String(snap.address || snap.city || 'Dhaka')}</div>
              </div>
              <div className="border border-[#242424] bg-[#111316] p-3 space-y-1">
                {items.map((li, i) => (
                  <div key={i} className="flex justify-between gap-2">
                    <span>{li.sku || 'SKU'} · {li.title || 'Item'} ({li.variantTitle || 'STD'}) x{li.quantity || 1}</span>
                    {docModal.type === 'INVOICE' && <span className="tabular-nums">৳{Number(li.total || li.price || 0).toLocaleString()}</span>}
                  </div>
                ))}
              </div>
              {docModal.type === 'INVOICE' && (
                <div className="flex justify-between font-bold text-white border-t border-[#242424] pt-2">
                  <span>TOTAL</span>
                  <span className="tabular-nums">৳{Number(docModal.order.total || 0).toLocaleString()}</span>
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
};
