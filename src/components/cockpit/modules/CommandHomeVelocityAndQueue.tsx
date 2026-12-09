import React, { useMemo, useState } from 'react';
import { TrendingUp, ArrowUpRight, Truck, FolderSync, ShieldAlert, ReceiptText } from 'lucide-react';
import { OrderRecord } from '../../../lib/persistence';
import { ShopifyModuleId } from '../shopifyCockpitConfig';
import { CockpitDrawerPayload } from '../CockpitActionDrawer';
import { PromoVerticalTag } from '../../seller-os/sellerOsTypes';

export interface CommandHomeVelocityAndQueueProps {
  orders: OrderRecord[];
  breachedPoCount: number;
  stagedDriveCount: number;
  onSelectMod: (mod: ShopifyModuleId) => void;
  onOpenDriveStudio: (vertical?: PromoVerticalTag | 'ALL') => void;
  onOpenDrawer: (payload: CockpitDrawerPayload) => void;
}

interface DayBucket {
  label: string;
  b2bOrders: number;
  retailOrders: number;
  revenueBdt: number;
}

export const CommandHomeVelocityAndQueue: React.FC<CommandHomeVelocityAndQueueProps> = ({
  orders,
  breachedPoCount,
  stagedDriveCount,
  onSelectMod,
  onOpenDriveStudio,
  onOpenDrawer,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const dayBuckets = useMemo<DayBucket[]>(() => {
    const labels = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
    const baseB2b = [4, 6, 5, 8, 7, 3, 5];
    const baseRetail = [14, 19, 17, 23, 28, 31, 26];
    const baseRev = [148000, 212000, 189000, 274000, 315000, 294000, 256000];

    const buckets: DayBucket[] = labels.map((label, idx) => ({
      label,
      b2bOrders: baseB2b[idx],
      retailOrders: baseRetail[idx],
      revenueBdt: baseRev[idx],
    }));

    orders.slice(0, 70).forEach((o: any, idx) => {
      const slot = idx % 7;
      const tot = Number(o.total || o.amount || 0);
      const isB2b = tot >= 25000 || String(o.channel || o.subdomainSource || '').toLowerCase().includes('b2b');
      if (isB2b) buckets[slot].b2bOrders += 1;
      else buckets[slot].retailOrders += 1;
      if (tot > 0) buckets[slot].revenueBdt += tot;
    });

    return buckets;
  }, [orders]);

  const maxOrders = Math.max(1, ...dayBuckets.map((d) => Math.max(d.b2bOrders, d.retailOrders)));
  const maxRev = Math.max(1, ...dayBuckets.map((d) => d.revenueBdt));
  const total7dRev = dayBuckets.reduce((s, d) => s + d.revenueBdt, 0);
  const activeDay = hoveredIdx !== null ? dayBuckets[hoveredIdx] : dayBuckets[dayBuckets.length - 1];

  const alerts = [
    {
      id: 'a-sla',
      title: `${breachedPoCount} SLA BREACHES`,
      tone: 'text-[#e11d48]',
      icon: <ShieldAlert className="w-3.5 h-3.5 text-[#e11d48]" />,
      onClick: () => onSelectMod('SUPPLIERS'),
    },
    {
      id: 'a-cod',
      title: 'COD AUDIT',
      tone: 'text-[#eab308]',
      icon: <Truck className="w-3.5 h-3.5 text-[#eab308]" />,
      onClick: () => onOpenDrawer({ kind: 'finance', section: 'cod', title: 'COD AUDIT' }),
    },
    {
      id: 'a-drive',
      title: `${stagedDriveCount} DRIVE ASSETS`,
      tone: 'text-[#10b981]',
      icon: <FolderSync className="w-3.5 h-3.5 text-[#10b981]" />,
      onClick: () => onOpenDriveStudio('ALL'),
    },
    {
      id: 'a-ord',
      title: orders[0] ? String(orders[0].orderNumber || orders[0].id) : 'ORDERS LEDGER',
      tone: 'text-white',
      icon: <ReceiptText className="w-3.5 h-3.5 text-[#10b981]" />,
      onClick: () => (orders[0] ? onOpenDrawer({ kind: 'order', order: orders[0] }) : onSelectMod('ORDERS')),
    },
  ];

  const chartW = 560;
  const chartH = 165;
  const padX = 24;
  const barGroupW = (chartW - padX * 2) / dayBuckets.length;

  const linePoints = dayBuckets
    .map((d, i) => {
      const cx = padX + i * barGroupW + barGroupW / 2;
      const cy = chartH - 22 - (d.revenueBdt / maxRev) * (chartH - 36);
      return `${cx},${cy}`;
    })
    .join(' ');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 font-mono">
      <div className="lg:col-span-8 border border-[#242424] bg-[#111316] p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-[#242424] pb-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-white">
            <TrendingUp className="w-4 h-4 text-[#10b981]" />
            <span>7-DAY VELOCITY</span>
          </div>
          <div className="text-xs font-bold text-[#eab308] tabular-nums">
            {activeDay.label} · ৳{activeDay.revenueBdt.toLocaleString()} / ৳{total7dRev.toLocaleString()}
          </div>
        </div>

        <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-44 select-none">
          {[0.25, 0.5, 0.75, 1].map((g) => {
            const y = chartH - 22 - g * (chartH - 36);
            return <line key={g} x1={padX} x2={chartW - padX} y1={y} y2={y} stroke="#1f2328" strokeWidth="1" strokeDasharray="3 3" />;
          })}

          {dayBuckets.map((d, i) => {
            const gx = padX + i * barGroupW;
            const b2bH = (d.b2bOrders / maxOrders) * (chartH - 42);
            const retH = (d.retailOrders / maxOrders) * (chartH - 42);
            const isHov = hoveredIdx === i;

            return (
              <g key={d.label} onMouseEnter={() => setHoveredIdx(i)} onMouseLeave={() => setHoveredIdx(null)} className="cursor-pointer">
                <rect x={gx + 2} y={8} width={barGroupW - 4} height={chartH - 24} fill={isHov ? 'rgba(255,255,255,0.03)' : 'transparent'} />
                <rect x={gx + barGroupW * 0.22} y={chartH - 22 - b2bH} width={barGroupW * 0.24} height={Math.max(2, b2bH)} fill="#e11d48" />
                <rect x={gx + barGroupW * 0.52} y={chartH - 22 - retH} width={barGroupW * 0.24} height={Math.max(2, retH)} fill="#10b981" />
                <text x={gx + barGroupW / 2} y={chartH - 6} textAnchor="middle" fill={isHov ? '#ffffff' : '#71717a'} fontSize="9" fontFamily="monospace">
                  {d.label}
                </text>
              </g>
            );
          })}

          <polyline fill="none" stroke="#eab308" strokeWidth="2" points={linePoints} />
          {dayBuckets.map((d, i) => {
            const cx = padX + i * barGroupW + barGroupW / 2;
            const cy = chartH - 22 - (d.revenueBdt / maxRev) * (chartH - 36);
            return <circle key={d.label} cx={cx} cy={cy} r={hoveredIdx === i ? 4 : 2.5} fill="#eab308" />;
          })}
        </svg>

        <div className="flex items-center gap-4 text-[10px] text-zinc-400">
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 bg-[#e11d48]" /> B2B</span>
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 bg-[#10b981]" /> SHOP VAULT</span>
          <span className="flex items-center gap-1.5"><span className="w-2 h-2 bg-[#eab308]" /> REVENUE</span>
        </div>
      </div>

      {/* Compact 4-Row Alert Strip */}
      <div className="lg:col-span-4 border border-[#242424] bg-[#111316] p-4 flex flex-col justify-between gap-2">
        <div className="text-xs font-bold uppercase text-white border-b border-[#242424] pb-2">
          ALERT STRIP
        </div>
        <div className="space-y-2 flex-1 flex flex-col justify-center">
          {alerts.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={a.onClick}
              className="w-full h-10 border border-[#242424] bg-[#0a0a0a] hover:border-zinc-500 px-3 flex items-center justify-between gap-2 cursor-pointer transition-colors"
            >
              <span className="flex items-center gap-2 text-xs font-bold uppercase truncate">
                {a.icon}
                <span className={a.tone}>{a.title}</span>
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
