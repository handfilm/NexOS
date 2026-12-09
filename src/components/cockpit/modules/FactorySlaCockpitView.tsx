import React, { useEffect, useState } from 'react';
import { Gauge, LayoutGrid, Table, Wrench, MessageCircle, FileText } from 'lucide-react';
import { CockpitCommandStrip } from '../CockpitCommandStrip';
import { HoverDetailCard } from '../HoverDetailCard';
import FactorySlaFloorTracker from '../../FactorySlaFloorTracker';

export interface FactorySlaCockpitViewProps {
  subTab?: string;
  onOpenTechPack: () => void;
}

interface SlaCardItem {
  id: string;
  poCode: string;
  styleName: string;
  unitName: string;
  supervisor: string;
  supervisorPhone: string;
  deadlineDate: string;
  pct: number;
  breached: boolean;
}

const DEFAULT_SLA_JOBS: SlaCardItem[] = [
  { id: 'po-8812', poCode: 'HH-PO-2026-8812', styleName: 'Vegetable-Tanned Biker Jacket', unitName: 'Leather Atelier Unit 1', supervisor: 'Master Ustad Rafiq', supervisorPhone: '8801974518600', deadlineDate: '2026-12-11', pct: 68, breached: true },
  { id: 'po-8815', poCode: 'HH-PO-2026-8815', styleName: 'RAWx 280 GSM Heavyweight Tee', unitName: 'Knit Stitch Line 2', supervisor: 'Supervisor Karim', supervisorPhone: '8801974518600', deadlineDate: '2026-12-18', pct: 84, breached: false },
  { id: 'po-8819', poCode: 'ARU-PO-2026-8819', styleName: 'Arutemika Mold #14 Penny Loafer', unitName: 'Leather Atelier Unit 1', supervisor: 'Master Ustad Rafiq', supervisorPhone: '8801974518600', deadlineDate: '2026-12-12', pct: 45, breached: true },
  { id: 'po-8824', poCode: 'HH-PO-2026-8824', styleName: 'Solid Brass Saddle Belt Batch', unitName: 'Accessories Assembly', supervisor: 'Foreman Jamal', supervisorPhone: '8801974518600', deadlineDate: '2026-12-22', pct: 92, breached: false },
];

