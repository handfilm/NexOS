import React, { useEffect, useMemo, useState } from 'react';
import { Factory, LayoutGrid, Table, Send, FileText, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { CockpitCommandStrip } from '../CockpitCommandStrip';
import { HoverDetailCard } from '../HoverDetailCard';
import SuppliersManagementDashboard from '../../SuppliersManagementDashboard';

export interface SupplierCardItem {
  id: string;
  name: string;
  zone: string;
  address: string;
  bonded: boolean;
  capacityPerMonth: string;
  moq: string;
  moqNumber: number;
  leadTimeDays: string;
  compliance: string[];
}

export interface SuppliersCockpitViewProps {
  subTab?: string;
  onSelectSupplierDrawer?: (supplier: SupplierCardItem) => void;
}

const ZONES = ['ALL', 'DHAKA', 'GAZIPUR', 'NARAYANGANJ', 'CHITTAGONG'] as const;

export const SuppliersCockpitView: React.FC<SuppliersCockpitViewProps> = ({
  subTab = 'CARDS',
  onSelectSupplierDrawer,
}) => {
  const [viewMode, setViewMode] = useState<'cards' | 'full'>(subTab === 'FULL_TABLE' ? 'full' : 'cards');
  const [zoneFilter, setZoneFilter] = useState<string>(subTab === 'DHAKA' ? 'DHAKA' : 'ALL');
  const [moqFilter, setMoqFilter] = useState<'ALL' | 'LOW' | 'MID' | 'HIGH'>('ALL');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [suppliers, setSuppliers] = useState<SupplierCardItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(2749);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 240);
    return () => clearTimeout(t);
  }, [search]);

  const loadSuppliers = async (targetPage = page) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(targetPage), limit: '50' });
      if (zoneFilter !== 'ALL') qs.set('district', zoneFilter);
      if (debouncedSearch) qs.set('q', debouncedSearch);

      const [listRes, statsRes] = await Promise.all([
        fetch(`/api/suppliers?${qs.toString()}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/suppliers/stats').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      const grandTotal = Number(statsRes?.stats?.totalCount || statsRes?.total || listRes?.pagination?.total || 2749);
      setTotalCount(grandTotal);
      setTotalPages(Math.max(1, Number(listRes?.pagination?.totalPages || Math.ceil((listRes?.total || 50) / 50))));

      const raw = Array.isArray(listRes?.suppliers) ? listRes.suppliers : Array.isArray(listRes?.data) ? listRes.data : [];
      setSuppliers(
        raw.map((s: any, idx: number) => {
          const addr = String(s.factoryAddress || s.address || s.location || 'Dhaka EPZ Industrial Belt');
          const upper = `${s.district || s.city || ''} ${addr}`.toUpperCase();
          const zone = upper.includes('GAZIPUR')
            ? 'GAZIPUR'
            : upper.includes('NARAYANGANJ')
              ? 'NARAYANGANJ'
              : upper.includes('CHITTAGONG') || upper.includes('CHATTOGRAM')
                ? 'CHITTAGONG'
                : 'DHAKA';
          const moqNumber = Number(String(s.moq || '2500').replace(/[^0-9]/g, '')) || 2500;
          return {
            id: String(s.id || `sup-${idx}`),
            name: String(s.companyName || s.name || `Exporter Unit ${idx + 1}`),
            zone,
            address: addr,
            bonded: String(s.bondStatus || 'BONDED').toUpperCase() === 'BONDED',
            capacityPerMonth: String(s.capacity || s.monthlyCapacity || '1.5M/mo'),
            moq: `${moqNumber.toLocaleString()} pcs`,
            moqNumber,
            leadTimeDays: String(s.leadTime || '40d'),
            compliance: Array.isArray(s.certifications) && s.certifications.length > 0 ? s.certifications : ['BSCI', 'OEKO-TEX'],
          };
        })
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSuppliers(page);
  }, [page, zoneFilter, debouncedSearch]);

  const visibleSuppliers = useMemo(() => {
    if (moqFilter === 'ALL') return suppliers;
    if (moqFilter === 'LOW') return suppliers.filter((s) => s.moqNumber <= 1000);
    if (moqFilter === 'MID') return suppliers.filter((s) => s.moqNumber > 1000 && s.moqNumber <= 3000);
    return suppliers.filter((s) => s.moqNumber > 3000);
  }, [suppliers, moqFilter]);

  return (
    <div className="flex flex-col min-h-full bg-[#0a0a0a] text-zinc-100">
      <CockpitCommandStrip
        icon={<Factory className="w-4 h-4 text-[#10b981]" />}
        title="SUPPLIERS REGISTRY"
        countText={`${totalCount.toLocaleString()} EXPORTERS`}
        accent="lime"
        onRefresh={() => void loadSuppliers(page)}
        isRefreshing={loading}
        viewSwitchers={[
          { id: 'cards', label: 'Paginated Grid', icon: <LayoutGrid className="w-3.5 h-3.5" />, active: viewMode === 'cards', onClick: () => setViewMode('cards') },
          { id: 'full', label: 'Full Directory Table', icon: <Table className="w-3.5 h-3.5" />, active: viewMode === 'full', onClick: () => setViewMode('full') },
        ]}
        primaryAction={{
          label: viewMode === 'full' ? 'CARD GRID' : 'FULL TABLE',
          tone: 'neutral',
          onClick: () => setViewMode((v) => (v === 'full' ? 'cards' : 'full')),
        }}
      />

      {viewMode === 'full' ? (
        <div className="pb-24 bg-[#0a0a0a] text-zinc-100">
          <SuppliersManagementDashboard mode="embedded" />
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
                  placeholder={`Search all ${totalCount.toLocaleString()} exporters by company, HS code, district, cert...`}
                  className="w-full bg-[#0a0a0a] border border-[#242424] focus:border-[#10b981] pl-8 pr-3 py-1.5 font-mono text-xs text-white outline-none"
                />
              </div>
              <select
                value={moqFilter}
                onChange={(e) => setMoqFilter(e.target.value as any)}
                className="bg-[#0a0a0a] border border-[#242424] px-2.5 py-1.5 font-mono text-xs text-zinc-200 outline-none"
              >
                <option value="ALL">MOQ: All Tiers</option>
                <option value="LOW">MOQ: &le; 1,000 pcs</option>
                <option value="MID">MOQ: 1,001 - 3,000 pcs</option>
                <option value="HIGH">MOQ: 3,000+ pcs</option>
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {ZONES.map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => {
                    setZoneFilter(z);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 border font-mono text-[10px] uppercase cursor-pointer ${
                    zoneFilter === z ? 'bg-[#10b981] border-[#10b981] text-black font-bold' : 'bg-[#0a0a0a] border-[#242424] text-zinc-300'
                  }`}
                >
                  {z}
                </button>
              ))}
              <span className="ml-auto font-mono text-[10px] text-zinc-400 tabular-nums">
                Page {page} of {totalPages}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {visibleSuppliers.map((s) => {
              const monogram = s.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
              const zoneBorder =
                s.zone === 'DHAKA'
                  ? 'border-[#10b981]/50 text-[#10b981]'
                  : s.zone === 'GAZIPUR'
                    ? 'border-amber-400/50 text-amber-300'
                    : 'border-sky-400/50 text-sky-300';

              return (
                <HoverDetailCard
                  key={s.id}
                  aspect="square"
                  accent="lime"
                  statusDot={s.bonded ? 'lime' : 'amber'}
                  onCardClick={onSelectSupplierDrawer ? () => onSelectSupplierDrawer(s) : undefined}
                  emblem={
                    <div className="w-16 h-16 border border-[#242424] bg-[#0a0a0a] flex items-center justify-center font-mono text-xl font-black tracking-widest text-zinc-200">
                      {monogram || 'EX'}
                    </div>
                  }
                  topRightBadge={<span className={`px-1.5 py-0.5 border bg-[#0a0a0a] font-mono text-[9px] uppercase ${zoneBorder}`}>{s.zone}</span>}
                  layer1Title={s.name}
                  layer1Metric={s.capacityPerMonth}
                  layer1MetricSub={s.bonded ? 'CBW Bonded' : 'Non-Bonded'}
                  overlayTitle={s.name}
                  overlaySubtitle={s.address}
                  specs={[
                    { label: 'Status', value: s.bonded ? 'CBW Bonded' : 'Standard Export', highlight: s.bonded },
                    { label: 'MOQ', value: s.moq },
                    { label: 'Lead Time', value: s.leadTimeDays },
                  ]}
                  tags={s.compliance}
                  actions={[
                    {
                      id: 'rfq',
                      label: 'Send RFQ',
                      icon: <Send className="w-3 h-3" />,
                      tone: 'lime',
                      onClick: () => onSelectSupplierDrawer?.(s),
                    },
                    { id: 'specs', label: 'Full Table', icon: <FileText className="w-3 h-3" />, onClick: () => setViewMode('full') },
                  ]}
                />
              );
            })}
          </div>

          <div className="border border-[#242424] bg-[#121212] px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
            <span className="text-zinc-400 tabular-nums">
              Page <strong className="text-white">{page}</strong> of <strong className="text-white">{totalPages}</strong> · 50 exporters/page
            </span>
            <div className="flex items-center gap-1.5">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="px-2.5 py-1 border border-[#242424] bg-[#0a0a0a] text-zinc-200 disabled:opacity-40 flex items-center gap-1 cursor-pointer">
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="px-2.5 py-1 border border-[#242424] bg-[#0a0a0a] text-zinc-200 disabled:opacity-40 flex items-center gap-1 cursor-pointer">
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

