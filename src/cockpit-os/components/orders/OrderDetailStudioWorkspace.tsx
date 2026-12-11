import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  FileText,
  Lock,
  MessageSquarePlus,
  PackageCheck,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Truck,
  User,
  X,
} from 'lucide-react';
import { STUDIO_IMAGES } from '../../../components/cockpit/adminStateStore';
import { useCockpitStore } from '../../store/useCockpitStore';
import {
  BRAND_NAMESPACES,
  COCKPIT_LOCATIONS,
  CockpitLocation,
  CockpitOrder,
  SlaCheckpoint,
} from '../../types';

export interface OrderDetailStudioWorkspaceProps {
  order: CockpitOrder;
  onBack: () => void;
}

const CARRIER_CHOICES = [
  'Steadfast Courier',
  'Pathao Express',
  'RedX Priority',
  'DHL Express',
  'FedEx Priority Freight',
  'Maersk Air Cargo',
  'UPS Worldwide',
] as const;

export const OrderDetailStudioWorkspace: React.FC<OrderDetailStudioWorkspaceProps> = ({
  order,
  onBack,
}) => {
  const buyers = useCockpitStore((s) => s.buyers);
  const updateOrderOptimistic = useCockpitStore((s) => s.updateOrderOptimistic);
  const captureOrderPayment = useCockpitStore((s) => s.captureOrderPayment);
  const refundOrder = useCockpitStore((s) => s.refundOrder);
  const fulfillOrderLines = useCockpitStore((s) => s.fulfillOrderLines);
  const advanceOrderSlaStage = useCockpitStore((s) => s.advanceOrderSlaStage);
  const addOrderTimelineComment = useCockpitStore((s) => s.addOrderTimelineComment);
  const registerDirtyEditor = useCockpitStore((s) => s.registerDirtyEditor);
  const clearDirtyEditor = useCockpitStore((s) => s.clearDirtyEditor);
  const notifyShell = useCockpitStore((s) => s.notifyShell);

  // Editable right-rail metadata guarded by UnsavedChangesBar
  const [shippingAddress, setShippingAddress] = useState(order.shippingAddress);
  const [billingAddress, setBillingAddress] = useState(order.billingAddress);
  const [orderNotes, setOrderNotes] = useState(order.notes || '');
  const [tagsText, setTagsText] = useState(order.tags.join(', '));
  const [conflictBanner, setConflictBanner] = useState<string | null>(null);

  // Payment & Refund controls
  const [captureInput, setCaptureInput] = useState<string>(String(order.balanceDueBdt));
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundAmt, setRefundAmt] = useState<number>(
    Math.min(order.paidBdt || order.totalBdt, order.totalBdt)
  );
  const [refundReason, setRefundReason] = useState('Customer requested adjustment');
  const [restockLoc, setRestockLoc] = useState<string>('NONE');

  // Fulfillment & Dispatch controls
  const [fulfillLoc, setFulfillLoc] = useState<CockpitLocation>('Dhaka Floor 01');
  const [carrier, setCarrier] = useState<string>(order.carrier || 'Steadfast Courier');
  const [trackingNumber, setTrackingNumber] = useState<string>(
    order.trackingNumber || `TRK-${order.orderNumber.replace(/[^A-Z0-9]/g, '')}`
  );
  const [lineFulfillQty, setLineFulfillQty] = useState<Record<string, number>>({});

  // SLA & Timeline note controls
  const [slaNote, setSlaNote] = useState('');
  const [timelineMsg, setTimelineMsg] = useState('');
  const [slipOpen, setSlipOpen] = useState(false);

  // Resync when switching to another order or when order.version increments
  useEffect(() => {
    setShippingAddress(order.shippingAddress);
    setBillingAddress(order.billingAddress);
    setOrderNotes(order.notes || '');
    setTagsText(order.tags.join(', '));
    setCaptureInput(String(order.balanceDueBdt));
    setCarrier(order.carrier || (order.isExportSla ? 'DHL Express' : 'Steadfast Courier'));
    setTrackingNumber(order.trackingNumber || `TRK-${order.orderNumber.replace(/[^A-Z0-9]/g, '')}`);
    setRefundAmt(Math.max(0, order.paidBdt - order.refundedBdt));

    const initialLineMap: Record<string, number> = {};
    for (const li of order.items) {
      initialLineMap[li.id] = Math.max(0, li.quantity - li.fulfilledQuantity);
    }
    setLineFulfillQty(initialLineMap);
    setConflictBanner(null);
  }, [order.id, order.version]);

  const dirtyCount = useMemo(() => {
    let c = 0;
    if (shippingAddress !== order.shippingAddress) c += 1;
    if (billingAddress !== order.billingAddress) c += 1;
    if (orderNotes !== (order.notes || '')) c += 1;
    if (tagsText !== order.tags.join(', ')) c += 1;
    return c;
  }, [shippingAddress, billingAddress, orderNotes, tagsText, order]);

  const handleSaveMetadata = useCallback(() => {
    const parsedTags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const res = updateOrderOptimistic(
      order.id,
      order.version,
      {
        shippingAddress: shippingAddress.trim(),
        billingAddress: billingAddress.trim(),
        notes: orderNotes.trim(),
        tags: parsedTags,
      },
      'Updated shipping/billing addresses, notes & order tags',
      'note'
    );
    if (!res.ok) {
      setConflictBanner(res.error || 'Version conflict while saving order details.');
      notifyShell(res.error || 'Save conflict', 'error');
      return;
    }
    clearDirtyEditor(`order-editor-${order.id}`);
    notifyShell(`Saved order ${order.orderNumber} (v${res.data?.version})`, 'success');
  }, [
    billingAddress,
    clearDirtyEditor,
    notifyShell,
    order.id,
    order.orderNumber,
    order.version,
    orderNotes,
    shippingAddress,
    tagsText,
    updateOrderOptimistic,
  ]);

  const handleDiscardMetadata = useCallback(() => {
    setShippingAddress(order.shippingAddress);
    setBillingAddress(order.billingAddress);
    setOrderNotes(order.notes || '');
    setTagsText(order.tags.join(', '));
    clearDirtyEditor(`order-editor-${order.id}`);
  }, [clearDirtyEditor, order]);

  const onSaveRef = useRef(handleSaveMetadata);
  const onDiscardRef = useRef(handleDiscardMetadata);
  onSaveRef.current = handleSaveMetadata;
  onDiscardRef.current = handleDiscardMetadata;

  const editorId = `order-editor-${order.id}`;
  useEffect(() => {
    if (dirtyCount > 0) {
      registerDirtyEditor({
        editorId,
        label: `Order ${order.orderNumber}`,
        changedFieldsCount: dirtyCount,
        onSave: () => onSaveRef.current(),
        onDiscard: () => onDiscardRef.current(),
      });
    } else {
      clearDirtyEditor(editorId);
    }
  }, [clearDirtyEditor, dirtyCount, editorId, order.orderNumber, registerDirtyEditor]);

  useEffect(() => {
    return () => {
      clearDirtyEditor(editorId);
    };
  }, [clearDirtyEditor, editorId]);

  const linkedBuyer = useMemo(
    () => buyers.find((b) => b.id === order.buyerId),
    [buyers, order.buyerId]
  );

  const brandMeta = BRAND_NAMESPACES.find((b) => b.id === order.brandId) || BRAND_NAMESPACES[1];
  const remainingUnits = order.items.reduce(
    (s, li) => s + Math.max(0, li.quantity - li.fulfilledQuantity),
    0
  );

  const handleCapture = (fullBalance: boolean) => {
    const val = fullBalance ? order.balanceDueBdt : Math.max(1, Number(captureInput) || 0);
    const res = captureOrderPayment(order.id, order.version, val);
    if (!res.ok) {
      setConflictBanner(res.error || 'Payment capture conflict.');
      notifyShell(res.error || 'Payment capture failed', 'error');
      return;
    }
    notifyShell(`Captured ৳${val.toLocaleString()} on ${order.orderNumber}`, 'success');
  };

  const handleIssueRefund = () => {
    if (refundAmt <= 0) {
      notifyShell('Enter a refund amount greater than 0.', 'warning');
      return;
    }
    const res = refundOrder({
      orderId: order.id,
      expectedVersion: order.version,
      amountBdt: refundAmt,
      reason: refundReason.trim() || 'Operator refund',
      restockLocation: restockLoc === 'NONE' ? undefined : (restockLoc as CockpitLocation),
    });
    if (!res.ok) {
      setConflictBanner(res.error || 'Refund blocked due to concurrency conflict.');
      notifyShell(res.error || 'Refund failed', 'error');
      return;
    }
    setRefundOpen(false);
    notifyShell(`Issued refund ৳${refundAmt.toLocaleString()} on ${order.orderNumber}`, 'warning');
  };

  const handleFulfill = (markDelivered = false) => {
    const res = fulfillOrderLines({
      orderId: order.id,
      expectedVersion: order.version,
      lineQuantities: markDelivered
        ? Object.fromEntries(
            order.items.map((li) => [li.id, Math.max(0, li.quantity - li.fulfilledQuantity)])
          )
        : lineFulfillQty,
      location: fulfillLoc,
      carrier,
      trackingNumber,
      markDelivered,
    });
    if (!res.ok) {
      setConflictBanner(res.error || 'Fulfillment conflict.');
      notifyShell(res.error || 'Fulfillment failed', 'error');
      return;
    }
    notifyShell(
      markDelivered
        ? `${order.orderNumber} marked Delivered & SLA Dispatched`
        : `Updated fulfillment on ${order.orderNumber}`,
      'success'
    );
  };

  const handleAdvanceSla = (stage: SlaCheckpoint['stage']) => {
    const res = advanceOrderSlaStage(order.id, stage, order.version, slaNote.trim() || undefined);
    if (!res.ok) {
      setConflictBanner(res.error || 'SLA update conflict.');
      notifyShell(res.error || 'SLA update failed', 'error');
      return;
    }
    setSlaNote('');
    notifyShell(`Completed SLA stage: ${stage}`, 'success');
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!timelineMsg.trim()) return;
    const res = addOrderTimelineComment(order.id, order.version, timelineMsg);
    if (!res.ok) {
      setConflictBanner(res.error || 'Timeline note conflict.');
      notifyShell(res.error || 'Note failed', 'error');
      return;
    }
    setTimelineMsg('');
    notifyShell('Timeline note appended', 'success');
  };

  return (
    <div className="space-y-4 pb-12">
      {/* Sticky Top Order Header */}
      <div className="sticky top-0 z-20 -mx-4 sm:-mx-6 px-4 sm:px-6 py-3 bg-[#F1F1F1]/95 backdrop-blur border-b border-[#DCDCDC] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="w-8 h-8 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] flex items-center justify-center text-[#303030] cursor-pointer shrink-0"
            title="Back to Orders"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-[#1A1A1A] font-mono">
                {order.orderNumber}
              </h1>
              <span
                className={`text-xs font-semibold ${
                  order.financialStatus === 'Paid'
                    ? 'text-[#008060]'
                    : order.financialStatus === 'Refunded'
                      ? 'text-[#B91C1C]'
                      : 'text-[#B45309]'
                }`}
              >
                · {order.financialStatus}
              </span>
              <span
                className={`text-xs font-semibold ${
                  order.fulfillmentStatus === 'Fulfilled'
                    ? 'text-[#008060]'
                    : order.fulfillmentStatus === 'Partially Fulfilled'
                      ? 'text-[#2563EB]'
                      : 'text-[#B45309]'
                }`}
              >
                · {order.fulfillmentStatus}
              </span>
              <span className="text-xs font-mono text-[#616161]">
                · v{order.version} · {order.incoterms}
              </span>
            </div>
            <div className="text-[11px] text-[#616161]">
              {brandMeta.label} · {order.channel} · Placed {new Date(order.createdAt).toLocaleString()}
              {order.isExportSla && order.slaDueDate ? ` · SLA Due ${order.slaDueDate}` : ''}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setSlipOpen(true)}
            className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] font-semibold text-[#303030] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Packing Slip / Invoice
          </button>
          {dirtyCount > 0 && (
            <>
              <button
                type="button"
                onClick={handleDiscardMetadata}
                className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] font-semibold text-[#303030] cursor-pointer"
              >
                Discard ({dirtyCount})
              </button>
              <button
                type="button"
                onClick={handleSaveMetadata}
                className="px-3.5 py-1.5 rounded-lg bg-[#008060] hover:bg-[#006E52] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Save Order Details
              </button>
            </>
          )}
        </div>
      </div>

      {conflictBanner && (
        <div className="p-3 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B] text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold">
            <Lock className="w-4 h-4 shrink-0" />
            <span>{conflictBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setConflictBanner(null)}
            className="px-3 py-1 rounded-lg bg-[#991B1B] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        {/* LEFT 2 COLUMNS */}
        <div className="lg:col-span-2 space-y-4 text-xs">
          {/* Line Items Table */}
          <section className="bg-white border border-[#E3E3E3] rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#EFEFEF] flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-[#1A1A1A]">Order Line Items</h2>
                <p className="text-[11px] text-[#616161]">
                  {order.items.length} SKU line(s) · {remainingUnits} unit(s) remaining to fulfill
                </p>
              </div>
              <span className="font-mono text-[11px] text-[#616161]">{order.currency}</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#F7F7F7] text-[11px] text-[#616161] border-b border-[#E3E3E3]">
                  <tr>
                    <th className="py-2.5 px-4">Item &amp; Variant</th>
                    <th className="py-2.5 px-3">SKU</th>
                    <th className="py-2.5 px-3 text-right">Unit Price</th>
                    <th className="py-2.5 px-3 text-right">Qty</th>
                    <th className="py-2.5 px-3 text-right">Fulfilled</th>
                    <th className="py-2.5 px-4 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEFEF]">
                  {order.items.map((li) => (
                    <tr key={li.id} className="hover:bg-[#FAFAFA]">
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={li.image || STUDIO_IMAGES.wallet}
                            alt={li.title}
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = STUDIO_IMAGES.wallet;
                            }}
                            className="w-9 h-9 rounded-lg object-cover border border-[#E3E3E3] shrink-0"
                          />
                          <div>
                            <div className="font-semibold text-[#1A1A1A]">{li.title}</div>
                            <div className="text-[11px] text-[#616161]">{li.variantSpec}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[#303030]">{li.sku}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums">
                        ৳{li.unitPriceBdt.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums font-semibold">
                        {li.quantity}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums">
                        <span
                          className={
                            li.fulfilledQuantity >= li.quantity
                              ? 'text-[#008060] font-bold'
                              : li.fulfilledQuantity > 0
                                ? 'text-[#2563EB] font-bold'
                                : 'text-[#B45309] font-semibold'
                          }
                        >
                          {li.fulfilledQuantity} / {li.quantity}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums font-bold text-[#1A1A1A]">
                        ৳{li.lineTotalBdt.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Financial Summary & Payment / Refund Actions */}
          <section className="bg-white border border-[#E3E3E3] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEFEF] pb-2.5">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#008060]" />
                <h2 className="text-sm font-bold text-[#1A1A1A]">Financial Summary &amp; Settlement</h2>
              </div>
              <span className="font-semibold text-[#1A1A1A]">{order.financialStatus}</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-2.5 rounded-lg bg-[#FAFAFA] border border-[#E3E3E3]">
                <div className="text-[11px] text-[#616161]">Subtotal</div>
                <div className="font-bold text-[#1A1A1A] tabular-nums mt-0.5">
                  ৳{order.subtotalBdt.toLocaleString()}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#FAFAFA] border border-[#E3E3E3]">
                <div className="text-[11px] text-[#616161]">Discounts</div>
                <div className="font-bold text-[#B91C1C] tabular-nums mt-0.5">
                  -৳{order.discountBdt.toLocaleString()}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#FAFAFA] border border-[#E3E3E3]">
                <div className="text-[11px] text-[#616161]">Freight ({order.incoterms})</div>
                <div className="font-bold text-[#1A1A1A] tabular-nums mt-0.5">
                  ৳{order.shippingBdt.toLocaleString()}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-[#FAFAFA] border border-[#E3E3E3]">
                <div className="text-[11px] text-[#616161]">Taxes / Duties</div>
                <div className="font-bold text-[#1A1A1A] tabular-nums mt-0.5">
                  ৳{order.taxBdt.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EFEFEF]">
              <div className="flex flex-wrap items-center gap-5 tabular-nums">
                <div>
                  <span className="text-[#616161]">Order Total: </span>
                  <span className="font-bold text-sm text-[#1A1A1A]">
                    ৳{order.totalBdt.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-[#616161]">Paid: </span>
                  <span className="font-bold text-[#008060]">
                    ৳{order.paidBdt.toLocaleString()}
                  </span>
                </div>
                {order.refundedBdt > 0 && (
                  <div>
                    <span className="text-[#616161]">Refunded: </span>
                    <span className="font-bold text-[#B91C1C]">
                      ৳{order.refundedBdt.toLocaleString()}
                    </span>
                  </div>
                )}
                <div>
                  <span className="text-[#616161]">Balance Due: </span>
                  <span
                    className={`font-bold ${
                      order.balanceDueBdt > 0 ? 'text-[#B45309]' : 'text-[#1A1A1A]'
                    }`}
                  >
                    ৳{order.balanceDueBdt.toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {order.balanceDueBdt > 0 && order.financialStatus !== 'Refunded' && (
                  <>
                    <input
                      type="number"
                      min={1}
                      max={order.balanceDueBdt}
                      value={captureInput}
                      onChange={(e) => setCaptureInput(e.target.value)}
                      className="w-24 px-2 py-1.5 rounded-lg border border-[#D4D4D4] tabular-nums font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() => handleCapture(false)}
                      className="px-3 py-1.5 rounded-lg border border-[#008060] text-[#008060] hover:bg-[#ECFDF5] font-semibold cursor-pointer"
                    >
                      Capture Partial
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCapture(true)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#008060] hover:bg-[#006E52] text-white font-semibold cursor-pointer"
                    >
                      Mark Paid (৳{order.balanceDueBdt.toLocaleString()})
                    </button>
                  </>
                )}
                {order.financialStatus !== 'Refunded' && (order.paidBdt > 0 || order.totalBdt > 0) && (
                  <button
                    type="button"
                    onClick={() => setRefundOpen((v) => !v)}
                    className="px-3 py-1.5 rounded-lg border border-[#FCA5A5] bg-white hover:bg-[#FEF2F2] text-[#B91C1C] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Refund
                  </button>
                )}
              </div>
            </div>

            {refundOpen && (
              <div className="p-3.5 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2]/60 space-y-2.5">
                <div className="font-bold text-[#991B1B]">Issue Partial or Full Refund</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <label className="block font-semibold text-[#303030]">
                    Refund Amount (৳)
                    <input
                      type="number"
                      min={1}
                      max={order.paidBdt > 0 ? order.paidBdt - order.refundedBdt : order.totalBdt}
                      value={refundAmt}
                      onChange={(e) => setRefundAmt(Math.max(0, Number(e.target.value) || 0))}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4D4D4] bg-white tabular-nums font-bold"
                    />
                  </label>
                  <label className="block font-semibold text-[#303030]">
                    Reason
                    <input
                      value={refundReason}
                      onChange={(e) => setRefundReason(e.target.value)}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4D4D4] bg-white"
                    />
                  </label>
                  <label className="block font-semibold text-[#303030]">
                    Restock Returned Units To
                    <select
                      value={restockLoc}
                      onChange={(e) => setRestockLoc(e.target.value)}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4D4D4] bg-white"
                    >
                      <option value="NONE">Do not restock</option>
                      {COCKPIT_LOCATIONS.map((loc) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setRefundOpen(false)}
                    className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] bg-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleIssueRefund}
                    className="px-3.5 py-1.5 rounded-lg bg-[#B91C1C] text-white font-semibold cursor-pointer"
                  >
                    Confirm Refund ৳{refundAmt.toLocaleString()}
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Split Fulfillment, Dispatch & Tracking */}
          <section className="bg-white border border-[#E3E3E3] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEFEF] pb-2.5">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#008060]" />
                <div>
                  <h2 className="text-sm font-bold text-[#1A1A1A]">Fulfillment &amp; Split Dispatch Engine</h2>
                  <p className="text-[11px] text-[#616161]">
                    Partial/full SKU dispatch, facility inventory deduction &amp; courier airwaybill tracking
                  </p>
                </div>
              </div>
              <span className="font-semibold text-[#1A1A1A]">{order.fulfillmentStatus}</span>
            </div>

            {remainingUnits > 0 && (
              <div className="border border-[#E3E3E3] rounded-lg overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-[#F5F5F5] text-[11px] text-[#616161] border-b border-[#E3E3E3]">
                    <tr>
                      <th className="py-2 px-3">Unfulfilled Line Item</th>
                      <th className="py-2 px-3 text-right">Remaining</th>
                      <th className="py-2 px-3 text-right">Qty to Fulfill Now</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFEF]">
                    {order.items
                      .filter((li) => li.quantity - li.fulfilledQuantity > 0)
                      .map((li) => {
                        const rem = li.quantity - li.fulfilledQuantity;
                        const val = lineFulfillQty[li.id] ?? rem;
                        return (
                          <tr key={li.id}>
                            <td className="py-2 px-3">
                              <div className="font-semibold text-[#1A1A1A]">{li.title}</div>
                              <div className="text-[10px] font-mono text-[#616161]">
                                {li.sku} · {li.variantSpec}
                              </div>
                            </td>
                            <td className="py-2 px-3 text-right tabular-nums text-[#616161]">{rem}</td>
                            <td className="py-2 px-3 text-right">
                              <input
                                type="number"
                                min={0}
                                max={rem}
                                value={val}
                                onChange={(e) =>
                                  setLineFulfillQty((prev) => ({
                                    ...prev,
                                    [li.id]: Math.min(rem, Math.max(0, Number(e.target.value) || 0)),
                                  }))
                                }
                                className="w-20 px-2 py-1 rounded border border-[#D4D4D4] text-right tabular-nums font-bold"
                              />
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="block font-semibold text-[#303030]">
                Dispatch Facility
                <select
                  value={fulfillLoc}
                  onChange={(e) => setFulfillLoc(e.target.value as CockpitLocation)}
                  className="mt-1 w-full px-2.5 py-2 rounded-lg border border-[#D4D4D4] bg-white"
                >
                  {COCKPIT_LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block font-semibold text-[#303030]">
                Carrier / Freight Partner
                <select
                  value={carrier}
                  onChange={(e) => setCarrier(e.target.value)}
                  className="mt-1 w-full px-2.5 py-2 rounded-lg border border-[#D4D4D4] bg-white"
                >
                  {CARRIER_CHOICES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block font-semibold text-[#303030]">
                Tracking / AWB #
                <input
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  className="mt-1 w-full px-2.5 py-2 rounded-lg border border-[#D4D4D4] font-mono"
                />
              </label>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              {remainingUnits > 0 && (
                <button
                  type="button"
                  onClick={() => handleFulfill(false)}
                  className="px-3.5 py-1.5 rounded-lg bg-[#1A1A1A] hover:bg-[#303030] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <PackageCheck className="w-3.5 h-3.5" />
                  Fulfill Selected Qty &amp; Mark Shipped
                </button>
              )}
              {order.fulfillmentStatus !== 'Fulfilled' && (
                <button
                  type="button"
                  onClick={() => handleFulfill(true)}
                  className="px-3.5 py-1.5 rounded-lg bg-[#008060] hover:bg-[#006E52] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Mark Delivered
                </button>
              )}
            </div>
          </section>

          {/* B2B / RMG Export SLA Checkpoints */}
          <section className="bg-white border border-[#E3E3E3] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEFEF] pb-2.5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#008060]" />
                <div>
                  <h2 className="text-sm font-bold text-[#1A1A1A]">
                    Production &amp; Export SLA Milestones
                  </h2>
                  <p className="text-[11px] text-[#616161]">
                    Tech Pack Approved &rarr; Cutting/Hide Selection &rarr; QC / AQL 1.5 &rarr; Dispatched
                  </p>
                </div>
              </div>
              {order.slaDueDate && (
                <span className="text-[11px] font-mono font-semibold text-[#B45309]">
                  SLA Due: {order.slaDueDate}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {order.slaCheckpoints.map((cp, idx) => (
                <div
                  key={cp.stage}
                  className={`p-3 rounded-lg border space-y-2 ${
                    cp.completed ? 'border-[#008060] bg-[#F0FDF4]' : 'border-[#E3E3E3] bg-[#FAFAFA]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono text-[#616161]">STAGE 0{idx + 1}</span>
                    {cp.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-[#008060]" />
                    ) : (
                      <span className="text-[#B45309] font-semibold">Pending</span>
                    )}
                  </div>
                  <div className="font-bold text-[#1A1A1A] leading-snug">{cp.stage}</div>
                  <div className="text-[11px] text-[#616161]">Owner: {cp.assignee}</div>
                  {cp.completedAt && (
                    <div className="text-[10px] font-mono text-[#008060]">
                      {new Date(cp.completedAt).toLocaleDateString()}
                    </div>
                  )}
                  {cp.note && <div className="text-[10px] text-[#303030] italic">{cp.note}</div>}
                  {!cp.completed && (
                    <button
                      type="button"
                      onClick={() => handleAdvanceSla(cp.stage)}
                      className="w-full py-1.5 rounded-md bg-[#1A1A1A] hover:bg-[#303030] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      Complete Stage
                    </button>
                  )}
                </div>
              ))}
            </div>

            <input
              value={slaNote}
              onChange={(e) => setSlaNote(e.target.value)}
              placeholder="Optional AQL inspection / batch note attached when clicking Complete Stage..."
              className="w-full px-3 py-1.5 rounded-lg border border-[#D4D4D4] text-xs"
            />
          </section>

          {/* Immutable Chronological Order Timeline */}
          <section className="bg-white border border-[#E3E3E3] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-2.5">
              <div>
                <h2 className="text-sm font-bold text-[#1A1A1A]">Immutable Order Timeline</h2>
                <p className="text-[11px] text-[#616161]">
                  Append-only chronological audit trail ({order.timeline.length} event(s))
                </p>
              </div>
            </div>

            <form onSubmit={handleAddComment} className="flex gap-2">
              <input
                value={timelineMsg}
                onChange={(e) => setTimelineMsg(e.target.value)}
                placeholder="Post an immutable operational note to timeline (e.g. Verified EUDR leather cert)..."
                className="flex-1 px-3 py-2 rounded-lg border border-[#D4D4D4]"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-[#1A1A1A] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                Post
              </button>
            </form>

            <div className="divide-y divide-[#EFEFEF] max-h-72 overflow-y-auto">
              {[...order.timeline].reverse().map((ev) => (
                <div key={ev.id} className="py-2.5 flex items-start justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="font-semibold text-[#1A1A1A]">{ev.message}</div>
                    <div className="text-[11px] text-[#616161]">
                      <span className="uppercase font-mono text-[10px] font-semibold text-[#008060]">
                        [{ev.kind}]
                      </span>{' '}
                      · {ev.actor}
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-[#616161] shrink-0">
                    {new Date(ev.timestamp).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* RIGHT RAIL: BUYER CARD, ADDRESSES, TAGS & NOTES */}
        <div className="space-y-4 text-xs">
          <div className="bg-white border border-[#E3E3E3] rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 border-b border-[#EFEFEF] pb-2">
              <User className="w-4 h-4 text-[#008060]" />
              <div className="font-bold text-sm text-[#1A1A1A]">Customer / B2B Buyer</div>
            </div>

            <div className="space-y-1">
              <div className="font-bold text-sm text-[#1A1A1A]">
                {order.buyerCompany || order.buyerName}
              </div>
              {order.buyerCompany && (
                <div className="text-[#525252]">Attn: {order.buyerName}</div>
              )}
              <div className="text-[#616161]">{order.buyerEmail}</div>
              {linkedBuyer && (
                <>
                  <div className="text-[#616161]">{linkedBuyer.phone}</div>
                  <div className="pt-2 mt-2 border-t border-[#EFEFEF] grid grid-cols-2 gap-2 tabular-nums">
                    <div>
                      <div className="text-[10px] text-[#616161]">Orders Count</div>
                      <div className="font-bold text-[#1A1A1A]">{linkedBuyer.ordersCount}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#616161]">Lifetime Spend</div>
                      <div className="font-bold text-[#008060]">
                        ৳{linkedBuyer.lifetimeSpendBdt.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#616161]">Account Type</div>
                      <div className="font-semibold text-[#1A1A1A]">{linkedBuyer.buyerType}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#616161]">Payment Terms</div>
                      <div className="font-semibold text-[#1A1A1A]">{linkedBuyer.paymentTerms}</div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="bg-white border border-[#E3E3E3] rounded-xl p-4 space-y-3">
            <div className="font-bold text-sm text-[#1A1A1A]">Addresses, Tags &amp; Notes</div>

            <label className="block font-semibold text-[#303030]">
              Shipping Address
              <textarea
                rows={2}
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4D4D4]"
              />
            </label>

            <label className="block font-semibold text-[#303030]">
              Billing Address
              <textarea
                rows={2}
                value={billingAddress}
                onChange={(e) => setBillingAddress(e.target.value)}
                className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4D4D4]"
              />
            </label>

            <label className="block font-semibold text-[#303030]">
              Order Tags (Comma-separated)
              <input
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4D4D4]"
              />
            </label>

            <label className="block font-semibold text-[#303030]">
              Internal / Export Packing Notes
              <textarea
                rows={3}
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4D4D4]"
              />
            </label>

            {dirtyCount > 0 && (
              <button
                type="button"
                onClick={handleSaveMetadata}
                className="w-full py-2 rounded-lg bg-[#008060] text-white font-semibold cursor-pointer"
              >
                Save Changes ({dirtyCount})
              </button>
            )}
          </div>
        </div>
      </div>

      {/* In-App Packing Slip / Commercial Invoice Modal */}
      {slipOpen && (
        <div
          className="fixed inset-0 z-[95] bg-black/50 flex items-center justify-center p-4"
          onClick={() => setSlipOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white rounded-xl border border-[#E3E3E3] shadow-2xl overflow-hidden text-xs"
          >
            <div className="px-5 py-3.5 border-b border-[#E3E3E3] flex items-center justify-between bg-[#FAFAFA]">
              <div className="flex items-center gap-2 font-bold text-sm text-[#1A1A1A]">
                <FileText className="w-4 h-4 text-[#008060]" />
                Commercial Invoice &amp; Packing Slip · {order.orderNumber}
              </div>
              <button
                type="button"
                onClick={() => setSlipOpen(false)}
                className="p-1 rounded hover:bg-[#EFEFEF] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex justify-between items-start border-b border-[#EFEFEF] pb-4">
                <div>
                  <div className="text-base font-bold text-[#1A1A1A]">{brandMeta.label}</div>
                  <div className="text-[#616161]">Dhaka Atelier &amp; Bonded Export Dispatch</div>
                  <div className="text-[#616161] font-mono">{brandMeta.domain}</div>
                </div>
                <div className="text-right font-mono">
                  <div className="font-bold text-sm">{order.orderNumber}</div>
                  <div>Incoterms: {order.incoterms}</div>
                  <div>Carrier: {carrier}</div>
                  <div>AWB: {trackingNumber}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="font-bold text-[#616161] uppercase text-[10px]">Ship To</div>
                  <div className="font-semibold text-[#1A1A1A] mt-0.5">
                    {order.buyerCompany || order.buyerName}
                  </div>
                  <div className="text-[#303030]">{shippingAddress}</div>
                </div>
                <div>
                  <div className="font-bold text-[#616161] uppercase text-[10px]">Bill To</div>
                  <div className="font-semibold text-[#1A1A1A] mt-0.5">{order.buyerEmail}</div>
                  <div className="text-[#303030]">{billingAddress}</div>
                </div>
              </div>

              <table className="w-full text-left border-collapse border border-[#E3E3E3]">
                <thead className="bg-[#F5F5F5] text-[11px]">
                  <tr>
                    <th className="p-2 border-b border-[#E3E3E3]">SKU</th>
                    <th className="p-2 border-b border-[#E3E3E3]">Item</th>
                    <th className="p-2 border-b border-[#E3E3E3] text-right">Qty</th>
                    <th className="p-2 border-b border-[#E3E3E3] text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((li) => (
                    <tr key={li.id} className="border-b border-[#EFEFEF]">
                      <td className="p-2 font-mono">{li.sku}</td>
                      <td className="p-2">
                        {li.title} ({li.variantSpec})
                      </td>
                      <td className="p-2 text-right tabular-nums">{li.quantity}</td>
                      <td className="p-2 text-right tabular-nums">
                        ৳{li.lineTotalBdt.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex justify-end">
                <div className="w-60 space-y-1 tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-[#616161]">Subtotal</span>
                    <span>৳{order.subtotalBdt.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#616161]">Freight ({order.incoterms})</span>
                    <span>৳{order.shippingBdt.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#616161]">Discount</span>
                    <span>-৳{order.discountBdt.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between font-bold text-sm border-t border-[#E3E3E3] pt-1">
                    <span>Total</span>
                    <span>৳{order.totalBdt.toLocaleString()}</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="px-5 py-3 border-t border-[#E3E3E3] bg-[#FAFAFA] flex justify-end">
              <button
                type="button"
                onClick={() => {
                  window.print?.();
                  setSlipOpen(false);
                }}
                className="px-4 py-1.5 rounded-lg bg-[#1A1A1A] text-white font-semibold cursor-pointer"
              >
                Print Sheet
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
