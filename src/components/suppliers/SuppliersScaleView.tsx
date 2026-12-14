import React, { useMemo, useState } from 'react';
import {
  Archive,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Columns,
  Download,
  Factory,
  History,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  addVaultSupplier,
  archiveVaultSupplier,
  createSupplierRfq,
  exportVaultEntity,
  queryVaultSuppliers,
  restoreVaultSupplier,
  useRealDataVault,
} from '../../engine/realDataVault';
import { useBuilderStore } from '../../store/builderStore';
import { IngestionPipelineTab, ScaleSupplier } from '../../types/scaleEnterprise';
import { RevisionsDrawer } from '../cms/RevisionsDrawer';
import { BulkCsvImportModal } from '../sync/BulkCsvImportModal';
import { RealDataEmptyBanner } from '../sync/RealDataEmptyBanner';
import { B2bBuyerPortalPanel } from './B2bBuyerPortalPanel';

export const SuppliersScaleView: React.FC = () => {
  const { state, dispatch } = useBuilderStore();
  const vault = useRealDataVault();
  const bn = state.locale === 'bn';

  const [viewMode, setViewMode] = useState<'registry' | 'b2b_portal'>('registry');
  const [query, setQuery] = useState('');
  const [archivedMode, setArchivedMode] = useState<'active' | 'archived'>('active');
  const [division, setDivision] = useState<string>('All');
  const [district, setDistrict] = useState<string>('All');
  const [compliance, setCompliance] = useState<string>('All');
  const [maxMoq, setMaxMoq] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [showCustomCols, setShowCustomCols] = useState(true);

  const [rfqSupplier, setRfqSupplier] = useState<ScaleSupplier | null>(null);
  const [rfqSku, setRfqSku] = useState('');
  const [rfqQty, setRfqQty] = useState(250);
  const [rfqTargetFob, setRfqTargetFob] = useState(14.5);
  const [rfqSample72h, setRfqSample72h] = useState(false);
  const [rfqNotes, setRfqNotes] = useState('');
  const [revTarget, setRevTarget] = useState<{ id: string; title: string } | null>(null);
  const [addSupplierOpen, setAddSupplierOpen] = useState(false);
  const [supName, setSupName] = useState('');
  const [supDivision, setSupDivision] = useState('Full-Grain Leather');
  const [supDistrict, setSupDistrict] = useState('Dhaka');
  const [supMoq, setSupMoq] = useState(150);
  const [supLeadDays, setSupLeadDays] = useState(18);
  const [supEmail, setSupEmail] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [importPipeline, setImportPipeline] = useState<IngestionPipelineTab>('dropzone');

  const customCols = vault.customColumns.suppliers || [];
  const visibleCustomCols = showCustomCols ? customCols : [];

  const divisions = useMemo(() => {
    const s = new Set<string>();
    vault.suppliers.forEach((sup) => {
      if (sup.productTypes && sup.productTypes.length > 0) {
        sup.productTypes.forEach((pt) => {
          if (pt) s.add(pt);
        });
      } else if (sup.division) {
        s.add(sup.division);
      }
    });
    return ['All', ...Array.from(s).slice(0, 14)];
  }, [vault.suppliers]);

  const districts = useMemo(() => {
    const s = new Set<string>();
    vault.suppliers.forEach((sup) => {
      if (sup.district) s.add(sup.district);
    });
    return ['All', ...Array.from(s)];
  }, [vault.suppliers]);

  const complianceFilters = useMemo(() => {
    const s = new Set<string>();
    vault.suppliers.forEach((sup) => {
      sup.compliance.forEach((c) => {
        if (c) s.add(c);
      });
    });
    return ['All', ...Array.from(s)];
  }, [vault.suppliers]);

  const bondedCount = useMemo(
    () => vault.suppliers.filter((s) => s.bondStatus === 'BONDED').length,
    [vault.suppliers]
  );

  const result = useMemo(
    () =>
      queryVaultSuppliers({
        query,
        division,
        district,
        compliance,
        maxMoq,
        only72hSample: false,
        page,
        pageSize,
        archivedMode,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [vault.version, query, division, district, compliance, maxMoq, page, pageSize, archivedMode]
  );

  const supplierNumberById = useMemo(() => {
    const map = new Map<string, number>();
    vault.suppliers.forEach((sup, idx) => {
      map.set(sup.id, sup.numericIndex ?? idx + 1);
    });
    return map;
  }, [vault.suppliers]);

  const formatSupplierNumericId = (sup: ScaleSupplier, fallbackNum: number) =>
    String(sup.numericIndex ?? supplierNumberById.get(sup.id) ?? fallbackNum).padStart(2, '0');

  const totalPages = Math.max(1, Math.ceil(result.totalMatched / pageSize));

  const openPipeline = (pipe: IngestionPipelineTab) => {
    setImportPipeline(pipe);
    setImportOpen(true);
  };

  const handleDispatchRfq = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rfqSupplier) return;
    const skuVal = rfqSku.trim() || vault.products[0]?.sku || '';
    const rec = createSupplierRfq({
      supplierId: rfqSupplier.id,
      supplierName: rfqSupplier.name,
      sku: skuVal,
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
          <div className="flex items-center gap-2">
            <span className="hh-status-dot bg-[#10b981]" aria-hidden="true" />
            <h1 className="text-xl font-bold tracking-tight text-white">
              {bn ? 'যাচাইকৃত সাপ্লায়ার নেটওয়ার্ক' : 'Verified Suppliers · BayXBengal'}{' '}
              <span className="font-mono text-zinc-400 font-normal tabular-nums">
                ({vault.stats.suppliersCount.toLocaleString()})
              </span>
            </h1>
          </div>
          <div className="text-xs font-mono text-zinc-500 mt-0.5 tabular-nums">
            Codebase Supplier Directory · {result.totalMatched.toLocaleString()} matched in {result.queryMs}ms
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
              placeholder={bn ? 'SUP ID, নাম, জেলা, EPB...' : 'Search ID, mill, district, EPB...'}
              className="bg-transparent text-xs text-white placeholder:text-zinc-500 outline-none w-56"
            />
          </div>

          {customCols.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCustomCols((v) => !v)}
              className={`h-9 px-3 rounded-md border text-xs font-mono inline-flex items-center gap-1.5 cursor-pointer ${
                showCustomCols
                  ? 'bg-[#101018] border-[#facc15]/50 text-[#facc15]'
                  : 'bg-[#09090e] border-white/15 text-zinc-300'
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              <span>+{customCols.length} Cols</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => openPipeline('dropzone')}
            className="h-9 px-3 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/15 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-[#facc15]" />
            <span>{bn ? 'ডেটা যুক্ত' : 'Connect / Import'}</span>
          </button>

          <button
            type="button"
            disabled={vault.suppliers.length === 0}
            onClick={() => exportVaultEntity('suppliers', 'csv')}
            className="h-9 px-2.5 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/15 text-xs font-mono text-[#10b981] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            <span>.CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setAddSupplierOpen(true)}
            className="h-9 px-3.5 rounded-md bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{bn ? 'নতুন সাপ্লায়ার' : 'Add Supplier'}</span>
          </button>
        </div>
      </div>

      {/* Mode Switcher: Verified Suppliers Registry vs B2B Buyer Portal & Automated RFQ */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setViewMode('registry')}
          className={`h-9 px-3.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
            viewMode === 'registry'
              ? 'bg-[#e11d48] border-[#e11d48] text-white'
              : 'bg-[#08080e] border-white/[0.09] text-zinc-300 hover:text-white'
          }`}
        >
          <Factory className="w-3.5 h-3.5" />
          <span>
            {bn
              ? `সাপ্লায়ার ডিরেক্টরি (${vault.stats.suppliersCount.toLocaleString()})`
              : `Verified Factory Registry (${vault.stats.suppliersCount.toLocaleString()})`}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode('b2b_portal')}
          className={`h-9 px-3.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
            viewMode === 'b2b_portal'
              ? 'bg-[#e11d48] border-[#e11d48] text-white'
              : 'bg-[#08080e] border-white/[0.09] text-zinc-300 hover:text-white'
          }`}
        >
          <Briefcase className="w-3.5 h-3.5 text-[#facc15]" />
          <Sparkles className="w-3 h-3 text-[#facc15]" />
          <span>
            {bn
              ? 'B2B বায়ার পোর্টাল ও অটো RFQ ক্যালকুলেটর'
              : 'B2B Buyer Portal & Automated RFQ'}
          </span>
        </button>
      </div>

      {viewMode === 'b2b_portal' ? (
        <B2bBuyerPortalPanel />
      ) : vault.suppliers.length === 0 ? (
        <RealDataEmptyBanner entity="suppliers" onOpenPipeline={openPipeline} />
      ) : (
        <>
          {/* Telemetry Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="group p-3.5 rounded-lg hh-kpi-card">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-zinc-500">VERIFIED FACTORIES</span>
                <span className="hh-status-dot bg-zinc-400/70" aria-hidden="true" />
              </div>
              <div className="text-lg font-bold text-white font-mono tabular-nums mt-0.5">
                {result.totalMatched.toLocaleString()}
              </div>
              <div className="hh-reveal-grid">
                <div className="hh-reveal-inner pt-1.5 mt-1.5 border-t border-white/[0.06] text-[10px] font-mono text-zinc-500 tabular-nums">
                  of {vault.stats.suppliersCount.toLocaleString()} indexed units
                </div>
              </div>
            </div>
            <div className="group p-3.5 rounded-lg hh-kpi-card">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-zinc-500">BONDED RMG</span>
                <span className="hh-status-dot bg-[#facc15]/80" aria-hidden="true" />
              </div>
              <div className="text-lg font-bold text-[#facc15] font-mono tabular-nums mt-0.5">
                {bondedCount.toLocaleString()}
              </div>
              <div className="hh-reveal-grid">
                <div className="hh-reveal-inner pt-1.5 mt-1.5 border-t border-white/[0.06] text-[10px] font-mono text-zinc-500 tabular-nums">
                  {vault.suppliers.length > 0 ? Math.round((bondedCount / vault.suppliers.length) * 100) : 0}% customs bonded
                </div>
              </div>
            </div>
            <div className="group p-3.5 rounded-lg hh-kpi-card">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-zinc-500">COMPLIANCE AUDITED</span>
                <span className="hh-status-dot bg-[#10b981]" aria-hidden="true" />
              </div>
              <div className="text-lg font-bold text-[#10b981] font-mono tabular-nums mt-0.5">
                {result.lwgGoldCount.toLocaleString()}
              </div>
              <div className="hh-reveal-grid">
                <div className="hh-reveal-inner pt-1.5 mt-1.5 border-t border-white/[0.06] text-[10px] font-mono text-zinc-500">
                  BSCI · OEKO-TEX · LWG
                </div>
              </div>
            </div>
            <div className="group p-3.5 rounded-lg hh-kpi-card">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-zinc-500">ACTIVE RFQS</span>
                <span className="hh-status-dot bg-[#e11d48]" aria-hidden="true" />
              </div>
              <div className="text-lg font-bold text-white font-mono tabular-nums mt-0.5">
                {vault.rfqs.length} · {result.queryMs}ms
              </div>
              <div className="hh-reveal-grid">
                <div className="hh-reveal-inner pt-1.5 mt-1.5 border-t border-white/[0.06] text-[10px] font-mono text-zinc-500">
                  Direct factory RFQ dispatch
                </div>
              </div>
            </div>
          </div>

          {/* Product Type Tabs & District/Compliance/MOQ Controls */}
          <div className="p-3 rounded-lg hh-section-shell space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex p-0.5 mr-1 rounded bg-[#06060b] border border-white/[0.09] text-[11px] font-mono">
                <button
                  type="button"
                  onClick={() => {
                    setArchivedMode('active');
                    setPage(1);
                  }}
                  className={`px-2 py-1 rounded cursor-pointer ${
                    archivedMode === 'active' ? 'bg-white text-[#06060b] font-bold' : 'text-zinc-400'
                  }`}
                >
                  {bn ? 'সক্রিয়' : 'Active'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setArchivedMode('archived');
                    setPage(1);
                  }}
                  className={`px-2 py-1 rounded cursor-pointer ${
                    archivedMode === 'archived' ? 'bg-white text-[#06060b] font-bold' : 'text-zinc-400'
                  }`}
                >
                  {bn ? 'আর্কাইভ' : 'Archived'} ({vault.suppliers.filter((s) => s.archived).length})
                </button>
              </div>
              {divisions.map((div) => (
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
                  setDistrict(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by District"
                className="h-8 px-2.5 rounded bg-[#050507] border border-white/15 text-xs font-mono text-zinc-200 outline-none"
              >
                {districts.map((d) => (
                  <option key={d} value={d}>
                    District: {d}
                  </option>
                ))}
              </select>

              <select
                value={compliance}
                onChange={(e) => {
                  setCompliance(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by Compliance"
                className="h-8 px-2.5 rounded bg-[#050507] border border-white/15 text-xs font-mono text-zinc-200 outline-none"
              >
                {complianceFilters.map((c) => (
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
                <option value="500">MOQ ≤ 500</option>
                <option value="2500">MOQ ≤ 2,500</option>
                <option value="5000">MOQ ≤ 5,000</option>
                <option value="10000">MOQ ≤ 10,000</option>
              </select>
            </div>
          </div>

          {/* Suppliers Table */}
          <div className="rounded-lg hh-section-shell overflow-hidden">
            <div className="px-4 py-2.5 hh-section-head flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="hh-status-dot bg-zinc-400" aria-hidden="true" />
                <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-300">
                  Supplier Ledger
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-mono text-zinc-500 tabular-nums">
                <span className="hh-hover-fade hidden sm:inline">Click any row to inspect dossier &amp; dispatch RFQ</span>
                <span>{result.totalMatched.toLocaleString()} records</span>
              </div>
            </div>
            <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-[#08080e] border-b border-white/[0.09]">
                  <tr className="text-[11px] font-mono text-zinc-500">
                    <th className="py-2.5 px-4 font-normal">ID</th>
                    <th className="py-2.5 px-3">Factory / Capacity</th>
                    <th className="py-2.5 px-3">Product Types</th>
                    <th className="py-2.5 px-3">District</th>
                    <th className="py-2.5 px-3">Compliance</th>
                    {visibleCustomCols.map((col) => (
                      <th key={col} className="py-2.5 px-3 text-[#facc15] whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                    <th className="py-2.5 px-3 text-right">MOQ</th>
                    <th className="py-2.5 px-3 text-right">Lead / Bond</th>
                    <th className="py-2.5 px-4 text-right">RFQ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05] text-xs">
                  {result.pageItems.map((s, idx) => (
                    <tr
                      key={s.id}
                      onClick={() => setRfqSupplier(s)}
                      className="hh-row-interactive hover:bg-white/[0.035] cursor-pointer"
                    >
                      <td className="py-2.5 px-4 font-mono text-[11px] text-zinc-500 tabular-nums whitespace-nowrap">
                        {formatSupplierNumericId(s, (page - 1) * pageSize + idx + 1)}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-white">{s.name || '—'}</div>
                        <div className="text-[10px] font-mono text-zinc-500">
                          {s.capacityDisplay ||
                            (s.capacityMonthly != null
                              ? `${s.capacityMonthly.toLocaleString()} pcs/mo`
                              : '—')}
                          {s.rating != null ? ` · ★ ${s.rating}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-zinc-300 max-w-[190px] truncate">
                        {s.division || '—'}
                      </td>
                      <td className="py-2.5 px-3 text-zinc-300 whitespace-nowrap">
                        {[s.district, s.country].filter(Boolean).join(', ') || '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[#10b981] max-w-[220px] truncate">
                        {s.compliance.join(' · ') || '—'}
                      </td>
                      {visibleCustomCols.map((col) => (
                        <td
                          key={col}
                          className="py-2.5 px-3 font-mono text-[11px] text-zinc-300 whitespace-nowrap max-w-[180px] truncate"
                        >
                          {s.customFields?.[col] || '—'}
                        </td>
                      ))}
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-white whitespace-nowrap">
                        {s.moqDisplay || (s.moq != null ? `${s.moq.toLocaleString()} pcs` : '—')}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="text-zinc-300">
                          {s.leadTimeDays != null ? `${s.leadTimeDays}d` : '—'}
                        </span>
                        {s.bondStatus && (
                          <span className="text-[#facc15] font-bold"> · {s.bondStatus}</span>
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
            <div className="px-4 py-2.5 bg-[#050507] border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-zinc-400">
              <span className="tabular-nums">
                Showing {result.totalMatched === 0 ? 0 : (page - 1) * pageSize + 1}–
                {Math.min(page * pageSize, result.totalMatched)} of{' '}
                {result.totalMatched.toLocaleString()}
              </span>
              <div className="flex items-center gap-2">
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  aria-label="Rows per page"
                  className="h-7 px-2 rounded bg-[#101018] border border-white/15 text-[11px] text-zinc-200 outline-none"
                >
                  <option value={25}>25 / page</option>
                  <option value={50}>50 / page</option>
                  <option value={100}>100 / page</option>
                  <option value={250}>250 / page</option>
                </select>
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
        </>
      )}

      {/* Supplier Dossier & Direct RFQ Drawer */}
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
                  <div className="text-[11px] font-mono text-zinc-500 tabular-nums">
                    ID {formatSupplierNumericId(rfqSupplier, 1)}
                    {rfqSupplier.epbId ? ` · ${rfqSupplier.epbId}` : ''}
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

              <div className="p-3 rounded bg-[#050507] border border-white/10 space-y-1.5 text-xs">
                <div className="flex items-center gap-2 text-zinc-200 font-semibold">
                  <Factory className="w-3.5 h-3.5 text-[#e11d48] shrink-0" />
                  <span>
                    {rfqSupplier.division || '—'} · {[rfqSupplier.district, rfqSupplier.country].filter(Boolean).join(', ') || '—'}
                  </span>
                </div>
                <div className="text-zinc-400">
                  Address: {rfqSupplier.factoryAddress || '—'}
                </div>
                <div className="text-zinc-400 font-mono text-[11px]">
                  Contact: {[rfqSupplier.contactPerson, rfqSupplier.designation].filter(Boolean).join(' · ') || '—'}
                </div>
                <div className="text-zinc-400 font-mono text-[11px]">
                  Phone: {rfqSupplier.phone || '—'} · Email: {rfqSupplier.contactEmail || '—'}
                </div>
                <div className="text-zinc-400 font-mono text-[11px]">
                  Website: {rfqSupplier.website || '—'}
                </div>
                <div className="text-zinc-400 font-mono text-[11px]">
                  Machinery: {rfqSupplier.machineryLines || '—'} · Source: {rfqSupplier.verificationSource || '—'}
                </div>
                {rfqSupplier.exportMarkets && rfqSupplier.exportMarkets.length > 0 && (
                  <div className="text-zinc-400 text-[11px]">
                    Markets: {rfqSupplier.exportMarkets.join(', ')}
                  </div>
                )}
                {rfqSupplier.notes && (
                  <div className="text-zinc-300 text-[11px] pt-1 border-t border-white/5">
                    {rfqSupplier.notes}
                  </div>
                )}
                <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#10b981] pt-1">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>{rfqSupplier.compliance.join(' · ') || '—'}</span>
                </div>
              </div>

              {rfqSupplier.customFields && Object.keys(rfqSupplier.customFields).length > 0 && (
                <div className="p-3 rounded bg-[#050507] border border-white/10 divide-y divide-white/5 text-xs font-mono">
                  {Object.entries(rfqSupplier.customFields).map(([k, v]) => (
                    <div key={k} className="py-1 flex items-center justify-between gap-2">
                      <span className="text-zinc-400 truncate">{k}</span>
                      <span className="text-zinc-200 truncate max-w-[200px]">{v || '—'}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-[10px] font-mono text-zinc-400 mb-1">TARGET SKU</label>
                  {vault.products.length > 0 ? (
                    <select
                      value={rfqSku || vault.products[0].sku}
                      onChange={(e) => setRfqSku(e.target.value)}
                      className="w-full h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none font-mono"
                    >
                      {vault.products.map((p) => (
                        <option key={p.id} value={p.sku}>
                          {p.sku} · {p.title}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={rfqSku}
                      onChange={(e) => setRfqSku(e.target.value)}
                      placeholder="Enter SKU code..."
                      className="w-full h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none font-mono"
                    />
                  )}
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
                  <span>Request Express Sample</span>
                </label>

                <div>
                  <label className="block text-[10px] font-mono text-zinc-400 mb-1">TECH PACK &amp; QA NOTES</label>
                  <textarea
                    rows={3}
                    value={rfqNotes}
                    onChange={(e) => setRfqNotes(e.target.value)}
                    placeholder="Optional RFQ notes..."
                    className="w-full p-2.5 rounded bg-[#050507] border border-white/15 outline-none text-xs resize-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRevTarget({ id: rfqSupplier.id, title: rfqSupplier.name })}
                  className="h-9 rounded bg-[#0d0d16] border border-white/15 text-zinc-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <History className="w-3.5 h-3.5 text-[#facc15]" />
                  <span>{bn ? 'রিভিশন' : 'Revisions'}</span>
                </button>
                {rfqSupplier.archived ? (
                  <button
                    type="button"
                    onClick={() => {
                      restoreVaultSupplier(rfqSupplier.id);
                      setRfqSupplier(null);
                    }}
                    className="h-9 rounded bg-[#0d0d16] border border-[#10b981]/40 text-[#10b981] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{bn ? 'রিস্টোর' : 'Restore'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      archiveVaultSupplier(rfqSupplier.id);
                      setRfqSupplier(null);
                    }}
                    className="h-9 rounded bg-[#0d0d16] border border-white/15 text-zinc-300 hover:text-[#e11d48] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>{bn ? 'আর্কাইভ' : 'Archive'}</span>
                  </button>
                )}
              </div>

              <button
                type="submit"
                className="w-full h-9 rounded bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send Production RFQ · ID {formatSupplierNumericId(rfqSupplier, 1)}</span>
              </button>

              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="text-[10px] font-mono text-zinc-500">
                  CODEBASE &amp; SENT RFQ LOG ({vault.rfqs.length})
                </div>
                {vault.rfqs.slice(0, 4).map((r) => (
                  <div
                    key={r.id}
                    className="p-2.5 rounded bg-[#050507] border border-white/10 text-[11px] font-mono space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-white font-bold">
                        {r.id} · {r.sku || r.category || 'RMG'} ({r.quantity.toLocaleString()} pcs)
                      </span>
                      <span className="text-[#facc15] shrink-0">{r.status}</span>
                    </div>
                    <div className="text-[10px] text-zinc-400 truncate">
                      {[r.buyerEmail, r.targetFobUsd != null ? `$${r.targetFobUsd}` : '', r.notes]
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </div>
                  </div>
                ))}
              </div>
            </form>

            <div className="pt-4 border-t border-white/10 text-[10px] font-mono text-zinc-500 flex justify-between">
              <span>{rfqSupplier.contactEmail || '—'}</span>
              <span>{rfqSupplier.moqDisplay || (rfqSupplier.moq != null ? `MOQ ${rfqSupplier.moq}` : '—')}</span>
            </div>
          </div>
        </div>
      )}

      {addSupplierOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setAddSupplierOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              if (!supName.trim()) return;
              const created = addVaultSupplier({
                name: supName,
                division: supDivision,
                district: supDistrict,
                moq: supMoq || null,
                leadTimeDays: supLeadDays || null,
                contactEmail: supEmail || null,
              });
              setAddSupplierOpen(false);
              setSupName('');
              setSupEmail('');
              dispatch({
                type: 'SET_TOAST',
                payload: `Added supplier ${created.name} (ID ${String(created.numericIndex || 1).padStart(2, '0')})`,
              });
            }}
            className="w-full max-w-md rounded-xl bg-[#08080e] border border-white/[0.09] p-5 space-y-3 text-white shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.09]">
              <span className="text-sm font-bold">{bn ? 'নতুন সাপ্লায়ার যুক্ত করুন' : 'Add Supplier'}</span>
              <button type="button" onClick={() => setAddSupplierOpen(false)} className="text-zinc-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              value={supName}
              onChange={(e) => setSupName(e.target.value)}
              placeholder="Factory / Tannery Name *"
              className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={supDivision}
                onChange={(e) => setSupDivision(e.target.value)}
                placeholder="Division / Product Type"
                className="h-9 px-3 rounded bg-[#06060b] border border-white/15 outline-none"
              />
              <input
                type="text"
                value={supDistrict}
                onChange={(e) => setSupDistrict(e.target.value)}
                placeholder="District"
                className="h-9 px-3 rounded bg-[#06060b] border border-white/15 outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={supMoq}
                onChange={(e) => setSupMoq(Number(e.target.value))}
                placeholder="MOQ"
                className="h-9 px-3 rounded bg-[#06060b] border border-white/15 font-mono outline-none"
              />
              <input
                type="number"
                value={supLeadDays}
                onChange={(e) => setSupLeadDays(Number(e.target.value))}
                placeholder="Lead Time (Days)"
                className="h-9 px-3 rounded bg-[#06060b] border border-white/15 font-mono outline-none"
              />
            </div>
            <input
              type="email"
              value={supEmail}
              onChange={(e) => setSupEmail(e.target.value)}
              placeholder="Contact Email (Optional)"
              className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 outline-none"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAddSupplierOpen(false)} className="h-8 px-3 rounded bg-[#0d0d16] border border-white/[0.09] text-zinc-300 cursor-pointer">
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
              <button type="submit" className="h-8 px-4 rounded bg-[#e11d48] text-white font-bold cursor-pointer">
                {bn ? 'সংরক্ষণ' : 'Save Supplier'}
              </button>
            </div>
          </form>
        </div>
      )}

      {revTarget && (
        <RevisionsDrawer
          open={Boolean(revTarget)}
          collection="suppliers"
          docId={revTarget.id}
          title={revTarget.title}
          onClose={() => setRevTarget(null)}
        />
      )}

      <BulkCsvImportModal
        open={importOpen}
        defaultEntity="suppliers"
        defaultPipeline={importPipeline}
        onClose={() => setImportOpen(false)}
      />
    </div>
  );
};
