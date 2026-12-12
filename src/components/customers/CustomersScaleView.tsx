import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Plus,
  Search,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import {
  addScaleCustomer,
  exportScaleEntity,
  getCustomerOrders,
  queryScaleCustomers,
  useScaleEnterprise,
} from '../../engine/scaleDataStore';
import { trSegment } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { ScaleCustomer, ScaleCustomerSegment } from '../../types/scaleEnterprise';
import { BulkCsvImportModal } from '../sync/BulkCsvImportModal';

type CustomerSegmentTab = 'All' | ScaleCustomerSegment | 'Repeat 5+ Orders';

export const CustomersScaleView: React.FC = () => {
  const { state, dispatch } = useBuilderStore();
  const scale = useScaleEnterprise();
  const bn = state.locale === 'bn';

  const [query, setQuery] = useState('');
  const [segment, setSegment] = useState<CustomerSegmentTab>('All');
  const [sortBy, setSortBy] = useState<'id_asc' | 'ltv_desc' | 'orders_desc'>('id_asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const [selectedCustomer, setSelectedCustomer] = useState<ScaleCustomer | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const [newName, setNewName] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCity, setNewCity] = useState('Dhaka');
  const [newCountry, setNewCountry] = useState('Bangladesh');
  const [newSegment, setNewSegment] = useState<ScaleCustomerSegment>('VIP D2C');

  const result = useMemo(
    () =>
      queryScaleCustomers({
        query,
        segment,
        branch: state.activeBranch,
        sortBy,
        page,
        pageSize,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scale.version, query, segment, state.activeBranch, sortBy, page, pageSize]
  );

  const totalPages = Math.max(1, Math.ceil(result.totalMatched / pageSize));

  const customerLinkedOrders = useMemo(
    () => (selectedCustomer ? getCustomerOrders(selectedCustomer.id) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedCustomer, scale.version]
  );

  const segmentTabs: { id: CustomerSegmentTab; labelEn: string; labelBn: string }[] = [
    { id: 'All', labelEn: `All ${scale.stats.customersCount.toLocaleString()}`, labelBn: `সব ${scale.stats.customersCount.toLocaleString()}` },
    { id: 'VIP D2C', labelEn: 'VIP D2C', labelBn: 'ভিআইপি D2C' },
    { id: 'B2B Key Account', labelEn: 'B2B Key Account', labelBn: 'B2B মূল অ্যাকাউন্ট' },
    { id: 'EU Distributor', labelEn: 'EU Distributor', labelBn: 'ইইউ ডিস্ট্রিবিউটর' },
    { id: 'JP Concept Store', labelEn: 'JP Concept Store', labelBn: 'জাপান কনসেপ্ট স্টোর' },
    { id: 'Repeat 5+ Orders', labelEn: 'Repeat 5+ Orders', labelBn: '৫+ রিপিট অর্ডার' },
  ];

  const handleCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newEmail.trim()) return;
    const created = addScaleCustomer({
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
          <h1 className="text-xl font-bold tracking-tight text-white">
            {bn ? 'গ্রাহক ও B2B বায়ার' : 'Customers'}{' '}
            <span className="font-mono text-[#facc15] tabular-nums">
              ({scale.stats.customersCount.toLocaleString()})
            </span>
          </h1>
          <div className="text-xs font-mono text-zinc-400 mt-0.5 tabular-nums">
            IndexedDB Store · {result.totalMatched.toLocaleString()} matched in {result.queryMs}ms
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
                  ? 'CUST-00001, নাম, ইমেইল, শহর, ট্যাগ...'
                  : 'Search CUST-00001, name, email, city, tag...'
              }
              className="bg-transparent text-xs text-white placeholder:text-zinc-500 outline-none w-56 sm:w-64"
            />
          </div>

          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="h-9 px-3 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/15 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-[#facc15]" />
            <span>{bn ? 'CSV ইম্পোর্ট' : 'Import CSV'}</span>
          </button>

          <button
            type="button"
            onClick={() => exportScaleEntity('customers', 'csv')}
            title="Export Filtered/Full Customers CSV"
            className="h-9 px-2.5 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/15 text-xs font-mono text-zinc-300 inline-flex items-center gap-1.5 cursor-pointer"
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

      {/* LTV & Repeat-Rate Header Telemetry Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-lg bg-[#09090e] border border-white/10">
          <div className="text-[11px] font-mono text-zinc-500">
            {bn ? 'ম্যাচড অ্যাকাউন্ট' : 'MATCHED ACCOUNTS'}
          </div>
          <div className="text-lg font-bold text-white font-mono tabular-nums mt-0.5">
            {result.totalMatched.toLocaleString()}
          </div>
        </div>
        <div className="p-3.5 rounded-lg bg-[#09090e] border border-white/10">
          <div className="text-[11px] font-mono text-zinc-500">
            {bn ? 'সঞ্চিত LTV ভলিউম' : 'AGGREGATE LTV'}
          </div>
          <div className="text-lg font-bold text-[#facc15] font-mono tabular-nums mt-0.5">
            ৳{result.totalLtvBdt.toLocaleString()}
          </div>
        </div>
        <div className="p-3.5 rounded-lg bg-[#09090e] border border-white/10">
          <div className="text-[11px] font-mono text-zinc-500">
            {bn ? '৫+ রিপিট রেট' : 'REPEAT 5+ RATE'}
          </div>
          <div className="text-lg font-bold text-[#10b981] font-mono tabular-nums mt-0.5">
            {result.repeatRatePct}% · {result.repeatCount.toLocaleString()}
          </div>
        </div>
        <div className="p-3.5 rounded-lg bg-[#09090e] border border-white/10">
          <div className="text-[11px] font-mono text-zinc-500">
            {bn ? 'ইন্ডেক্স কুয়েরি গতি' : 'INDEX LOOKUP LATENCY'}
          </div>
          <div className="text-lg font-bold text-white font-mono tabular-nums mt-0.5">
            {result.queryMs}ms
          </div>
        </div>
      </div>

      {/* Segment Tabs & Sort */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {segmentTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setSegment(tab.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                segment === tab.id
                  ? 'bg-[#e11d48] text-white'
                  : 'bg-[#09090e] border border-white/10 text-zinc-300 hover:text-white'
              }`}
            >
              {bn ? tab.labelBn : tab.labelEn}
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
          <option value="id_asc">ID (CUST-00001..)</option>
          <option value="ltv_desc">Highest LTV (৳)</option>
          <option value="orders_desc">Most Orders</option>
        </select>
      </div>

      {/* Windowed / Paginated Table */}
      <div className="rounded-lg border border-white/10 bg-[#09090e] overflow-hidden">
        <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-[#050507] border-b border-white/10">
              <tr className="text-[11px] font-mono text-zinc-400">
                <th className="py-2.5 px-4">ID</th>
                <th className="py-2.5 px-3">{bn ? 'অ্যাকাউন্ট / ক্রেতা' : 'Account / Buyer'}</th>
                <th className="py-2.5 px-3">{bn ? 'সেগমেন্ট' : 'Segment'}</th>
                <th className="py-2.5 px-3">{bn ? 'অবস্থান' : 'Location'}</th>
                <th className="py-2.5 px-3">{bn ? 'ট্যাগ' : 'Tags'}</th>
                <th className="py-2.5 px-3 text-right">{bn ? 'অর্ডার' : 'Orders'}</th>
                <th className="py-2.5 px-4 text-right">{bn ? 'LTV (BDT)' : 'Lifetime LTV'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-xs">
              {result.pageItems.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-500">
                    {bn ? 'কোনো গ্রাহক মেলেনি' : 'No matching customers in index.'}
                  </td>
                </tr>
              )}
              {result.pageItems.map((c) => (
                <tr
                  key={c.id}
                  onClick={() => setSelectedCustomer(c)}
                  className="hover:bg-[#101018] transition-colors cursor-pointer"
                >
                  <td className="py-2.5 px-4 font-mono text-[11px] text-[#facc15] whitespace-nowrap">
                    {c.id}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-white">{c.company || c.name}</div>
                    <div className="text-[11px] font-mono text-zinc-500">
                      {c.company ? `${c.name} · ` : ''}
                      {c.email}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-zinc-300 whitespace-nowrap">
                    {trSegment(state.locale, c.segment)}
                  </td>
                  <td className="py-2.5 px-3 text-zinc-300 whitespace-nowrap">
                    {c.city}, {c.country}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-zinc-400 whitespace-nowrap">
                    {c.tags.slice(0, 2).join(' · ')}
                  </td>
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

        {/* Window / Pagination Footer */}
        <div className="px-4 py-2.5 bg-[#050507] border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-zinc-400">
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
              <option value={50}>50 / page</option>
              <option value={100}>100 / page</option>
              <option value={200}>200 / page</option>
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

      {/* Customer Profile & Linked Order History Drawer */}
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
                    {selectedCustomer.company || selectedCustomer.name}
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
                  <span>{selectedCustomer.name}</span>
                </div>
                <div className="font-mono text-zinc-400">{selectedCustomer.email}</div>
                <div className="font-mono text-zinc-400">{selectedCustomer.phone}</div>
                <div className="text-zinc-300 pt-1">
                  {selectedCustomer.city}, {selectedCustomer.country} · {selectedCustomer.segment}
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

              <div className="space-y-2">
                <div className="text-[11px] font-mono text-zinc-400 uppercase">
                  {bn ? 'সম্পর্কিত অর্ডার ইতিহাস' : 'LINKED ORDER HISTORY'} ({customerLinkedOrders.length})
                </div>
                {customerLinkedOrders.length === 0 ? (
                  <div className="p-3 rounded bg-[#050507] border border-white/10 text-xs text-zinc-500">
                    Historical B2B/D2C volume synced ({selectedCustomer.ordersCount} prior receipts).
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
                          {ord.status} · {ord.supplierId} · {ord.skuSummary}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 text-[10px] font-mono text-zinc-500 flex justify-between">
              <span>HANDS &amp; HEAD · {selectedCustomer.branchId}</span>
              <span>{selectedCustomer.tags.join(' · ')}</span>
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
                placeholder="Company (Optional for D2C)"
                className="h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none"
              />
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="Email *"
                className="h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none"
              />
              <input
                type="text"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="Phone (+8801...)"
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
              <select
                value={newSegment}
                onChange={(e) => setNewSegment(e.target.value as ScaleCustomerSegment)}
                className="h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none"
              >
                <option value="VIP D2C">VIP D2C</option>
                <option value="B2B Key Account">B2B Key Account</option>
                <option value="EU Distributor">EU Distributor</option>
                <option value="JP Concept Store">JP Concept Store</option>
              </select>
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
        onClose={() => setImportOpen(false)}
      />
    </div>
  );
};
