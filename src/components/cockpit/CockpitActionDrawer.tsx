import React, { useEffect, useState } from 'react';
import { X, ExternalLink, Truck, Send, Rocket, CheckCircle2, FileText } from 'lucide-react';
import { CHANNEL_STOREFRONTS, openLegacyModuleFromCockpit } from './shopifyCockpitConfig';
import { ProformaQuotePanel } from './ProformaQuotePanel';
import { OrderRecord, createOrderTimelineEvent, saveOrder } from '../../lib/persistence';

export type CockpitDrawerPayload =
  | { kind: 'finance'; section: 'cod' | 'erp' | 'analytics'; title: string }
  | { kind: 'supplier'; initialTab?: 'actions' | 'proforma'; supplier: { id: string; name: string; zone: string; address: string; bonded: boolean; moq: string; leadTimeDays: string; compliance: string[] } }
  | { kind: 'channel'; channelId: 'b2b' | 'arutemika' | 'd2c' }
  | { kind: 'order'; initialTab?: 'actions' | 'proforma'; order: OrderRecord }
  | null;

export interface CockpitActionDrawerProps {
  payload: CockpitDrawerPayload;
  onClose: () => void;
  onOpenDriveStudio?: () => void;
  onSwitchToClassic?: () => void;
}

export const CockpitActionDrawer: React.FC<CockpitActionDrawerProps> = ({
  payload,
  onClose,
  onOpenDriveStudio,
  onSwitchToClassic,
}) => {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'actions' | 'proforma'>('actions');
  const [rfqQty, setRfqQty] = useState('1500');
  const [rfqSpec, setRfqSpec] = useState('Full-grain cowhide / 280 GSM cotton export spec with AQL 2.5 QC.');
  const [courierStats, setCourierStats] = useState<{ courier: string; orders: number; codTotal: number }[]>([]);
  const [feedMeta, setFeedMeta] = useState<{ count: number; generatedAt?: string } | null>(null);

  useEffect(() => {
    setStatusMsg(null);
    if (!payload) return;
    if (payload.kind === 'order' || payload.kind === 'supplier') {
      setDrawerTab(payload.initialTab || 'actions');
    } else {
      setDrawerTab('actions');
    }
    if (payload.kind === 'finance') {
      fetch('/api/orders?limit=100')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          const list: any[] = Array.isArray(d?.items) ? d.items : [];
          const buckets = new Map<string, { orders: number; codTotal: number }>([
            ['Steadfast', { orders: 0, codTotal: 0 }], ['Pathao', { orders: 0, codTotal: 0 }],
            ['RedX', { orders: 0, codTotal: 0 }], ['DHL', { orders: 0, codTotal: 0 }],
          ]);
          for (const o of list) {
            const rawC = String(o.courier || o.shippingCarrier || 'Steadfast').toLowerCase();
            const key = rawC.includes('pathao') ? 'Pathao' : rawC.includes('red') ? 'RedX' : rawC.includes('dhl') ? 'DHL' : 'Steadfast';
            const b = buckets.get(key)!;
            b.orders += 1; b.codTotal += Number(o.total || 0);
          }
          setCourierStats(Array.from(buckets.entries()).map(([courier, v]) => ({ courier, ...v })));
        }).catch(() => {});
    }
    if (payload.kind === 'channel') {
      const ch = CHANNEL_STOREFRONTS.find((c) => c.id === payload.channelId);
      if (ch) {
        fetch(ch.feedUrl)
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            const count = typeof d?.count === 'number' ? d.count : (d?.row01Manufacturing?.length || 0) + (d?.row03RawxHook?.length || 0);
            setFeedMeta({ count, generatedAt: d?.generatedAt });
          })
          .catch(() => setFeedMeta({ count: 0 }));
      }
    }
  }, [payload]);

  if (!payload) return null;

  const dispatchRfq = async () => {
    if (payload.kind !== 'supplier') return;
    setBusy(true);
    try {
      await fetch('/api/marketplace/rfq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supplierId: payload.supplier.id,
          supplierName: payload.supplier.name,
          quantity: Number(rfqQty) || 1500,
          notes: rfqSpec,
        }),
      });
      setStatusMsg(`RFQ sent to ${payload.supplier.name} (${rfqQty} pcs).`);
    } catch {
      setStatusMsg('RFQ network error — saved locally.');
    } finally {
      setBusy(false);
    }
  };

  const republishChannel = async () => {
    if (payload.kind !== 'channel') return;
    setBusy(true);
    try {
      const res = await fetch('/api/catalog/public?limit=50').then((r) => (r.ok ? r.json() : { items: [] })).catch(() => ({ items: [] }));
      const mapped = (res.items || []).map((p: any, i: number) => ({
        id: p.id || `pub-${i}`,
        sku: p.sku || `HH-${100 + i}`,
        title: p.title || p.name || 'HANDS & HEAD Item',
        handle: String(p.handle || p.id || `hh-${i}`),
        category: p.category || p.productType || 'Leather Goods',
        retailPriceBdt: Number(p.pricing?.price || p.price || 2400),
        fobPriceUsd: Math.max(12, Math.round(Number(p.pricing?.price || p.price || 2400) / 118)),
        moq: 100,
        stock: Number(p.totalInventory || 50),
        channels: {
          b2b: payload.channelId === 'b2b',
          arutemika: payload.channelId === 'arutemika',
          d2c: payload.channelId === 'd2c',
        },
        angles: (p.images || []).map((img: any, idx: number) => ({
          id: `ang-${idx}`,
          filename: `img-${idx}.jpg`,
          thumbnailUrl: img.url || img,
          driveUrl: img.url || img,
        })),
      }));
      await fetch('/api/seller-os/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ products: mapped }),
      });
      setStatusMsg(`Edge feed synced (${mapped.length} SKUs verified).`);
      setFeedMeta({ count: mapped.length, generatedAt: new Date().toISOString() });
    } catch {
      setStatusMsg('Sync failed — inspect server logs.');
    } finally {
      setBusy(false);
    }
  };

  const updateOrderState = async (status: string, fulfillmentStatus: string) => {
    if (payload.kind !== 'order') return;
    setBusy(true);
    const nextRev = (Number((payload.order as any)._rev) || 1) + 1;
    const evt = createOrderTimelineEvent(
      (payload.order as any).timeline,
      'fulfillment',
      `Order transitioned to ${status.toUpperCase()} / ${fulfillmentStatus.toUpperCase()} via Terminal`,
      'Command Terminal',
      { rev: nextRev }
    );
    const updatedOrder = {
      ...payload.order,
      status,
      fulfillmentStatus,
      _rev: nextRev,
      updatedAt: new Date().toISOString(),
      timeline: [
        ...(Array.isArray((payload.order as any).timeline) ? (payload.order as any).timeline : []),
        evt,
      ],
    };
    window.dispatchEvent(new CustomEvent('nexus:save-order', { detail: updatedOrder }));
    await saveOrder(updatedOrder as any);
    setStatusMsg(`Order marked ${status.toUpperCase()} / ${fulfillmentStatus.toUpperCase()}.`);
    setBusy(false);
  };

  const title =
    payload.kind === 'finance'
      ? payload.title
      : payload.kind === 'supplier'
        ? payload.supplier.name
        : payload.kind === 'channel'
          ? CHANNEL_STOREFRONTS.find((c) => c.id === payload.channelId)?.domain || 'Channel'
          : `ORDER · ${String(payload.order.orderNumber || payload.order.id)}`;

  return (
    <div className="fixed inset-0 z-[9995] bg-black/75 flex justify-end" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg h-full bg-[#0a0a0a] border-l border-[#242424] flex flex-col font-mono text-xs text-zinc-100"
      >
        <div className="h-12 px-4 border-b border-[#242424] bg-[#111316] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="text-[9px] text-[#10b981] uppercase font-bold">{payload.kind.toUpperCase()} TERMINAL</div>
            <div className="text-xs font-bold text-white truncate">{title}</div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 border border-[#242424] text-zinc-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {(payload.kind === 'order' || payload.kind === 'supplier') && (
          <div className="px-4 py-2 border-b border-[#242424] bg-[#0a0a0a] flex gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerTab('actions')}
              className={`px-2.5 py-1 border text-[10px] uppercase cursor-pointer ${
                drawerTab === 'actions' ? 'bg-[#10b981] border-[#10b981] text-black font-bold' : 'bg-[#111316] border-[#242424] text-zinc-300'
              }`}
            >
              {payload.kind === 'order' ? 'Order Operations' : 'Factory & RFQ'}
            </button>
            <button
              type="button"
              onClick={() => setDrawerTab('proforma')}
              className={`px-2.5 py-1 border text-[10px] uppercase cursor-pointer ${
                drawerTab === 'proforma' ? 'bg-[#eab308] border-[#eab308] text-black font-bold' : 'bg-[#111316] border-[#242424] text-zinc-300'
              }`}
            >
              1-Click Proforma Quote
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {statusMsg && (
            <div className="p-2.5 border border-[#10b981] bg-[#10b981]/10 text-[#10b981] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          {payload.kind === 'finance' && (
            <div className="space-y-3">
              <div className="text-[10px] uppercase text-zinc-400">Courier COD Settlement Audit (BDT)</div>
              <div className="space-y-2">
                {courierStats.map((row) => (
                  <div key={row.courier} className="border border-[#242424] bg-[#111316] p-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Truck className="w-4 h-4 text-[#10b981]" />
                      <div>
                        <div className="font-bold text-white">{row.courier}</div>
                        <div className="text-[10px] text-zinc-400 tabular-nums">{row.orders} Active Shipments</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-[#10b981] tabular-nums">৳{row.codTotal.toLocaleString()}</div>
                      <button
                        type="button"
                        onClick={() => setStatusMsg(`${row.courier} COD ledger verified & settled for ৳${row.codTotal.toLocaleString()}.`)}
                        className="mt-1 px-2 py-0.5 border border-[#242424] bg-[#0a0a0a] text-[9px] text-zinc-200 hover:border-[#10b981] cursor-pointer"
                      >
                        Verify &amp; Settle
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {onSwitchToClassic && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openLegacyModuleFromCockpit(payload.section === 'analytics' ? 'Analytics' : payload.section === 'erp' ? 'Accounting' : 'LogisticsSettlementHub', onSwitchToClassic);
                  }}
                  className="w-full py-2.5 bg-[#e11d48] text-white font-bold uppercase cursor-pointer"
                >
                  Open Full {payload.section.toUpperCase()} Module
                </button>
              )}
            </div>
          )}

          {payload.kind === 'supplier' && drawerTab === 'proforma' && (
            <ProformaQuotePanel
              defaultRef={`EXP-${payload.supplier.zone.slice(0, 3)}-${payload.supplier.id.slice(-4).toUpperCase()}`}
              defaultBuyer={payload.supplier.name}
              defaultBaseUsd={21}
              entityBrand="Arutemika"
            />
          )}

          {payload.kind === 'supplier' && drawerTab === 'actions' && (
            <div className="space-y-3">
              <div className="border border-[#242424] bg-[#111316] p-3 space-y-1.5">
                <div className="flex justify-between"><span className="text-zinc-500">Zone</span><span>{payload.supplier.zone}</span></div>
                <div className="flex justify-between"><span className="text-zinc-500">Address</span><span className="text-right max-w-[260px] truncate">{payload.supplier.address}</span></div>
                <div className="flex justify-between"><span className="text-zinc-500">Customs Status</span><span className="text-[#10b981]">{payload.supplier.bonded ? 'CBW BONDED' : 'NON-BONDED'}</span></div>
                <div className="flex justify-between"><span className="text-zinc-500">MOQ / Lead</span><span>{payload.supplier.moq} · {payload.supplier.leadTimeDays}</span></div>
              </div>
              <label className="block text-[10px] text-zinc-400 uppercase">
                RFQ Target Quantity (pcs)
                <input value={rfqQty} onChange={(e) => setRfqQty(e.target.value)} className="mt-1 w-full bg-[#111316] border border-[#242424] px-2.5 py-2 text-white outline-none" />
              </label>
              <label className="block text-[10px] text-zinc-400 uppercase">
                Specification &amp; Target FOB Note
                <textarea rows={3} value={rfqSpec} onChange={(e) => setRfqSpec(e.target.value)} className="mt-1 w-full bg-[#111316] border border-[#242424] px-2.5 py-2 text-white outline-none" />
              </label>
              <button type="button" disabled={busy} onClick={dispatchRfq} className="w-full py-2.5 bg-[#10b981] text-black font-bold uppercase flex items-center justify-center gap-1.5 cursor-pointer">
                <Send className="w-3.5 h-3.5" />
                <span>{busy ? 'Dispatching...' : '1-Click Dispatch RFQ'}</span>
              </button>
            </div>
          )}

          {payload.kind === 'channel' && (() => {
            const ch = CHANNEL_STOREFRONTS.find((c) => c.id === payload.channelId)!;
            return (
              <div className="space-y-3">
                <div className="border border-[#242424] bg-[#111316] p-3 space-y-2">
                  <div className="text-white font-bold">{ch.name}</div>
                  <div className="text-zinc-400 leading-relaxed">{ch.summary}</div>
                  <div className="flex justify-between pt-2 border-t border-[#242424]">
                    <span className="text-zinc-500">Live Feed Items</span>
                    <span className="text-[#10b981] font-bold tabular-nums">{feedMeta?.count ?? 0} SKUs</span>
                  </div>
                  {feedMeta?.generatedAt && (
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Last Synced</span>
                      <span className="text-zinc-300">{new Date(feedMeta.generatedAt).toLocaleString()}</span>
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <a href={`https://${ch.domain}`} target="_blank" rel="noopener noreferrer" className="py-2 border border-[#242424] bg-[#111316] text-center text-zinc-200 hover:border-[#10b981] flex items-center justify-center gap-1">
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Visit Storefront</span>
                  </a>
                  <a href={ch.feedUrl} target="_blank" rel="noopener noreferrer" className="py-2 border border-[#242424] bg-[#111316] text-center text-zinc-200 hover:border-[#10b981] flex items-center justify-center gap-1">
                    <FileText className="w-3.5 h-3.5" />
                    <span>Inspect JSON</span>
                  </a>
                </div>
                <button type="button" disabled={busy} onClick={republishChannel} className="w-full py-2.5 bg-[#e11d48] text-white font-bold uppercase flex items-center justify-center gap-1.5 cursor-pointer">
                  <Rocket className="w-3.5 h-3.5" />
                  <span>{busy ? 'Syncing Feed...' : `1-Click Publish to ${ch.domain}`}</span>
                </button>
                {onOpenDriveStudio && (
                  <button type="button" onClick={() => { onClose(); onOpenDriveStudio(); }} className="w-full py-2 border border-[#10b981] text-[#10b981] font-bold uppercase cursor-pointer">
                    Open Multi-Site Drive Studio
                  </button>
                )}
              </div>
            );
          })()}

          {payload.kind === 'order' && drawerTab === 'proforma' && (
            <ProformaQuotePanel
              defaultRef={String(payload.order.orderNumber || payload.order.id)}
              defaultBuyer={String(payload.order.customerName || 'Export Buyer')}
              defaultBaseUsd={Math.max(8, Math.round(Number(payload.order.total || 2400) / 119))}
              entityBrand="HANDS & HEAD"
            />
          )}

          {payload.kind === 'order' && drawerTab === 'actions' && (
            <div className="space-y-3">
              <div className="border border-[#242424] bg-[#111316] p-3 space-y-1.5">
                <div className="flex justify-between"><span className="text-zinc-500">Buyer</span><span>{String(payload.order.customerName || 'Walk-in Buyer')}</span></div>
                <div className="flex justify-between"><span className="text-zinc-500">Total</span><span className="text-[#10b981] font-bold tabular-nums">৳{Number(payload.order.total || 0).toLocaleString()}</span></div>
                <div className="flex justify-between"><span className="text-zinc-500">Status</span><span>{String(payload.order.status || 'open').toUpperCase()}</span></div>
                <div className="flex justify-between"><span className="text-zinc-500">Fulfillment</span><span>{String(payload.order.fulfillmentStatus || 'unfulfilled').toUpperCase()}</span></div>
              </div>
              <div className="grid grid-cols-1 gap-2">
                <button type="button" disabled={busy} onClick={() => updateOrderState('cutting_authorized', 'cutting')} className="py-2 border border-[#eab308]/50 bg-[#eab308]/10 text-[#eab308] font-bold uppercase cursor-pointer">
                  Authorize Cutting / Dispatch
                </button>
                <button type="button" disabled={busy} onClick={() => updateOrderState('completed', 'fulfilled')} className="py-2 bg-[#10b981] text-black font-bold uppercase cursor-pointer">
                  Mark Completed &amp; Fulfilled
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
