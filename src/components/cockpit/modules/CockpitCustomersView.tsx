import React, { useEffect, useState } from 'react';
import {
  Users,
  Table,
  Search,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  Megaphone,
  ShoppingBag,
  X,
} from 'lucide-react';
import { CockpitCommandStrip } from '../CockpitCommandStrip';
import { CustomerDirectory } from '../../CustomerDirectory';
import { CustomerRecord } from '../../../lib/persistence';

export interface CockpitCustomersViewProps {
  customers: CustomerRecord[];
  subTab?: string;
}

const COHORTS = [
  { id: 'all', label: 'All Patrons' },
  { id: 'vip', label: 'VIP (৳50K+)' },
  { id: 'wholesale', label: 'Wholesale / B2B' },
  { id: 'europe', label: 'EU Export' },
  { id: 'atelier', label: 'Atelier Direct' },
  { id: 'repeat', label: 'Repeat Buyers' },
] as const;

function countryFlag(country?: unknown): string {
  const c = String(country || 'BD').toUpperCase();
  if (c.includes('NL')) return '🇳🇱';
  if (c.includes('DE')) return '🇩🇪';
  if (c.includes('GB') || c.includes('UK')) return '🇬🇧';
  if (c.includes('JP')) return '🇯🇵';
  if (c.includes('US')) return '🇺🇸';
  if (c.includes('ES')) return '🇪🇸';
  return '🇧🇩';
}

