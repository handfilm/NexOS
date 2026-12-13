import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Columns,
  Download,
  Plus,
  Search,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import {
  addVaultCustomer,
  exportVaultEntity,
  getCustomerOrders,
  queryVaultCustomers,
  useRealDataVault,
} from '../../engine/realDataVault';
import { trSegment } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import {
  IngestionPipelineTab,
  ScaleCustomer,
} from '../../types/scaleEnterprise';
import { BulkCsvImportModal } from '../sync/BulkCsvImportModal';
import { RealDataEmptyBanner } from '../sync/RealDataEmptyBanner';

export const CustomersScaleView: React.FC = () => {
  const { state, dispatch } = useBuilderStore();
  const vault = useRealDataVault();
  const bn = state.locale === 'bn';

  const [query, setQuery] = useState('');
  const [segment, setSegment] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'id_asc' | 'ltv_desc' | 'orders_desc'>('id_asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [showCustomCols, setShowCustomCols] = useState(true);

  const [selectedCustomer, setSelectedCustomer] = useState<ScaleCustomer | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importPipeline, setImportPipeline] = useState<IngestionPipelineTab>('dropzone');

  const [newName, setNewName] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newCountry, setNewCountry] = useState('');
  const [newSegment, setNewSegment] = useState<string>('retail-customer');

  const customCols = vault.customColumns.customers || [];
  const visibleCustomCols = showCustomCols ? customCols : [];

  const dynamicSegments = useMemo(() => {
    const tagSet = new Set<string>();
    vault.customers.forEach((c) => {
      c.tags.forEach((t) => {
        if (t) tagSet.add(t);
      });
    });
    return ['All', ...Array.from(tagSet), 'Repeat 5+ Orders'];
  }, [vault.customers]);

  const result = useMemo(
    () =>
      queryVaultCustomers({
        query,
        segment,
        branch: state.activeBranch,
        sortBy,
        page,
        pageSize,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [vault.version, query, segment, state.activeBranch, sortBy, page, pageSize]
  );

  const totalPages = Math.max(1, Math.ceil(result.totalMatched / pageSize));

  const customerLinkedOrders = useMemo(
    () => (selectedCustomer ? getCustomerOrders(selectedCustomer.id) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedCustomer, vault.version]
  );

  const embeddedHistoryEntries = useMemo(() => {
    if (!selectedCustomer?.purchaseHistory) return [];
    const seen = new Set(customerLinkedOrders.flatMap((o) => [o.id, o.orderNumber]));
    return selectedCustomer.purchaseHistory.filter(
      (h) => !seen.has(h.orderId) && !seen.has(h.orderNumber)
    );
  }, [selectedCustomer, customerLinkedOrders]);

  const openPipeline = (pipe: IngestionPipelineTab) => {
    setImportPipeline(pipe);
    setImportOpen(true);
  };

  const handleCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = addVaultCustomer({
      name: newName,
      company: newCompany,
      email: newEmail,
      phone: newPhone,
      segment: newSegment,
      city: newCity,
      country: newCountry,
    });
    setAddModalOpen(false);
    setNewName('');
    setNewCompany('');
    setNewEmail('');
    setNewPhone('');
    setNewCity('');
    setNewCountry('');
    setSelectedCustomer(created);
    dispatch({
      type: 'SET_TOAST',
      payload: bn ? `নতুন গ্রাহক সংরক্ষিত: ${created.id}` : `Saved customer ${created.id} to IndexedDB`,
    });
  };

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <span className="hh-status-dot bg-[#10b981]" aria-hidden="true" />
            <span>
              {bn ? 'গ্রাহক ও B2B বায়ার' : 'Customers'}{' '}
              <span className="font-mono text-[#facc15] tabular-nums">
                ({vault.stats.customersCount.toLocaleString()})
              </span>
            </span>
          </h1>
          <div className="text-xs font-mono text-zinc-400 mt-0.5 tabular-nums">
            Codebase CRM Index · {result.totalMatched.toLocaleString()} matched in {result.queryMs}ms
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 px-3 h-9 rounded-md bg-[#09090e] border border-white/15 focus-within:border-[#e11d48]">
            <Search className="w-3.5 h-3.5 text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder={
                bn
                  ? 'ID, নাম, ইমেইল, ফোন, শহর...'
                  : 'Search ID, name, email, phone, city...'
              }
              className="bg-transparent text-xs text-white placeholder:text-zinc-500 outline-none w-52 sm:w-64"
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
            disabled={vault.customers.length === 0}
            onClick={() => exportVaultEntity('customers', 'csv')}
            title="Export Full Customers CSV (Preserving Custom Columns)"
            className="h-9 px-2.5 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/15 text-xs font-mono text-zinc-300 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5 text-[#10b981]" />
            <span className="hidden sm:inline">.CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="h-9 px-3.5 rounded-md bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{bn ? 'গ্রাহক যোগ' : 'Add Customer'}</span>
          </button>
        </div>
      </div>

      {vault.customers.length === 0 ? (
        <RealDataEmptyBanner entity="customers" onOpenPipeline={openPipeline} />
      ) : (
        <>
          {/* LTV & Repeat-Rate Header Telemetry Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="group p-3.5 rounded-lg hh-kpi-card">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-zinc-500">
                  {bn ? 'ম্যাচড অ্যাকাউন্ট' : 'MATCHED ACCOUNTS'}
                </span>
                <span className="hh-status-dot bg-zinc-400" aria-hidden="true" />
              </div>
              <div className="text-lg font-bold text-white font-mono tabular-nums mt-0.5">
                {result.totalMatched.toLocaleString()}
              </div>
              <div className="hh-reveal-grid">
                <div className="hh-reveal-inner pt-1.5 mt-1.5 border-t border-white/[0.06] text-[10px] font-mono text-zinc-500 tabular-nums">
                  {vault.stats.customersCount.toLocaleString()} total indexed
                </div>
              </div>
            </div>
            <div className="group p-3.5 rounded-lg hh-kpi-card">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-zinc-500">
                  {bn ? 'সঞ্চিত LTV ভলিউম' : 'AGGREGATE LTV'}
                </span>
                <span className="hh-status-dot bg-[#facc15]" aria-hidden="true" />
              </div>
              <div className="text-lg font-bold text-[#facc15] font-mono tabular-nums mt-0.5">
                ৳{result.totalLtvBdt.toLocaleString()}
              </div>
              <div className="hh-reveal-grid">
                <div className="hh-reveal-inner pt-1.5 mt-1.5 border-t border-white/[0.06] text-[10px] font-mono text-zinc-500 tabular-nums">
                  Avg ৳{result.totalMatched > 0 ? Math.round(result.totalLtvBdt / result.totalMatched).toLocaleString() : 0} / buyer
                </div>
              </div>
            </div>
            <div className="group p-3.5 rounded-lg hh-kpi-card">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-zinc-500">
                  {bn ? '৫+ রিপিট রেট' : 'REPEAT 5+ RATE'}
                </span>
                <span className="hh-status-dot bg-[#10b981]" aria-hidden="true" />
              </div>
              <div className="text-lg font-bold text-[#10b981] font-mono tabular-nums mt-0.5">
                {result.repeatRatePct}% · {result.repeatCount.toLocaleString()}
              </div>
              <div className="hh-reveal-grid">
                <div className="hh-reveal-inner pt-1.5 mt-1.5 border-t border-white/[0.06] text-[10px] font-mono text-zinc-500 tabular-nums">
                  Accounts with 5+ orders
                </div>
              </div>
            </div>
            <div className="group p-3.5 rounded-lg hh-kpi-card">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-zinc-500">
                  {bn ? 'ইন্ডেক্স কুয়েরি গতি' : 'INDEX LOOKUP LATENCY'}
                </span>
                <span className="hh-status-dot bg-[#38bdf8]" aria-hidden="true" />
              </div>
              <div className="text-lg font-bold text-white font-mono tabular-nums mt-0.5">
                {result.queryMs}ms
              </div>
              <div className="hh-reveal-grid">
                <div className="hh-reveal-inner pt-1.5 mt-1.5 border-t border-white/[0.06] text-[10px] font-mono text-zinc-500 tabular-nums">
                  Direct codebase scan
                </div>
              </div>
            </div>
          </div>

          {/* Segment Tabs & Sort */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {dynamicSegments.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setSegment(tab);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                    segment === tab
                      ? 'bg-[#e11d48] text-white'
                      : 'bg-[#09090e] border border-white/10 text-zinc-300 hover:text-white'
                  }`}
                >
                  {tab === 'All' ? `All ${vault.stats.customersCount.toLocaleString()}` : tab}
                </button>
              ))}
            </div>

            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as 'id_asc' | 'ltv_desc' | 'orders_desc');
                setPage(1);
              }}
              aria-label="Sort customers"
              className="h-8 px-2.5 rounded-md bg-[#09090e] border border-white/10 text-xs font-mono text-zinc-200 outline-none"
            >
              <option value="id_asc">ID / Codebase Order</option>
              <option value="ltv_desc">Highest LTV (৳)</option>
              <option value="orders_desc">Most Orders</option>
            </select>
          </div>

          {/* Paginated Table with Dynamic Custom Columns */}
          <div className="rounded-lg hh-section-shell overflow-hidden">
            <div className="hh-section-head px-4 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="hh-status-dot bg-[#10b981]" aria-hidden="true" />
                <span className="text-xs font-semibold text-white">
                  {bn ? 'গ্রাহক রেজিস্ট্রি' : 'Customer Registry'}
                </span>
                <span className="hh-hover-fade text-[11px] font-mono text-zinc-500 hidden sm:inline">
                  · {bn ? 'প্রোফাইল ও অর্ডারের জন্য সারিতে ক্লিক করুন' : 'Click row for CRM profile & orders'}
                </span>
              </div>
              <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
                {result.totalMatched.toLocaleString()} {bn ? 'টি' : 'accounts'}
              </span>
            </div>
            <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-[#08080e] border-b border-white/[0.09]">
                  <tr className="text-[11px] font-mono text-zinc-400">
                    <th className="py-2.5 px-4">ID</th>
                    <th className="py-2.5 px-3">{bn ? 'অ্যাকাউন্ট / ক্রেতা' : 'Customer / Contact'}</th>
                    <th className="py-2.5 px-3">{bn ? 'সেগমেন্ট' : 'Segment'}</th>
                    <th className="py-2.5 px-3">{bn ? 'অবস্থান' : 'Location'}</th>
                    <th className="py-2.5 px-3">{bn ? 'ট্যাগ' : 'Tags'}</th>
                    {visibleCustomCols.map((col) => (
                      <th key={col} className="py-2.5 px-3 text-[#facc15] whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                    <th className="py-2.5 px-3 text-right">{bn ? 'অর্ডার' : 'Orders'}</th>
                    <th className="py-2.5 px-4 text-right">{bn ? 'LTV (BDT)' : 'Lifetime LTV'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-xs">
                  {result.pageItems.length === 0 && (
                    <tr>
                      <td colSpan={7 + visibleCustomCols.length} className="py-10 text-center text-zinc-500">
                        {bn ? 'কোনো গ্রাহক মেলেনি' : 'No matching customers in index.'}
                      </td>
                    </tr>
                  )}
                  {result.pageItems.map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => setSelectedCustomer(c)}
                      className="hh-row-interactive hover:bg-white/[0.035] cursor-pointer"
                    >
                      <td className="py-2.5 px-4 font-mono text-[11px] text-[#facc15] whitespace-nowrap">
                        {c.id}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-white">{c.company || c.name || '—'}</div>
                        <div className="text-[11px] font-mono text-zinc-500">
                          {[c.email, c.phone].filter(Boolean).join(' · ') || '—'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-zinc-300 whitespace-nowrap">
                        {c.segment ? trSegment(state.locale, c.segment) : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-zinc-300 whitespace-nowrap">
                        {[c.city, c.country].filter(Boolean).join(', ') || '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-zinc-400 whitespace-nowrap">
                        {c.tags.slice(0, 2).join(' · ') || '—'}
                      </td>
                      {visibleCustomCols.map((col) => (
                        <td
                          key={col}
                          className="py-2.5 px-3 font-mono text-[11px] text-zinc-300 whitespace-nowrap max-w-[180px] truncate"
                        >
                          {c.customFields?.[col] || '—'}
                        </td>
                      ))}
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-zinc-200">
                        {c.ordersCount}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums text-white whitespace-nowrap">
                        ৳{c.lifetimeSpendBdt.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="px-4 py-2.5 bg-[#08080e] border-t border-white/[0.09] flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-zinc-400">
              <div className="tabular-nums">
                Showing{' '}
                {result.totalMatched === 0 ? 0 : (page - 1) * pageSize + 1}–
                {Math.min(page * pageSize, result.totalMatched)} of{' '}
                {result.totalMatched.toLocaleString()}
              </div>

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

      {/* Customer Profile & Real Order History Drawer */}
      {selectedCustomer && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex justify-end"
          onClick={() => setSelectedCustomer(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-[#09090e] border-l border-white/15 text-white p-5 flex flex-col justify-between overflow-y-auto shadow-2xl"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div>
                  <div className="text-[11px] font-mono text-[#facc15]">{selectedCustomer.id}</div>
                  <div className="text-lg font-bold text-white">
                    {selectedCustomer.company || selectedCustomer.name || '—'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCustomer(null)}
                  aria-label="Close customer profile"
                  className="w-8 h-8 rounded bg-[#050507] border border-white/15 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 rounded-lg bg-[#050507] border border-white/10 space-y-1.5 text-xs">
                <div className="flex items-center gap-2 font-semibold text-white">
                  <UserCheck className="w-4 h-4 text-[#10b981]" />
                  <span>{selectedCustomer.name || '—'}</span>
                </div>
                <div className="font-mono text-zinc-400">Email: {selectedCustomer.email || '—'}</div>
                <div className="font-mono text-zinc-400">Phone: {selectedCustomer.phone || '—'}</div>
                <div className="text-zinc-300">
                  Address: {selectedCustomer.addressLine1 || '—'}
                </div>
                <div className="text-zinc-400 font-mono text-[11px]">
                  {[selectedCustomer.city, selectedCustomer.country].filter(Boolean).join(', ') || '—'}
                  {selectedCustomer.segment ? ` · ${selectedCustomer.segment}` : ''}
                </div>
                <div className="text-zinc-500 font-mono text-[10px] pt-1 flex justify-between">
                  <span>Created: {selectedCustomer.createdAt ? selectedCustomer.createdAt.slice(0, 10) : '—'}</span>
                  <span>Last Order: {selectedCustomer.lastOrderAt ? selectedCustomer.lastOrderAt.slice(0, 10) : '—'}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded bg-[#050507] border border-white/10">
                  <div className="text-[10px] font-mono text-zinc-500">ORDERS</div>
                  <div className="text-base font-bold font-mono tabular-nums mt-0.5">
                    {selectedCustomer.ordersCount}
                  </div>
                </div>
                <div className="p-3 rounded bg-[#050507] border border-white/10">
                  <div className="text-[10px] font-mono text-zinc-500">LIFETIME LTV</div>
                  <div className="text-base font-bold font-mono text-[#facc15] tabular-nums mt-0.5">
                    ৳{selectedCustomer.lifetimeSpendBdt.toLocaleString()}
                  </div>
                </div>
              </div>

              {selectedCustomer.purchasedSkus && selectedCustomer.purchasedSkus.length > 0 && (
                <div className="p-3 rounded bg-[#050507] border border-white/10 text-xs">
                  <div className="text-[10px] font-mono text-zinc-500 mb-1">PURCHASED SKUS</div>
                  <div className="font-mono text-zinc-200">
                    {selectedCustomer.purchasedSkus.join(', ')}
                  </div>
                </div>
              )}

              {selectedCustomer.customFields &&
                Object.keys(selectedCustomer.customFields).length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-mono text-[#facc15] uppercase">
                      CUSTOM FIELDS ({Object.keys(selectedCustomer.customFields).length})
                    </div>
                    <div className="p-3 rounded bg-[#050507] border border-white/10 divide-y divide-white/5 text-xs font-mono">
                      {Object.entries(selectedCustomer.customFields).map(([k, v]) => (
                        <div key={k} className="py-1.5 flex items-center justify-between gap-2">
                          <span className="text-zinc-400 truncate">{k}</span>
                          <span className="text-zinc-200 text-right truncate max-w-[200px]">
                            {v || '—'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              <div className="space-y-2">
                <div className="text-[11px] font-mono text-zinc-400 uppercase">
                  {bn ? 'সম্পর্কিত অর্ডার ইতিহাস' : 'LINKED ORDER HISTORY'} (
                  {customerLinkedOrders.length + embeddedHistoryEntries.length})
                </div>
                {customerLinkedOrders.length === 0 && embeddedHistoryEntries.length === 0 ? (
                  <div className="p-3 rounded bg-[#050507] border border-white/10 text-xs text-zinc-500">
                    No matching orders linked in codebase data.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {customerLinkedOrders.map((ord) => (
                      <div
                        key={ord.id}
                        className="p-3 rounded bg-[#050507] border border-white/10 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between font-mono">
                          <span className="font-bold text-white">{ord.orderNumber}</span>
                          <span className="text-[#facc15]">{ord.totalDisplay}</span>
                        </div>
                        <div className="font-mono text-[11px] text-zinc-400">
                          {ord.status} · {ord.source || ord.channel || '—'} · {ord.skuSummary}
                        </div>
                      </div>
                    ))}
                    {embeddedHistoryEntries.map((h) => (
                      <div
                        key={h.orderId || h.orderNumber}
                        className="p-3 rounded bg-[#050507] border border-white/10 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between font-mono">
                          <span className="font-bold text-white">{h.orderNumber || h.orderId}</span>
                          <span className="text-[#facc15]">৳{h.total.toLocaleString()}</span>
                        </div>
                        <div className="font-mono text-[11px] text-zinc-400">
                          {h.date ? h.date.slice(0, 10) : '—'} · {h.itemsCount} items
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 text-[10px] font-mono text-zinc-500 flex justify-between">
              <span>HANDS &amp; HEAD · {selectedCustomer.branchId}</span>
              <span>{selectedCustomer.tags.join(' · ') || '—'}</span>
            </div>
          </div>
        </div>
      )}

      {/* + Add Customer Modal */}
      {addModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setAddModalOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreateCustomer}
            className="w-full max-w-md rounded-xl bg-[#09090e] border border-white/15 p-5 space-y-3 text-white shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="text-sm font-bold">{bn ? 'নতুন গ্রাহক যোগ করুন' : 'Add Customer to IndexedDB'}</div>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                aria-label="Close modal"
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 text-xs">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Full Name *"
                className="h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none"
              />
              <input
                type="text"
                value={newCompany}
                onChange={(e) => setNewCompany(e.target.value)}
                placeholder="Company (Optional)"
                className="h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none"
              />
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="Email (Optional)"
                className="h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none"
              />
              <input
                type="text"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="Phone"
                className="h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  placeholder="City"
                  className="h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none"
                />
                <input
                  type="text"
                  value={newCountry}
                  onChange={(e) => setNewCountry(e.target.value)}
                  placeholder="Country"
                  className="h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none"
                />
              </div>
              <input
                type="text"
                value={newSegment}
                onChange={(e) => setNewSegment(e.target.value)}
                placeholder="Segment / Tag"
                className="h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="h-8 px-3 rounded bg-[#101018] border border-white/15 text-xs text-zinc-300 cursor-pointer"
              >
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="h-8 px-4 rounded bg-[#e11d48] text-white text-xs font-bold cursor-pointer"
              >
                {bn ? 'সংরক্ষণ করুন' : 'Save Customer'}
              </button>
            </div>
          </form>
        </div>
      )}

      <BulkCsvImportModal
        open={importOpen}
        defaultEntity="customers"
        defaultPipeline={importPipeline}
        onClose={() => setImportOpen(false)}
      />
    </div>
  );
};
