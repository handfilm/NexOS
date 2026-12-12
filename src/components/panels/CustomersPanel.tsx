import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { tr, trSegment } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { getShellTokens } from '../layout/themeTokens';

export const CustomersPanel: React.FC = () => {
  const { state } = useBuilderStore();
  const locale = state.locale;
  const t = getShellTokens(state.osVisualMode);
  const [segment, setSegment] = useState<string>('All');
  const [query, setQuery] = useState('');

  const segments = ['All', 'VIP D2C', 'B2B Key Account', 'EU Distributor', 'JP Concept Store'];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.customers.filter((c) => {
      if (state.activeBranch !== 'ALL' && c.branchId !== state.activeBranch) return false;
      if (segment !== 'All' && c.segment !== segment) return false;
      if (
        q &&
        !c.name.toLowerCase().includes(q) &&
        !(c.company || '').toLowerCase().includes(q) &&
        !c.city.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.customers, state.activeBranch, segment, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className={`text-xl font-bold tracking-tight ${t.textPrimary}`}>{tr(locale, 'customersTitle')}</h1>
          <div className={`text-xs font-mono mt-0.5 ${t.textMuted}`}>
            {filtered.length} {tr(locale, 'customersSubtitle')}
          </div>
        </div>

        <div className={`flex items-center gap-2 px-3 h-9 rounded-md border ${t.inputBg}`}>
          <Search className="w-3.5 h-3.5 text-zinc-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr(locale, 'searchBuyerPlaceholder')}
            className="bg-transparent text-xs outline-none w-44"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {segments.map((seg) => (
          <button
            key={seg}
            type="button"
            onClick={() => setSegment(seg)}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              segment === seg
                ? 'bg-[#e11d48] text-white'
                : `${t.surfaceBg} border ${t.border} ${t.textSecondary}`
            }`}
          >
            {trSegment(locale, seg)}
          </button>
        ))}
      </div>

      <div className={`rounded-lg border ${t.border} ${t.surfaceBg} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className={`border-b ${t.border} text-[11px] font-mono ${t.textMuted}`}>
                <th className="py-2.5 px-4">{tr(locale, 'thAccount')}</th>
                <th className="py-2.5 px-3">{tr(locale, 'thSegment')}</th>
                <th className="py-2.5 px-3">{tr(locale, 'thLocation')}</th>
                <th className="py-2.5 px-3 text-right">{tr(locale, 'thOrdersCount')}</th>
                <th className="py-2.5 px-3 text-right">{tr(locale, 'thLifetimeVol')}</th>
                <th className="py-2.5 px-4 text-right">{tr(locale, 'thLastActive')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-xs">
              {filtered.map((c) => (
                <tr key={c.id} className={`${t.rowHover} transition-colors`}>
                  <td className="py-3 px-4">
                    <div className={`font-semibold ${t.textPrimary}`}>{c.company || c.name}</div>
                    {c.company && <div className={`text-[11px] ${t.textMuted}`}>{c.name}</div>}
                  </td>
                  <td className="py-3 px-3 font-mono text-[#facc15]">{trSegment(locale, c.segment)}</td>
                  <td className={`py-3 px-3 ${t.textSecondary}`}>
                    {c.city}, {c.country}
                  </td>
                  <td className={`py-3 px-3 text-right font-mono tabular-nums ${t.textPrimary}`}>
                    {c.ordersCount}
                  </td>
                  <td className={`py-3 px-3 text-right font-mono font-bold tabular-nums ${t.textPrimary}`}>
                    ৳{c.lifetimeSpendBdt.toLocaleString()}
                  </td>
                  <td className={`py-3 px-4 text-right font-mono ${t.textMuted}`}>
                    {c.lastOrderAt}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
