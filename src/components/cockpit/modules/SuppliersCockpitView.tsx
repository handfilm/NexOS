import React, { useEffect, useState, useMemo } from 'react';
import { Factory, LayoutGrid, Table, Send, FileText, X } from 'lucide-react';
import { CockpitCommandStrip } from '../CockpitCommandStrip';
import { HoverDetailCard } from '../HoverDetailCard';
import SuppliersManagementDashboard from '../../SuppliersManagementDashboard';

export interface SuppliersCockpitViewProps {
  subTab?: string;
}

interface SupplierCardItem {
  id: string;
  name: string;
  zone: string;
  address: string;
  bonded: boolean;
  capacityPerMonth: string;
  moq: string;
  leadTimeDays: string;
  compliance: string[];
}

export const SuppliersCockpitView: React.FC<SuppliersCockpitViewProps> = ({ subTab = 'CARDS' }) => {
  const [viewMode, setViewMode] = useState<'cards' | 'full'>(subTab === 'FULL_TABLE' ? 'full' : 'cards');
  const [zoneFilter, setZoneFilter] = useState<string>(subTab === 'DHAKA' ? 'DHAKA' : 'ALL');
  const [suppliers, setSuppliers] = useState<SupplierCardItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(2749);
  const [loading, setLoading] = useState(false);
  const [selectedRfq, setSelectedRfq] = useState<SupplierCardItem | null>(null);
  const [rfqQty, setRfqQty] = useState('2500');
  const [rfqNote, setRfqNote] = useState('');
  const [rfqBanner, setRfqBanner] = useState<string | null>(null);

  useEffect(() => {
    if (subTab === 'FULL_TABLE') setViewMode('full');
    else if (subTab === 'DHAKA') {
      setViewMode('cards');
      setZoneFilter('DHAKA');
    } else if (subTab === 'CARDS') {
      setViewMode('cards');
      setZoneFilter('ALL');
    }
  }, [subTab]);

  const loadSuppliers = async () => {
    setLoading(true);
    try {
      const [listRes, statsRes] = await Promise.all([
        fetch('/api/suppliers?limit=36').then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/suppliers/stats').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      if (statsRes?.total || statsRes?.totalSuppliers) {
        setTotalCount(Number(statsRes.total || statsRes.totalSuppliers));
      }
      const raw = Array.isArray(listRes?.items) ? listRes.items : Array.isArray(listRes?.suppliers) ? listRes.suppliers : [];
      setSuppliers(
        raw.map((s: any, idx: number) => {
          const addr = String(s.address || s.location || 'Dhaka EPZ Industrial Belt');
          const upper = `${s.city || ''} ${addr}`.toUpperCase();
          const zone = upper.includes('GAZIPUR')
            ? 'GAZIPUR'
            : upper.includes('NARAYANGANJ')
              ? 'NARAYANGANJ'
              : upper.includes('CHITTAGONG') || upper.includes('CHATTOGRAM')
                ? 'CHITTAGONG'
                : 'DHAKA';
          return {
            id: String(s.id || `sup-${idx}`),
            name: String(s.name || s.companyName || `Exporter Unit ${idx + 1}`),
            zone,
            address: addr,
            bonded: Boolean(s.bonded ?? s.cbwBonded ?? true),
            capacityPerMonth: String(s.capacity || s.monthlyCapacity || '1.5M/mo'),
            moq: String(s.moq || '2,500 pcs'),
            leadTimeDays: String(s.leadTime || '40d'),
            compliance: Array.isArray(s.certifications) ? s.certifications : ['BSCI', 'OEKO-TEX'],
          };
        })
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSuppliers();
  }, []);

  const filtered = useMemo(() => {
    if (zoneFilter === 'ALL') return suppliers;
    return suppliers.filter((s) => s.zone === zoneFilter);
  }, [suppliers, zoneFilter]);

  const submitRfq = async () => {
    if (!selectedRfq) return;
    try {
      await fetch('/api/marketplace/rfq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supplierId: selectedRfq.id,
          supplierName: selectedRfq.name,
          quantity: Number(rfqQty) || 2500,
          notes: rfqNote || 'HANDS & HEAD Standard Export RFQ',
        }),
      });
      setRfqBanner(`RFQ dispatched to ${selectedRfq.name} (${rfqQty} pcs)`);
      setSelectedRfq(null);
      setTimeout(() => setRfqBanner(null), 4000);
    } catch {
      setRfqBanner('RFQ dispatch failed — retry.');
    }
  };

  return (
    <div className="flex flex-col min-h-full bg-[#0a0a0a] text-zinc-100">
      <CockpitCommandStrip
        icon={<Factory className="w-4 h-4 text-[#10b981]" />}
        title="SUPPLIERS REGISTRY"
        countText={`${totalCount.toLocaleString()} EXPORTERS`}
        accent="lime"
        onRefresh={loadSuppliers}
        isRefreshing={loading}
        viewSwitchers={[
          { id: 'cards', label: 'Industrial Crest Grid', icon: <LayoutGrid className="w-3.5 h-3.5" />, active: viewMode === 'cards', onClick: () => setViewMode('cards') },
          { id: 'full', label: 'Full Directory Table', icon: <Table className="w-3.5 h-3.5" />, active: viewMode === 'full', onClick: () => setViewMode('full') },
        ]}
        primaryAction={{
          label: zoneFilter === 'ALL' ? 'FILTER DHAKA' : 'ALL ZONES',
          tone: 'neutral',
          onClick: () => setZoneFilter((prev) => (prev === 'ALL' ? 'DHAKA' : 'ALL')),
        }}
      />

      {rfqBanner && (
        <div className="px-4 py-2 bg-[#10b981]/15 border-b border-[#10b981] font-mono text-xs text-[#10b981]">
          {rfqBanner}
        </div>
      )}

      {viewMode === 'full' ? (
        <div className="pb-24 bg-[#0a0a0a] text-zinc-100">
          <SuppliersManagementDashboard mode="embedded" />
        </div>
      ) : (
        <div className="p-3 sm:p-5 pb-24 max-w-[1600px] w-full mx-auto">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {filtered.map((s) => {
              const monogram = s.name
                .split(/\s+/)
                .slice(0, 2)
                .map((w) => w[0])
                .join('')
                .toUpperCase();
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
                  emblem={
                    <div className="w-16 h-16 border border-[#242424] bg-[#0a0a0a] flex items-center justify-center font-mono text-xl font-black tracking-widest text-zinc-200">
                      {monogram || 'EX'}
                    </div>
                  }
                  topRightBadge={
                    <span className={`px-1.5 py-0.5 border bg-[#0a0a0a] font-mono text-[9px] uppercase ${zoneBorder}`}>
                      {s.zone}
                    </span>
                  }
                  layer1Title={s.name}
                  layer1Metric={s.capacityPerMonth}
                  layer1MetricSub={s.bonded ? 'CBW Bonded' : 'Non-Bonded'}
                  overlayTitle={s.name}
                  overlaySubtitle={s.address}
                  specs={[
                    { label: 'Status', value: s.bonded ? 'CBW Bonded / Duty-Free' : 'Standard Export', highlight: s.bonded },
                    { label: 'MOQ', value: s.moq },
                    { label: 'Lead Time', value: s.leadTimeDays },
                  ]}
                  tags={s.compliance}
                  actions={[
                    { id: 'rfq', label: 'Send RFQ', icon: <Send className="w-3 h-3" />, tone: 'lime', onClick: () => setSelectedRfq(s) },
                    { id: 'specs', label: 'Full Specs', icon: <FileText className="w-3 h-3" />, onClick: () => setViewMode('full') },
                  ]}
                />
              );
            })}
          </div>
        </div>
      )}

      {selectedRfq && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setSelectedRfq(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-[#0a0a0a] border border-[#10b981] p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#242424] pb-2">
              <span className="font-mono text-xs font-bold uppercase text-white">DISPATCH RFQ · {selectedRfq.name}</span>
              <button type="button" onClick={() => setSelectedRfq(null)} className="text-zinc-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <label className="block font-mono text-[10px] uppercase text-zinc-400">
              Target Quantity (pcs)
              <input value={rfqQty} onChange={(e) => setRfqQty(e.target.value)} className="mt-1 w-full bg-[#121212] border border-[#242424] px-2.5 py-1.5 text-xs text-white" />
            </label>
            <label className="block font-mono text-[10px] uppercase text-zinc-400">
              Tech Specification Note
              <textarea rows={3} value={rfqNote} onChange={(e) => setRfqNote(e.target.value)} placeholder="Leather grade / 280 GSM / Target FOB..." className="mt-1 w-full bg-[#121212] border border-[#242424] px-2.5 py-1.5 text-xs text-white" />
            </label>
            <button type="button" onClick={submitRfq} className="w-full py-2 bg-[#10b981] text-black font-mono text-xs font-bold uppercase cursor-pointer">
              TRANSMIT RFQ TO FACTORY
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
