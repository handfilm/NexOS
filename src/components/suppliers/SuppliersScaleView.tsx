import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Factory,
  Search,
  Send,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import {
  createSupplierRfq,
  exportScaleEntity,
  queryScaleSuppliers,
  useScaleEnterprise,
} from '../../engine/scaleDataStore';
import { useBuilderStore } from '../../store/builderStore';
import {
  ScaleSupplier,
  SupplierCompliance,
  SupplierDistrict,
  SupplierDivision,
} from '../../types/scaleEnterprise';
import { BulkCsvImportModal } from '../sync/BulkCsvImportModal';

const DIVISIONS: ('All' | SupplierDivision)[] = [
  'All',
  'Knitwear',
  'Woven & Denim',
  'Full-Grain Leather',
  '316L & Brass Hardware',
  'Lingerie & Seamless',
];

const DISTRICTS: ('All' | SupplierDistrict)[] = [
  'All',
  'Dhaka',
  'Gazipur',
  'Savar',
  'Narayanganj',
  'Ashulia',
  'Chattogram',
  'Bagerhat/Satkhira',
  'Dongguan',
  'Tokyo/Himeji',
];

const COMPLIANCE_FILTERS: ('All' | SupplierCompliance)[] = [
  'All',
  'ISO 9001',
  'BSCI',
  'SEDEX',
  'LWG Gold',
];

