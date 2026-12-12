import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Monitor,
  Plus,
  Redo2,
  RefreshCw,
  Shuffle,
  Smartphone,
  Tablet,
  Trash2,
  Undo2,
  X,
  Zap,
} from 'lucide-react';
import {
  tr,
  trAccentTone,
  trDensity,
  trMotion,
  trSectionName,
  trTemplateKey,
  trViewport,
} from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import {
  LayoutDensity,
  MotionPreset,
  SectionPropsData,
  TemplatePageKey,
  ViewportMode,
} from '../../types/builder';
import { SectionRenderer } from './SectionRenderer';

const TEMPLATE_KEYS: TemplatePageKey[] = ['Home', 'Collection', 'Product', 'Story'];
const VIEWPORTS: { id: ViewportMode; icon: React.ReactNode }[] = [
  { id: 'Desktop', icon: <Monitor className="w-3.5 h-3.5" /> },
  { id: 'Tablet', icon: <Tablet className="w-3.5 h-3.5" /> },
  { id: 'Mobile', icon: <Smartphone className="w-3.5 h-3.5" /> },
];

export const LiveTemplateCustomizer: React.FC = () => {
  const { state, dispatch, catalog, resolveMedia } = useBuilderStore();
  const locale = state.locale;

  const [addDrawerOpen, setAddDrawerOpen] = useState(false);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const activeSections = state.templates[state.activeTemplateKey] || [];
  const selectedSection = useMemo(
    () => activeSections.find((s) => s.id === state.selectedSectionId) || activeSections[0] || null,
    [activeSections, state.selectedSectionId]
  );

  const canvasWidthClass =
    state.viewport === 'Mobile'
      ? 'w-[390px]'
      : state.viewport === 'Tablet'
        ? 'w-[768px]'
        : 'w-full max-w-[1120px]';

  return (
    <div className="flex flex-col h-[calc(100vh-8.5rem)] min-h-[580px] rounded-lg border border-white/10 overflow-hidden bg-[#050507] text-[#F4F4F5]">
      {/* Top Studio Bar */}
      <div className="h-12 shrink-0 bg-[#0C0C10] border-b border-white/10 px-3 flex items-center justify-between gap-2">
        {/* Left: Back + Template Switcher */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_ONLINE_STORE_SUBVIEW', payload: 'Section Library' })}
            title={tr(locale, 'backToLibrary')}
            aria-label={tr(locale, 'backToLibrary')}
            className="w-8 h-8 rounded bg-[#14141B] border border-white/10 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>

          <div className="inline-flex p-0.5 rounded bg-[#050507] border border-white/10">
            {TEMPLATE_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => dispatch({ type: 'SET_TEMPLATE_KEY', payload: key })}
                className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  state.activeTemplateKey === key
                    ? 'bg-[#e11d48] text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {trTemplateKey(locale, key)}
              </button>
            ))}
          </div>
        </div>

        {/* Center: Viewport Switcher */}
        <div className="inline-flex p-0.5 rounded bg-[#050507] border border-white/10">
          {VIEWPORTS.map((vp) => (
            <button
              key={vp.id}
              type="button"
              onClick={() => dispatch({ type: 'SET_VIEWPORT', payload: vp.id })}
              title={trViewport(locale, vp.id)}
              aria-label={`${trViewport(locale, vp.id)}`}
              className={`px-2.5 py-1 rounded text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                state.viewport === vp.id
                  ? 'bg-white text-[#050507]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {vp.icon}
              <span className="hidden sm:inline">{trViewport(locale, vp.id)}</span>
            </button>
          ))}
        </div>

        {/* Right: Undo/Redo + Dramatic Shuffle + JSON */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={state.historyPast.length === 0}
            onClick={() => dispatch({ type: 'UNDO_TEMPLATE' })}
            title="Undo"
            aria-label="Undo"
            className="w-8 h-8 rounded bg-[#14141B] border border-white/10 flex items-center justify-center disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={state.historyFuture.length === 0}
            onClick={() => dispatch({ type: 'REDO_TEMPLATE' })}
            title="Redo"
            aria-label="Redo"
            className="w-8 h-8 rounded bg-[#14141B] border border-white/10 flex items-center justify-center disabled:opacity-35 cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => dispatch({ type: 'SHUFFLE_TEMPLATE_DRAMATIC' })}
            title={tr(locale, 'dramaticShuffleTitle')}
            className="px-3 h-8 rounded bg-[#facc15] text-[#050507] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{tr(locale, 'shuffleBtn')}</span>
          </button>

          <button
            type="button"
            onClick={() => dispatch({ type: 'TOGGLE_SWARM_DOCK' })}
            title={tr(locale, 'swarmDockToggleTitle')}
            aria-label={tr(locale, 'swarmDockToggleTitle')}
            className={`w-8 h-8 rounded border flex items-center justify-center cursor-pointer ${
              state.swarmDockOpen || state.swarm.running
                ? 'bg-[#e11d48] border-[#e11d48] text-white'
                : 'bg-[#14141B] border-white/15 text-[#facc15] hover:border-[#facc15]/50'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_JSON_DRAWER_OPEN', payload: true })}
            title={tr(locale, 'jsonSchemaTitle')}
            aria-label={tr(locale, 'jsonSchemaTitle')}
            className="w-8 h-8 rounded bg-[#14141B] border border-white/15 text-zinc-200 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Split-Pane Body */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left: Section Stack Tree */}
        <aside className="w-64 shrink-0 bg-[#0C0C10] border-r border-white/10 flex flex-col">
          <div className="p-3 border-b border-white/10 flex items-center justify-between">
            <span className="text-[11px] font-mono text-zinc-400 uppercase">
              {trTemplateKey(locale, state.activeTemplateKey)} ({activeSections.length})
            </span>
            <button
              type="button"
              onClick={() => setAddDrawerOpen((v) => !v)}
              title="Add section"
              aria-label="Add section"
              className="w-7 h-7 rounded bg-[#e11d48] text-white flex items-center justify-center cursor-pointer"
            >
              {addDrawerOpen ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Quick Add Drawer */}
          {addDrawerOpen && (
            <div className="p-2 border-b border-white/10 bg-[#050507] max-h-64 overflow-y-auto space-y-1">
              {catalog.map((def) => (
                <button
                  key={def.type}
                  type="button"
                  onClick={() => {
                    dispatch({ type: 'ADD_SECTION', payload: { def } });
                    setAddDrawerOpen(false);
                  }}
                  className="w-full px-2.5 py-1.5 rounded text-left text-xs hover:bg-[#14141B] flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="truncate text-zinc-200">{trSectionName(locale, def.type, def.name)}</span>
                  <Plus className="w-3 h-3 text-[#facc15] shrink-0" />
                </button>
              ))}
            </div>
          )}

          {/* Reorderable Stack */}
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {activeSections.map((sec, idx) => {
              const isSelected = selectedSection?.id === sec.id;
              return (
                <div
                  key={sec.id}
                  draggable
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIdx !== null && dragIdx !== idx) {
                      dispatch({
                        type: 'REORDER_SECTIONS',
                        payload: { fromIndex: dragIdx, toIndex: idx },
                      });
                    }
                    setDragIdx(null);
                  }}
                  onClick={() => dispatch({ type: 'SELECT_SECTION', payload: sec.id })}
                  className={`group px-2 py-2 rounded-md border text-xs flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#14141B] border-[#e11d48] text-white'
                      : 'bg-transparent border-transparent hover:bg-white/5 text-zinc-300'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <GripVertical className="w-3 h-3 text-zinc-600 shrink-0" />
                    <span className={`truncate ${!sec.visible ? 'opacity-40 line-through' : ''}`}>
                      {trSectionName(locale, sec.type, sec.name)}
                    </span>
                  </div>

                  {/* Icon-only hover tools */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center gap-0.5 opacity-60 group-hover:opacity-100 shrink-0"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        dispatch({ type: 'MOVE_SECTION', payload: { id: sec.id, direction: -1 } })
                      }
                      title="Move up"
                      aria-label="Move section up"
                      className="p-0.5 text-zinc-400 hover:text-white cursor-pointer"
                    >
                      <ChevronUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        dispatch({ type: 'MOVE_SECTION', payload: { id: sec.id, direction: 1 } })
                      }
                      title="Move down"
                      aria-label="Move section down"
                      className="p-0.5 text-zinc-400 hover:text-white cursor-pointer"
                    >
                      <ChevronDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        dispatch({ type: 'TOGGLE_SECTION_VISIBILITY', payload: sec.id })
                      }
                      title={sec.visible ? 'Hide section' : 'Show section'}
                      aria-label="Toggle visibility"
                      className="p-0.5 text-zinc-400 hover:text-[#facc15] cursor-pointer"
                    >
                      {sec.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Center: Live Storefront Canvas */}
        <main className="flex-1 min-w-0 overflow-y-auto bg-[#09090D] p-4 sm:p-6 flex justify-center">
          <div
            className={`${canvasWidthClass} h-fit bg-[#050507] border border-white/15 rounded-lg overflow-hidden shadow-2xl transition-all duration-300`}
          >
            {/* Preview Top Chrome */}
            <div className="px-4 py-2 bg-[#0C0C10] border-b border-white/10 flex items-center justify-between text-[11px] font-mono text-zinc-400">
              <span>HANDS &amp; HEAD · {trTemplateKey(locale, state.activeTemplateKey)}</span>
              <span>{trViewport(locale, state.viewport)} · {state.activeBranch}</span>
            </div>

            {activeSections.filter((s) => s.visible).length === 0 ? (
              <div className="p-16 text-center space-y-3">
                <div className="text-sm font-semibold text-zinc-300">
                  {tr(locale, 'noVisibleSections')} {trTemplateKey(locale, state.activeTemplateKey)}
                </div>
                <button
                  type="button"
                  onClick={() => setAddDrawerOpen(true)}
                  className="px-3.5 py-2 rounded bg-[#e11d48] text-white text-xs font-bold cursor-pointer"
                >
                  {tr(locale, 'addFirstSectionBtn')}
                </button>
              </div>
            ) : (
              activeSections
                .filter((s) => s.visible)
                .map((sec) => (
                  <SectionRenderer
                    key={sec.id}
                    section={sec}
                    viewport={state.viewport}
                    selected={selectedSection?.id === sec.id}
                    interactiveControls
                    onSelect={() => dispatch({ type: 'SELECT_SECTION', payload: sec.id })}
                    onShuffleSection={() =>
                      dispatch({ type: 'SHUFFLE_SECTION_MEDIA', payload: sec.id })
                    }
                  />
                ))
            )}
          </div>
        </main>

        {/* Right: Section Inspector */}
        <aside className="hidden lg:flex w-72 shrink-0 bg-[#0C0C10] border-l border-white/10 flex-col overflow-y-auto">
          {!selectedSection ? (
            <div className="p-5 text-xs text-zinc-500">{tr(locale, 'selectToConfig')}</div>
          ) : (
            <div className="p-4 space-y-5 text-xs">
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-white/10">
                <div className="min-w-0">
                  <div className="text-[10px] font-mono text-[#facc15] uppercase">
                    {selectedSection.type}
                  </div>
                  <div className="text-sm font-bold truncate mt-0.5">
                    {trSectionName(locale, selectedSection.type, selectedSection.name)}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      dispatch({ type: 'DUPLICATE_SECTION', payload: selectedSection.id })
                    }
                    title="Duplicate section"
                    aria-label="Duplicate section"
                    className="w-7 h-7 rounded bg-[#14141B] border border-white/10 flex items-center justify-center hover:text-white cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      dispatch({ type: 'REMOVE_SECTION', payload: selectedSection.id })
                    }
                    title="Remove section"
                    aria-label="Remove section"
                    className="w-7 h-7 rounded bg-[#14141B] border border-white/10 text-[#e11d48] flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Copy Fields */}
              <div className="space-y-3">
                <div>
                  <label className="block font-mono text-[10px] text-zinc-400 mb-1">{tr(locale, 'eyebrowField')}</label>
                  <input
                    type="text"
                    value={selectedSection.props.eyebrow}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_SECTION_PROPS',
                        payload: { id: selectedSection.id, patch: { eyebrow: e.target.value } },
                      })
                    }
                    className="w-full h-8 px-2.5 rounded bg-[#14141B] border border-white/15 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-zinc-400 mb-1">{tr(locale, 'headingField')}</label>
                  <input
                    type="text"
                    value={selectedSection.props.heading}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_SECTION_PROPS',
                        payload: { id: selectedSection.id, patch: { heading: e.target.value } },
                      })
                    }
                    className="w-full h-8 px-2.5 rounded bg-[#14141B] border border-white/15 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-zinc-400 mb-1">{tr(locale, 'subheadingField')}</label>
                  <textarea
                    rows={2}
                    value={selectedSection.props.subheading}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_SECTION_PROPS',
                        payload: { id: selectedSection.id, patch: { subheading: e.target.value } },
                      })
                    }
                    className="w-full p-2.5 rounded bg-[#14141B] border border-white/15 text-xs text-white resize-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-zinc-400 mb-1">{tr(locale, 'actionLabelField')}</label>
                  <input
                    type="text"
                    value={selectedSection.props.ctaLabel}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_SECTION_PROPS',
                        payload: { id: selectedSection.id, patch: { ctaLabel: e.target.value } },
                      })
                    }
                    className="w-full h-8 px-2.5 rounded bg-[#14141B] border border-white/15 text-xs text-white"
                  />
                </div>
              </div>

              {/* Density & Motion */}
              <div className="space-y-3 pt-2 border-t border-white/10">
                <div>
                  <label className="block font-mono text-[10px] text-zinc-400 mb-1">{tr(locale, 'layoutDensityField')}</label>
                  <div className="grid grid-cols-3 gap-1">
                    {(['Compact', 'Balanced', 'Expansive'] as LayoutDensity[]).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() =>
                          dispatch({
                            type: 'UPDATE_SECTION_META',
                            payload: { id: selectedSection.id, density: d },
                          })
                        }
                        className={`py-1.5 rounded text-[11px] font-semibold cursor-pointer ${
                          selectedSection.density === d
                            ? 'bg-[#e11d48] text-white'
                            : 'bg-[#14141B] text-zinc-400'
                        }`}
                      >
                        {trDensity(locale, d)}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-mono text-[10px] text-zinc-400 mb-1">{tr(locale, 'motionPresetField')}</label>
                  <select
                    value={selectedSection.motionPreset}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_SECTION_META',
                        payload: {
                          id: selectedSection.id,
                          motionPreset: e.target.value as MotionPreset,
                        },
                      })
                    }
                    className="w-full h-8 px-2.5 rounded bg-[#14141B] border border-white/15 text-xs text-white"
                  >
                    <option value="Crisp Static">{trMotion(locale, 'Crisp Static')}</option>
                    <option value="Subtle Glide">{trMotion(locale, 'Subtle Glide')}</option>
                    <option value="Cinema Reel">{trMotion(locale, 'Cinema Reel')}</option>
                  </select>
                </div>

                <div>
                  <label className="block font-mono text-[10px] text-zinc-400 mb-1">{tr(locale, 'accentToneField')}</label>
                  <div className="grid grid-cols-4 gap-1">
                    {(['crimson', 'gold', 'obsidian', 'chalk'] as SectionPropsData['accentTone'][]).map(
                      (tone) => (
                        <button
                          key={tone}
                          type="button"
                          onClick={() =>
                            dispatch({
                              type: 'UPDATE_SECTION_PROPS',
                              payload: { id: selectedSection.id, patch: { accentTone: tone } },
                            })
                          }
                          className={`py-1.5 rounded text-[10px] font-mono capitalize cursor-pointer border ${
                            selectedSection.props.accentTone === tone
                              ? 'border-[#facc15] bg-[#14141B] text-[#facc15]'
                              : 'border-white/10 bg-[#050507] text-zinc-400'
                          }`}
                        >
                          {trAccentTone(locale, tone)}
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>

              {/* Media Slots with Non-Repeating Shuffler */}
              <div className="space-y-2.5 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] text-zinc-400 uppercase">{tr(locale, 'mediaSlotsField')}</span>
                  <button
                    type="button"
                    onClick={() =>
                      dispatch({ type: 'SHUFFLE_SECTION_MEDIA', payload: selectedSection.id })
                    }
                    title={tr(locale, 'dramaticShuffleTitle')}
                    className="text-[11px] font-mono text-[#facc15] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" /> {tr(locale, 'shuffleBtn')}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {selectedSection.media.galleryIds.slice(0, 4).map((mId, slotIdx) => {
                    const m = resolveMedia(mId);
                    return (
                      <button
                        key={`${mId}-${slotIdx}`}
                        type="button"
                        onClick={() =>
                          dispatch({
                            type: 'CYCLE_SECTION_SLOT',
                            payload: { id: selectedSection.id, slotIndex: slotIdx },
                          })
                        }
                        title={`Cycle slot ${slotIdx + 1}: ${m.title}`}
                        className="group/slot relative aspect-[4/3] rounded overflow-hidden border border-white/15 bg-black cursor-pointer"
                      >
                        <img
                          src={m.url}
                          alt={m.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover/slot:opacity-100 flex items-center justify-center transition-opacity">
                          <RefreshCw className="w-4 h-4 text-[#facc15]" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
