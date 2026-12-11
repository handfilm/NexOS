import {
  COCKPIT_LOCATIONS,
  CockpitLocation,
  CockpitOrder,
  CockpitProduct,
  OrderLineItem,
  StockMovementEntry,
  StockMovementReason,
} from '../types';
import { CockpitSliceCreator, OrdersSlice } from './storeTypes';

function recomputeProductBuckets(product: CockpitProduct): CockpitProduct {
  const locTotals = {
    'Dhaka Floor 01': { available: 0, committed: 0, onHand: 0, incoming: 0 },
    'Dhaka Floor 02': { available: 0, committed: 0, onHand: 0, incoming: 0 },
    'Dhaka Floor 03': { available: 0, committed: 0, onHand: 0, incoming: 0 },
    'Hazaribagh Tannery': { available: 0, committed: 0, onHand: 0, incoming: 0 },
    'Export Bonded Warehouse': { available: 0, committed: 0, onHand: 0, incoming: 0 },
  };

  const variants = product.variants.map((v) => {
    let vAvail = 0;
    let vComm = 0;
    let vInc = 0;
    const nextStock = { ...v.stockByLocation };
    for (const loc of COCKPIT_LOCATIONS) {
      const b = nextStock[loc] || { available: 0, committed: 0, onHand: 0, incoming: 0 };
      const available = Math.max(0, b.available);
      const committed = Math.max(0, b.committed);
      const incoming = Math.max(0, b.incoming);
      nextStock[loc] = { available, committed, onHand: available + committed, incoming };
      vAvail += available;
      vComm += committed;
      vInc += incoming;
      locTotals[loc].available += available;
      locTotals[loc].committed += committed;
      locTotals[loc].onHand += available + committed;
      locTotals[loc].incoming += incoming;
    }
    return {
      ...v,
      stockByLocation: nextStock,
      totalAvailable: vAvail,
      totalCommitted: vComm,
      totalOnHand: vAvail + vComm,
      totalIncoming: vInc,
    };
  });

  const totalAvailable = COCKPIT_LOCATIONS.reduce((s, l) => s + locTotals[l].available, 0);
  const totalCommitted = COCKPIT_LOCATIONS.reduce((s, l) => s + locTotals[l].committed, 0);
  const totalIncoming = COCKPIT_LOCATIONS.reduce((s, l) => s + locTotals[l].incoming, 0);

  return {
    ...product,
    variants,
    locationStock: locTotals,
    totalAvailable,
    totalCommitted,
    totalOnHand: totalAvailable + totalCommitted,
    totalIncoming,
  };
}

function applyInventoryForOrderLines(params: {
  products: CockpitProduct[];
  items: { productId: string; variantId: string; sku: string; qty: number }[];
  location: CockpitLocation;
  mode: 'reserve' | 'fulfill' | 'restock';
  reason: StockMovementReason;
  actor: string;
  reference: string;
}): { nextProducts: CockpitProduct[]; movements: StockMovementEntry[] } {
  const { products, items, location, mode, reason, actor, reference } = params;
  const now = new Date().toISOString();
  const movements: StockMovementEntry[] = [];
  const nextProducts = [...products];

  for (const li of items) {
    if (li.qty <= 0) continue;
    const pIdx = nextProducts.findIndex(
      (p) => p.id === li.productId || p.variants.some((v) => v.sku === li.sku || v.id === li.variantId)
    );
    if (pIdx === -1) continue;
    const prod = nextProducts[pIdx];
    const vIdx = prod.variants.findIndex((v) => v.id === li.variantId || v.sku === li.sku);
    const targetIdx = vIdx >= 0 ? vIdx : 0;
    const variant = prod.variants[targetIdx];
    if (!variant) continue;

    const bucket = variant.stockByLocation[location] || {
      available: 0,
      committed: 0,
      onHand: 0,
      incoming: 0,
    };
    const prevAvail = bucket.available;
    let nextAvail = prevAvail;
    let nextComm = bucket.committed;
    let delta = 0;

    if (mode === 'reserve') {
      const deduct = Math.min(prevAvail, li.qty);
      nextAvail = prevAvail - deduct;
      nextComm = bucket.committed + li.qty;
      delta = -li.qty;
    } else if (mode === 'fulfill') {
      if (bucket.committed >= li.qty) {
        nextComm = bucket.committed - li.qty;
        nextAvail = prevAvail;
      } else {
        const rem = li.qty - bucket.committed;
        nextComm = 0;
        nextAvail = Math.max(0, prevAvail - rem);
      }
      delta = -li.qty;
    } else {
      nextAvail = prevAvail + li.qty;
      delta = li.qty;
    }

    const updatedVariants = prod.variants.map((v, i) =>
      i !== targetIdx
        ? v
        : {
            ...v,
            stockByLocation: {
              ...v.stockByLocation,
              [location]: {
                ...bucket,
                available: nextAvail,
                committed: nextComm,
                onHand: nextAvail + nextComm,
              },
            },
          }
    );

    nextProducts[pIdx] = recomputeProductBuckets({
      ...prod,
      variants: updatedVariants,
      version: prod.version + 1,
      updatedAt: now,
    });

    movements.push({
      id: `stk-${Date.now()}-${movements.length}-${Math.random().toString(36).slice(2, 5)}`,
      timestamp: now,
      brandId: prod.brandId,
      productId: prod.id,
      variantId: variant.id,
      sku: variant.sku,
      location,
      reason,
      delta,
      previousAvailable: prevAvail,
      newAvailable: nextAvail,
      actor,
      reference,
    });
  }

  return { nextProducts, movements };
}

