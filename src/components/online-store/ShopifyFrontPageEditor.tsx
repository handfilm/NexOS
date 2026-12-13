import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Copy,
  Eye,
  EyeOff,
  History,
  Image as ImageIcon,
  Layers,
  Megaphone,
  Monitor,
  Palette,
  PanelBottom,
  PanelTop,
  Play,
  Plus,
  Redo2,
  RefreshCw,
  Save,
  Search,
  Settings,
  Smartphone,
  Tablet,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { MEDIA_POOL } from '../../data/mockStoreData';
import { SECTION_CATEGORIES, SECTIONS_CATALOG, createSectionInstance } from '../../data/sectionsCatalog';
import {
  publishStoreThemeLive,
  saveStoreThemeDraft,
  setActiveEditorThemeId,
  useCmsGateway,
} from '../../engine/cmsSyncGateway';
import { useRealDataVault } from '../../engine/realDataVault';
import { pickDramaticMediaSequence } from '../../engine/shuffler';
import { trAccentTone, trDensity, trMotion, trSectionName, trTemplateKey } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import {
  LayoutDensity,
  MotionPreset,
  SectionCategory,
  SectionDefinition,
  SectionInstance,
  SectionPropsData,
  TemplatePageKey,
  ViewportMode,
} from '../../types/builder';
import { StorefrontSurfaceTheme, StoreThemeRecord } from '../../types/cms';
import { RevisionsDrawer } from '../cms/RevisionsDrawer';
import { StorefrontLiveStage, StorefrontSelectTarget } from './StorefrontLiveStage';

interface ShopifyFrontPageEditorProps {
  onBackToThemes?: () => void;
}

const TEMPLATES_ORDER: TemplatePageKey[] = ['Home', 'Collection', 'Product', 'Story'];
const ACCENT_SWATCHES = ['#e11d48', '#facc15', '#10b981', '#18181b', '#f4f4f5'];

