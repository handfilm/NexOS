import React, { useState } from 'react';
import { Maximize2, Play, Shuffle, X } from 'lucide-react';
import { tr } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { MediaAssetItem } from '../../types/builder';
import { getShellTokens } from '../layout/themeTokens';

export const ContentPanel: React.FC = () => {
  const { state, dispatch } = useBuilderStore();
  const locale = state.locale;
  const t = getShellTokens(state.osVisualMode);
  const [kindFilter, setKindFilter] = useState<'all' | MediaAssetItem['kind']>('all');
  const [inspectMedia, setInspectMedia] = useState<MediaAssetItem | null>(null);

  const kinds: { id: 'all' | MediaAssetItem['kind']; label: string }[] = [
    { id: 'all', label: tr(locale, 'mediaAll') },
    { id: 'reel', label: tr(locale, 'mediaReels') },
    { id: 'editorial', label: tr(locale, 'mediaLookbooks') },
    { id: 'product', label: tr(locale, 'mediaProducts') },
    { id: 'hardware', label: tr(locale, 'mediaHardware') },
  ];

  const filtered = state.mediaPool.filter((m) => kindFilter === 'all' || m.kind === kindFilter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className={`text-xl font-bold tracking-tight ${t.textPrimary}`}>{tr(locale, 'contentTitle')}</h1>
          <div className={`text-xs font-mono mt-0.5 ${t.textMuted}`}>
            {filtered.length} {tr(locale, 'contentSubtitle')}
          </div>
        </div>

        <button
          type="button"
          onClick={() => dispatch({ type: 'SHUFFLE_TEMPLATE_DRAMATIC' })}
          className={`px-3.5 py-2 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${t.primaryBtn}`}
        >
          <Shuffle className="w-3.5 h-3.5" />
          {tr(locale, 'shuffleMediaBtn')}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {kinds.map((k) => (
          <button
            key={k.id}
            type="button"
            onClick={() => setKindFilter(k.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
              kindFilter === k.id
                ? 'bg-[#e11d48] text-white'
                : `${t.surfaceBg} border ${t.border} ${t.textSecondary}`
            }`}
          >
            {k.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {filtered.map((item) => (
          <div
            key={item.id}
            className={`group rounded-lg border ${t.border} ${t.surfaceBg} overflow-hidden transition-transform duration-150 hover:-translate-y-0.5`}
          >
            <div className="relative aspect-[4/3] bg-black overflow-hidden">
              <img
                src={item.url}
                alt={item.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
              <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  type="button"
                  onClick={() => setInspectMedia(item)}
                  title="Inspect frame"
                  aria-label="Inspect frame"
                  className="w-7 h-7 rounded bg-black/80 border border-white/20 text-white flex items-center justify-center cursor-pointer"
                >
                  {item.kind === 'reel' ? <Play className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>
              </div>
              <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[10px] font-mono text-white">
                <span className="text-[#facc15] font-bold">{item.brand}</span>
                <span>{item.aspect}</span>
              </div>
            </div>

            <div className="p-3">
              <div className={`text-xs font-semibold truncate ${t.textPrimary}`}>{item.title}</div>
              <div className={`text-[11px] font-mono mt-0.5 ${t.textMuted}`}>
                {item.specTag} {item.durationSec ? `· ${item.durationSec}s` : ''}
              </div>
            </div>
          </div>
        ))}
      </div>

      {inspectMedia && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setInspectMedia(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-2xl w-full bg-[#0C0C10] border border-white/15 rounded-xl overflow-hidden text-white"
          >
            <div className="relative bg-black max-h-[65vh] overflow-hidden flex items-center justify-center">
              <img
                src={inspectMedia.url}
                alt={inspectMedia.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain max-h-[65vh]"
              />
              <button
                type="button"
                onClick={() => setInspectMedia(null)}
                title="Close"
                aria-label="Close frame"
                className="absolute top-3 right-3 w-8 h-8 rounded bg-black/80 border border-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 flex items-center justify-between">
              <div>
                <div className="text-sm font-bold">{inspectMedia.title}</div>
                <div className="text-xs font-mono text-zinc-400 mt-0.5">
                  {inspectMedia.brand} · {inspectMedia.specTag} · {inspectMedia.aspect}
                </div>
              </div>
              <span className="text-xs font-mono text-[#facc15]">{inspectMedia.id}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
