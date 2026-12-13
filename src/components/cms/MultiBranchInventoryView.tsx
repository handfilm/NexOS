import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Minus, Plus, Search } from 'lucide-react';
import { useCmsGateway } from '../../engine/cmsSyncGateway';
import {
  adjustVaultProductBranchStock,
  useRealDataVault,
} from '../../engine/realDataVault';
import { useBuilderStore } from '../../store/builderStore';
import { BranchId } from '../../types/builder';

const BRANCH_META: {
  id: Exclude<BranchId, 'ALL'>;
  label: string;
  labelBn: string;
}[] = [
  { id: 'BD_D2C', label: 'BD_D2C', labelBn: 'BD D2C' },
  { id: 'EU_WHOLESALE', label: 'GLOBAL_B2B', labelBn: 'গ্লোবাল B2B' },
  { id: 'JP_EXPORT', label: 'JAPAN_EXPORT', labelBn: 'জাপান এক্সপোর্ট' },
];

export const MultiBranchInventoryView: React.FC = () => {
  const { state, dispatch } = useBuilderStore();
  const vault = useRealDataVault();
  const cms = useCmsGateway();
  const bn = state.locale === 'bn';
  const [query, setQuery] = useState('');

  const products = useMemo(() => {
    const q = query.trim().toLowerCase();
    return vault.products.filter((p) => {
      if (p.archived) return false;
      if (!q) return true;
      return `${p.sku} ${p.title} ${p.category}`.toLowerCase().includes(q);
    });
  }, [vault.products, query]);

  const branchQty = (p: (typeof products)[number], branchId: Exclude<BranchId, 'ALL'>) => {
    if (p.branchStock) return p.branchStock[branchId] ?? 0;
    if (branchId === (p.branchId || 'BD_D2C')) return p.stock;
    return 0;
  };

  const handleAdjust = (
    productId: string,
    sku: string,
    branchId: Exclude<BranchId, 'ALL'>,
    delta: number
  ) => {
    adjustVaultProductBranchStock(
      productId,
      branchId,
      delta,
      delta > 0 ? 'Warehouse Restock' : 'Warehouse Allocation'
    );
    dispatch({
      type: 'SET_TOAST',
      payload: `${sku} · ${branchId === 'EU_WHOLESALE' ? 'GLOBAL_B2B' : branchId === 'JP_EXPORT' ? 'JAPAN_EXPORT' : 'BD_D2C'} ${delta > 0 ? `+${delta}` : delta}`,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-mono text-zinc-400">
          {bn
            ? 'শাখাভিত্তিক স্টক: BD_D2C · GLOBAL_B2B · JAPAN_EXPORT'
            : 'Magento Multi-Branch Stock · BD_D2C · GLOBAL_B2B · JAPAN_EXPORT'}
        </div>
        <div className="flex items-center gap-2 px-3 h-9 rounded-md bg-[#08080e] border border-white/[0.09]">
          <Search className="w-3.5 h-3.5 text-zinc-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={bn ? 'SKU বা পণ্য খুঁজুন...' : 'Search SKU or title...'}
            className="bg-transparent text-xs text-white placeholder:text-zinc-500 outline-none w-52"
          />
        </div>
      </div>

      <div className="rounded-lg hh-section-shell overflow-hidden">
        <div className="hh-section-head px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="hh-status-dot bg-[#10b981]" aria-hidden="true" />
            <span className="text-xs font-semibold text-white">
              {bn ? 'মাল্টি-ব্রাঞ্চ ইনভেন্টরি ম্যাট্রিক্স' : 'Multi-Branch Inventory Matrix'}
            </span>
          </div>
          <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
            {products.length} SKUs
          </span>
        </div>

        <div className="overflow-x-auto max-h-[440px] overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-[#08080e] border-b border-white/[0.09]">
              <tr className="text-[11px] font-mono text-zinc-400">
                <th className="py-2.5 px-4">SKU / Product</th>
                {BRANCH_META.map((b) => (
                  <th key={b.id} className="py-2.5 px-3 text-center">
                    {bn ? b.labelBn : b.label}
                  </th>
                ))}
                <th className="py-2.5 px-4 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-xs">
              {products.map((p) => (
                <tr key={p.id} className="hh-row-interactive hover:bg-white/[0.035]">
                  <td className="py-2.5 px-4">
                    <div className="font-mono font-bold text-white">{p.sku}</div>
                    <div className="text-[11px] text-zinc-400 truncate max-w-[230px]">{p.title}</div>
                  </td>
                  {BRANCH_META.map((b) => {
                    const qty = branchQty(p, b.id);
                    return (
                      <td key={b.id} className="py-2.5 px-3 text-center font-mono tabular-nums">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleAdjust(p.id, p.sku, b.id, -5)}
                            aria-label={`Decrease ${p.sku} ${b.label}`}
                            className="w-6 h-6 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span
                            className={`min-w-[36px] text-center font-bold ${
                              qty <= 10 ? 'text-[#e11d48]' : 'text-zinc-200'
                            }`}
                          >
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleAdjust(p.id, p.sku, b.id, 10)}
                            aria-label={`Increase ${p.sku} ${b.label}`}
                            className="w-6 h-6 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-zinc-400 hover:text-[#10b981] cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    );
                  })}
                  <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums text-[#facc15]">
                    {p.stock}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Logged Inventory Movements Feed */}
      <div className="rounded-lg hh-section-shell overflow-hidden">
        <div className="hh-section-head px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ArrowUpDown className="w-3.5 h-3.5 text-[#facc15]" />
            <span className="text-xs font-semibold text-white">
              {bn ? 'স্টক মুভমেন্ট লগ' : 'Inventory Movements'}
            </span>
          </div>
          <span className="text-[11px] font-mono text-zinc-500 tabular-nums">
            {cms.inventoryMovements.length} entries
          </span>
        </div>
        <div className="divide-y divide-white/[0.05] max-h-52 overflow-y-auto text-xs font-mono">
          {cms.inventoryMovements.length === 0 ? (
            <div className="p-4 text-zinc-500">
              {bn ? 'কোনো সাম্প্রতিক পরিবর্তন নেই' : 'Adjust branch stock above to log movements.'}
            </div>
          ) : (
            cms.inventoryMovements.slice(0, 20).map((mv) => (
              <div key={mv.id} className="px-4 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0 truncate text-zinc-300">
                  <span className="text-white font-bold">{mv.sku}</span> ·{' '}
                  <span>
                    {mv.branchId === 'EU_WHOLESALE'
                      ? 'GLOBAL_B2B'
                      : mv.branchId === 'JP_EXPORT'
                        ? 'JAPAN_EXPORT'
                        : 'BD_D2C'}
                  </span>{' '}
                  · <span className="text-zinc-500">{mv.reason}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0 tabular-nums">
                  <span className={mv.delta >= 0 ? 'text-[#10b981] font-bold' : 'text-[#e11d48] font-bold'}>
                    {mv.delta >= 0 ? `+${mv.delta}` : mv.delta}
                  </span>
                  <span className="text-zinc-400">
                    {mv.previousQty} → {mv.nextQty}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