export const ShopifyFrontPageEditor: React.FC<ShopifyFrontPageEditorProps> = ({
  onBackToThemes,
}) => {
  const { state, dispatch, resolveMedia } = useBuilderStore();
  const cms = useCmsGateway();
  const vault = useRealDataVault();
  const bn = state.locale === 'bn';

  const sourceTheme = useMemo(() => {
    return (
      cms.storeThemes.find((t) => t.id === cms.activeEditorThemeId && !t.archived) ||
      cms.storeThemes.find((t) => t.status === 'live' && !t.archived) ||
      cms.storeThemes[0] ||
      null
    );
  }, [cms.storeThemes, cms.activeEditorThemeId]);

  const [draftTheme, setDraftTheme] = useState<StoreThemeRecord | null>(sourceTheme);
  const [dirty, setDirty] = useState(false);
  const [undoStack, setUndoStack] = useState<StoreThemeRecord[]>([]);
  const [redoStack, setRedoStack] = useState<StoreThemeRecord[]>([]);

  const [templateKey, setTemplateKey] = useState<TemplatePageKey>(state.activeTemplateKey || 'Home');
  const [viewport, setViewport] = useState<ViewportMode>('Desktop');
  const [interactiveMode, setInteractiveMode] = useState(false);
  const [leftTab, setLeftTab] = useState<'tree' | 'settings'>('tree');
  const [selectedTarget, setSelectedTarget] = useState<StorefrontSelectTarget>(() => {
    const firstId = sourceTheme?.templates?.[state.activeTemplateKey || 'Home']?.[0]?.id;
    return firstId ? { kind: 'section', sectionId: firstId } : { kind: 'header' };
  });

  const [addSectionOpen, setAddSectionOpen] = useState(false);
  const [catFilter, setCatFilter] = useState<'all' | SectionCategory>('all');
  const [secSearch, setSecSearch] = useState('');
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [revOpen, setRevOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Sync draft when user picks another theme in library or after initial hydration
  useEffect(() => {
    if (!sourceTheme) return;
    if (!draftTheme || draftTheme.id !== sourceTheme.id || (!dirty && draftTheme.version !== sourceTheme.version)) {
      setDraftTheme(JSON.parse(JSON.stringify(sourceTheme)));
      setDirty(false);
      setUndoStack([]);
      setRedoStack([]);
      const firstSec = sourceTheme.templates?.[templateKey]?.[0]?.id;
      setSelectedTarget(firstSec ? { kind: 'section', sectionId: firstSec } : { kind: 'header' });
    }
  }, [sourceTheme?.id, sourceTheme?.version]);

  // Keep templateKey synced if user jumped from Pages ("Open Builder")
  useEffect(() => {
    setTemplateKey(state.activeTemplateKey);
  }, [state.activeTemplateKey]);

  const mutateDraft = (updater: (prev: StoreThemeRecord) => StoreThemeRecord) => {
    setDraftTheme((prev) => {
      if (!prev) return prev;
      setUndoStack((u) => [...u.slice(-19), prev]);
      setRedoStack([]);
      setDirty(true);
      return updater(prev);
    });
  };

  const handleUndo = () => {
    if (undoStack.length === 0 || !draftTheme) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, draftTheme]);
    setDraftTheme(prev);
    setDirty(true);
  };

  const handleRedo = () => {
    if (redoStack.length === 0 || !draftTheme) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, draftTheme]);
    setDraftTheme(next);
    setDirty(true);
  };

  const handleSaveDraft = async () => {
    if (!draftTheme) return;
    setSaving(true);
    try {
      const saved = await saveStoreThemeDraft(draftTheme, 'update');
      setDraftTheme(saved);
      setDirty(false);
      dispatch({
        type: 'SET_TOAST',
        payload: bn
          ? `থিম ড্রাফট সেভ হয়েছে (v${saved.version})`
          : `Saved draft v${saved.version} to Cloud & Vault`,
      });
    } finally {
      setSaving(false);
    }
  };

  const handlePublishLive = async () => {
    if (!draftTheme) return;
    setSaving(true);
    try {
      const saved = await saveStoreThemeDraft(draftTheme, 'update');
      const live = await publishStoreThemeLive(saved.id);
      if (live) {
        setDraftTheme(live);
        setDirty(false);
      }
      dispatch({
        type: 'SET_TOAST',
        payload: bn
          ? `"${saved.name}" লাইভ স্টোরফ্রন্টে পাবলিশ হয়েছে`
          : `"${saved.name}" is now Live on storefront`,
      });
    } finally {
      setSaving(false);
    }
  };

  const currentSections: SectionInstance[] = useMemo(
    () => (draftTheme?.templates?.[templateKey] ? draftTheme.templates[templateKey] : []),
    [draftTheme, templateKey]
  );

  const selectedSection: SectionInstance | null = useMemo(() => {
    if (selectedTarget.kind !== 'section') return null;
    return currentSections.find((s) => s.id === selectedTarget.sectionId) || null;
  }, [currentSections, selectedTarget]);

  const moveSection = (secId: string, dir: -1 | 1) => {
    mutateDraft((prev) => {
      const arr = [...(prev.templates[templateKey] || [])];
      const idx = arr.findIndex((s) => s.id === secId);
      const nextIdx = idx + dir;
      if (idx < 0 || nextIdx < 0 || nextIdx >= arr.length) return prev;
      const [moved] = arr.splice(idx, 1);
      arr.splice(nextIdx, 0, moved);
      return { ...prev, templates: { ...prev.templates, [templateKey]: arr } };
    });
  };

  const toggleSectionVisible = (secId: string) => {
    mutateDraft((prev) => {
      const arr = (prev.templates[templateKey] || []).map((s) =>
        s.id === secId ? { ...s, visible: !s.visible } : s
      );
      return { ...prev, templates: { ...prev.templates, [templateKey]: arr } };
    });
  };

  const duplicateSection = (secId: string) => {
    const newId = `sec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    mutateDraft((prev) => {
      const arr = [...(prev.templates[templateKey] || [])];
      const idx = arr.findIndex((s) => s.id === secId);
      if (idx < 0) return prev;
      const clone: SectionInstance = {
        ...JSON.parse(JSON.stringify(arr[idx])),
        id: newId,
      };
      arr.splice(idx + 1, 0, clone);
      return { ...prev, templates: { ...prev.templates, [templateKey]: arr } };
    });
    setSelectedTarget({ kind: 'section', sectionId: newId });
  };

  const removeSection = (secId: string) => {
    mutateDraft((prev) => {
      const arr = (prev.templates[templateKey] || []).filter((s) => s.id !== secId);
      return { ...prev, templates: { ...prev.templates, [templateKey]: arr } };
    });
    setSelectedTarget({ kind: 'header' });
  };

  const shuffleSectionMedia = (secId: string) => {
    const seq = pickDramaticMediaSequence(MEDIA_POOL, 4, Date.now() % 97);
    mutateDraft((prev) => {
      const arr = (prev.templates[templateKey] || []).map((s) =>
        s.id === secId
          ? {
              ...s,
              media: {
                primaryId: seq[0] || s.media.primaryId,
                secondaryId: seq[1] || s.media.secondaryId,
                galleryIds: seq.slice(0, 4),
              },
            }
          : s
      );
      return { ...prev, templates: { ...prev.templates, [templateKey]: arr } };
    });
  };

  const updateSelectedSection = (patch: Partial<SectionInstance>) => {
    if (!selectedSection) return;
    mutateDraft((prev) => {
      const arr = (prev.templates[templateKey] || []).map((s) =>
        s.id === selectedSection.id ? { ...s, ...patch } : s
      );
      return { ...prev, templates: { ...prev.templates, [templateKey]: arr } };
    });
  };

  const updateSelectedSectionProps = (patch: Partial<SectionPropsData>) => {
    if (!selectedSection) return;
    updateSelectedSection({ props: { ...selectedSection.props, ...patch } });
  };

  const handleInsertSection = (def: SectionDefinition) => {
    const inst = createSectionInstance(def, currentSections.length + 1);
    mutateDraft((prev) => {
      const arr = [...(prev.templates[templateKey] || []), inst];
      return { ...prev, templates: { ...prev.templates, [templateKey]: arr } };
    });
    setSelectedTarget({ kind: 'section', sectionId: inst.id });
    setAddSectionOpen(false);
  };

  const filteredCatalog = useMemo(() => {
    const q = secSearch.trim().toLowerCase();
    return SECTIONS_CATALOG.filter((def) => {
      if (catFilter !== 'all' && def.category !== catFilter) return false;
      if (
        q &&
        !def.name.toLowerCase().includes(q) &&
        !def.specSummary.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [catFilter, secSearch]);

  const combinedMediaChoices = useMemo(() => {
    const map = new Map<string, { id: string; title: string; url: string }>();
    MEDIA_POOL.forEach((m) => map.set(m.id, { id: m.id, title: m.title, url: m.url }));
    cms.media.forEach((m) => {
      if (!m.archived && m.url) {
        map.set(m.id, { id: m.id, title: m.title, url: m.url });
      }
    });
    return Array.from(map.values());
  }, [cms.media]);

  if (!draftTheme) {
    return (
      <div className="p-8 rounded-lg bg-[#08080e] border border-white/[0.09] text-center text-xs text-zinc-400">
        {bn ? 'থিম লোড হচ্ছে...' : 'Loading storefront theme...'}
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-white/[0.09] bg-[#06060b] overflow-hidden flex flex-col min-h-[760px]">
      {/* Shopify 3-Pane Top Editor Toolbar */}
      <div className="px-3.5 py-2.5 bg-[#08080e] border-b border-white/[0.09] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (onBackToThemes) {
                onBackToThemes();
              } else {
                dispatch({ type: 'SET_ONLINE_STORE_SUBVIEW', payload: 'Themes' });
              }
            }}
            className="h-8 px-2.5 rounded bg-[#0d0d16] hover:bg-white/[0.08] border border-white/[0.1] text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{bn ? 'থিমসমূহ' : 'Themes'}</span>
          </button>

          {/* Theme Switcher Dropdown */}
          <select
            value={draftTheme.id}
            onChange={(e) => setActiveEditorThemeId(e.target.value)}
            className="h-8 px-2.5 rounded bg-[#06060b] border border-white/[0.1] text-xs font-semibold text-white outline-none cursor-pointer max-w-[200px]"
          >
            {cms.storeThemes
              .filter((t) => !t.archived)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.status === 'live' ? '● ' : '○ '}
                  {t.name}
                </option>
              ))}
          </select>

          {/* Page Template Switcher */}
          <div className="inline-flex p-0.5 rounded bg-[#06060b] border border-white/[0.09] text-xs">
            {TEMPLATES_ORDER.map((tpl) => (
              <button
                key={tpl}
                type="button"
                onClick={() => {
                  setTemplateKey(tpl);
                  dispatch({ type: 'SET_TEMPLATE_KEY', payload: tpl });
                  const firstId = draftTheme.templates?.[tpl]?.[0]?.id;
                  setSelectedTarget(firstId ? { kind: 'section', sectionId: firstId } : { kind: 'header' });
                }}
                className={`px-2.5 py-1 rounded font-medium cursor-pointer transition-colors ${
                  templateKey === tpl
                    ? 'bg-[#e11d48] text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {trTemplateKey(state.locale, tpl)}
              </button>
            ))}
          </div>
        </div>

        {/* Center Viewport & Interactive Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 rounded bg-[#06060b] border border-white/[0.09] text-xs">
            <button
              type="button"
              onClick={() => setInteractiveMode(false)}
              className={`px-2.5 py-1 rounded font-medium cursor-pointer ${
                !interactiveMode ? 'bg-white text-[#06060b] font-semibold' : 'text-zinc-400'
              }`}
            >
              {bn ? 'এডিটর' : 'Editor'}
            </button>
            <button
              type="button"
              onClick={() => setInteractiveMode(true)}
              className={`px-2.5 py-1 rounded font-medium cursor-pointer ${
                interactiveMode ? 'bg-emerald-500 text-[#06060b] font-semibold' : 'text-zinc-400'
              }`}
            >
              {bn ? 'লাইভ স্টোর' : 'Live Store'}
            </button>
          </div>

          <div className="inline-flex p-0.5 rounded bg-[#06060b] border border-white/[0.09]">
            <button
              type="button"
              onClick={() => setViewport('Desktop')}
              title="Desktop"
              className={`p-1.5 rounded cursor-pointer ${
                viewport === 'Desktop' ? 'bg-white text-black' : 'text-zinc-400'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewport('Tablet')}
              title="Tablet"
              className={`p-1.5 rounded cursor-pointer ${
                viewport === 'Tablet' ? 'bg-white text-black' : 'text-zinc-400'
              }`}
            >
              <Tablet className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewport('Mobile')}
              title="Mobile"
              className={`p-1.5 rounded cursor-pointer ${
                viewport === 'Mobile' ? 'bg-white text-black' : 'text-zinc-400'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right Undo / Revisions / Save Draft / Publish Live */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            title={bn ? 'পূর্বাবস্থায় ফিরুন' : 'Undo'}
            className="h-8 w-8 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-zinc-300 disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            title={bn ? 'পুনরায় করুন' : 'Redo'}
            className="h-8 w-8 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-zinc-300 disabled:opacity-35 cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setRevOpen(true)}
            title={bn ? 'রিভিশন ইতিহাস' : 'Revisions'}
            className="h-8 px-2.5 rounded bg-[#0d0d16] hover:bg-white/[0.08] border border-white/[0.09] text-xs text-[#facc15] inline-flex items-center gap-1 cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">{bn ? 'রিভিশন' : 'History'}</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveDraft()}
            className={`h-8 px-3 rounded text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border transition-colors ${
              dirty
                ? 'bg-white text-[#06060b] border-white'
                : 'bg-[#0d0d16] text-zinc-200 border-white/[0.12] hover:bg-white/[0.07]'
            }`}
          >
            <Save className="w-3.5 h-3.5" />
            <span>{bn ? 'সেভ ড্রাফট' : 'Save'}</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handlePublishLive()}
            className="h-8 px-3.5 rounded bg-[#e11d48] hover:bg-[#be123c] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{bn ? 'পাবলিশ লাইভ' : 'Publish'}</span>
          </button>
        </div>
      </div>

      {/* 3-Pane Workspace */}
      <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 min-h-[700px]">
        {/* LEFT PANE: Outline Tree & Theme Settings */}
        <aside className="xl:col-span-3 bg-[#08080e] border-b xl:border-b-0 xl:border-r border-white/[0.09] flex flex-col justify-between overflow-hidden">
          <div className="p-2.5 border-b border-white/[0.08] grid grid-cols-2 gap-1 bg-[#06060b]">
            <button
              type="button"
              onClick={() => setLeftTab('tree')}
              className={`h-8 rounded text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                leftTab === 'tree' ? 'bg-[#e11d48] text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{bn ? 'সেকশন ট্রি' : 'Sections'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setLeftTab('settings');
                setSelectedTarget({ kind: 'settings' });
              }}
              className={`h-8 rounded text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                leftTab === 'settings' ? 'bg-[#e11d48] text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              <span>{bn ? 'থিম সেটিংস' : 'Theme Settings'}</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-4">
            {leftTab === 'tree' ? (
              <>
                {/* Header Group */}
                <div className="space-y-1">
                  <div className="px-1 text-[10px] font-mono text-zinc-500 uppercase tracking-wider">
                    {bn ? 'হেডার গ্রুপ' : 'Header Group'}
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedTarget({ kind: 'announcement' })}
                    className={`w-full px-2.5 py-2 rounded-md border text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      selectedTarget.kind === 'announcement'
                        ? 'bg-[#e11d48]/15 border-[#e11d48] text-white'
                        : 'bg-[#0d0d16] border-white/[0.08] text-zinc-300 hover:bg-white/[0.04]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 truncate">
                      <Megaphone className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
                      <span className="truncate">
                        {bn ? 'অ্যানাউন্সমেন্ট বার' : 'Announcement Bar'}
                      </span>
                    </span>
                    <span
                      onClick={(e) => {
                        e.stopPropagation();
                        mutateDraft((prev) => ({
                          ...prev,
                          headerGroup: {
                            ...prev.headerGroup,
                            announcementEnabled: !prev.headerGroup.announcementEnabled,
                          },
                        }));
                      }}
                      className="text-zinc-400 hover:text-white"
                    >
                      {draftTheme.headerGroup.announcementEnabled ? (
                        <Eye className="w-3.5 h-3.5" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5 text-zinc-600" />
                      )}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedTarget({ kind: 'header' })}
                    className={`w-full px-2.5 py-2 rounded-md border text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      selectedTarget.kind === 'header'
                        ? 'bg-[#e11d48]/15 border-[#e11d48] text-white'
                        : 'bg-[#0d0d16] border-white/[0.08] text-zinc-300 hover:bg-white/[0.04]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 truncate">
                      <PanelTop className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      <span className="truncate">{bn ? 'হেডার ও মেনু' : 'Header & Nav'}</span>
                    </span>
                  </button>
                </div>

                {/* Template Sections */}
                <div className="space-y-1.5">
                  <div className="px-1 flex items-center justify-between text-[10px] font-mono text-zinc-500 uppercase tracking-wider">
                    <span>
                      {bn ? 'টেমপ্লেট সেকশন' : 'Template'} ({trTemplateKey(state.locale, templateKey)})
                    </span>
                    <span>{currentSections.length}</span>
                  </div>

                  <div className="space-y-1">
                    {currentSections.map((sec, idx) => {
                      const isSelected =
                        selectedTarget.kind === 'section' && selectedTarget.sectionId === sec.id;
                      return (
                        <div
                          key={sec.id}
                          onClick={() => setSelectedTarget({ kind: 'section', sectionId: sec.id })}
                          className={`px-2.5 py-2 rounded-md border text-xs flex items-center justify-between gap-1.5 cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#e11d48]/15 border-[#e11d48] text-white'
                              : 'bg-[#0d0d16] border-white/[0.08] text-zinc-300 hover:bg-white/[0.04]'
                          } ${!sec.visible ? 'opacity-50' : ''}`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-medium truncate">
                              {trSectionName(state.locale, sec.type, sec.name)}
                            </div>
                          </div>

                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-center gap-0.5 shrink-0"
                          >
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveSection(sec.id, -1)}
                              className="p-1 text-zinc-400 hover:text-white disabled:opacity-25 cursor-pointer"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === currentSections.length - 1}
                              onClick={() => moveSection(sec.id, 1)}
                              className="p-1 text-zinc-400 hover:text-white disabled:opacity-25 cursor-pointer"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleSectionVisible(sec.id)}
                              className="p-1 text-zinc-400 hover:text-white cursor-pointer"
                            >
                              {sec.visible ? (
                                <Eye className="w-3 h-3" />
                              ) : (
                                <EyeOff className="w-3 h-3 text-zinc-600" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => removeSection(sec.id)}
                              className="p-1 text-zinc-500 hover:text-[#e11d48] cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setAddSectionOpen(true)}
                    className="w-full h-9 rounded-md border border-dashed border-white/[0.18] hover:border-[#e11d48] bg-[#06060b] text-xs font-semibold text-zinc-200 hover:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#e11d48]" />
                    <span>{bn ? 'নতুন সেকশন যোগ করুন' : 'Add Section'}</span>
                  </button>
                </div>

                {/* Footer Group */}
                <div className="space-y-1">
                  <div className="px-1 text-[10px] font-mono text-zinc-500 uppercase tracking-wider">
                    {bn ? 'ফুটার গ্রুপ' : 'Footer Group'}
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedTarget({ kind: 'footer' })}
                    className={`w-full px-2.5 py-2 rounded-md border text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      selectedTarget.kind === 'footer'
                        ? 'bg-[#e11d48]/15 border-[#e11d48] text-white'
                        : 'bg-[#0d0d16] border-white/[0.08] text-zinc-300 hover:bg-white/[0.04]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 truncate">
                      <PanelBottom className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      <span className="truncate">{bn ? 'ফুটার ও নিউজলেটার' : 'Footer & Newsletter'}</span>
                    </span>
                  </button>
                </div>
              </>
            ) : (
              /* Global Theme Settings Form */
              <div className="space-y-4 text-xs">
                <div>
                  <label className="block font-mono text-[11px] text-zinc-400 mb-1.5">
                    {bn ? 'স্টোরফ্রন্ট সারফেস থিম' : 'Surface Palette'}
                  </label>
                  <div className="space-y-1.5">
                    {(['obsidian_dark', 'dhaka_chalk', 'raw_concrete'] as StorefrontSurfaceTheme[]).map(
                      (surf) => (
                        <button
                          key={surf}
                          type="button"
                          onClick={() =>
                            mutateDraft((prev) => ({
                              ...prev,
                              themeSettings: { ...prev.themeSettings, surfaceTheme: surf },
                            }))
                          }
                          className={`w-full px-3 py-2 rounded border text-left font-medium cursor-pointer ${
                            draftTheme.themeSettings.surfaceTheme === surf
                              ? 'border-[#e11d48] bg-[#e11d48]/15 text-white'
                              : 'border-white/[0.09] bg-[#0d0d16] text-zinc-300'
                          }`}
                        >
                          {surf === 'obsidian_dark'
                            ? bn
                              ? 'অবসিডিয়ান ডার্ক (#07070c)'
                              : 'Obsidian Dark (#07070c)'
                            : surf === 'dhaka_chalk'
                              ? bn
                                ? 'ঢাকা চক লাইট (#faf8f4)'
                                : 'Dhaka Chalk Light (#faf8f4)'
                              : bn
                                ? 'র কংক্রিট (#131418)'
                                : 'Raw Concrete (#131418)'}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div>
                  <label className="block font-mono text-[11px] text-zinc-400 mb-1.5">
                    {bn ? 'ব্র্যান্ড অ্যাকসেন্ট রঙ' : 'Accent Color'}
                  </label>
                  <div className="flex items-center gap-2">
                    {ACCENT_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() =>
                          mutateDraft((prev) => ({
                            ...prev,
                            themeSettings: { ...prev.themeSettings, accentHex: hex },
                          }))
                        }
                        style={{ backgroundColor: hex }}
                        className={`w-7 h-7 rounded border cursor-pointer ${
                          draftTheme.themeSettings.accentHex === hex
                            ? 'ring-2 ring-white border-white'
                            : 'border-white/20'
                        }`}
                      />
                    ))}
                    <input
                      type="color"
                      value={draftTheme.themeSettings.accentHex}
                      onChange={(e) =>
                        mutateDraft((prev) => ({
                          ...prev,
                          themeSettings: { ...prev.themeSettings, accentHex: e.target.value },
                        }))
                      }
                      className="w-8 h-7 bg-transparent border-0 cursor-pointer"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-mono text-[11px] text-zinc-400 mb-1">
                      {bn ? 'বাটন রেডিয়াস' : 'Button Style'}
                    </label>
                    <select
                      value={draftTheme.themeSettings.buttonRadius}
                      onChange={(e) =>
                        mutateDraft((prev) => ({
                          ...prev,
                          themeSettings: {
                            ...prev.themeSettings,
                            buttonRadius: e.target.value as 'sharp' | 'soft' | 'rounded',
                          },
                        }))
                      }
                      className="w-full h-8 px-2 rounded bg-[#06060b] border border-white/[0.1] text-white outline-none"
                    >
                      <option value="sharp">{bn ? 'শার্প (0px)' : 'Sharp'}</option>
                      <option value="soft">{bn ? 'সফট (6px)' : 'Soft'}</option>
                      <option value="rounded">{bn ? 'রাউন্ডেড' : 'Rounded'}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-mono text-[11px] text-zinc-400 mb-1">
                      {bn ? 'কার্ড রেশিও' : 'Card Ratio'}
                    </label>
                    <select
                      value={draftTheme.themeSettings.cardAspect}
                      onChange={(e) =>
                        mutateDraft((prev) => ({
                          ...prev,
                          themeSettings: {
                            ...prev.themeSettings,
                            cardAspect: e.target.value as '3:4' | '4:3' | '1:1',
                          },
                        }))
                      }
                      className="w-full h-8 px-2 rounded bg-[#06060b] border border-white/[0.1] text-white outline-none"
                    >
                      <option value="3:4">3:4</option>
                      <option value="4:3">4:3</option>
                      <option value="1:1">1:1</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-mono text-[11px] text-zinc-400 mb-1">
                      {bn ? 'ডিফল্ট স্টোর ভাষা' : 'Storefront Language'}
                    </label>
                    <select
                      value={draftTheme.themeSettings.defaultStoreLocale}
                      onChange={(e) =>
                        mutateDraft((prev) => ({
                          ...prev,
                          themeSettings: {
                            ...prev.themeSettings,
                            defaultStoreLocale: e.target.value as 'bn' | 'en',
                          },
                        }))
                      }
                      className="w-full h-8 px-2 rounded bg-[#06060b] border border-white/[0.1] text-white outline-none"
                    >
                      <option value="bn">বাংলা (BN)</option>
                      <option value="en">English (EN)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-mono text-[11px] text-zinc-400 mb-1">
                      {bn ? 'ফ্রি ডেলিভারি (৳)' : 'Free Shipping (৳)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={draftTheme.themeSettings.freeDeliveryThresholdBdt}
                      onChange={(e) =>
                        mutateDraft((prev) => ({
                          ...prev,
                          themeSettings: {
                            ...prev.themeSettings,
                            freeDeliveryThresholdBdt: Number(e.target.value) || 0,
                          },
                        }))
                      }
                      className="w-full h-8 px-2 rounded bg-[#06060b] border border-white/[0.1] font-mono text-white outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-mono text-[11px] text-zinc-400 mb-1">
                    {bn ? 'SEO টাইটেল (বাংলা)' : 'SEO Title (BN)'}
                  </label>
                  <input
                    type="text"
                    value={draftTheme.themeSettings.seoTitleBn}
                    onChange={(e) =>
                      mutateDraft((prev) => ({
                        ...prev,
                        themeSettings: { ...prev.themeSettings, seoTitleBn: e.target.value },
                      }))
                    }
                    className="w-full h-8 px-2.5 rounded bg-[#06060b] border border-white/[0.1] text-white outline-none"
                  />
                </div>

                <div className="space-y-1.5 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftTheme.themeSettings.codEnabled}
                      onChange={(e) =>
                        mutateDraft((prev) => ({
                          ...prev,
                          themeSettings: { ...prev.themeSettings, codEnabled: e.target.checked },
                        }))
                      }
                    />
                    <span>{bn ? 'ক্যাশ অন ডেলিভারি (COD) সক্রিয়' : 'Enable Cash on Delivery (COD)'}</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftTheme.themeSettings.nagadEnabled}
                      onChange={(e) =>
                        mutateDraft((prev) => ({
                          ...prev,
                          themeSettings: { ...prev.themeSettings, nagadEnabled: e.target.checked },
                        }))
                      }
                    />
                    <span>{bn ? 'নগদ (Nagad) পেমেন্ট সক্রিয়' : 'Enable Nagad Digital Pay'}</span>
                  </label>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* CENTER PANE: Real-Time Scaled Storefront Preview */}
        <main className="xl:col-span-6 bg-[#030307] p-3 sm:p-5 overflow-y-auto flex justify-center items-start">
          <div
            className="w-full min-h-[640px] border border-white/[0.1] shadow-2xl transition-all duration-200 overflow-hidden"
            style={{
              maxWidth:
                viewport === 'Mobile' ? '390px' : viewport === 'Tablet' ? '768px' : '100%',
            }}
          >
            <StorefrontLiveStage
              theme={draftTheme}
              templateKey={templateKey}
              viewport={viewport}
              interactiveMode={interactiveMode}
              selectedTarget={selectedTarget}
              onChangeTemplateKey={(nextTpl) => {
                setTemplateKey(nextTpl);
                dispatch({ type: 'SET_TEMPLATE_KEY', payload: nextTpl });
              }}
              onSelectTarget={setSelectedTarget}
              onMoveSection={moveSection}
              onToggleSectionVisible={toggleSectionVisible}
              onDuplicateSection={duplicateSection}
              onShuffleSection={shuffleSectionMedia}
            />
          </div>
        </main>

        {/* RIGHT PANE: Contextual Property Inspector */}
        <aside className="xl:col-span-3 bg-[#08080e] border-t xl:border-t-0 xl:border-l border-white/[0.09] flex flex-col overflow-y-auto p-4 space-y-4 text-xs">
          {selectedTarget.kind === 'announcement' && (
            <div className="space-y-3.5">
              <div className="pb-2 border-b border-white/[0.08] flex items-center gap-2 font-bold text-white">
                <Megaphone className="w-4 h-4 text-[#facc15]" />
                <span>{bn ? 'অ্যানাউন্সমেন্ট বার সেটিংস' : 'Announcement Bar'}</span>
              </div>

              <label className="flex items-center gap-2 cursor-pointer text-zinc-200">
                <input
                  type="checkbox"
                  checked={draftTheme.headerGroup.announcementEnabled}
                  onChange={(e) =>
                    mutateDraft((prev) => ({
                      ...prev,
                      headerGroup: { ...prev.headerGroup, announcementEnabled: e.target.checked },
                    }))
                  }
                />
                <span>{bn ? 'অ্যানাউন্সমেন্ট বার দেখান' : 'Show announcement bar'}</span>
              </label>

              <div>
                <label className="block font-mono text-[11px] text-zinc-400 mb-1">
                  {bn ? 'বাংলা বার্তা' : 'Announcement Text (BN)'}
                </label>
                <textarea
                  rows={2}
                  value={draftTheme.headerGroup.announcementTextBn}
                  onChange={(e) =>
                    mutateDraft((prev) => ({
                      ...prev,
                      headerGroup: { ...prev.headerGroup, announcementTextBn: e.target.value },
                    }))
                  }
                  className="w-full p-2.5 rounded bg-[#06060b] border border-white/[0.1] text-white outline-none"
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] text-zinc-400 mb-1">
                  {bn ? 'ইংরেজি বার্তা' : 'Announcement Text (EN)'}
                </label>
                <input
                  type="text"
                  value={draftTheme.headerGroup.announcementTextEn}
                  onChange={(e) =>
                    mutateDraft((prev) => ({
                      ...prev,
                      headerGroup: { ...prev.headerGroup, announcementTextEn: e.target.value },
                    }))
                  }
                  className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/[0.1] text-white outline-none"
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] text-zinc-400 mb-1">
                  {bn ? 'লিংক URL' : 'Target Link URL'}
                </label>
                <input
                  type="text"
                  value={draftTheme.headerGroup.announcementUrl}
                  onChange={(e) =>
                    mutateDraft((prev) => ({
                      ...prev,
                      headerGroup: { ...prev.headerGroup, announcementUrl: e.target.value },
                    }))
                  }
                  className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/[0.1] font-mono text-white outline-none"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer text-zinc-300">
                <input
                  type="checkbox"
                  checked={draftTheme.headerGroup.announcementDismissible}
                  onChange={(e) =>
                    mutateDraft((prev) => ({
                      ...prev,
                      headerGroup: { ...prev.headerGroup, announcementDismissible: e.target.checked },
                    }))
                  }
                />
                <span>{bn ? 'ক্রেতা বন্ধ করতে পারবেন' : 'Allow visitor to dismiss'}</span>
              </label>
            </div>
          )}

          {selectedTarget.kind === 'header' && (
            <div className="space-y-3.5">
              <div className="pb-2 border-b border-white/[0.08] flex items-center gap-2 font-bold text-white">
                <PanelTop className="w-4 h-4 text-[#e11d48]" />
                <span>{bn ? 'হেডার ও নেভিগেশন' : 'Header & Navigation'}</span>
              </div>

              <div>
                <label className="block font-mono text-[11px] text-zinc-400 mb-1">
                  {bn ? 'ব্র্যান্ড নাম (বাংলা)' : 'Brand Wordmark (BN)'}
                </label>
                <input
                  type="text"
                  value={draftTheme.headerGroup.brandTitleBn}
                  onChange={(e) =>
                    mutateDraft((prev) => ({
                      ...prev,
                      headerGroup: { ...prev.headerGroup, brandTitleBn: e.target.value },
                    }))
                  }
                  className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/[0.1] text-white outline-none"
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] text-zinc-400 mb-1">
                  {bn ? 'ব্র্যান্ড নাম (ইংরেজি)' : 'Brand Wordmark (EN)'}
                </label>
                <input
                  type="text"
                  value={draftTheme.headerGroup.brandTitleEn}
                  onChange={(e) =>
                    mutateDraft((prev) => ({
                      ...prev,
                      headerGroup: { ...prev.headerGroup, brandTitleEn: e.target.value },
                    }))
                  }
                  className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/[0.1] text-white outline-none"
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] text-zinc-400 mb-1">
                  {bn ? 'সিঙ্কড নেভিগেশন মেনু (CMS Menus)' : 'Navigation Menu (CMS Menus)'}
                </label>
                <select
                  value={draftTheme.headerGroup.menuId}
                  onChange={(e) =>
                    mutateDraft((prev) => ({
                      ...prev,
                      headerGroup: { ...prev.headerGroup, menuId: e.target.value },
                    }))
                  }
                  className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/[0.1] text-white outline-none"
                >
                  {cms.menus
                    .filter((m) => !m.archived)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.items.length})
                      </option>
                    ))}
                </select>
              </div>

              <div className="space-y-2 pt-1 text-zinc-300">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftTheme.headerGroup.stickyHeader}
                    onChange={(e) =>
                      mutateDraft((prev) => ({
                        ...prev,
                        headerGroup: { ...prev.headerGroup, stickyHeader: e.target.checked },
                      }))
                    }
                  />
                  <span>{bn ? 'স্টিকি হেডার' : 'Sticky header on scroll'}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftTheme.headerGroup.showSearch}
                    onChange={(e) =>
                      mutateDraft((prev) => ({
                        ...prev,
                        headerGroup: { ...prev.headerGroup, showSearch: e.target.checked },
                      }))
                    }
                  />
                  <span>{bn ? 'সার্চ আইকন দেখান' : 'Show search trigger'}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftTheme.headerGroup.showBag}
                    onChange={(e) =>
                      mutateDraft((prev) => ({
                        ...prev,
                        headerGroup: { ...prev.headerGroup, showBag: e.target.checked },
                      }))
                    }
                  />
                  <span>{bn ? 'শপিং ব্যাগ বাটন দেখান' : 'Show shopping bag'}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftTheme.headerGroup.showLanguageSwitch}
                    onChange={(e) =>
                      mutateDraft((prev) => ({
                        ...prev,
                        headerGroup: { ...prev.headerGroup, showLanguageSwitch: e.target.checked },
                      }))
                    }
                  />
                  <span>{bn ? 'বাংলা / EN বাটন দেখান' : 'Show BN/EN language switch'}</span>
                </label>
              </div>
            </div>
          )}

          {selectedTarget.kind === 'footer' && (
            <div className="space-y-3.5">
              <div className="pb-2 border-b border-white/[0.08] flex items-center gap-2 font-bold text-white">
                <PanelBottom className="w-4 h-4 text-[#e11d48]" />
                <span>{bn ? 'ফুটার ও নিউজলেটার' : 'Footer & Newsletter'}</span>
              </div>

              <div>
                <label className="block font-mono text-[11px] text-zinc-400 mb-1">
                  {bn ? 'ফুটার মেনু (CMS Menus)' : 'Footer Menu'}
                </label>
                <select
                  value={draftTheme.footerGroup.menuId}
                  onChange={(e) =>
                    mutateDraft((prev) => ({
                      ...prev,
                      footerGroup: { ...prev.footerGroup, menuId: e.target.value },
                    }))
                  }
                  className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/[0.1] text-white outline-none"
                >
                  {cms.menus
                    .filter((m) => !m.archived)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.items.length})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block font-mono text-[11px] text-zinc-400 mb-1">
                  {bn ? 'ব্র্যান্ড পরিচিতি (বাংলা)' : 'Brand Blurb (BN)'}
                </label>
                <textarea
                  rows={2}
                  value={draftTheme.footerGroup.brandBlurbBn}
                  onChange={(e) =>
                    mutateDraft((prev) => ({
                      ...prev,
                      footerGroup: { ...prev.footerGroup, brandBlurbBn: e.target.value },
                    }))
                  }
                  className="w-full p-2.5 rounded bg-[#06060b] border border-white/[0.1] text-white outline-none"
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] text-zinc-400 mb-1">
                  {bn ? 'ব্র্যান্ড পরিচিতি (EN)' : 'Brand Blurb (EN)'}
                </label>
                <textarea
                  rows={2}
                  value={draftTheme.footerGroup.brandBlurbEn}
                  onChange={(e) =>
                    mutateDraft((prev) => ({
                      ...prev,
                      footerGroup: { ...prev.footerGroup, brandBlurbEn: e.target.value },
                    }))
                  }
                  className="w-full p-2.5 rounded bg-[#06060b] border border-white/[0.1] text-white outline-none"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer text-zinc-300">
                <input
                  type="checkbox"
                  checked={draftTheme.footerGroup.showNewsletter}
                  onChange={(e) =>
                    mutateDraft((prev) => ({
                      ...prev,
                      footerGroup: { ...prev.footerGroup, showNewsletter: e.target.checked },
                    }))
                  }
                />
                <span>{bn ? 'নিউজলেটার ফর্ম দেখান' : 'Show newsletter signup'}</span>
              </label>

              {draftTheme.footerGroup.showNewsletter && (
                <div>
                  <label className="block font-mono text-[11px] text-zinc-400 mb-1">
                    {bn ? 'নিউজলেটার শিরোনাম (বাংলা)' : 'Newsletter Title (BN)'}
                  </label>
                  <input
                    type="text"
                    value={draftTheme.footerGroup.newsletterTitleBn}
                    onChange={(e) =>
                      mutateDraft((prev) => ({
                        ...prev,
                        footerGroup: { ...prev.footerGroup, newsletterTitleBn: e.target.value },
                      }))
                    }
                    className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/[0.1] text-white outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block font-mono text-[11px] text-zinc-400 mb-1">
                  {bn ? 'কপিরাইট লাইন' : 'Copyright Text'}
                </label>
                <input
                  type="text"
                  value={draftTheme.footerGroup.copyrightText}
                  onChange={(e) =>
                    mutateDraft((prev) => ({
                      ...prev,
                      footerGroup: { ...prev.footerGroup, copyrightText: e.target.value },
                    }))
                  }
                  className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/[0.1] font-mono text-white outline-none"
                />
              </div>
            </div>
          )}

          {selectedTarget.kind === 'settings' && (
            <div className="space-y-3 text-zinc-300">
              <div className="pb-2 border-b border-white/[0.08] flex items-center gap-2 font-bold text-white">
                <Settings className="w-4 h-4 text-[#facc15]" />
                <span>{bn ? 'থিম সেটিংস সক্রিয়' : 'Global Theme Settings'}</span>
              </div>
              <p className="text-zinc-400 leading-relaxed">
                {bn
                  ? 'বাম প্যানেল থেকে রঙ, সারফেস থিম, ফ্রি ডেলিভারি লিমিট এবং পেমেন্ট পদ্ধতি পরিবর্তন করুন।'
                  : 'Adjust surface palette, accent colors, card aspect ratio, and delivery thresholds from the left panel.'}
              </p>
              <button
                type="button"
                onClick={() => setLeftTab('tree')}
                className="h-8 px-3 rounded bg-[#0d0d16] border border-white/[0.1] text-xs font-medium text-white cursor-pointer"
              >
                {bn ? 'সেকশন ট্রিতে ফিরে যান' : 'Back to Sections Tree'}
              </button>
            </div>
          )}

          {selectedTarget.kind === 'section' && selectedSection && (
            <div className="space-y-3.5">
              <div className="pb-2 border-b border-white/[0.08] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-white truncate">
                    {trSectionName(state.locale, selectedSection.type, selectedSection.name)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => shuffleSectionMedia(selectedSection.id)}
                    className="h-7 px-2 rounded bg-[#0d0d16] hover:bg-white/[0.08] border border-white/[0.1] text-[11px] text-[#facc15] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>{bn ? 'শাফল' : 'Shuffle'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => duplicateSection(selectedSection.id)}
                    className="h-7 px-2 rounded bg-[#0d0d16] hover:bg-white/[0.08] border border-white/[0.1] text-[11px] text-zinc-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{bn ? 'ডুপ্লিকেট' : 'Clone'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeSection(selectedSection.id)}
                    className="h-7 px-2 rounded bg-[#0d0d16] hover:bg-red-950/60 border border-white/[0.1] text-[11px] text-zinc-300 hover:text-[#e11d48] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{bn ? 'মুছুন' : 'Delete'}</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-mono text-[11px] text-zinc-400 mb-1">
                  {bn ? 'শিরোনাম (Heading)' : 'Heading'}
                </label>
                <input
                  type="text"
                  value={selectedSection.props.heading}
                  onChange={(e) => updateSelectedSectionProps({ heading: e.target.value })}
                  className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/[0.1] text-white outline-none"
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] text-zinc-400 mb-1">
                  {bn ? 'বাংলা সাবটাইটেল' : 'Bangla Subtitle'}
                </label>
                <input
                  type="text"
                  value={selectedSection.props.subtitleBn || ''}
                  onChange={(e) => updateSelectedSectionProps({ subtitleBn: e.target.value })}
                  placeholder={bn ? 'স্টোরফ্রন্টের জন্য বাংলা শিরোনাম...' : 'Bangla display headline...'}
                  className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/[0.1] text-white outline-none"
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] text-zinc-400 mb-1">
                  {bn ? 'আইব্রো ট্যাগ (Eyebrow)' : 'Eyebrow Label'}
                </label>
                <input
                  type="text"
                  value={selectedSection.props.eyebrow}
                  onChange={(e) => updateSelectedSectionProps({ eyebrow: e.target.value })}
                  className="w-full h-8 px-2.5 rounded bg-[#06060b] border border-white/[0.1] font-mono text-white outline-none"
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] text-zinc-400 mb-1">
                  {bn ? 'বিবরণ (Subheading)' : 'Subheading'}
                </label>
                <textarea
                  rows={2}
                  value={selectedSection.props.subheading}
                  onChange={(e) => updateSelectedSectionProps({ subheading: e.target.value })}
                  className="w-full p-2.5 rounded bg-[#06060b] border border-white/[0.1] text-white outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-mono text-[11px] text-zinc-400 mb-1">
                    {bn ? 'বাটন টেক্সট' : 'CTA Label'}
                  </label>
                  <input
                    type="text"
                    value={selectedSection.props.ctaLabel}
                    onChange={(e) => updateSelectedSectionProps({ ctaLabel: e.target.value })}
                    className="w-full h-8 px-2.5 rounded bg-[#06060b] border border-white/[0.1] text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[11px] text-zinc-400 mb-1">
                    {bn ? 'সেকেন্ডারি বাটন' : 'Secondary CTA'}
                  </label>
                  <input
                    type="text"
                    value={selectedSection.props.secondaryCtaLabel || ''}
                    onChange={(e) =>
                      updateSelectedSectionProps({ secondaryCtaLabel: e.target.value })
                    }
                    className="w-full h-8 px-2.5 rounded bg-[#06060b] border border-white/[0.1] text-white outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <div>
                  <label className="block font-mono text-[10px] text-zinc-400 mb-1">
                    {bn ? 'ঘনত্ব' : 'Density'}
                  </label>
                  <select
                    value={selectedSection.density}
                    onChange={(e) =>
                      updateSelectedSection({ density: e.target.value as LayoutDensity })
                    }
                    className="w-full h-8 px-1.5 rounded bg-[#06060b] border border-white/[0.1] text-[11px] text-white outline-none"
                  >
                    {(['Compact', 'Balanced', 'Expansive'] as LayoutDensity[]).map((d) => (
                      <option key={d} value={d}>
                        {trDensity(state.locale, d)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-mono text-[10px] text-zinc-400 mb-1">
                    {bn ? 'মোশন' : 'Motion'}
                  </label>
                  <select
                    value={selectedSection.motionPreset}
                    onChange={(e) =>
                      updateSelectedSection({ motionPreset: e.target.value as MotionPreset })
                    }
                    className="w-full h-8 px-1.5 rounded bg-[#06060b] border border-white/[0.1] text-[11px] text-white outline-none"
                  >
                    {(['Crisp Static', 'Subtle Glide', 'Cinema Reel'] as MotionPreset[]).map((m) => (
                      <option key={m} value={m}>
                        {trMotion(state.locale, m)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-mono text-[10px] text-zinc-400 mb-1">
                    {bn ? 'টোন' : 'Tone'}
                  </label>
                  <select
                    value={selectedSection.props.accentTone}
                    onChange={(e) =>
                      updateSelectedSectionProps({
                        accentTone: e.target.value as SectionPropsData['accentTone'],
                      })
                    }
                    className="w-full h-8 px-1.5 rounded bg-[#06060b] border border-white/[0.1] text-[11px] text-white outline-none"
                  >
                    {(['crimson', 'gold', 'obsidian', 'chalk'] as SectionPropsData['accentTone'][]).map(
                      (tone) => (
                        <option key={tone} value={tone}>
                          {trAccentTone(state.locale, tone)}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              {/* Media Picker Card */}
              <div className="p-2.5 rounded-md bg-[#06060b] border border-white/[0.09] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-zinc-400">
                    {bn ? 'প্রাইমারি মিডিয়া' : 'Primary Media'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMediaPickerOpen(true)}
                    className="text-[11px] font-semibold text-[#e11d48] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ImageIcon className="w-3 h-3" />
                    <span>{bn ? 'মিডিয়া পরিবর্তন' : 'Choose Image'}</span>
                  </button>
                </div>
                <div className="h-24 rounded overflow-hidden bg-black border border-white/[0.07]">
                  <img
                    src={resolveMedia(selectedSection.media.primaryId).url}
                    alt={selectedSection.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              {/* SKU Product Binding */}
              <div className="p-2.5 rounded-md bg-[#06060b] border border-white/[0.09] space-y-2">
                <div className="font-mono text-[11px] text-zinc-400">
                  {bn ? 'সংযুক্ত পণ্য (SKU Binding)' : 'Bound Vault SKUs'}
                </div>
                <div className="max-h-36 overflow-y-auto space-y-1">
                  {vault.products
                    .filter((p) => !p.archived)
                    .slice(0, 8)
                    .map((p) => {
                      const bound = (selectedSection.props.boundSkuCodes || []).includes(p.sku);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            const cur = selectedSection.props.boundSkuCodes || [];
                            const next = bound
                              ? cur.filter((c) => c !== p.sku)
                              : [...cur, p.sku];
                            updateSelectedSectionProps({ boundSkuCodes: next });
                          }}
                          className={`w-full px-2 py-1.5 rounded text-left text-[11px] flex items-center justify-between gap-2 cursor-pointer border ${
                            bound
                              ? 'bg-[#e11d48]/15 border-[#e11d48] text-white'
                              : 'bg-[#08080e] border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          <span className="truncate">{p.title}</span>
                          <span className="font-mono text-[10px] shrink-0">
                            {bound ? <Check className="w-3 h-3 text-[#e11d48]" /> : p.sku}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Add Section Modal (26 Catalog Sections) */}
      {addSectionOpen && (
        <div
          className="fixed inset-0 z-[90] bg-black/80 flex items-center justify-center p-4"
          onClick={() => setAddSectionOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl bg-[#08080e] border border-white/[0.12] rounded-xl overflow-hidden text-white shadow-2xl max-h-[85vh] flex flex-col"
          >
            <div className="px-5 py-3.5 border-b border-white/[0.09] flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold">
                  {bn ? 'টেমপ্লেটে নতুন সেকশন যোগ করুন' : 'Add Section to Front Page'}
                </div>
                <div className="text-[11px] font-mono text-zinc-400">
                  {trTemplateKey(state.locale, templateKey)} · {filteredCatalog.length} / {SECTIONS_CATALOG.length}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 px-2.5 h-8 rounded bg-[#06060b] border border-white/[0.1]">
                  <Search className="w-3.5 h-3.5 text-zinc-500" />
                  <input
                    type="text"
                    value={secSearch}
                    onChange={(e) => setSecSearch(e.target.value)}
                    placeholder={bn ? 'সেকশন খুঁজুন...' : 'Search sections...'}
                    className="bg-transparent text-xs outline-none w-36"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setAddSectionOpen(false)}
                  className="w-8 h-8 rounded bg-[#0d0d16] border border-white/[0.1] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="px-5 py-2.5 border-b border-white/[0.08] flex flex-wrap gap-1.5 bg-[#06060b]">
              {SECTION_CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCatFilter(c.id)}
                  className={`px-2.5 py-1 rounded text-xs cursor-pointer ${
                    catFilter === c.id ? 'bg-[#e11d48] text-white font-semibold' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredCatalog.map((def, idx) => {
                const thumb = resolveMedia(MEDIA_POOL[idx % MEDIA_POOL.length]?.id);
                return (
                  <button
                    key={def.type}
                    type="button"
                    onClick={() => handleInsertSection(def)}
                    className="text-left rounded-lg border border-white/[0.09] hover:border-[#e11d48] bg-[#0d0d16] overflow-hidden flex flex-col justify-between transition-colors cursor-pointer group"
                  >
                    <div className="h-28 bg-black relative overflow-hidden">
                      <img
                        src={thumb.url}
                        alt={def.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0d0d16] via-transparent to-transparent" />
                      <div className="absolute bottom-2 left-2.5 right-2.5 text-xs font-bold text-white truncate">
                        {trSectionName(state.locale, def.type, def.name)}
                      </div>
                    </div>
                    <div className="p-3 space-y-1">
                      <div className="text-[11px] text-zinc-400 line-clamp-2">{def.specSummary}</div>
                      <div className="text-[10px] font-mono text-[#e11d48] pt-1">
                        + {bn ? 'যোগ করুন' : 'Insert Section'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Media Library Picker Modal */}
      {mediaPickerOpen && selectedSection && (
        <div
          className="fixed inset-0 z-[90] bg-black/80 flex items-center justify-center p-4"
          onClick={() => setMediaPickerOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl bg-[#08080e] border border-white/[0.12] rounded-xl overflow-hidden text-white shadow-2xl max-h-[82vh] flex flex-col"
          >
            <div className="px-5 py-3.5 border-b border-white/[0.09] flex items-center justify-between">
              <div className="text-sm font-bold">
                {bn ? 'মিডিয়া লাইব্রেরি থেকে ছবি নির্বাচন করুন' : 'Select Media Asset'}
              </div>
              <button
                type="button"
                onClick={() => setMediaPickerOpen(false)}
                className="w-8 h-8 rounded bg-[#0d0d16] border border-white/[0.1] flex items-center justify-center text-zinc-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {combinedMediaChoices.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    updateSelectedSection({
                      media: { ...selectedSection.media, primaryId: item.id },
                    });
                    setMediaPickerOpen(false);
                  }}
                  className={`rounded-lg border overflow-hidden text-left cursor-pointer transition-colors ${
                    selectedSection.media.primaryId === item.id
                      ? 'border-[#e11d48] ring-1 ring-[#e11d48]'
                      : 'border-white/[0.09] hover:border-white/30'
                  }`}
                >
                  <div className="aspect-[4/3] bg-black">
                    <img
                      src={item.url}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-2 text-[11px] font-medium truncate bg-[#0d0d16]">
                    {item.title}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {revOpen && (
        <RevisionsDrawer
          open={revOpen}
          collection="store_themes"
          docId={draftTheme.id}
          title={draftTheme.name}
          onClose={() => setRevOpen(false)}
        />
      )}
    </div>
  );
};
