import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Factory,
  FileCheck2,
  Globe,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  type B2bRfqThreadRow,
  convertB2bRfqToPo,
  createB2bRfq,
  fetchB2bRfqs,
  isFirebaseUserSignedIn,
  replyB2bRfq,
} from '../../engine/commerceApiClient';
import { createSupplierRfq, createVaultOrder, useRealDataVault } from '../../engine/realDataVault';
import { useBuilderStore } from '../../store/builderStore';

const FX_PER_USD: Record<'USD' | 'EUR' | 'GBP' | 'JPY', number> = {
  USD: 1.0,
  EUR: 0.92,
  GBP: 0.79,
  JPY: 154.0,
};

const CURRENCY_SYMBOL: Record<'USD' | 'EUR' | 'GBP' | 'JPY', string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  JPY: '¥',
};

const COMPLIANCE_DOSSIERS = [
  { code: 'REACH', titleEn: 'EU REACH Annex XVII', titleBn: 'ইইউ REACH কমপ্লায়েন্স', detail: 'Cr-VI < 3ppm · Azo-free certified' },
  { code: 'EUDR', titleEn: 'EUDR Deforestation Trace', titleBn: 'EUDR ট্রেসিবিলিটি', detail: 'Polygon geolocation hide batch ID' },
  { code: 'BSCI', titleEn: 'Amfori BSCI Social', titleBn: 'BSCI সোশ্যাল অডিট', detail: 'Grade-A audited factory partner' },
  { code: 'LWG', titleEn: 'LWG Gold Tannery', titleBn: 'LWG গোল্ড ট্যানারি', detail: 'Effluent & chrome recovery verified' },
];

