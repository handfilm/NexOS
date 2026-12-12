import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  GitCompare,
  Globe,
  GripVertical,
  Monitor,
  Palette,
  Plus,
  Redo2,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Shuffle,
  Sliders,
  Smartphone,
  Trash2,
  Tv,
  Undo2,
  Upload,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_RAWX_TOKENS,
  RAWX_18_STAGES,
  RAWX_ACTIVE_SCHEMA_STORAGE_KEY,
  RAWX_LIVE_DOMAIN,
  RAWX_MOOD_PRESETS,
  RawxCanvasSourceMode,
  RawxStudioTab,
  RawxViewportPreset,
  buildLiquidThemePreview,
  buildRawxHeavyPackPayload,
  computeSnapshotDiff,
} from '../../data/rawxHeavyTheme';
import { RAWX_HEAVY_SECTION_TYPES } from '../../data/sectionsCatalog';
import { useRealDataVault } from '../../engine/realDataVault';
import {
  trAccentTone,
  trDensity,
  trMotion,
  trSectionName,
  trTemplateKey,
} from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import {
  LayoutDensity,
  MotionPreset,
  RawxSliderMode,
  SectionInstance,
  SectionPropsData,
  TemplatePageKey,
  ViewportMode,
} from '../../types/builder';
import { SectionRenderer } from './SectionRenderer';

const STUDIO_TABS: { id: RawxStudioTab; label: string }[] = [
  { id: 'LIVE_CANVAS', label: 'LIVE CANVAS' },
  { id: 'HEAVY_SECTIONS', label: 'HEAVY SECTIONS' },
  { id: 'LIVING_AUTOPILOT', label: 'LIVING AUTOPILOT' },
  { id: 'THEME_PACKS_CODE', label: 'THEME PACKS & CODE' },
];

const VIEWPORT_PRESETS: {
  id: RawxViewportPreset;
  label: string;
  widthPx: number;
  rendererViewport: ViewportMode;
  icon: React.ReactNode;
}[] = [
  {
    id: 'desktop_1440',
    label: 'Desktop (1440px)',
    widthPx: 1440,
    rendererViewport: 'Desktop',
    icon: <Monitor className="w-3.5 h-3.5" />,
  },
  {
    id: 'mobile_390',
    label: 'Mobile (390px)',
    widthPx: 390,
    rendererViewport: 'Mobile',
    icon: <Smartphone className="w-3.5 h-3.5" />,
  },
  {
    id: 'studio_4k_2560',
    label: '4K Studio Monitor (2560px)',
    widthPx: 2560,
    rendererViewport: 'Desktop',
    icon: <Tv className="w-3.5 h-3.5" />,
  },
];

const TEMPLATE_KEYS: TemplatePageKey[] = ['Home', 'Collection', 'Product', 'Story'];

