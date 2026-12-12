import React from 'react';
import { Archive, Code2, RotateCcw, Shuffle } from 'lucide-react';
import { tr } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { HomeDashboardPanel } from '../panels/HomeDashboardPanel';

/**
 * ClassicWorkspace (▣ Classic OS)
 * Preserves ALL existing Classic engines intact:
 * Command KPIs, Section Marketplace, Live Customizer, Distant-Step Reel Shuffler (+1/+200/+30),
 * Snapshot Vault, and JSON Pack Exporter.
 */
export const ClassicWorkspace: React.FC = () => {
  const { state, dispatch } = useBuilderStore();
  const locale = state.locale;

  return (
    <div className="space-y-5">
      {/* Classic Engine Quick Strip: Snapshot Vault + Distant Shuffler + JSON Pack */}
      <div className="rounded-lg bg-[#09090e] border border-white/10 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="px-2 py-0.5 rounded bg-[#101018] border border-[#facc15]/40 text-[10px] font-mono font-bold text-[#facc15]">
            ▣ CLASSIC OS
          </span>
          <span className="text-xs font-bold text-white truncate">
            {locale === 'bn'
              ? 'ক্লাসিক ইঞ্জিন ভল্ট · ডিস্ট্যান্ট শাফল (+১/+২০০/+৩০)'
              : 'Snapshot Vault · Distant Shuffler (+1/+200/+30) · JSON Pack'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => dispatch({ type: 'SHUFFLE_TEMPLATE_DRAMATIC' })}
            className="h-8 px-3 rounded bg-[#101018] hover:bg-white/10 border border-white/15 text-xs font-mono text-[#facc15] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>{tr(locale, 'shuffleBtn')}</span>
          </button>

          <button
            type="button"
            onClick={() => dispatch({ type: 'SAVE_SNAPSHOT' })}
            className="h-8 px-3 rounded bg-[#101018] hover:bg-white/10 border border-white/15 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Archive className="w-3.5 h-3.5 text-[#10b981]" />
            <span>{locale === 'bn' ? 'স্ন্যাপশট সংরক্ষণ' : 'Save Snapshot'}</span>
          </button>

          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_JSON_DRAWER_OPEN', payload: true })}
            className="h-8 px-3 rounded bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>JSON Pack</span>
          </button>
        </div>
      </div>

      {/* Snapshot Vault Strip */}
      {state.snapshots.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {state.snapshots.slice(0, 4).map((snap) => (
            <div
              key={snap.id}
              className="p-3 rounded-lg bg-[#09090e] border border-white/10 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">{snap.label}</div>
                <div className="text-[10px] font-mono text-zinc-500 tabular-nums truncate">
                  {snap.sectionCount} sections · {snap.createdAt}
                </div>
              </div>
              <button
                type="button"
                onClick={() => dispatch({ type: 'RESTORE_SNAPSHOT', payload: snap.id })}
                title={locale === 'bn' ? 'পুনরুদ্ধার করুন' : 'Restore Snapshot'}
                aria-label="Restore snapshot"
                className="w-7 h-7 rounded bg-[#101018] border border-white/10 text-zinc-300 hover:text-[#facc15] flex items-center justify-center cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Existing Classic Command Dashboard */}
      <HomeDashboardPanel />
    </div>
  );
};
