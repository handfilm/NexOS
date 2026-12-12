import React, { useState } from 'react';
import { Copy, Plus, Power, X } from 'lucide-react';
import { tr } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { DiscountRule } from '../../types/admin';
import { getShellTokens } from '../layout/themeTokens';

export const DiscountsPanel: React.FC = () => {
  const { state, dispatch } = useBuilderStore();
  const locale = state.locale;
  const t = getShellTokens(state.osVisualMode);
  const [modalOpen, setModalOpen] = useState(false);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [valueLabel, setValueLabel] = useState('15% OFF');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !title.trim()) return;
    const rule: DiscountRule = {
      id: `dsc-${Date.now()}`,
      code: code.trim().toUpperCase(),
      title: title.trim(),
      type: 'Percentage',
      valueLabel: valueLabel.trim() || '10% OFF',
      minRequirement: 'Min ৳3,000',
      redemptions: 0,
      active: true,
      branchScope: state.activeBranch,
    };
    dispatch({ type: 'ADD_DISCOUNT', payload: rule });
    setCode('');
    setTitle('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className={`text-xl font-bold tracking-tight ${t.textPrimary}`}>{tr(locale, 'discountsTitle')}</h1>
          <div className={`text-xs font-mono mt-0.5 ${t.textMuted}`}>
            {tr(locale, 'discountsSubtitle')}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className={`px-3.5 py-2 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${t.primaryBtn}`}
        >
          <Plus className="w-3.5 h-3.5" />
          {tr(locale, 'newCodeBtn')}
        </button>
      </div>

      <div className={`rounded-lg border ${t.border} ${t.surfaceBg} overflow-hidden`}>
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className={`border-b ${t.border} text-[11px] font-mono ${t.textMuted}`}>
              <th className="py-2.5 px-4">{tr(locale, 'thCode')}</th>
              <th className="py-2.5 px-3">{tr(locale, 'thCampaign')}</th>
              <th className="py-2.5 px-3">{tr(locale, 'thValue')}</th>
              <th className="py-2.5 px-3">{tr(locale, 'thRequirement')}</th>
              <th className="py-2.5 px-3 text-right">{tr(locale, 'thRedemptions')}</th>
              <th className="py-2.5 px-4 text-right">{tr(locale, 'thActions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 text-xs">
            {state.discounts.map((d) => (
              <tr key={d.id} className={`group ${t.rowHover} transition-colors`}>
                <td className="py-3 px-4 font-mono font-bold text-[#facc15]">{d.code}</td>
                <td className={`py-3 px-3 ${t.textPrimary}`}>
                  {d.title}
                  <div className={`text-[11px] font-mono ${t.textMuted}`}>
                    {d.type} · {d.branchScope}
                  </div>
                </td>
                <td className={`py-3 px-3 font-mono font-bold ${t.textPrimary}`}>{d.valueLabel}</td>
                <td className={`py-3 px-3 font-mono ${t.textSecondary}`}>{d.minRequirement}</td>
                <td className={`py-3 px-3 text-right font-mono tabular-nums ${t.textPrimary}`}>
                  {d.redemptions}
                </td>
                <td className="py-3 px-4 text-right">
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(d.code).catch(() => {});
                        dispatch({ type: 'SET_TOAST', payload: `Copied ${d.code}` });
                      }}
                      title="Copy code"
                      aria-label="Copy discount code"
                      className={`w-7 h-7 rounded border ${t.border} flex items-center justify-center cursor-pointer`}
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'TOGGLE_DISCOUNT', payload: d.id })}
                      title={d.active ? 'Deactivate' : 'Activate'}
                      aria-label="Toggle discount status"
                      className={`w-7 h-7 rounded border flex items-center justify-center cursor-pointer ${
                        d.active
                          ? 'bg-[#10b981]/15 border-[#10b981]/40 text-[#10b981]'
                          : `${t.border} ${t.textMuted}`
                      }`}
                    >
                      <Power className="w-3 h-3" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreate}
            className="w-full max-w-md bg-[#0C0C10] border border-white/15 rounded-xl p-5 text-white space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">{tr(locale, 'createPromoTitle')}</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                title="Close"
                aria-label="Close modal"
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-mono text-zinc-400 mb-1">{tr(locale, 'codeField')}</label>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="HANDFILM20"
                  className="w-full h-9 px-3 rounded bg-[#14141B] border border-white/15 text-white font-mono uppercase"
                />
              </div>
              <div>
                <label className="block font-mono text-zinc-400 mb-1">{tr(locale, 'titleField')}</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Capsule 07 Member Allocation"
                  className="w-full h-9 px-3 rounded bg-[#14141B] border border-white/15 text-white"
                />
              </div>
              <div>
                <label className="block font-mono text-zinc-400 mb-1">{tr(locale, 'valueLabelField')}</label>
                <input
                  type="text"
                  value={valueLabel}
                  onChange={(e) => setValueLabel(e.target.value)}
                  className="w-full h-9 px-3 rounded bg-[#14141B] border border-white/15 text-white font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-3.5 py-2 rounded bg-[#14141B] border border-white/15 text-xs font-semibold cursor-pointer"
              >
                {tr(locale, 'cancelBtn')}
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-[#e11d48] text-white text-xs font-semibold cursor-pointer"
              >
                {tr(locale, 'saveCodeBtn')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
