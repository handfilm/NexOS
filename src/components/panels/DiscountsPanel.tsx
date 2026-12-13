import React, { useMemo, useState } from 'react';
import { Archive, Copy, History, Plus, Power, RotateCcw, Save, X } from 'lucide-react';
import {
  archiveCmsRecord,
  restoreCmsRecord,
  saveCmsRecord,
  useCmsGateway,
} from '../../engine/cmsSyncGateway';
import { tr } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { BranchId } from '../../types/builder';
import { CmsPriceRuleRecord } from '../../types/cms';
import { RevisionsDrawer } from '../cms/RevisionsDrawer';
import { getShellTokens } from '../layout/themeTokens';

export const DiscountsPanel: React.FC = () => {
  const { state, dispatch } = useBuilderStore();
  const cms = useCmsGateway();
  const locale = state.locale;
  const bn = locale === 'bn';
  const t = getShellTokens(state.osVisualMode);

  const [archivedTab, setArchivedTab] = useState<'active' | 'archived'>('active');
  const [editing, setEditing] = useState<CmsPriceRuleRecord | null>(null);
  const [revTarget, setRevTarget] = useState<{ id: string; title: string } | null>(null);

  const rules = useMemo(() => {
    return cms.priceRules.filter((r) => {
      if (archivedTab === 'active' && r.archived) return false;
      if (archivedTab === 'archived' && !r.archived) return false;
      if (state.activeBranch !== 'ALL' && r.branchScope !== 'ALL' && r.branchScope !== state.activeBranch) {
        return false;
      }
      return true;
    });
  }, [cms.priceRules, archivedTab, state.activeBranch]);

  const handleOpenNew = () => {
    const ts = new Date().toISOString();
    setEditing({
      id: `rule-${Date.now().toString(36)}`,
      title: '',
      code: '',
      ruleKind: 'b2b_tier',
      discountType: 'percentage',
      discountValue: 15,
      minMoq: 100,
      branchScope: state.activeBranch,
      customerSegment: 'EU Distributor',
      active: true,
      redemptions: 0,
      createdAt: ts,
      updatedAt: ts,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.title.trim()) return;
    await saveCmsRecord('price_rules', {
      ...editing,
      title: editing.title.trim(),
      code: editing.code?.trim().toUpperCase() || undefined,
    });
    setEditing(null);
    dispatch({
      type: 'SET_TOAST',
      payload: bn ? 'প্রাইস রুল সিঙ্ক হয়েছে' : `Saved rule ${editing.title.trim()}`,
    });
  };

  const formatValue = (r: CmsPriceRuleRecord) => {
    if (r.discountType === 'percentage') return `${r.discountValue}%`;
    if (r.discountType === 'fixed_usd') return `$${r.discountValue}`;
    return `৳${r.discountValue.toLocaleString()}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className={`text-xl font-bold tracking-tight ${t.textPrimary} flex items-center gap-2`}>
            <span className="hh-status-dot bg-[#facc15]" aria-hidden="true" />
            <span>{bn ? 'মূল্য রুল ও ডিসকাউন্ট (Magento)' : 'Price Rules & B2B Tiers'}</span>
          </h1>
          <div className={`text-xs font-mono mt-0.5 ${t.textMuted}`}>
            {bn
              ? 'প্রোমো কোড, B2B ভলিউম রুল এবং মার্কেট প্রাইসিং'
              : 'Promo codes, MOQ tier rebates & market pricing rules'}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex p-0.5 rounded-md border border-white/[0.09] bg-[#08080e] text-[11px] font-mono">
            <button
              type="button"
              onClick={() => setArchivedTab('active')}
              className={`px-2.5 py-1 rounded cursor-pointer ${
                archivedTab === 'active' ? 'bg-white text-[#06060b] font-bold' : 'text-zinc-400'
              }`}
            >
              {bn ? 'সক্রিয়' : 'Active'}
            </button>
            <button
              type="button"
              onClick={() => setArchivedTab('archived')}
              className={`px-2.5 py-1 rounded cursor-pointer ${
                archivedTab === 'archived' ? 'bg-white text-[#06060b] font-bold' : 'text-zinc-400'
              }`}
            >
              {bn ? 'আর্কাইভ' : 'Archived'} ({cms.priceRules.filter((r) => r.archived).length})
            </button>
          </div>

          <button
            type="button"
            onClick={handleOpenNew}
            className="h-9 px-3.5 rounded-md bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{bn ? 'নতুন রুল' : 'New Price Rule'}</span>
          </button>
        </div>
      </div>

      <div className="rounded-lg hh-section-shell overflow-hidden">
        <div className="hh-section-head px-4 py-2.5 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-white">
            {bn ? 'অ্যাক্টিভ প্রাইসিং রুলস' : 'Pricing Rules Registry'}
          </span>
          <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
            {rules.length} {bn ? 'টি' : 'rules'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.09] text-[11px] font-mono text-zinc-400 bg-[#08080e]">
                <th className="py-2.5 px-4">{tr(locale, 'thCode')}</th>
                <th className="py-2.5 px-3">{tr(locale, 'thCampaign')}</th>
                <th className="py-2.5 px-3">{tr(locale, 'thValue')}</th>
                <th className="py-2.5 px-3">MOQ / Scope</th>
                <th className="py-2.5 px-3 text-right">{tr(locale, 'thRedemptions')}</th>
                <th className="py-2.5 px-4 text-right">{tr(locale, 'thActions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-xs">
              {rules.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-zinc-500 font-mono">
                    {bn ? 'কোনো রুল নেই' : 'No price rules in this view.'}
                  </td>
                </tr>
              )}
              {rules.map((r) => (
                <tr
                  key={r.id}
                  onClick={() => setEditing(r)}
                  className="hh-row-interactive hover:bg-white/[0.035] cursor-pointer"
                >
                  <td className="py-3 px-4 font-mono font-bold text-[#facc15]">
                    {r.code || r.ruleKind.toUpperCase()}
                  </td>
                  <td className="py-3 px-3 text-white">
                    <div>{r.title}</div>
                    <div className="text-[11px] font-mono text-zinc-500">
                      {r.ruleKind} · {r.customerSegment || 'All'}
                    </div>
                  </td>
                  <td className="py-3 px-3 font-mono font-bold text-white">{formatValue(r)}</td>
                  <td className="py-3 px-3 font-mono text-zinc-400">
                    {[
                      r.minMoq ? `MOQ ≥ ${r.minMoq}` : '',
                      r.minSpendBdt ? `Min ৳${r.minSpendBdt.toLocaleString()}` : '',
                      r.branchScope,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-200">
                    {r.redemptions ?? 0}
                  </td>
                  <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="inline-flex items-center gap-1">
                      {r.code && (
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(r.code || '').catch(() => {});
                            dispatch({ type: 'SET_TOAST', payload: `Copied ${r.code}` });
                          }}
                          title="Copy code"
                          className="w-7 h-7 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-zinc-300 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          void saveCmsRecord('price_rules', { ...r, active: !r.active })
                        }
                        title={r.active ? 'Deactivate' : 'Activate'}
                        className={`w-7 h-7 rounded border flex items-center justify-center cursor-pointer ${
                          r.active
                            ? 'bg-[#10b981]/15 border-[#10b981]/40 text-[#10b981]'
                            : 'bg-[#0d0d16] border-white/[0.09] text-zinc-500'
                        }`}
                      >
                        <Power className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRevTarget({ id: r.id, title: r.title })}
                        title="Revisions"
                        className="w-7 h-7 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-zinc-300 cursor-pointer"
                      >
                        <History className="w-3 h-3" />
                      </button>
                      {r.archived ? (
                        <button
                          type="button"
                          onClick={() => void restoreCmsRecord('price_rules', r.id)}
                          title="Restore"
                          className="w-7 h-7 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-[#10b981] cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void archiveCmsRecord('price_rules', r.id)}
                          title="Archive"
                          className="w-7 h-7 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-zinc-400 hover:text-[#e11d48] cursor-pointer"
                        >
                          <Archive className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {editing && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex justify-end"
          onClick={() => setEditing(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleSave(e)}
            className="w-full max-w-md h-full bg-[#08080e] border-l border-white/[0.09] text-white p-5 flex flex-col justify-between overflow-y-auto shadow-2xl text-xs"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.09]">
                <h3 className="text-sm font-bold">{bn ? 'প্রাইস রুল এডিটর' : 'Price Rule Editor'}</h3>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="w-8 h-8 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-[10px] font-mono text-zinc-400 mb-1">TITLE</label>
                <input
                  type="text"
                  required
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-mono text-zinc-400 mb-1">CODE (OPTIONAL)</label>
                  <input
                    type="text"
                    value={editing.code || ''}
                    onChange={(e) => setEditing({ ...editing, code: e.target.value.toUpperCase() })}
                    placeholder="EUTIER250"
                    className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 font-mono uppercase outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-zinc-400 mb-1">RULE KIND</label>
                  <select
                    value={editing.ruleKind}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        ruleKind: e.target.value as CmsPriceRuleRecord['ruleKind'],
                      })
                    }
                    className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/15 outline-none"
                  >
                    <option value="promo_code">Promo Code</option>
                    <option value="b2b_tier">B2B Volume Tier</option>
                    <option value="moq_discount">MOQ Discount</option>
                    <option value="market_markup">Market Adjustment</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-mono text-zinc-400 mb-1">VALUE TYPE</label>
                  <select
                    value={editing.discountType}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        discountType: e.target.value as CmsPriceRuleRecord['discountType'],
                      })
                    }
                    className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/15 outline-none"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed_bdt">Fixed BDT (৳)</option>
                    <option value="fixed_usd">Fixed USD ($)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-zinc-400 mb-1">VALUE</label>
                  <input
                    type="number"
                    step="0.1"
                    value={editing.discountValue}
                    onChange={(e) =>
                      setEditing({ ...editing, discountValue: Number(e.target.value) })
                    }
                    className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 font-mono outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-mono text-zinc-400 mb-1">MIN MOQ</label>
                  <input
                    type="number"
                    value={editing.minMoq ?? ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        minMoq: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                    placeholder="100"
                    className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 font-mono outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-zinc-400 mb-1">BRANCH SCOPE</label>
                  <select
                    value={editing.branchScope}
                    onChange={(e) =>
                      setEditing({ ...editing, branchScope: e.target.value as BranchId })
                    }
                    className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/15 font-mono outline-none"
                  >
                    <option value="ALL">ALL</option>
                    <option value="BD_D2C">BD_D2C</option>
                    <option value="EU_WHOLESALE">GLOBAL_B2B</option>
                    <option value="JP_EXPORT">JAPAN_EXPORT</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-white/[0.09] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="h-9 px-3 rounded bg-[#0d0d16] border border-white/[0.09] text-zinc-300 cursor-pointer"
              >
                {tr(locale, 'cancelBtn')}
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded bg-[#e11d48] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{bn ? 'সংরক্ষণ' : 'Save Rule'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {revTarget && (
        <RevisionsDrawer
          open={Boolean(revTarget)}
          collection="price_rules"
          docId={revTarget.id}
          title={revTarget.title}
          onClose={() => setRevTarget(null)}
        />
      )}
    </div>
  );
};
