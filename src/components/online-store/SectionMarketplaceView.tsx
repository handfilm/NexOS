import React, { useMemo, useState } from 'react';
import {
  Eye,
  Layers,
  Maximize2,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { SECTION_CATEGORIES, createSectionInstance } from '../../data/sectionsCatalog';
import {
  tr,
  trCategory,
  trDensity,
  trMotion,
  trSectionName,
  trTemplateKey,
} from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import {
  LayoutDensity,
  MotionPreset,
  SectionCategory,
  SectionDefinition,
  TemplatePageKey,
} from '../../types/builder';
import { getShellTokens } from '../layout/themeTokens';
import { SectionRenderer } from './SectionRenderer';

const DENSITIES: ('All' | LayoutDensity)[] = ['All', 'Compact', 'Balanced', 'Expansive'];
const MOTIONS: ('All' | MotionPreset)[] = ['All', 'Crisp Static', 'Subtle Glide', 'Cinema Reel'];
const TARGET_TEMPLATES: TemplatePageKey[] = ['Home', 'Collection', 'Product', 'Story'];

export const SectionMarketplaceView: React.FC = () => {
  const { state, dispatch, catalog, resolveMedia } = useBuilderStore();
  const locale = state.locale;
  const t = getShellTokens(state.osVisualMode);

  const [categoryFilter, setCategoryFilter] = useState<'all' | SectionCategory>('all');
  const [densityFilter, setDensityFilter] = useState<'All' | LayoutDensity>('All');
  const [motionFilter, setMotionFilter] = useState<'All' | MotionPreset>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewSeed, setPreviewSeed] = useState(1);
  const [modalDef, setModalDef] = useState<SectionDefinition | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.filter((sec) => {
      if (categoryFilter !== 'all' && sec.category !== categoryFilter) return false;
      if (densityFilter !== 'All' && sec.defaultDensity !== densityFilter) return false;
      if (motionFilter !== 'All' && sec.defaultMotion !== motionFilter) return false;
      if (
        q &&
        !sec.name.toLowerCase().includes(q) &&
        !sec.specSummary.toLowerCase().includes(q) &&
        !sec.categoryLabel.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [catalog, categoryFilter, densityFilter, motionFilter, searchQuery]);

  const modalPreviewInstance = useMemo(() => {
    if (!modalDef) return null;
    return createSectionInstance(modalDef, previewSeed * 5);
  }, [modalDef, previewSeed]);

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className={`text-xl font-bold tracking-tight ${t.textPrimary}`}>
            {tr(locale, 'marketplaceTitle')}
          </h1>
          <div className={`text-xs font-mono mt-0.5 ${t.textMuted}`}>
            {filtered.length} / {catalog.length} {tr(locale, 'modularSectionsOf')} {trTemplateKey(locale, state.activeTemplateKey)}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Active Target Template Selector */}
          <div className={`inline-flex items-center p-0.5 rounded-md border ${t.border} ${t.surfaceBg}`}>
            {TARGET_TEMPLATES.map((tpl) => (
              <button
                key={tpl}
                type="button"
                onClick={() => dispatch({ type: 'SET_TEMPLATE_KEY', payload: tpl })}
                className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                  state.activeTemplateKey === tpl
                    ? 'bg-[#e11d48] text-white'
                    : `${t.textSecondary} ${t.rowHover}`
                }`}
              >
                {trTemplateKey(locale, tpl)}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setPreviewSeed((s) => s + 1)}
            title={tr(locale, 'dramaticShuffleTitle')}
            aria-label={tr(locale, 'dramaticShuffleTitle')}
            className={`w-9 h-9 rounded-md border flex items-center justify-center cursor-pointer ${t.secondaryBtn}`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() =>
              dispatch({ type: 'SET_SHELL_MODE', payload: 'Theme & Section Customizer' })
            }
            className={`px-3.5 h-9 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${t.primaryBtn}`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
            {tr(locale, 'openBuilderCount')} ({state.templates[state.activeTemplateKey].length})
          </button>
        </div>
      </div>

      {/* Category + Density + Motion Filters */}
      <div className={`p-3.5 rounded-lg border ${t.border} ${t.surfaceBg} space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {SECTION_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                  categoryFilter === cat.id
                    ? 'bg-[#e11d48] text-white'
                    : `${t.textSecondary} ${t.rowHover}`
                }`}
              >
                {trCategory(locale, cat.id, cat.label)}
              </button>
            ))}
          </div>

          <div className={`flex items-center gap-2 px-3 h-8 rounded-md border ${t.inputBg}`}>
            <Search className="w-3.5 h-3.5 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={tr(locale, 'searchSectionsPlaceholder')}
              className="bg-transparent text-xs outline-none w-36"
            />
          </div>
        </div>

        <div className={`pt-2.5 border-t ${t.border} flex flex-wrap items-center justify-between gap-3 text-xs`}>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`text-[11px] font-mono mr-1 ${t.textMuted}`}>{tr(locale, 'densityLabel')}</span>
            {DENSITIES.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDensityFilter(d)}
                className={`px-2 py-1 rounded text-[11px] font-mono cursor-pointer whitespace-nowrap ${
                  densityFilter === d
                    ? 'bg-[#facc15] text-[#050507] font-bold'
                    : `${t.textSecondary} ${t.rowHover}`
                }`}
              >
                {trDensity(locale, d)}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`text-[11px] font-mono mr-1 ${t.textMuted}`}>{tr(locale, 'motionLabel')}</span>
            {MOTIONS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMotionFilter(m)}
                className={`px-2 py-1 rounded text-[11px] font-mono cursor-pointer whitespace-nowrap ${
                  motionFilter === m
                    ? 'bg-white text-[#050507] font-bold'
                    : `${t.textSecondary} ${t.rowHover}`
                }`}
              >
                {trMotion(locale, m)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Envato-Grade Section Tile Grid */}
      {filtered.length === 0 ? (
        <div className={`p-10 rounded-lg border ${t.border} ${t.surfaceBg} text-center space-y-2`}>
          <div className={`text-sm font-semibold ${t.textPrimary}`}>{tr(locale, 'noSectionsMatch')}</div>
          <button
            type="button"
            onClick={() => {
              setCategoryFilter('all');
              setDensityFilter('All');
              setMotionFilter('All');
              setSearchQuery('');
            }}
            className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${t.secondaryBtn}`}
          >
            {tr(locale, 'resetFiltersBtn')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((def, idx) => {
            const mediaIdx = (idx * 3 + previewSeed) % state.mediaPool.length;
            const heroMedia = resolveMedia(state.mediaPool[mediaIdx].id);
            const activeCountInTarget = state.templates[state.activeTemplateKey].filter(
              (s) => s.type === def.type
            ).length;

            return (
              <article
                key={def.type}
                className={`group rounded-lg border ${t.border} ${t.surfaceBg} overflow-hidden transition-transform duration-150 hover:-translate-y-0.5 hover:border-[#e11d48]/50 flex flex-col justify-between`}
              >
                {/* Visual Stage Thumbnail */}
                <div className="relative h-44 bg-[#050507] overflow-hidden">
                  <img
                    src={heroMedia.url}
                    alt={def.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 opacity-85"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#050507] via-[#050507]/35 to-black/25" />

                  {/* Top-Left Spec Tag */}
                  <div className="absolute top-2.5 left-2.5 text-[10px] font-mono text-[#facc15] bg-black/75 px-2 py-0.5 rounded border border-white/10">
                    {def.aspectHint} · v{def.version}
                  </div>

                  {/* Icon-Only Hover Action Strip */}
                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1 opacity-0 group-hover:opacity-100 translate-y-1 group-hover:translate-y-0 transition-all duration-150">
                    <button
                      type="button"
                      onClick={() => setModalDef(def)}
                      title="Live section preview"
                      aria-label={`Preview ${def.name}`}
                      className="w-8 h-8 rounded bg-black/85 border border-white/20 text-white hover:border-white flex items-center justify-center cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        dispatch({ type: 'ADD_SECTION', payload: { def } });
                      }}
                      title={`Add to ${state.activeTemplateKey}`}
                      aria-label={`Add ${def.name}`}
                      className="w-8 h-8 rounded bg-[#e11d48] text-white hover:bg-[#be123c] flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        dispatch({ type: 'ADD_SECTION', payload: { def } });
                        dispatch({
                          type: 'SET_SHELL_MODE',
                          payload: 'Theme & Section Customizer',
                        });
                      }}
                      title="Insert & open in customizer"
                      aria-label={`Insert and customize ${def.name}`}
                      className="w-8 h-8 rounded bg-[#facc15] text-[#050507] flex items-center justify-center cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Bottom Stage Overlay */}
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2 text-white">
                    <div className="min-w-0">
                      <div className="text-[10px] font-mono text-zinc-300">
                        {trCategory(locale, def.category, def.categoryLabel)}
                      </div>
                      <h3 className="text-sm font-bold truncate">{trSectionName(locale, def.type, def.name)}</h3>
                    </div>
                    {activeCountInTarget > 0 && (
                      <span className="text-[10px] font-mono text-[#10b981] shrink-0">
                        ×{activeCountInTarget} {tr(locale, 'activeTimes')}
                      </span>
                    )}
                  </div>
                </div>

                {/* Compact Spec Bar */}
                <div className="p-3.5 flex items-center justify-between gap-2">
                  <div className={`text-[11px] font-mono truncate ${t.textMuted}`}>
                    {trDensity(locale, def.defaultDensity)} · {trMotion(locale, def.defaultMotion)} · {def.slotsCount} {tr(locale, 'slotsLabel')}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setModalDef(def)}
                      title={trSectionName(locale, def.type, def.name)}
                      aria-label={trSectionName(locale, def.type, def.name)}
                      className={`w-7 h-7 rounded border ${t.border} flex items-center justify-center ${t.textSecondary} hover:text-[#facc15] cursor-pointer`}
                    >
                      <Layers className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'ADD_SECTION', payload: { def } })}
                      title={`${tr(locale, 'addToBtn')} ${trTemplateKey(locale, state.activeTemplateKey)}`}
                      aria-label="Add section"
                      className="w-7 h-7 rounded bg-[#e11d48] text-white flex items-center justify-center cursor-pointer hover:scale-105 transition-transform"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Live Interactive Section Preview Modal */}
      {modalDef && modalPreviewInstance && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setModalDef(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl bg-[#0C0C10] border border-white/15 rounded-xl overflow-hidden text-white shadow-2xl max-h-[90vh] flex flex-col"
          >
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#facc15]" />
                  {trSectionName(locale, modalDef.type, modalDef.name)}
                </div>
                <div className="text-[11px] font-mono text-zinc-400">
                  {trCategory(locale, modalDef.category, modalDef.categoryLabel)} · {trDensity(locale, modalDef.defaultDensity)} · {trMotion(locale, modalDef.defaultMotion)}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewSeed((s) => s + 1)}
                  title={tr(locale, 'dramaticShuffleTitle')}
                  aria-label={tr(locale, 'dramaticShuffleTitle')}
                  className="w-8 h-8 rounded bg-[#14141B] border border-white/15 text-[#facc15] flex items-center justify-center cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    dispatch({ type: 'ADD_SECTION', payload: { def: modalDef } });
                    dispatch({
                      type: 'SET_SHELL_MODE',
                      payload: 'Theme & Section Customizer',
                    });
                    setModalDef(null);
                  }}
                  className="px-3.5 py-1.5 rounded bg-[#e11d48] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {tr(locale, 'addToBtn')} {trTemplateKey(locale, state.activeTemplateKey)}
                </button>
                <button
                  type="button"
                  onClick={() => setModalDef(null)}
                  title="Close"
                  aria-label="Close modal"
                  className="w-8 h-8 rounded bg-[#14141B] border border-white/15 text-zinc-300 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto bg-[#050507]">
              <SectionRenderer
                section={modalPreviewInstance}
                viewport="Desktop"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
