import React, { useMemo, useRef, useState } from 'react';
import {
  Eye,
  Plus,
  Search,
  ChevronLeft,
  Copy,
  ExternalLink,
  MoreHorizontal,
  Sparkles,
  CheckCircle2,
  Lock,
  Globe,
  Bold,
  Italic,
  List,
  Heading2,
  Link as LinkIcon,
  X,
  Upload,
  Palette,
  RefreshCw,
} from 'lucide-react';
import { CHANNEL_STOREFRONTS, OnlineStoreSubTab } from '../shopifyCockpitConfig';
import {
  AdminPersistedState,
  DraftThemeItem,
  STUDIO_IMAGES,
  StorePageItem,
} from '../adminStateStore';
import { LOCKED_CODEBASE_CORE } from '../../../data/lockedCodebaseCore';
import { ThemeCustomizerStudio } from './ThemeCustomizerStudio';

export interface ShopifyOnlineStoreWorkspaceProps {
  subTab: OnlineStoreSubTab;
  onChangeSubTab: (t: OnlineStoreSubTab) => void;
  adminState: AdminPersistedState;
  onUpdateAdminState: (updater: (prev: AdminPersistedState) => AdminPersistedState) => void;
}

const DISCOVER_THEMES = [
  {
    id: 'disc-horizon',
    name: 'Horizon Atelier',
    version: 'v16.0.1',
    author: 'Shopify Studio',
    accentColor: '#008060',
    previewImage: STUDIO_IMAGES.wallet,
    badges: ['Free', 'Luxury Editorial'],
  },
  {
    id: 'disc-savor',
    name: 'Savor Lookbook',
    version: 'v8.4.0',
    author: 'Atelier Craft',
    accentColor: '#7C4A2D',
    previewImage: STUDIO_IMAGES.belt,
    badges: ['OS 2.0', 'High AOV'],
  },
  {
    id: 'disc-ritual',
    name: 'Ritual Streetwear',
    version: 'v5.2.0',
    author: 'RAWx Collective',
    accentColor: '#1A1A1A',
    previewImage: STUDIO_IMAGES.tee,
    badges: ['Quick Drop', 'Mobile First'],
  },
];

