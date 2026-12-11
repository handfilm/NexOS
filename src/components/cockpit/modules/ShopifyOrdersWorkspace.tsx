import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Download,
  FileText,
  Truck,
  CheckCircle2,
  X,
  Mail,
  MessageCircle,
  PackageCheck,
  CreditCard,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
} from 'lucide-react';
import { OrdersSubTab } from '../shopifyCockpitConfig';
import {
  AbandonedCheckoutRecord,
  AdminPersistedState,
  DraftOrderRecord,
  commitOrderInventory,
} from '../adminStateStore';
import {
  OrderRecord,
  createOrderTimelineEvent,
  saveOrder,
} from '../../../lib/persistence';
import { Orders } from '../../BuyerDashboard/Orders';
import { CockpitDrawerPayload } from '../CockpitActionDrawer';
import { OrderDetailDrawer } from './OrderDetailDrawer';
import { OrdersStudioWorkspace } from '../../../cockpit-os/components/orders/OrdersStudioWorkspace';
import { useCockpitStore } from '../../../cockpit-os/store/useCockpitStore';

export interface ShopifyOrdersWorkspaceProps {
  subTab: OrdersSubTab;
  onChangeSubTab: (t: OrdersSubTab) => void;
  orders: OrderRecord[];
  adminState: AdminPersistedState;
  onUpdateAdminState: (updater: (prev: AdminPersistedState) => AdminPersistedState) => void;
  onOpenDrawer: (payload: CockpitDrawerPayload) => void;
  onOpenLogistics: () => void;
}

interface DraftLineBuilder {
  id: string;
  productId: string;
  sku: string;
  title: string;
  variantTitle?: string;
  quantity: number;
  price: number;
}