export const SuppliersScaleView: React.FC = () => {
  const { state, dispatch } = useBuilderStore();
  const scale = useScaleEnterprise();
  const bn = state.locale === 'bn';

  const [query, setQuery] = useState('');
  const [division, setDivision] = useState<'All' | SupplierDivision>('All');
  const [district, setDistrict] = useState<'All' | SupplierDistrict>('All');
  const [compliance, setCompliance] = useState<'All' | SupplierCompliance>('All');
  const [maxMoq, setMaxMoq] = useState<number | null>(null);
  const [only72h, setOnly72h] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 50;

  const [rfqSupplier, setRfqSupplier] = useState<ScaleSupplier | null>(null);
  const [rfqSku, setRfqSku] = useState('RX-HS-01');
  const [rfqQty, setRfqQty] = useState(250);
  const [rfqTargetFob, setRfqTargetFob] = useState(14.5);
  const [rfqSample72h, setRfqSample72h] = useState(true);
  const [rfqNotes, setRfqNotes] = useState('AQL 1.5 inspection · ±1.2mm stitch & buckle calibration');
  const [importOpen, setImportOpen] = useState(false);

  const result = useMemo(
    () =>
      queryScaleSuppliers({
        query,
        division,
        district,
        compliance,
        maxMoq,
        only72hSample: only72h,
        page,
        pageSize,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scale.version, query, division, district, compliance, maxMoq, only72h, page]
  );

  const totalPages = Math.max(1, Math.ceil(result.totalMatched / pageSize));

  const handleDispatchRfq = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rfqSupplier) return;
    const rec = createSupplierRfq({
      supplierId: rfqSupplier.id,
      supplierName: rfqSupplier.name,
      sku: rfqSku,
      quantity: rfqQty,
      targetFobUsd: rfqTargetFob,
      sample72hRequested: rfqSample72h,
      notes: rfqNotes,
    });
    setRfqSupplier(null);
    dispatch({
      type: 'SET_TOAST',
      payload: bn
        ? `RFQ প্রেরিত: ${rec.id} (${rec.supplierId})`
        : `Dispatched ${rec.id} to ${rec.supplierId} (${rec.supplierName})`,
    });
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white">
            {bn ? 'যাচাইকৃত সাপ্লায়ার নেটওয়ার্ক' : 'Verified Suppliers · BayXBengal'}{' '}
            <span className="font-mono text-[#facc15] tabular-nums">
              ({scale.stats.suppliersCount.toLocaleString()})
            </span>
          </h1>
          <div className="text-xs font-mono text-zinc-400 mt-0.5 tabular-nums">
            BD RMG &amp; Leather + Dongguan + Tokyo · {result.totalMatched.toLocaleString()} matched in{' '}
            {result.queryMs}ms
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 px-3 h-9 rounded-md bg-[#09090e] border border-white/15">
            <Search className="w-3.5 h-3.5 text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder={bn ? 'SUP-0001, Gazipur, LWG Gold...' : 'Search SUP-0001, mill, Gazipur, LWG...'}
              className="bg-transparent text-xs text-white placeholder:text-zinc-500 outline-none w-56"
            />
          </div>

          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="h-9 px-3 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/15 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-[#facc15]" />
            <span>{bn ? 'CSV ইম্পোর্ট' : 'Import Sheet'}</span>
          </button>

          <button
            type="button"
            onClick={() => exportScaleEntity('suppliers', 'csv')}
            className="h-9 px-2.5 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/15 text-xs font-mono text-[#10b981] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>.CSV</span>
          </button>
        </div>
      </div>

      {/* Telemetry Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-lg bg-[#09090e] border border-white/10">
          <div className="text-[11px] font-mono text-zinc-500">VERIFIED FACTORIES</div>
          <div className="text-lg font-bold text-white font-mono tabular-nums mt-0.5">
            {result.totalMatched.toLocaleString()}
          </div>
        </div>
        <div className="p-3.5 rounded-lg bg-[#09090e] border border-white/10">
          <div className="text-[11px] font-mono text-zinc-500">72H SAMPLE READY</div>
          <div className="text-lg font-bold text-[#facc15] font-mono tabular-nums mt-0.5">
            {result.sample72hCount.toLocaleString()}
          </div>
        </div>
        <div className="p-3.5 rounded-lg bg-[#09090e] border border-white/10">
          <div className="text-[11px] font-mono text-zinc-500">LWG GOLD CERTIFIED</div>
          <div className="text-lg font-bold text-[#10b981] font-mono tabular-nums mt-0.5">
            {result.lwgGoldCount.toLocaleString()}
          </div>
        </div>
        <div className="p-3.5 rounded-lg bg-[#09090e] border border-white/10">
          <div className="text-[11px] font-mono text-zinc-500">ACTIVE RFQS</div>
          <div className="text-lg font-bold text-white font-mono tabular-nums mt-0.5">
            {scale.rfqs.length} · {result.queryMs}ms
          </div>
        </div>
      </div>

      {/* Division Tabs & District/Compliance/MOQ Controls */}
      <div className="p-3 rounded-lg bg-[#09090e] border border-white/10 space-y-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {DIVISIONS.map((div) => (
            <button
              key={div}
              type="button"
              onClick={() => {
                setDivision(div);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                division === div
                  ? 'bg-[#e11d48] text-white'
                  : 'bg-[#101018] border border-white/10 text-zinc-300 hover:text-white'
              }`}
            >
              {div}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/10">
          <select
            value={district}
            onChange={(e) => {
              setDistrict(e.target.value as 'All' | SupplierDistrict);
              setPage(1);
            }}
            aria-label="Filter by District"
            className="h-8 px-2.5 rounded bg-[#050507] border border-white/15 text-xs font-mono text-zinc-200 outline-none"
          >
            {DISTRICTS.map((d) => (
              <option key={d} value={d}>
                District: {d}
              </option>
            ))}
          </select>

          <select
            value={compliance}
            onChange={(e) => {
              setCompliance(e.target.value as 'All' | SupplierCompliance);
              setPage(1);
            }}
            aria-label="Filter by Compliance"
            className="h-8 px-2.5 rounded bg-[#050507] border border-white/15 text-xs font-mono text-zinc-200 outline-none"
          >
            {COMPLIANCE_FILTERS.map((c) => (
              <option key={c} value={c}>
                Audit: {c}
              </option>
            ))}
          </select>

          <select
            value={maxMoq ?? ''}
            onChange={(e) => {
              setMaxMoq(e.target.value ? Number(e.target.value) : null);
              setPage(1);
            }}
            aria-label="Filter by Max MOQ"
            className="h-8 px-2.5 rounded bg-[#050507] border border-white/15 text-xs font-mono text-zinc-200 outline-none"
          >
            <option value="">Any MOQ</option>
            <option value="200">MOQ ≤ 200</option>
            <option value="300">MOQ ≤ 300</option>
            <option value="500">MOQ ≤ 500</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setOnly72h((v) => !v);
              setPage(1);
            }}
            className={`h-8 px-3 rounded text-xs font-mono font-bold cursor-pointer transition-colors ${
              only72h
                ? 'bg-[#facc15] text-[#050507]'
                : 'bg-[#050507] border border-white/15 text-zinc-300'
            }`}
          >
            72H SAMPLE ONLY
          </button>
        </div>
      </div>

      {/* Suppliers Table */}
      <div className="rounded-lg border border-white/10 bg-[#09090e] overflow-hidden">
        <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-[#050507] border-b border-white/10">
              <tr className="text-[11px] font-mono text-zinc-400">
                <th className="py-2.5 px-4">ID</th>
                <th className="py-2.5 px-3">Factory / Atelier</th>
                <th className="py-2.5 px-3">Division</th>
                <th className="py-2.5 px-3">District</th>
                <th className="py-2.5 px-3">Compliance</th>
                <th className="py-2.5 px-3 text-right">MOQ</th>
                <th className="py-2.5 px-3 text-right">Lead / 72H</th>
                <th className="py-2.5 px-4 text-right">RFQ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-xs">
              {result.pageItems.map((s) => (
                <tr
                  key={s.id}
                  onClick={() => setRfqSupplier(s)}
                  className="hover:bg-[#101018] transition-colors cursor-pointer"
                >
                  <td className="py-2.5 px-4 font-mono text-[11px] text-[#facc15] whitespace-nowrap">
                    {s.id}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-white">{s.name}</div>
                    <div className="text-[10px] font-mono text-zinc-500">
                      {s.capacityMonthly.toLocaleString()} pcs/mo · ★ {s.rating}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-zinc-300 whitespace-nowrap">
                    {s.division}
                  </td>
                  <td className="py-2.5 px-3 text-zinc-300 whitespace-nowrap">
                    {s.district}, {s.country}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-[#10b981] whitespace-nowrap">
                    {s.compliance.join(' · ')}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-white whitespace-nowrap">
                    {s.moq} pcs
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    <span className="text-zinc-300">{s.leadTimeDays}d</span>
                    {s.sample72h && (
                      <span className="text-[#facc15] font-bold"> · 72H</span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => setRfqSupplier(s)}
                      className="h-7 px-2.5 rounded bg-[#e11d48] hover:bg-[#be123c] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      <span>RFQ</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-2.5 bg-[#050507] border-t border-white/10 flex items-center justify-between text-xs font-mono text-zinc-400">
          <span className="tabular-nums">
            Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, result.totalMatched)} of{' '}
            {result.totalMatched.toLocaleString()}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="Previous page"
              className="w-7 h-7 rounded bg-[#101018] border border-white/15 flex items-center justify-center text-zinc-300 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="tabular-nums text-[11px]">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Next page"
              className="w-7 h-7 rounded bg-[#101018] border border-white/15 flex items-center justify-center text-zinc-300 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Direct RFQ Drawer */}
      {rfqSupplier && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex justify-end"
          onClick={() => setRfqSupplier(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-[#09090e] border-l border-white/15 text-white p-5 flex flex-col justify-between overflow-y-auto shadow-2xl"
          >
            <form onSubmit={handleDispatchRfq} className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div>
                  <div className="text-[11px] font-mono text-[#facc15]">
                    DIRECT RFQ · {rfqSupplier.id}
                  </div>
                  <div className="text-base font-bold text-white">{rfqSupplier.name}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setRfqSupplier(null)}
                  aria-label="Close RFQ drawer"
                  className="w-8 h-8 rounded bg-[#050507] border border-white/15 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 rounded bg-[#050507] border border-white/10 space-y-1 text-xs">
                <div className="flex items-center gap-2 text-zinc-200 font-semibold">
                  <Factory className="w-3.5 h-3.5 text-[#e11d48]" />
                  <span>{rfqSupplier.division} · {rfqSupplier.district}, {rfqSupplier.country}</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#10b981]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{rfqSupplier.compliance.join(' · ')}</span>
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-[10px] font-mono text-zinc-400 mb-1">TARGET SKU</label>
                  <select
                    value={rfqSku}
                    onChange={(e) => setRfqSku(e.target.value)}
                    className="w-full h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none font-mono"
                  >
                    {scale.products.map((p) => (
                      <option key={p.id} value={p.sku}>
                        {p.sku} · {p.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-mono text-zinc-400 mb-1">QUANTITY</label>
                    <input
                      type="number"
                      min={10}
                      value={rfqQty}
                      onChange={(e) => setRfqQty(Number(e.target.value))}
                      className="w-full h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono text-zinc-400 mb-1">TARGET FOB ($)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={rfqTargetFob}
                      onChange={(e) => setRfqTargetFob(Number(e.target.value))}
                      className="w-full h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none font-mono tabular-nums"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rfqSample72h}
                    onChange={(e) => setRfqSample72h(e.target.checked)}
                  />
                  <span>Request 72H Express Prototype Sample</span>
                </label>

                <div>
                  <label className="block text-[10px] font-mono text-zinc-400 mb-1">TECH PACK &amp; QA NOTES</label>
                  <textarea
                    rows={3}
                    value={rfqNotes}
                    onChange={(e) => setRfqNotes(e.target.value)}
                    className="w-full p-2.5 rounded bg-[#050507] border border-white/15 outline-none text-xs resize-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full h-9 rounded bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send Production RFQ to {rfqSupplier.id}</span>
              </button>

              {/* Recent RFQs */}
              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="text-[10px] font-mono text-zinc-500">
                  RECENT RFQ LOG ({scale.rfqs.length})
                </div>
                {scale.rfqs.slice(0, 4).map((r) => (
                  <div
                    key={r.id}
                    className="p-2.5 rounded bg-[#050507] border border-white/10 text-[11px] font-mono flex items-center justify-between"
                  >
                    <span className="truncate text-zinc-300">
                      {r.id} · {r.sku} ({r.quantity})
                    </span>
                    <span className="text-[#facc15] shrink-0">{r.status}</span>
                  </div>
                ))}
              </div>
            </form>

            <div className="pt-4 border-t border-white/10 text-[10px] font-mono text-zinc-500 flex justify-between">
              <span>{rfqSupplier.contactEmail}</span>
              <span>MOQ {rfqSupplier.moq}</span>
            </div>
          </div>
        </div>
      )}

      <BulkCsvImportModal
        open={importOpen}
        defaultEntity="suppliers"
        onClose={() => setImportOpen(false)}
      />
    </div>
  );
};