export const HeavyThemeStudio: React.FC = () => {
  const { state, dispatch, catalog, resolveMedia, importJsonString } = useBuilderStore();
  const vault = useRealDataVault();
  const locale = state.locale;

  const [studioTab, setStudioTab] = useState<RawxStudioTab>('LIVE_CANVAS');
  const [canvasSource, setCanvasSource] = useState<RawxCanvasSourceMode>('editable_json');
  const [viewportPreset, setViewportPreset] = useState<RawxViewportPreset>('desktop_1440');
  const [zoomPct, setZoomPct] = useState<number>(75);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [skuSearch, setSkuSearch] = useState('');
  const [snapshotName, setSnapshotName] = useState('');
  const [compareSnapId, setCompareSnapId] = useState<string>(state.snapshots[0]?.id || '');
  const [codeFormat, setCodeFormat] = useState<'json' | 'liquid'>('json');
  const [codeDraft, setCodeDraft] = useState('');
  const [codeValidationError, setCodeValidationError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [showAllCatalog, setShowAllCatalog] = useState(false);

  const activeSections = state.templates[state.activeTemplateKey] || [];
  const selectedSection = useMemo(
    () => activeSections.find((s) => s.id === state.selectedSectionId) || activeSections[0] || null,
    [activeSections, state.selectedSectionId]
  );

  const activeStage = useMemo(
    () => RAWX_18_STAGES.find((st) => st.id === state.rawxActiveStageId) || RAWX_18_STAGES[0],
    [state.rawxActiveStageId]
  );

  const activeViewportDef =
    VIEWPORT_PRESETS.find((vp) => vp.id === viewportPreset) || VIEWPORT_PRESETS[0];

  const heavyCatalogDefs = useMemo(
    () =>
      catalog.filter((d) =>
        (RAWX_HEAVY_SECTION_TYPES as readonly string[]).includes(d.type)
      ),
    [catalog]
  );

  const standardCatalogDefs = useMemo(
    () =>
      catalog.filter(
        (d) => !(RAWX_HEAVY_SECTION_TYPES as readonly string[]).includes(d.type)
      ),
    [catalog]
  );

  const livePackPayload = useMemo(
    () =>
      buildRawxHeavyPackPayload({
        activeStageId: state.rawxActiveStageId,
        activeTemplateKey: state.activeTemplateKey,
        moodId: state.rawxMoodId,
        designTokens: state.rawxDesignTokens,
        shuffleIteration: state.shuffleIteration,
        templates: state.templates,
      }),
    [
      state.rawxActiveStageId,
      state.activeTemplateKey,
      state.rawxMoodId,
      state.rawxDesignTokens,
      state.shuffleIteration,
      state.templates,
    ]
  );

  const liquidPreview = useMemo(
    () =>
      buildLiquidThemePreview({
        templateKey: state.activeTemplateKey,
        sections: activeSections,
        tokens: state.rawxDesignTokens,
        moodId: state.rawxMoodId,
      }),
    [state.activeTemplateKey, activeSections, state.rawxDesignTokens, state.rawxMoodId]
  );

  useEffect(() => {
    setCodeDraft(JSON.stringify(livePackPayload, null, 2));
    setCodeValidationError(null);
  }, [livePackPayload]);

  useEffect(() => {
    if (!compareSnapId && state.snapshots.length > 0) {
      setCompareSnapId(state.snapshots[0].id);
    }
  }, [state.snapshots, compareSnapId]);

  const snapshotDiff = useMemo(() => {
    const targetSnap =
      state.snapshots.find((s) => s.id === compareSnapId) || state.snapshots[0];
    if (!targetSnap) return null;
    return {
      snapshot: targetSnap,
      diff: computeSnapshotDiff(
        targetSnap.templates,
        state.templates,
        state.activeTemplateKey
      ),
    };
  }, [state.snapshots, compareSnapId, state.templates, state.activeTemplateKey]);

  const handleExportHeavyPack = () => {
    const json = JSON.stringify(livePackPayload, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'RAWX_HEAVY_THEME_OS.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    dispatch({
      type: 'SET_TOAST',
      payload: 'Exported RAWX_HEAVY_THEME_OS.json (Tokens + 18-Stage Pack + Bound SKUs)',
    });
  };

  const handleApplyCodeEditor = () => {
    try {
      const parsed = JSON.parse(codeDraft);
      if (parsed?.designTokens) {
        dispatch({ type: 'UPDATE_RAWX_TOKENS', payload: parsed.designTokens });
      }
      if (parsed?.moodId) {
        const validMood = RAWX_MOOD_PRESETS.some((m) => m.id === parsed.moodId);
        if (validMood) {
          dispatch({ type: 'APPLY_RAWX_MOOD', payload: parsed.moodId });
        }
      }
      const res = importJsonString(codeDraft);
      if (!res.ok) {
        setCodeValidationError(res.error || 'Schema validation failed');
        return;
      }
      setCodeValidationError(null);
      dispatch({ type: 'SET_TOAST', payload: 'Raw JSON validated & synced to live canvas' });
    } catch (err) {
      setCodeValidationError(
        err instanceof Error ? err.message : 'Invalid JSON syntax'
      );
    }
  };

  const filteredSkus = useMemo(() => {
    const q = skuSearch.trim().toLowerCase();
    if (!q) return vault.products.slice(0, 18);
    return vault.products
      .filter(
        (p) =>
          p.sku.toLowerCase().includes(q) ||
          p.title.toLowerCase().includes(q) ||
          p.collection.toLowerCase().includes(q)
      )
      .slice(0, 24);
  }, [vault.products, skuSearch]);

  const toggleBoundSku = (section: SectionInstance, sku: string) => {
    const current = section.props.boundSkuCodes || [];
    const next = current.includes(sku)
      ? current.filter((s) => s !== sku)
      : [...current, sku];
    dispatch({
      type: 'UPDATE_SECTION_PROPS',
      payload: { id: section.id, patch: { boundSkuCodes: next } },
    });
  };

  const tokens = state.rawxDesignTokens;
  const effectiveScale = zoomPct / 100;

  return (
    <div className="flex flex-col h-[calc(100vh-8.25rem)] min-h-[620px] rounded-lg border border-white/10 overflow-hidden bg-[#050507] text-[#F4F4F5]">
      {/* Studio Primary Top Bar */}
      <div className="min-h-12 shrink-0 bg-[#09090e] border-b border-white/10 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
        {/* Left: 4 Primary Studio Sub-Tabs */}
        <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-md bg-[#050507] border border-white/10">
          {STUDIO_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStudioTab(tab.id)}
              className={`px-2.5 py-1.5 rounded text-[11px] font-mono font-bold tracking-wide cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                studioTab === tab.id
                  ? 'bg-[#e11d48] text-white'
                  : 'text-zinc-400 hover:text-white hover:bg-white/5'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Center: Template Key + Viewport Selector */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 rounded bg-[#050507] border border-white/10">
            {TEMPLATE_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => dispatch({ type: 'SET_TEMPLATE_KEY', payload: key })}
                className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  state.activeTemplateKey === key
                    ? 'bg-[#facc15] text-[#050507] font-bold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {trTemplateKey(locale, key)}
              </button>
            ))}
          </div>

          <div className="inline-flex p-0.5 rounded bg-[#050507] border border-white/10">
            {VIEWPORT_PRESETS.map((vp) => (
              <button
                key={vp.id}
                type="button"
                onClick={() => {
                  setViewportPreset(vp.id);
                  dispatch({ type: 'SET_VIEWPORT', payload: vp.rendererViewport });
                  if (vp.id === 'mobile_390') setZoomPct(100);
                  if (vp.id === 'desktop_1440') setZoomPct(75);
                  if (vp.id === 'studio_4k_2560') setZoomPct(50);
                }}
                title={vp.label}
                className={`px-2 py-1 rounded text-[11px] font-mono inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                  viewportPreset === vp.id
                    ? 'bg-white text-[#050507] font-bold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {vp.icon}
                <span className="hidden xl:inline">{vp.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Undo/Redo + Shuffle + Publish Live + Export Heavy Pack */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={state.historyPast.length === 0}
            onClick={() => dispatch({ type: 'UNDO_TEMPLATE' })}
            title="Undo"
            className="w-8 h-8 rounded bg-[#101018] border border-white/10 flex items-center justify-center disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={state.historyFuture.length === 0}
            onClick={() => dispatch({ type: 'REDO_TEMPLATE' })}
            title="Redo"
            className="w-8 h-8 rounded bg-[#101018] border border-white/10 flex items-center justify-center disabled:opacity-35 cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => dispatch({ type: 'SHUFFLE_TEMPLATE_DRAMATIC' })}
            title="Distant-Step Video Reel Shuffler (+1/+200/+30/+137/+89/+241)"
            className="h-8 px-2.5 rounded bg-[#101018] border border-[#facc15]/40 text-[#facc15] text-[11px] font-mono font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 hover:bg-[#facc15] hover:text-[#050507]"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span className="hidden md:inline">↻ SHUFFLE REELS</span>
          </button>

          <button
            type="button"
            onClick={() => dispatch({ type: 'PUBLISH_RAWX_LIVE' })}
            className="h-8 px-3 rounded bg-[#e11d48] text-white text-[11px] font-mono font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 hover:opacity-90"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>PUBLISH LIVE ⚡</span>
          </button>

          <button
            type="button"
            onClick={handleExportHeavyPack}
            className="h-8 px-3 rounded bg-[#facc15] text-[#050507] text-[11px] font-mono font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 hover:opacity-90"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">EXPORT HEAVY THEME PACK ↓</span>
          </button>
        </div>
      </div>

      {/* 3-Pane Studio Body */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* LEFT PANE: Stages, Tokens, Section Stack, Autopilot Controls */}
        <aside className="w-72 shrink-0 bg-[#09090e] border-r border-white/10 flex flex-col overflow-hidden">
          {studioTab === 'LIVE_CANVAS' && (
            <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
              {/* 18-Stage Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
                  <span>18 RAWx LIVE STAGES</span>
                  <span className="text-[#facc15]">{activeStage.badge}/18</span>
                </div>
                <select
                  value={activeStage.id}
                  onChange={(e) => dispatch({ type: 'SET_RAWX_STAGE', payload: e.target.value })}
                  className="w-full h-8 px-2 rounded bg-[#050507] border border-white/15 text-xs font-mono text-white"
                >
                  {RAWX_18_STAGES.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.badge}. {st.label} ({st.path})
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-1 max-h-40 overflow-y-auto pr-0.5">
                  {RAWX_18_STAGES.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => dispatch({ type: 'SET_RAWX_STAGE', payload: st.id })}
                      className={`px-2 py-1 rounded text-left text-[10px] font-mono truncate border cursor-pointer ${
                        st.id === activeStage.id
                          ? 'bg-[#e11d48] border-[#e11d48] text-white font-bold'
                          : 'bg-[#050507] border-white/10 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {st.badge} {st.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Design Token Controls */}
              <div className="space-y-2.5 pt-3 border-t border-white/10">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-[#facc15] flex items-center gap-1.5">
                    <Sliders className="w-3 h-3" /> DESIGN TOKENS (ZERO-CODE)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      dispatch({ type: 'UPDATE_RAWX_TOKENS', payload: DEFAULT_RAWX_TOKENS })
                    }
                    title="Reset tokens"
                    className="text-[10px] font-mono text-zinc-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset
                  </button>
                </div>

                {/* Color Pickers */}
                <div className="grid grid-cols-3 gap-1.5">
                  <label className="p-1.5 rounded bg-[#050507] border border-white/10 space-y-1 cursor-pointer">
                    <span className="block text-[9px] font-mono text-zinc-400">OBSIDIAN</span>
                    <div className="flex items-center gap-1">
                      <input
                        type="color"
                        value={tokens.surfaceObsidian}
                        onChange={(e) =>
                          dispatch({
                            type: 'UPDATE_RAWX_TOKENS',
                            payload: { surfaceObsidian: e.target.value },
                          })
                        }
                        className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                      />
                      <span className="text-[9px] font-mono truncate">{tokens.surfaceObsidian}</span>
                    </div>
                  </label>

                  <label className="p-1.5 rounded bg-[#050507] border border-white/10 space-y-1 cursor-pointer">
                    <span className="block text-[9px] font-mono text-zinc-400">CRIMSON</span>
                    <div className="flex items-center gap-1">
                      <input
                        type="color"
                        value={tokens.crimsonAccent}
                        onChange={(e) =>
                          dispatch({
                            type: 'UPDATE_RAWX_TOKENS',
                            payload: { crimsonAccent: e.target.value },
                          })
                        }
                        className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                      />
                      <span className="text-[9px] font-mono truncate">{tokens.crimsonAccent}</span>
                    </div>
                  </label>

                  <label className="p-1.5 rounded bg-[#050507] border border-white/10 space-y-1 cursor-pointer">
                    <span className="block text-[9px] font-mono text-zinc-400">GOLD</span>
                    <div className="flex items-center gap-1">
                      <input
                        type="color"
                        value={tokens.goldAccent}
                        onChange={(e) =>
                          dispatch({
                            type: 'UPDATE_RAWX_TOKENS',
                            payload: { goldAccent: e.target.value },
                          })
                        }
                        className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                      />
                      <span className="text-[9px] font-mono truncate">{tokens.goldAccent}</span>
                    </div>
                  </label>
                </div>

                {/* Sliders */}
                <div className="space-y-2 text-[10px] font-mono">
                  <div>
                    <div className="flex justify-between text-zinc-400">
                      <span>Grid Gap</span>
                      <span className="text-white tabular-nums">{tokens.gridGapPx}px</span>
                    </div>
                    <input
                      type="range"
                      min={4}
                      max={32}
                      value={tokens.gridGapPx}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_RAWX_TOKENS',
                          payload: { gridGapPx: Number(e.target.value) },
                        })
                      }
                      className="w-full accent-[#e11d48]"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-zinc-400">
                      <span>Card Radius</span>
                      <span className="text-white tabular-nums">{tokens.cardRadiusPx}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={20}
                      value={tokens.cardRadiusPx}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_RAWX_TOKENS',
                          payload: { cardRadiusPx: Number(e.target.value) },
                        })
                      }
                      className="w-full accent-[#e11d48]"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-zinc-400">
                      <span>Video Opacity</span>
                      <span className="text-white tabular-nums">{tokens.videoOpacity.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={1}
                      step={0.05}
                      value={tokens.videoOpacity}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_RAWX_TOKENS',
                          payload: { videoOpacity: Number(e.target.value) },
                        })
                      }
                      className="w-full accent-[#facc15]"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-zinc-400">
                      <span>Hover Zoom Scale</span>
                      <span className="text-white tabular-nums">{tokens.hoverZoomScale.toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={1.2}
                      step={0.01}
                      value={tokens.hoverZoomScale}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_RAWX_TOKENS',
                          payload: { hoverZoomScale: Number(e.target.value) },
                        })
                      }
                      className="w-full accent-[#facc15]"
                    />
                  </div>
                </div>
              </div>

              {/* Compact Active Stack Preview */}
              <div className="space-y-1.5 pt-3 border-t border-white/10">
                <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
                  <span>ACTIVE STACK ({activeSections.length})</span>
                  <button
                    type="button"
                    onClick={() => setStudioTab('HEAVY_SECTIONS')}
                    className="text-[#facc15] hover:underline cursor-pointer"
                  >
                    + Add Heavy Block
                  </button>
                </div>
                {activeSections.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => dispatch({ type: 'SELECT_SECTION', payload: sec.id })}
                    className={`w-full px-2.5 py-1.5 rounded text-left text-[11px] flex items-center justify-between gap-2 border cursor-pointer ${
                      selectedSection?.id === sec.id
                        ? 'bg-[#101018] border-[#e11d48] text-white font-semibold'
                        : 'bg-[#050507] border-white/5 text-zinc-400 hover:text-white'
                    }`}
                  >
                    <span className={`truncate ${!sec.visible ? 'opacity-40 line-through' : ''}`}>
                      {sec.name}
                    </span>
                    <span className="text-[9px] font-mono text-zinc-500 shrink-0">{sec.density}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {studioTab === 'HEAVY_SECTIONS' && (
            <div className="flex-1 flex flex-col overflow-hidden text-xs">
              <div className="p-3 border-b border-white/10 space-y-2">
                <div className="text-[10px] font-mono text-[#facc15]">
                  7 SIGNATURE RAWx HEAVY BLOCKS
                </div>
                <div className="space-y-1 max-h-52 overflow-y-auto pr-0.5">
                  {heavyCatalogDefs.map((def) => (
                    <button
                      key={def.type}
                      type="button"
                      onClick={() => dispatch({ type: 'ADD_SECTION', payload: { def } })}
                      className="w-full px-2.5 py-1.5 rounded bg-[#050507] hover:bg-[#14141B] border border-white/10 text-left flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-mono font-bold text-white truncate">
                          {def.type}
                        </div>
                        <div className="text-[10px] text-zinc-400 truncate">{def.specSummary}</div>
                      </div>
                      <Plus className="w-3.5 h-3.5 text-[#e11d48] shrink-0" />
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setShowAllCatalog((v) => !v)}
                  className="w-full py-1 rounded bg-[#101018] border border-white/10 text-[10px] font-mono text-zinc-300 cursor-pointer"
                >
                  {showAllCatalog ? 'Hide Standard Catalog (19)' : '+ Show All 19 Catalog Modules'}
                </button>

                {showAllCatalog && (
                  <div className="space-y-1 max-h-36 overflow-y-auto pt-1">
                    {standardCatalogDefs.map((def) => (
                      <button
                        key={def.type}
                        type="button"
                        onClick={() => dispatch({ type: 'ADD_SECTION', payload: { def } })}
                        className="w-full px-2 py-1 rounded bg-[#050507] hover:bg-[#14141B] text-left text-[11px] flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="truncate text-zinc-300">
                          {trSectionName(locale, def.type, def.name)}
                        </span>
                        <Plus className="w-3 h-3 text-[#facc15] shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="px-3 py-2 border-b border-white/10 text-[10px] font-mono text-zinc-400">
                REORDERABLE STACK ({activeSections.length}) · DRAG OR ARROWS
              </div>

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
                      className={`group px-2 py-2 rounded border text-xs flex items-center justify-between gap-1.5 cursor-pointer ${
                        isSelected
                          ? 'bg-[#14141B] border-[#e11d48] text-white'
                          : 'bg-[#050507] border-white/5 hover:border-white/20 text-zinc-300'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <GripVertical className="w-3 h-3 text-zinc-600 shrink-0" />
                        <span className={`truncate text-[11px] ${!sec.visible ? 'opacity-40 line-through' : ''}`}>
                          {sec.name}
                        </span>
                      </div>
                      <div onClick={(e) => e.stopPropagation()} className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            dispatch({ type: 'MOVE_SECTION', payload: { id: sec.id, direction: -1 } })
                          }
                          title="Move up"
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
                          className="p-0.5 text-zinc-400 hover:text-white cursor-pointer"
                        >
                          <ChevronDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            dispatch({ type: 'TOGGLE_SECTION_VISIBILITY', payload: sec.id })
                          }
                          title={sec.visible ? 'Hide' : 'Show'}
                          className="p-0.5 text-zinc-400 hover:text-[#facc15] cursor-pointer"
                        >
                          {sec.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {studioTab === 'LIVING_AUTOPILOT' && (
            <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
              {/* Distant-Step Video Reel Shuffler */}
              <div className="p-3 rounded-md bg-[#050507] border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold text-[#facc15]">
                    DISTANT-STEP REEL SHUFFLER
                  </span>
                  <span className="text-[10px] font-mono text-zinc-400">
                    ITER #{state.shuffleIteration}
                  </span>
                </div>
                <div className="text-[10px] font-mono text-zinc-400">
                  Prime offsets: +1, +200, +30, +137, +89, +241 (Zero repeats)
                </div>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'SHUFFLE_TEMPLATE_DRAMATIC' })}
                  className="w-full h-8 rounded bg-[#facc15] text-[#050507] text-xs font-mono font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>↻ SHUFFLE REELS NOW</span>
                </button>

                <div className="space-y-1 pt-1">
                  <span className="block text-[10px] font-mono text-zinc-400">
                    TIMED AUTO-ROTATION
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {([15, 30, 0] as const).map((secVal) => (
                      <button
                        key={secVal}
                        type="button"
                        onClick={() => dispatch({ type: 'SET_AUTOPILOT_INTERVAL', payload: secVal })}
                        className={`py-1.5 rounded text-[10px] font-mono font-bold border cursor-pointer ${
                          state.autoShuffleIntervalSec === secVal
                            ? 'bg-[#e11d48] border-[#e11d48] text-white'
                            : 'bg-[#09090e] border-white/10 text-zinc-400 hover:text-white'
                        }`}
                      >
                        {secVal === 0 ? 'Off' : `Every ${secVal}s`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 1-Click Atmospheric Mood Morphing */}
              <div className="space-y-2">
                <div className="text-[10px] font-mono font-bold text-zinc-300 flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-[#e11d48]" />
                  <span>1-CLICK ATMOSPHERIC MOOD MORPH</span>
                </div>
                <div className="space-y-1.5">
                  {RAWX_MOOD_PRESETS.map((mood) => {
                    const active = state.rawxMoodId === mood.id;
                    return (
                      <button
                        key={mood.id}
                        type="button"
                        onClick={() => dispatch({ type: 'APPLY_RAWX_MOOD', payload: mood.id })}
                        className={`w-full p-2.5 rounded border text-left cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#101018] border-[#facc15] text-white'
                            : 'bg-[#050507] border-white/10 text-zinc-300 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold">{mood.name}</span>
                          <span className="text-[9px] font-mono text-[#facc15]">{mood.tag}</span>
                        </div>
                        <div className="text-[10px] text-zinc-400 mt-0.5">{mood.description}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Snapshot Vault */}
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="text-[10px] font-mono font-bold text-zinc-300">
                  SNAPSHOT VAULT ({state.snapshots.length})
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={snapshotName}
                    onChange={(e) => setSnapshotName(e.target.value)}
                    placeholder="Named snapshot..."
                    className="flex-1 h-8 px-2 rounded bg-[#050507] border border-white/15 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      dispatch({ type: 'SAVE_SNAPSHOT', payload: snapshotName });
                      setSnapshotName('');
                    }}
                    className="px-2.5 h-8 rounded bg-[#e11d48] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Save className="w-3 h-3" /> Save
                  </button>
                </div>

                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {state.snapshots.map((snap) => (
                    <div
                      key={snap.id}
                      onClick={() => setCompareSnapId(snap.id)}
                      className={`p-2 rounded border cursor-pointer ${
                        compareSnapId === snap.id
                          ? 'bg-[#101018] border-[#facc15]'
                          : 'bg-[#050507] border-white/10 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold truncate">{snap.label}</span>
                        <span className="text-[9px] font-mono text-zinc-500">{snap.createdAt}</span>
                      </div>
                      <div className="flex items-center justify-between mt-1.5">
                        <span className="text-[10px] font-mono text-zinc-400">
                          {snap.sectionCount} sections
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            dispatch({ type: 'RESTORE_SNAPSHOT', payload: snap.id });
                          }}
                          className="px-2 py-0.5 rounded bg-[#facc15] text-[#050507] text-[10px] font-mono font-bold cursor-pointer"
                        >
                          1-Click Restore
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {studioTab === 'THEME_PACKS_CODE' && (
            <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
              <div className="p-3 rounded bg-[#050507] border border-white/10 space-y-2">
                <div className="text-[10px] font-mono font-bold text-[#facc15]">
                  SELLABLE HEAVY THEME PACK
                </div>
                <div className="text-sm font-extrabold">RAWX_HEAVY_THEME_OS.json</div>
                <div className="text-[11px] text-zinc-400 leading-relaxed">
                  Portable commercial theme manifest with all {Object.values(state.templates).flat().length} sections, live design tokens, prime reel offsets (+1/+200/+30/+137/+89/+241), and {livePackPayload.boundProductSkus.length} bound vault SKUs.
                </div>
                <button
                  type="button"
                  onClick={handleExportHeavyPack}
                  className="w-full h-8 rounded bg-[#facc15] text-[#050507] text-xs font-mono font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>EXPORT HEAVY THEME PACK ↓</span>
                </button>
              </div>

              <div className="p-3 rounded bg-[#050507] border border-white/10 space-y-2">
                <div className="text-[10px] font-mono font-bold text-[#e11d48]">
                  LIVE STOREFRONT BRIDGE
                </div>
                <div className="text-[11px] font-mono text-zinc-300 break-all">
                  Key: {RAWX_ACTIVE_SCHEMA_STORAGE_KEY}
                </div>
                <div className="text-[11px] font-mono text-zinc-400">
                  Last publish: {state.lastPublishedRawxAt || 'Ready to publish'}
                </div>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'PUBLISH_RAWX_LIVE' })}
                  className="w-full h-8 rounded bg-[#e11d48] text-white text-xs font-mono font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>PUBLISH LIVE ⚡</span>
                </button>
              </div>

              <div className="space-y-1.5">
                <span className="text-[10px] font-mono text-zinc-400">CODE INSPECTOR MODE</span>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => setCodeFormat('json')}
                    className={`py-1.5 rounded text-[11px] font-mono font-bold border cursor-pointer ${
                      codeFormat === 'json'
                        ? 'bg-[#e11d48] border-[#e11d48] text-white'
                        : 'bg-[#050507] border-white/10 text-zinc-400'
                    }`}
                  >
                    Theme JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => setCodeFormat('liquid')}
                    className={`py-1.5 rounded text-[11px] font-mono font-bold border cursor-pointer ${
                      codeFormat === 'liquid'
                        ? 'bg-[#e11d48] border-[#e11d48] text-white'
                        : 'bg-[#050507] border-white/10 text-zinc-400'
                    }`}
                  >
                    Liquid Output
                  </button>
                </div>
              </div>
            </div>
          )}
        </aside>

        {/* CENTER PANE: Hybrid Dual-Mode Live + Editable Canvas */}
        <main className="flex-1 min-w-0 bg-[#050507] flex flex-col overflow-hidden">
          {/* Canvas Chrome Bar */}
          <div className="h-10 shrink-0 bg-[#09090e] border-b border-white/10 px-3 flex items-center justify-between gap-2 text-[11px] font-mono">
            <div className="flex items-center gap-2 min-w-0">
              <div className="inline-flex p-0.5 rounded bg-[#050507] border border-white/10">
                <button
                  type="button"
                  onClick={() => setCanvasSource('editable_json')}
                  className={`px-2 py-0.5 rounded cursor-pointer whitespace-nowrap ${
                    canvasSource === 'editable_json'
                      ? 'bg-[#e11d48] text-white font-bold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Editable JSON Canvas
                </button>
                <button
                  type="button"
                  onClick={() => setCanvasSource('live_domain')}
                  className={`px-2 py-0.5 rounded inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                    canvasSource === 'live_domain'
                      ? 'bg-[#10b981] text-[#050507] font-bold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Globe className="w-3 h-3" />
                  <span>Live Domain Sync</span>
                </button>
              </div>

              <span className="hidden lg:inline text-zinc-400 truncate">
                {RAWX_LIVE_DOMAIN}{activeStage.path} · {activeStage.label}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {state.autoShuffleIntervalSec > 0 && (
                <span className="px-2 py-0.5 rounded bg-[#10b981]/15 border border-[#10b981]/40 text-[#10b981] text-[10px] inline-flex items-center gap-1">
                  <Activity className="w-3 h-3" /> AUTO {state.autoShuffleIntervalSec}s
                </span>
              )}

              <div className="inline-flex items-center gap-1 bg-[#050507] border border-white/10 rounded px-1.5 py-0.5">
                {[50, 75, 100, 125].map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setZoomPct(z)}
                    className={`px-1.5 py-0.5 rounded text-[10px] cursor-pointer ${
                      zoomPct === z ? 'bg-white text-[#050507] font-bold' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {z}%
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Center Viewport Surface */}
          <div className="flex-1 overflow-auto p-4 sm:p-6 bg-[#07070b]">
            {canvasSource === 'live_domain' ? (
              <div className="max-w-6xl mx-auto space-y-3">
                <div className="p-3 rounded-lg bg-[#09090e] border border-[#10b981]/40 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 font-mono">
                    <span className="w-2 h-2 rounded-full bg-[#10b981]" />
                    <span className="text-white font-bold">
                      {RAWX_LIVE_DOMAIN}{activeStage.path}
                    </span>
                    <span className="text-zinc-400">
                      · Synced via {RAWX_ACTIVE_SCHEMA_STORAGE_KEY} + BroadcastChannel
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'PUBLISH_RAWX_LIVE' })}
                      className="px-2.5 py-1 rounded bg-[#e11d48] text-white text-[11px] font-mono font-bold cursor-pointer"
                    >
                      Push Active Schema ⚡
                    </button>
                    <a
                      href={`${RAWX_LIVE_DOMAIN}${activeStage.path}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded bg-[#14141B] border border-white/15 text-[11px] font-mono text-[#facc15] inline-flex items-center gap-1"
                    >
                      <span>Open External</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>

                {/* Live Domain Frame + Synced Stage Mirror */}
                <div className="grid grid-cols-1 gap-4">
                  <div className="rounded-lg border border-white/15 overflow-hidden bg-black h-[460px] relative">
                    <iframe
                      key={activeStage.id}
                      title={`RAWx Live Stage - ${activeStage.label}`}
                      src={`${RAWX_LIVE_DOMAIN}${activeStage.path}`}
                      className="w-full h-full border-0 bg-[#050507]"
                    />
                  </div>
                  <div className="rounded-lg border border-white/10 bg-[#09090e] p-3">
                    <div className="text-[10px] font-mono text-[#facc15] mb-2">
                      HYBRID MIRROR · {activeStage.label.toUpperCase()} ({state.activeTemplateKey})
                    </div>
                    {activeSections.filter((s) => s.visible).map((sec) => (
                      <SectionRenderer
                        key={sec.id}
                        section={sec}
                        viewport={activeViewportDef.rendererViewport}
                        designTokens={tokens}
                        selected={selectedSection?.id === sec.id}
                        interactiveControls
                        onSelect={() => dispatch({ type: 'SELECT_SECTION', payload: sec.id })}
                        onShuffleSection={() =>
                          dispatch({ type: 'SHUFFLE_SECTION_MEDIA', payload: sec.id })
                        }
                      />
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex justify-center">
                <div
                  style={{
                    width: `${Math.round(activeViewportDef.widthPx * effectiveScale)}px`,
                    maxWidth: '100%',
                  }}
                >
                  <div
                    style={{
                      width: `${activeViewportDef.widthPx}px`,
                      transform: `scale(${effectiveScale})`,
                      transformOrigin: 'top left',
                      backgroundColor: tokens.surfaceObsidian,
                    }}
                    className="border border-white/15 rounded-lg overflow-hidden shadow-2xl"
                  >
                    {/* Preview Stage Header Chrome */}
                    <div className="px-4 py-2 bg-[#09090e] border-b border-white/10 flex items-center justify-between text-[11px] font-mono text-zinc-400">
                      <span>
                        HANDS &amp; HEAD // RAWx · STAGE {activeStage.badge}: {activeStage.label.toUpperCase()}
                      </span>
                      <span>
                        {activeViewportDef.label} · ZOOM {zoomPct}% · MOOD {state.rawxMoodId.toUpperCase()}
                      </span>
                    </div>

                    {activeSections.filter((s) => s.visible).length === 0 ? (
                      <div className="p-16 text-center space-y-3">
                        <div className="text-sm font-semibold text-zinc-300">
                          No visible sections on {state.activeTemplateKey}
                        </div>
                        <button
                          type="button"
                          onClick={() => setStudioTab('HEAVY_SECTIONS')}
                          className="px-4 py-2 rounded bg-[#e11d48] text-white text-xs font-bold cursor-pointer"
                        >
                          + Add Heavy Section
                        </button>
                      </div>
                    ) : (
                      activeSections
                        .filter((s) => s.visible)
                        .map((sec) => (
                          <SectionRenderer
                            key={sec.id}
                            section={sec}
                            viewport={activeViewportDef.rendererViewport}
                            designTokens={tokens}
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
                </div>
              </div>
            )}
          </div>
        </main>

        {/* RIGHT PANE: Contextual Deep Block Inspector / Diff / Code Editor */}
        <aside className="hidden lg:flex w-80 xl:w-96 shrink-0 bg-[#09090e] border-l border-white/10 flex-col overflow-hidden">
          {studioTab === 'LIVING_AUTOPILOT' ? (
            <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <div className="flex items-center gap-1.5 font-mono text-[#facc15] font-bold">
                  <GitCompare className="w-4 h-4" />
                  <span>SNAPSHOT VERSION DIFF</span>
                </div>
                {snapshotDiff && (
                  <button
                    type="button"
                    onClick={() =>
                      dispatch({ type: 'RESTORE_SNAPSHOT', payload: snapshotDiff.snapshot.id })
                    }
                    className="px-2.5 py-1 rounded bg-[#e11d48] text-white text-[10px] font-mono font-bold cursor-pointer"
                  >
                    Restore This Snapshot
                  </button>
                )}
              </div>

              {snapshotDiff ? (
                <>
                  <div className="p-2.5 rounded bg-[#050507] border border-white/10 space-y-1">
                    <div className="font-bold text-white">{snapshotDiff.snapshot.label}</div>
                    <div className="text-[10px] font-mono text-zinc-400">
                      Comparing {snapshotDiff.snapshot.label} vs Live ({state.activeTemplateKey})
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {snapshotDiff.diff.entries.map((entry, idx) => (
                      <div
                        key={idx}
                        className="p-2 rounded bg-[#050507] border border-white/10 flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-[11px] truncate">{entry.key}</div>
                          <div className="text-[10px] text-zinc-400">{entry.detail}</div>
                        </div>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono uppercase shrink-0 ${
                            entry.status === 'added'
                              ? 'bg-[#10b981]/20 text-[#10b981]'
                              : entry.status === 'removed'
                                ? 'bg-[#e11d48]/20 text-[#e11d48]'
                                : entry.status === 'modified'
                                  ? 'bg-[#facc15]/20 text-[#facc15]'
                                  : 'bg-white/5 text-zinc-500'
                          }`}
                        >
                          {entry.status}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1">
                    <div className="text-[10px] font-mono text-zinc-400">RAW JSON COMPARISON</div>
                    <pre className="max-h-60 overflow-auto p-2.5 rounded bg-[#050507] border border-white/10 font-mono text-[10px] text-zinc-300">
                      {snapshotDiff.diff.currentJson}
                    </pre>
                  </div>
                </>
              ) : (
                <div className="text-zinc-500">Save a snapshot on the left to inspect diffs.</div>
              )}
            </div>
          ) : studioTab === 'THEME_PACKS_CODE' ? (
            <div className="flex-1 flex flex-col overflow-hidden p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <div className="flex items-center gap-1.5 font-mono text-[#facc15] font-bold">
                  <Code2 className="w-4 h-4" />
                  <span>{codeFormat === 'json' ? 'RAW JSON EDITOR' : 'LIQUID TEMPLATE VIEW'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const txt = codeFormat === 'json' ? codeDraft : liquidPreview;
                    navigator.clipboard?.writeText(txt).catch(() => {});
                    setCopiedCode(true);
                    window.setTimeout(() => setCopiedCode(false), 1600);
                  }}
                  className="px-2.5 py-1 rounded bg-[#14141B] border border-white/15 text-[10px] font-mono inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedCode ? <Check className="w-3 h-3 text-[#10b981]" /> : <Copy className="w-3 h-3" />}
                  {copiedCode ? 'Copied' : 'Copy'}
                </button>
              </div>

              {codeFormat === 'json' ? (
                <>
                  <textarea
                    value={codeDraft}
                    onChange={(e) => setCodeDraft(e.target.value)}
                    spellCheck={false}
                    className="flex-1 p-3 rounded bg-[#050507] border border-white/15 font-mono text-[11px] text-zinc-200 leading-relaxed resize-none outline-none"
                  />
                  {codeValidationError && (
                    <div className="p-2 rounded bg-[#e11d48]/15 border border-[#e11d48] text-[10px] font-mono text-[#e11d48]">
                      Schema Error: {codeValidationError}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleApplyCodeEditor}
                    className="h-9 rounded bg-[#e11d48] text-white font-mono text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Apply Validated JSON to Canvas</span>
                  </button>
                </>
              ) : (
                <pre className="flex-1 overflow-auto p-3 rounded bg-[#050507] border border-white/15 font-mono text-[11px] text-zinc-300 leading-relaxed">
                  {liquidPreview}
                </pre>
              )}
            </div>
          ) : !selectedSection ? (
            <div className="p-5 text-xs text-zinc-500">
              Select any section on the canvas or stack to inspect &amp; edit.
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
              {/* Selected Block Header */}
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
                    title="Clone section"
                    className="w-7 h-7 rounded bg-[#14141B] border border-white/10 flex items-center justify-center hover:text-white cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      dispatch({ type: 'REMOVE_SECTION', payload: selectedSection.id })
                    }
                    title="Delete section"
                    className="w-7 h-7 rounded bg-[#14141B] border border-white/10 text-[#e11d48] flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Core Copy Fields */}
              <div className="space-y-2.5">
                <div>
                  <label className="block font-mono text-[10px] text-zinc-400 mb-1">EYEBROW</label>
                  <input
                    type="text"
                    value={selectedSection.props.eyebrow}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_SECTION_PROPS',
                        payload: { id: selectedSection.id, patch: { eyebrow: e.target.value } },
                      })
                    }
                    className="w-full h-8 px-2.5 rounded bg-[#050507] border border-white/15 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-zinc-400 mb-1">HEADING</label>
                  <input
                    type="text"
                    value={selectedSection.props.heading}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_SECTION_PROPS',
                        payload: { id: selectedSection.id, patch: { heading: e.target.value } },
                      })
                    }
                    className="w-full h-8 px-2.5 rounded bg-[#050507] border border-white/15 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-zinc-400 mb-1">SUBHEADING</label>
                  <textarea
                    rows={2}
                    value={selectedSection.props.subheading}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_SECTION_PROPS',
                        payload: { id: selectedSection.id, patch: { subheading: e.target.value } },
                      })
                    }
                    className="w-full p-2 rounded bg-[#050507] border border-white/15 text-xs text-white resize-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-mono text-[10px] text-zinc-400 mb-1">CTA LABEL</label>
                    <input
                      type="text"
                      value={selectedSection.props.ctaLabel}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_SECTION_PROPS',
                          payload: { id: selectedSection.id, patch: { ctaLabel: e.target.value } },
                        })
                      }
                      className="w-full h-8 px-2 rounded bg-[#050507] border border-white/15 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] text-zinc-400 mb-1">CTA LINK URL</label>
                    <input
                      type="text"
                      value={selectedSection.props.linkUrl || ''}
                      placeholder="https://rawx.handsandhead.com/..."
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_SECTION_PROPS',
                          payload: { id: selectedSection.id, patch: { linkUrl: e.target.value } },
                        })
                      }
                      className="w-full h-8 px-2 rounded bg-[#050507] border border-white/15 text-xs text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-zinc-400 mb-1">
                    HOVER TELEMETRY LINE
                  </label>
                  <input
                    type="text"
                    value={selectedSection.props.telemetryLine || ''}
                    placeholder="REEL 24FPS · LWG GOLD · AQL 1.5"
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_SECTION_PROPS',
                        payload: { id: selectedSection.id, patch: { telemetryLine: e.target.value } },
                      })
                    }
                    className="w-full h-8 px-2.5 rounded bg-[#050507] border border-white/15 text-xs font-mono text-[#facc15]"
                  />
                </div>
              </div>

              {/* HERO_CINEMA_STAGE Trilingual EN/BN/HI Editor */}
              {selectedSection.type === 'HERO_CINEMA_STAGE' && (
                <div className="space-y-2 pt-3 border-t border-white/10">
                  <div className="text-[10px] font-mono text-[#facc15]">
                    TRILINGUAL SUBTITLE (EN · BN · HI)
                  </div>
                  <input
                    type="text"
                    placeholder="EN Subtitle"
                    value={selectedSection.props.subtitleEn || ''}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_SECTION_PROPS',
                        payload: { id: selectedSection.id, patch: { subtitleEn: e.target.value } },
                      })
                    }
                    className="w-full h-8 px-2 rounded bg-[#050507] border border-white/15 text-xs text-white"
                  />
                  <input
                    type="text"
                    placeholder="BN বাংলা Subtitle"
                    value={selectedSection.props.subtitleBn || ''}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_SECTION_PROPS',
                        payload: { id: selectedSection.id, patch: { subtitleBn: e.target.value } },
                      })
                    }
                    className="w-full h-8 px-2 rounded bg-[#050507] border border-white/15 text-xs text-white"
                  />
                  <input
                    type="text"
                    placeholder="HI हिन्दी Subtitle"
                    value={selectedSection.props.subtitleHi || ''}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_SECTION_PROPS',
                        payload: { id: selectedSection.id, patch: { subtitleHi: e.target.value } },
                      })
                    }
                    className="w-full h-8 px-2 rounded bg-[#050507] border border-white/15 text-xs text-white"
                  />
                </div>
              )}

              {/* 5_RAIL_SLIDER_CINEMA Mode Switcher */}
              {selectedSection.type === '5_RAIL_SLIDER_CINEMA' && (
                <div className="space-y-2 pt-3 border-t border-white/10">
                  <div className="text-[10px] font-mono text-[#facc15]">KINETIC SLIDER MODE</div>
                  <div className="grid grid-cols-1 gap-1">
                    {(
                      [
                        ['snap_filmstrip', 'Snap Filmstrip'],
                        ['coverflow_3d', '3D Perspective Coverflow'],
                        ['dual_counter_glide', 'Dual Counter-Glide Rails'],
                        ['split_wipe_curtain', 'Split-Wipe Curtain Comparison'],
                        ['stacked_z_deck', 'Stacked Z-Deck'],
                      ] as [RawxSliderMode, string][]
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() =>
                          dispatch({
                            type: 'UPDATE_SECTION_PROPS',
                            payload: { id: selectedSection.id, patch: { sliderMode: id } },
                          })
                        }
                        className={`px-2.5 py-1.5 rounded text-left text-[11px] font-mono border cursor-pointer ${
                          selectedSection.props.sliderMode === id
                            ? 'bg-[#e11d48] border-[#e11d48] text-white font-bold'
                            : 'bg-[#050507] border-white/10 text-zinc-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 3_REEL_SYNC_THEATER Speed & Director Inspector */}
              {selectedSection.type === '3_REEL_SYNC_THEATER' && (
                <div className="space-y-2 pt-3 border-t border-white/10">
                  <div className="text-[10px] font-mono text-[#facc15]">
                    3-PANE DIRECTOR &amp; SPEED
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {([0.5, 1, 1.5] as const).map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() =>
                          dispatch({
                            type: 'UPDATE_SECTION_PROPS',
                            payload: { id: selectedSection.id, patch: { playbackSpeed: sp } },
                          })
                        }
                        className={`py-1.5 rounded text-[11px] font-mono border cursor-pointer ${
                          (selectedSection.props.playbackSpeed || 1) === sp
                            ? 'bg-[#facc15] border-[#facc15] text-[#050507] font-bold'
                            : 'bg-[#050507] border-white/10 text-zinc-300'
                        }`}
                      >
                        {sp.toFixed(1)}×
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      dispatch({
                        type: 'UPDATE_SECTION_PROPS',
                        payload: {
                          id: selectedSection.id,
                          patch: { autoDirector: !(selectedSection.props.autoDirector ?? true) },
                        },
                      })
                    }
                    className={`w-full py-1.5 rounded text-[11px] font-mono font-bold border cursor-pointer ${
                      (selectedSection.props.autoDirector ?? true)
                        ? 'bg-[#e11d48] border-[#e11d48] text-white'
                        : 'bg-[#050507] border-white/10 text-zinc-400'
                    }`}
                  >
                    {(selectedSection.props.autoDirector ?? true)
                      ? '▶ AUTO DIRECTOR: ACTIVE'
                      : '▶ AUTO DIRECTOR: PAUSED'}
                  </button>
                </div>
              )}

              {/* ASYMMETRIC_MAGAZINE_GRID Chapters Editor */}
              {selectedSection.type === 'ASYMMETRIC_MAGAZINE_GRID' && (
                <div className="space-y-2 pt-3 border-t border-white/10">
                  <div className="text-[10px] font-mono text-[#facc15]">
                    MAGAZINE CHAPTERS (3)
                  </div>
                  {[0, 1, 2].map((chIdx) => {
                    const chapters = selectedSection.props.chapterTags || [
                      'Orthodox Raw',
                      'Curves & Thongs',
                      'Thongs & Garter',
                    ];
                    return (
                      <input
                        key={chIdx}
                        type="text"
                        value={chapters[chIdx] || ''}
                        onChange={(e) => {
                          const next = [...chapters];
                          next[chIdx] = e.target.value;
                          dispatch({
                            type: 'UPDATE_SECTION_PROPS',
                            payload: { id: selectedSection.id, patch: { chapterTags: next } },
                          });
                        }}
                        className="w-full h-8 px-2.5 rounded bg-[#050507] border border-white/15 text-xs text-white"
                      />
                    );
                  })}
                </div>
              )}

              {/* ATELIER_SPEC_MATRIX Expandable Blades Editor */}
              {selectedSection.type === 'ATELIER_SPEC_MATRIX' &&
                Array.isArray(selectedSection.props.specBlades) && (
                  <div className="space-y-2 pt-3 border-t border-white/10">
                    <div className="text-[10px] font-mono text-[#facc15]">
                      ATELIER SPEC BLADES ({selectedSection.props.specBlades.length})
                    </div>
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                      {selectedSection.props.specBlades.map((blade, bIdx) => (
                        <div
                          key={blade.id}
                          className="p-2 rounded bg-[#050507] border border-white/10 space-y-1.5"
                        >
                          <input
                            type="text"
                            value={blade.title}
                            onChange={(e) => {
                              const next = [...(selectedSection.props.specBlades || [])];
                              next[bIdx] = { ...blade, title: e.target.value };
                              dispatch({
                                type: 'UPDATE_SECTION_PROPS',
                                payload: { id: selectedSection.id, patch: { specBlades: next } },
                              });
                            }}
                            className="w-full h-7 px-2 rounded bg-[#09090e] border border-white/10 text-[11px] font-bold text-white"
                          />
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              type="text"
                              value={blade.spec}
                              onChange={(e) => {
                                const next = [...(selectedSection.props.specBlades || [])];
                                next[bIdx] = { ...blade, spec: e.target.value };
                                dispatch({
                                  type: 'UPDATE_SECTION_PROPS',
                                  payload: { id: selectedSection.id, patch: { specBlades: next } },
                                });
                              }}
                              className="h-7 px-2 rounded bg-[#09090e] border border-white/10 text-[10px] font-mono text-[#facc15]"
                            />
                            <input
                              type="text"
                              value={blade.badge}
                              onChange={(e) => {
                                const next = [...(selectedSection.props.specBlades || [])];
                                next[bIdx] = { ...blade, badge: e.target.value };
                                dispatch({
                                  type: 'UPDATE_SECTION_PROPS',
                                  payload: { id: selectedSection.id, patch: { specBlades: next } },
                                });
                              }}
                              className="h-7 px-2 rounded bg-[#09090e] border border-white/10 text-[10px] font-mono text-zinc-300"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              {/* LIVE_SKU_DROP_GRID Bound Locked 36+ Products Picker */}
              {selectedSection.type === 'LIVE_SKU_DROP_GRID' && (
                <div className="space-y-2 pt-3 border-t border-white/10">
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="text-[#10b981] font-bold">
                      BIND LOCKED SKUS ({vault.stats.productsCount}+)
                    </span>
                    <span className="text-zinc-400">
                      {(selectedSection.props.boundSkuCodes || []).length} bound
                    </span>
                  </div>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-2" />
                    <input
                      type="text"
                      value={skuSearch}
                      onChange={(e) => setSkuSearch(e.target.value)}
                      placeholder="Filter SKU or collection..."
                      className="w-full h-8 pl-8 pr-2 rounded bg-[#050507] border border-white/15 text-xs text-white"
                    />
                  </div>
                  <div className="max-h-48 overflow-y-auto space-y-1">
                    {filteredSkus.map((pr) => {
                      const isBound = (selectedSection.props.boundSkuCodes || []).includes(pr.sku);
                      return (
                        <button
                          key={pr.id}
                          type="button"
                          onClick={() => toggleBoundSku(selectedSection, pr.sku)}
                          className={`w-full px-2 py-1.5 rounded border text-left flex items-center justify-between gap-2 cursor-pointer ${
                            isBound
                              ? 'bg-[#101018] border-[#10b981] text-white'
                              : 'bg-[#050507] border-white/10 text-zinc-400 hover:text-white'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-[10px] font-mono text-[#facc15]">{pr.sku}</div>
                            <div className="text-[11px] truncate">{pr.title}</div>
                          </div>
                          <span className="text-[10px] font-mono tabular-nums shrink-0">
                            ৳{pr.priceBdt.toLocaleString()}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Density, Motion & Accent */}
              <div className="space-y-2.5 pt-3 border-t border-white/10">
                <div>
                  <label className="block font-mono text-[10px] text-zinc-400 mb-1">DENSITY</label>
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
                            : 'bg-[#050507] border border-white/10 text-zinc-400'
                        }`}
                      >
                        {trDensity(locale, d)}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-mono text-[10px] text-zinc-400 mb-1">MOTION</label>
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
                    className="w-full h-8 px-2 rounded bg-[#050507] border border-white/15 text-xs text-white"
                  >
                    <option value="Crisp Static">{trMotion(locale, 'Crisp Static')}</option>
                    <option value="Subtle Glide">{trMotion(locale, 'Subtle Glide')}</option>
                    <option value="Cinema Reel">{trMotion(locale, 'Cinema Reel')}</option>
                  </select>
                </div>

                <div>
                  <label className="block font-mono text-[10px] text-zinc-400 mb-1">ACCENT</label>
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
                          className={`py-1 rounded text-[10px] font-mono capitalize border cursor-pointer ${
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

              {/* Distant-Step Media Slot Cyclist */}
              <div className="space-y-2 pt-3 border-t border-white/10">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] text-zinc-400">MEDIA REEL SLOTS</span>
                  <button
                    type="button"
                    onClick={() =>
                      dispatch({ type: 'SHUFFLE_SECTION_MEDIA', payload: selectedSection.id })
                    }
                    className="text-[10px] font-mono text-[#facc15] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" /> Shuffle Section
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
                        <div className="absolute inset-0 bg-black/55 opacity-0 group-hover/slot:opacity-100 flex items-center justify-center transition-opacity">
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
