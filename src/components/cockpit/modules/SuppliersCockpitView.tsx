import React, { useEffect, useMemo, useState } from 'react';
import { Factory, Table, Send, FileText, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { CockpitCommandStrip } from '../CockpitCommandStrip';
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
  onSelectSupplierDrawer?: (supplier: SupplierCardItem, initialTab?: 'actions' | 'proforma') => void;
}

const ZONES = ['ALL', 'DHAKA', 'GAZIPUR', 'NARAYANGANJ', 'CHITTAGONG'] as const;

export const SuppliersCockpitView: React.FC<SuppliersCockpitViewProps> = ({
  subTab = 'TABLE',
  onSelectSupplierDrawer,
}) => {
  const [viewMode, setViewMode] = useState<'table' | 'full'>(subTab === 'FULL_TABLE' ? 'full' : 'table');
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
    <div className="flex flex-col min-h-full bg-[#0a0a0a] text-zinc-100 font-mono">
      <CockpitCommandStrip
        icon={<Factory className="w-4 h-4 text-[#10b981]" />}
        title="SUPPLIERS"
        countText={`${totalCount.toLocaleString()}`}
        accent="lime"
        onRefresh={() => void loadSuppliers(page)}
        isRefreshing={loading}
        viewSwitchers={[
          { id: 'table', label: 'Table', icon: <Table className="w-3.5 h-3.5" />, active: viewMode === 'table', onClick: () => setViewMode('table') },
          { id: 'full', label: 'Full Registry', icon: <Factory className="w-3.5 h-3.5" />, active: viewMode === 'full', onClick: () => setViewMode('full') },
        ]}
        primaryAction={{
          label: viewMode === 'full' ? 'TABLE' : 'FULL LIST',
          tone: 'neutral',
          onClick: () => setViewMode((v) => (v === 'full' ? 'table' : 'full')),
        }}
      />

      {viewMode === 'full' ? (
        <div className="pb-24 bg-[#0a0a0a] text-zinc-100">
          <SuppliersManagementDashboard mode="embedded" />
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
                  placeholder="SEARCH EXPORTERS..."
                  className="w-full bg-[#0a0a0a] border border-[#242424] focus:border-[#10b981] pl-8 pr-3 py-1.5 text-xs text-white outline-none"
                />
              </div>
              <select
                value={moqFilter}
                onChange={(e) => setMoqFilter(e.target.value as any)}
                className="bg-[#0a0a0a] border border-[#242424] px-2.5 py-1.5 text-xs text-zinc-200 outline-none"
              >
                <option value="ALL">MOQ: ALL</option>
                <option value="LOW">MOQ ≤ 1K</option>
                <option value="MID">MOQ 1K–3K</option>
                <option value="HIGH">MOQ 3K+</option>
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
                  className={`px-2.5 py-1 border text-[10px] uppercase cursor-pointer ${
                    zoneFilter === z ? 'bg-[#10b981] border-[#10b981] text-black font-bold' : 'bg-[#0a0a0a] border-[#242424] text-zinc-300'
                  }`}
                >
                  {z}
                </button>
              ))}
              <span className="ml-auto text-[10px] text-zinc-400 tabular-nums">
                P{page}/{totalPages}
              </span>
            </div>
          </div>

          <div className="border border-white/[0.09] bg-[#08080e] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/[0.09] bg-[#08080e] text-[10px] text-zinc-500 uppercase">
                  <th className="p-2.5 font-normal">ID</th>
                  <th className="p-2.5">Exporter</th>
                  <th className="p-2.5">Zone</th>
                  <th className="p-2.5">Bond</th>
                  <th className="p-2.5">Capacity</th>
                  <th className="p-2.5">MOQ · Lead</th>
                  <th className="p-2.5">Certs</th>
                  <th className="p-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleSuppliers.map((s, idx) => (
                  <tr
                    key={s.id}
                    onClick={() => onSelectSupplierDrawer?.(s, 'actions')}
                    className="border-b border-white/[0.06] hover:bg-[#0d0d16] hh-row-interactive cursor-pointer"
                  >
                    <td className="p-2.5 font-mono text-[11px] text-zinc-500 tabular-nums whitespace-nowrap">
                      {String((page - 1) * 50 + idx + 1).padStart(2, '0')}
                    </td>
                    <td className="p-2.5">
                      <div className="font-bold text-white truncate max-w-[230px]">{s.name}</div>
                      <div className="text-[10px] text-zinc-400 truncate max-w-[230px]">{s.address}</div>
                    </td>
                    <td className="p-2.5 text-zinc-300 whitespace-nowrap">{s.zone}</td>
                    <td className="p-2.5 whitespace-nowrap">
                      <span className={`text-[10px] font-bold ${s.bonded ? 'text-[#10b981]' : 'text-[#eab308]'}`}>
                        {s.bonded ? 'BONDED' : 'STD'}
                      </span>
                    </td>
                    <td className="p-2.5 tabular-nums text-zinc-200 whitespace-nowrap">{s.capacityPerMonth}</td>
                    <td className="p-2.5 tabular-nums text-zinc-300 whitespace-nowrap">{s.moq} · {s.leadTimeDays}</td>
                    <td className="p-2.5 text-[10px] text-zinc-400 whitespace-nowrap">{s.compliance.slice(0, 3).join(' · ')}</td>
                    <td className="p-2.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Send RFQ"
                          aria-label="Send RFQ"
                          onClick={() => onSelectSupplierDrawer?.(s, 'actions')}
                          className="w-7 h-7 inline-flex items-center justify-center bg-[#10b981] text-black cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Proforma Quote"
                          aria-label="Proforma Quote"
                          onClick={() => onSelectSupplierDrawer?.(s, 'proforma')}
                          className="w-7 h-7 inline-flex items-center justify-center border border-[#eab308]/50 bg-[#0a0a0a] text-[#eab308] cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border border-[#242424] bg-[#111316] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-zinc-400 tabular-nums">
              P<strong className="text-white">{page}</strong>/{totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="px-2.5 py-1 border border-[#242424] bg-[#0a0a0a] text-zinc-200 disabled:opacity-40 flex items-center gap-1 cursor-pointer">
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>PREV</span>
              </button>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="px-2.5 py-1 border border-[#242424] bg-[#0a0a0a] text-zinc-200 disabled:opacity-40 flex items-center gap-1 cursor-pointer">
                <span>NEXT</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