export const CockpitCustomersView: React.FC<CockpitCustomersViewProps> = ({ customers, subTab = 'TABLE' }) => {
  const [viewMode, setViewMode] = useState<'table' | 'full'>(subTab === 'FULL_CRM' ? 'full' : 'table');
  const [cohortTag, setCohortTag] = useState<string>(subTab === 'VIP' ? 'vip' : 'all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(15286);
  const [databaseTotal, setDatabaseTotal] = useState(15286);
  const [pageItems, setPageItems] = useState<CustomerRecord[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [broadcastTarget, setBroadcastTarget] = useState<{ label: string; phone?: string } | null>(null);
  const [waMessage, setWaMessage] = useState('Assalamu Alaikum — HANDS & HEAD Full Drop Vault (shop.handsandhead.com) private buyer preview is now open.');

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 240);
    return () => clearTimeout(t);
  }, [search]);

  const loadPage = async (targetPage = page) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(targetPage),
        limit: '50',
        sortBy: 'totalSpent',
        sortDir: 'desc',
      });
      if (cohortTag && cohortTag !== 'all') qs.set('cohortTag', cohortTag);
      if (debouncedSearch) qs.set('search', debouncedSearch);

      const res = await fetch(`/api/customers?${qs.toString()}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      const unwrapped: any[] = Array.isArray(res) ? res : (res?.customers || res?.data || res?.items || []);
      const apiDbTotal = Number(res?.databaseTotal ?? res?.totalCount ?? unwrapped.length) || 0;
      const w = window as any;

      if (unwrapped.length > 0 || (apiDbTotal > 0 && Boolean(cohortTag !== 'all' || debouncedSearch))) {
        if (!debouncedSearch && cohortTag === 'all' && unwrapped.length > 0 && (!Array.isArray(w.__NEXOS_CUSTOMERS__) || w.__NEXOS_CUSTOMERS__.length <= unwrapped.length)) {
          w.__NEXOS_CUSTOMERS__ = unwrapped;
        }
        setPageItems(unwrapped);
        setTotalCount(Number(res?.totalCount ?? unwrapped.length));
        setDatabaseTotal(Number(res?.databaseTotal || res?.totalCount || unwrapped.length));
        setTotalPages(Math.max(1, Number(res?.totalPages || Math.ceil((Number(res?.totalCount ?? unwrapped.length)) / 50) || 1)));
      } else {
        const sharedPool = customers.length > 0 ? customers : (Array.isArray(w.__NEXOS_CUSTOMERS__) ? w.__NEXOS_CUSTOMERS__ : []);
        const filtered = sharedPool.filter((c: any) => {
          if (debouncedSearch && !JSON.stringify(c).toLowerCase().includes(debouncedSearch.toLowerCase())) return false;
          if (cohortTag && cohortTag !== 'all') {
            const spent = Number(c.totalSpent || 0);
            const orders = Number(c.totalOrders ?? c.ordersCount ?? 0);
            const cty = String(c.country || '').toUpperCase();
            if (cohortTag === 'vip') return spent >= 50000;
            if (cohortTag === 'repeat') return orders >= 2;
            if (cohortTag === 'wholesale') return Boolean(c.companyName) || Number(c.moq || 0) >= 10 || spent >= 100000;
            if (cohortTag === 'europe') return ['NL', 'DE', 'GB', 'UK', 'FR', 'ES', 'IT', 'SE', 'CH', 'DK', 'BE'].includes(cty);
            if (cohortTag === 'atelier') return orders >= 1 || cty === 'BD';
          }
          return true;
        });
        setPageItems(filtered.slice((targetPage - 1) * 50, targetPage * 50));
        setTotalCount(filtered.length);
        setDatabaseTotal(sharedPool.length);
        setTotalPages(Math.max(1, Math.ceil(filtered.length / 50)));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPage(page);
  }, [page, cohortTag, debouncedSearch, customers.length]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAllOnPage = () => {
    const idsOnPage = pageItems.map((c, idx) => String(c.id || `p-${idx}`));
    const allSelected = idsOnPage.length > 0 && idsOnPage.every((id) => selectedIds.includes(id));
    setSelectedIds(allSelected ? [] : idsOnPage);
  };

  const launchNewOrderForPatron = (name: string, phone: string) => {
    const w = window as any;
    if (typeof w.openQuickSale === 'function') w.openQuickSale({ customerName: name, customerPhone: phone });
  };

  return (
    <div className="flex flex-col min-h-full bg-[#0a0a0a] text-zinc-100 font-mono">
      <CockpitCommandStrip
        icon={<Users className="w-4 h-4 text-[#10b981]" />}
        title="CUSTOMER DIRECTORY"
        countText={`${databaseTotal.toLocaleString()} PATRONS`}
        accent="lime"
        onRefresh={() => void loadPage(page)}
        isRefreshing={loading}
        viewSwitchers={[
          { id: 'table', label: 'High-Density Operational Table', icon: <Table className="w-3.5 h-3.5" />, active: viewMode === 'table', onClick: () => setViewMode('table') },
          { id: 'full', label: 'Full Classic CRM Ledger', icon: <Users className="w-3.5 h-3.5" />, active: viewMode === 'full', onClick: () => setViewMode('full') },
        ]}
        primaryAction={{
          label: selectedIds.length > 0 ? `BROADCAST (${selectedIds.length})` : 'WHATSAPP BROADCAST',
          icon: <Megaphone className="w-3.5 h-3.5" />,
          tone: 'lime',
          onClick: () => setBroadcastTarget({ label: selectedIds.length > 0 ? `${selectedIds.length} Selected Patrons` : `${totalCount.toLocaleString()} Matching Patrons` }),
        }}
      />

      {viewMode === 'full' ? (
        <div className="p-3 sm:p-5 pb-24 max-w-[1600px] w-full mx-auto">
          <CustomerDirectory />
        </div>
      ) : (
        <div className="p-3 sm:p-4 pb-24 max-w-[1600px] w-full mx-auto space-y-3">
          <div className="border border-[#242424] bg-[#111316] p-3 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={`Search ${databaseTotal.toLocaleString()} patrons by name, phone, email, country...`}
                  className="w-full bg-[#0a0a0a] border border-[#242424] focus:border-[#10b981] pl-8 pr-3 py-1.5 text-xs text-white outline-none"
                />
              </div>
              <button type="button" onClick={toggleSelectAllOnPage} className="px-2.5 py-1.5 border border-[#242424] bg-[#0a0a0a] text-[10px] uppercase text-zinc-200 cursor-pointer">
                {selectedIds.length > 0 ? `Clear (${selectedIds.length})` : 'Select Page (50)'}
              </button>
              <span className="text-[10px] text-zinc-400 tabular-nums">
                {totalCount.toLocaleString()} Matches · Page {page} of {totalPages}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {COHORTS.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    setCohortTag(ch.id);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 border text-[10px] uppercase cursor-pointer ${
                    cohortTag === ch.id ? 'bg-[#10b981] border-[#10b981] text-black font-bold' : 'bg-[#0a0a0a] border-[#242424] text-zinc-300 hover:border-zinc-500'
                  }`}
                >
                  {ch.id === 'all' ? `All ${databaseTotal.toLocaleString()}` : ch.label}
                </button>
              ))}
            </div>
          </div>

          <div className="border border-[#242424] bg-[#111316] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#242424] bg-[#0a0a0a] text-[10px] text-zinc-400 uppercase">
                  <th className="p-2 w-10 text-center">Sel</th>
                  <th className="p-2.5">Patron / Entity</th>
                  <th className="p-2.5">Country</th>
                  <th className="p-2.5">Contact</th>
                  <th className="p-2.5 text-right">Orders</th>
                  <th className="p-2.5 text-right">Lifetime Spend</th>
                  <th className="p-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((c, idx) => {
                  const id = String(c.id || `cust-${idx}`);
                  const name = String(c.name || c.companyName || `Patron ${idx + 1}`);
                  const company = String(c.companyName || c.city || 'Verified Patron');
                  const phone = String(c.phone || 'Not listed');
                  const email = String(c.email || '—');
                  const orderCnt = Number(c.totalOrders || 0);
                  const spend = Number(c.totalSpent || 0);
                  const isSelected = selectedIds.includes(id);

                  return (
                    <tr key={id} className={`border-b border-[#242424] hover:bg-[#16191e] ${isSelected ? 'bg-[#10b981]/10' : ''}`}>
                      <td className="p-2 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelect(id)}
                          aria-label={`Select ${name}`}
                        />
                      </td>
                      <td className="p-2.5">
                        <div className="font-bold text-white truncate max-w-[220px]">{name}</div>
                        <div className="text-[10px] text-zinc-400 truncate max-w-[220px]">{company}</div>
                      </td>
                      <td className="p-2.5 whitespace-nowrap text-zinc-300">
                        {countryFlag(c.country)} {String(c.country || 'BD').toUpperCase()}
                      </td>
                      <td className="p-2.5">
                        <div className="text-zinc-200 tabular-nums">{phone}</div>
                        <div className="text-[10px] text-zinc-500 truncate max-w-[190px]">{email}</div>
                      </td>
                      <td className="p-2.5 text-right tabular-nums text-zinc-200">{orderCnt}</td>
                      <td className={`p-2.5 text-right tabular-nums font-bold ${spend >= 50000 ? 'text-[#10b981]' : 'text-zinc-100'}`}>
                        ৳{spend.toLocaleString()}
                      </td>
                      <td className="p-2.5 text-right whitespace-nowrap space-x-1">
                        <button
                          type="button"
                          onClick={() => {
                            setWaMessage(`Assalamu Alaikum ${name}, HANDS & HEAD Drop Vault (shop.handsandhead.com) private offer is ready.`);
                            setBroadcastTarget({ label: name, phone });
                          }}
                          className="px-2 py-1 bg-[#10b981] text-black font-bold text-[10px] uppercase inline-flex items-center gap-1 cursor-pointer"
                        >
                          <MessageCircle className="w-3 h-3" />
                          <span>WhatsApp</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => launchNewOrderForPatron(name, phone)}
                          className="px-2 py-1 border border-[#242424] bg-[#0a0a0a] hover:border-[#e11d48] text-zinc-100 text-[10px] uppercase inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ShoppingBag className="w-3 h-3 text-[#e11d48]" />
                          <span>New Order</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="border border-[#242424] bg-[#111316] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-zinc-400 tabular-nums">
              Page <strong className="text-white">{page}</strong> of <strong className="text-white">{totalPages}</strong> · 50 per page ({totalCount.toLocaleString()} matching)
            </span>
            <div className="flex items-center gap-1.5">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="px-2.5 py-1 border border-[#242424] bg-[#0a0a0a] text-zinc-200 disabled:opacity-40 flex items-center gap-1 cursor-pointer">
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>
              <input
                type="number"
                min={1}
                max={totalPages}
                value={page}
                onChange={(e) => setPage(Math.min(totalPages, Math.max(1, Number(e.target.value) || 1)))}
                className="w-16 bg-[#0a0a0a] border border-[#242424] px-2 py-1 text-center text-white tabular-nums"
              />
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="px-2.5 py-1 border border-[#242424] bg-[#0a0a0a] text-zinc-200 disabled:opacity-40 flex items-center gap-1 cursor-pointer">
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {broadcastTarget && (
        <div className="fixed inset-0 z-[9996] bg-black/80 flex items-center justify-center p-4" onClick={() => setBroadcastTarget(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-[#0a0a0a] border border-[#10b981] p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-[#242424] pb-2">
              <span className="font-bold uppercase text-white">WHATSAPP / AI BROADCAST · {broadcastTarget.label}</span>
              <button type="button" onClick={() => setBroadcastTarget(null)} className="text-zinc-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <textarea rows={4} value={waMessage} onChange={(e) => setWaMessage(e.target.value)} className="w-full bg-[#111316] border border-[#242424] p-2.5 text-white" />
            <div className="flex gap-2">
              <button type="button" onClick={() => { navigator.clipboard?.writeText(waMessage); setBroadcastTarget(null); }} className="flex-1 py-2 border border-[#242424] bg-[#111316] uppercase text-zinc-200 cursor-pointer">
                Copy Message
              </button>
              <a
                href={`https://wa.me/${String(broadcastTarget.phone || '8801974518600').replace(/[^0-9]/g, '')}?text=${encodeURIComponent(waMessage)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2 bg-[#10b981] text-black text-center font-bold uppercase"
              >
                Open WhatsApp
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
