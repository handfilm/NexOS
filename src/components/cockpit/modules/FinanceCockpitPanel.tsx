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
          <span>Unit Margin &amp; COD Leak Calculator</span>
        </div>
        <span className="text-[10px] text-zinc-400 truncate max-w-[260px]">{initialTitle}</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        <label className="text-[10px] text-zinc-400 uppercase">
          Selling Price (৳)
          <input type="number" value={sellingBdt} onChange={(e) => setSellingBdt(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full bg-[#0a0a0a] border border-[#242424] focus:border-[#10b981] px-2 py-1.5 text-white tabular-nums outline-none" />
        </label>
        <label className="text-[10px] text-zinc-400 uppercase">
          Leather / GSM (৳)
          <input type="number" value={materialBdt} onChange={(e) => setMaterialBdt(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full bg-[#0a0a0a] border border-[#242424] focus:border-[#10b981] px-2 py-1.5 text-white tabular-nums outline-none" />
        </label>
        <label className="text-[10px] text-zinc-400 uppercase">
          Stitching Cost (৳)
          <input type="number" value={stitchingBdt} onChange={(e) => setStitchingBdt(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full bg-[#0a0a0a] border border-[#242424] focus:border-[#10b981] px-2 py-1.5 text-white tabular-nums outline-none" />
        </label>
        <label className="text-[10px] text-zinc-400 uppercase">
          316L Hardware (৳)
          <input type="number" value={hardwareBdt} onChange={(e) => setHardwareBdt(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full bg-[#0a0a0a] border border-[#242424] focus:border-[#10b981] px-2 py-1.5 text-white tabular-nums outline-none" />
        </label>
        <label className="text-[10px] text-zinc-400 uppercase">
          Courier Charge (৳)
          <input type="number" value={courierBdt} onChange={(e) => setCourierBdt(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full bg-[#0a0a0a] border border-[#242424] focus:border-[#10b981] px-2 py-1.5 text-white tabular-nums outline-none" />
        </label>
        <label className="text-[10px] text-zinc-400 uppercase">
          COD RTO Leak (%)
          <input type="number" min={0} max={80} value={rtoRatePct} onChange={(e) => setRtoRatePct(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full bg-[#0a0a0a] border border-[#242424] focus:border-[#e11d48] px-2 py-1.5 text-white tabular-nums outline-none" />
        </label>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-[#242424]">
        <div className="bg-[#0a0a0a] border border-[#242424] p-2">
          <div className="text-[9px] text-zinc-500 uppercase">COD + RTO Leak</div>
          <div className="text-sm font-bold text-[#e11d48] tabular-nums">-৳{(codFeeBdt + rtoLeakBdt).toLocaleString()}</div>
        </div>
        <div className="bg-[#0a0a0a] border border-[#242424] p-2">
          <div className="text-[9px] text-zinc-500 uppercase">All-In Unit Cost</div>
          <div className="text-sm font-bold text-zinc-100 tabular-nums">৳{totalCost.toLocaleString()}</div>
        </div>
        <div className="bg-[#0a0a0a] border border-[#242424] p-2">
          <div className="text-[9px] text-zinc-500 uppercase">True Net Profit</div>
          <div className={`text-sm font-bold tabular-nums ${netProfitBdt >= 0 ? 'text-[#10b981]' : 'text-[#e11d48]'}`}>
            ৳{netProfitBdt.toLocaleString()}
          </div>
        </div>
        <div className="bg-[#0a0a0a] border border-[#242424] p-2">
          <div className="text-[9px] text-zinc-500 uppercase">Net Margin %</div>
          <div className={`text-sm font-bold tabular-nums ${healthy ? 'text-[#10b981]' : 'text-[#eab308]'}`}>
            {netMarginPct}% {healthy ? 'NOMINAL' : 'TIGHT'}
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
    { courier: 'DHL', orders: 4, grossCod: 185000, feeRate: 0.025, settled: true, settledAt: 'Verified' },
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
    <div className="space-y-4 font-mono">
      {/* Executive ERP & Analytics Strip */}
      <div className="border border-[#242424] bg-[#111316] p-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold uppercase text-white">Finance, COD Reconciliation &amp; Unit Margins</div>
          <div className="text-[10px] text-zinc-400">account.handsandhead.com · Live Carrier Ledgers &amp; Export FX</div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => onOpenDrawer({ kind: 'finance', section: 'erp', title: 'Accounting ERP Sync' })} className="px-2.5 py-1.5 border border-[#242424] bg-[#0a0a0a] hover:border-[#10b981] text-[10px] uppercase text-zinc-200 flex items-center gap-1 cursor-pointer">
            <Wallet className="w-3 h-3 text-[#10b981]" />
            <span>ERP Drawer</span>
          </button>
          <button type="button" onClick={() => onOpenDrawer({ kind: 'finance', section: 'analytics', title: 'Business Analytics Audit' })} className="px-2.5 py-1.5 border border-[#242424] bg-[#0a0a0a] hover:border-[#eab308] text-[10px] uppercase text-zinc-200 flex items-center gap-1 cursor-pointer">
            <BarChart3 className="w-3 h-3 text-[#eab308]" />
            <span>Analytics</span>
          </button>
          <button type="button" onClick={() => openLegacyModuleFromCockpit('FXRates', onSwitchToClassic)} className="px-2.5 py-1.5 border border-[#242424] bg-[#0a0a0a] text-[10px] uppercase text-zinc-200 cursor-pointer">
            FX Rates
          </button>
          <button type="button" onClick={onOpenLogistics} className="px-2.5 py-1.5 bg-[#e11d48] text-white text-[10px] font-bold uppercase flex items-center gap-1 cursor-pointer">
            <span>Settlement Dock</span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* High-Density Courier COD Reconciliation Table */}
      <div className="border border-[#242424] bg-[#111316]">
        <div className="px-3 py-2 border-b border-[#242424] flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-white">
            <Truck className="w-4 h-4 text-[#10b981]" />
            <span>Courier COD Reconciliation Ledger</span>
          </div>
          <button type="button" onClick={onOpenRemittanceEngine} className="text-[10px] text-[#10b981] hover:underline uppercase cursor-pointer">
            Open Full Remittance Engine &rarr;
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#242424] bg-[#0a0a0a] text-[10px] text-zinc-400 uppercase">
                <th className="p-2.5">Carrier</th>
                <th className="p-2.5 text-right">Shipments</th>
                <th className="p-2.5 text-right">Gross COD (৳)</th>
                <th className="p-2.5 text-right">Carrier Fee</th>
                <th className="p-2.5 text-right">Net Payout (৳)</th>
                <th className="p-2.5">Status</th>
                <th className="p-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const fee = Math.round(r.grossCod * r.feeRate);
                const net = r.grossCod - fee;
                return (
                  <tr key={r.courier} className="border-b border-[#242424] hover:bg-[#16191e]">
                    <td className="p-2.5 font-bold text-white">{r.courier}</td>
                    <td className="p-2.5 text-right tabular-nums text-zinc-300">{r.orders}</td>
                    <td className="p-2.5 text-right tabular-nums text-zinc-200">৳{r.grossCod.toLocaleString()}</td>
                    <td className="p-2.5 text-right tabular-nums text-[#e11d48]">-৳{fee.toLocaleString()}</td>
                    <td className="p-2.5 text-right tabular-nums font-bold text-[#10b981]">৳{net.toLocaleString()}</td>
                    <td className="p-2.5">
                      {r.settled ? (
                        <span className="inline-flex items-center gap-1 text-[10px] text-[#10b981]">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>SETTLED ({r.settledAt || 'OK'})</span>
                        </span>
                      ) : (
                        <span className="text-[10px] text-[#eab308]">PENDING AUDIT</span>
                      )}
                    </td>
                    <td className="p-2.5 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        disabled={r.settled}
                        onClick={() => verifyAndSettle(r.courier)}
                        className="px-2.5 py-1 bg-[#10b981] disabled:bg-[#242424] disabled:text-zinc-500 text-black font-bold text-[10px] uppercase cursor-pointer"
                      >
                        {r.settled ? 'Settled' : 'Verify & Settle'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenDrawer({ kind: 'finance', section: 'cod', title: `${r.courier} COD Audit` })}
                        className="px-2 py-1 border border-[#242424] bg-[#0a0a0a] text-zinc-200 text-[10px] uppercase cursor-pointer"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inline Unit Margin & COD Leak Calculator */}
      <UnitMarginCalculator />
    </div>
  );
};