export const B2bBuyerPortalPanel: React.FC = () => {
  const { state, dispatch } = useBuilderStore();
  const vault = useRealDataVault();
  const bn = state.locale === 'bn';
  const tenantId = state.activeTenantId || 'hh-flagship';

  const [rfqs, setRfqs] = useState<B2bRfqThreadRow[]>([]);
  const [selectedRfqId, setSelectedRfqId] = useState<string>('');
  const [busy, setBusy] = useState(false);

  // Tiered MOQ & FOB Calculator State
  const [selectedSku, setSelectedSku] = useState<string>(() => vault.products[0]?.sku || 'HH-WLT-01');
  const [currency, setCurrency] = useState<'USD' | 'EUR' | 'GBP' | 'JPY'>('EUR');
  const [quantity, setQuantity] = useState<number>(250);
  const [incoterm, setIncoterm] = useState<'FOB Dhaka' | 'CIF Rotterdam' | 'DDP London' | 'CIF Tokyo'>('FOB Dhaka');
  const [brandLine, setBrandLine] = useState<'HANDS & HEAD' | 'RAWx' | 'Arutemika'>('Arutemika');
  const [arutemikaIsolated, setArutemikaIsolated] = useState<boolean>(true);
  const [buyerCompany, setBuyerCompany] = useState('Amsterdam Leather Atelier BV');
  const [selectedCompliance, setSelectedCompliance] = useState<string[]>(['REACH', 'EUDR', 'LWG']);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('');

  // Negotiation Counter-Offer Draft
  const [replySender, setReplySender] = useState<'buyer' | 'factory'>('factory');
  const [counterUnitPrice, setCounterUnitPrice] = useState<string>('15.80');
  const [replyNoteEn, setReplyNoteEn] = useState(
    'Confirmed LWG Grade-A full-grain hide availability. Lead time 21 days FOB Dhaka.'
  );
  const [replyNoteBn, setReplyNoteBn] = useState(
    'এলডব্লিউজি গ্রেড-এ ফুল-গ্রেইন চামড়ার স্টক নিশ্চিত। ডেলিভারি ২১ দিন (FOB ঢাকা)।'
  );

  const loadRfqs = async () => {
    if (!isFirebaseUserSignedIn()) return;
    try {
      const res = await fetchB2bRfqs(tenantId);
      setRfqs(res.rfqs || []);
      if (!selectedRfqId && res.rfqs?.[0]) {
        setSelectedRfqId(res.rfqs[0].id);
      }
    } catch {
      // handled cleanly
    }
  };

  useEffect(() => {
    void loadRfqs();
  }, [tenantId]);

  const activeSkuObj = useMemo(
    () => vault.products.find((p) => p.sku === selectedSku) || vault.products[0],
    [selectedSku, vault.products]
  );

  const tierDiscountPct = quantity >= 500 ? 22 : quantity >= 250 ? 15 : quantity >= 100 ? 8 : 0;
  const baseUsd = activeSkuObj?.fobUsd || Math.max(8.5, Number(((activeSkuObj?.priceBdt || 2400) / 120).toFixed(2)));
  const unitForeign = Number((baseUsd * (1 - tierDiscountPct / 100) * FX_PER_USD[currency]).toFixed(2));
  const freightPerUnitForeign =
    incoterm === 'FOB Dhaka' ? 0 : incoterm === 'DDP London' ? Number((3.8 * FX_PER_USD[currency]).toFixed(2)) : Number((2.2 * FX_PER_USD[currency]).toFixed(2));
  const landedUnitForeign = Number((unitForeign + freightPerUnitForeign).toFixed(2));
  const totalOrderForeign = Number((landedUnitForeign * quantity).toFixed(2));

  // AI Factory Matcher ranking verified suppliers from Vault 2,761 registry
  const matchedFactories = useMemo(() => {
    const scored = vault.suppliers
      .filter((s) => !s.archived)
      .slice(0, 300)
      .map((sup) => {
        let score = 50;
        const types = [...(sup.productTypes || []), sup.division || ''].join(' ').toLowerCase();
        if (arutemikaIsolated && types.includes('leather')) score += 25;
        if (!arutemikaIsolated && (types.includes('apparel') || types.includes('knit') || types.includes('leather'))) score += 20;
        if (sup.moq <= quantity) score += 15;
        const compOverlap = selectedCompliance.filter((tag) =>
          sup.compliance.some((c) => c.toUpperCase().includes(tag))
        ).length;
        score += compOverlap * 8;
        if (sup.bondStatus === 'BONDED') score += 5;
        return { sup, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);
    return scored;
  }, [arutemikaIsolated, quantity, selectedCompliance, vault.suppliers]);

  const activeSupplier = useMemo(
    () =>
      matchedFactories.find((m) => m.sup.id === selectedSupplierId)?.sup ||
      matchedFactories[0]?.sup ||
      vault.suppliers[0],
    [matchedFactories, selectedSupplierId, vault.suppliers]
  );

  const selectedThread = useMemo(
    () => rfqs.find((r) => r.id === selectedRfqId) || rfqs[0] || null,
    [rfqs, selectedRfqId]
  );

  const handleDispatchRfq = async () => {
    if (!activeSupplier) return;
    if (!isFirebaseUserSignedIn()) {
      dispatch({
        type: 'SET_TOAST',
        payload: bn ? 'Cloud SQL RFQ পাঠাতে অপারেটর সেশন চালু করুন' : 'Operator session required to save B2B RFQ thread',
      });
      return;
    }

    const effectiveBrand = arutemikaIsolated ? 'Arutemika' : brandLine;
    const brandNoticeEn = arutemikaIsolated
      ? 'Entity: Arutemika (arutemika.com) — Independent Real Leather Exporter, Tech by HANDS & HEAD.'
      : `Brand Line: ${effectiveBrand} · HANDS & HEAD Export Desk.`;

    const briefEn = `${brandNoticeEn} Requesting ${quantity} pcs of ${selectedSku} (${incoterm}) at target ${CURRENCY_SYMBOL[currency]}${landedUnitForeign}/unit. Compliance: ${selectedCompliance.join(', ')}.`;
    const briefBn = `${arutemikaIsolated ? 'আরুতেমিকা (স্বাধীন রিয়েল লেদার এক্সপোর্টার)' : effectiveBrand} · ${quantity} পিস (${selectedSku}, ${incoterm}) — টার্গেট দর ${CURRENCY_SYMBOL[currency]}${landedUnitForeign} প্রতি ইউনিট।`;

    setBusy(true);
    try {
      const targetMinor = Math.round(landedUnitForeign * 100);
      const res = await createB2bRfq(tenantId, {
        supplierId: activeSupplier.id,
        supplierName: activeSupplier.name,
        buyerCompany: buyerCompany.trim() || 'Global Buyer',
        brandLine: effectiveBrand,
        arutemikaIsolated,
        sku: selectedSku,
        quantity,
        currency,
        targetUnitPriceMinor: targetMinor,
        incoterm,
        complianceTags: selectedCompliance,
        briefEn,
        briefBn,
      });

      createSupplierRfq({
        supplierId: activeSupplier.id,
        supplierName: activeSupplier.name,
        sku: selectedSku,
        quantity,
        targetFobUsd: baseUsd,
        sample72hRequested: true,
        notes: briefEn,
      });

      setRfqs((prev) => [res.rfq, ...prev]);
      setSelectedRfqId(res.rfq.id);
      dispatch({
        type: 'SET_TOAST',
        payload: bn ? `RFQ পাঠানো হয়েছে: ${res.rfq.rfqCode}` : `Dispatched B2B RFQ ${res.rfq.rfqCode}`,
      });
    } catch (err) {
      dispatch({
        type: 'SET_TOAST',
        payload: err instanceof Error ? err.message : 'Failed to dispatch RFQ',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSendCounterOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedThread || !isFirebaseUserSignedIn()) return;
    setBusy(true);
    try {
      const minor = Math.round((Number(counterUnitPrice) || selectedThread.quotedUnitPriceMinor / 100) * 100);
      const res = await replyB2bRfq(tenantId, selectedThread.id, {
        sender: replySender,
        quotedUnitPriceMinor: minor,
        textEn: replyNoteEn.trim(),
        textBn: replyNoteBn.trim(),
        nextStatus: replySender === 'buyer' ? 'accepted' : 'counter_offer',
      });
      setRfqs((prev) => prev.map((r) => (r.id === res.rfq.id ? res.rfq : r)));
      dispatch({ type: 'SET_TOAST', payload: `Updated RFQ ${res.rfq.rfqCode}` });
    } catch (err) {
      dispatch({ type: 'SET_TOAST', payload: err instanceof Error ? err.message : 'Reply failed' });
    } finally {
      setBusy(false);
    }
  };

  const handleConvertToPo = async (thread: B2bRfqThreadRow) => {
    if (!isFirebaseUserSignedIn()) return;
    setBusy(true);
    try {
      const res = await convertB2bRfqToPo(tenantId, thread.id);
      createVaultOrder({
        customerName: thread.buyerCompany,
        sku: thread.sku,
        productTitle: `${thread.rfqCode} · ${thread.sku} (${thread.incoterm})`,
        qty: thread.quantity,
        unitPriceBdt: Math.round((thread.quotedUnitPriceMinor / 100) * 120),
        branchId: 'EU_WHOLESALE',
        channel: 'B2B Wholesale PO',
        destination: thread.incoterm,
        paymentMethod: 'Export Wire / LC',
        status: 'Paid',
      });
      setRfqs((prev) => prev.map((r) => (r.id === res.rfq.id ? res.rfq : r)));
      dispatch({
        type: 'SET_TOAST',
        payload: bn
          ? `PO তৈরি হয়েছে: ${res.order.orderNumber}`
          : `Converted RFQ to Production PO ${res.order.orderNumber}`,
      });
    } catch (err) {
      dispatch({ type: 'SET_TOAST', payload: err instanceof Error ? err.message : 'PO conversion failed' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left 7 Cols: B2B Buyer Calculator + Arutemika Isolation + AI Factory Matcher */}
        <div className="lg:col-span-7 p-4 rounded-lg bg-[#08080e] border border-white/[0.09] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Globe className="w-4 h-4 text-[#facc15]" />
                <span>{bn ? 'B2B বায়ার পোর্টাল ও অটো RFQ ইঞ্জিন' : 'B2B Buyer Portal & Automated Supplier RFQ'}</span>
              </div>
              <p className="text-xs text-zinc-400">
                {bn
                  ? 'FOB/CIF ক্যালকুলেটর, ২,৭৬১ কারখানা ম্যাচিং ও দ্বিভাষিক নেগোসিয়েশন'
                  : 'Tiered MOQ/FOB pricing, 2,761 verified factories matcher & 1-click PO settlement'}
              </p>
            </div>

            <label className="px-2.5 py-1.5 rounded bg-emerald-500/15 border border-emerald-500/40 flex items-center gap-2 text-[11px] font-semibold text-emerald-300 cursor-pointer">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{bn ? 'Arutemika পৃথকীকরণ' : 'Arutemika Non-RAWx Isolation'}</span>
              <input
                type="checkbox"
                checked={arutemikaIsolated}
                onChange={(e) => {
                  setArutemikaIsolated(e.target.checked);
                  if (e.target.checked) setBrandLine('Arutemika');
                }}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div>
              <label className="block font-mono text-[10px] text-zinc-400 mb-1">EXPORT SKU</label>
              <select
                value={selectedSku}
                onChange={(e) => setSelectedSku(e.target.value)}
                className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/15 text-white outline-none"
              >
                {vault.products.slice(0, 40).map((p) => (
                  <option key={p.id} value={p.sku}>
                    {p.sku} · {p.title.slice(0, 26)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-mono text-[10px] text-zinc-400 mb-1">BUYER COMPANY</label>
              <input
                type="text"
                value={buyerCompany}
                onChange={(e) => setBuyerCompany(e.target.value)}
                className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/15 text-white outline-none"
              />
            </div>

            <div>
              <label className="block font-mono text-[10px] text-zinc-400 mb-1">BRAND ENTITY</label>
              <select
                value={arutemikaIsolated ? 'Arutemika' : brandLine}
                disabled={arutemikaIsolated}
                onChange={(e) => setBrandLine(e.target.value as 'HANDS & HEAD' | 'RAWx' | 'Arutemika')}
                className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/15 text-white outline-none disabled:opacity-70"
              >
                <option value="Arutemika">Arutemika (arutemika.com)</option>
                <option value="HANDS & HEAD">HANDS &amp; HEAD Export</option>
                <option value="RAWx">RAWx Heavyweight</option>
              </select>
            </div>

            <div>
              <label className="block font-mono text-[10px] text-zinc-400 mb-1">QUANTITY (UNITS)</label>
              <input
                type="number"
                min={50}
                step={50}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(50, Number(e.target.value) || 50))}
                className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/15 font-mono text-white outline-none tabular-nums"
              />
            </div>

            <div>
              <label className="block font-mono text-[10px] text-zinc-400 mb-1">CURRENCY</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as 'USD' | 'EUR' | 'GBP' | 'JPY')}
                className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/15 font-mono text-white outline-none"
              >
                <option value="EUR">EUR (€)</option>
                <option value="USD">USD ($)</option>
                <option value="GBP">GBP (£)</option>
                <option value="JPY">JPY (¥)</option>
              </select>
            </div>

            <div>
              <label className="block font-mono text-[10px] text-zinc-400 mb-1">INCOTERM</label>
              <select
                value={incoterm}
                onChange={(e) => setIncoterm(e.target.value as typeof incoterm)}
                className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/15 font-mono text-white outline-none"
              >
                <option value="FOB Dhaka">FOB Dhaka</option>
                <option value="CIF Rotterdam">CIF Rotterdam</option>
                <option value="DDP London">DDP London</option>
                <option value="CIF Tokyo">CIF Tokyo</option>
              </select>
            </div>
          </div>

          {/* Live FOB Summary */}
          <div className="grid grid-cols-3 gap-2.5 p-3 rounded-lg bg-[#06060b] border border-white/[0.08] font-mono text-xs tabular-nums">
            <div>
              <div className="text-[10px] text-zinc-500">VOLUME TIER</div>
              <div className="font-bold text-[#10b981]">-{tierDiscountPct}% ({quantity}+)</div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">LANDED / UNIT</div>
              <div className="font-bold text-white">
                {CURRENCY_SYMBOL[currency]}
                {landedUnitForeign}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">EST. ORDER TOTAL</div>
              <div className="font-bold text-[#facc15]">
                {CURRENCY_SYMBOL[currency]}
                {totalOrderForeign.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Export Compliance Dossiers */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
            {COMPLIANCE_DOSSIERS.map((doc) => {
              const checked = selectedCompliance.includes(doc.code);
              return (
                <button
                  key={doc.code}
                  type="button"
                  onClick={() =>
                    setSelectedCompliance((prev) =>
                      prev.includes(doc.code) ? prev.filter((x) => x !== doc.code) : [...prev, doc.code]
                    )
                  }
                  className={`p-2 rounded border text-left cursor-pointer ${
                    checked
                      ? 'bg-[#10b981]/15 border-[#10b981]/50 text-white'
                      : 'bg-[#06060b] border-white/[0.08] text-zinc-400'
                  }`}
                >
                  <div className="font-mono font-bold flex items-center justify-between">
                    <span>{doc.code}</span>
                    {checked && <FileCheck2 className="w-3 h-3 text-[#10b981]" />}
                  </div>
                  <div className="text-[10px] text-zinc-400 truncate mt-0.5">{doc.detail}</div>
                </button>
              );
            })}
          </div>

          {/* AI Factory Matcher */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-white">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#facc15]" />
                {bn
                  ? '২,৭৬১ কারখানা থেকে AI সেরা ম্যাচ'
                  : `AI Matched Factories (${vault.stats.suppliersCount.toLocaleString()} Registry)`}
              </span>
              <span className="text-[10px] font-mono text-zinc-400">TOP 6 RANKED</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {matchedFactories.map(({ sup, score }) => {
                const isSelected = activeSupplier?.id === sup.id;
                return (
                  <button
                    key={sup.id}
                    type="button"
                    onClick={() => setSelectedSupplierId(sup.id)}
                    className={`p-2.5 rounded border text-left text-xs cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#e11d48]/15 border-[#e11d48] text-white'
                        : 'bg-[#06060b] border-white/[0.08] text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold truncate">{sup.name}</span>
                      <span className="font-mono text-[10px] text-[#10b981] shrink-0">{score}% Match</span>
                    </div>
                    <div className="text-[10px] font-mono text-zinc-400 mt-0.5">
                      {sup.district} · MOQ {sup.moq} · {sup.leadTimeDays}d · {sup.compliance.slice(0, 2).join('/')}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            disabled={busy || !activeSupplier}
            onClick={() => void handleDispatchRfq()}
            className="w-full h-10 rounded-md bg-[#e11d48] hover:bg-[#be123c] disabled:opacity-40 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>
              {bn
                ? `দ্বিভাষিক RFQ পাঠান → ${activeSupplier?.name || ''}`
                : `Draft & Dispatch Bilingual EN/BN RFQ → ${activeSupplier?.name || ''}`}
            </span>
          </button>
        </div>

        {/* Right 5 Cols: Multi-Round RFQ Negotiation Thread & 1-Click PO Conversion */}
        <div className="lg:col-span-5 p-4 rounded-lg bg-[#08080e] border border-white/[0.09] space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <Factory className="w-4 h-4 text-[#10b981]" />
              <span>{bn ? `RFQ ও PO থ্রেড (${rfqs.length})` : `Active B2B RFQ Threads (${rfqs.length})`}</span>
            </div>
          </div>

          {rfqs.length > 0 && (
            <select
              value={selectedThread?.id || ''}
              onChange={(e) => setSelectedRfqId(e.target.value)}
              className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/15 text-xs font-mono text-white outline-none"
            >
              {rfqs.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.rfqCode} · {r.sku} · {r.status.toUpperCase()}
                </option>
              ))}
            </select>
          )}

          {selectedThread ? (
            <div className="space-y-3">
              <div className="p-3 rounded bg-[#06060b] border border-white/[0.08] space-y-1 text-xs">
                <div className="flex items-center justify-between font-mono">
                  <span className="text-[#facc15] font-bold">{selectedThread.rfqCode}</span>
                  <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] uppercase text-white">
                    {selectedThread.status}
                  </span>
                </div>
                <div className="font-semibold text-white">{selectedThread.supplierName}</div>
                <div className="text-[11px] text-zinc-400">
                  {selectedThread.quantity} units · {selectedThread.incoterm} · Quoted{' '}
                  {CURRENCY_SYMBOL[selectedThread.currency]}
                  {(selectedThread.quotedUnitPriceMinor / 100).toFixed(2)}/unit
                </div>
                <p className="text-[11px] text-zinc-300 pt-1">{bn ? selectedThread.briefBn : selectedThread.briefEn}</p>
              </div>

              {/* Negotiation Messages */}
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {(selectedThread.messagesJson || []).map((m) => (
                  <div
                    key={m.id}
                    className={`p-2 rounded text-[11px] ${
                      m.sender === 'buyer'
                        ? 'bg-sky-500/10 border border-sky-500/30 text-sky-100'
                        : 'bg-amber-500/10 border border-amber-500/30 text-amber-100'
                    }`}
                  >
                    <div className="flex justify-between font-mono text-[10px] opacity-75">
                      <span>{m.sender.toUpperCase()} · {m.actor}</span>
                      <span>
                        {m.currency} {(m.unitPriceMinor / 100).toFixed(2)}
                      </span>
                    </div>
                    <div className="mt-0.5">{bn && m.textBn ? m.textBn : m.textEn}</div>
                  </div>
                ))}
              </div>

              {selectedThread.status !== 'po_converted' ? (
                <>
                  <form onSubmit={handleSendCounterOffer} className="space-y-2 pt-2 border-t border-white/[0.08] text-xs">
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={replySender}
                        onChange={(e) => setReplySender(e.target.value as 'buyer' | 'factory')}
                        className="h-8 px-2 rounded bg-[#06060b] border border-white/15 font-mono text-white outline-none"
                      >
                        <option value="factory">Factory Counter-Offer</option>
                        <option value="buyer">Buyer Accept / Reply</option>
                      </select>
                      <input
                        type="text"
                        value={counterUnitPrice}
                        onChange={(e) => setCounterUnitPrice(e.target.value)}
                        placeholder="Unit price"
                        className="h-8 px-2 rounded bg-[#06060b] border border-white/15 font-mono text-white outline-none"
                      />
                    </div>
                    <input
                      type="text"
                      value={bn ? replyNoteBn : replyNoteEn}
                      onChange={(e) => (bn ? setReplyNoteBn(e.target.value) : setReplyNoteEn(e.target.value))}
                      className="w-full h-8 px-2.5 rounded bg-[#06060b] border border-white/15 text-white outline-none"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full h-8 rounded bg-[#0d0d16] hover:bg-[#161624] border border-white/15 text-zinc-100 font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquarePlus className="w-3.5 h-3.5 text-[#facc15]" />
                      <span>{bn ? 'পাল্টা অফার যোগ করুন' : 'Append Counter-Offer Round'}</span>
                    </button>
                  </form>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleConvertToPo(selectedThread)}
                    className="w-full h-9 rounded-md bg-[#10b981] hover:bg-emerald-600 text-[#050507] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{bn ? '১-ক্লিকে PO তৈরি ও লেজারে পাঠান' : '1-Click Convert RFQ → Production PO'}</span>
                  </button>
                </>
              ) : (
                <div className="p-2.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-xs font-mono text-emerald-200">
                  PO COMMITTED · Order ID: {selectedThread.convertedOrderId}
                </div>
              )}
            </div>
          ) : (
            <div className="p-6 text-center text-xs text-zinc-500 border border-dashed border-white/[0.08] rounded">
              {bn
                ? 'বাম পাশ থেকে কোনো সাপ্লায়ার বেছে নিয়ে RFQ পাঠান।'
                : 'Select a matched factory on the left and click Dispatch Bilingual RFQ.'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
