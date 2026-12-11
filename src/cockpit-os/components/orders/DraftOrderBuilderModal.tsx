import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FilePlus2,
  Package,
  Plus,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { STUDIO_IMAGES } from '../../../components/cockpit/adminStateStore';
import { useCockpitStore } from '../../store/useCockpitStore';
import {
  BRAND_NAMESPACES,
  CockpitDraftOrder,
  CockpitProduct,
  CockpitVariant,
  ConcreteBrandId,
  IncotermsCode,
  OrderLineItem,
  SalesChannelName,
} from '../../types';

export interface DraftOrderBuilderModalProps {
  open: boolean;
  initialDraft?: CockpitDraftOrder | null;
  onClose: () => void;
  onConverted?: (newOrderId: string) => void;
}

const INCOTERMS_LIST: IncotermsCode[] = ['EXW', 'FOB', 'DDP', 'DOMESTIC'];
const CHANNELS_LIST: SalesChannelName[] = [
  'B2B Wholesale',
  'Online Store',
  'RAWx Drop',
  'Arutemika',
];

function computeMoqTierPrice(prod: CockpitProduct | undefined, basePrice: number, qty: number): number {
  if (!prod || prod.moqTiers.length === 0) return basePrice;
  const sorted = [...prod.moqTiers].sort((a, b) => b.minQty - a.minQty);
  const matched = sorted.find(
    (t) => qty >= t.minQty && (t.maxQty === null || qty <= t.maxQty)
  );
  return matched ? matched.unitPriceBdt : basePrice;
}