export const createOrdersSlice: CockpitSliceCreator<OrdersSlice> = (set, get) => ({
  orders: [],
  draftOrders: [],
  selectedOrderId: null,

  setSelectedOrderId: (orderId) => set({ selectedOrderId: orderId }),

  updateOrderOptimistic: (orderId, expectedVersion, patch, timelineMessage, timelineKind = 'note') => {
    const current = get().orders;
    const idx = current.findIndex((o) => o.id === orderId);
    if (idx === -1) return { ok: false, error: 'Order not found.' };
    const existing = current[idx];
    if (existing.version !== expectedVersion) {
      return {
        ok: false,
        error: `Concurrency conflict on ${existing.orderNumber}: expected v${expectedVersion}, found v${existing.version}.`,
        conflict: { expectedVersion, actualVersion: existing.version },
      };
    }

    const now = new Date().toISOString();
    const prevSnapshot = [...current];
    const nextTimeline = timelineMessage
      ? [
          ...existing.timeline,
          {
            id: `tl-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            timestamp: now,
            actor: get().activeOperator,
            kind: timelineKind,
            message: timelineMessage,
          },
        ]
      : existing.timeline;

    const updated: CockpitOrder = {
      ...existing,
      ...patch,
      timeline: nextTimeline,
      version: existing.version + 1,
      updatedAt: now,
    };

    const next = [...current];
    next[idx] = updated;
    set({ orders: next });
    get().pushUndo(`Update ${existing.orderNumber}`, () => set({ orders: prevSnapshot }));
    get().appendAudit({
      brandId: existing.brandId,
      entityType: 'order',
      entityId: existing.orderNumber,
      action: 'ORDER_UPDATED',
      summary: timelineMessage || `Updated order ${existing.orderNumber}`,
      prevVersion: existing.version,
      nextVersion: updated.version,
    });
    get().schedulePersist();
    return { ok: true, data: updated };
  },

  captureOrderPayment: (orderId, expectedVersion, amountBdt) => {
    const existing = get().orders.find((o) => o.id === orderId);
    if (!existing) return { ok: false, error: 'Order not found.' };
    if (existing.version !== expectedVersion) {
      return {
        ok: false,
        error: `Concurrency conflict on ${existing.orderNumber}: expected v${expectedVersion}, found v${existing.version}.`,
        conflict: { expectedVersion, actualVersion: existing.version },
      };
    }

    const due = Math.max(0, existing.balanceDueBdt);
    const captureAmt = amountBdt === undefined ? due : Math.min(due, Math.max(0, Math.round(amountBdt)));
    const nextPaid = existing.paidBdt + captureAmt;
    const nextDue = Math.max(0, existing.totalBdt - existing.refundedBdt - nextPaid);
    const nextFinStatus = nextDue === 0 ? ('Paid' as const) : ('Authorized' as const);

    return get().updateOrderOptimistic(
      orderId,
      expectedVersion,
      {
        paidBdt: nextPaid,
        balanceDueBdt: nextDue,
        financialStatus: nextFinStatus,
      },
      `Captured payment ৳${captureAmt.toLocaleString()} (balance due ৳${nextDue.toLocaleString()})`,
      'payment'
    );
  },

  refundOrder: ({ orderId, expectedVersion, amountBdt, reason, restockLocation }) => {
    const currentOrders = get().orders;
    const existing = currentOrders.find((o) => o.id === orderId);
    if (!existing) return { ok: false, error: 'Order not found.' };
    if (existing.version !== expectedVersion) {
      return {
        ok: false,
        error: `Concurrency conflict on ${existing.orderNumber}: expected v${expectedVersion}, found v${existing.version}.`,
        conflict: { expectedVersion, actualVersion: existing.version },
      };
    }

    const maxRefundable = Math.max(0, existing.paidBdt - existing.refundedBdt);
    const refundAmt = Math.min(maxRefundable > 0 ? maxRefundable : existing.totalBdt - existing.refundedBdt, Math.max(1, Math.round(amountBdt)));
    const nextRefunded = existing.refundedBdt + refundAmt;
    const isFull = nextRefunded >= existing.totalBdt || (existing.paidBdt > 0 && nextRefunded >= existing.paidBdt);
    const nextFinStatus = isFull ? ('Refunded' as const) : ('Partially Refunded' as const);
    const nextBalance = Math.max(0, existing.totalBdt - existing.paidBdt);

    const prevProducts = get().products;
    const prevLedger = get().stockLedger;

    if (restockLocation) {
      const restockLines = existing.items.map((li) => ({
        productId: li.productId,
        variantId: li.variantId,
        sku: li.sku,
        qty: Math.max(1, li.fulfilledQuantity || li.quantity),
      }));
      const resInv = applyInventoryForOrderLines({
        products: prevProducts,
        items: restockLines,
        location: restockLocation,
        mode: 'restock',
        reason: 'Restock',
        actor: get().activeOperator,
        reference: `REFUND-${existing.orderNumber}`,
      });
      set({
        products: resInv.nextProducts,
        stockLedger: [...resInv.movements, ...prevLedger].slice(0, 2000),
      });
    }

    const res = get().updateOrderOptimistic(
      orderId,
      expectedVersion,
      {
        refundedBdt: nextRefunded,
        balanceDueBdt: nextBalance,
        financialStatus: nextFinStatus,
      },
      `Issued ${isFull ? 'full' : 'partial'} refund ৳${refundAmt.toLocaleString()} · Reason: ${reason}${restockLocation ? ` · Restocked @ ${restockLocation}` : ''}`,
      'refund'
    );

    if (!res.ok && restockLocation) {
      set({ products: prevProducts, stockLedger: prevLedger });
    }
    return res;
  },

  fulfillOrderLines: ({
    orderId,
    expectedVersion,
    lineQuantities,
    location,
    carrier,
    trackingNumber,
    markDelivered,
  }) => {
    const existing = get().orders.find((o) => o.id === orderId);
    if (!existing) return { ok: false, error: 'Order not found.' };
    if (existing.version !== expectedVersion) {
      return {
        ok: false,
        error: `Concurrency conflict on ${existing.orderNumber}: expected v${expectedVersion}, found v${existing.version}.`,
        conflict: { expectedVersion, actualVersion: existing.version },
      };
    }

    const now = new Date().toISOString();
    const fulfillDeltas: { productId: string; variantId: string; sku: string; qty: number }[] = [];
    let totalFulfilledThisStep = 0;

    const updatedItems: OrderLineItem[] = existing.items.map((li) => {
      const remaining = Math.max(0, li.quantity - li.fulfilledQuantity);
      const requested = Math.min(remaining, Math.max(0, Math.round(lineQuantities[li.id] ?? 0)));
      if (requested > 0) {
        totalFulfilledThisStep += requested;
        fulfillDeltas.push({
          productId: li.productId,
          variantId: li.variantId,
          sku: li.sku,
          qty: requested,
        });
      }
      return {
        ...li,
        fulfilledQuantity: li.fulfilledQuantity + requested,
      };
    });

    const allFulfilled = updatedItems.every((li) => li.fulfilledQuantity >= li.quantity);
    const anyFulfilled = updatedItems.some((li) => li.fulfilledQuantity > 0);
    const nextFulfillmentStatus = allFulfilled
      ? ('Fulfilled' as const)
      : anyFulfilled
        ? ('Partially Fulfilled' as const)
        : ('In Progress' as const);

    const updatedCheckpoints = existing.slaCheckpoints.map((cp) => {
      if (markDelivered || allFulfilled) {
        return { ...cp, completed: true, completedAt: cp.completedAt || now };
      }
      return cp;
    });

    const prevProducts = get().products;
    const prevLedger = get().stockLedger;

    if (fulfillDeltas.length > 0) {
      const invRes = applyInventoryForOrderLines({
        products: prevProducts,
        items: fulfillDeltas,
        location,
        mode: 'fulfill',
        reason: 'Order Fulfilled',
        actor: get().activeOperator,
        reference: existing.orderNumber,
      });
      set({
        products: invRes.nextProducts,
        stockLedger: [...invRes.movements, ...prevLedger].slice(0, 2000),
      });
    }

    const msg = markDelivered
      ? `Marked Delivered via ${carrier || existing.carrier || 'Carrier'} (${trackingNumber || existing.trackingNumber || 'N/A'})`
      : totalFulfilledThisStep > 0
        ? `Fulfilled ${totalFulfilledThisStep} unit(s) from ${location} via ${carrier || 'Dispatch'} (${trackingNumber || 'Pending AWB'})`
        : `Updated dispatch carrier ${carrier} (${trackingNumber || 'No tracking #'})`;

    const res = get().updateOrderOptimistic(
      orderId,
      expectedVersion,
      {
        items: updatedItems,
        fulfillmentStatus: nextFulfillmentStatus,
        carrier: carrier || existing.carrier,
        trackingNumber: trackingNumber || existing.trackingNumber,
        slaCheckpoints: updatedCheckpoints,
      },
      msg,
      'fulfillment'
    );

    if (!res.ok && fulfillDeltas.length > 0) {
      set({ products: prevProducts, stockLedger: prevLedger });
    }
    return res;
  },

  bulkFulfillOrders: (orderIds) => {
    if (orderIds.length === 0) return 0;
    const idSet = new Set(orderIds);
    const prevSnapshot = get().orders;
    const now = new Date().toISOString();
    let changed = 0;

    const next = prevSnapshot.map((o) => {
      if (!idSet.has(o.id) || o.fulfillmentStatus === 'Fulfilled') return o;
      changed += 1;
      return {
        ...o,
        fulfillmentStatus: 'Fulfilled' as const,
        trackingNumber: o.trackingNumber || `TRK-${o.orderNumber.replace(/[^A-Z0-9]/g, '')}`,
        items: o.items.map((li) => ({ ...li, fulfilledQuantity: li.quantity })),
        slaCheckpoints: o.slaCheckpoints.map((cp) => ({
          ...cp,
          completed: true,
          completedAt: cp.completedAt || now,
        })),
        timeline: [
          ...o.timeline,
          {
            id: `tl-ful-${Date.now()}-${changed}`,
            timestamp: now,
            actor: get().activeOperator,
            kind: 'fulfillment' as const,
            message: 'Marked Fulfilled in batch dispatch.',
          },
        ],
        version: o.version + 1,
        updatedAt: now,
      };
    });

    if (changed === 0) return 0;
    set({ orders: next });
    get().pushUndo(`Fulfill ${changed} orders`, () => set({ orders: prevSnapshot }));
    get().appendAudit({
      brandId: get().activeBrand,
      entityType: 'order',
      entityId: `bulk-${changed}`,
      action: 'BULK_ORDERS_FULFILLED',
      summary: `Batch fulfilled ${changed} order(s) and advanced SLA checkpoints.`,
    });
    get().schedulePersist();
    return changed;
  },

  bulkCaptureOrders: (orderIds) => {
    if (orderIds.length === 0) return 0;
    const idSet = new Set(orderIds);
    const prevSnapshot = get().orders;
    const now = new Date().toISOString();
    let changed = 0;

    const next = prevSnapshot.map((o) => {
      if (!idSet.has(o.id) || o.financialStatus === 'Paid' || o.financialStatus === 'Refunded') return o;
      changed += 1;
      return {
        ...o,
        financialStatus: 'Paid' as const,
        paidBdt: o.totalBdt - o.refundedBdt,
        balanceDueBdt: 0,
        timeline: [
          ...o.timeline,
          {
            id: `tl-pay-${Date.now()}-${changed}`,
            timestamp: now,
            actor: get().activeOperator,
            kind: 'payment' as const,
            message: `Captured balance ৳${o.balanceDueBdt.toLocaleString()} in batch settlement.`,
          },
        ],
        version: o.version + 1,
        updatedAt: now,
      };
    });

    if (changed === 0) return 0;
    set({ orders: next });
    get().pushUndo(`Capture payments on ${changed} orders`, () => set({ orders: prevSnapshot }));
    get().appendAudit({
      brandId: get().activeBrand,
      entityType: 'order',
      entityId: `bulk-${changed}`,
      action: 'BULK_PAYMENTS_CAPTURED',
      summary: `Captured payments across ${changed} pending/authorized order(s).`,
    });
    get().schedulePersist();
    return changed;
  },

  bulkTagOrders: (orderIds, tag) => {
    const clean = tag.trim();
    if (!clean || orderIds.length === 0) return 0;
    const idSet = new Set(orderIds);
    const prevSnapshot = get().orders;
    const now = new Date().toISOString();
    let changed = 0;

    const next = prevSnapshot.map((o) => {
      if (!idSet.has(o.id) || o.tags.includes(clean)) return o;
      changed += 1;
      return {
        ...o,
        tags: [...o.tags, clean],
        version: o.version + 1,
        updatedAt: now,
      };
    });

    if (changed === 0) return 0;
    set({ orders: next });
    get().pushUndo(`Tag ${changed} orders "${clean}"`, () => set({ orders: prevSnapshot }));
    get().appendAudit({
      brandId: get().activeBrand,
      entityType: 'order',
      entityId: `bulk-${changed}`,
      action: 'BULK_ORDERS_TAGGED',
      summary: `Applied tag "${clean}" to ${changed} order(s).`,
    });
    get().schedulePersist();
    return changed;
  },

  advanceOrderSlaStage: (orderId, stage, expectedVersion, note) => {
    const target = get().orders.find((o) => o.id === orderId);
    if (!target) return { ok: false, error: 'Order not found.' };
    const now = new Date().toISOString();
    const updatedCheckpoints = target.slaCheckpoints.map((cp) =>
      cp.stage === stage
        ? { ...cp, completed: true, completedAt: now, note: note ?? cp.note }
        : cp
    );
    const allDone = updatedCheckpoints.every((c) => c.completed);
    return get().updateOrderOptimistic(
      orderId,
      expectedVersion,
      {
        slaCheckpoints: updatedCheckpoints,
        fulfillmentStatus: allDone
          ? 'Fulfilled'
          : target.fulfillmentStatus === 'Unfulfilled'
            ? 'In Progress'
            : target.fulfillmentStatus,
      },
      `SLA milestone completed: ${stage}${note ? ` — ${note}` : ''}`,
      'sla'
    );
  },

  addOrderTimelineComment: (orderId, expectedVersion, message) => {
    const clean = message.trim();
    if (!clean) return { ok: false, error: 'Comment message cannot be empty.' };
    return get().updateOrderOptimistic(orderId, expectedVersion, {}, clean, 'note');
  },

  upsertDraftOrder: (draft) => {
    const prevSnapshot = get().draftOrders;
    const exists = prevSnapshot.some((d) => d.id === draft.id);
    const updated = {
      ...draft,
      version: exists ? draft.version + 1 : Math.max(1, draft.version),
      updatedAt: new Date().toISOString(),
    };
    const next = exists
      ? prevSnapshot.map((d) => (d.id === draft.id ? updated : d))
      : [updated, ...prevSnapshot];
    set({ draftOrders: next });
    get().pushUndo(exists ? `Edit draft ${draft.draftNumber}` : `Create draft ${draft.draftNumber}`, () =>
      set({ draftOrders: prevSnapshot })
    );
    get().appendAudit({
      brandId: draft.brandId,
      entityType: 'draft_order',
      entityId: draft.draftNumber,
      action: exists ? 'DRAFT_UPDATED' : 'DRAFT_CREATED',
      summary: `${exists ? 'Updated' : 'Created'} draft quote ${draft.draftNumber} for ${draft.buyerName}.`,
    });
    get().schedulePersist();
  },

  convertDraftToOrder: (draftId) => {
    const draft = get().draftOrders.find((d) => d.id === draftId);
    if (!draft) return { ok: false, error: 'Draft order not found.' };
    if (draft.status === 'Converted') return { ok: false, error: 'Draft already converted.' };

    const now = new Date().toISOString();
    const prevOrders = get().orders;
    const prevDrafts = get().draftOrders;
    const prevProducts = get().products;
    const prevLedger = get().stockLedger;
    const prevBuyers = get().buyers;

    const orderNumber = `#${
      draft.brandId === 'RAWX'
        ? 'RX'
        : draft.brandId === 'ARUTEMIKA'
          ? 'AR'
          : draft.brandId === 'HANDFILM'
            ? 'HF'
            : 'HH'
    }-${20000 + prevOrders.length}`;

    const matchedBuyer = draft.buyerId ? prevBuyers.find((b) => b.id === draft.buyerId) : undefined;

    const newOrder: CockpitOrder = {
      id: `ord-conv-${Date.now()}`,
      brandId: draft.brandId,
      orderNumber,
      buyerId: draft.buyerId || 'buyer-custom',
      buyerName: draft.buyerName,
      buyerEmail: draft.buyerEmail,
      buyerCompany: matchedBuyer?.companyName,
      channel: draft.channel,
      financialStatus: 'Pending',
      fulfillmentStatus: 'Unfulfilled',
      incoterms: draft.incoterms,
      currency: draft.incoterms === 'DOMESTIC' ? 'BDT' : 'USD',
      items: draft.items,
      subtotalBdt: draft.items.reduce((s, i) => s + i.lineTotalBdt, 0),
      discountBdt: draft.discountBdt,
      shippingBdt: draft.freightBdt,
      taxBdt: draft.taxBdt,
      totalBdt: draft.totalBdt,
      paidBdt: 0,
      refundedBdt: 0,
      balanceDueBdt: draft.totalBdt,
      shippingAddress: matchedBuyer?.shippingAddress || 'Assigned from B2B Draft Quote',
      billingAddress: matchedBuyer?.shippingAddress || 'Assigned from B2B Draft Quote',
      isExportSla: draft.incoterms !== 'DOMESTIC' || draft.channel === 'B2B Wholesale',
      slaDueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
      slaCheckpoints: [
        { stage: 'Tech Pack Approved', completed: true, completedAt: now, assignee: 'Tech Desk' },
        { stage: 'Cutting/Hide Selection', completed: false, assignee: 'Dhaka Floor 01' },
        { stage: 'QC / AQL 1.5', completed: false, assignee: 'AQL QA Team' },
        { stage: 'Dispatched', completed: false, assignee: 'Export Dispatch' },
      ],
      tags: ['Converted-Draft', draft.incoterms, draft.channel],
      notes: draft.notes,
      timeline: [
        {
          id: `tl-conv-${Date.now()}`,
          timestamp: now,
          actor: get().activeOperator,
          kind: 'created',
          message: `Converted from draft ${draft.draftNumber} into active order ${orderNumber} & committed inventory.`,
        },
      ],
      version: 1,
      createdAt: now,
      updatedAt: now,
    };

    // Reserve inventory on Dhaka Floor 01 for catalog items
    const invRes = applyInventoryForOrderLines({
      products: prevProducts,
      items: draft.items.map((li) => ({
        productId: li.productId,
        variantId: li.variantId,
        sku: li.sku,
        qty: li.quantity,
      })),
      location: 'Dhaka Floor 01',
      mode: 'reserve',
      reason: 'Order Commit',
      actor: get().activeOperator,
      reference: orderNumber,
    });

    const nextBuyers = matchedBuyer
      ? prevBuyers.map((b) =>
          b.id === matchedBuyer.id
            ? {
                ...b,
                ordersCount: b.ordersCount + 1,
                lifetimeSpendBdt: b.lifetimeSpendBdt + draft.totalBdt,
                version: b.version + 1,
                updatedAt: now,
              }
            : b
        )
      : prevBuyers;

    set({
      orders: [newOrder, ...prevOrders],
      draftOrders: prevDrafts.map((d) =>
        d.id === draftId ? { ...d, status: 'Converted' as const, version: d.version + 1, updatedAt: now } : d
      ),
      products: invRes.nextProducts,
      stockLedger: [...invRes.movements, ...prevLedger].slice(0, 2000),
      buyers: nextBuyers,
    });

    get().pushUndo(`Convert draft ${draft.draftNumber}`, () =>
      set({
        orders: prevOrders,
        draftOrders: prevDrafts,
        products: prevProducts,
        stockLedger: prevLedger,
        buyers: prevBuyers,
      })
    );
    get().appendAudit({
      brandId: draft.brandId,
      entityType: 'order',
      entityId: orderNumber,
      action: 'DRAFT_CONVERTED',
      summary: `Converted draft ${draft.draftNumber} into active order ${orderNumber} (৳${draft.totalBdt.toLocaleString()}) & committed ${invRes.movements.length} SKU(s).`,
      nextVersion: 1,
    });
    get().schedulePersist();
    return { ok: true, data: newOrder };
  },
});
