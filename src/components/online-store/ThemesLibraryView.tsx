import React, { useMemo, useState } from 'react';
import {
  Archive,
  Check,
  Code2,
  Copy,
  Download,
  Edit3,
  Eye,
  Globe,
  History,
  Maximize2,
  Monitor,
  Play,
  Plus,
  RotateCcw,
  Smartphone,
  Tablet,
  Upload,
  X,
} from 'lucide-react';
import { DEFAULT_RAWX_TOKENS, buildLiquidThemePreview } from '../../data/rawxHeavyTheme';
import {
  archiveCmsRecord,
  createBlankStoreTheme,
  duplicateStoreTheme,
  publishStoreThemeLive,
  restoreCmsRecord,
  saveStoreThemeDraft,
  setActiveEditorThemeId,
  useCmsGateway,
} from '../../engine/cmsSyncGateway';
import { trTemplateKey } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { TemplatePageKey, ViewportMode } from '../../types/builder';
import { StorefrontSurfaceTheme, StoreThemeRecord } from '../../types/cms';
import { RevisionsDrawer } from '../cms/RevisionsDrawer';
import { StorefrontLiveStage } from './StorefrontLiveStage';

interface ThemesLibraryViewProps {
  onOpenCustomizer?: (themeId: string) => void;
}

const TEMPLATES_ORDER: TemplatePageKey[] = ['Home', 'Collection', 'Product', 'Story'];

