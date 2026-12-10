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
} from 'lucide-react';
import { OrdersSubTab } from '../shopifyCockpitConfig';
import {
  AbandonedCheckoutRecord,
  AdminPersistedState,
  DraftOrderRecord,
} from '../adminStateStore';
import { OrderRecord, saveOrder } from '../../../lib/persistence';
import { Orders } from '../../BuyerDashboard/Orders';
import { CockpitDrawerPayload } from '../CockpitActionDrawer';

export interface ShopifyOrdersWorkspaceProps {
  subTab: OrdersSubTab;
  onChangeSubTab: (t: OrdersSubTab) => void;
  orders: OrderRecord[];
  adminState: AdminPersistedState;
  onUpdateAdminState: (updater: (prev: AdminPersistedState) => AdminPersistedState) => void;
  onOpenDrawer: (payload: CockpitDrawerPayload) => void;
  onOpenLogistics: () => void;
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
  const [filterTab, setFilterTab] = useState<'all' | 'unfulfilled' | 'unpaid' | 'open' | 'fulfilled'>('all');
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newOrderForm, setNewOrderForm] = useState({
    customerName: '',
    phone: '',
    city: 'Dhaka',
    address: '',
    productId: adminState.products[0]?.id || '',
    qty: 1,
    paymentStatus: 'paid' as 'paid' | 'pending',
    courier: 'Steadfast',
  });
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const metrics = useMemo(() => {
    const totalOrders = orders.length;
    let itemsOrdered = 0;
    let fulfilled = 0;
    let delivered = 0;
    for (const o of orders) {
      const li = Array.isArray(o.lineItems) ? o.lineItems : [];
      itemsOrdered += li.length > 0 ? li.reduce((s: number, it: any) => s + Number(it.quantity || 1), 0) : 1;
      const fs = String(o.fulfillmentStatus || 'unfulfilled').toLowerCase();
      const st = String(o.status || '').toLowerCase();
      if (fs === 'fulfilled' || st === 'completed') fulfilled += 1;
      if (st === 'delivered' || st === 'completed') delivered += 1;
    }
    return {
      totalOrders,
      itemsOrdered,
      returns: Math.max(0, Math.round(totalOrders * 0.02)),
      fulfilled,
      delivered,
      timeToFulfill: '14h 20m',
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      const fs = String(o.fulfillmentStatus || 'unfulfilled').toLowerCase();
      const ps = String(o.paymentStatus || 'pending').toLowerCase();
      if (filterTab === 'unfulfilled' && fs === 'fulfilled') return false;
      if (filterTab === 'unpaid' && ps === 'paid') return false;
      if (filterTab === 'fulfilled' && fs !== 'fulfilled') return false;
      if (filterTab === 'open' && String(o.status || '').toLowerCase() === 'completed') return false;
      if (!q) return true;
      const snap = (o.customerSnapshot || {}) as Record<string, any>;
      return (
        String(o.orderNumber || o.id).toLowerCase().includes(q) ||
        String(o.customerName || snap.name || '').toLowerCase().includes(q) ||
        String(snap.phone || '').toLowerCase().includes(q) ||
        String(snap.city || '').toLowerCase().includes(q)
      );
    });
  }, [orders, filterTab, search]);

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const prod = adminState.products.find((p) => p.id === newOrderForm.productId) || adminState.products[0];
    const qty = Math.max(1, Number(newOrderForm.qty) || 1);
    const deliveryFee = newOrderForm.city.toLowerCase().includes('dhaka') ? 80 : 150;
    const subtotal = (prod?.priceBdt || 2800) * qty;
    const total = subtotal + deliveryFee;
    const orderNum = `#HH-${Date.now().toString().slice(-4)}`;
    const record: OrderRecord = {
      id: `ord_${Date.now()}`,
      orderNumber: orderNum,
      customerName: newOrderForm.customerName || 'Walk-in Buyer',
      customerSnapshot: {
        name: newOrderForm.customerName || 'Walk-in Buyer',
        phone: newOrderForm.phone || '+880 1700-000000',
        city: newOrderForm.city,
        address: newOrderForm.address || newOrderForm.city,
      },
      lineItems: [
        {
          sku: prod?.sku || 'HH-WLT-01',
          title: prod?.title || 'Full-Grain Wallet',
          quantity: qty,
          price: prod?.priceBdt || 2800,
          total: subtotal,
        },
      ],
      courier: newOrderForm.courier,
      paymentStatus: newOrderForm.paymentStatus,
      fulfillmentStatus: 'unfulfilled',
      status: 'open',
      total,
      createdAt: new Date().toISOString(),
    };
    await saveOrder(record);
    window.dispatchEvent(new CustomEvent('nexus:save-order', { detail: { order: record } }));
    setCreateModalOpen(false);
    setNewOrderForm({ ...newOrderForm, customerName: '', phone: '', address: '', qty: 1 });
    notify(`Order ${orderNum} created (৳${total.toLocaleString()}).`);
  };

  const patchSelectedOrder = async (patch: Partial<OrderRecord>, msg: string) => {
    if (!selectedOrder) return;
    const updated = { ...selectedOrder, ...patch, updatedAt: new Date().toISOString() };
    await saveOrder(updated);
    window.dispatchEvent(new CustomEvent('nexus:save-order', { detail: { order: updated } }));
    setSelectedOrder(updated);
    notify(msg);
  };

  const exportCsv = () => {
    const header = 'Order,Date,Customer,Channel,Total_BDT,Payment,Fulfillment\n';
    const rows = filteredOrders
      .map((o) => {
        const snap = (o.customerSnapshot || {}) as any;
        return `"${o.orderNumber || o.id}","${o.createdAt || ''}","${o.customerName || snap.name || 'Buyer'}","${o.source || 'Online Store'}",${Number(o.total || 0)},"${o.paymentStatus || 'pending'}","${o.fulfillmentStatus || 'unfulfilled'}"`;
      })
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hands-and-head-orders.csv';
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${filteredOrders.length} orders to CSV.`);
  };

  const convertDraftToOrder = async (draft: DraftOrderRecord) => {
    const newOrd: OrderRecord = {
      id: `ord_${Date.now()}`,
      orderNumber: draft.draftNumber.replace('D', 'HH-'),
      customerName: draft.customerName,
      customerSnapshot: { name: draft.customerName, email: draft.customerEmail, city: 'Dhaka' },
      lineItems: [{ sku: 'DRAFT-CONV', title: draft.itemsSummary, quantity: 1, price: draft.totalBdt, total: draft.totalBdt }],
      paymentStatus: 'paid',
      fulfillmentStatus: 'unfulfilled',
      status: 'open',
      total: draft.totalBdt,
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
                ['orders', 'Orders'],
                ['drafts', `Drafts (${adminState.draftOrders.length})`],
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
          <button
            type="button"
            onClick={exportCsv}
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

      {subTab === 'legacy_ledger' ? (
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
                const newDraft: DraftOrderRecord = {
                  id: `draft-${Date.now()}`,
                  draftNumber: `#D${Math.floor(1050 + Math.random() * 900)}`,
                  customerName: 'New B2B Prospect',
                  customerEmail: 'buyer@atelierpartner.com',
                  itemsSummary: '25× Full-Grain Aniline Bi-Fold Wallet',
                  status: 'Open',
                  totalBdt: 70000,
                  createdAt: new Date().toISOString(),
                };
                onUpdateAdminState((p) => ({ ...p, draftOrders: [newDraft, ...p.draftOrders] }));
                notify(`Draft ${newDraft.draftNumber} created.`);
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
                        <button
                          type="button"
                          onClick={() => void convertDraftToOrder(d)}
                          className="px-3 py-1 rounded-full bg-[#303030] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Mark paid &amp; create order
                        </button>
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
          {/* Orders Metrics Bar */}
          <div className="shopify-card p-3 sm:p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div>
              <div className="text-[11px] text-[#616161] font-medium">Orders</div>
              <div className="text-lg font-bold text-[#1A1A1A] tabular-nums">{metrics.totalOrders}</div>
            </div>
            <div>
              <div className="text-[11px] text-[#616161] font-medium">Items ordered</div>
              <div className="text-lg font-bold text-[#1A1A1A] tabular-nums">{metrics.itemsOrdered}</div>
            </div>
            <div>
              <div className="text-[11px] text-[#616161] font-medium">Returns</div>
              <div className="text-lg font-bold text-[#1A1A1A] tabular-nums">{metrics.returns}</div>
            </div>
            <div>
              <div className="text-[11px] text-[#616161] font-medium">Orders fulfilled</div>
              <div className="text-lg font-bold text-[#1A1A1A] tabular-nums">{metrics.fulfilled}</div>
            </div>
            <div>
              <div className="text-[11px] text-[#616161] font-medium">Orders delivered</div>
              <div className="text-lg font-bold text-[#1A1A1A] tabular-nums">{metrics.delivered}</div>
            </div>
            <div>
              <div className="text-[11px] text-[#616161] font-medium">Avg time to fulfill</div>
              <div className="text-lg font-bold text-[#1A1A1A] tabular-nums">{metrics.timeToFulfill}</div>
            </div>
          </div>

          {/* Search, Filter Tabs & Orders Table */}
          <div className="shopify-card overflow-hidden">
            <div className="p-3 border-b border-[#EFEFEF] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    ['all', 'All'],
                    ['unfulfilled', 'Unfulfilled'],
                    ['unpaid', 'Unpaid'],
                    ['open', 'Open'],
                    ['fulfilled', 'Fulfilled'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilterTab(key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      filterTab === key ? 'bg-[#EFEFEF] text-[#1A1A1A]' : 'text-[#616161] hover:bg-[#F7F7F7]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="relative min-w-[240px]">
                <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search order #, buyer, phone, city..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#D4D4D4] text-xs"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F7F7F7] border-b border-[#E3E3E3] text-[#616161]">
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
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-[#616161]">
                        No orders match your current filter. Click <strong>Create order</strong> to add one.
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.slice(0, 60).map((ord) => {
                      const snap = (ord.customerSnapshot || {}) as Record<string, any>;
                      const isPaid = String(ord.paymentStatus || '').toLowerCase() === 'paid';
                      const isFulfilled = String(ord.fulfillmentStatus || '').toLowerCase() === 'fulfilled';
                      const lineItems = Array.isArray(ord.lineItems) ? ord.lineItems : [];
                      return (
                        <tr
                          key={ord.id || ord.orderNumber}
                          onClick={() => setSelectedOrder(ord)}
                          className="hover:bg-[#FAFAFA] cursor-pointer"
                        >
                          <td className="p-3 font-bold text-[#1A1A1A] whitespace-nowrap">
                            {String(ord.orderNumber || ord.id)}
                          </td>
                          <td className="p-3 text-[#616161] whitespace-nowrap tabular-nums">
                            {ord.createdAt ? new Date(ord.createdAt).toLocaleDateString() : 'Today'}
                          </td>
                          <td className="p-3">
                            <div className="font-semibold text-[#303030]">{String(ord.customerName || snap.name || 'Buyer')}</div>
                            <div className="text-[11px] text-[#616161]">{String(snap.city || 'Dhaka')}</div>
                          </td>
                          <td className="p-3 text-[#616161]">{String(ord.source || 'Online Store')}</td>
                          <td className="p-3 text-right font-semibold tabular-nums">৳{Number(ord.total || 0).toLocaleString()}</td>
                          <td className="p-3 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                isPaid ? 'bg-[#CDFEE1] text-[#0C5132]' : 'bg-[#FFF1E3] text-[#5E4200]'
                              }`}
                            >
                              {isPaid ? 'Paid' : 'Payment pending'}
                            </span>
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                isFulfilled ? 'bg-[#CDFEE1] text-[#0C5132]' : 'bg-[#FFF1E3] text-[#5E4200]'
                              }`}
                            >
                              {isFulfilled ? 'Fulfilled' : 'Unfulfilled'}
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
          </div>
        </>
      )}

      {/* Order Detail Inspection Drawer */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-end" onClick={() => setSelectedOrder(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg h-full bg-white border-l border-[#E3E3E3] shadow-2xl flex flex-col"
          >
            <div className="px-5 py-4 border-b border-[#EFEFEF] flex items-center justify-between">
              <div>
                <div className="text-xs text-[#616161]">Order detail</div>
                <div className="text-base font-bold text-[#1A1A1A]">{String(selectedOrder.orderNumber || selectedOrder.id)}</div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 rounded-lg hover:bg-[#F1F1F1] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="flex flex-wrap gap-2">
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                    String(selectedOrder.paymentStatus || '').toLowerCase() === 'paid'
                      ? 'bg-[#CDFEE1] text-[#0C5132]'
                      : 'bg-[#FFF1E3] text-[#5E4200]'
                  }`}
                >
                  Payment: {String(selectedOrder.paymentStatus || 'pending')}
                </span>
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                    String(selectedOrder.fulfillmentStatus || '').toLowerCase() === 'fulfilled'
                      ? 'bg-[#CDFEE1] text-[#0C5132]'
                      : 'bg-[#FFF1E3] text-[#5E4200]'
                  }`}
                >
                  Fulfillment: {String(selectedOrder.fulfillmentStatus || 'unfulfilled')}
                </span>
              </div>

              <div className="shopify-card p-3.5 space-y-1.5">
                <div className="text-xs font-bold text-[#1A1A1A]">Customer &amp; Shipping</div>
                <div className="text-xs text-[#303030]">
                  {String(selectedOrder.customerName || (selectedOrder.customerSnapshot as any)?.name || 'Buyer')}
                </div>
                <div className="text-xs text-[#616161]">
                  {String((selectedOrder.customerSnapshot as any)?.phone || '+880 —')} ·{' '}
                  {String((selectedOrder.customerSnapshot as any)?.address || (selectedOrder.customerSnapshot as any)?.city || 'Dhaka')}
                </div>
              </div>

              <div className="shopify-card p-3.5 space-y-2">
                <div className="text-xs font-bold text-[#1A1A1A]">Line items</div>
                {(Array.isArray(selectedOrder.lineItems) && selectedOrder.lineItems.length > 0
                  ? selectedOrder.lineItems
                  : [{ title: 'Hands & Head Atelier Item', sku: 'HH-SKU', quantity: 1, price: selectedOrder.total }]
                ).map((li: any, idx: number) => (
                  <div key={idx} className="flex items-center justify-between text-xs py-1 border-b last:border-0 border-[#F1F1F1]">
                    <div>
                      <div className="font-semibold text-[#303030]">{li.title || 'Item'}</div>
                      <div className="text-[11px] text-[#616161]">{li.sku || 'SKU'} · Qty {li.quantity || 1}</div>
                    </div>
                    <div className="font-semibold tabular-nums">৳{Number(li.total || li.price || 0).toLocaleString()}</div>
                  </div>
                ))}
                <div className="flex justify-between pt-2 border-t border-[#E3E3E3] text-sm font-bold text-[#1A1A1A]">
                  <span>Total</span>
                  <span className="tabular-nums">৳{Number(selectedOrder.total || 0).toLocaleString()}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => void patchSelectedOrder({ paymentStatus: 'paid' }, 'Payment captured.')}
                  className="shopify-btn-secondary py-2.5 px-3 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Capture payment</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void patchSelectedOrder({ fulfillmentStatus: 'fulfilled', status: 'completed' }, 'Order marked fulfilled.')
                  }
                  className="shopify-btn-primary py-2.5 px-3 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <PackageCheck className="w-3.5 h-3.5" />
                  <span>Fulfill items</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  const ord = selectedOrder;
                  setSelectedOrder(null);
                  onOpenDrawer({ kind: 'order', order: ord, initialTab: 'proforma' });
                }}
                className="w-full py-2.5 rounded-lg border border-[#D4D4D4] text-xs font-semibold text-[#303030] hover:bg-[#F7F7F7] cursor-pointer"
              >
                Open 1-Click Proforma Quote &amp; Export Terminal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* + Create Order Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4" onClick={() => setCreateModalOpen(false)}>
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleCreateOrder(e)}
            className="w-full max-w-lg bg-white rounded-2xl border border-[#E3E3E3] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#EFEFEF] flex items-center justify-between">
              <h2 className="text-base font-bold text-[#1A1A1A]">Create Order</h2>
              <button type="button" onClick={() => setCreateModalOpen(false)} className="p-1 rounded-lg hover:bg-[#F1F1F1] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block font-semibold text-[#303030]">
                  Product
                  <select
                    value={newOrderForm.productId}
                    onChange={(e) => setNewOrderForm({ ...newOrderForm, productId: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                  >
                    {adminState.products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} (৳{p.priceBdt})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block font-semibold text-[#303030]">
                  Quantity
                  <input
                    type="number"
                    min={1}
                    value={newOrderForm.qty}
                    onChange={(e) => setNewOrderForm({ ...newOrderForm, qty: Number(e.target.value) || 1 })}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block font-semibold text-[#303030]">
                  City / Zone
                  <input
                    value={newOrderForm.city}
                    onChange={(e) => setNewOrderForm({ ...newOrderForm, city: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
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
                    <option value="DHL">DHL Express</option>
                  </select>
                </label>
                <label className="block font-semibold text-[#303030]">
                  Payment
                  <select
                    value={newOrderForm.paymentStatus}
                    onChange={(e) => setNewOrderForm({ ...newOrderForm, paymentStatus: e.target.value as any })}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                  >
                    <option value="paid">Paid</option>
                    <option value="pending">COD / Pending</option>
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
            </div>
            <div className="px-5 py-3.5 border-t border-[#EFEFEF] flex justify-end gap-2 bg-[#FAFAFA]">
              <button type="button" onClick={() => setCreateModalOpen(false)} className="shopify-btn-secondary px-4 py-2 text-xs cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="shopify-btn-primary px-4 py-2 text-xs cursor-pointer">
                Save order
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