export const FactorySlaCockpitView: React.FC<FactorySlaCockpitViewProps> = ({ subTab = 'CARDS', onOpenTechPack }) => {
  const [viewMode, setViewMode] = useState<'cards' | 'full'>(subTab === 'FULL_TRACKER' ? 'full' : 'cards');
  const [jobs, setJobs] = useState<SlaCardItem[]>(DEFAULT_SLA_JOBS);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (subTab === 'FULL_TRACKER') setViewMode('full');
    else if (subTab === 'CARDS') setViewMode('cards');
  }, [subTab]);

  const loadJobs = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/factory-orders').then((r) => (r.ok ? r.json() : null)).catch(() => null);
      const list = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
      if (list.length > 0) {
        setJobs(
          list.map((j: any, idx: number) => ({
            id: String(j.id || `job-${idx}`),
            poCode: String(j.poNumber || j.jobTicketId || `HH-PO-2026-${8810 + idx}`),
            styleName: String(j.styleName || j.title || 'Leather Export Batch'),
            unitName: String(j.factoryUnit || 'Leather Atelier Unit 1').replace(/_/g, ' '),
            supervisor: String(j.supervisorName || 'Master Ustad Rafiq'),
            supervisorPhone: String(j.supervisorPhone || '8801974518600'),
            deadlineDate: String(j.targetShipDate || '2026-12-18').slice(0, 10),
            pct: Number(j.completionPct ?? (j.milestones?.packedReady ? 100 : j.milestones?.qcPassed ? 80 : j.milestones?.cuttingDone ? 55 : 30)),
            breached: Boolean(j.slaStatus === 'BREACHED' || j.breached),
          }))
        );
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadJobs();
  }, []);

  const breachedCount = jobs.filter((j) => j.breached).length;

  return (
    <div className="flex flex-col min-h-full bg-[#0a0a0a] text-zinc-100">
      <CockpitCommandStrip
        icon={<Gauge className="w-4 h-4 text-[#e11d48]" />}
        title="FACTORY FLOOR & SLA"
        countText={`${breachedCount} BREACHED · ${jobs.length} POS`}
        accent="crimson"
        onRefresh={loadJobs}
        isRefreshing={loading}
        viewSwitchers={[
          { id: 'cards', label: 'Radial Gauge Tiles', icon: <LayoutGrid className="w-3.5 h-3.5" />, active: viewMode === 'cards', onClick: () => setViewMode('cards') },
          { id: 'full', label: 'Full SLA Tracker', icon: <Table className="w-3.5 h-3.5" />, active: viewMode === 'full', onClick: () => setViewMode('full') },
        ]}
        primaryAction={{
          label: 'NEW TECHPACK PO',
          icon: <FileText className="w-3.5 h-3.5" />,
          tone: 'crimson',
          onClick: onOpenTechPack,
        }}
      />

      {viewMode === 'full' ? (
        <div className="p-3 sm:p-5 pb-24 max-w-[1600px] w-full mx-auto">
          <FactorySlaFloorTracker mode="embedded" />
        </div>
      ) : (
        <div className="p-3 sm:p-5 pb-24 max-w-[1600px] w-full mx-auto">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {jobs.map((job) => {
              const strokeColor = job.breached ? '#e11d48' : '#10b981';
              const radius = 34;
              const circumference = 2 * Math.PI * radius;
              const dashOffset = circumference - (Math.min(100, Math.max(0, job.pct)) / 100) * circumference;

              return (
                <HoverDetailCard
                  key={job.id}
                  aspect="square"
                  accent={job.breached ? 'crimson' : 'lime'}
                  statusDot={job.breached ? 'crimson' : 'lime'}
                  topRightBadge={
                    <span className={`px-1.5 py-0.5 border font-mono text-[9px] font-bold uppercase ${job.breached ? 'border-[#e11d48] text-[#e11d48] bg-[#e11d48]/10' : 'border-[#10b981] text-[#10b981] bg-[#10b981]/10'}`}>
                      {job.breached ? 'BREACHED' : 'ON SCHEDULE'}
                    </span>
                  }
                  emblem={
                    <div className="relative flex items-center justify-center w-24 h-24">
                      <svg className="w-24 h-24 -rotate-90" viewBox="0 0 88 88">
                        <circle cx="44" cy="44" r={radius} fill="none" stroke="#242424" strokeWidth="6" />
                        <circle
                          cx="44"
                          cy="44"
                          r={radius}
                          fill="none"
                          stroke={strokeColor}
                          strokeWidth="6"
                          strokeDasharray={circumference}
                          strokeDashoffset={dashOffset}
                        />
                      </svg>
                      <span className="absolute font-mono text-base font-black text-white tabular-nums">
                        {job.pct}%
                      </span>
                    </div>
                  }
                  layer1Title={job.poCode}
                  layer1Metric={`${job.pct}%`}
                  layer1MetricSub={job.deadlineDate}
                  overlayTitle={job.poCode}
                  overlaySubtitle={job.styleName}
                  specs={[
                    { label: 'Unit', value: job.unitName },
                    { label: 'Supervisor', value: job.supervisor, highlight: true },
                    { label: 'Deadline', value: job.deadlineDate },
                  ]}
                  actions={[
                    { id: 'manage', label: 'Manage PO', icon: <Wrench className="w-3 h-3" />, tone: job.breached ? 'crimson' : 'lime', onClick: () => setViewMode('full') },
                    {
                      id: 'wa',
                      label: 'Supervisor',
                      icon: <MessageCircle className="w-3 h-3" />,
                      onClick: () => {
                        const msg = `SLA Check ${job.poCode} (${job.styleName}) — Current progress ${job.pct}%`;
                        navigator.clipboard?.writeText(msg);
                        setViewMode('full');
                      },
                    },
                  ]}
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
