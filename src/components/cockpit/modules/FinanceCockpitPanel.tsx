import React, { useEffect, useState } from 'react';
import { Calculator, Truck, CheckCircle2, Wallet, BarChart3, ArrowUpRight } from 'lucide-react';
import { openLegacyModuleFromCockpit } from '../shopifyCockpitConfig';
import { CockpitDrawerPayload } from '../CockpitActionDrawer';

export interface UnitMarginCalculatorProps {
  initialTitle?: string;
  initialPriceBdt?: number;
}

export const UnitMarginCalculator: React.FC<UnitMarginCalculatorProps> = ({
  initialTitle = 'Full-Grain Wallet / 280 GSM Tee',
  initialPriceBdt = 2450,
}) => {
  const [sellingBdt, setSellingBdt] = useState(initialPriceBdt);
  const [materialBdt, setMaterialBdt] = useState(640);
  const [stitchingBdt, setStitchingBdt] = useState(290);
  const [hardwareBdt, setHardwareBdt] = useState(145);
  const [courierBdt, setCourierBdt] = useState(110);
  const [rtoRatePct, setRtoRatePct] = useState(6);

  const codFeeBdt = Math.round(sellingBdt * 0.01);
  const rtoLeakBdt = Math.round((courierBdt * 1.5 + 45) * (rtoRatePct / 100));
  const totalCost = materialBdt + stitchingBdt + hardwareBdt + courierBdt + codFeeBdt + rtoLeakBdt;
  const netProfitBdt = sellingBdt - totalCost;
  const netMarginPct = sellingBdt > 0 ? ((netProfitBdt / sellingBdt) * 100).toFixed(1) : '0.0';
  const healthy = Number(netMarginPct) >= 28;

  return (
    <div className="border border-[#242424] bg-[#111316] p-3 space-y-3 font-mono text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242424] pb-2">
        <div className="flex items-center gap-2 font-bold uppercase text-white">
          <Calculator className="w-4 h-4 text-[#eab308]" />
          <span>UNIT MARGIN</span>
        </div>
        <span className="text-[10px] text-zinc-400 truncate max-w-[220px]">{initialTitle}</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        <label className="text-[10px] text-zinc-400 uppercase">
          SELLING ৳
          <input type="number" value={sellingBdt} onChange={(e) => setSellingBdt(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full bg-[#0a0a0a] border border-[#242424] focus:border-[#10b981] px-2 py-1.5 text-white tabular-nums outline-none" />
        </label>
        <label className="text-[10px] text-zinc-400 uppercase">
          MATERIAL
          <input type="number" value={materialBdt} onChange={(e) => setMaterialBdt(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full bg-[#0a0a0a] border border-[#242424] focus:border-[#10b981] px-2 py-1.5 text-white tabular-nums outline-none" />
        </label>
        <label className="text-[10px] text-zinc-400 uppercase">
          STITCHING
          <input type="number" value={stitchingBdt} onChange={(e) => setStitchingBdt(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full bg-[#0a0a0a] border border-[#242424] focus:border-[#10b981] px-2 py-1.5 text-white tabular-nums outline-none" />
        </label>
        <label className="text-[10px] text-zinc-400 uppercase">
          316L TRIM
          <input type="number" value={hardwareBdt} onChange={(e) => setHardwareBdt(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full bg-[#0a0a0a] border border-[#242424] focus:border-[#10b981] px-2 py-1.5 text-white tabular-nums outline-none" />
        </label>
        <label className="text-[10px] text-zinc-400 uppercase">
          COURIER
          <input type="number" value={courierBdt} onChange={(e) => setCourierBdt(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full bg-[#0a0a0a] border border-[#242424] focus:border-[#10b981] px-2 py-1.5 text-white tabular-nums outline-none" />
        </label>
        <label className="text-[10px] text-zinc-400 uppercase">
          RTO %
          <input type="number" min={0} max={80} value={rtoRatePct} onChange={(e) => setRtoRatePct(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full bg-[#0a0a0a] border border-[#242424] focus:border-[#e11d48] px-2 py-1.5 text-white tabular-nums outline-none" />
        </label>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-[#242424]">
        <div className="bg-[#0a0a0a] border border-[#242424] p-2">
          <div className="text-[9px] text-zinc-500 uppercase">COD LEAK</div>
          <div className="text-sm font-bold text-[#e11d48] tabular-nums">-৳{(codFeeBdt + rtoLeakBdt).toLocaleString()}</div>
        </div>
        <div className="bg-[#0a0a0a] border border-[#242424] p-2">
          <div className="text-[9px] text-zinc-500 uppercase">UNIT COST</div>
          <div className="text-sm font-bold text-zinc-100 tabular-nums">৳{totalCost.toLocaleString()}</div>
        </div>
        <div className="bg-[#0a0a0a] border border-[#242424] p-2">
          <div className="text-[9px] text-zinc-500 uppercase">NET PROFIT</div>
          <div className={`text-sm font-bold tabular-nums ${netProfitBdt >= 0 ? 'text-[#10b981]' : 'text-[#e11d48]'}`}>
            ৳{netProfitBdt.toLocaleString()}
          </div>
        </div>
        <div className="bg-[#0a0a0a] border border-[#242424] p-2">
          <div className="text-[9px] text-zinc-500 uppercase">MARGIN %</div>
          <div className={`text-sm font-bold tabular-nums ${healthy ? 'text-[#10b981]' : 'text-[#eab308]'}`}>
            {netMarginPct}% {healthy ? 'OK' : 'LOW'}
          </div>
        </div>
      </div>
    </div>
  );
};

interface CourierRow {
  courier: 'Pathao' | 'Steadfast' | 'RedX' | 'DHL';
  orders: number;
  grossCod: number;
  feeRate: number;
  settled: boolean;
  settledAt?: string;
}

export interface FinanceCockpitPanelProps {
  onSwitchToClassic: () => void;
  onOpenLogistics: () => void;
  onOpenDrawer: (payload: CockpitDrawerPayload) => void;
  onOpenRemittanceEngine: () => void;
}

export const FinanceCockpitPanel: React.FC<FinanceCockpitPanelProps> = ({
  onSwitchToClassic,
  onOpenLogistics,
  onOpenDrawer,
  onOpenRemittanceEngine,
}) => {
  const [rows, setRows] = useState<CourierRow[]>([
    { courier: 'Pathao', orders: 14, grossCod: 48200, feeRate: 0.015, settled: false },
    { courier: 'Steadfast', orders: 22, grossCod: 74900, feeRate: 0.01, settled: false },
    { courier: 'RedX', orders: 9, grossCod: 26400, feeRate: 0.012, settled: false },
    { courier: 'DHL', orders: 4, grossCod: 185000, feeRate: 0.025, settled: true, settledAt: 'OK' },
  ]);

  useEffect(() => {
    fetch('/api/orders?limit=120')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const list: any[] = Array.isArray(d?.items) ? d.items : [];
        if (list.length === 0) return;
        const sums: Record<CourierRow['courier'], { orders: number; grossCod: number }> = {
          Pathao: { orders: 0, grossCod: 0 },
          Steadfast: { orders: 0, grossCod: 0 },
          RedX: { orders: 0, grossCod: 0 },
          DHL: { orders: 0, grossCod: 0 },
        };
        for (const o of list) {
          const c = String(o.courier || o.shippingCarrier || 'Steadfast').toLowerCase();
          const key: CourierRow['courier'] = c.includes('pathao') ? 'Pathao' : c.includes('red') ? 'RedX' : c.includes('dhl') ? 'DHL' : 'Steadfast';
          sums[key].orders += 1;
          sums[key].grossCod += Number(o.total || 0);
        }
        setRows((prev) =>
          prev.map((r) => ({
            ...r,
            orders: sums[r.courier].orders || r.orders,
            grossCod: sums[r.courier].grossCod || r.grossCod,
          }))
        );
      })
      .catch(() => {});
  }, []);

  const verifyAndSettle = (courier: CourierRow['courier']) => {
    const stamp = new Date().toLocaleTimeString();
    setRows((prev) =>
      prev.map((r) => (r.courier === courier ? { ...r, settled: true, settledAt: stamp } : r))
    );
  };

  return (
    <div className="space-y-5 font-mono">
      <div className="border border-[#242424] bg-[#111316] p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-bold uppercase tracking-wider text-white">FINANCE LEDGER</div>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => onOpenDrawer({ kind: 'finance', section: 'erp', title: 'ERP SYNC' })} className="px-2.5 py-1.5 border border-[#242424] bg-[#0a0a0a] hover:border-[#10b981] text-[10px] uppercase text-zinc-200 flex items-center gap-1 cursor-pointer">
            <Wallet className="w-3 h-3 text-[#10b981]" />
            <span>ERP</span>
          </button>
          <button type="button" onClick={() => onOpenDrawer({ kind: 'finance', section: 'analytics', title: 'ANALYTICS' })} className="px-2.5 py-1.5 border border-[#242424] bg-[#0a0a0a] hover:border-[#eab308] text-[10px] uppercase text-zinc-200 flex items-center gap-1 cursor-pointer">
            <BarChart3 className="w-3 h-3 text-[#eab308]" />
            <span>ANALYTICS</span>
          </button>
          <button type="button" onClick={() => openLegacyModuleFromCockpit('FXRates', onSwitchToClassic)} className="px-2.5 py-1.5 border border-[#242424] bg-[#0a0a0a] text-[10px] uppercase text-zinc-200 cursor-pointer">
            FX RATES
          </button>
          <button type="button" onClick={onOpenLogistics} className="px-2.5 py-1.5 bg-[#e11d48] text-white text-[10px] font-bold uppercase flex items-center gap-1 cursor-pointer">
            <span>SETTLEMENTS</span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      <div className="border border-[#242424] bg-[#111316]">
        <div className="px-3 py-2 border-b border-[#242424] flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-white">
            <Truck className="w-4 h-4 text-[#10b981]" />
            <span>COD RECONCILIATION</span>
          </div>
          <button type="button" onClick={onOpenRemittanceEngine} className="text-[10px] text-[#10b981] hover:underline uppercase cursor-pointer">
            REMITTANCE &rarr;
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#242424] bg-[#0a0a0a] text-[10px] text-zinc-400 uppercase">
                <th className="p-2.5">Carrier</th>
                <th className="p-2.5 text-right">Orders</th>
                <th className="p-2.5 text-right">Gross COD</th>
                <th className="p-2.5 text-right">Fee</th>
                <th className="p-2.5 text-right">Net Payout</th>
                <th className="p-2.5">Status</th>
                <th className="p-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const fee = Math.round(r.grossCod * r.feeRate);
                const net = r.grossCod - fee;
                return (
                  <tr
                    key={r.courier}
                    onClick={() => onOpenDrawer({ kind: 'finance', section: 'cod', title: `${r.courier} COD` })}
                    className="border-b border-[#242424] hover:bg-[#16191e] cursor-pointer"
                  >
                    <td className="p-2.5 font-bold text-white">{r.courier}</td>
                    <td className="p-2.5 text-right tabular-nums text-zinc-300">{r.orders}</td>
                    <td className="p-2.5 text-right tabular-nums text-zinc-200">৳{r.grossCod.toLocaleString()}</td>
                    <td className="p-2.5 text-right tabular-nums text-[#e11d48]">-৳{fee.toLocaleString()}</td>
                    <td className="p-2.5 text-right tabular-nums font-bold text-[#10b981]">৳{net.toLocaleString()}</td>
                    <td className="p-2.5">
                      {r.settled ? (
                        <span className="inline-flex items-center gap-1 text-[10px] text-[#10b981]">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>SETTLED</span>
                        </span>
                      ) : (
                        <span className="text-[10px] text-[#eab308]">PENDING</span>
                      )}
                    </td>
                    <td className="p-2.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={r.settled}
                          title={r.settled ? 'Settled' : 'Verify & Settle'}
                          aria-label={r.settled ? 'Settled' : 'Verify & Settle'}
                          onClick={() => verifyAndSettle(r.courier)}
                          className="w-7 h-7 inline-flex items-center justify-center bg-[#10b981] disabled:bg-[#242424] disabled:text-zinc-500 text-black cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Inspect"
                          aria-label="Inspect"
                          onClick={() => onOpenDrawer({ kind: 'finance', section: 'cod', title: `${r.courier} COD` })}
                          className="w-7 h-7 inline-flex items-center justify-center border border-[#242424] bg-[#0a0a0a] text-zinc-200 hover:border-zinc-500 cursor-pointer"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <UnitMarginCalculator />
    </div>
  );
};
