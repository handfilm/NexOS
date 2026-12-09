import React, { useEffect, useState } from 'react';
import {
  Users,
  LayoutGrid,
  Table,
  Search,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  Megaphone,
  Check,
  X,
} from 'lucide-react';
import { CockpitCommandStrip } from '../CockpitCommandStrip';
import { HoverDetailCard } from '../HoverDetailCard';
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

export const CockpitCustomersView: React.FC<CockpitCustomersViewProps> = ({ customers, subTab = 'CARDS' }) => {
  const [viewMode, setViewMode] = useState<'cards' | 'full'>(subTab === 'FULL_CRM' ? 'full' : 'cards');
  const [cohortTag, setCohortTag] = useState<string>(subTab === 'VIP' ? 'vip' : 'all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(15254);
  const [databaseTotal, setDatabaseTotal] = useState(15254);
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

  return (
    <div className="flex flex-col min-h-full bg-[#0a0a0a] text-zinc-100">
      <CockpitCommandStrip
        icon={<Users className="w-4 h-4 text-[#10b981]" />}
        title="CUSTOMER DIRECTORY"
        countText={`${databaseTotal.toLocaleString()} PATRONS`}
        accent="lime"
        onRefresh={() => void loadPage(page)}
        isRefreshing={loading}
        viewSwitchers={[
          { id: 'cards', label: 'Paginated Grid', icon: <LayoutGrid className="w-3.5 h-3.5" />, active: viewMode === 'cards', onClick: () => setViewMode('cards') },
          { id: 'full', label: 'Full CRM Table', icon: <Table className="w-3.5 h-3.5" />, active: viewMode === 'full', onClick: () => setViewMode('full') },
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
        <div className="p-3 sm:p-5 pb-24 max-w-[1600px] w-full mx-auto space-y-3">
          <div className="border border-[#242424] bg-[#121212] p-3 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={`Search all ${databaseTotal.toLocaleString()} patrons by name, phone, email, country...`}
                  className="w-full bg-[#0a0a0a] border border-[#242424] focus:border-[#10b981] pl-8 pr-3 py-1.5 font-mono text-xs text-white outline-none"
                />
              </div>
              <button type="button" onClick={toggleSelectAllOnPage} className="px-2.5 py-1.5 border border-[#242424] bg-[#0a0a0a] font-mono text-[10px] uppercase text-zinc-200 cursor-pointer">
                {selectedIds.length > 0 ? `Clear (${selectedIds.length})` : 'Select Page (50)'}
              </button>
              <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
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
                  className={`px-2.5 py-1 border font-mono text-[10px] uppercase cursor-pointer ${
                    cohortTag === ch.id ? 'bg-[#10b981] border-[#10b981] text-black font-bold' : 'bg-[#0a0a0a] border-[#242424] text-zinc-300 hover:border-zinc-500'
                  }`}
                >
                  {ch.id === 'all' ? `All ${databaseTotal.toLocaleString()}` : ch.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {pageItems.map((c, idx) => {
              const id = String(c.id || `cust-${idx}`);
              const name = String(c.name || c.companyName || `Patron ${idx + 1}`);
              const company = String(c.companyName || c.city || 'Verified Patron');
              const phone = String(c.phone || 'Not listed');
              const email = String(c.email || 'Not listed');
              const orderCnt = Number(c.totalOrders || 0);
              const spend = Number(c.totalSpent || 0);
              const initials = name.split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase() || 'PT';
              const isSelected = selectedIds.includes(id);

              return (
                <HoverDetailCard
                  key={id}
                  aspect="square"
                  accent="lime"
                  selected={isSelected}
                  statusDot={spend >= 50000 ? 'lime' : 'amber'}
                  topLeftBadge={
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSelect(id);
                      }}
                      className={`px-1.5 py-0.5 border font-mono text-[9px] flex items-center gap-1 cursor-pointer ${
                        isSelected ? 'bg-[#10b981] border-[#10b981] text-black font-bold' : 'bg-[#0a0a0a] border-[#242424] text-zinc-400'
                      }`}
                    >
                      {isSelected && <Check className="w-2.5 h-2.5" />}
                      <span>#{((page - 1) * 50 + idx + 1).toLocaleString()}</span>
                    </button>
                  }
                  topRightBadge={<span className="px-1.5 py-0.5 bg-[#0a0a0a] border border-[#242424] text-xs">{countryFlag(c.country)}</span>}
                  emblem={
                    <div className="w-16 h-16 border border-[#242424] bg-[#0a0a0a] flex items-center justify-center font-mono text-xl font-black text-[#10b981]">
                      {initials}
                    </div>
                  }
                  layer1Title={name}
                  layer1Metric={`৳${spend.toLocaleString()}`}
                  layer1MetricSub={`${orderCnt} Orders`}
                  overlayTitle={name}
                  overlaySubtitle={company}
                  specs={[
                    { label: 'Phone', value: phone },
                    { label: 'Email', value: email },
                    { label: 'Orders', value: `${orderCnt} Orders`, highlight: true },
                  ]}
                  actions={[
                    {
                      id: 'wa',
                      label: 'WhatsApp',
                      icon: <MessageCircle className="w-3 h-3" />,
                      tone: 'lime',
                      onClick: () => {
                        setWaMessage(`Assalamu Alaikum ${name}, HANDS & HEAD Drop Vault (shop.handsandhead.com) private offer is ready.`);
                        setBroadcastTarget({ label: name, phone });
                      },
                    },
                    { id: 'crm', label: 'CRM Table', onClick: () => setViewMode('full') },
                  ]}
                />
              );
            })}
          </div>

          <div className="border border-[#242424] bg-[#121212] px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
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
                onChange={(e) => {
                  const v = Math.min(totalPages, Math.max(1, Number(e.target.value) || 1));
                  setPage(v);
                }}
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
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-[#0a0a0a] border border-[#10b981] p-4 space-y-3 font-mono text-xs">
            <div className="flex items-center justify-between border-b border-[#242424] pb-2">
              <span className="font-bold uppercase text-white">WHATSAPP / AI BROADCAST · {broadcastTarget.label}</span>
              <button type="button" onClick={() => setBroadcastTarget(null)} className="text-zinc-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <textarea rows={4} value={waMessage} onChange={(e) => setWaMessage(e.target.value)} className="w-full bg-[#121212] border border-[#242424] p-2.5 text-white" />
            <div className="flex gap-2">
              <button type="button" onClick={() => { navigator.clipboard?.writeText(waMessage); setBroadcastTarget(null); }} className="flex-1 py-2 border border-[#242424] bg-[#121212] uppercase text-zinc-200 cursor-pointer">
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
