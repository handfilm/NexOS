import React, { useEffect, useState } from 'react';
import {
  X,
  CreditCard,
  PackageCheck,
  RotateCcw,
  Truck,
  ShieldCheck,
  Send,
  AlertTriangle,
  Building2,
} from 'lucide-react';
import {
  AdminPersistedState,
  commitOrderInventory,
} from '../adminStateStore';
import {
  OrderRecord,
  createOrderTimelineEvent,
  mergeOrderTimelines,
  saveOrder,
} from '../../../lib/persistence';
import { CockpitDrawerPayload } from '../CockpitActionDrawer';

export interface OrderDetailDrawerProps {
  order: OrderRecord;
  adminState: AdminPersistedState;
  onUpdateAdminState: (updater: (prev: AdminPersistedState) => AdminPersistedState) => void;
  onClose: () => void;
  onUpdated: (order: OrderRecord, message: string) => void;
  onOpenProforma: (payload: CockpitDrawerPayload) => void;
}

export const OrderDetailDrawer: React.FC<OrderDetailDrawerProps> = ({
  order,
  adminState,
  onUpdateAdminState,
  onClose,
  onUpdated,
  onOpenProforma,
}) => {
  const actor = adminState.settings.profile.name || 'Rakib Himon';
  const snap = (order.customerSnapshot || {}) as Record<string, any>;
  const [courier, setCourier] = useState(String(order.courier || order.shippingCarrier || 'Steadfast'));
  const [trackingNumber, setTrackingNumber] = useState(String(order.trackingNumber || ''));
  const [slaNotes, setSlaNotes] = useState(String(order.slaNotes || order.notes || ''));
  const [noteInput, setNoteInput] = useState('');
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundAmount, setRefundAmount] = useState(() =>
    Math.max(0, Number(order.total || 0) - Number(order.refundedBdt || 0))
  );
  const [refundReason, setRefundReason] = useState('Customer requested return / exchange');
  const [restockOnRefund, setRestockOnRefund] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setCourier(String(order.courier || order.shippingCarrier || 'Steadfast'));
    setTrackingNumber(String(order.trackingNumber || ''));
    setSlaNotes(String(order.slaNotes || order.notes || ''));
    setRefundAmount(Math.max(0, Number(order.total || 0) - Number(order.refundedBdt || 0)));
    setRefundOpen(false);
  }, [order.id, order._rev, order.total, order.refundedBdt]);

  const rawItems: any[] =
    Array.isArray(order.lineItems) && order.lineItems.length > 0
      ? order.lineItems
      : [{ title: 'Hands & Head Atelier Item', sku: 'HH-SKU', quantity: 1, price: Number(order.total || 0), total: Number(order.total || 0) }];

  const subtotal = Number(
    order.subtotal !== undefined
      ? order.subtotal
      : rawItems.reduce((s, li) => s + Number(li.total ?? Number(li.price || 0) * Number(li.quantity || 1)), 0)
  );
  const discount = Number(order.discount || order.discountTotal || 0);
  const shipping = Number(order.shipping || order.shippingTotal || 0);
  const tax = Number(order.tax || order.taxTotal || 0);
  const total = Number(order.total || Math.max(0, subtotal - discount + shipping + tax));
  const refunded = Number(order.refundedBdt || 0);
  const paidAmount = Number(
    order.paidAmount !== undefined ? order.paidAmount : order.paymentStatus === 'paid' ? total : 0
  );

  const timeline = mergeOrderTimelines(order.timeline, []);

  const persistUpdate = async (
    patch: Partial<OrderRecord>,
    eventType: 'created' | 'payment' | 'fulfillment' | 'refund' | 'note' | 'edit',
    eventText: string,
    toastMessage: string,
    meta?: Record<string, unknown>
  ) => {
    setBusy(true);
    try {
      const nextEvent = createOrderTimelineEvent(timeline, eventType, eventText, actor, meta);
      const nextOrder: OrderRecord = {
        ...order,
        ...patch,
        _rev: Number(order._rev || 1) + 1,
        timeline: [...timeline, nextEvent],
        updatedAt: new Date().toISOString(),
      };
      await saveOrder(nextOrder);
      window.dispatchEvent(new CustomEvent('nexus:save-order', { detail: { order: nextOrder } }));
      onUpdated(nextOrder, toastMessage);
    } finally {
      setBusy(false);
    }
  };

  const handleFulfillAll = async () => {
    if (String(order.fulfillmentStatus || '').toLowerCase() === 'fulfilled') return;
    const unfulfilledLines = rawItems.filter((li) => !li.fulfilled);
    let invNote = '';
    if (unfulfilledLines.length > 0) {
      onUpdateAdminState((prev) => {
        const res = commitOrderInventory(prev.products, unfulfilledLines, 'fulfill', actor);
        if (res.summary.length > 0) invNote = ` (${res.summary.join('; ')})`;
        return { ...prev, products: res.products };
      });
    }
    const updatedLines = rawItems.map((li) => ({ ...li, fulfilled: true }));
    await persistUpdate(
      {
        lineItems: updatedLines,
        fulfillmentStatus: 'fulfilled',
        status: 'completed',
        courier,
        trackingNumber: trackingNumber || `TRK-${String(order.orderNumber || order.id).replace(/[^A-Z0-9]/gi, '')}`,
      },
      'fulfillment',
      `Fulfilled all ${rawItems.length} line item(s) via ${courier}${invNote}`,
      `Order ${order.orderNumber || order.id} fulfilled & inventory committed.`,
      { courier, itemCount: rawItems.length }
    );
  };

  const handleToggleLineFulfilled = async (idx: number) => {
    const target = rawItems[idx];
    if (!target || target.fulfilled) return;
    onUpdateAdminState((prev) => {
      const res = commitOrderInventory(prev.products, [target], 'fulfill', actor);
      return { ...prev, products: res.products };
    });
    const nextLines = rawItems.map((li, i) => (i === idx ? { ...li, fulfilled: true } : li));
    const allDone = nextLines.every((li) => li.fulfilled);
    await persistUpdate(
      {
        lineItems: nextLines,
        fulfillmentStatus: allDone ? 'fulfilled' : 'partial',
        status: allDone ? 'completed' : 'open',
      },
      'fulfillment',
      `Fulfilled item "${target.title}" (${target.sku || 'SKU'} × ${target.quantity || 1})`,
      `Line item fulfilled (${allDone ? 'Order Completed' : 'Partial Fulfillment'}).`
    );
  };

  const handleCapturePayment = async (partial = false) => {
    const amount = partial ? Math.round(total * 0.5) : total;
    await persistUpdate(
      {
        paymentStatus: partial ? 'partially_paid' : 'paid',
        paidAmount: amount,
        dueAmount: Math.max(0, total - amount),
      },
      'payment',
      partial
        ? `Recorded 50% advance payment (৳${amount.toLocaleString()})`
        : `Captured full payment (৳${amount.toLocaleString()})`,
      partial ? '50% advance recorded.' : 'Full payment captured.'
    );
  };

  const handleRefundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const maxRefundable = Math.max(0, total - refunded);
    const amt = Math.min(maxRefundable, Math.max(1, Number(refundAmount) || 0));
    if (amt <= 0) return;

    if (restockOnRefund) {
      onUpdateAdminState((prev) => {
        const res = commitOrderInventory(prev.products, rawItems, 'restock', actor);
        return { ...prev, products: res.products };
      });
    }

    const nextRefunded = refunded + amt;
    const isFullRefund = nextRefunded >= total;
    await persistUpdate(
      {
        refundedBdt: nextRefunded,
        paymentStatus: isFullRefund ? 'refunded' : 'partially_refunded',
        paidAmount: Math.max(0, paidAmount - amt),
        status: isFullRefund ? 'cancelled' : order.status,
      },
      'refund',
      `Refunded ৳${amt.toLocaleString()} (${refundReason})${restockOnRefund ? ' + items restocked' : ''}`,
      `Refund of ৳${amt.toLocaleString()} processed.`
    );
    setRefundOpen(false);
  };

  const handleCancelOrder = async () => {
    const wasFulfilled = String(order.fulfillmentStatus || '').toLowerCase() === 'fulfilled';
    if (!wasFulfilled) {
      onUpdateAdminState((prev) => {
        const res = commitOrderInventory(prev.products, rawItems, 'release', actor);
        return { ...prev, products: res.products };
      });
    }
    await persistUpdate(
      { status: 'cancelled' },
      'edit',
      `Order cancelled${!wasFulfilled ? ' and committed stock released back to available' : ''}`,
      'Order cancelled and committed inventory released.'
    );
  };

  const handleSaveLogistics = async () => {
    await persistUpdate(
      { courier, trackingNumber, slaNotes, notes: slaNotes },
      'edit',
      `Updated courier (${courier}${trackingNumber ? ` · #${trackingNumber}` : ''}) & SLA notes`,
      'Shipping & SLA notes updated.'
    );
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const msg = noteInput.trim();
    if (!msg) return;
    setNoteInput('');
    await persistUpdate({}, 'note', msg, 'Timeline note appended.');
  };

  const paymentStatusStr = String(order.paymentStatus || 'pending').toLowerCase();
  const fulfillmentStr = String(order.fulfillmentStatus || 'unfulfilled').toLowerCase();
  const orderStatusStr = String(order.status || 'open').toLowerCase();

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex justify-end" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl h-full bg-white border-l border-[#E3E3E3] shadow-2xl flex flex-col"
      >
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-[#EFEFEF] flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#616161]">
              <span>{String(order.source || 'Online Store')}</span>
              <span>·</span>
              <span className="font-mono">rev {Number(order._rev || 1)}</span>
            </div>
            <div className="text-lg font-bold text-[#1A1A1A] flex items-center gap-2">
              <span>{String(order.orderNumber || order.id)}</span>
              {orderStatusStr === 'cancelled' && (
                <span className="px-2 py-0.5 rounded-full bg-[#FEE8E8] text-[#8E1F0B] text-[11px] font-semibold">
                  Cancelled
                </span>
              )}
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-[#F1F1F1] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {/* Status Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <span
                className={`px-2.5 py-1 rounded-full font-semibold ${
                  paymentStatusStr === 'paid'
                    ? 'bg-[#CDFEE1] text-[#0C5132]'
                    : paymentStatusStr.includes('refund')
                      ? 'bg-[#FEE8E8] text-[#8E1F0B]'
                      : 'bg-[#FFF1E3] text-[#5E4200]'
                }`}
              >
                Payment: {String(order.paymentStatus || 'pending')}
              </span>
              <span
                className={`px-2.5 py-1 rounded-full font-semibold ${
                  fulfillmentStr === 'fulfilled'
                    ? 'bg-[#CDFEE1] text-[#0C5132]'
                    : fulfillmentStr === 'partial'
                      ? 'bg-[#E0F0FF] text-[#00527C]'
                      : 'bg-[#FFF1E3] text-[#5E4200]'
                }`}
              >
                Fulfillment: {String(order.fulfillmentStatus || 'unfulfilled')}
              </span>
            </div>

            {orderStatusStr !== 'cancelled' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCancelOrder()}
                className="text-[11px] font-semibold text-[#8E1F0B] hover:underline cursor-pointer"
              >
                Cancel &amp; release stock
              </button>
            )}
          </div>

          {/* Line Items & Per-Item Fulfillment */}
          <div className="shopify-card p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#1A1A1A] text-sm">Line items ({rawItems.length})</span>
              {fulfillmentStr !== 'fulfilled' && orderStatusStr !== 'cancelled' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleFulfillAll()}
                  className="shopify-btn-primary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <PackageCheck className="w-3.5 h-3.5" />
                  <span>Fulfill all &amp; commit stock</span>
                </button>
              )}
            </div>

            <div className="divide-y divide-[#F1F1F1]">
              {rawItems.map((li, idx) => (
                <div key={idx} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-[#1A1A1A]">{li.title || 'Atelier Item'}</div>
                    <div className="text-[11px] text-[#616161] font-mono">
                      {li.sku || 'HH-SKU'}
                      {li.variantTitle ? ` · ${li.variantTitle}` : ''} · Qty {li.quantity || 1} × ৳
                      {Number(li.price || 0).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold tabular-nums">
                      ৳{Number(li.total ?? Number(li.price || 0) * Number(li.quantity || 1)).toLocaleString()}
                    </span>
                    {li.fulfilled || fulfillmentStr === 'fulfilled' ? (
                      <span className="px-2 py-0.5 rounded-full bg-[#CDFEE1] text-[#0C5132] text-[10px] font-semibold">
                        Fulfilled
                      </span>
                    ) : (
                      orderStatusStr !== 'cancelled' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleToggleLineFulfilled(idx)}
                          className="px-2 py-0.5 rounded-lg border border-[#D4D4D4] hover:bg-[#F7F7F7] text-[10px] font-semibold cursor-pointer"
                        >
                          Fulfill item
                        </button>
                      )
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Pricing Breakdown */}
            <div className="pt-3 border-t border-[#EFEFEF] space-y-1 text-xs">
              <div className="flex justify-between text-[#616161]">
                <span>Subtotal</span>
                <span className="tabular-nums">৳{subtotal.toLocaleString()}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-[#0C5132]">
                  <span>Discount</span>
                  <span className="tabular-nums">-৳{discount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-[#616161]">
                <span>Shipping ({courier})</span>
                <span className="tabular-nums">৳{shipping.toLocaleString()}</span>
              </div>
              {tax > 0 && (
                <div className="flex justify-between text-[#616161]">
                  <span>Tax / VAT</span>
                  <span className="tabular-nums">৳{tax.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between pt-1.5 border-t border-[#E3E3E3] text-sm font-bold text-[#1A1A1A]">
                <span>Total</span>
                <span className="tabular-nums">৳{total.toLocaleString()}</span>
              </div>
              {refunded > 0 && (
                <div className="flex justify-between text-[#8E1F0B] font-semibold">
                  <span>Refunded</span>
                  <span className="tabular-nums">-৳{refunded.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-[#303030] font-semibold">
                <span>Net Collected</span>
                <span className="tabular-nums">৳{Math.max(0, paidAmount).toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Payment Actions + Inline Refund Modal */}
          <div className="shopify-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[#1A1A1A]">Payment &amp; Settlement</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {paymentStatusStr !== 'paid' && paymentStatusStr !== 'refunded' && (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleCapturePayment(true)}
                      className="shopify-btn-outline px-2.5 py-1.5 text-xs cursor-pointer"
                    >
                      Mark 50% Advance
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleCapturePayment(false)}
                      className="shopify-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>Capture full payment</span>
                    </button>
                  </>
                )}
                {total - refunded > 0 && (
                  <button
                    type="button"
                    onClick={() => setRefundOpen((v) => !v)}
                    className="px-3 py-1.5 rounded-lg border border-[#F2C6C2] bg-[#FFF5F5] text-[#8E1F0B] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Refund / Restock</span>
                  </button>
                )}
              </div>
            </div>

            {refundOpen && (
              <form
                onSubmit={(e) => void handleRefundSubmit(e)}
                className="p-3 rounded-xl bg-[#FAFAFA] border border-[#E3E3E3] space-y-2.5"
              >
                <div className="font-bold text-[#8E1F0B] flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Issue Refund (Max refundable: ৳{Math.max(0, total - refunded).toLocaleString()})</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="block font-semibold">
                    Refund amount (৳)
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, total - refunded)}
                      value={refundAmount}
                      onChange={(e) => setRefundAmount(Number(e.target.value) || 0)}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4D4D4] tabular-nums"
                    />
                  </label>
                  <label className="block font-semibold">
                    Reason
                    <input
                      value={refundReason}
                      onChange={(e) => setRefundReason(e.target.value)}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4D4D4]"
                    />
                  </label>
                </div>
                <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={restockOnRefund}
                    onChange={(e) => setRestockOnRefund(e.target.checked)}
                  />
                  <span>Restock returned items back into available inventory</span>
                </label>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setRefundOpen(false)} className="shopify-btn-outline px-3 py-1 text-xs cursor-pointer">
                    Cancel
                  </button>
                  <button type="submit" disabled={busy} className="px-3 py-1 rounded-full bg-[#8E1F0B] text-white text-xs font-semibold cursor-pointer">
                    Confirm Refund
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Customer / B2B & Logistics SLA Editor */}
          <div className="shopify-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-bold text-[#1A1A1A] flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-[#616161]" />
                <span>Buyer, Courier &amp; Export SLA</span>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSaveLogistics()}
                className="shopify-btn-outline px-3 py-1 text-xs cursor-pointer"
              >
                Save SLA &amp; tracking
              </button>
            </div>
            <div className="text-[#303030] font-semibold">
              {String(order.customerName || snap.name || 'Buyer')}
              {order.companyName ? ` · ${String(order.companyName)}` : ''}
            </div>
            <div className="text-[#616161]">
              {String(snap.phone || '+880 —')} · {String(snap.address || snap.city || 'Dhaka')}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block font-semibold text-[#303030]">
                Courier / Carrier
                <select
                  value={courier}
                  onChange={(e) => setCourier(e.target.value)}
                  className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4D4D4]"
                >
                  <option value="Steadfast">Steadfast</option>
                  <option value="Pathao">Pathao</option>
                  <option value="RedX">RedX</option>
                  <option value="DHL Express">DHL Express</option>
                  <option value="Sea Freight FCL/LCL">Sea Freight FCL/LCL</option>
                </select>
              </label>
              <label className="block font-semibold text-[#303030]">
                Tracking / AWB #
                <div className="relative mt-1">
                  <Truck className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="e.g. SF-992104"
                    className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-[#D4D4D4] font-mono"
                  />
                </div>
              </label>
            </div>
            <label className="block font-semibold text-[#303030]">
              Shipping / Export SLA notes
              <textarea
                rows={2}
                value={slaNotes}
                onChange={(e) => setSlaNotes(e.target.value)}
                placeholder="B2B export packing spec, customs HS code, or COD rider instructions..."
                className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4D4D4]"
              />
            </label>
          </div>

          {/* Append-Only Tamper-Evident Order Timeline */}
          <div className="shopify-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-bold text-[#1A1A1A] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#008060]" />
                <span>Append-Only Order Timeline ({timeline.length})</span>
              </div>
              <span className="text-[10px] font-mono text-[#616161]">Tamper-evident hash chain</span>
            </div>

            <form onSubmit={(e) => void handleAddComment(e)} className="flex gap-2">
              <input
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Post an immutable operational comment or QC update..."
                className="flex-1 px-3 py-1.5 rounded-lg border border-[#D4D4D4]"
              />
              <button
                type="submit"
                disabled={!noteInput.trim() || busy}
                className="shopify-btn-primary px-3 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                <Send className="w-3 h-3" />
                <span>Post</span>
              </button>
            </form>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {timeline.length === 0 ? (
                <div className="text-[#616161] py-2">No historical events yet.</div>
              ) : (
                [...timeline].reverse().map((ev) => (
                  <div key={ev.id} className="p-2.5 rounded-lg bg-[#FAFAFA] border border-[#EFEFEF] space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#1A1A1A]">
                        #{ev.seq} · {ev.event}
                      </span>
                      <span className="text-[10px] font-mono text-[#616161]">{ev.hash}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#616161]">
                      <span>{ev.by} · {ev.type.toUpperCase()}</span>
                      <span>{new Date(ev.at).toLocaleString()}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenProforma({ kind: 'order', order, initialTab: 'proforma' });
            }}
            className="w-full py-2.5 rounded-lg border border-[#D4D4D4] text-xs font-semibold text-[#303030] hover:bg-[#F7F7F7] cursor-pointer"
          >
            Open 1-Click Proforma Quote &amp; Export Terminal
          </button>
        </div>
      </div>
    </div>
  );
};