export const DraftOrderBuilderModal: React.FC<DraftOrderBuilderModalProps> = ({
  open,
  initialDraft,
  onClose,
  onConverted,
}) => {
  const activeBrand = useCockpitStore((s) => s.activeBrand);
  const products = useCockpitStore((s) => s.products);
  const buyers = useCockpitStore((s) => s.buyers);
  const upsertDraftOrder = useCockpitStore((s) => s.upsertDraftOrder);
  const convertDraftToOrder = useCockpitStore((s) => s.convertDraftToOrder);
  const notifyShell = useCockpitStore((s) => s.notifyShell);

  const defaultBrand: ConcreteBrandId =
    initialDraft?.brandId || (activeBrand === 'ALL' ? 'HANDS_AND_HEAD' : activeBrand);

  const [brandId, setBrandId] = useState<ConcreteBrandId>(defaultBrand);
  const [draftId] = useState<string>(initialDraft?.id || `drf-${Date.now()}`);
  const [draftNumber] = useState<string>(
    initialDraft?.draftNumber || `#D-${String(Date.now()).slice(-4)}`
  );
  const [buyerId, setBuyerId] = useState<string>(initialDraft?.buyerId || '');
  const [buyerName, setBuyerName] = useState<string>(initialDraft?.buyerName || '');
  const [buyerEmail, setBuyerEmail] = useState<string>(initialDraft?.buyerEmail || '');
  const [incoterms, setIncoterms] = useState<IncotermsCode>(initialDraft?.incoterms || 'FOB');
  const [channel, setChannel] = useState<SalesChannelName>(
    initialDraft?.channel || 'B2B Wholesale'
  );
  const [items, setItems] = useState<OrderLineItem[]>(() => initialDraft?.items || []);
  const [discountBdt, setDiscountBdt] = useState<number>(initialDraft?.discountBdt ?? 0);
  const [freightBdt, setFreightBdt] = useState<number>(initialDraft?.freightBdt ?? 4500);
  const [applyTax, setApplyTax] = useState<boolean>(
    initialDraft ? initialDraft.taxBdt > 0 : true
  );
  const [notes, setNotes] = useState<string>(
    initialDraft?.notes || 'Include EUDR leather trace sheet & AQL 1.5 inspection report.'
  );

  const [buyerQuery, setBuyerQuery] = useState('');
  const [catalogQuery, setCatalogQuery] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [customSku, setCustomSku] = useState('');
  const [customPrice, setCustomPrice] = useState<number>(3200);
  const [customQty, setCustomQty] = useState<number>(10);

  const filteredBuyers = useMemo(() => {
    const q = buyerQuery.trim().toLowerCase();
    const pool = activeBrand === 'ALL' ? buyers : buyers.filter((b) => b.brandId === brandId);
    if (!q) return pool.slice(0, 6);
    return pool
      .filter(
        (b) =>
          b.name.toLowerCase().includes(q) ||
          (b.companyName || '').toLowerCase().includes(q) ||
          b.email.toLowerCase().includes(q) ||
          b.country.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [activeBrand, brandId, buyerQuery, buyers]);

  const filteredVariants = useMemo(() => {
    const q = catalogQuery.trim().toLowerCase();
    const scoped = products.filter((p) => (activeBrand === 'ALL' ? true : p.brandId === brandId));
    const matches: { product: CockpitProduct; variant: CockpitVariant }[] = [];
    for (const p of scoped) {
      for (const v of p.variants) {
        if (
          !q ||
          p.title.toLowerCase().includes(q) ||
          v.sku.toLowerCase().includes(q) ||
          v.title.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q)
        ) {
          matches.push({ product: p, variant: v });
        }
        if (matches.length >= 12) return matches;
      }
    }
    return matches;
  }, [activeBrand, brandId, catalogQuery, products]);

  if (!open) return null;

  const subtotalBdt = items.reduce((s, li) => s + li.lineTotalBdt, 0);
  const taxBdt = applyTax ? Math.round(Math.max(0, subtotalBdt - discountBdt) * 0.05) : 0;
  const totalBdt = Math.max(0, subtotalBdt - discountBdt + freightBdt + taxBdt);

  const addCatalogVariant = (prod: CockpitProduct, variant: CockpitVariant) => {
    const defaultQty = incoterms !== 'DOMESTIC' || channel === 'B2B Wholesale' ? Math.max(10, prod.metafields.moq) : 2;
    const unitPrice = computeMoqTierPrice(prod, variant.priceBdt, defaultQty);
    const line: OrderLineItem = {
      id: `li-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      productId: prod.id,
      variantId: variant.id,
      sku: variant.sku,
      title: prod.title,
      variantSpec: variant.title,
      image: variant.image || prod.media[0]?.url || STUDIO_IMAGES.wallet,
      unitPriceBdt: unitPrice,
      quantity: defaultQty,
      fulfilledQuantity: 0,
      lineTotalBdt: unitPrice * defaultQty,
    };
    setItems((prev) => [...prev, line]);
  };

  const addCustomLine = () => {
    if (!customTitle.trim()) {
      notifyShell('Enter a custom line item description.', 'warning');
      return;
    }
    const qty = Math.max(1, customQty);
    const price = Math.max(0, customPrice);
    const line: OrderLineItem = {
      id: `li-cust-${Date.now()}`,
      productId: '',
      variantId: '',
      sku: customSku.trim().toUpperCase() || `BESPOKE-${String(Date.now()).slice(-4)}`,
      title: customTitle.trim(),
      variantSpec: 'Custom Bespoke Spec',
      image: STUDIO_IMAGES.folio,
      unitPriceBdt: price,
      quantity: qty,
      fulfilledQuantity: 0,
      lineTotalBdt: price * qty,
    };
    setItems((prev) => [...prev, line]);
    setCustomTitle('');
    setCustomSku('');
  };

  const updateLineQty = (lineId: string, qtyRaw: number) => {
    const qty = Math.max(1, Math.round(qtyRaw) || 1);
    setItems((prev) =>
      prev.map((li) => {
        if (li.id !== lineId) return li;
        const prod = li.productId ? products.find((p) => p.id === li.productId) : undefined;
        const variant = prod?.variants.find((v) => v.id === li.variantId);
        const unitPriceBdt =
          prod && variant
            ? computeMoqTierPrice(prod, variant.priceBdt, qty)
            : li.unitPriceBdt;
        return {
          ...li,
          quantity: qty,
          unitPriceBdt,
          lineTotalBdt: unitPriceBdt * qty,
        };
      })
    );
  };

  const buildDraftPayload = (status: CockpitDraftOrder['status']): CockpitDraftOrder => ({
    id: draftId,
    brandId,
    draftNumber,
    buyerId: buyerId || undefined,
    buyerName: buyerName.trim() || 'Walk-in / B2B Account',
    buyerEmail: buyerEmail.trim() || 'procurement@atelier-buyer.com',
    incoterms,
    channel,
    items,
    discountBdt,
    freightBdt,
    taxBdt,
    totalBdt,
    status,
    notes,
    version: initialDraft?.version || 1,
    createdAt: initialDraft?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  const handleSave = (status: 'Open' | 'Quote Sent') => {
    if (items.length === 0) {
      notifyShell('Add at least one catalog variant or custom item to save a draft.', 'warning');
      return;
    }
    const payload = buildDraftPayload(status);
    upsertDraftOrder(payload);
    notifyShell(`Saved draft quote ${payload.draftNumber} (${status})`, 'success');
    onClose();
  };

  const handleConvertNow = () => {
    if (items.length === 0) {
      notifyShell('Add at least one line item before converting to an active order.', 'warning');
      return;
    }
    const payload = buildDraftPayload('Open');
    upsertDraftOrder(payload);
    const res = convertDraftToOrder(payload.id);
    if (!res.ok || !res.data) {
      notifyShell(res.error || 'Failed to convert draft', 'error');
      return;
    }
    notifyShell(
      `Converted ${payload.draftNumber} -> ${res.data.orderNumber} & committed stock`,
      'success'
    );
    onClose();
    onConverted?.(res.data.id);
  };

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[92vh] bg-white rounded-xl border border-[#E3E3E3] shadow-2xl flex flex-col overflow-hidden text-xs"
      >
        <div className="px-5 py-3.5 border-b border-[#E3E3E3] bg-[#FAFAFA] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FilePlus2 className="w-4 h-4 text-[#008060]" />
            <div>
              <h2 className="text-sm font-bold text-[#1A1A1A]">
                Draft Order &amp; B2B Quote Builder · {draftNumber}
              </h2>
              <p className="text-[11px] text-[#616161]">
                Catalog variant picker with automatic MOQ tier pricing, custom bespoke lines, Incoterms &amp; 1-click inventory commit
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#EFEFEF] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* LEFT 2 COLUMNS: CATALOG PICKER + LINE ITEMS */}
          <div className="lg:col-span-2 space-y-4">
            {/* Search Catalog Variants */}
            <div className="border border-[#E3E3E3] rounded-xl p-3.5 space-y-2.5 bg-[#FBFBFB]">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#1A1A1A] flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-[#008060]" />
                  Add Catalog Variants (MOQ Pricing Auto-Applied)
                </span>
                <span className="text-[11px] text-[#616161]">
                  Click a variant to append
                </span>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={catalogQuery}
                  onChange={(e) => setCatalogQuery(e.target.value)}
                  placeholder="Search product title, SKU, or variant option..."
                  className="w-full pl-8 pr-3 py-2 rounded-lg border border-[#D4D4D4] bg-white"
                />
              </div>

              <div className="max-h-44 overflow-y-auto border border-[#E3E3E3] rounded-lg bg-white divide-y divide-[#EFEFEF]">
                {filteredVariants.map(({ product, variant }) => (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => addCatalogVariant(product, variant)}
                    className="w-full px-3 py-2 text-left hover:bg-[#F0FDF4] flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#1A1A1A] truncate">
                        {product.title} · <span className="font-mono text-[11px]">{variant.sku}</span>
                      </div>
                      <div className="text-[11px] text-[#616161] truncate">
                        {variant.title} · MOQ {product.metafields.moq} · {variant.totalAvailable} avail
                      </div>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <div className="font-bold text-[#008060]">৳{variant.priceBdt.toLocaleString()}</div>
                      <div className="text-[10px] text-[#616161]">+ Add</div>
                    </div>
                  </button>
                ))}
              </div>

              {/* Add Custom / Bespoke Line Item */}
              <div className="pt-2 border-t border-[#E3E3E3] grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Custom item description (e.g. Custom Brass Die Mold)"
                  className="sm:col-span-5 px-2.5 py-1.5 rounded-lg border border-[#D4D4D4] bg-white"
                />
                <input
                  value={customSku}
                  onChange={(e) => setCustomSku(e.target.value)}
                  placeholder="Custom SKU"
                  className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-[#D4D4D4] bg-white font-mono"
                />
                <input
                  type="number"
                  min={0}
                  value={customPrice}
                  onChange={(e) => setCustomPrice(Number(e.target.value) || 0)}
                  placeholder="Price ৳"
                  className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-[#D4D4D4] bg-white tabular-nums"
                />
                <input
                  type="number"
                  min={1}
                  value={customQty}
                  onChange={(e) => setCustomQty(Number(e.target.value) || 1)}
                  placeholder="Qty"
                  className="sm:col-span-1 px-2 py-1.5 rounded-lg border border-[#D4D4D4] bg-white tabular-nums"
                />
                <button
                  type="button"
                  onClick={addCustomLine}
                  className="sm:col-span-2 px-2.5 py-1.5 rounded-lg bg-[#1A1A1A] text-white font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Custom
                </button>
              </div>
            </div>

            {/* Line Items Table */}
            <div className="border border-[#E3E3E3] rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-[#FAFAFA] border-b border-[#E3E3E3] font-bold text-[#1A1A1A]">
                Quote Line Items ({items.length})
              </div>
              {items.length === 0 ? (
                <div className="p-6 text-center text-[#616161]">
                  Select variants or add a custom item above to populate this draft quote.
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead className="bg-[#F5F5F5] text-[11px] text-[#616161] border-b border-[#E3E3E3]">
                    <tr>
                      <th className="py-2 px-3">Item</th>
                      <th className="py-2 px-3">Unit Price (৳)</th>
                      <th className="py-2 px-3">Qty</th>
                      <th className="py-2 px-3 text-right">Line Total</th>
                      <th className="py-2 px-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFEF]">
                    {items.map((li) => (
                      <tr key={li.id}>
                        <td className="py-2 px-3">
                          <div className="font-semibold text-[#1A1A1A]">{li.title}</div>
                          <div className="text-[10px] font-mono text-[#616161]">
                            {li.sku} · {li.variantSpec}
                          </div>
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="number"
                            min={0}
                            value={li.unitPriceBdt}
                            onChange={(e) => {
                              const p = Math.max(0, Number(e.target.value) || 0);
                              setItems((prev) =>
                                prev.map((x) =>
                                  x.id === li.id
                                    ? { ...x, unitPriceBdt: p, lineTotalBdt: p * x.quantity }
                                    : x
                                )
                              );
                            }}
                            className="w-24 px-2 py-1 rounded border border-[#D4D4D4] tabular-nums"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="number"
                            min={1}
                            value={li.quantity}
                            onChange={(e) => updateLineQty(li.id, Number(e.target.value))}
                            className="w-20 px-2 py-1 rounded border border-[#D4D4D4] tabular-nums font-bold"
                          />
                        </td>
                        <td className="py-2 px-3 text-right tabular-nums font-bold text-[#1A1A1A]">
                          ৳{li.lineTotalBdt.toLocaleString()}
                        </td>
                        <td className="py-2 px-2 text-right">
                          <button
                            type="button"
                            onClick={() => setItems((prev) => prev.filter((x) => x.id !== li.id))}
                            className="text-[#8A8A8A] hover:text-[#B91C1C] cursor-pointer p-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: BUYER ASSIGNMENT, INCOTERMS & SUMMARY */}
          <div className="space-y-4">
            <div className="border border-[#E3E3E3] rounded-xl p-4 space-y-3">
              <div className="font-bold text-[#1A1A1A] flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-[#008060]" />
                Buyer &amp; Brand Assignment
              </div>

              <label className="block font-semibold text-[#303030]">
                Brand Namespace
                <select
                  value={brandId}
                  onChange={(e) => setBrandId(e.target.value as ConcreteBrandId)}
                  className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4D4D4] bg-white"
                >
                  {BRAND_NAMESPACES.filter((b) => b.id !== 'ALL').map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label} ({b.code})
                    </option>
                  ))}
                </select>
              </label>

              <div>
                <div className="font-semibold text-[#303030] mb-1">Lookup CRM Buyer</div>
                <input
                  value={buyerQuery}
                  onChange={(e) => setBuyerQuery(e.target.value)}
                  placeholder="Search buyer or company..."
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#D4D4D4]"
                />
                {buyerQuery.trim() && filteredBuyers.length > 0 && (
                  <div className="mt-1 max-h-32 overflow-y-auto border border-[#E3E3E3] rounded-lg divide-y divide-[#EFEFEF]">
                    {filteredBuyers.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          setBuyerId(b.id);
                          setBuyerName(b.companyName ? `${b.companyName} (${b.name})` : b.name);
                          setBuyerEmail(b.email);
                          setIncoterms(b.country === 'Bangladesh' ? 'DOMESTIC' : 'FOB');
                          setBuyerQuery('');
                        }}
                        className="w-full text-left px-2.5 py-1.5 hover:bg-[#F0FDF4] cursor-pointer"
                      >
                        <div className="font-semibold text-[#1A1A1A]">
                          {b.companyName || b.name}
                        </div>
                        <div className="text-[10px] text-[#616161]">
                          {b.city}, {b.country} · {b.paymentTerms}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <label className="block font-semibold text-[#303030]">
                Buyer / Account Name
                <input
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="e.g. Nordic Leather Collective"
                  className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4D4D4]"
                />
              </label>

              <label className="block font-semibold text-[#303030]">
                Buyer Email
                <input
                  value={buyerEmail}
                  onChange={(e) => setBuyerEmail(e.target.value)}
                  placeholder="procurement@company.eu"
                  className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4D4D4]"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="block font-semibold text-[#303030]">
                  Incoterms
                  <select
                    value={incoterms}
                    onChange={(e) => setIncoterms(e.target.value as IncotermsCode)}
                    className="mt-1 w-full px-2 py-1.5 rounded-lg border border-[#D4D4D4] bg-white font-semibold"
                  >
                    {INCOTERMS_LIST.map((inc) => (
                      <option key={inc} value={inc}>
                        {inc}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block font-semibold text-[#303030]">
                  Sales Channel
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as SalesChannelName)}
                    className="mt-1 w-full px-2 py-1.5 rounded-lg border border-[#D4D4D4] bg-white"
                  >
                    {CHANNELS_LIST.map((ch) => (
                      <option key={ch} value={ch}>
                        {ch}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <div className="border border-[#E3E3E3] rounded-xl p-4 space-y-2.5 bg-[#FAFAFA]">
              <div className="font-bold text-[#1A1A1A]">Quote Financial Summary</div>
              <div className="flex justify-between text-[#616161]">
                <span>Subtotal</span>
                <span className="tabular-nums font-semibold">৳{subtotalBdt.toLocaleString()}</span>
              </div>
              <label className="flex items-center justify-between text-[#616161]">
                <span>Discount (৳)</span>
                <input
                  type="number"
                  min={0}
                  value={discountBdt}
                  onChange={(e) => setDiscountBdt(Math.max(0, Number(e.target.value) || 0))}
                  className="w-24 px-2 py-1 rounded border border-[#D4D4D4] bg-white text-right tabular-nums"
                />
              </label>
              <label className="flex items-center justify-between text-[#616161]">
                <span>Freight ({incoterms})</span>
                <input
                  type="number"
                  min={0}
                  value={freightBdt}
                  onChange={(e) => setFreightBdt(Math.max(0, Number(e.target.value) || 0))}
                  className="w-24 px-2 py-1 rounded border border-[#D4D4D4] bg-white text-right tabular-nums"
                />
              </label>
              <label className="flex items-center justify-between text-[#616161] cursor-pointer">
                <span className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={applyTax}
                    onChange={(e) => setApplyTax(e.target.checked)}
                  />
                  Tax / Export Levy (5%)
                </span>
                <span className="tabular-nums">৳{taxBdt.toLocaleString()}</span>
              </label>
              <div className="flex justify-between pt-2 border-t border-[#E3E3E3] text-sm font-bold text-[#1A1A1A] tabular-nums">
                <span>Quote Total</span>
                <span>৳{totalBdt.toLocaleString()}</span>
              </div>

              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Quote & SLA notes..."
                className="w-full p-2 rounded-lg border border-[#D4D4D4] bg-white mt-2"
              />
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[#E3E3E3] bg-[#FAFAFA] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg border border-[#D4D4D4] bg-white font-semibold text-[#303030] cursor-pointer"
          >
            Cancel
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleSave('Open')}
              className="px-3.5 py-2 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] font-semibold text-[#303030] cursor-pointer"
            >
              Save Open Draft
            </button>
            <button
              type="button"
              onClick={() => handleSave('Quote Sent')}
              className="px-3.5 py-2 rounded-lg bg-[#1A1A1A] hover:bg-[#303030] text-white font-semibold cursor-pointer"
            >
              Mark Quote Sent
            </button>
            <button
              type="button"
              onClick={handleConvertNow}
              className="px-4 py-2 rounded-lg bg-[#008060] hover:bg-[#006E52] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Convert to Active Order (Commit Stock)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