function stripHtmlPreview(raw: string): string {
  return raw
    .replace(/<\/?(p|h1|h2|h3|li|ul|div|br)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export const ShopifyOnlineStoreWorkspace: React.FC<ShopifyOnlineStoreWorkspaceProps> = ({
  subTab,
  onChangeSubTab,
  adminState,
  onUpdateAdminState,
}) => {
  const [viewStoreOpen, setViewStoreOpen] = useState(false);
  const [themeMenuId, setThemeMenuId] = useState<string | null>(null);
  const [newThemeOpen, setNewThemeOpen] = useState(false);
  const [newThemeName, setNewThemeName] = useState('');
  const themeImportRef = useRef<HTMLInputElement | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Pages Editor State
  const [pageSearch, setPageSearch] = useState('');
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [pageDraft, setPageDraft] = useState<StorePageItem | null>(null);
  const [pageMoreOpen, setPageMoreOpen] = useState(false);
  const contentTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Preferences State
  const [prefsDraft, setPrefsDraft] = useState(adminState.preferences);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const liveTheme = useMemo(
    () => adminState.themes.find((t) => t.isLive) || adminState.themes[0],
    [adminState.themes]
  );
  const draftThemes = useMemo(
    () => adminState.themes.filter((t) => !t.isLive),
    [adminState.themes]
  );

  const openCustomizerForTheme = (themeId: string) => {
    onUpdateAdminState((prev) => ({
      ...prev,
      customizer: { ...prev.customizer, activeThemeId: themeId },
    }));
    onChangeSubTab('customizer');
  };

  const handlePublishTheme = (themeId: string) => {
    onUpdateAdminState((prev) => ({
      ...prev,
      themes: prev.themes.map((t) => ({
        ...t,
        isLive: t.id === themeId,
        updatedAt: t.id === themeId ? 'Published just now' : t.updatedAt,
      })),
    }));
    showToast('Theme published to live storefront');
  };

  const handleUpdateTheme = (themeId: string) => {
    onUpdateAdminState((prev) => ({
      ...prev,
      themes: prev.themes.map((t) => {
        if (t.id !== themeId) return t;
        const parts = t.version.replace('v', '').split('.').map(Number);
        const nextVer = `v${parts[0] || 1}.${(parts[1] || 0) + 1}.0`;
        return { ...t, version: nextVer, updatedAt: 'Updated just now' };
      }),
    }));
    showToast('Theme assets & OS 2.0 schema updated');
  };

  const handleAddThemeToDrafts = (d: (typeof DISCOVER_THEMES)[number]) => {
    const newItem: DraftThemeItem = {
      id: `thm-${Date.now()}`,
      name: d.name,
      version: d.version,
      author: d.author,
      updatedAt: 'Added just now',
      isLive: false,
      accentColor: d.accentColor,
      previewImage: d.previewImage,
      badges: d.badges,
    };
    onUpdateAdminState((prev) => ({
      ...prev,
      themes: [...prev.themes, newItem],
    }));
    showToast(`Added "${d.name}" to draft themes`);
  };

  const handleCreateNewTheme = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newThemeName.trim()) return;
    const item: DraftThemeItem = {
      id: `thm-${Date.now()}`,
      name: newThemeName.trim(),
      version: 'v1.0.0',
      author: 'Rakib Himon Studio',
      updatedAt: 'Created just now',
      isLive: false,
      accentColor: '#303030',
      previewImage: STUDIO_IMAGES.heroBanner,
      badges: ['Starter OS 2.0'],
    };
    onUpdateAdminState((prev) => ({ ...prev, themes: [...prev.themes, item] }));
    setNewThemeName('');
    setNewThemeOpen(false);
    showToast(`Created draft theme "${item.name}"`);
  };

  const handleImportThemeZip = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const cleanName = f.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ');
    const item: DraftThemeItem = {
      id: `thm-imp-${Date.now()}`,
      name: cleanName || 'Imported Theme',
      version: 'v1.0.0',
      author: 'Imported Archive',
      updatedAt: 'Imported just now',
      isLive: false,
      accentColor: '#008060',
      previewImage: STUDIO_IMAGES.folio,
      badges: ['Imported ZIP'],
    };
    onUpdateAdminState((prev) => ({ ...prev, themes: [...prev.themes, item] }));
    showToast(`Imported "${item.name}" into draft library`);
    e.target.value = '';
  };

  // Pages Helpers
  const startEditingPage = (page: StorePageItem) => {
    setEditingPageId(page.id);
    setPageDraft({ ...page });
    setPageMoreOpen(false);
  };

  const createNewPage = () => {
    const blank: StorePageItem = {
      id: `pg-${Date.now()}`,
      title: 'Untitled Atelier Page',
      handle: `page-${Date.now().toString().slice(-4)}`,
      contentHtml: '<h2>New Story</h2><p>Write your craftsmanship story or B2B export sizing guide here.</p>',
      seoTitle: 'New Atelier Page — HANDS & HEAD',
      seoDescription: 'Explore full-grain leathercraft and heavyweight cotton essentials.',
      visibility: 'visible',
      publishDate: new Date().toISOString().slice(0, 10),
      template: 'Default page',
      updatedAt: 'Unsaved',
    };
    setEditingPageId(blank.id);
    setPageDraft(blank);
  };

  const applyRichText = (tag: 'b' | 'i' | 'h2' | 'li' | 'a') => {
    if (!pageDraft) return;
    const ta = contentTextareaRef.current;
    const start = ta?.selectionStart ?? pageDraft.contentHtml.length;
    const end = ta?.selectionEnd ?? pageDraft.contentHtml.length;
    const selectedText = pageDraft.contentHtml.slice(start, end) || 'Atelier text';
    const snippet =
      tag === 'a'
        ? `<a href="https://shop.handsandhead.com">${selectedText}</a>`
        : tag === 'li'
        ? `<ul><li>${selectedText}</li></ul>`
        : `<${tag}>${selectedText}</${tag}>`;
    const nextHtml =
      pageDraft.contentHtml.slice(0, start) + snippet + pageDraft.contentHtml.slice(end);
    setPageDraft({ ...pageDraft, contentHtml: nextHtml });
  };

  const savePageDraft = () => {
    if (!pageDraft) return;
    const nowStamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const finalized: StorePageItem = { ...pageDraft, updatedAt: nowStamp };
    onUpdateAdminState((prev) => {
      const exists = prev.pages.some((p) => p.id === finalized.id);
      return {
        ...prev,
        pages: exists
          ? prev.pages.map((p) => (p.id === finalized.id ? finalized : p))
          : [finalized, ...prev.pages],
      };
    });
    setPageDraft(finalized);
    showToast(`Saved page "${finalized.title}"`);
  };

  const duplicatePage = () => {
    if (!pageDraft) return;
    const copy: StorePageItem = {
      ...pageDraft,
      id: `pg-${Date.now()}`,
      title: `${pageDraft.title} (Copy)`,
      handle: `${pageDraft.handle}-copy`,
      updatedAt: 'Duplicated just now',
    };
    onUpdateAdminState((prev) => ({ ...prev, pages: [copy, ...prev.pages] }));
    setPageDraft(copy);
    setEditingPageId(copy.id);
    showToast('Page duplicated');
  };

  if (subTab === 'customizer') {
    return (
      <ThemeCustomizerStudio
        adminState={adminState}
        onUpdateAdminState={onUpdateAdminState}
        onExit={() => onChangeSubTab('overview')}
      />
    );
  }

  return (
    <div className="space-y-4">
      <input ref={themeImportRef} type="file" accept=".zip,.json" onChange={handleImportThemeZip} className="hidden" />

      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-[#303030] tracking-tight">Online Store</h1>
          <p className="text-xs text-[#616161]">
            Themes, live Web Vitals telemetry, Pages editor, Storefront Preferences &amp; Split-Pane Customizer
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {toast && (
            <span className="px-3 py-1 rounded-full bg-[#D1F7C4] text-[#0C5132] text-xs font-semibold inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> {toast}
            </span>
          )}

          <div className="inline-flex bg-[#E3E3E3] p-0.5 rounded-lg">
            {[
              { id: 'overview' as const, label: 'Themes' },
              { id: 'pages' as const, label: `Pages (${adminState.pages.length})` },
              { id: 'preferences' as const, label: 'Preferences' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setEditingPageId(null);
                  onChangeSubTab(t.id);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  subTab === t.id ? 'bg-white text-[#303030] shadow-xs' : 'text-[#616161] hover:text-[#303030]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setViewStoreOpen(true)}
            className="shopify-btn-secondary whitespace-nowrap"
          >
            <Eye className="w-3.5 h-3.5" />
            View your store
          </button>

          <button
            type="button"
            onClick={() => onChangeSubTab('customizer')}
            className="shopify-btn-primary whitespace-nowrap"
          >
            <Palette className="w-3.5 h-3.5" />
            Customize theme
          </button>
        </div>
      </div>

      {/* OVERVIEW TAB */}
      {subTab === 'overview' && (
        <div className="space-y-4">
          {/* Performance Telemetry & Visibility Strip */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 shopify-card p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-[#303030]">Web Performance · Last 30 days</div>
                  <div className="text-[11px] text-[#616161]">Core Web Vitals across real customer sessions</div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#D1F7C4] text-[#0C5132] text-[11px] font-bold">
                  All Vitals Healthy
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-[#F9F9F9] border border-[#EBEBEB]">
                  <div className="text-[11px] text-[#616161]">Loading speed (LCP P75)</div>
                  <div className="text-lg font-bold text-[#303030] tabular-nums mt-0.5">1.4 s</div>
                  <div className="text-[11px] font-semibold text-[#008060]">Good (&lt; 2.5s)</div>
                </div>
                <div className="p-3 rounded-xl bg-[#F9F9F9] border border-[#EBEBEB]">
                  <div className="text-[11px] text-[#616161]">Interactivity (INP P75)</div>
                  <div className="text-lg font-bold text-[#303030] tabular-nums mt-0.5">68 ms</div>
                  <div className="text-[11px] font-semibold text-[#008060]">Good (&lt; 200ms)</div>
                </div>
                <div className="p-3 rounded-xl bg-[#F9F9F9] border border-[#EBEBEB]">
                  <div className="text-[11px] text-[#616161]">Visual stability (CLS)</div>
                  <div className="text-lg font-bold text-[#303030] tabular-nums mt-0.5">0.02</div>
                  <div className="text-[11px] font-semibold text-[#008060]">Good (&lt; 0.1)</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 shopify-card p-4 flex flex-col justify-between space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-[#303030]">Sessions &amp; Ad Telemetry</div>
                  <div className="text-[11px] text-[#616161]">
                    {LOCKED_CODEBASE_CORE.adSpend.reduce((s, r) => s + r.clicks, 0).toLocaleString()} ad clicks · {LOCKED_CODEBASE_CORE.funnelEvents.length} funnel events
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateAdminState((prev) => ({
                      ...prev,
                      storePublic: !prev.storePublic,
                    }))
                  }
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                    adminState.storePublic ? 'bg-[#D1F7C4] text-[#0C5132]' : 'bg-[#FFF3CD] text-[#7A4F01]'
                  }`}
                >
                  {adminState.storePublic ? 'Public Store' : 'Password Locked'}
                </button>
              </div>

              <div className="space-y-2 text-xs">
                <div className="h-3 rounded-full overflow-hidden flex bg-[#E3E3E3]">
                  <div className="bg-[#008060] h-full" style={{ width: '64%' }} title="Mobile 64%" />
                  <div className="bg-[#303030] h-full" style={{ width: '31%' }} title="Desktop 31%" />
                  <div className="bg-[#94A3B8] h-full" style={{ width: '5%' }} title="Tablet 5%" />
                </div>
                <div className="flex justify-between text-[11px] text-[#616161]">
                  <span>Mobile 64%</span>
                  <span>Desktop 31%</span>
                  <span>Tablet 5%</span>
                </div>
              </div>
            </div>
          </div>

          {/* Active Theme Card */}
          {liveTheme && (
            <div className="shopify-card p-4">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-36 h-24 rounded-xl overflow-hidden border border-[#D4D4D4] shrink-0 bg-[#F7F7F7]">
                    <img
                      src={liveTheme.previewImage}
                      alt={liveTheme.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-[#303030]">{liveTheme.name}</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#D1F7C4] text-[#0C5132] text-[11px] font-bold">
                        Current theme
                      </span>
                      <span className="text-xs font-mono text-[#616161]">{liveTheme.version}</span>
                    </div>
                    <p className="text-xs text-[#616161]">
                      {liveTheme.author} · {liveTheme.updatedAt}
                    </p>
                    <div className="flex gap-1.5 pt-0.5">
                      {liveTheme.badges.map((b) => (
                        <span key={b} className="px-2 py-0.5 rounded bg-[#F1F1F1] text-[10px] font-semibold text-[#303030]">
                          {b}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleUpdateTheme(liveTheme.id)}
                    className="shopify-btn-secondary"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Update
                  </button>
                  <button
                    type="button"
                    onClick={() => openCustomizerForTheme(liveTheme.id)}
                    className="shopify-btn-primary"
                  >
                    Edit theme
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Draft Themes Library */}
          <div className="shopify-card overflow-hidden">
            <div className="px-4 py-3 border-b border-[#EBEBEB] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#303030]">Theme library ({draftThemes.length} drafts)</h2>
                <p className="text-[11px] text-[#616161]">Test seasonal drops or wholesale storefronts before publishing live</p>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => themeImportRef.current?.click()} className="shopify-btn-secondary">
                  <Upload className="w-3.5 h-3.5" />
                  Import theme
                </button>
                <button type="button" onClick={() => setNewThemeOpen(true)} className="shopify-btn-outline">
                  <Plus className="w-3.5 h-3.5" />
                  New theme
                </button>
              </div>
            </div>

            <div className="divide-y divide-[#F0F0F0]">
              {draftThemes.map((thm) => (
                <div key={thm.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <img
                      src={thm.previewImage}
                      alt={thm.name}
                      referrerPolicy="no-referrer"
                      className="w-20 h-14 rounded-lg object-cover border border-[#D4D4D4] shrink-0"
                    />
                    <div>
                      <div className="text-xs font-bold text-[#303030] flex items-center gap-2">
                        <span>{thm.name}</span>
                        <span className="font-mono text-[11px] text-[#616161]">{thm.version}</span>
                      </div>
                      <div className="text-[11px] text-[#616161] mt-0.5">
                        {thm.author} · {thm.updatedAt}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 relative">
                    <button
                      type="button"
                      onClick={() => handleUpdateTheme(thm.id)}
                      className="shopify-btn-secondary py-1.5"
                    >
                      Update
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePublishTheme(thm.id)}
                      className="shopify-btn-outline py-1.5"
                    >
                      Publish
                    </button>
                    <button
                      type="button"
                      onClick={() => openCustomizerForTheme(thm.id)}
                      className="shopify-btn-primary py-1.5"
                    >
                      Edit theme
                    </button>
                    <button
                      type="button"
                      onClick={() => setThemeMenuId(themeMenuId === thm.id ? null : thm.id)}
                      className="w-8 h-8 rounded-lg border border-[#D4D4D4] flex items-center justify-center cursor-pointer"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>

                    {themeMenuId === thm.id && (
                      <div className="absolute right-0 top-10 w-40 bg-white border border-[#D4D4D4] rounded-xl shadow-xl p-1 z-20 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateAdminState((prev) => ({
                              ...prev,
                              themes: [
                                ...prev.themes,
                                { ...thm, id: `thm-${Date.now()}`, name: `${thm.name} Copy`, isLive: false },
                              ],
                            }));
                            setThemeMenuId(null);
                          }}
                          className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#F1F1F1] cursor-pointer"
                        >
                          Duplicate draft
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateAdminState((prev) => ({
                              ...prev,
                              themes: prev.themes.filter((t) => t.id !== thm.id),
                            }));
                            setThemeMenuId(null);
                          }}
                          className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FEE2E2] text-[#C81E1E] cursor-pointer"
                        >
                          Remove draft
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Discover Themes + Preserved Channel Storefronts */}
          <div className="shopify-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#303030]">Popular themes &amp; Verified Storefronts</h2>
                <p className="text-[11px] text-[#616161]">Add curated templates to drafts or inspect live multi-site feeds</p>
              </div>
              <button
                type="button"
                onClick={() => setViewStoreOpen(true)}
                className="shopify-btn-secondary"
              >
                Visit Theme Store
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {DISCOVER_THEMES.map((dt) => (
                <div key={dt.id} className="border border-[#EBEBEB] rounded-xl overflow-hidden bg-[#FAFAFA] flex flex-col">
                  <img
                    src={dt.previewImage}
                    alt={dt.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-32 object-cover"
                  />
                  <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-[#303030]">{dt.name}</div>
                      <div className="text-[11px] text-[#616161]">
                        {dt.author} · {dt.version}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAddThemeToDrafts(dt)}
                      className="shopify-btn-outline w-full justify-center"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add theme to drafts
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Existing Preserved Storefront Domains */}
            <div className="pt-3 border-t border-[#EBEBEB]">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#616161] mb-2">
                Connected Multi-Site Channel Storefronts
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {CHANNEL_STOREFRONTS.map((ch) => (
                  <div key={ch.id} className="p-3 rounded-xl border border-[#EBEBEB] bg-white flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-[#303030] truncate">{ch.name}</div>
                      <div className="text-[11px] text-[#616161] truncate">{ch.domain}</div>
                    </div>
                    <a
                      href={ch.feedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-[#F1F1F1] hover:bg-[#E3E3E3] text-[11px] font-semibold text-[#303030] inline-flex items-center gap-1 shrink-0"
                    >
                      Feed <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PAGES & FULL PAGE FORM EDITOR TAB */}
      {subTab === 'pages' && !editingPageId && (
        <div className="shopify-card overflow-hidden">
          <div className="px-4 py-3 border-b border-[#EBEBEB] flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={pageSearch}
                onChange={(e) => setPageSearch(e.target.value)}
                placeholder="Search storefront pages..."
                className="w-full h-8 pl-8 pr-3 text-xs border border-[#D4D4D4] rounded-lg"
              />
            </div>
            <button type="button" onClick={createNewPage} className="shopify-btn-primary">
              <Plus className="w-3.5 h-3.5" />
              Add page
            </button>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#EBEBEB] bg-[#F9F9F9] text-[11px] font-semibold text-[#616161]">
                <th className="py-2.5 px-4">Title</th>
                <th className="py-2.5 px-3">Visibility</th>
                <th className="py-2.5 px-3">Template</th>
                <th className="py-2.5 px-3">Last updated</th>
                <th className="py-2.5 px-4 text-right">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F0F0]">
              {adminState.pages
                .filter((p) => !pageSearch.trim() || p.title.toLowerCase().includes(pageSearch.toLowerCase()))
                .map((p) => (
                  <tr key={p.id} onClick={() => startEditingPage(p)} className="hover:bg-[#FAFAFA] cursor-pointer">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#303030]">{p.title}</div>
                      <div className="text-[11px] text-[#616161] font-mono">/pages/{p.handle}</div>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                          p.visibility === 'visible'
                            ? 'bg-[#D1F7C4] text-[#0C5132]'
                            : p.visibility === 'scheduled'
                            ? 'bg-[#FFF3CD] text-[#7A4F01]'
                            : 'bg-[#EBEBEB] text-[#616161]'
                        }`}
                      >
                        {p.visibility}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-[#616161]">{p.template}</td>
                    <td className="py-3 px-3 text-[#616161]">{p.updatedAt}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          startEditingPage(p);
                        }}
                        className="px-2.5 py-1 rounded bg-[#F1F1F1] hover:bg-[#E3E3E3] text-[11px] font-semibold text-[#303030] cursor-pointer"
                      >
                        Edit page
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {/* FULL PAGE FORM EDITOR */}
      {subTab === 'pages' && editingPageId && pageDraft && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditingPageId(null)}
                className="shopify-btn-secondary py-1.5"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Pages
              </button>
              <span className="text-sm font-bold text-[#303030] truncate max-w-xs">{pageDraft.title}</span>
            </div>

            <div className="flex items-center gap-2 relative">
              <button type="button" onClick={duplicatePage} className="shopify-btn-secondary">
                <Copy className="w-3.5 h-3.5" />
                Duplicate
              </button>
              <button type="button" onClick={() => setViewStoreOpen(true)} className="shopify-btn-secondary">
                <Eye className="w-3.5 h-3.5" />
                View
              </button>
              <button
                type="button"
                onClick={() => setPageMoreOpen((v) => !v)}
                className="shopify-btn-secondary"
              >
                More actions
              </button>
              {pageMoreOpen && (
                <div className="absolute right-20 top-10 w-44 bg-white border border-[#D4D4D4] rounded-xl shadow-xl p-1 z-20 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateAdminState((prev) => ({
                        ...prev,
                        pages: prev.pages.filter((p) => p.id !== pageDraft.id),
                      }));
                      setEditingPageId(null);
                    }}
                    className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FEE2E2] text-[#C81E1E] cursor-pointer"
                  >
                    Delete page
                  </button>
                </div>
              )}
              <button type="button" onClick={savePageDraft} className="shopify-btn-primary">
                Save
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left Main Content + SERP */}
            <div className="lg:col-span-8 space-y-4">
              <div className="shopify-card p-4 space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-[#303030] mb-1">Title</label>
                  <input
                    value={pageDraft.title}
                    onChange={(e) => setPageDraft({ ...pageDraft, title: e.target.value })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[#303030] mb-1">Content</label>
                  <div className="border border-[#D4D4D4] rounded-xl overflow-hidden">
                    <div className="px-2.5 py-1.5 bg-[#F9F9F9] border-b border-[#EBEBEB] flex flex-wrap items-center gap-1">
                      <button type="button" onClick={() => applyRichText('h2')} className="p-1.5 rounded hover:bg-[#E3E3E3] cursor-pointer" title="Heading">
                        <Heading2 className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => applyRichText('b')} className="p-1.5 rounded hover:bg-[#E3E3E3] cursor-pointer" title="Bold">
                        <Bold className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => applyRichText('i')} className="p-1.5 rounded hover:bg-[#E3E3E3] cursor-pointer" title="Italic">
                        <Italic className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => applyRichText('li')} className="p-1.5 rounded hover:bg-[#E3E3E3] cursor-pointer" title="Bullet List">
                        <List className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => applyRichText('a')} className="p-1.5 rounded hover:bg-[#E3E3E3] cursor-pointer" title="Insert Link">
                        <LinkIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <textarea
                      ref={contentTextareaRef}
                      rows={6}
                      value={pageDraft.contentHtml}
                      onChange={(e) => setPageDraft({ ...pageDraft, contentHtml: e.target.value })}
                      className="w-full p-3 text-xs font-mono border-b border-[#EBEBEB] focus:outline-none"
                    />
                    <div className="p-3 bg-[#FAFAFA]">
                      <div className="text-[10px] font-bold uppercase text-[#8A8A8A] mb-1">Live Rendered Text Preview</div>
                      <div className="text-xs text-[#303030] whitespace-pre-line">{stripHtmlPreview(pageDraft.contentHtml)}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Search Engine Listing SERP Preview */}
              <div className="shopify-card p-4 space-y-3 text-xs">
                <div className="font-bold text-[#303030]">Search engine listing preview</div>
                <div className="p-3.5 rounded-xl bg-[#FAFAFA] border border-[#EBEBEB] space-y-1">
                  <div className="text-[11px] text-[#006E52]">
                    https://shop.handsandhead.com/pages/{pageDraft.handle}
                  </div>
                  <div className="text-sm font-semibold text-[#1A0DAB]">{pageDraft.seoTitle || pageDraft.title}</div>
                  <div className="text-xs text-[#4D5156] line-clamp-2">{pageDraft.seoDescription}</div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[#616161] mb-1">Page SEO title</label>
                    <input
                      value={pageDraft.seoTitle}
                      onChange={(e) => setPageDraft({ ...pageDraft, seoTitle: e.target.value })}
                      className="w-full h-8 px-2.5 border border-[#D4D4D4] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#616161] mb-1">URL handle</label>
                    <input
                      value={pageDraft.handle}
                      onChange={(e) =>
                        setPageDraft({
                          ...pageDraft,
                          handle: e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-'),
                        })
                      }
                      className="w-full h-8 px-2.5 font-mono border border-[#D4D4D4] rounded-lg"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-[#616161] mb-1">Meta description</label>
                  <textarea
                    rows={2}
                    value={pageDraft.seoDescription}
                    onChange={(e) => setPageDraft({ ...pageDraft, seoDescription: e.target.value })}
                    className="w-full p-2 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
              </div>
            </div>

            {/* Right Rail: Visibility & Template */}
            <div className="lg:col-span-4 space-y-4 text-xs">
              <div className="shopify-card p-4 space-y-2.5">
                <div className="font-bold text-[#303030]">Visibility</div>
                {[
                  { id: 'visible' as const, label: 'Visible' },
                  { id: 'hidden' as const, label: 'Hidden' },
                  { id: 'scheduled' as const, label: 'Set visibility date' },
                ].map((opt) => (
                  <label key={opt.id} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="page-vis"
                      checked={pageDraft.visibility === opt.id}
                      onChange={() => setPageDraft({ ...pageDraft, visibility: opt.id })}
                      className="accent-[#008060]"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
                {pageDraft.visibility === 'scheduled' && (
                  <input
                    type="date"
                    value={pageDraft.publishDate}
                    onChange={(e) => setPageDraft({ ...pageDraft, publishDate: e.target.value })}
                    className="w-full h-8 px-2.5 border border-[#D4D4D4] rounded-lg"
                  />
                )}
              </div>

              <div className="shopify-card p-4 space-y-2">
                <div className="font-bold text-[#303030]">Theme template</div>
                <select
                  value={pageDraft.template}
                  onChange={(e) => setPageDraft({ ...pageDraft, template: e.target.value as any })}
                  className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                >
                  <option value="Default page">Default page</option>
                  <option value="Atelier Lookbook">Atelier Lookbook</option>
                  <option value="B2B Wholesale">B2B Wholesale</option>
                  <option value="Contact">Contact</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PREFERENCES FORM ENGINE */}
      {subTab === 'preferences' && (
        <div className="space-y-4 max-w-4xl">
          <div className="shopify-card p-5 space-y-4 text-xs">
            <div className="flex items-center gap-2 text-sm font-bold text-[#303030]">
              <Lock className="w-4 h-4 text-[#008060]" />
              Store access &amp; buyer restrictions
            </div>

            <label className="flex items-start justify-between gap-4 p-3 rounded-xl bg-[#F9F9F9] border border-[#EBEBEB] cursor-pointer">
              <div>
                <div className="font-bold text-[#303030]">Private mode (password protected)</div>
                <div className="text-[#616161]">Limit online store visits during archive maintenance or private launches</div>
              </div>
              <input
                type="checkbox"
                checked={prefsDraft.privateMode}
                onChange={(e) => setPrefsDraft({ ...prefsDraft, privateMode: e.target.checked })}
                className="accent-[#008060] mt-1"
              />
            </label>

            {prefsDraft.privateMode && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pl-2">
                <div>
                  <label className="block font-semibold text-[#616161] mb-1">Visitor password</label>
                  <input
                    value={prefsDraft.storePassword}
                    onChange={(e) => setPrefsDraft({ ...prefsDraft, storePassword: e.target.value })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#616161] mb-1">Password banner message</label>
                  <input
                    value={prefsDraft.passwordMessage}
                    onChange={(e) => setPrefsDraft({ ...prefsDraft, passwordMessage: e.target.value })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
              </div>
            )}

            <label className="flex items-start justify-between gap-4 p-3 rounded-xl bg-[#F9F9F9] border border-[#EBEBEB] cursor-pointer">
              <div>
                <div className="font-bold text-[#303030]">Restrict access to B2B customers only</div>
                <div className="text-[#616161]">Only approved wholesale Companies can view FOB pricing &amp; submit carts</div>
              </div>
              <input
                type="checkbox"
                checked={prefsDraft.restrictB2bOnly}
                onChange={(e) => setPrefsDraft({ ...prefsDraft, restrictB2bOnly: e.target.checked })}
                className="accent-[#008060] mt-1"
              />
            </label>
          </div>

          <div className="shopify-card p-5 space-y-4 text-xs">
            <div className="text-sm font-bold text-[#303030]">Social sharing image &amp; Title / Meta SEO</div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
              <div className="md:col-span-5 space-y-2">
                <div className="border border-[#D4D4D4] rounded-xl overflow-hidden bg-[#FAFAFA]">
                  <img
                    src={prefsDraft.socialImage}
                    alt="Social share preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-36 object-cover"
                  />
                  <div className="p-3 bg-white border-t border-[#EBEBEB]">
                    <div className="text-[10px] uppercase text-[#8A8A8A]">shop.handsandhead.com</div>
                    <div className="text-xs font-bold text-[#303030] line-clamp-1">{prefsDraft.homePageTitle}</div>
                    <div className="text-[11px] text-[#616161] line-clamp-2">{prefsDraft.metaDescription}</div>
                  </div>
                </div>
                <div className="flex gap-1.5">
                  {Object.values(STUDIO_IMAGES).map((img) => (
                    <button
                      key={img}
                      type="button"
                      onClick={() => setPrefsDraft({ ...prefsDraft, socialImage: img })}
                      className={`w-9 h-9 rounded overflow-hidden border-2 cursor-pointer ${
                        prefsDraft.socialImage === img ? 'border-[#008060]' : 'border-transparent'
                      }`}
                    >
                      <img src={img} alt="Share option" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="md:col-span-7 space-y-3">
                <div>
                  <div className="flex justify-between mb-1">
                    <label className="font-semibold text-[#303030]">Home page title</label>
                    <span className={`tabular-nums ${prefsDraft.homePageTitle.length > 70 ? 'text-[#C81E1E] font-bold' : 'text-[#616161]'}`}>
                      {prefsDraft.homePageTitle.length} / 70 characters
                    </span>
                  </div>
                  <input
                    maxLength={90}
                    value={prefsDraft.homePageTitle}
                    onChange={(e) => setPrefsDraft({ ...prefsDraft, homePageTitle: e.target.value })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
                <div>
                  <div className="flex justify-between mb-1">
                    <label className="font-semibold text-[#303030]">Home page meta description</label>
                    <span className={`tabular-nums ${prefsDraft.metaDescription.length > 320 ? 'text-[#C81E1E] font-bold' : 'text-[#616161]'}`}>
                      {prefsDraft.metaDescription.length} / 320 characters
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    maxLength={350}
                    value={prefsDraft.metaDescription}
                    onChange={(e) => setPrefsDraft({ ...prefsDraft, metaDescription: e.target.value })}
                    className="w-full p-2.5 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
                <label className="flex items-center justify-between pt-1 cursor-pointer">
                  <span className="font-semibold text-[#303030]">Automatic hreflang tags for EU / JP / BD markets</span>
                  <input
                    type="checkbox"
                    checked={prefsDraft.automaticHreflang}
                    onChange={(e) => setPrefsDraft({ ...prefsDraft, automaticHreflang: e.target.checked })}
                    className="accent-[#008060]"
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="shopify-card p-5 space-y-3 text-xs">
            <div className="flex items-center gap-2 text-sm font-bold text-[#303030]">
              <Globe className="w-4 h-4 text-[#008060]" />
              Automatic redirection
            </div>
            <label className="flex items-center justify-between p-3 rounded-xl bg-[#F9F9F9] cursor-pointer">
              <div>
                <div className="font-semibold text-[#303030]">Country/region redirection</div>
                <div className="text-[#616161]">Automatically display EUR to EU buyers and BDT inside Bangladesh</div>
              </div>
              <input
                type="checkbox"
                checked={prefsDraft.autoRedirectCountry}
                onChange={(e) => setPrefsDraft({ ...prefsDraft, autoRedirectCountry: e.target.checked })}
                className="accent-[#008060]"
              />
            </label>
            <label className="flex items-center justify-between p-3 rounded-xl bg-[#F9F9F9] cursor-pointer">
              <div>
                <div className="font-semibold text-[#303030]">Language redirection</div>
                <div className="text-[#616161]">Switch browser locale cleanly between English, Bengali, Dutch, and German</div>
              </div>
              <input
                type="checkbox"
                checked={prefsDraft.autoRedirectLanguage}
                onChange={(e) => setPrefsDraft({ ...prefsDraft, autoRedirectLanguage: e.target.checked })}
                className="accent-[#008060]"
              />
            </label>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => {
                  onUpdateAdminState((prev) => ({
                    ...prev,
                    preferences: prefsDraft,
                    storePublic: !prefsDraft.privateMode,
                  }));
                  showToast('Store preferences saved');
                }}
                className="shopify-btn-primary"
              >
                Save preferences
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Draft Theme Modal */}
      {newThemeOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setNewThemeOpen(false)}>
          <form
            onSubmit={handleCreateNewTheme}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white rounded-xl border border-[#D4D4D4] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#EBEBEB] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#303030]">Create draft theme</h3>
              <button type="button" onClick={() => setNewThemeOpen(false)} className="p-1 hover:bg-[#F1F1F1] rounded cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 text-xs">
              <label className="block font-semibold text-[#303030] mb-1">Theme name</label>
              <input
                required
                value={newThemeName}
                onChange={(e) => setNewThemeName(e.target.value)}
                placeholder="e.g. Dhaka Eid Vault 2027"
                className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
              />
            </div>
            <div className="px-5 py-3 bg-[#F9F9F9] border-t border-[#EBEBEB] flex justify-end gap-2">
              <button type="button" onClick={() => setNewThemeOpen(false)} className="shopify-btn-secondary">
                Cancel
              </button>
              <button type="submit" className="shopify-btn-primary">
                Create draft
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Live Storefront Preview Modal */}
      {viewStoreOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setViewStoreOpen(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl bg-white rounded-2xl border border-[#D4D4D4] shadow-2xl overflow-hidden max-h-[88vh] flex flex-col"
          >
            <div className="px-5 py-3 bg-[#1A1A1A] text-white flex items-center justify-between text-xs">
              <span className="font-bold">
                Live Storefront Preview · {liveTheme?.name} ({adminState.storePublic ? 'Public' : 'Password Locked'})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setViewStoreOpen(false);
                    onChangeSubTab('customizer');
                  }}
                  className="px-3 py-1 rounded bg-[#008060] text-white font-semibold cursor-pointer"
                >
                  Open Customizer
                </button>
                <button type="button" onClick={() => setViewStoreOpen(false)} className="p-1 hover:bg-white/10 rounded cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="overflow-y-auto bg-white">
              <div className="bg-[#1A1A1A] text-white/80 text-[11px] text-center py-1.5">
                {adminState.customizer.header.announcementText}
              </div>
              <div className="relative h-64 overflow-hidden flex items-center px-8">
                <img
                  src={STUDIO_IMAGES.heroBanner}
                  alt="Storefront hero"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-black/45" />
                <div className="relative z-10 text-white max-w-lg space-y-2">
                  <div className="text-[10px] font-bold tracking-[0.2em] uppercase text-[#D1F7C4]">
                    {adminState.customizer.header.logoText}
                  </div>
                  <h2 className="text-2xl font-bold">{adminState.preferences.homePageTitle}</h2>
                  <p className="text-xs text-white/90">{adminState.preferences.metaDescription}</p>
                </div>
              </div>
              <div className="p-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
                {adminState.products.slice(0, 4).map((p) => (
                  <div key={p.id} className="border border-[#EBEBEB] rounded-xl overflow-hidden">
                    <img src={p.image} alt={p.title} referrerPolicy="no-referrer" className="w-full h-28 object-cover" />
                    <div className="p-2.5 text-xs">
                      <div className="font-bold text-[#303030] truncate">{p.title}</div>
                      <div className="text-[#616161] tabular-nums">৳{p.priceBdt.toLocaleString()}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
