import React, { useEffect, useState } from 'react';
import { ReceiptText, LayoutGrid, Table, Edit3, FileText, PackageCheck, X } from 'lucide-react';
import { CockpitCommandStrip } from '../CockpitCommandStrip';
import { HoverDetailCard } from '../HoverDetailCard';
import { Orders } from '../../BuyerDashboard/Orders';
import { OrderRecord, saveOrder } from '../../../lib/persistence';

export interface OrdersCockpitViewProps {
  orders: OrderRecord[];
  subTab?: string;
  onSelectOrderDrawer?: (order: OrderRecord) => void;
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
  subTab = 'CARDS',
  onSelectOrderDrawer,
}) => {
  const [viewMode, setViewMode] = useState<'cards' | 'full'>(subTab === 'FULL_LEDGER' ? 'full' : 'cards');
  const [editOrder, setEditOrder] = useState<OrderRecord | null>(null);
  const [docModal, setDocModal] = useState<{ type: 'INVOICE' | 'PACKING SLIP'; order: OrderRecord } | null>(null);

  useEffect(() => {
    if (subTab === 'FULL_LEDGER') setViewMode('full');
    else if (subTab === 'CARDS') setViewMode('cards');
  }, [subTab]);

  const patchOrderStatus = async (order: OrderRecord, status: string, fulfillmentStatus: string) => {
    await saveOrder({ ...order, status, fulfillmentStatus, updatedAt: new Date().toISOString() });
    setEditOrder(null);
  };

  return (
    <div className="flex flex-col min-h-full bg-[#0a0a0a] text-zinc-100">
      <CockpitCommandStrip
        icon={<ReceiptText className="w-4 h-4 text-[#10b981]" />}
        title="BUYER ORDERS & LEDGER"
        countText={`${orders.length} ORDERS`}
        accent="lime"
        viewSwitchers={[
          { id: 'cards', label: 'Compact Telemetry Cards', icon: <LayoutGrid className="w-3.5 h-3.5" />, active: viewMode === 'cards', onClick: () => setViewMode('cards') },
          { id: 'full', label: 'Full Settlement Ledger', icon: <Table className="w-3.5 h-3.5" />, active: viewMode === 'full', onClick: () => setViewMode('full') },
        ]}
        primaryAction={{
          label: viewMode === 'cards' ? 'FULL LEDGER' : 'HOVER CARDS',
          tone: 'neutral',
          onClick: () => setViewMode((v) => (v === 'cards' ? 'full' : 'cards')),
        }}
      />

      {viewMode === 'full' ? (
        <div className="p-3 sm:p-5 pb-24 max-w-[1600px] w-full mx-auto">
          <Orders />
        </div>
      ) : (
        <div className="p-3 sm:p-5 pb-24 max-w-[1600px] w-full mx-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {orders.map((ord) => {
              const snap = (ord.customerSnapshot || {}) as Record<string, unknown>;
              const lineItems = Array.isArray(ord.lineItems) ? (ord.lineItems as OrderLineItemLike[]) : [];
              const buyerName = String(ord.customerName || snap.name || 'Walk-in Buyer');
              const itemCount = lineItems.length > 0 ? lineItems.reduce((s, li) => s + Number(li.quantity || 1), 0) : 1;
              const isPaid = String(ord.paymentStatus || '').toLowerCase() === 'paid';
              const lineSummary =
                lineItems.length > 0
                  ? lineItems.map((li) => `${li.sku || li.title || 'SKU'}${li.variantTitle ? ` · ${li.variantTitle}` : ''} (x${li.quantity || 1})`).join(', ')
                  : String(ord.t || 'Leather Goods');

              return (
                <HoverDetailCard
                  key={ord.id || ord.orderNumber}
                  aspect="compact"
                  accent={isPaid ? 'lime' : 'crimson'}
                  statusDot={isPaid ? 'lime' : 'amber'}
                  onCardClick={onSelectOrderDrawer ? () => onSelectOrderDrawer(ord) : undefined}
                  emblem={
                    <div className="flex flex-col items-center justify-center px-3 text-center">
                      <span className="font-mono text-xs font-bold text-zinc-400">{String(ord.orderNumber || ord.id)}</span>
                      <span className="font-mono text-lg font-black text-white tabular-nums mt-0.5">
                        ৳{Number(ord.total || 0).toLocaleString()}
                      </span>
                    </div>
                  }
                  topRightBadge={
                    <span className={`px-1.5 py-0.5 border font-mono text-[9px] uppercase ${isPaid ? 'border-[#10b981]/50 text-[#10b981]' : 'border-amber-400/50 text-amber-300'}`}>
                      {String(ord.paymentStatus || 'pending').toUpperCase()}
                    </span>
                  }
                  layer1Title={buyerName}
                  layer1Metric={`৳${Number(ord.total || 0).toLocaleString()}`}
                  layer1MetricSub={`${itemCount} item${itemCount > 1 ? 's' : ''}`}
                  overlayTitle={`${String(ord.orderNumber || ord.id)} · ${buyerName}`}
                  overlaySubtitle={lineSummary}
                  specs={[
                    { label: 'Delivery', value: String(ord.fulfillmentStatus || 'unfulfilled').toUpperCase(), highlight: ord.fulfillmentStatus === 'fulfilled' },
                    { label: 'Payment', value: String(ord.paymentMethod || ord.paymentStatus || 'COD').toUpperCase() },
                    { label: 'City', value: String(snap.city || 'Dhaka') },
                  ]}
                  actions={[
                    { id: 'edit', label: 'Fulfill', icon: <Edit3 className="w-3 h-3" />, onClick: () => (onSelectOrderDrawer ? onSelectOrderDrawer(ord) : setEditOrder(ord)) },
                    { id: 'inv', label: 'Invoice', icon: <FileText className="w-3 h-3" />, tone: 'lime', onClick: () => setDocModal({ type: 'INVOICE', order: ord }) },
                    { id: 'slip', label: 'Packing Slip', icon: <PackageCheck className="w-3 h-3" />, tone: 'crimson', onClick: () => setDocModal({ type: 'PACKING SLIP', order: ord }) },
                  ]}
                />
              );
            })}
          </div>
        </div>
      )}

      {editOrder && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setEditOrder(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm bg-[#0a0a0a] border border-[#e11d48] p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#242424] pb-2">
              <span className="font-mono text-xs font-bold uppercase text-white">UPDATE ORDER · {String(editOrder.orderNumber || editOrder.id)}</span>
              <button type="button" onClick={() => setEditOrder(null)} className="text-zinc-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-1 gap-2">
              <button type="button" onClick={() => patchOrderStatus(editOrder, 'open', 'unfulfilled')} className="py-2 border border-[#242424] bg-[#121212] font-mono text-xs uppercase text-zinc-200 cursor-pointer">MARK PENDING / UNFULFILLED</button>
              <button type="button" onClick={() => patchOrderStatus(editOrder, 'cutting_authorized', 'cutting')} className="py-2 border border-amber-500/50 bg-amber-500/10 font-mono text-xs uppercase text-amber-300 cursor-pointer">AUTHORIZE CUTTING / DISPATCH</button>
              <button type="button" onClick={() => patchOrderStatus(editOrder, 'completed', 'fulfilled')} className="py-2 border border-[#10b981] bg-[#10b981] font-mono text-xs font-bold uppercase text-black cursor-pointer">MARK COMPLETED &amp; FULFILLED</button>
            </div>
          </div>
        </div>
      )}

      {docModal && (() => {
        const snap = (docModal.order.customerSnapshot || {}) as Record<string, unknown>;
        const items = Array.isArray(docModal.order.lineItems) ? (docModal.order.lineItems as OrderLineItemLike[]) : [];
        return (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setDocModal(null)}>
            <div onClick={(e) => e.stopPropagation()} className="w-full max-w-lg bg-[#0a0a0a] border border-[#10b981] p-5 space-y-3 font-mono text-xs">
              <div className="flex items-center justify-between border-b border-[#242424] pb-2">
                <span className="font-bold uppercase text-[#10b981]">HANDS &amp; HEAD · {docModal.type}</span>
                <button type="button" onClick={() => setDocModal(null)} className="text-zinc-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
              <div className="space-y-1 text-zinc-300">
                <div>ORDER: {String(docModal.order.orderNumber || docModal.order.id)}</div>
                <div>BUYER: {String(docModal.order.customerName || snap.name || 'Buyer')}</div>
                <div>ADDRESS: {String(snap.address || snap.city || 'Dhaka')}</div>
              </div>
              <div className="border border-[#242424] bg-[#121212] p-3 space-y-1">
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