export const ThemesLibraryView: React.FC<ThemesLibraryViewProps> = ({ onOpenCustomizer }) => {
  const { state, dispatch } = useBuilderStore();
  const cms = useCmsGateway();
  const bn = state.locale === 'bn';

  const [archiveTab, setArchiveTab] = useState<'active' | 'archived'>('active');
  const [previewThemeId, setPreviewThemeId] = useState<string | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<TemplatePageKey>('Home');
  const [previewViewport, setPreviewViewport] = useState<ViewportMode>('Desktop');

  const [revTarget, setRevTarget] = useState<{ id: string; title: string } | null>(null);
  const [renameTarget, setRenameTarget] = useState<StoreThemeRecord | null>(null);
  const [renameInput, setRenameInput] = useState('');

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addMode, setAddMode] = useState<'blank' | 'import'>('blank');
  const [newThemeName, setNewThemeName] = useState('');
  const [newSurfaceTheme, setNewSurfaceTheme] = useState<StorefrontSurfaceTheme>('obsidian_dark');
  const [importJsonText, setImportJsonText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const [codeExportTheme, setCodeExportTheme] = useState<StoreThemeRecord | null>(null);
  const [codeTab, setCodeTab] = useState<'json' | 'liquid'>('json');
  const [copiedCode, setCopiedCode] = useState(false);

  const allThemes = cms.storeThemes;

  const liveTheme = useMemo(
    () => allThemes.find((t) => t.status === 'live' && !t.archived) || allThemes[0] || null,
    [allThemes]
  );

  const libraryThemes = useMemo(() => {
    return allThemes.filter((t) => {
      if (archiveTab === 'archived') return Boolean(t.archived);
      if (t.archived) return false;
      return liveTheme ? t.id !== liveTheme.id : true;
    });
  }, [allThemes, archiveTab, liveTheme]);

  const previewTheme = useMemo(
    () => (previewThemeId ? allThemes.find((t) => t.id === previewThemeId) || liveTheme : null),
    [allThemes, previewThemeId, liveTheme]
  );

  const archivedCount = useMemo(() => allThemes.filter((t) => Boolean(t.archived)).length, [allThemes]);

  const handleOpenCustomize = (themeId: string) => {
    setActiveEditorThemeId(themeId);
    if (onOpenCustomizer) {
      onOpenCustomizer(themeId);
    } else {
      dispatch({ type: 'SET_ONLINE_STORE_SUBVIEW', payload: 'Live Customizer' });
    }
  };

  const handlePublish = async (theme: StoreThemeRecord) => {
    await publishStoreThemeLive(theme.id);
    dispatch({
      type: 'SET_TOAST',
      payload: bn
        ? `"${theme.name}" লাইভ থিম হিসেবে পাবলিশ হয়েছে`
        : `"${theme.name}" is now Live on storefront`,
    });
  };

  const handleDuplicate = async (theme: StoreThemeRecord) => {
    const copy = await duplicateStoreTheme(theme.id);
    if (copy) {
      dispatch({
        type: 'SET_TOAST',
        payload: bn ? `"${copy.name}" ড্রাফট তৈরি হয়েছে` : `Duplicated as "${copy.name}"`,
      });
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget || !renameInput.trim()) return;
    await saveStoreThemeDraft(
      { ...renameTarget, name: renameInput.trim() },
      'update'
    );
    dispatch({
      type: 'SET_TOAST',
      payload: bn ? 'থিমের নাম হালনাগাদ হয়েছে' : 'Theme renamed & synced',
    });
    setRenameTarget(null);
  };

  const handleCreateOrImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportError(null);
    if (addMode === 'blank') {
      const created = await createBlankStoreTheme(
        newThemeName.trim() || (bn ? 'নতুন ঢাকা থিম' : 'New Dhaka Storefront'),
        newSurfaceTheme
      );
      setNewThemeName('');
      setAddModalOpen(false);
      setActiveEditorThemeId(created.id);
      dispatch({
        type: 'SET_TOAST',
        payload: bn ? `নতুন থিম "${created.name}" তৈরি হয়েছে` : `Created draft theme "${created.name}"`,
      });
      return;
    }

    try {
      const parsed = JSON.parse(importJsonText);
      const templates = parsed?.templates || parsed;
      const valid = TEMPLATES_ORDER.every((k) => Array.isArray(templates?.[k]));
      if (!valid) {
        setImportError(
          bn
            ? 'JSON-এ Home, Collection, Product এবং Story অ্যারে থাকতে হবে।'
            : 'JSON must contain Home, Collection, Product, and Story template arrays.'
        );
        return;
      }
      const created = await createBlankStoreTheme(
        parsed?.name || newThemeName.trim() || 'Imported Shopify Theme',
        parsed?.themeSettings?.surfaceTheme || 'obsidian_dark'
      );
      const merged: StoreThemeRecord = {
        ...created,
        headerGroup: parsed?.headerGroup ? { ...created.headerGroup, ...parsed.headerGroup } : created.headerGroup,
        footerGroup: parsed?.footerGroup ? { ...created.footerGroup, ...parsed.footerGroup } : created.footerGroup,
        themeSettings: parsed?.themeSettings
          ? { ...created.themeSettings, ...parsed.themeSettings }
          : created.themeSettings,
        templates,
      };
      await saveStoreThemeDraft(merged, 'update');
      setImportJsonText('');
      setNewThemeName('');
      setAddModalOpen(false);
      setActiveEditorThemeId(merged.id);
      dispatch({
        type: 'SET_TOAST',
        payload: bn ? `থিম ইম্পোর্ট ও সিঙ্ক সম্পন্ন (${merged.name})` : `Imported theme "${merged.name}"`,
      });
    } catch (err) {
      setImportError(
        err instanceof Error
          ? err.message
          : bn
            ? 'সঠিক JSON প্রদান করুন'
            : 'Invalid JSON payload'
      );
    }
  };

  const exportStringForModal = useMemo(() => {
    if (!codeExportTheme) return '';
    if (codeTab === 'json') {
      return JSON.stringify(
        {
          schemaVersion: '4.0.0',
          name: codeExportTheme.name,
          displayVersion: codeExportTheme.displayVersion,
          headerGroup: codeExportTheme.headerGroup,
          footerGroup: codeExportTheme.footerGroup,
          themeSettings: codeExportTheme.themeSettings,
          templates: codeExportTheme.templates,
        },
        null,
        2
      );
    }
    return buildLiquidThemePreview({
      templateKey: 'Home',
      sections: codeExportTheme.templates.Home || [],
      tokens: {
        ...DEFAULT_RAWX_TOKENS,
        crimsonAccent: codeExportTheme.themeSettings.accentHex || DEFAULT_RAWX_TOKENS.crimsonAccent,
      },
      moodId:
        codeExportTheme.themeSettings.surfaceTheme === 'dhaka_chalk'
          ? 'orthodox_trilingual'
          : 'obsidian_brutalist',
    });
  }, [codeExportTheme, codeTab]);

  const handleDownloadExport = () => {
    if (!codeExportTheme) return;
    const ext = codeTab === 'json' ? 'json' : 'liquid';
    const blob = new Blob([exportStringForModal], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${codeExportTheme.id}-${codeTab}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyExport = () => {
    if (!exportStringForModal) return;
    navigator.clipboard?.writeText(exportStringForModal).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1600);
  };

  const formatSurfaceLabel = (s: StorefrontSurfaceTheme) => {
    if (s === 'dhaka_chalk') return bn ? 'ঢাকা চক (লাইট)' : 'Dhaka Chalk Light';
    if (s === 'raw_concrete') return bn ? 'র কংক্রিট' : 'Raw Concrete';
    return bn ? 'অবসিডিয়ান ডার্ক' : 'Obsidian Dark';
  };

  return (
    <div className="space-y-5">
      {/* Shopify Themes Header Bar */}
      <div className="hh-section-shell rounded-lg p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono text-zinc-400 flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
            <span>
              {bn
                ? 'অনলাইন স্টোর · থিম লাইব্রেরি ও রিয়েল-টাইম সিঙ্ক'
                : 'ONLINE STORE · THEMES LIBRARY & LIVE SYNC'}
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight mt-0.5">
            {bn ? 'থিমসমূহ (Themes)' : 'Themes'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 rounded-md bg-[#06060b] border border-white/[0.09] text-xs">
            <button
              type="button"
              onClick={() => setArchiveTab('active')}
              className={`px-3 py-1.5 rounded font-medium cursor-pointer transition-colors ${
                archiveTab === 'active'
                  ? 'bg-[#e11d48] text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {bn ? `সক্রিয় (${allThemes.length - archivedCount})` : `Active (${allThemes.length - archivedCount})`}
            </button>
            <button
              type="button"
              onClick={() => setArchiveTab('archived')}
              className={`px-3 py-1.5 rounded font-medium cursor-pointer transition-colors ${
                archiveTab === 'archived'
                  ? 'bg-[#e11d48] text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {bn ? `আর্কাইভ (${archivedCount})` : `Archived (${archivedCount})`}
            </button>
          </div>

          {liveTheme && (
            <button
              type="button"
              onClick={() => {
                setPreviewTemplate('Home');
                setPreviewViewport('Desktop');
                setPreviewThemeId(liveTheme.id);
              }}
              className="h-9 px-3.5 rounded-md bg-[#0d0d16] hover:bg-white/[0.07] border border-white/[0.12] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Globe className="w-3.5 h-3.5 text-emerald-400" />
              <span>{bn ? 'লাইভ স্টোর দেখুন' : 'View Live Store'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setAddMode('blank');
              setImportError(null);
              setAddModalOpen(true);
            }}
            className="h-9 px-3.5 rounded-md bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{bn ? 'নতুন থিম যোগ করুন' : 'Add Theme'}</span>
          </button>
        </div>
      </div>

      {/* Current Live Theme Hero Card (Shopify Current Theme layout) */}
      {liveTheme && archiveTab === 'active' && (
        <div className="hh-section-shell rounded-lg overflow-hidden border border-white/[0.1]">
          <div className="px-5 py-3 border-b border-white/[0.09] bg-[#08080e] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
              <span className="font-semibold text-white">
                {bn ? 'বর্তমান লাইভ থিম' : 'Current Theme'}
              </span>
              <span className="text-zinc-500 font-mono text-[11px]">
                · {liveTheme.displayVersion} · v{liveTheme.version}
              </span>
            </div>
            <div className="text-[11px] font-mono text-zinc-400">
              {liveTheme.publishedAt
                ? `${bn ? 'পাবলিশ:' : 'Published:'} ${liveTheme.publishedAt.slice(0, 16).replace('T', ' ')}`
                : liveTheme.updatedAt.slice(0, 16).replace('T', ' ')}
            </div>
          </div>

          <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center bg-[#06060b]">
            {/* Live Scaled Storefront Preview Frame */}
            <div className="lg:col-span-5">
              <div className="relative h-60 rounded-lg border border-white/[0.1] overflow-hidden bg-black group">
                <div
                  className="origin-top-left pointer-events-none select-none"
                  style={{ width: '250%', height: '250%', transform: 'scale(0.4)' }}
                >
                  <StorefrontLiveStage
                    theme={liveTheme}
                    templateKey="Home"
                    viewport="Desktop"
                    interactiveMode={false}
                    compactThumbnail={true}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewTemplate('Home');
                    setPreviewViewport('Desktop');
                    setPreviewThemeId(liveTheme.id);
                  }}
                  className="absolute inset-0 bg-black/0 group-hover:bg-black/45 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100 cursor-pointer"
                >
                  <span className="px-3.5 py-2 rounded-md bg-[#08080e] border border-white/20 text-xs font-semibold text-white inline-flex items-center gap-1.5">
                    <Maximize2 className="w-3.5 h-3.5" />
                    {bn ? 'ইন্টারঅ্যাক্টিভ প্রিভিউ খুলুন' : 'Open Interactive Storefront'}
                  </span>
                </button>
              </div>
            </div>

            {/* Theme Info & Primary Customize Controls */}
            <div className="lg:col-span-7 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xl font-bold text-white tracking-tight">
                    {liveTheme.name}
                  </h3>
                  <span className="text-xs font-mono text-emerald-400">
                    {bn ? 'লাইভ স্টোরফ্রন্ট সক্রিয়' : 'LIVE STOREFRONT ACTIVE'}
                  </span>
                </div>
                <div className="text-xs font-mono text-zinc-400">
                  {liveTheme.author} · {formatSurfaceLabel(liveTheme.themeSettings.surfaceTheme)} ·{' '}
                  {bn
                    ? `হোম সেকশন: ${(liveTheme.templates.Home || []).filter((s) => s.visible).length}টি`
                    : `Home sections: ${(liveTheme.templates.Home || []).filter((s) => s.visible).length}`}
                </div>
                <p className="text-xs text-zinc-400 max-w-xl leading-relaxed">
                  {bn
                    ? 'ফ্রন্ট-পেজ সেকশন, অ্যানাউন্সমেন্ট বার, হেডার মেনু, ফুটার ও রঙ এডিট করলে সাথে সাথে Firestore ও লাইভ প্রিভিউতে সিঙ্ক হবে।'
                    : 'Customize announcement bar, header navigation, template sections, footer, and storefront tokens with instant Firestore draft and revision history.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => handleOpenCustomize(liveTheme.id)}
                  className="h-9 px-4 rounded-md bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>{bn ? 'ফ্রন্ট-পেজ কাস্টমাইজ করুন' : 'Customize Front Page'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPreviewTemplate('Home');
                    setPreviewViewport('Desktop');
                    setPreviewThemeId(liveTheme.id);
                  }}
                  className="h-9 px-3 rounded-md bg-[#0d0d16] hover:bg-white/[0.07] border border-white/[0.1] text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{bn ? 'প্রিভিউ' : 'Preview'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleDuplicate(liveTheme)}
                  className="h-9 px-3 rounded-md bg-[#0d0d16] hover:bg-white/[0.07] border border-white/[0.1] text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{bn ? 'ডুপ্লিকেট' : 'Duplicate'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRenameTarget(liveTheme);
                    setRenameInput(liveTheme.name);
                  }}
                  className="h-9 px-3 rounded-md bg-[#0d0d16] hover:bg-white/[0.07] border border-white/[0.1] text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{bn ? 'নাম বদলান' : 'Rename'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setRevTarget({ id: liveTheme.id, title: liveTheme.name })}
                  className="h-9 px-3 rounded-md bg-[#0d0d16] hover:bg-white/[0.07] border border-white/[0.1] text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <History className="w-3.5 h-3.5 text-[#facc15]" />
                  <span>{bn ? 'রিভিশন' : 'Revisions'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCodeTab('json');
                    setCodeExportTheme(liveTheme);
                  }}
                  className="h-9 px-3 rounded-md bg-[#0d0d16] hover:bg-white/[0.07] border border-white/[0.1] text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>{bn ? 'কোড / JSON' : 'Export Code'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Theme Library List (Draft or Archived Themes) */}
      <div className="hh-section-shell rounded-lg overflow-hidden">
        <div className="px-5 py-3 border-b border-white/[0.09] bg-[#08080e] flex items-center justify-between">
          <div className="text-sm font-bold text-white">
            {archiveTab === 'archived'
              ? bn
                ? 'আর্কাইভ করা থিমসমূহ'
                : 'Archived Themes'
              : bn
                ? 'থিম লাইব্রেরি (ড্রাফট ও ব্যাকআপ)'
                : 'Theme Library (Drafts & Presets)'}
          </div>
          <div className="text-[11px] font-mono text-zinc-400">
            {libraryThemes.length} {bn ? 'টি থিম' : 'themes'}
          </div>
        </div>

        {libraryThemes.length === 0 ? (
          <div className="p-10 text-center text-xs text-zinc-400">
            {archiveTab === 'archived'
              ? bn
                ? 'কোনো আর্কাইভ করা থিম নেই'
                : 'No archived themes yet.'
              : bn
                ? 'লাইব্রেরিতে কোনো অতিরিক্ত ড্রাফট থিম নেই। ডুপ্লিকেট বা নতুন থিম যোগ করুন।'
                : 'No additional draft themes. Duplicate your live theme or add a new preset.'}
          </div>
        ) : (
          <div className="divide-y divide-white/[0.07]">
            {libraryThemes.map((thm) => {
              const secCount = (thm.templates.Home || []).filter((s) => s.visible).length;
              return (
                <div
                  key={thm.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-white/[0.025] transition-colors"
                >
                  <div className="flex items-start sm:items-center gap-4 min-w-0">
                    {/* Mini Live Storefront Preview Box */}
                    <div className="w-28 h-20 rounded border border-white/[0.1] overflow-hidden bg-black shrink-0 relative">
                      <div
                        className="origin-top-left pointer-events-none select-none"
                        style={{ width: '400%', height: '400%', transform: 'scale(0.25)' }}
                      >
                        <StorefrontLiveStage
                          theme={thm}
                          templateKey="Home"
                          viewport="Desktop"
                          interactiveMode={false}
                          compactThumbnail={true}
                        />
                      </div>
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-white truncate">{thm.name}</span>
                        <span className="text-[11px] font-mono text-zinc-400">
                          {thm.archived
                            ? bn
                              ? 'আর্কাইভড'
                              : 'ARCHIVED'
                            : thm.status === 'live'
                              ? bn
                                ? 'লাইভ'
                                : 'LIVE'
                              : bn
                                ? 'ড্রাফট'
                                : 'DRAFT'}{' '}
                          · v{thm.version}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-zinc-400">
                        {formatSurfaceLabel(thm.themeSettings.surfaceTheme)} · {secCount}{' '}
                        {bn ? 'টি সেকশন' : 'sections'} · {thm.updatedAt.slice(0, 16).replace('T', ' ')}
                      </div>
                    </div>
                  </div>

                  {/* Row Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {!thm.archived && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleOpenCustomize(thm.id)}
                          className="h-8 px-3 rounded bg-[#0d0d16] hover:bg-white/[0.08] border border-white/[0.1] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>{bn ? 'কাস্টমাইজ' : 'Customize'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handlePublish(thm)}
                          className="h-8 px-3 rounded bg-[#e11d48] hover:bg-[#be123c] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>{bn ? 'পাবলিশ করুন' : 'Publish Live'}</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setPreviewTemplate('Home');
                        setPreviewViewport('Desktop');
                        setPreviewThemeId(thm.id);
                      }}
                      title={bn ? 'প্রিভিউ' : 'Preview'}
                      className="h-8 px-2.5 rounded bg-[#0d0d16] hover:bg-white/[0.08] border border-white/[0.1] text-xs text-zinc-300 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{bn ? 'প্রিভিউ' : 'Preview'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDuplicate(thm)}
                      title={bn ? 'ডুপ্লিকেট' : 'Duplicate'}
                      className="h-8 w-8 rounded bg-[#0d0d16] hover:bg-white/[0.08] border border-white/[0.1] text-zinc-300 flex items-center justify-center cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setRevTarget({ id: thm.id, title: thm.name })}
                      title={bn ? 'রিভিশন ইতিহাস' : 'Revisions'}
                      className="h-8 w-8 rounded bg-[#0d0d16] hover:bg-white/[0.08] border border-white/[0.1] text-[#facc15] flex items-center justify-center cursor-pointer"
                    >
                      <History className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setCodeTab('json');
                        setCodeExportTheme(thm);
                      }}
                      title={bn ? 'JSON / Liquid এক্সপোর্ট' : 'Export Code'}
                      className="h-8 w-8 rounded bg-[#0d0d16] hover:bg-white/[0.08] border border-white/[0.1] text-zinc-300 flex items-center justify-center cursor-pointer"
                    >
                      <Code2 className="w-3.5 h-3.5" />
                    </button>

                    {thm.archived ? (
                      <button
                        type="button"
                        onClick={() => void restoreCmsRecord('store_themes', thm.id)}
                        className="h-8 px-2.5 rounded bg-[#0d0d16] hover:bg-emerald-950/60 border border-emerald-500/35 text-xs text-emerald-300 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{bn ? 'রিস্টোর' : 'Restore'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void archiveCmsRecord('store_themes', thm.id)}
                        title={bn ? 'আর্কাইভ করুন' : 'Archive'}
                        className="h-8 w-8 rounded bg-[#0d0d16] hover:bg-white/[0.08] border border-white/[0.1] text-zinc-400 hover:text-[#e11d48] flex items-center justify-center cursor-pointer"
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Import Theme Modal */}
      {addModalOpen && (
        <div
          className="fixed inset-0 z-[80] bg-black/80 flex items-center justify-center p-4"
          onClick={() => setAddModalOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreateOrImportSubmit}
            className="w-full max-w-lg bg-[#08080e] border border-white/[0.12] rounded-xl overflow-hidden text-white shadow-2xl"
          >
            <div className="px-5 py-4 border-b border-white/[0.09] flex items-center justify-between">
              <div className="text-sm font-bold">
                {bn ? 'নতুন থিম যোগ বা ইম্পোর্ট করুন' : 'Add or Import Storefront Theme'}
              </div>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="w-7 h-7 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-[#06060b] border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setAddMode('blank')}
                  className={`h-8 rounded font-semibold cursor-pointer ${
                    addMode === 'blank' ? 'bg-[#e11d48] text-white' : 'text-zinc-400'
                  }`}
                >
                  {bn ? 'নতুন প্রিসেট তৈরি' : 'Create Preset Theme'}
                </button>
                <button
                  type="button"
                  onClick={() => setAddMode('import')}
                  className={`h-8 rounded font-semibold cursor-pointer ${
                    addMode === 'import' ? 'bg-[#e11d48] text-white' : 'text-zinc-400'
                  }`}
                >
                  {bn ? 'JSON থিম ইম্পোর্ট' : 'Import Theme JSON'}
                </button>
              </div>

              <div>
                <label className="block font-mono text-[11px] text-zinc-400 mb-1">
                  {bn ? 'থিমের নাম' : 'Theme Name'}
                </label>
                <input
                  type="text"
                  value={newThemeName}
                  onChange={(e) => setNewThemeName(e.target.value)}
                  placeholder={bn ? 'যেমন: ঈদ ড্রপ বাংলা থিম' : 'e.g. Dhaka Eid Flagship'}
                  className="w-full h-9 px-3 rounded-md bg-[#06060b] border border-white/[0.1] text-white outline-none"
                />
              </div>

              {addMode === 'blank' ? (
                <div>
                  <label className="block font-mono text-[11px] text-zinc-400 mb-1.5">
                    {bn ? 'স্টোরফ্রন্ট সারফেস স্টাইল' : 'Storefront Surface Theme'}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['obsidian_dark', 'dhaka_chalk', 'raw_concrete'] as StorefrontSurfaceTheme[]).map(
                      (surf) => (
                        <button
                          key={surf}
                          type="button"
                          onClick={() => setNewSurfaceTheme(surf)}
                          className={`p-2.5 rounded-md border text-left cursor-pointer transition-colors ${
                            newSurfaceTheme === surf
                              ? 'border-[#e11d48] bg-[#e11d48]/10 text-white'
                              : 'border-white/[0.1] bg-[#06060b] text-zinc-400'
                          }`}
                        >
                          <div className="font-semibold text-[11px]">{formatSurfaceLabel(surf)}</div>
                        </button>
                      )
                    )}
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block font-mono text-[11px] text-zinc-400 mb-1">
                    {bn ? 'এক্সপোর্ট করা থিম JSON পেস্ট করুন' : 'Paste Exported Theme JSON'}
                  </label>
                  <textarea
                    rows={6}
                    value={importJsonText}
                    onChange={(e) => setImportJsonText(e.target.value)}
                    placeholder='{"name":"My Theme","templates":{"Home":[],...}}'
                    className="w-full p-3 rounded-md bg-[#06060b] border border-white/[0.1] font-mono text-[11px] text-zinc-200 outline-none"
                  />
                  {importError && <div className="text-[#e11d48] mt-1">{importError}</div>}
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-white/[0.09] flex items-center justify-end gap-2 bg-[#06060b]">
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="h-9 px-3 rounded-md border border-white/[0.1] text-xs text-zinc-300 cursor-pointer"
              >
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-md bg-[#e11d48] hover:bg-[#be123c] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                {addMode === 'import' ? <Upload className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>
                  {addMode === 'import'
                    ? bn
                      ? 'ইম্পোর্ট ও সেভ করুন'
                      : 'Import Draft'
                    : bn
                      ? 'থিম তৈরি করুন'
                      : 'Create Draft'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rename Theme Modal */}
      {renameTarget && (
        <div
          className="fixed inset-0 z-[80] bg-black/80 flex items-center justify-center p-4"
          onClick={() => setRenameTarget(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleRenameSubmit}
            className="w-full max-w-md bg-[#08080e] border border-white/[0.12] rounded-xl p-5 space-y-4 text-white"
          >
            <div className="text-sm font-bold">
              {bn ? 'থিমের নাম পরিবর্তন করুন' : 'Rename Theme'}
            </div>
            <input
              type="text"
              autoFocus
              value={renameInput}
              onChange={(e) => setRenameInput(e.target.value)}
              className="w-full h-9 px-3 rounded-md bg-[#06060b] border border-white/[0.1] text-xs text-white outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="h-8 px-3 rounded border border-white/[0.1] text-xs text-zinc-300 cursor-pointer"
              >
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="h-8 px-4 rounded bg-[#e11d48] text-xs font-semibold text-white cursor-pointer"
              >
                {bn ? 'সেভ করুন' : 'Save Name'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Export JSON / Liquid Modal */}
      {codeExportTheme && (
        <div
          className="fixed inset-0 z-[80] bg-black/80 flex items-center justify-center p-4"
          onClick={() => setCodeExportTheme(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl bg-[#08080e] border border-white/[0.12] rounded-xl overflow-hidden text-white shadow-2xl flex flex-col max-h-[85vh]"
          >
            <div className="px-5 py-3.5 border-b border-white/[0.09] flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold">{codeExportTheme.name}</div>
                <div className="text-[11px] font-mono text-zinc-400">
                  {bn ? 'থিম কোড ও টেমপ্লেট এক্সপোর্ট' : 'Theme JSON & Shopify Liquid Export'}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex p-0.5 rounded bg-[#06060b] border border-white/[0.09] text-xs">
                  <button
                    type="button"
                    onClick={() => setCodeTab('json')}
                    className={`px-2.5 py-1 rounded cursor-pointer ${
                      codeTab === 'json' ? 'bg-[#e11d48] text-white' : 'text-zinc-400'
                    }`}
                  >
                    JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => setCodeTab('liquid')}
                    className={`px-2.5 py-1 rounded cursor-pointer ${
                      codeTab === 'liquid' ? 'bg-[#e11d48] text-white' : 'text-zinc-400'
                    }`}
                  >
                    Liquid
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleCopyExport}
                  className="h-8 px-3 rounded bg-[#0d0d16] border border-white/[0.1] text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode ? (bn ? 'কপি হয়েছে' : 'Copied') : bn ? 'কপি' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadExport}
                  className="h-8 px-3 rounded bg-[#e11d48] text-xs font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{bn ? 'ডাউনলোড' : 'Download'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCodeExportTheme(null)}
                  className="w-8 h-8 rounded bg-[#0d0d16] border border-white/[0.1] flex items-center justify-center text-zinc-400 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <pre className="p-4 flex-1 overflow-auto bg-[#050509] text-[11px] font-mono text-zinc-300 leading-relaxed">
              {exportStringForModal}
            </pre>
          </div>
        </div>
      )}

      {/* Full-Screen Interactive Shopify Storefront Preview Modal (Working Cart + Checkout) */}
      {previewTheme && (
        <div
          className="fixed inset-0 z-[85] bg-black/90 flex flex-col"
          onClick={() => setPreviewThemeId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="h-13 px-4 sm:px-6 bg-[#08080e] border-b border-white/[0.1] flex flex-wrap items-center justify-between gap-3 text-white shrink-0"
          >
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold">{previewTheme.name}</span>
              <span className="text-[11px] font-mono text-emerald-400">
                {previewTheme.status === 'live'
                  ? bn
                    ? 'লাইভ স্টোরফ্রন্ট প্রিভিউ'
                    : 'LIVE STOREFRONT PREVIEW'
                  : bn
                    ? 'ড্রাফট প্রিভিউ'
                    : 'DRAFT PREVIEW'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="hidden md:inline-flex p-0.5 rounded bg-[#06060b] border border-white/[0.09] text-xs">
                {TEMPLATES_ORDER.map((tpl) => (
                  <button
                    key={tpl}
                    type="button"
                    onClick={() => setPreviewTemplate(tpl)}
                    className={`px-2.5 py-1 rounded cursor-pointer ${
                      previewTemplate === tpl ? 'bg-[#e11d48] text-white' : 'text-zinc-400'
                    }`}
                  >
                    {trTemplateKey(state.locale, tpl)}
                  </button>
                ))}
              </div>

              <div className="inline-flex p-0.5 rounded bg-[#06060b] border border-white/[0.09]">
                <button
                  type="button"
                  onClick={() => setPreviewViewport('Desktop')}
                  title="Desktop"
                  className={`p-1.5 rounded cursor-pointer ${
                    previewViewport === 'Desktop' ? 'bg-white text-black' : 'text-zinc-400'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport('Tablet')}
                  title="Tablet"
                  className={`p-1.5 rounded cursor-pointer ${
                    previewViewport === 'Tablet' ? 'bg-white text-black' : 'text-zinc-400'
                  }`}
                >
                  <Tablet className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport('Mobile')}
                  title="Mobile"
                  className={`p-1.5 rounded cursor-pointer ${
                    previewViewport === 'Mobile' ? 'bg-white text-black' : 'text-zinc-400'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  const id = previewTheme.id;
                  setPreviewThemeId(null);
                  handleOpenCustomize(id);
                }}
                className="h-8 px-3 rounded bg-[#e11d48] text-xs font-semibold text-white cursor-pointer"
              >
                {bn ? 'এডিটরে খুলুন' : 'Edit Theme'}
              </button>

              <button
                type="button"
                onClick={() => setPreviewThemeId(null)}
                className="h-8 w-8 rounded bg-[#0d0d16] border border-white/[0.1] flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="flex-1 overflow-y-auto p-0 sm:p-4 bg-[#030307] flex justify-center"
          >
            <div
              className="w-full min-h-full transition-all duration-200 border border-white/[0.08] overflow-y-auto"
              style={{
                maxWidth:
                  previewViewport === 'Mobile'
                    ? '390px'
                    : previewViewport === 'Tablet'
                      ? '768px'
                      : '1440px',
              }}
            >
              <StorefrontLiveStage
                theme={previewTheme}
                templateKey={previewTemplate}
                viewport={previewViewport}
                interactiveMode={true}
                onChangeTemplateKey={setPreviewTemplate}
              />
            </div>
          </div>
        </div>
      )}

      {revTarget && (
        <RevisionsDrawer
          open={Boolean(revTarget)}
          collection="store_themes"
          docId={revTarget.id}
          title={revTarget.title}
          onClose={() => setRevTarget(null)}
        />
      )}
    </div>
  );
};
