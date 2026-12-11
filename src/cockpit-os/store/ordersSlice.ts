import { CockpitOrder } from '../types';
import { CockpitSliceCreator, OrdersSlice } from './storeTypes';

export const createOrdersSlice: CockpitSliceCreator<OrdersSlice> = (set, get) => ({
  orders: [],
  draftOrders: [],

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

  advanceOrderSlaStage: (orderId, stage, expectedVersion) => {
    const target = get().orders.find((o) => o.id === orderId);
    if (!target) return { ok: false, error: 'Order not found.' };
    const now = new Date().toISOString();
    const updatedCheckpoints = target.slaCheckpoints.map((cp) =>
      cp.stage === stage ? { ...cp, completed: true, completedAt: now } : cp
    );
    const allDone = updatedCheckpoints.every((c) => c.completed);
    return get().updateOrderOptimistic(
      orderId,
      expectedVersion,
      {
        slaCheckpoints: updatedCheckpoints,
        fulfillmentStatus: allDone ? 'Fulfilled' : 'In Progress',
      },
      `SLA milestone completed: ${stage}`,
      'sla'
    );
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
    const orderNumber = `#${draft.brandId === 'RAWX' ? 'RX' : draft.brandId === 'ARUTEMIKA' ? 'AR' : draft.brandId === 'HANDFILM' ? 'HF' : 'HH'}-${20000 + prevOrders.length}`;

    const newOrder: CockpitOrder = {
      id: `ord-conv-${Date.now()}`,
      brandId: draft.brandId,
      orderNumber,
      buyerId: draft.buyerId || 'buyer-custom',
      buyerName: draft.buyerName,
      buyerEmail: draft.buyerEmail,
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
      shippingAddress: 'Assigned from B2B Draft Quote',
      billingAddress: 'Assigned from B2B Draft Quote',
      isExportSla: draft.incoterms !== 'DOMESTIC',
      slaCheckpoints: [
        { stage: 'Tech Pack Approved', completed: true, completedAt: now, assignee: 'Tech Desk' },
        { stage: 'Cutting/Hide Selection', completed: false, assignee: 'Dhaka Floor 01' },
        { stage: 'QC / AQL 1.5', completed: false, assignee: 'AQL QA Team' },
        { stage: 'Dispatched', completed: false, assignee: 'Export Dispatch' },
      ],
      tags: ['Converted-Draft', draft.incoterms],
      notes: draft.notes,
      timeline: [
        {
          id: `tl-conv-${Date.now()}`,
          timestamp: now,
          actor: get().activeOperator,
          kind: 'created',
          message: `Converted from draft ${draft.draftNumber} into active order ${orderNumber}.`,
        },
      ],
      version: 1,
      createdAt: now,
      updatedAt: now,
    };

    set({
      orders: [newOrder, ...prevOrders],
      draftOrders: prevDrafts.map((d) =>
        d.id === draftId ? { ...d, status: 'Converted' as const, version: d.version + 1, updatedAt: now } : d
      ),
    });

    get().pushUndo(`Convert draft ${draft.draftNumber}`, () =>
      set({ orders: prevOrders, draftOrders: prevDrafts })
    );
    get().appendAudit({
      brandId: draft.brandId,
      entityType: 'order',
      entityId: orderNumber,
      action: 'DRAFT_CONVERTED',
      summary: `Converted draft ${draft.draftNumber} into active order ${orderNumber} (৳${draft.totalBdt.toLocaleString()}).`,
      nextVersion: 1,
    });
    get().schedulePersist();
    return { ok: true, data: newOrder };
  },
});
