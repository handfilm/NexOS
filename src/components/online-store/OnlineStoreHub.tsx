import React, { useState } from 'react';
import { Check, Eye, Globe, Maximize2, Play, Save, Zap } from 'lucide-react';
import { RAWX_LIVE_DOMAIN } from '../../data/rawxHeavyTheme';
import { useRealDataVault } from '../../engine/realDataVault';
import { tr, trSubView, trTemplateKey } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { OnlineStoreSubView } from '../../types/builder';
import { getShellTokens } from '../layout/themeTokens';
import { AgenticSwarmDeck } from '../ai/AgenticSwarmDeck';
import { RawxLiveActivityWidget } from '../rawx/RawxLiveActivityWidget';
import { LiveTemplateCustomizer } from './LiveTemplateCustomizer';
import { SectionMarketplaceView } from './SectionMarketplaceView';

const SUB_VIEWS: OnlineStoreSubView[] = [
  'Live Customizer',
  'Section Library',
  'Themes',
  'Pages',
  'Preferences',
  'AI Swarm',
];

export const OnlineStoreHub: React.FC = () => {
  const { state, dispatch, resolveMedia } = useBuilderStore();
  const vault = useRealDataVault();
  const locale = state.locale;
  const t = getShellTokens(state.osVisualMode);

  const [seoTitle, setSeoTitle] = useState(state.settings.seoTitle);
  const [seoDesc, setSeoDesc] = useState(state.settings.seoDescription);
  const [pwdLocked, setPwdLocked] = useState(state.settings.passwordProtected);

  const sub = state.onlineStoreSubView;

  return (
    <div className="space-y-3">
      {/* Sub-view & RAWx Heavy Theme Studio Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="px-2.5 py-1.5 rounded-md bg-[#09090e] border border-[#e11d48]/45 text-[11px] font-mono font-bold text-white inline-flex items-center gap-2">
            <Zap className="w-3.5 h-3.5 text-[#facc15]" />
            <span>RAWx HEAVY THEME &amp; LIVE STAGE OS</span>
            <span className="text-[10px] text-[#10b981] font-normal">
              {RAWX_LIVE_DOMAIN.replace('https://', '')} · {vault.stats.productsCount} SKUs
            </span>
          </div>

          <div className={`inline-flex flex-wrap p-0.5 rounded-md border ${t.border} bg-[#09090e]`}>
            {SUB_VIEWS.map((view) => (
              <button
                key={view}
                type="button"
                onClick={() => dispatch({ type: 'SET_ONLINE_STORE_SUBVIEW', payload: view })}
                className={`px-2.5 py-1.5 rounded text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                  sub === view ? 'bg-[#e11d48] text-white' : `${t.textSecondary} ${t.rowHover}`
                }`}
              >
                {view === 'Live Customizer'
                  ? locale === 'bn'
                    ? 'RAWx হেভি স্টুডিও'
                    : 'Heavy Theme Studio'
                  : trSubView(locale, view)}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_SHOPIFY_DRAWER_OPEN', payload: true })}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${t.secondaryBtn}`}
          >
            <Globe className="w-3.5 h-3.5 text-[#10b981]" />
            <span>{locale === 'bn' ? 'Shopify ব্রিজ' : 'Shopify Bridge'}</span>
          </button>

          {sub !== 'Live Customizer' && (
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_ONLINE_STORE_SUBVIEW', payload: 'Live Customizer' })}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${t.primaryBtn}`}
            >
              <Maximize2 className="w-3.5 h-3.5" />
              {tr(locale, 'launchCustomizer')}
            </button>
          )}
        </div>
      </div>

      {/* 1. Full-Screen 3-Pane Heavy Theme Customizer & Live Bridge */}
      {sub === 'Live Customizer' && <LiveTemplateCustomizer />}

      {/* 2. Section Library (Marketplace) */}
      {sub === 'Section Library' && <SectionMarketplaceView />}

      {/* 3. Themes */}
      {sub === 'Themes' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {state.themes.map((thm) => {
            const media = resolveMedia(thm.previewImageId);
            const isLive = thm.status === 'Live';
            return (
              <div
                key={thm.id}
                className={`group rounded-lg border ${
                  isLive ? 'border-[#e11d48]' : t.border
                } ${t.surfaceBg} overflow-hidden flex flex-col justify-between`}
              >
                <div className="relative h-44 bg-black overflow-hidden">
                  <img
                    src={media.url}
                    alt={thm.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <div className="absolute top-2.5 left-2.5 text-[10px] font-mono px-2 py-0.5 rounded bg-black/80 text-white">
                    {isLive ? tr(locale, 'liveBadge') : tr(locale, 'draftBadge')} · {thm.version}
                  </div>
                  <div className="absolute bottom-2.5 left-3 right-3 text-white">
                    <div className="text-sm font-bold truncate">{thm.name}</div>
                    <div className="text-[11px] font-mono text-zinc-300">
                      {thm.author} · {thm.updatedAt}
                    </div>
                  </div>
                </div>

                <div className="p-3 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'SET_ONLINE_STORE_SUBVIEW', payload: 'Live Customizer' })}
                    className={`px-3 py-1.5 rounded text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${t.secondaryBtn}`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {tr(locale, 'customizeBtn')}
                  </button>
                  {!isLive ? (
                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'PUBLISH_THEME', payload: thm.id })}
                      className={`px-3 py-1.5 rounded text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${t.primaryBtn}`}
                    >
                      <Play className="w-3.5 h-3.5" />
                      {tr(locale, 'publishBtn')}
                    </button>
                  ) : (
                    <span className="text-xs font-mono text-[#10b981] inline-flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> {tr(locale, 'liveBadge')}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. Pages */}
      {sub === 'Pages' && (
        <div className={`rounded-lg border ${t.border} ${t.surfaceBg} overflow-hidden`}>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className={`border-b ${t.border} text-[11px] font-mono ${t.textMuted}`}>
                <th className="py-2.5 px-4">{tr(locale, 'thPage')}</th>
                <th className="py-2.5 px-3">{tr(locale, 'thHandle')}</th>
                <th className="py-2.5 px-3">{tr(locale, 'thTemplate')}</th>
                <th className="py-2.5 px-3">{tr(locale, 'thStatus')}</th>
                <th className="py-2.5 px-4 text-right">{tr(locale, 'thEdit')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-xs">
              {state.pages.map((pg) => (
                <tr key={pg.id} className={t.rowHover}>
                  <td className="py-3 px-4">
                    <div className={`font-semibold ${t.textPrimary}`}>{pg.title}</div>
                    <div className={`text-[11px] ${t.textMuted}`}>{pg.summary}</div>
                  </td>
                  <td className={`py-3 px-3 font-mono ${t.textSecondary}`}>{pg.handle}</td>
                  <td className="py-3 px-3 font-mono text-[#facc15]">{trTemplateKey(locale, pg.template)}</td>
                  <td className="py-3 px-3 font-mono text-[#10b981]">{pg.visibility}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        dispatch({ type: 'SET_TEMPLATE_KEY', payload: pg.template });
                        dispatch({ type: 'SET_ONLINE_STORE_SUBVIEW', payload: 'Live Customizer' });
                      }}
                      className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer ${t.secondaryBtn}`}
                    >
                      {tr(locale, 'openBuilderBtn')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 5. Preferences */}
      {sub === 'Preferences' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            dispatch({
              type: 'UPDATE_SETTINGS',
              payload: { seoTitle, seoDescription: seoDesc, passwordProtected: pwdLocked },
            });
          }}
          className={`max-w-2xl p-5 rounded-lg border ${t.border} ${t.surfaceBg} space-y-4 text-xs`}
        >
          <div className={`text-sm font-bold ${t.textPrimary}`}>{tr(locale, 'seoAccessTitle')}</div>
          <div>
            <label className={`block font-mono mb-1 ${t.textMuted}`}>{tr(locale, 'homepageTitleLabel')}</label>
            <input
              type="text"
              value={seoTitle}
              onChange={(e) => setSeoTitle(e.target.value)}
              className={`w-full h-9 px-3 rounded border ${t.inputBg}`}
            />
          </div>
          <div>
            <label className={`block font-mono mb-1 ${t.textMuted}`}>{tr(locale, 'metaDescLabel')}</label>
            <textarea
              rows={3}
              value={seoDesc}
              onChange={(e) => setSeoDesc(e.target.value)}
              className={`w-full p-3 rounded border ${t.inputBg}`}
            />
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={pwdLocked}
              onChange={(e) => setPwdLocked(e.target.checked)}
            />
            <span className={t.textPrimary}>{tr(locale, 'pwdGateLabel')}</span>
          </label>
          <button
            type="submit"
            className={`px-4 py-2 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${t.primaryBtn}`}
          >
            <Save className="w-3.5 h-3.5" />
            {tr(locale, 'savePrefsBtn')}
          </button>
        </form>
      )}

      {/* 6. AI Swarm Control Deck */}
      {sub === 'AI Swarm' && <AgenticSwarmDeck variant="panel" />}

      {/* Live RAWx Cross-Tab Event Bridge */}
      <RawxLiveActivityWidget compact={sub === 'Live Customizer'} maxRows={5} />
    </div>
  );
};
