import React, { useState } from 'react';
import { Briefcase, Globe, Minus, Plus, Power } from 'lucide-react';
import { tr } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { getShellTokens } from '../layout/themeTokens';
import { B2bBuyerPortalPanel } from '../suppliers/B2bBuyerPortalPanel';

export const MarketsPanel: React.FC = () => {
  const { state, dispatch } = useBuilderStore();
  const locale = state.locale;
  const bn = locale === 'bn';
  const t = getShellTokens(state.osVisualMode);
  const [showB2bPortal, setShowB2bPortal] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className={`text-xl font-bold tracking-tight ${t.textPrimary}`}>{tr(locale, 'marketsTitle')}</h1>
          <div className={`text-xs font-mono mt-0.5 ${t.textMuted}`}>
            {tr(locale, 'marketsSubtitle')}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowB2bPortal((v) => !v)}
          className={`h-9 px-3.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer border ${
            showB2bPortal
              ? 'bg-[#e11d48] border-[#e11d48] text-white'
              : 'bg-[#08080e] border-white/[0.12] text-zinc-200 hover:border-white/30'
          }`}
        >
          <Briefcase className="w-3.5 h-3.5 text-[#facc15]" />
          <span>
            {showB2bPortal
              ? bn
                ? 'মার্কেট ওভারভিউ দেখুন'
                : 'Hide B2B RFQ Portal'
              : bn
              ? 'B2B বায়ার পোর্টাল ও অটো RFQ খুলুন'
              : 'Open B2B Buyer Portal & Auto RFQ'}
          </span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {state.markets.map((mkt) => (
          <div
            key={mkt.id}
            className={`p-4 rounded-lg border ${t.border} ${t.surfaceBg} flex flex-col justify-between gap-4`}
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Globe className="w-4 h-4 text-[#facc15] shrink-0" />
                  <span className={`text-sm font-bold truncate ${t.textPrimary}`}>{mkt.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    dispatch({
                      type: 'UPDATE_MARKET',
                      payload: { id: mkt.id, enabled: !mkt.enabled },
                    })
                  }
                  title={mkt.enabled ? 'Disable market' : 'Enable market'}
                  aria-label="Toggle market"
                  className={`w-7 h-7 rounded border flex items-center justify-center cursor-pointer transition-colors ${
                    mkt.enabled
                      ? 'bg-[#10b981]/15 border-[#10b981]/40 text-[#10b981]'
                      : `${t.border} ${t.textMuted}`
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className={`text-[11px] font-mono ${t.textMuted}`}>
                {mkt.currency} · {mkt.dutiesMode} · {mkt.complianceStandard}
              </div>
            </div>

            <div className={`pt-3 border-t ${t.border} space-y-2.5 text-xs font-mono`}>
              <div className="flex items-center justify-between">
                <span className={t.textSecondary}>{tr(locale, 'activeCatalogLabel')}</span>
                <span className={`font-bold tabular-nums ${t.textPrimary}`}>
                  {mkt.activeSkus} {tr(locale, 'skusCountSuffix')}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className={t.textSecondary}>{tr(locale, 'priceMarkupLabel')}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      dispatch({
                        type: 'UPDATE_MARKET',
                        payload: { id: mkt.id, markupPct: Math.max(0, mkt.markupPct - 2) },
                      })
                    }
                    title="Decrease markup 2%"
                    aria-label="Decrease markup"
                    className={`w-6 h-6 rounded border ${t.border} flex items-center justify-center cursor-pointer`}
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="font-bold tabular-nums text-[#facc15] w-10 text-center">
                    +{mkt.markupPct}%
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      dispatch({
                        type: 'UPDATE_MARKET',
                        payload: { id: mkt.id, markupPct: mkt.markupPct + 2 },
                      })
                    }
                    title="Increase markup 2%"
                    aria-label="Increase markup"
                    className={`w-6 h-6 rounded border ${t.border} flex items-center justify-center cursor-pointer`}
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {showB2bPortal && <B2bBuyerPortalPanel />}
    </div>
  );
};
