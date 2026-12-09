import React, { useMemo, useState } from 'react';
import { TrendingUp, AlertTriangle, ArrowUpRight, Truck, FolderSync, ShieldAlert } from 'lucide-react';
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
  const [seriesMode, setSeriesMode] = useState<'ALL' | 'B2B' | 'RETAIL'>('ALL');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const dayBuckets = useMemo<DayBucket[]>(() => {
    const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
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

  const maxOrders = Math.max(
    1,
    ...dayBuckets.map((d) =>
      seriesMode === 'B2B' ? d.b2bOrders : seriesMode === 'RETAIL' ? d.retailOrders : Math.max(d.b2bOrders, d.retailOrders)
    )
  );
  const maxRev = Math.max(1, ...dayBuckets.map((d) => d.revenueBdt));
  const total7dRev = dayBuckets.reduce((s, d) => s + d.revenueBdt, 0);
  const activeDay = hoveredIdx !== null ? dayBuckets[hoveredIdx] : dayBuckets[dayBuckets.length - 1];

  const queueItems = [
    {
      id: 'q-po',
      tag: 'SLA BREACH',
      tone: 'crimson' as const,
      title: `${breachedPoCount || 4} Production POs Flagged for Cutting Review`,
      meta: 'HH-PO-2026-8812 · Dhaka Atelier Line',
      icon: <ShieldAlert className="w-3.5 h-3.5 text-[#e11d48]" />,
      onClick: () => onSelectMod('SUPPLIERS'),
    },
    {
      id: 'q-cod',
      tag: 'COD BATCH',
      tone: 'gold' as const,
      title: 'Pending Courier COD Reconciliation (Pathao / Steadfast / RedX / DHL)',
      meta: 'Verify settlement ledger & carrier fees',
      icon: <Truck className="w-3.5 h-3.5 text-[#eab308]" />,
      onClick: () => onOpenDrawer({ kind: 'finance', section: 'cod', title: 'Courier COD Reconciler' }),
    },
    {
      id: 'q-drive',
      tag: 'DRIVE INBOX',
      tone: 'emerald' as const,
      title: `${stagedDriveCount || 12} Uncategorized Drive Assets Ready for AI Auto-Fill`,
      meta: 'Stage photos & HANDFILM clips before multi-site publish',
      icon: <FolderSync className="w-3.5 h-3.5 text-[#10b981]" />,
      onClick: () => onOpenDriveStudio('ALL'),
    },
    {
      id: 'q-order',
      tag: 'PRIORITY ORDER',
      tone: 'emerald' as const,
      title: orders[0]
        ? `Dispatch / Generate Proforma for ${String(orders[0].orderNumber || orders[0].id)}`
        : 'Create B2B Proforma Quote or Quick Sale POS Order',
      meta: orders[0]
        ? `${String(orders[0].customerName || 'Buyer')} · ৳${Number(orders[0].total || 0).toLocaleString()}`
        : '3-Tier FOB Export & Shop Vault Fulfillment',
      icon: <AlertTriangle className="w-3.5 h-3.5 text-[#10b981]" />,
      onClick: () =>
        orders[0]
          ? onOpenDrawer({ kind: 'order', order: orders[0] })
          : onSelectMod('ORDERS'),
    },
  ];

  // SVG dimensions
  const chartW = 560;
  const chartH = 160;
  const padX = 28;
  const barGroupW = (chartW - padX * 2) / dayBuckets.length;

  const linePoints = dayBuckets
    .map((d, i) => {
      const cx = padX + i * barGroupW + barGroupW / 2;
      const cy = chartH - 20 - (d.revenueBdt / maxRev) * (chartH - 36);
      return `${cx},${cy}`;
    })
    .join(' ');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 font-mono">
      {/* 7-Day Revenue & Order Velocity SVG Chart */}
      <div className="lg:col-span-7 border border-[#242424] bg-[#111316] p-3 flex flex-col justify-between gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242424] pb-2">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase text-white">
              <TrendingUp className="w-3.5 h-3.5 text-[#10b981]" />
              <span>7-Day Revenue &amp; Order Velocity</span>
            </div>
            <div className="text-[10px] text-zinc-400 tabular-nums mt-0.5">
              7D Total: <strong className="text-white">৳{total7dRev.toLocaleString()}</strong> ·{' '}
              <span className="text-[#10b981]">{activeDay.label}: ৳{activeDay.revenueBdt.toLocaleString()}</span>{' '}
              ({activeDay.b2bOrders} B2B · {activeDay.retailOrders} Retail)
            </div>
          </div>

          <div className="flex items-center border border-[#242424] bg-[#0a0a0a] p-0.5">
            {(['ALL', 'B2B', 'RETAIL'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setSeriesMode(m)}
                className={`px-2 py-0.5 text-[9px] uppercase cursor-pointer ${
                  seriesMode === m ? 'bg-[#e11d48] text-white font-bold' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {m === 'ALL' ? 'B2B + Vault' : m === 'B2B' ? 'B2B Export' : 'Shop Vault'}
              </button>
            ))}
          </div>
        </div>

        <div className="w-full overflow-hidden">
          <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-40 select-none">
            {[0.25, 0.5, 0.75, 1].map((g) => {
              const y = chartH - 20 - g * (chartH - 36);
              return (
                <line
                  key={g}
                  x1={padX}
                  x2={chartW - padX}
                  y1={y}
                  y2={y}
                  stroke="#1f2328"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
              );
            })}

            {dayBuckets.map((d, i) => {
              const gx = padX + i * barGroupW;
              const b2bH = (d.b2bOrders / maxOrders) * (chartH - 42);
              const retH = (d.retailOrders / maxOrders) * (chartH - 42);
              const isHov = hoveredIdx === i;

              return (
                <g
                  key={d.label}
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer"
                >
                  <rect
                    x={gx + 2}
                    y={8}
                    width={barGroupW - 4}
                    height={chartH - 24}
                    fill={isHov ? 'rgba(255,255,255,0.03)' : 'transparent'}
                  />
                  {seriesMode !== 'RETAIL' && (
                    <rect
                      x={gx + barGroupW * 0.2}
                      y={chartH - 20 - b2bH}
                      width={seriesMode === 'B2B' ? barGroupW * 0.5 : barGroupW * 0.26}
                      height={Math.max(2, b2bH)}
                      fill="#e11d48"
                    />
                  )}
                  {seriesMode !== 'B2B' && (
                    <rect
                      x={gx + (seriesMode === 'RETAIL' ? barGroupW * 0.2 : barGroupW * 0.5)}
                      y={chartH - 20 - retH}
                      width={seriesMode === 'RETAIL' ? barGroupW * 0.5 : barGroupW * 0.26}
                      height={Math.max(2, retH)}
                      fill="#10b981"
                    />
                  )}
                  <text
                    x={gx + barGroupW / 2}
                    y={chartH - 5}
                    textAnchor="middle"
                    fill={isHov ? '#ffffff' : '#71717a'}
                    fontSize="9"
                    fontFamily="monospace"
                  >
                    {d.label}
                  </text>
                </g>
              );
            })}

            <polyline
              fill="none"
              stroke="#eab308"
              strokeWidth="2"
              points={linePoints}
            />
            {dayBuckets.map((d, i) => {
              const cx = padX + i * barGroupW + barGroupW / 2;
              const cy = chartH - 20 - (d.revenueBdt / maxRev) * (chartH - 36);
              return <circle key={d.label} cx={cx} cy={cy} r={hoveredIdx === i ? 4 : 2.5} fill="#eab308" />;
            })}
          </svg>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[9px] text-zinc-400 border-t border-[#242424] pt-1.5">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1"><span className="w-2 h-2 bg-[#e11d48]" /> B2B Export Orders</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 bg-[#10b981]" /> Shop Vault Orders</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 bg-[#eab308]" /> Revenue Velocity (৳)</span>
          </div>
          <span className="tabular-nums text-zinc-500">b2b.handsandhead.com + shop.handsandhead.com</span>
        </div>
      </div>

      {/* Today's Priority Action Queue */}
      <div className="lg:col-span-5 border border-[#242424] bg-[#111316] p-3 flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between border-b border-[#242424] pb-2">
          <span className="text-[11px] font-bold uppercase text-white">Today&apos;s Priority Action Queue</span>
          <span className="text-[9px] text-zinc-400 tabular-nums">{queueItems.length} ITEMS</span>
        </div>

        <div className="space-y-1.5 flex-1">
          {queueItems.map((q) => {
            const tagColor =
              q.tone === 'crimson'
                ? 'border-[#e11d48]/50 text-[#e11d48]'
                : q.tone === 'gold'
                  ? 'border-[#eab308]/50 text-[#eab308]'
                  : 'border-[#10b981]/50 text-[#10b981]';
            return (
              <button
                key={q.id}
                type="button"
                onClick={q.onClick}
                className="w-full text-left border border-[#242424] bg-[#0a0a0a] hover:border-zinc-500 px-2.5 py-2 flex items-center justify-between gap-2 cursor-pointer transition-colors group"
              >
                <div className="flex items-start gap-2 min-w-0">
                  <span className="mt-0.5 shrink-0">{q.icon}</span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className={`px-1 py-0.2 border text-[8px] font-bold uppercase ${tagColor}`}>
                        {q.tag}
                      </span>
                      <span className="text-[11px] font-bold text-zinc-100 truncate group-hover:text-white">
                        {q.title}
                      </span>
                    </div>
                    <div className="text-[9px] text-zinc-400 truncate mt-0.5">{q.meta}</div>
                  </div>
                </div>
                <ArrowUpRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-[#10b981] shrink-0" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
