import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Monitor,
  Smartphone,
  Maximize2,
  Undo2,
  Redo2,
  Eye,
  EyeOff,
  ChevronUp,
  ChevronDown,
  Plus,
  Trash2,
  Copy,
  CheckCircle2,
  Layout,
  Type,
  Image as ImageIcon,
  Code2,
  Quote,
  Sparkles,
} from 'lucide-react';
import {
  AdminPersistedState,
  STUDIO_IMAGES,
  ThemeCustomizerState,
  ThemeSection,
} from '../adminStateStore';

export interface ThemeCustomizerStudioProps {
  adminState: AdminPersistedState;
  onUpdateAdminState: (updater: (prev: AdminPersistedState) => AdminPersistedState) => void;
  onExit: () => void;
}

type SelectionTarget = 'header' | 'footer' | string;

export const ThemeCustomizerStudio: React.FC<ThemeCustomizerStudioProps> = ({
  adminState,
  onUpdateAdminState,
  onExit,
}) => {
  const [draft, setDraft] = useState<ThemeCustomizerState>(adminState.customizer);
  const [undoStack, setUndoStack] = useState<ThemeCustomizerState[]>([]);
  const [redoStack, setRedoStack] = useState<ThemeCustomizerState[]>([]);
  const [selected, setSelected] = useState<SelectionTarget>(adminState.customizer.sections[0]?.id || 'header');
  const [device, setDevice] = useState<'desktop' | 'mobile' | 'full'>('desktop');
  const [addSectionOpen, setAddSectionOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const isDirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(adminState.customizer),
    [draft, adminState.customizer]
  );

  const commitChange = (updater: (curr: ThemeCustomizerState) => ThemeCustomizerState) => {
    setUndoStack((prev) => [...prev.slice(-19), draft]);
    setRedoStack([]);
    setDraft((curr) => updater(curr));
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setRedoStack((r) => [draft, ...r]);
    setUndoStack((u) => u.slice(0, -1));
    setDraft(previous);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[0];
    setUndoStack((u) => [...u, draft]);
    setRedoStack((r) => r.slice(1));
    setDraft(next);
  };

  const handleSave = () => {
    onUpdateAdminState((prev) => ({
      ...prev,
      customizer: draft,
    }));
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const selectedSection = useMemo(
    () => draft.sections.find((s) => s.id === selected) || null,
    [draft.sections, selected]
  );

  const moveSection = (index: number, dir: -1 | 1) => {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= draft.sections.length) return;
    commitChange((curr) => {
      const list = [...curr.sections];
      const [item] = list.splice(index, 1);
      list.splice(nextIdx, 0, item);
      return { ...curr, sections: list };
    });
  };

  const toggleSectionVisible = (id: string) => {
    commitChange((curr) => ({
      ...curr,
      sections: curr.sections.map((s) => (s.id === id ? { ...s, visible: !s.visible } : s)),
    }));
  };

  const deleteSection = (id: string) => {
    commitChange((curr) => ({
      ...curr,
      sections: curr.sections.filter((s) => s.id !== id),
    }));
    if (selected === id) setSelected('header');
  };

  const duplicateSection = (sec: ThemeSection) => {
    const clone: ThemeSection = {
      ...sec,
      id: `sec-${Date.now()}`,
      name: `${sec.name} Copy`,
      settings: { ...sec.settings },
    };
    commitChange((curr) => ({
      ...curr,
      sections: [...curr.sections, clone],
    }));
    setSelected(clone.id);
  };

  const addSection = (type: ThemeSection['type']) => {
    const templates: Record<ThemeSection['type'], Omit<ThemeSection, 'id'>> = {
      hero: {
        type: 'hero',
        name: 'Hero Banner',
        visible: true,
        settings: {
          eyebrow: 'NEW SEASON DROP',
          heading: 'Engineered Vegetable-Tanned Carry',
          subheading: 'Small-batch Dhaka craft with global express fulfillment.',
          ctaLabel: 'Shop Collection',
          secondaryCtaLabel: 'Request B2B Spec',
          image: STUDIO_IMAGES.heroBanner,
          overlayOpacity: 40,
        },
      },
      featured_collection: {
        type: 'featured_collection',
        name: 'Featured Collection Grid',
        visible: true,
        settings: {
          heading: 'Curated Studio Pieces',
          subheading: 'Live inventory synced across Dhaka & EU channels',
          columns: 4,
          showPrices: true,
          showQuickAdd: true,
        },
      },
      pull_quote: {
        type: 'pull_quote',
        name: 'Pull Quote',
        visible: true,
        settings: {
          quote: '“Architectural proportions meet heirloom cowhide.”',
          attribution: 'Arutemika Design Desk',
          bgColor: '#F5F4F0',
        },
      },
      blog_carousel: {
        type: 'blog_carousel',
        name: 'Blog Posts Carousel',
        visible: true,
        settings: {
          heading: 'Atelier Journal',
          posts: [
            { title: 'Hide Drum Dyeing Standards', date: 'Dec 2026', readTime: '4 min read', image: STUDIO_IMAGES.wallet },
            { title: '280 GSM Heavy Jersey Care', date: 'Nov 2026', readTime: '3 min read', image: STUDIO_IMAGES.tee },
          ],
        },
      },
      custom_liquid: {
        type: 'custom_liquid',
        name: 'Custom Liquid',
        visible: true,
        settings: {
          heading: 'Trade & Compliance Banner',
          liquidCode: '{{ shop.name }} · BSCI, REACH Annex XVII & EUDR Ready · {{ products.count }} Live SKUs',
        },
      },
      newsletter: {
        type: 'newsletter',
        name: 'VIP Drop Signup',
        visible: true,
        settings: {
          heading: 'Join Private Leather Vault Releases',
          subheading: 'Early access to numbered Dhaka batches and wholesale lookbooks.',
          buttonLabel: 'Subscribe',
        },
      },
    };
    const created: ThemeSection = {
      id: `sec-${Date.now()}`,
      ...templates[type],
    };
    commitChange((curr) => ({
      ...curr,
      sections: [...curr.sections, created],
    }));
    setSelected(created.id);
    setAddSectionOpen(false);
  };

  const updateSectionSettings = (id: string, patch: Record<string, any>) => {
    commitChange((curr) => ({
      ...curr,
      sections: curr.sections.map((s) =>
        s.id === id ? { ...s, settings: { ...s.settings, ...patch } } : s
      ),
    }));
  };

  const activeTheme = adminState.themes.find((t) => t.id === draft.activeThemeId) || adminState.themes[0];
  const interpolatedLiquid = (raw: string) =>
    raw
      .replace(/<[^>]+>/g, ' ')
      .replace(/\{\{\s*shop\.name\s*\}\}/gi, adminState.settings.general.storeName || 'Hands & Head')
      .replace(/\{\{\s*products\.count\s*\}\}/gi, String(adminState.products.length))
      .replace(/\s+/g, ' ')
      .trim();

  return (
    <div className="fixed inset-0 z-50 bg-[#F1F1F1] flex flex-col text-[#303030]">
      {/* Top Studio Bar */}
      <header className="h-14 shrink-0 bg-white border-b border-[#D4D4D4] px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="shopify-btn-secondary py-1.5 px-2.5 text-xs"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Exit
          </button>

          <select
            value={draft.activeThemeId}
            onChange={(e) => commitChange((c) => ({ ...c, activeThemeId: e.target.value }))}
            className="h-8 px-2.5 text-xs font-bold border border-[#D4D4D4] rounded-lg bg-white"
          >
            {adminState.themes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} {t.isLive ? '(Live)' : '(Draft)'}
              </option>
            ))}
          </select>

          <select
            value={draft.previewPage}
            onChange={(e) => commitChange((c) => ({ ...c, previewPage: e.target.value as any }))}
            className="h-8 px-2.5 text-xs font-medium border border-[#D4D4D4] rounded-lg bg-white hidden sm:block"
          >
            <option value="Home page">Home page</option>
            <option value="Product page">Product page</option>
            <option value="Collection page">Collection page</option>
            <option value="About page">About page</option>
          </select>
        </div>

        {/* Device & Preview Mode Controls */}
        <div className="inline-flex bg-[#F1F1F1] p-0.5 rounded-lg">
          <button
            type="button"
            onClick={() => setDevice('desktop')}
            title="Desktop preview"
            className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer ${
              device === 'desktop' ? 'bg-white text-[#303030] shadow-xs' : 'text-[#616161]'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Desktop</span>
          </button>
          <button
            type="button"
            onClick={() => setDevice('mobile')}
            title="Mobile preview"
            className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer ${
              device === 'mobile' ? 'bg-white text-[#303030] shadow-xs' : 'text-[#616161]'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Mobile</span>
          </button>
          <button
            type="button"
            onClick={() => setDevice(device === 'full' ? 'desktop' : 'full')}
            title="Full screen preview"
            className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer ${
              device === 'full' ? 'bg-white text-[#303030] shadow-xs' : 'text-[#616161]'
            }`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Full</span>
          </button>
        </div>

        {/* Undo / Redo / Save */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            title="Undo"
            className="w-8 h-8 rounded-lg border border-[#D4D4D4] bg-white flex items-center justify-center disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            title="Redo"
            className="w-8 h-8 rounded-lg border border-[#D4D4D4] bg-white flex items-center justify-center disabled:opacity-40 cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          {savedNotice && (
            <span className="text-xs font-semibold text-[#008060] inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> Saved
            </span>
          )}
          <button
            type="button"
            onClick={handleSave}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
              isDirty
                ? 'bg-[#008060] hover:bg-[#006E52] text-white'
                : 'bg-[#303030] text-white'
            }`}
          >
            Save
          </button>
        </div>
      </header>

      {/* Main Split-Pane Editor */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Section Tree */}
        {device !== 'full' && (
          <aside className="w-64 shrink-0 bg-white border-r border-[#D4D4D4] flex flex-col overflow-y-auto">
            <div className="p-3 border-b border-[#EBEBEB]">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#616161] mb-2">
                Header Group
              </div>
              <button
                type="button"
                onClick={() => setSelected('header')}
                className={`w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                  selected === 'header' ? 'bg-[#E3F1EA] text-[#008060]' : 'hover:bg-[#F7F7F7] text-[#303030]'
                }`}
              >
                <Layout className="w-3.5 h-3.5" />
                Header &amp; Announcement
              </button>
            </div>

            <div className="p-3 flex-1 space-y-1.5">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#616161]">
                  Template ({draft.previewPage})
                </span>
                <span className="text-[10px] text-[#8A8A8A]">{draft.sections.length}</span>
              </div>

              {draft.sections.map((sec, idx) => (
                <div
                  key={sec.id}
                  onClick={() => setSelected(sec.id)}
                  className={`group px-2.5 py-2 rounded-lg text-xs flex items-center justify-between gap-1 cursor-pointer border ${
                    selected === sec.id
                      ? 'bg-[#E3F1EA] border-[#B5DEC8] text-[#008060] font-bold'
                      : 'bg-white border-transparent hover:bg-[#F7F7F7] text-[#303030]'
                  }`}
                >
                  <span className={`truncate ${!sec.visible ? 'opacity-45 line-through' : ''}`}>{sec.name}</span>
                  <div
                    className="flex items-center gap-0.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => moveSection(idx, -1)}
                      title="Move up"
                      className="p-0.5 text-[#616161] hover:text-[#303030] cursor-pointer"
                    >
                      <ChevronUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSection(idx, 1)}
                      title="Move down"
                      className="p-0.5 text-[#616161] hover:text-[#303030] cursor-pointer"
                    >
                      <ChevronDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSectionVisible(sec.id)}
                      title="Toggle visibility"
                      className="p-0.5 text-[#616161] hover:text-[#303030] cursor-pointer"
                    >
                      {sec.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    </button>
                  </div>
                </div>
              ))}

              {/* + Add section */}
              <div className="relative pt-2">
                <button
                  type="button"
                  onClick={() => setAddSectionOpen((v) => !v)}
                  className="w-full py-2 px-3 rounded-lg border border-dashed border-[#A3A3A3] hover:border-[#303030] text-xs font-semibold text-[#008060] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add section
                </button>
                {addSectionOpen && (
                  <div className="mt-1.5 p-1.5 bg-white border border-[#D4D4D4] rounded-xl shadow-lg space-y-1">
                    {[
                      { type: 'hero' as const, label: 'Hero Banner', icon: <ImageIcon className="w-3.5 h-3.5" /> },
                      { type: 'featured_collection' as const, label: 'Featured Collection', icon: <Layout className="w-3.5 h-3.5" /> },
                      { type: 'pull_quote' as const, label: 'Pull Quote', icon: <Quote className="w-3.5 h-3.5" /> },
                      { type: 'blog_carousel' as const, label: 'Blog Posts Carousel', icon: <Type className="w-3.5 h-3.5" /> },
                      { type: 'custom_liquid' as const, label: 'Custom Liquid', icon: <Code2 className="w-3.5 h-3.5" /> },
                      { type: 'newsletter' as const, label: 'VIP Newsletter', icon: <Sparkles className="w-3.5 h-3.5" /> },
                    ].map((opt) => (
                      <button
                        key={opt.type}
                        type="button"
                        onClick={() => addSection(opt.type)}
                        className="w-full px-2.5 py-1.5 rounded-lg text-xs text-left hover:bg-[#F1F1F1] flex items-center gap-2 cursor-pointer"
                      >
                        {opt.icon}
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="p-3 border-t border-[#EBEBEB]">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#616161] mb-2">
                Footer Group
              </div>
              <button
                type="button"
                onClick={() => setSelected('footer')}
                className={`w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                  selected === 'footer' ? 'bg-[#E3F1EA] text-[#008060]' : 'hover:bg-[#F7F7F7] text-[#303030]'
                }`}
              >
                <Layout className="w-3.5 h-3.5" />
                Footer &amp; Policies
              </button>
            </div>
          </aside>
        )}

        {/* Center Interactive Preview Canvas */}
        <main className="flex-1 min-w-0 overflow-y-auto p-4 sm:p-6 flex justify-center bg-[#E7E7E7]">
          <div
            className={`bg-white shadow-2xl border border-[#D4D4D4] overflow-hidden transition-all h-fit ${
              device === 'mobile' ? 'w-[390px] rounded-3xl' : 'w-full max-w-[1040px] rounded-xl'
            }`}
          >
            {/* Preview Browser Top */}
            <div className="px-4 py-2 bg-[#F9F9F9] border-b border-[#EBEBEB] flex items-center justify-between text-[11px] text-[#616161]">
              <span>{activeTheme?.name} · {draft.previewPage}</span>
              <span className="font-mono">shop.handsandhead.com</span>
            </div>

            {/* Announcement + Header */}
            <div
              onClick={() => setSelected('header')}
              className={`cursor-pointer transition-all ${
                selected === 'header' ? 'ring-2 ring-inset ring-[#008060]' : 'hover:ring-1 hover:ring-inset hover:ring-[#A3A3A3]'
              }`}
            >
              {draft.header.showAnnouncement && (
                <div className="bg-[#1A1A1A] text-white text-[11px] font-medium text-center py-2 px-4">
                  {draft.header.announcementText}
                </div>
              )}
              <div
                className="px-6 py-4 border-b border-[#EBEBEB] flex items-center justify-between gap-4"
                style={{ backgroundColor: draft.header.bgColor }}
              >
                <span className="font-black tracking-[0.2em] text-sm text-[#1A1A1A]">{draft.header.logoText}</span>
                {device !== 'mobile' && (
                  <nav className="flex items-center gap-5 text-xs font-medium text-[#303030]">
                    {draft.header.menuItems.map((m) => (
                      <span key={m}>{m}</span>
                    ))}
                  </nav>
                )}
                <span className="text-xs font-semibold text-[#303030]">Cart (2)</span>
              </div>
            </div>

            {/* Dynamic Template Sections */}
            {draft.sections
              .filter((s) => s.visible)
              .map((sec) => {
                const isSelected = selected === sec.id;
                const ringCls = isSelected
                  ? 'ring-2 ring-inset ring-[#008060]'
                  : 'hover:ring-1 hover:ring-inset hover:ring-[#A3A3A3]';

                if (sec.type === 'hero') {
                  return (
                    <div
                      key={sec.id}
                      onClick={() => setSelected(sec.id)}
                      className={`relative min-h-[300px] flex items-center cursor-pointer overflow-hidden ${ringCls}`}
                    >
                      <img
                        src={sec.settings.image || STUDIO_IMAGES.heroBanner}
                        alt={sec.settings.heading}
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                      <div
                        className="absolute inset-0 bg-black"
                        style={{ opacity: (Number(sec.settings.overlayOpacity ?? 45) || 45) / 100 }}
                      />
                      <div className="relative z-10 p-8 sm:p-12 max-w-xl text-white space-y-3">
                        <div className="text-[11px] font-bold tracking-[0.2em] uppercase text-[#D1F7C4]">
                          {sec.settings.eyebrow}
                        </div>
                        <h2 className="text-2xl sm:text-3xl font-bold leading-tight">{sec.settings.heading}</h2>
                        <p className="text-xs sm:text-sm text-white/90">{sec.settings.subheading}</p>
                        <div className="flex flex-wrap gap-2.5 pt-2">
                          <span className="px-4 py-2 rounded-lg bg-white text-[#1A1A1A] text-xs font-bold">
                            {sec.settings.ctaLabel}
                          </span>
                          {sec.settings.secondaryCtaLabel && (
                            <span className="px-4 py-2 rounded-lg border border-white/70 text-white text-xs font-semibold">
                              {sec.settings.secondaryCtaLabel}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                }

                if (sec.type === 'featured_collection') {
                  const cols = device === 'mobile' ? 2 : Number(sec.settings.columns || 4);
                  return (
                    <div
                      key={sec.id}
                      onClick={() => setSelected(sec.id)}
                      className={`p-6 sm:p-8 cursor-pointer ${ringCls}`}
                    >
                      <div className="mb-4">
                        <h3 className="text-lg font-bold text-[#1A1A1A]">{sec.settings.heading}</h3>
                        <p className="text-xs text-[#616161]">{sec.settings.subheading}</p>
                      </div>
                      <div
                        className="grid gap-4"
                        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
                      >
                        {adminState.products.slice(0, cols).map((prod) => (
                          <div key={prod.id} className="border border-[#EBEBEB] rounded-xl overflow-hidden bg-white">
                            <div className="aspect-[4/3] bg-[#F7F7F7]">
                              <img
                                src={prod.image}
                                alt={prod.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="p-3 space-y-1">
                              <div className="text-xs font-bold text-[#1A1A1A] line-clamp-1">{prod.title}</div>
                              {sec.settings.showPrices && (
                                <div className="text-xs font-semibold text-[#616161] tabular-nums">
                                  ৳{prod.priceBdt.toLocaleString()}
                                </div>
                              )}
                              {sec.settings.showQuickAdd && (
                                <div className="pt-1">
                                  <span className="block text-center py-1.5 rounded-lg bg-[#1A1A1A] text-white text-[11px] font-semibold">
                                    Add to bag
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                }

                if (sec.type === 'pull_quote') {
                  return (
                    <div
                      key={sec.id}
                      onClick={() => setSelected(sec.id)}
                      className={`p-8 text-center cursor-pointer ${ringCls}`}
                      style={{ backgroundColor: sec.settings.bgColor || '#F5F4F0' }}
                    >
                      <blockquote className="max-w-2xl mx-auto text-base sm:text-lg font-medium text-[#1A1A1A] italic">
                        {sec.settings.quote}
                      </blockquote>
                      <div className="mt-2 text-xs font-semibold text-[#616161]">{sec.settings.attribution}</div>
                    </div>
                  );
                }

                if (sec.type === 'blog_carousel') {
                  const posts = Array.isArray(sec.settings.posts) ? sec.settings.posts : [];
                  return (
                    <div key={sec.id} onClick={() => setSelected(sec.id)} className={`p-6 sm:p-8 cursor-pointer ${ringCls}`}>
                      <h3 className="text-base font-bold text-[#1A1A1A] mb-3">{sec.settings.heading}</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        {posts.map((post: any, i: number) => (
                          <div key={i} className="border border-[#EBEBEB] rounded-xl overflow-hidden">
                            <img
                              src={post.image || STUDIO_IMAGES.wallet}
                              alt={post.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-28 object-cover"
                            />
                            <div className="p-3">
                              <div className="text-[10px] text-[#616161]">
                                {post.date} · {post.readTime}
                              </div>
                              <div className="text-xs font-bold text-[#1A1A1A] mt-0.5">{post.title}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                }

                if (sec.type === 'custom_liquid') {
                  return (
                    <div key={sec.id} onClick={() => setSelected(sec.id)} className={`px-6 py-4 cursor-pointer ${ringCls}`}>
                      <div className="p-4 rounded-xl bg-[#1A1A1A] text-white flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold">{interpolatedLiquid(sec.settings.liquidCode || '')}</span>
                        <span className="px-2 py-0.5 rounded bg-[#008060] text-white text-[10px] font-bold">
                          Liquid Block
                        </span>
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={sec.id} onClick={() => setSelected(sec.id)} className={`p-8 bg-[#F9F9F9] text-center cursor-pointer ${ringCls}`}>
                    <h3 className="text-base font-bold text-[#1A1A1A]">{sec.settings.heading}</h3>
                    <p className="text-xs text-[#616161] mt-1">{sec.settings.subheading}</p>
                    <div className="mt-3 max-w-sm mx-auto flex gap-2">
                      <span className="flex-1 h-9 px-3 bg-white border border-[#D4D4D4] rounded-lg flex items-center text-xs text-[#8A8A8A]">
                        buyer@atelier.com
                      </span>
                      <span className="px-4 h-9 rounded-lg bg-[#1A1A1A] text-white text-xs font-bold flex items-center">
                        {sec.settings.buttonLabel || 'Subscribe'}
                      </span>
                    </div>
                  </div>
                );
              })}

            {/* Footer */}
            <footer
              onClick={() => setSelected('footer')}
              className={`bg-[#1A1A1A] text-white p-8 cursor-pointer ${
                selected === 'footer' ? 'ring-2 ring-inset ring-[#008060]' : ''
              }`}
            >
              <div className="flex flex-wrap justify-between gap-6">
                <div className="max-w-sm space-y-2">
                  <div className="font-black tracking-[0.2em] text-xs">{draft.header.logoText}</div>
                  <p className="text-xs text-zinc-400">{draft.footer.brandNote}</p>
                </div>
                {draft.footer.showPaymentIcons && (
                  <div className="flex items-center gap-2 text-[11px] text-zinc-300">
                    <span className="px-2 py-1 rounded bg-white/10">bKash</span>
                    <span className="px-2 py-1 rounded bg-white/10">VISA</span>
                    <span className="px-2 py-1 rounded bg-white/10">DHL COD</span>
                  </div>
                )}
              </div>
              <div className="mt-6 pt-4 border-t border-white/10 text-[11px] text-zinc-400">
                {draft.footer.copyrightText}
              </div>
            </footer>
          </div>
        </main>

        {/* Right Property Inspector */}
        {device !== 'full' && (
          <aside className="w-72 shrink-0 bg-white border-l border-[#D4D4D4] overflow-y-auto p-4 space-y-4 text-xs">
            {selected === 'header' && (
              <>
                <div className="font-bold text-sm text-[#303030] border-b border-[#EBEBEB] pb-2">Header Settings</div>
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="font-semibold">Show announcement bar</span>
                  <input
                    type="checkbox"
                    checked={draft.header.showAnnouncement}
                    onChange={(e) =>
                      commitChange((c) => ({ ...c, header: { ...c.header, showAnnouncement: e.target.checked } }))
                    }
                    className="accent-[#008060]"
                  />
                </label>
                <div>
                  <label className="block font-semibold text-[#616161] mb-1">Announcement text</label>
                  <textarea
                    rows={2}
                    value={draft.header.announcementText}
                    onChange={(e) =>
                      commitChange((c) => ({ ...c, header: { ...c.header, announcementText: e.target.value } }))
                    }
                    className="w-full p-2 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#616161] mb-1">Brand wordmark</label>
                  <input
                    value={draft.header.logoText}
                    onChange={(e) =>
                      commitChange((c) => ({ ...c, header: { ...c.header, logoText: e.target.value } }))
                    }
                    className="w-full h-8 px-2.5 border border-[#D4D4D4] rounded-lg font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#616161] mb-1">Navigation items (comma separated)</label>
                  <input
                    value={draft.header.menuItems.join(', ')}
                    onChange={(e) =>
                      commitChange((c) => ({
                        ...c,
                        header: {
                          ...c.header,
                          menuItems: e.target.value
                            .split(',')
                            .map((x) => x.trim())
                            .filter(Boolean),
                        },
                      }))
                    }
                    className="w-full h-8 px-2.5 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
              </>
            )}

            {selected === 'footer' && (
              <>
                <div className="font-bold text-sm text-[#303030] border-b border-[#EBEBEB] pb-2">Footer Settings</div>
                <div>
                  <label className="block font-semibold text-[#616161] mb-1">Atelier description</label>
                  <textarea
                    rows={3}
                    value={draft.footer.brandNote}
                    onChange={(e) =>
                      commitChange((c) => ({ ...c, footer: { ...c.footer, brandNote: e.target.value } }))
                    }
                    className="w-full p-2 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="font-semibold">Show payment badges</span>
                  <input
                    type="checkbox"
                    checked={draft.footer.showPaymentIcons}
                    onChange={(e) =>
                      commitChange((c) => ({ ...c, footer: { ...c.footer, showPaymentIcons: e.target.checked } }))
                    }
                    className="accent-[#008060]"
                  />
                </label>
                <div>
                  <label className="block font-semibold text-[#616161] mb-1">Copyright line</label>
                  <input
                    value={draft.footer.copyrightText}
                    onChange={(e) =>
                      commitChange((c) => ({ ...c, footer: { ...c.footer, copyrightText: e.target.value } }))
                    }
                    className="w-full h-8 px-2.5 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
              </>
            )}

            {selectedSection && (
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-2">
                  <span className="font-bold text-sm text-[#303030]">{selectedSection.name}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => duplicateSection(selectedSection)}
                      title="Duplicate section"
                      className="p-1 hover:bg-[#F1F1F1] rounded cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSection(selectedSection.id)}
                      title="Remove section"
                      className="p-1 text-[#C81E1E] hover:bg-[#FEE2E2] rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {selectedSection.type === 'hero' && (
                  <>
                    <div>
                      <label className="block font-semibold text-[#616161] mb-1">Eyebrow</label>
                      <input
                        value={selectedSection.settings.eyebrow || ''}
                        onChange={(e) => updateSectionSettings(selectedSection.id, { eyebrow: e.target.value })}
                        className="w-full h-8 px-2.5 border border-[#D4D4D4] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#616161] mb-1">Heading</label>
                      <input
                        value={selectedSection.settings.heading || ''}
                        onChange={(e) => updateSectionSettings(selectedSection.id, { heading: e.target.value })}
                        className="w-full h-8 px-2.5 border border-[#D4D4D4] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#616161] mb-1">Subheading</label>
                      <textarea
                        rows={2}
                        value={selectedSection.settings.subheading || ''}
                        onChange={(e) => updateSectionSettings(selectedSection.id, { subheading: e.target.value })}
                        className="w-full p-2 border border-[#D4D4D4] rounded-lg"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-semibold text-[#616161] mb-1">Primary CTA</label>
                        <input
                          value={selectedSection.settings.ctaLabel || ''}
                          onChange={(e) => updateSectionSettings(selectedSection.id, { ctaLabel: e.target.value })}
                          className="w-full h-8 px-2 border border-[#D4D4D4] rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#616161] mb-1">Overlay ({selectedSection.settings.overlayOpacity}%)</label>
                        <input
                          type="range"
                          min={0}
                          max={80}
                          value={selectedSection.settings.overlayOpacity ?? 45}
                          onChange={(e) =>
                            updateSectionSettings(selectedSection.id, { overlayOpacity: Number(e.target.value) })
                          }
                          className="w-full accent-[#008060]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block font-semibold text-[#616161] mb-1">Studio Hero Image</label>
                      <div className="grid grid-cols-5 gap-1.5">
                        {Object.values(STUDIO_IMAGES).map((img) => (
                          <button
                            key={img}
                            type="button"
                            onClick={() => updateSectionSettings(selectedSection.id, { image: img })}
                            className={`aspect-square rounded overflow-hidden border-2 cursor-pointer ${
                              selectedSection.settings.image === img ? 'border-[#008060]' : 'border-transparent'
                            }`}
                          >
                            <img src={img} alt="Hero choice" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {selectedSection.type === 'featured_collection' && (
                  <>
                    <div>
                      <label className="block font-semibold text-[#616161] mb-1">Section heading</label>
                      <input
                        value={selectedSection.settings.heading || ''}
                        onChange={(e) => updateSectionSettings(selectedSection.id, { heading: e.target.value })}
                        className="w-full h-8 px-2.5 border border-[#D4D4D4] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#616161] mb-1">Columns per row</label>
                      <select
                        value={selectedSection.settings.columns || 4}
                        onChange={(e) => updateSectionSettings(selectedSection.id, { columns: Number(e.target.value) })}
                        className="w-full h-8 px-2.5 border border-[#D4D4D4] rounded-lg"
                      >
                        <option value={2}>2 columns</option>
                        <option value={3}>3 columns</option>
                        <option value={4}>4 columns</option>
                      </select>
                    </div>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span>Show product prices</span>
                      <input
                        type="checkbox"
                        checked={Boolean(selectedSection.settings.showPrices)}
                        onChange={(e) => updateSectionSettings(selectedSection.id, { showPrices: e.target.checked })}
                        className="accent-[#008060]"
                      />
                    </label>
                    <label className="flex items-center justify-between cursor-pointer">
                      <span>Show Quick Add buttons</span>
                      <input
                        type="checkbox"
                        checked={Boolean(selectedSection.settings.showQuickAdd)}
                        onChange={(e) => updateSectionSettings(selectedSection.id, { showQuickAdd: e.target.checked })}
                        className="accent-[#008060]"
                      />
                    </label>
                  </>
                )}

                {selectedSection.type === 'pull_quote' && (
                  <>
                    <div>
                      <label className="block font-semibold text-[#616161] mb-1">Quote text</label>
                      <textarea
                        rows={3}
                        value={selectedSection.settings.quote || ''}
                        onChange={(e) => updateSectionSettings(selectedSection.id, { quote: e.target.value })}
                        className="w-full p-2 border border-[#D4D4D4] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#616161] mb-1">Attribution</label>
                      <input
                        value={selectedSection.settings.attribution || ''}
                        onChange={(e) => updateSectionSettings(selectedSection.id, { attribution: e.target.value })}
                        className="w-full h-8 px-2.5 border border-[#D4D4D4] rounded-lg"
                      />
                    </div>
                  </>
                )}

                {selectedSection.type === 'blog_carousel' && (
                  <div>
                    <label className="block font-semibold text-[#616161] mb-1">Carousel heading</label>
                    <input
                      value={selectedSection.settings.heading || ''}
                      onChange={(e) => updateSectionSettings(selectedSection.id, { heading: e.target.value })}
                      className="w-full h-8 px-2.5 border border-[#D4D4D4] rounded-lg"
                    />
                  </div>
                )}

                {selectedSection.type === 'custom_liquid' && (
                  <div>
                    <label className="block font-semibold text-[#616161] mb-1">Liquid template code</label>
                    <textarea
                      rows={5}
                      value={selectedSection.settings.liquidCode || ''}
                      onChange={(e) => updateSectionSettings(selectedSection.id, { liquidCode: e.target.value })}
                      className="w-full p-2 font-mono text-[11px] border border-[#D4D4D4] rounded-lg"
                    />
                    <p className="text-[10px] text-[#8A8A8A] mt-1">
                      Supports {'{{ shop.name }}'} and {'{{ products.count }}'} variables cleanly.
                    </p>
                  </div>
                )}

                {selectedSection.type === 'newsletter' && (
                  <>
                    <div>
                      <label className="block font-semibold text-[#616161] mb-1">Heading</label>
                      <input
                        value={selectedSection.settings.heading || ''}
                        onChange={(e) => updateSectionSettings(selectedSection.id, { heading: e.target.value })}
                        className="w-full h-8 px-2.5 border border-[#D4D4D4] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#616161] mb-1">Button label</label>
                      <input
                        value={selectedSection.settings.buttonLabel || ''}
                        onChange={(e) => updateSectionSettings(selectedSection.id, { buttonLabel: e.target.value })}
                        className="w-full h-8 px-2.5 border border-[#D4D4D4] rounded-lg"
                      />
                    </div>
                  </>
                )}
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
};