export const ShopifyOrdersWorkspace: React.FC<ShopifyOrdersWorkspaceProps> = ({
  subTab,
  onChangeSubTab,
  orders,
  adminState,
  onUpdateAdminState,
  onOpenDrawer,
  onOpenLogistics,
}) => {
  const [filterTab, setFilterTab] = useState<'all' | 'unfulfilled' | 'unpaid' | 'partial_refund' | 'open' | 'fulfilled'>('all');
  const [channelFilter, setChannelFilter] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | '7d' | '30d'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'total_desc' | 'total_asc' | 'order_num'>('newest');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);

  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [legacyOrdersMode, setLegacyOrdersMode] = useState(false);

  const storeActiveBrand = useCockpitStore((s) => s.activeBrand);
  const storeOrders = useCockpitStore((s) => s.orders);
  const storeDrafts = useCockpitStore((s) => s.draftOrders);
  const scopedStoreOrdersCount = useMemo(
    () =>
      storeActiveBrand === 'ALL'
        ? storeOrders.length
        : storeOrders.filter((o) => o.brandId === storeActiveBrand).length,
    [storeActiveBrand, storeOrders]
  );
  const scopedStoreDraftsCount = useMemo(
    () =>
      storeActiveBrand === 'ALL'
        ? storeDrafts.length
        : storeDrafts.filter((d) => d.brandId === storeActiveBrand).length,
    [storeActiveBrand, storeDrafts]
  );

  const [toast, setToast] = useState<string | null>(null);

  const firstProd = adminState.products[0];
  const [newOrderForm, setNewOrderForm] = useState({
    customerName: '',
    companyName: '',
    phone: '',
    email: '',
    city: 'Dhaka',
    address: '',
    channel: 'Online Store',
    courier: 'Steadfast',
    paymentStatus: 'paid' as 'paid' | 'pending' | 'partially_paid',
    discountBdt: 0,
    shippingBdt: 80,
    taxBdt: 0,
    slaNotes: '',
    saveAsDraft: false,
    selectedBuyerId: '',
  });
  const [builderLines, setBuilderLines] = useState<DraftLineBuilder[]>(() =>
    firstProd
      ? [
          {
            id: `bl-${Date.now()}`,
            productId: firstProd.id,
            sku: firstProd.sku,
            title: firstProd.title,
            variantTitle: firstProd.variants?.[0]?.title,
            quantity: 1,
            price: firstProd.priceBdt,
          },
        ]
      : []
  );

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const actor = adminState.settings.profile.name || 'Rakib Himon';

  const channels = useMemo(() => {
    const base = ['Online Store', 'B2B Export', 'Arutemika', 'Quick Sale POS', 'WhatsApp', 'Direct'];
    orders.forEach((o) => {
      const s = String(o.source || '').trim();
      if (s && !base.includes(s)) base.push(s);
    });
    return base;
  }, [orders]);

  const metrics = useMemo(() => {
    const totalOrders = orders.length;
    let itemsOrdered = 0;
    let fulfilled = 0;
    let delivered = 0;
    let refunds = 0;
    let netRevenue = 0;
    for (const o of orders) {
      const li = Array.isArray(o.lineItems) ? o.lineItems : [];
      itemsOrdered += li.length > 0 ? li.reduce((s: number, it: any) => s + Number(it.quantity || 1), 0) : 1;
      const fs = String(o.fulfillmentStatus || 'unfulfilled').toLowerCase();
      const st = String(o.status || '').toLowerCase();
      const ps = String(o.paymentStatus || '').toLowerCase();
      if (fs === 'fulfilled' || st === 'completed') fulfilled += 1;
      if (st === 'delivered' || st === 'completed') delivered += 1;
      if (ps.includes('refund') || Number(o.refundedBdt || 0) > 0) refunds += 1;
      if (st !== 'cancelled') {
        netRevenue += Math.max(0, Number(o.total || 0) - Number(o.refundedBdt || 0));
      }
    }
    return {
      totalOrders,
      itemsOrdered,
      returns: refunds,
      fulfilled,
      delivered,
      netRevenue,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();
    const list = orders.filter((o) => {
      const fs = String(o.fulfillmentStatus || 'unfulfilled').toLowerCase();
      const ps = String(o.paymentStatus || 'pending').toLowerCase();
      const st = String(o.status || 'open').toLowerCase();
      const ch = String(o.source || 'Online Store');

      if (filterTab === 'unfulfilled' && fs === 'fulfilled') return false;
      if (filterTab === 'unpaid' && ps === 'paid') return false;
      if (filterTab === 'partial_refund' && !ps.includes('partial') && !ps.includes('refund')) return false;
      if (filterTab === 'fulfilled' && fs !== 'fulfilled') return false;
      if (filterTab === 'open' && (st === 'completed' || st === 'cancelled')) return false;

      if (channelFilter !== 'ALL' && ch.toLowerCase() !== channelFilter.toLowerCase()) return false;

      if (dateFilter !== 'all') {
        const ts = new Date(String(o.createdAt || '')).getTime();
        if (Number.isFinite(ts)) {
          const ageDays = (now - ts) / (1000 * 60 * 60 * 24);
          if (dateFilter === 'today' && ageDays > 1) return false;
          if (dateFilter === '7d' && ageDays > 7) return false;
          if (dateFilter === '30d' && ageDays > 30) return false;
        }
      }

      if (!q) return true;
      const snap = (o.customerSnapshot || {}) as Record<string, any>;
      const lineMatch = Array.isArray(o.lineItems)
        ? o.lineItems.some(
            (li: any) =>
              String(li.title || '').toLowerCase().includes(q) ||
              String(li.sku || '').toLowerCase().includes(q)
          )
        : false;
      return (
        String(o.orderNumber || o.id).toLowerCase().includes(q) ||
        String(o.customerName || snap.name || '').toLowerCase().includes(q) ||
        String(o.companyName || '').toLowerCase().includes(q) ||
        String(snap.phone || '').toLowerCase().includes(q) ||
        String(snap.city || '').toLowerCase().includes(q) ||
        String(o.trackingNumber || '').toLowerCase().includes(q) ||
        lineMatch
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'total_desc') return Number(b.total || 0) - Number(a.total || 0);
      if (sortBy === 'total_asc') return Number(a.total || 0) - Number(b.total || 0);
      if (sortBy === 'order_num') {
        return String(a.orderNumber || a.id).localeCompare(String(b.orderNumber || b.id));
      }
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });
  }, [orders, filterTab, channelFilter, dateFilter, search, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedOrders = useMemo(
    () => filteredOrders.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredOrders, safePage, pageSize]
  );

  const builderTotals = useMemo(() => {
    const subtotal = builderLines.reduce((s, l) => s + l.price * l.quantity, 0);
    const total = Math.max(
      0,
      subtotal - (Number(newOrderForm.discountBdt) || 0) + (Number(newOrderForm.shippingBdt) || 0) + (Number(newOrderForm.taxBdt) || 0)
    );
    return { subtotal, total };
  }, [builderLines, newOrderForm.discountBdt, newOrderForm.shippingBdt, newOrderForm.taxBdt]);

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (builderLines.length === 0) return;

    if (newOrderForm.saveAsDraft) {
      const newDraft: DraftOrderRecord = {
        id: `draft-${Date.now()}`,
        draftNumber: `#D${Math.floor(1050 + Math.random() * 900)}`,
        customerName: newOrderForm.customerName || newOrderForm.companyName || 'Walk-in Buyer',
        customerEmail: newOrderForm.email || 'buyer@atelierpartner.com',
        itemsSummary: builderLines.map((l) => `${l.quantity}× ${l.title}`).join(', '),
        status: 'Open',
        totalBdt: builderTotals.total,
        createdAt: new Date().toISOString(),
      };
      onUpdateAdminState((p) => ({ ...p, draftOrders: [newDraft, ...p.draftOrders] }));
      setCreateModalOpen(false);
      onChangeSubTab('drafts');
      notify(`Draft ${newDraft.draftNumber} saved (৳${builderTotals.total.toLocaleString()}).`);
      return;
    }

    const orderNum = `${adminState.settings.general.orderPrefix || '#HH-'}${Date.now().toString().slice(-4)}`;
    const lineItems = builderLines.map((l) => ({
      productId: l.productId,
      sku: l.sku,
      title: l.title,
      variantTitle: l.variantTitle,
      quantity: l.quantity,
      price: l.price,
      total: l.price * l.quantity,
      fulfilled: false,
    }));

    // Reserve inventory commitments automatically
    onUpdateAdminState((prev) => {
      const res = commitOrderInventory(prev.products, lineItems, 'reserve', actor);
      return { ...prev, products: res.products };
    });

    const paidAmt =
      newOrderForm.paymentStatus === 'paid'
        ? builderTotals.total
        : newOrderForm.paymentStatus === 'partially_paid'
          ? Math.round(builderTotals.total * 0.5)
          : 0;

    const initialEvent = createOrderTimelineEvent(
      [],
      'created',
      `Created order ${orderNum} (${lineItems.length} line items, ৳${builderTotals.total.toLocaleString()}) & reserved stock`,
      actor,
      { channel: newOrderForm.channel, courier: newOrderForm.courier }
    );

    const record: OrderRecord = {
      id: `ord_${Date.now()}`,
      orderNumber: orderNum,
      _rev: 1,
      source: newOrderForm.channel,
      customerName: newOrderForm.customerName || newOrderForm.companyName || 'Walk-in Buyer',
      companyName: newOrderForm.companyName || undefined,
      customerSnapshot: {
        name: newOrderForm.customerName || 'Walk-in Buyer',
        phone: newOrderForm.phone || '+880 1700-000000',
        email: newOrderForm.email || '',
        city: newOrderForm.city,
        address: newOrderForm.address || newOrderForm.city,
      },
      lineItems,
      subtotal: builderTotals.subtotal,
      discount: Number(newOrderForm.discountBdt) || 0,
      shipping: Number(newOrderForm.shippingBdt) || 0,
      tax: Number(newOrderForm.taxBdt) || 0,
      total: builderTotals.total,
      paidAmount: paidAmt,
      dueAmount: Math.max(0, builderTotals.total - paidAmt),
      courier: newOrderForm.courier,
      slaNotes: newOrderForm.slaNotes,
      notes: newOrderForm.slaNotes,
      paymentStatus: newOrderForm.paymentStatus,
      fulfillmentStatus: 'unfulfilled',
      status: 'open',
      timeline: [initialEvent],
      createdAt: new Date().toISOString(),
    };

    await saveOrder(record);
    window.dispatchEvent(new CustomEvent('nexus:save-order', { detail: { order: record } }));
    setCreateModalOpen(false);
    setNewOrderForm({
      ...newOrderForm,
      customerName: '',
      companyName: '',
      phone: '',
      email: '',
      address: '',
      slaNotes: '',
      discountBdt: 0,
    });
    notify(`Order ${orderNum} created & inventory reserved (৳${builderTotals.total.toLocaleString()}).`);
  };

  const handleBulkAction = async (mode: 'capture' | 'fulfill') => {
    const targets = orders.filter((o) => selectedOrderIds.includes(String(o.id || o.orderNumber)));
    if (targets.length === 0) return;
    let processed = 0;

    for (const ord of targets) {
      if (mode === 'capture' && String(ord.paymentStatus || '').toLowerCase() !== 'paid') {
        const ev = createOrderTimelineEvent(
          ord.timeline,
          'payment',
          `Bulk payment capture (৳${Number(ord.total || 0).toLocaleString()})`,
          actor
        );
        const updated: OrderRecord = {
          ...ord,
          paymentStatus: 'paid',
          paidAmount: Number(ord.total || 0),
          dueAmount: 0,
          _rev: Number(ord._rev || 1) + 1,
          timeline: [...(ord.timeline || []), ev],
          updatedAt: new Date().toISOString(),
        };
        await saveOrder(updated);
        window.dispatchEvent(new CustomEvent('nexus:save-order', { detail: { order: updated } }));
        processed += 1;
      }

      if (mode === 'fulfill' && String(ord.fulfillmentStatus || '').toLowerCase() !== 'fulfilled') {
        const items: any[] = Array.isArray(ord.lineItems) ? ord.lineItems : [];
        if (items.length > 0) {
          onUpdateAdminState((prev) => {
            const res = commitOrderInventory(prev.products, items, 'fulfill', actor);
            return { ...prev, products: res.products };
          });
        }
        const ev = createOrderTimelineEvent(
          ord.timeline,
          'fulfillment',
          'Bulk order fulfillment & stock commitment completed',
          actor
        );
        const updated: OrderRecord = {
          ...ord,
          fulfillmentStatus: 'fulfilled',
          status: 'completed',
          lineItems: items.map((li) => ({ ...li, fulfilled: true })),
          _rev: Number(ord._rev || 1) + 1,
          timeline: [...(ord.timeline || []), ev],
          updatedAt: new Date().toISOString(),
        };
        await saveOrder(updated);
        window.dispatchEvent(new CustomEvent('nexus:save-order', { detail: { order: updated } }));
        processed += 1;
      }
    }

    setSelectedOrderIds([]);
    notify(
      mode === 'capture'
        ? `Captured payment on ${processed} order(s).`
        : `Fulfilled ${processed} order(s) and updated inventory.`
    );
  };

  const exportCsv = (onlySelected = false) => {
    const source =
      onlySelected && selectedOrderIds.length > 0
        ? filteredOrders.filter((o) => selectedOrderIds.includes(String(o.id || o.orderNumber)))
        : filteredOrders;
    const header = 'Order,Date,Customer,Channel,Subtotal_BDT,Shipping_BDT,Total_BDT,Refunded_BDT,Payment,Fulfillment,Status,Rev\n';
    const rows = source
      .map((o) => {
        const snap = (o.customerSnapshot || {}) as any;
        return `"${o.orderNumber || o.id}","${o.createdAt || ''}","${String(o.customerName || snap.name || 'Buyer').replace(/"/g, '""')}","${o.source || 'Online Store'}",${Number(o.subtotal || o.total || 0)},${Number(o.shipping || 0)},${Number(o.total || 0)},${Number(o.refundedBdt || 0)},"${o.paymentStatus || 'pending'}","${o.fulfillmentStatus || 'unfulfilled'}","${o.status || 'open'}",${Number(o._rev || 1)}`;
      })
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hands-and-head-orders-${onlySelected ? 'selected' : 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${source.length} order(s) to CSV.`);
  };

  const convertDraftToOrder = async (draft: DraftOrderRecord) => {
    const orderNum = draft.draftNumber.replace('D', 'HH-');
    const ev = createOrderTimelineEvent(
      [],
      'created',
      `Converted draft ${draft.draftNumber} into live order ${orderNum}`,
      actor
    );
    const matchedProd = adminState.products.find((p) =>
      draft.itemsSummary.toLowerCase().includes(p.title.toLowerCase())
    );
    const lineItems = [
      {
        productId: matchedProd?.id || '',
        sku: matchedProd?.sku || 'DRAFT-CONV',
        title: draft.itemsSummary,
        quantity: 1,
        price: draft.totalBdt,
        total: draft.totalBdt,
      },
    ];
    if (matchedProd) {
      onUpdateAdminState((prev) => ({
        ...prev,
        products: commitOrderInventory(prev.products, lineItems, 'reserve', actor).products,
      }));
    }

    const newOrd: OrderRecord = {
      id: `ord_${Date.now()}`,
      orderNumber: orderNum,
      _rev: 1,
      source: 'B2B Export',
      customerName: draft.customerName,
      customerSnapshot: { name: draft.customerName, email: draft.customerEmail, city: 'Dhaka' },
      lineItems,
      paymentStatus: 'paid',
      paidAmount: draft.totalBdt,
      fulfillmentStatus: 'unfulfilled',
      status: 'open',
      total: draft.totalBdt,
      timeline: [ev],
      createdAt: new Date().toISOString(),
    };
    await saveOrder(newOrd);
    window.dispatchEvent(new CustomEvent('nexus:save-order', { detail: { order: newOrd } }));
    onUpdateAdminState((prev) => ({
      ...prev,
      draftOrders: prev.draftOrders.map((d) => (d.id === draft.id ? { ...d, status: 'Completed' } : d)),
    }));
    notify(`Draft ${draft.draftNumber} converted to live order ${newOrd.orderNumber}.`);
  };

  const sendCheckoutRecovery = (chk: AbandonedCheckoutRecord, channel: 'Email sent' | 'WhatsApp sent') => {
    onUpdateAdminState((prev) => ({
      ...prev,
      abandonedCheckouts: prev.abandonedCheckouts.map((c) =>
        c.id === chk.id ? { ...c, recoveryStatus: channel } : c
      ),
    }));
    notify(`Recovery link sent to ${chk.customerName} (${channel}).`);
  };

  return (
    <div className="space-y-4">
      {/* Header & Sub-Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#1A1A1A]">Orders</h1>
          <div className="flex flex-wrap items-center gap-1 mt-2">
            {(
              [
                ['orders', `Orders (${scopedStoreOrdersCount || orders.length})`],
                ['drafts', `Drafts (${scopedStoreDraftsCount || adminState.draftOrders.length})`],
                ['abandoned', `Abandoned checkouts (${adminState.abandonedCheckouts.length})`],
                ['legacy_ledger', 'Settlement Ledger'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => onChangeSubTab(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  subTab === id
                    ? 'bg-[#303030] text-white'
                    : 'bg-white border border-[#E3E3E3] text-[#303030] hover:bg-[#F7F7F7]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(subTab === 'orders' || subTab === 'drafts') && (
            <button
              type="button"
              onClick={() => setLegacyOrdersMode((v) => !v)}
              className="shopify-btn-outline px-3 py-2 text-xs font-semibold text-[#008060] cursor-pointer"
            >
              {legacyOrdersMode ? 'Switch to Cockpit OS Studio' : 'Legacy Single-Site View'}
            </button>
          )}
          {((subTab !== 'orders' && subTab !== 'drafts') || legacyOrdersMode) && (
            <>
              <button
                type="button"
                onClick={() => exportCsv(false)}
                className="shopify-btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export</span>
              </button>
              <button
                type="button"
                onClick={onOpenLogistics}
                className="shopify-btn-outline px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Truck className="w-3.5 h-3.5" />
                <span>Courier Slips &amp; COD</span>
              </button>
              <button
                type="button"
                onClick={() => (window as any).openQuickSale?.()}
                className="shopify-btn-outline px-3.5 py-2 text-xs cursor-pointer"
              >
                Quick Sale POS
              </button>
              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="shopify-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create order</span>
              </button>
            </>
          )}
        </div>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-xl bg-[#CDFEE1] border border-[#95E4B8] text-[#0C5132] text-xs font-semibold flex items-center justify-between">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            {toast}
          </span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {!legacyOrdersMode && (subTab === 'orders' || subTab === 'drafts') ? (
        <OrdersStudioWorkspace
          mode={subTab}
          onOpenLogistics={onOpenLogistics}
          onChangeMode={(m) => onChangeSubTab(m)}
        />
      ) : subTab === 'legacy_ledger' ? (
        <div className="bg-[#0a0a0a] rounded-xl p-4 border border-[#242424]">
          <Orders />
        </div>
      ) : subTab === 'drafts' ? (
        <div className="shopify-card overflow-hidden">
          <div className="p-4 border-b border-[#EFEFEF] flex items-center justify-between">
            <div className="text-sm font-bold text-[#1A1A1A]">Draft Orders</div>
            <button
              type="button"
              onClick={() => {
                setNewOrderForm((p) => ({ ...p, saveAsDraft: true }));
                setCreateModalOpen(true);
              }}
              className="shopify-btn-primary px-3.5 py-1.5 text-xs cursor-pointer"
            >
              + New draft
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F7F7F7] border-b border-[#E3E3E3] text-[#616161]">
                  <th className="p-3 font-semibold">Draft</th>
                  <th className="p-3 font-semibold">Customer</th>
                  <th className="p-3 font-semibold">Items</th>
                  <th className="p-3 font-semibold">Status</th>
                  <th className="p-3 font-semibold text-right">Total</th>
                  <th className="p-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFEF]">
                {adminState.draftOrders.map((d) => (
                  <tr key={d.id} className="hover:bg-[#FAFAFA]">
                    <td className="p-3 font-bold text-[#303030]">{d.draftNumber}</td>
                    <td className="p-3">
                      <div className="font-semibold text-[#303030]">{d.customerName}</div>
                      <div className="text-[11px] text-[#616161]">{d.customerEmail}</div>
                    </td>
                    <td className="p-3 text-[#616161]">{d.itemsSummary}</td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          d.status === 'Completed'
                            ? 'bg-[#CDFEE1] text-[#0C5132]'
                            : d.status === 'Invoice sent'
                              ? 'bg-[#E0F0FF] text-[#00527C]'
                              : 'bg-[#FFF1E3] text-[#5E4200]'
                        }`}
                      >
                        {d.status}
                      </span>
                    </td>
                    <td className="p-3 text-right font-semibold tabular-nums">৳{d.totalBdt.toLocaleString()}</td>
                    <td className="p-3 text-right">
                      {d.status !== 'Completed' && (
                        <div className="inline-flex items-center gap-1.5">
                          {d.status === 'Open' && (
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateAdminState((p) => ({
                                  ...p,
                                  draftOrders: p.draftOrders.map((x) =>
                                    x.id === d.id ? { ...x, status: 'Invoice sent' } : x
                                  ),
                                }));
                                notify(`Invoice marked sent for ${d.draftNumber}.`);
                              }}
                              className="px-2.5 py-1 rounded-lg border border-[#D4D4D4] bg-white text-[11px] font-semibold cursor-pointer"
                            >
                              Send invoice
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void convertDraftToOrder(d)}
                            className="px-3 py-1 rounded-full bg-[#303030] text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Mark paid &amp; create order
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : subTab === 'abandoned' ? (
        <div className="shopify-card overflow-hidden">
          <div className="p-4 border-b border-[#EFEFEF] flex items-center justify-between">
            <div>
              <div className="text-sm font-bold text-[#1A1A1A]">Abandoned Checkouts</div>
              <div className="text-xs text-[#616161]">Recover high-intent shoppers via Email or WhatsApp link</div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F7F7F7] border-b border-[#E3E3E3] text-[#616161]">
                  <th className="p-3 font-semibold">Checkout</th>
                  <th className="p-3 font-semibold">Customer</th>
                  <th className="p-3 font-semibold">Region</th>
                  <th className="p-3 font-semibold">Items</th>
                  <th className="p-3 font-semibold">Recovery</th>
                  <th className="p-3 font-semibold text-right">Total</th>
                  <th className="p-3 font-semibold text-right">Send recovery</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEFEF]">
                {adminState.abandonedCheckouts.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FAFAFA]">
                    <td className="p-3 font-bold text-[#303030]">
                      {c.checkoutId}
                      <div className="text-[11px] font-normal text-[#616161]">{c.abandonedAt}</div>
                    </td>
                    <td className="p-3">
                      <div className="font-semibold text-[#303030]">{c.customerName}</div>
                      <div className="text-[11px] text-[#616161]">{c.emailOrPhone}</div>
                    </td>
                    <td className="p-3 text-[#616161]">{c.region}</td>
                    <td className="p-3 text-[#616161]">{c.itemsSummary}</td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          c.recoveryStatus === 'Not sent'
                            ? 'bg-[#FFF1E3] text-[#5E4200]'
                            : 'bg-[#CDFEE1] text-[#0C5132]'
                        }`}
                      >
                        {c.recoveryStatus}
                      </span>
                    </td>
                    <td className="p-3 text-right font-semibold tabular-nums">৳{c.totalBdt.toLocaleString()}</td>
                    <td className="p-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => sendCheckoutRecovery(c, 'Email sent')}
                          className="px-2.5 py-1 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F7F7F7] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Mail className="w-3 h-3" />
                          Email
                        </button>
                        <button
                          type="button"
                          onClick={() => sendCheckoutRecovery(c, 'WhatsApp sent')}
                          className="px-2.5 py-1 rounded-lg bg-[#303030] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <MessageCircle className="w-3 h-3" />
                          WhatsApp
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <>
          {/* Live Orders Metrics Bar */}
          <div className="shopify-card p-3 sm:p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div>
              <div className="text-[11px] text-[#616161] font-medium">Orders</div>
              <div className="text-lg font-bold text-[#1A1A1A] tabular-nums">{metrics.totalOrders}</div>
            </div>
            <div>
              <div className="text-[11px] text-[#616161] font-medium">Net Revenue</div>
              <div className="text-lg font-bold text-[#0C5132] tabular-nums">৳{metrics.netRevenue.toLocaleString()}</div>
            </div>
            <div>
              <div className="text-[11px] text-[#616161] font-medium">Items ordered</div>
              <div className="text-lg font-bold text-[#1A1A1A] tabular-nums">{metrics.itemsOrdered}</div>
            </div>
            <div>
              <div className="text-[11px] text-[#616161] font-medium">Orders fulfilled</div>
              <div className="text-lg font-bold text-[#1A1A1A] tabular-nums">{metrics.fulfilled}</div>
            </div>
            <div>
              <div className="text-[11px] text-[#616161] font-medium">Refunds / Returns</div>
              <div className="text-lg font-bold text-[#8E1F0B] tabular-nums">{metrics.returns}</div>
            </div>
            <div>
              <div className="text-[11px] text-[#616161] font-medium">Orders delivered</div>
              <div className="text-lg font-bold text-[#1A1A1A] tabular-nums">{metrics.delivered}</div>
            </div>
          </div>

          {/* Search, Multi-Facet Filter Bar & Orders Table */}
          <div className="shopify-card overflow-hidden">
            <div className="p-3 border-b border-[#EFEFEF] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      ['all', 'All'],
                      ['unfulfilled', 'Unfulfilled'],
                      ['unpaid', 'Unpaid'],
                      ['partial_refund', 'Partial / Refunded'],
                      ['open', 'Open'],
                      ['fulfilled', 'Fulfilled'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setFilterTab(key);
                        setPage(1);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        filterTab === key ? 'bg-[#EFEFEF] text-[#1A1A1A]' : 'text-[#616161] hover:bg-[#F7F7F7]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={channelFilter}
                    onChange={(e) => {
                      setChannelFilter(e.target.value);
                      setPage(1);
                    }}
                    aria-label="Filter by channel"
                    className="px-2.5 py-1.5 rounded-lg border border-[#D4D4D4] bg-white text-xs font-medium"
                  >
                    <option value="ALL">Channel: All</option>
                    {channels.map((ch) => (
                      <option key={ch} value={ch}>
                        {ch}
                      </option>
                    ))}
                  </select>

                  <select
                    value={dateFilter}
                    onChange={(e) => {
                      setDateFilter(e.target.value as any);
                      setPage(1);
                    }}
                    aria-label="Filter by date range"
                    className="px-2.5 py-1.5 rounded-lg border border-[#D4D4D4] bg-white text-xs font-medium"
                  >
                    <option value="all">Date: All time</option>
                    <option value="today">Today (24h)</option>
                    <option value="7d">Last 7 days</option>
                    <option value="30d">Last 30 days</option>
                  </select>

                  <div className="inline-flex items-center gap-1 border border-[#D4D4D4] rounded-lg px-2 py-1 bg-white">
                    <ArrowUpDown className="w-3.5 h-3.5 text-[#616161]" />
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as any)}
                      aria-label="Sort orders"
                      className="border-0 text-xs font-semibold text-[#303030] bg-transparent focus:outline-none cursor-pointer"
                    >
                      <option value="newest">Sort: Newest</option>
                      <option value="total_desc">Sort: Highest Total</option>
                      <option value="total_asc">Sort: Lowest Total</option>
                      <option value="order_num">Sort: Order #</option>
                    </select>
                  </div>

                  <div className="relative min-w-[230px]">
                    <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                      }}
                      placeholder="Search order #, buyer, SKU, AWB..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#D4D4D4] text-xs"
                    />
                  </div>
                </div>
              </div>

              {selectedOrderIds.length > 0 && (
                <div className="p-2.5 rounded-xl bg-[#F4F4F4] border border-[#D4D4D4] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#1A1A1A]">{selectedOrderIds.length} order(s) selected</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleBulkAction('capture')}
                      className="px-3 py-1 rounded-lg bg-white border border-[#D4D4D4] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>Capture payments</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleBulkAction('fulfill')}
                      className="px-3 py-1 rounded-lg bg-[#303030] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <PackageCheck className="w-3.5 h-3.5" />
                      <span>Fulfill &amp; commit stock</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => exportCsv(true)}
                      className="px-3 py-1 rounded-lg bg-white border border-[#D4D4D4] font-semibold cursor-pointer"
                    >
                      Export selected CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedOrderIds([])}
                      className="px-2 py-1 text-[#616161] hover:text-[#1A1A1A] cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F7F7F7] border-b border-[#E3E3E3] text-[#616161]">
                    <th className="p-3 w-8">
                      <input
                        type="checkbox"
                        checked={
                          pagedOrders.length > 0 &&
                          pagedOrders.every((o) => selectedOrderIds.includes(String(o.id || o.orderNumber)))
                        }
                        onChange={(e) => {
                          const ids = pagedOrders.map((o) => String(o.id || o.orderNumber));
                          setSelectedOrderIds((prev) =>
                            e.target.checked
                              ? Array.from(new Set([...prev, ...ids]))
                              : prev.filter((x) => !ids.includes(x))
                          );
                        }}
                      />
                    </th>
                    <th className="p-3 font-semibold">Order</th>
                    <th className="p-3 font-semibold">Date</th>
                    <th className="p-3 font-semibold">Customer</th>
                    <th className="p-3 font-semibold">Channel</th>
                    <th className="p-3 font-semibold text-right">Total</th>
                    <th className="p-3 font-semibold">Payment status</th>
                    <th className="p-3 font-semibold">Fulfillment status</th>
                    <th className="p-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEFEF]">
                  {pagedOrders.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-[#616161]">
                        No orders match your current filter. Click <strong>Create order</strong> to add one.
                      </td>
                    </tr>
                  ) : (
                    pagedOrders.map((ord) => {
                      const keyId = String(ord.id || ord.orderNumber);
                      const snap = (ord.customerSnapshot || {}) as Record<string, any>;
                      const ps = String(ord.paymentStatus || 'pending').toLowerCase();
                      const fs = String(ord.fulfillmentStatus || 'unfulfilled').toLowerCase();
                      const lineItems = Array.isArray(ord.lineItems) ? ord.lineItems : [];
                      return (
                        <tr
                          key={keyId}
                          onClick={() => setSelectedOrder(ord)}
                          className="hover:bg-[#FAFAFA] cursor-pointer"
                        >
                          <td className="p-3" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={selectedOrderIds.includes(keyId)}
                              onChange={() =>
                                setSelectedOrderIds((prev) =>
                                  prev.includes(keyId) ? prev.filter((x) => x !== keyId) : [...prev, keyId]
                                )
                              }
                            />
                          </td>
                          <td className="p-3 font-bold text-[#1A1A1A] whitespace-nowrap">
                            <div>{String(ord.orderNumber || ord.id)}</div>
                            <div className="text-[10px] font-mono font-normal text-[#8A8A8A]">
                              rev {Number(ord._rev || 1)} · {(ord.timeline || []).length} evt
                            </div>
                          </td>
                          <td className="p-3 text-[#616161] whitespace-nowrap tabular-nums">
                            {ord.createdAt ? new Date(ord.createdAt).toLocaleDateString() : 'Today'}
                          </td>
                          <td className="p-3">
                            <div className="font-semibold text-[#303030]">
                              {String(ord.customerName || snap.name || 'Buyer')}
                            </div>
                            <div className="text-[11px] text-[#616161]">
                              {String(snap.city || 'Dhaka')}
                              {ord.companyName ? ` · ${String(ord.companyName)}` : ''}
                            </div>
                          </td>
                          <td className="p-3 text-[#616161]">{String(ord.source || 'Online Store')}</td>
                          <td className="p-3 text-right font-semibold tabular-nums">
                            <div>৳{Number(ord.total || 0).toLocaleString()}</div>
                            {Number(ord.refundedBdt || 0) > 0 && (
                              <div className="text-[10px] text-[#8E1F0B]">
                                -৳{Number(ord.refundedBdt).toLocaleString()} ref
                              </div>
                            )}
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                ps === 'paid'
                                  ? 'bg-[#CDFEE1] text-[#0C5132]'
                                  : ps.includes('refund')
                                    ? 'bg-[#FEE8E8] text-[#8E1F0B]'
                                    : ps.includes('partial')
                                      ? 'bg-[#E0F0FF] text-[#00527C]'
                                      : 'bg-[#FFF1E3] text-[#5E4200]'
                              }`}
                            >
                              {ps === 'paid'
                                ? 'Paid'
                                : ps === 'partially_paid'
                                  ? '50% Advance'
                                  : ps.includes('refund')
                                    ? ps.replace('_', ' ')
                                    : 'Payment pending'}
                            </span>
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                fs === 'fulfilled'
                                  ? 'bg-[#CDFEE1] text-[#0C5132]'
                                  : fs === 'partial'
                                    ? 'bg-[#E0F0FF] text-[#00527C]'
                                    : 'bg-[#FFF1E3] text-[#5E4200]'
                              }`}
                            >
                              {fs === 'fulfilled' ? 'Fulfilled' : fs === 'partial' ? 'Partial' : 'Unfulfilled'}
                            </span>
                          </td>
                          <td className="p-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setSelectedOrder(ord)}
                                className="px-2.5 py-1 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F7F7F7] text-[11px] font-semibold cursor-pointer"
                              >
                                Inspect ({lineItems.length || 1})
                              </button>
                              <button
                                type="button"
                                title="Proforma & Operations Drawer"
                                onClick={() => onOpenDrawer({ kind: 'order', order: ord, initialTab: 'proforma' })}
                                className="p-1.5 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F7F7F7] text-[#303030] cursor-pointer"
                              >
                                <FileText className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Bar */}
            <div className="px-4 py-3 border-t border-[#EFEFEF] flex flex-wrap items-center justify-between gap-2 text-xs text-[#616161]">
              <div>
                Showing {filteredOrders.length === 0 ? 0 : (safePage - 1) * pageSize + 1}–
                {Math.min(safePage * pageSize, filteredOrders.length)} of {filteredOrders.length} order(s)
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  aria-label="Orders per page"
                  className="px-2 py-1 rounded-lg border border-[#D4D4D4] bg-white text-xs"
                >
                  <option value={10}>10 / page</option>
                  <option value={25}>25 / page</option>
                  <option value={50}>50 / page</option>
                  <option value={100}>100 / page</option>
                </select>
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="p-1.5 rounded-lg border border-[#D4D4D4] bg-white disabled:opacity-40 cursor-pointer"
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-2 font-semibold text-[#303030] tabular-nums">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="p-1.5 rounded-lg border border-[#D4D4D4] bg-white disabled:opacity-40 cursor-pointer"
                    aria-label="Next page"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Rich Order Detail Inspection Drawer */}
      {selectedOrder && (
        <OrderDetailDrawer
          order={selectedOrder}
          adminState={adminState}
          onUpdateAdminState={onUpdateAdminState}
          onClose={() => setSelectedOrder(null)}
          onUpdated={(nextOrd, msg) => {
            setSelectedOrder(nextOrd);
            notify(msg);
          }}
          onOpenProforma={onOpenDrawer}
        />
      )}

      {/* Multi-Line-Item + Create Order / Draft Order Modal */}
      {createModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-3 sm:p-4"
          onClick={() => setCreateModalOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleCreateOrder(e)}
            className="w-full max-w-2xl max-h-[90vh] bg-white rounded-2xl border border-[#E3E3E3] shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#EFEFEF] flex items-center justify-between shrink-0">
              <h2 className="text-base font-bold text-[#1A1A1A]">
                {newOrderForm.saveAsDraft ? 'Create Draft Order / B2B Quote' : 'Create Live Order'}
              </h2>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="p-1 rounded-lg hover:bg-[#F1F1F1] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              {/* Quick B2B Company Preset */}
              <div className="p-3 rounded-xl bg-[#FAFAFA] border border-[#E3E3E3] flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#303030]">Load B2B Company Buyer (optional):</span>
                <select
                  value={newOrderForm.selectedBuyerId}
                  onChange={(e) => {
                    const comp = adminState.companies.find((c) => c.id === e.target.value);
                    if (!comp) {
                      setNewOrderForm({ ...newOrderForm, selectedBuyerId: '' });
                      return;
                    }
                    setNewOrderForm({
                      ...newOrderForm,
                      selectedBuyerId: comp.id,
                      companyName: comp.name,
                      customerName: comp.contacts[0]?.name || comp.name,
                      email: comp.contacts[0]?.email || '',
                      city: comp.locations[0]?.city || comp.country,
                      channel: 'B2B Export',
                      courier: comp.country === 'Bangladesh' ? 'Steadfast' : 'DHL Express',
                      shippingBdt: comp.country === 'Bangladesh' ? 80 : 2400,
                    });
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] bg-white"
                >
                  <option value="">Walk-in / Manual Customer</option>
                  {adminState.companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.country})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block font-semibold text-[#303030]">
                  Customer name
                  <input
                    required
                    value={newOrderForm.customerName}
                    onChange={(e) => setNewOrderForm({ ...newOrderForm, customerName: e.target.value })}
                    placeholder="e.g. Ayesha Rahman"
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                  />
                </label>
                <label className="block font-semibold text-[#303030]">
                  Phone / WhatsApp
                  <input
                    value={newOrderForm.phone}
                    onChange={(e) => setNewOrderForm({ ...newOrderForm, phone: e.target.value })}
                    placeholder="+880 17..."
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                  />
                </label>
                <label className="block font-semibold text-[#303030]">
                  Email (for invoice)
                  <input
                    type="email"
                    value={newOrderForm.email}
                    onChange={(e) => setNewOrderForm({ ...newOrderForm, email: e.target.value })}
                    placeholder="buyer@company.com"
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                  />
                </label>
              </div>

              {/* Multi-Line Item Builder */}
              <div className="border border-[#E3E3E3] rounded-xl p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#1A1A1A]">Order Line Items ({builderLines.length})</span>
                  <button
                    type="button"
                    onClick={() => {
                      const p = adminState.products[0];
                      if (!p) return;
                      setBuilderLines((prev) => [
                        ...prev,
                        {
                          id: `bl-${Date.now()}-${prev.length}`,
                          productId: p.id,
                          sku: p.sku,
                          title: p.title,
                          variantTitle: p.variants?.[0]?.title,
                          quantity: 1,
                          price: p.priceBdt,
                        },
                      ]);
                    }}
                    className="shopify-btn-outline px-2.5 py-1 text-xs inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add SKU line</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {builderLines.map((line) => {
                    const matched = adminState.products.find((p) => p.id === line.productId);
                    const exceedsStock = matched && line.quantity > matched.available;
                    return (
                      <div key={line.id} className="grid grid-cols-12 gap-2 items-center p-2 rounded-lg bg-[#FAFAFA] border border-[#EFEFEF]">
                        <div className="col-span-12 sm:col-span-6">
                          <select
                            value={line.productId}
                            onChange={(e) => {
                              const p = adminState.products.find((x) => x.id === e.target.value);
                              if (!p) return;
                              setBuilderLines((prev) =>
                                prev.map((x) =>
                                  x.id === line.id
                                    ? {
                                        ...x,
                                        productId: p.id,
                                        sku: p.sku,
                                        title: p.title,
                                        variantTitle: p.variants?.[0]?.title,
                                        price: p.priceBdt,
                                      }
                                    : x
                                )
                              );
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#D4D4D4] bg-white"
                          >
                            {adminState.products.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.sku} · {p.title} ({p.available} avail · ৳{p.priceBdt})
                              </option>
                            ))}
                          </select>
                          {exceedsStock && (
                            <div className="text-[10px] text-[#B45309] font-semibold mt-0.5">
                              Exceeds available stock ({matched?.available} units)
                            </div>
                          )}
                        </div>
                        <div className="col-span-4 sm:col-span-2">
                          <input
                            type="number"
                            min={1}
                            value={line.quantity}
                            onChange={(e) =>
                              setBuilderLines((prev) =>
                                prev.map((x) =>
                                  x.id === line.id ? { ...x, quantity: Math.max(1, Number(e.target.value) || 1) } : x
                                )
                              )
                            }
                            aria-label="Line quantity"
                            className="w-full px-2 py-1.5 rounded-lg border border-[#D4D4D4] text-right tabular-nums"
                          />
                        </div>
                        <div className="col-span-6 sm:col-span-3">
                          <input
                            type="number"
                            min={0}
                            value={line.price}
                            onChange={(e) =>
                              setBuilderLines((prev) =>
                                prev.map((x) =>
                                  x.id === line.id ? { ...x, price: Math.max(0, Number(e.target.value) || 0) } : x
                                )
                              )
                            }
                            aria-label="Unit price"
                            className="w-full px-2 py-1.5 rounded-lg border border-[#D4D4D4] text-right tabular-nums"
                          />
                        </div>
                        <div className="col-span-2 sm:col-span-1 text-right">
                          {builderLines.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setBuilderLines((prev) => prev.filter((x) => x.id !== line.id))}
                              className="p-1 text-[#8A8A8A] hover:text-[#8E1F0B] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block font-semibold text-[#303030]">
                  City / Zone
                  <input
                    value={newOrderForm.city}
                    onChange={(e) => {
                      const city = e.target.value;
                      setNewOrderForm({
                        ...newOrderForm,
                        city,
                        shippingBdt: city.toLowerCase().includes('dhaka') ? 80 : 150,
                      });
                    }}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                  />
                </label>
                <label className="block font-semibold text-[#303030]">
                  Channel
                  <select
                    value={newOrderForm.channel}
                    onChange={(e) => setNewOrderForm({ ...newOrderForm, channel: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                  >
                    <option value="Online Store">Online Store</option>
                    <option value="B2B Export">B2B Export</option>
                    <option value="Arutemika">Arutemika</option>
                    <option value="Quick Sale POS">Quick Sale POS</option>
                    <option value="WhatsApp">WhatsApp</option>
                  </select>
                </label>
                <label className="block font-semibold text-[#303030]">
                  Payment status
                  <select
                    value={newOrderForm.paymentStatus}
                    onChange={(e) => setNewOrderForm({ ...newOrderForm, paymentStatus: e.target.value as any })}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                  >
                    <option value="paid">Paid</option>
                    <option value="partially_paid">50% Advance Paid</option>
                    <option value="pending">COD / Pending</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <label className="block font-semibold text-[#303030]">
                  Discount (৳)
                  <input
                    type="number"
                    min={0}
                    value={newOrderForm.discountBdt}
                    onChange={(e) => setNewOrderForm({ ...newOrderForm, discountBdt: Number(e.target.value) || 0 })}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] tabular-nums"
                  />
                </label>
                <label className="block font-semibold text-[#303030]">
                  Shipping (৳)
                  <input
                    type="number"
                    min={0}
                    value={newOrderForm.shippingBdt}
                    onChange={(e) => setNewOrderForm({ ...newOrderForm, shippingBdt: Number(e.target.value) || 0 })}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] tabular-nums"
                  />
                </label>
                <label className="block font-semibold text-[#303030]">
                  Courier
                  <select
                    value={newOrderForm.courier}
                    onChange={(e) => setNewOrderForm({ ...newOrderForm, courier: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                  >
                    <option value="Steadfast">Steadfast</option>
                    <option value="Pathao">Pathao</option>
                    <option value="RedX">RedX</option>
                    <option value="DHL Express">DHL Express</option>
                  </select>
                </label>
              </div>

              <label className="block font-semibold text-[#303030]">
                Delivery address
                <input
                  value={newOrderForm.address}
                  onChange={(e) => setNewOrderForm({ ...newOrderForm, address: e.target.value })}
                  placeholder="House, Road, Area"
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                />
              </label>

              <label className="block font-semibold text-[#303030]">
                SLA / Courier instructions
                <input
                  value={newOrderForm.slaNotes}
                  onChange={(e) => setNewOrderForm({ ...newOrderForm, slaNotes: e.target.value })}
                  placeholder="e.g. Same-day Banani drop or EUDR certificate included"
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                />
              </label>

              <label className="inline-flex items-center gap-2 font-semibold text-[#303030] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newOrderForm.saveAsDraft}
                  onChange={(e) => setNewOrderForm({ ...newOrderForm, saveAsDraft: e.target.checked })}
                />
                <span>Save as Draft Order (do not reserve inventory yet)</span>
              </label>
            </div>

            <div className="px-5 py-3.5 border-t border-[#EFEFEF] flex flex-wrap items-center justify-between gap-2 bg-[#FAFAFA] shrink-0">
              <div className="text-sm font-bold text-[#1A1A1A] tabular-nums">
                Total: ৳{builderTotals.total.toLocaleString()}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="shopify-btn-secondary px-4 py-2 text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button type="submit" className="shopify-btn-primary px-4 py-2 text-xs cursor-pointer">
                  {newOrderForm.saveAsDraft ? 'Save draft' : 'Save & reserve stock'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
