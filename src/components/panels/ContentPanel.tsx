import React, { useMemo, useState } from 'react';
import {
  Archive,
  Database,
  FileText,
  Film,
  History,
  Menu,
  Newspaper,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  archiveCmsRecord,
  restoreCmsRecord,
  saveCmsRecord,
  useCmsGateway,
} from '../../engine/cmsSyncGateway';
import { tr } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { MediaAssetItem, TemplatePageKey } from '../../types/builder';
import {
  CmsMediaRecord,
  CmsMenuItem,
  CmsMenuRecord,
  CmsMetaobjectEnvelope,
  CmsPageRecord,
  CmsPostRecord,
} from '../../types/cms';
import { MetaobjectKind } from '../../types/platform';
import { RevisionsDrawer } from '../cms/RevisionsDrawer';
import { AiCreativeStudioPanel } from '../creative/AiCreativeStudioPanel';
import { getShellTokens } from '../layout/themeTokens';

type ContentTab = 'pages' | 'posts' | 'media' | 'menus' | 'metaobjects' | 'creative';

const METAOBJECT_KINDS: { id: MetaobjectKind; label: string; labelBn: string }[] = [
  { id: 'size_chart', label: 'Size Charts', labelBn: 'সাইজ চার্ট' },
  { id: 'material_spec', label: 'Material Specs', labelBn: 'ম্যাটেরিয়াল স্পেক' },
  { id: 'lookbook_chapter', label: 'Lookbooks', labelBn: 'লুকবুক' },
  { id: 'compliance_dossier', label: 'Compliance', labelBn: 'কমপ্লায়েন্স' },
];

export const ContentPanel: React.FC = () => {
  const { state, dispatch } = useBuilderStore();
  const cms = useCmsGateway();
  const locale = state.locale;
  const bn = locale === 'bn';
  const t = getShellTokens(state.osVisualMode);

  const [tab, setTab] = useState<ContentTab>('pages');
  const [archivedTab, setArchivedTab] = useState<'active' | 'archived'>('active');
  const [kindFilter, setKindFilter] = useState<'all' | MediaAssetItem['kind']>('all');

  const [editingPage, setEditingPage] = useState<CmsPageRecord | null>(null);
  const [editingPost, setEditingPost] = useState<CmsPostRecord | null>(null);
  const [editingMedia, setEditingMedia] = useState<CmsMediaRecord | null>(null);
  const [editingMenu, setEditingMenu] = useState<CmsMenuRecord | null>(null);
  const [editingMeta, setEditingMeta] = useState<CmsMetaobjectEnvelope | null>(null);
  const [metaFieldLabel, setMetaFieldLabel] = useState('Spec');
  const [metaFieldValue, setMetaFieldValue] = useState('');

  const [revTarget, setRevTarget] = useState<{
    collection: 'cms_pages' | 'cms_posts' | 'cms_media' | 'cms_menus' | 'cms_metaobjects';
    id: string;
    title: string;
  } | null>(null);

  const filterArchive = <T extends { archived?: boolean }>(items: T[]) =>
    items.filter((x) => (archivedTab === 'active' ? !x.archived : Boolean(x.archived)));

  const visiblePages = useMemo(() => filterArchive(cms.pages), [cms.pages, archivedTab]);
  const visiblePosts = useMemo(() => filterArchive(cms.posts), [cms.posts, archivedTab]);
  const visibleMenus = useMemo(() => filterArchive(cms.menus), [cms.menus, archivedTab]);
  const visibleMetas = useMemo(() => filterArchive(cms.metaobjects), [cms.metaobjects, archivedTab]);
  const visibleMedia = useMemo(
    () =>
      filterArchive(cms.media).filter(
        (m) => kindFilter === 'all' || m.kind === kindFilter
      ),
    [cms.media, archivedTab, kindFilter]
  );

  const handleCreateAction = () => {
    const ts = new Date().toISOString();
    if (tab === 'pages') {
      setEditingPage({
        id: `pg-${Date.now().toString(36)}`,
        title: '',
        slug: '/pages/',
        body: '',
        template: 'Story',
        status: 'draft',
        seoTitle: '',
        seoDescription: '',
        createdAt: ts,
        updatedAt: ts,
      });
    } else if (tab === 'posts') {
      setEditingPost({
        id: `post-${Date.now().toString(36)}`,
        title: '',
        slug: '/journal/',
        excerpt: '',
        body: '',
        category: 'Atelier Dispatch',
        tags: [],
        featuredMediaUrl: cms.media[0]?.url || '',
        status: 'draft',
        seoTitle: '',
        seoDescription: '',
        createdAt: ts,
        updatedAt: ts,
      });
    } else if (tab === 'media') {
      setEditingMedia({
        id: `media-${Date.now().toString(36)}`,
        title: '',
        url: '',
        altText: '',
        kind: 'editorial',
        aspect: '16:9',
        brand: 'HANDS & HEAD',
        specTag: '4K STUDIO',
        createdAt: ts,
        updatedAt: ts,
      });
    } else if (tab === 'menus') {
      setEditingMenu({
        id: `menu-${Date.now().toString(36)}`,
        name: '',
        location: 'header',
        items: [
          {
            id: `mi-${Date.now().toString(36)}`,
            label: 'New Link',
            labelBn: 'নতুন লিংক',
            url: '/collections/rawx',
            targetType: 'collection',
          },
        ],
        createdAt: ts,
        updatedAt: ts,
      });
    } else {
      setMetaFieldLabel('Primary Spec');
      setMetaFieldValue('');
      setEditingMeta({
        id: `meta-${Date.now().toString(36)}`,
        handle: '',
        kind: 'size_chart',
        title: '',
        titleBn: '',
        status: 'Published',
        fields: [],
        createdAt: ts,
        updatedAt: ts,
      });
    }
  };

  const tabs: { id: ContentTab; label: string; labelBn: string; icon: React.ReactNode }[] = [
    { id: 'pages', label: 'Pages', labelBn: 'পেজ', icon: <FileText className="w-3.5 h-3.5" /> },
    { id: 'posts', label: 'Posts', labelBn: 'পোস্ট', icon: <Newspaper className="w-3.5 h-3.5" /> },
    { id: 'media', label: 'Media', labelBn: 'মিডিয়া', icon: <Film className="w-3.5 h-3.5" /> },
    { id: 'menus', label: 'Menus', labelBn: 'মেনু', icon: <Menu className="w-3.5 h-3.5" /> },
    { id: 'metaobjects', label: 'Metaobjects', labelBn: 'মেটা', icon: <Database className="w-3.5 h-3.5" /> },
    { id: 'creative', label: 'AI Creative Studio', labelBn: 'AI ক্রিয়েটিভ', icon: <Sparkles className="w-3.5 h-3.5 text-[#facc15]" /> },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className={`text-xl font-bold tracking-tight ${t.textPrimary} flex items-center gap-2`}>
            <span className="hh-status-dot bg-[#10b981]" aria-hidden="true" />
            <span>{bn ? 'কন্টেন্ট ও পাবলিশিং CMS' : 'Content & Publishing CMS'}</span>
          </h1>
          <div className={`text-xs font-mono mt-0.5 ${t.textMuted}`}>
            {visiblePages.length} pages · {visiblePosts.length} posts · {visibleMedia.length} media · {visibleMenus.length} menus
          </div>
        </div>

        {tab !== 'creative' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-0.5 rounded-md border border-white/[0.09] bg-[#08080e] text-[11px] font-mono">
              <button
                type="button"
                onClick={() => setArchivedTab('active')}
                className={`px-2.5 py-1 rounded cursor-pointer ${
                  archivedTab === 'active' ? 'bg-white text-[#06060b] font-bold' : 'text-zinc-400'
                }`}
              >
                {bn ? 'সক্রিয়' : 'Active'}
              </button>
              <button
                type="button"
                onClick={() => setArchivedTab('archived')}
                className={`px-2.5 py-1 rounded cursor-pointer ${
                  archivedTab === 'archived' ? 'bg-white text-[#06060b] font-bold' : 'text-zinc-400'
                }`}
              >
                {bn ? 'আর্কাইভ' : 'Archived'}
              </button>
            </div>

            <button
              type="button"
              onClick={handleCreateAction}
              className="h-9 px-3.5 rounded-md bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{bn ? 'নতুন তৈরি' : 'New Entry'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Sub-Tabs */}
      <div className="inline-flex flex-wrap p-0.5 rounded-md border border-white/[0.09] bg-[#08080e]">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-3 py-1.5 rounded text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              tab === item.id ? 'bg-[#e11d48] text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {item.icon}
            <span>{bn ? item.labelBn : item.label}</span>
          </button>
        ))}
      </div>

      {/* 1. PAGES */}
      {tab === 'pages' && (
        <div className="rounded-lg hh-section-shell overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#08080e] border-b border-white/[0.09]">
                <tr className="text-[11px] font-mono text-zinc-400">
                  <th className="py-2.5 px-4">{bn ? 'শিরোনাম' : 'Page'}</th>
                  <th className="py-2.5 px-3">Slug</th>
                  <th className="py-2.5 px-3">Template</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] text-xs">
                {visiblePages.map((pg) => (
                  <tr
                    key={pg.id}
                    onClick={() => setEditingPage(pg)}
                    className="hh-row-interactive hover:bg-white/[0.035] cursor-pointer"
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-white">{pg.title}</div>
                      <div className="text-[11px] text-zinc-500 truncate max-w-[300px]">{pg.body}</div>
                    </td>
                    <td className="py-3 px-3 font-mono text-zinc-300">{pg.slug}</td>
                    <td className="py-3 px-3 font-mono text-[#facc15]">{pg.template}</td>
                    <td className="py-3 px-3 font-mono">
                      <span className={pg.status === 'published' ? 'text-[#10b981]' : 'text-zinc-400'}>
                        {pg.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setRevTarget({ collection: 'cms_pages', id: pg.id, title: pg.title })
                          }
                          title="Revisions"
                          className="w-7 h-7 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-zinc-300 cursor-pointer"
                        >
                          <History className="w-3.5 h-3.5" />
                        </button>
                        {pg.archived ? (
                          <button
                            type="button"
                            onClick={() => void restoreCmsRecord('cms_pages', pg.id)}
                            title="Restore"
                            className="w-7 h-7 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-[#10b981] cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void archiveCmsRecord('cms_pages', pg.id)}
                            title="Archive"
                            className="w-7 h-7 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-zinc-400 hover:text-[#e11d48] cursor-pointer"
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. BLOG POSTS */}
      {tab === 'posts' && (
        <div className="rounded-lg hh-section-shell overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#08080e] border-b border-white/[0.09]">
                <tr className="text-[11px] font-mono text-zinc-400">
                  <th className="py-2.5 px-4">Post</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Slug</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] text-xs">
                {visiblePosts.map((post) => (
                  <tr
                    key={post.id}
                    onClick={() => setEditingPost(post)}
                    className="hh-row-interactive hover:bg-white/[0.035] cursor-pointer"
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-white">{post.title}</div>
                      <div className="text-[11px] text-zinc-500 truncate max-w-[300px]">{post.excerpt}</div>
                    </td>
                    <td className="py-3 px-3 font-mono text-[#facc15]">{post.category}</td>
                    <td className="py-3 px-3 font-mono text-zinc-400">{post.slug}</td>
                    <td className="py-3 px-3 font-mono">
                      <span className={post.status === 'published' ? 'text-[#10b981]' : 'text-zinc-400'}>
                        {post.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setRevTarget({ collection: 'cms_posts', id: post.id, title: post.title })
                          }
                          title="Revisions"
                          className="w-7 h-7 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-zinc-300 cursor-pointer"
                        >
                          <History className="w-3.5 h-3.5" />
                        </button>
                        {post.archived ? (
                          <button
                            type="button"
                            onClick={() => void restoreCmsRecord('cms_posts', post.id)}
                            title="Restore"
                            className="w-7 h-7 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-[#10b981] cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void archiveCmsRecord('cms_posts', post.id)}
                            title="Archive"
                            className="w-7 h-7 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-zinc-400 hover:text-[#e11d48] cursor-pointer"
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. MEDIA LIBRARY */}
      {tab === 'media' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: tr(locale, 'mediaAll') },
                { id: 'reel', label: tr(locale, 'mediaReels') },
                { id: 'editorial', label: tr(locale, 'mediaLookbooks') },
                { id: 'product', label: tr(locale, 'mediaProducts') },
                { id: 'hardware', label: tr(locale, 'mediaHardware') },
              ] as const
            ).map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => setKindFilter(k.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  kindFilter === k.id
                    ? 'bg-[#e11d48] text-white'
                    : 'bg-[#08080e] border border-white/[0.09] text-zinc-300'
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {visibleMedia.map((item) => (
              <div
                key={item.id}
                onClick={() => setEditingMedia(item)}
                className="group rounded-lg hh-kpi-card overflow-hidden cursor-pointer"
              >
                <div className="relative aspect-[4/3] bg-black overflow-hidden">
                  <img
                    src={item.url}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                  <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[10px] font-mono text-white">
                    <span className="text-[#facc15] font-bold">{item.brand}</span>
                    <span>{item.aspect}</span>
                  </div>
                </div>
                <div className="p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">{item.title}</div>
                    <div className="text-[11px] font-mono text-zinc-500 truncate">{item.specTag || item.kind}</div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setRevTarget({ collection: 'cms_media', id: item.id, title: item.title });
                    }}
                    className="w-7 h-7 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer shrink-0"
                  >
                    <History className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. NAVIGATION MENUS */}
      {tab === 'menus' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleMenus.map((menu) => (
            <div key={menu.id} className="rounded-lg hh-section-shell p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div onClick={() => setEditingMenu(menu)} className="cursor-pointer">
                  <div className="text-[10px] font-mono text-[#facc15] uppercase">{menu.location}</div>
                  <div className="text-sm font-bold text-white">{menu.name}</div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setEditingMenu(menu)}
                    className="h-7 px-2.5 rounded bg-[#0d0d16] border border-white/[0.09] text-[11px] text-white cursor-pointer"
                  >
                    {bn ? 'এডিট' : 'Edit'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRevTarget({ collection: 'cms_menus', id: menu.id, title: menu.name })}
                    className="w-7 h-7 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-zinc-300 cursor-pointer"
                  >
                    <History className="w-3.5 h-3.5" />
                  </button>
                  {menu.archived ? (
                    <button
                      type="button"
                      onClick={() => void restoreCmsRecord('cms_menus', menu.id)}
                      className="w-7 h-7 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-[#10b981] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void archiveCmsRecord('cms_menus', menu.id)}
                      className="w-7 h-7 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-zinc-400 hover:text-[#e11d48] cursor-pointer"
                    >
                      <Archive className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <div className="divide-y divide-white/[0.05] rounded bg-[#06060b] border border-white/[0.09]">
                {menu.items.map((it) => (
                  <div key={it.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                    <span className="text-white font-semibold">{bn && it.labelBn ? it.labelBn : it.label}</span>
                    <span className="font-mono text-zinc-400 truncate max-w-[180px]">{it.url}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 5. METAOBJECTS */}
      {tab === 'metaobjects' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleMetas.map((meta) => {
            const kindDef = METAOBJECT_KINDS.find((k) => k.id === meta.kind);
            return (
              <div key={meta.id} className="rounded-lg hh-section-shell p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 cursor-pointer" onClick={() => setEditingMeta(meta)}>
                    <div className="text-[10px] font-mono text-[#facc15] uppercase">
                      {bn ? kindDef?.labelBn : kindDef?.label} · {meta.status}
                    </div>
                    <div className="text-sm font-bold text-white mt-0.5">
                      {bn ? meta.titleBn : meta.title}
                    </div>
                    <div className="text-[11px] font-mono text-zinc-500">{meta.handle}</div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setRevTarget({ collection: 'cms_metaobjects', id: meta.id, title: meta.title })
                      }
                      className="w-7 h-7 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-zinc-300 cursor-pointer"
                    >
                      <History className="w-3.5 h-3.5" />
                    </button>
                    {meta.archived ? (
                      <button
                        type="button"
                        onClick={() => void restoreCmsRecord('cms_metaobjects', meta.id)}
                        className="w-7 h-7 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-[#10b981] cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void archiveCmsRecord('cms_metaobjects', meta.id)}
                        className="w-7 h-7 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-zinc-400 hover:text-[#e11d48] cursor-pointer"
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="divide-y divide-white/[0.05] rounded bg-[#06060b] border border-white/[0.09]">
                  {meta.fields.map((f) => (
                    <div key={f.key} className="px-3 py-2 flex items-center justify-between gap-3 text-xs">
                      <span className="font-mono text-zinc-400">{f.label}</span>
                      <span className="font-mono text-zinc-100 text-right">{f.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* PAGE EDITOR DRAWER */}
      {editingPage && (
        <div className="fixed inset-0 z-50 bg-black/75 flex justify-end" onClick={() => setEditingPage(null)}>
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!editingPage.title.trim()) return;
              await saveCmsRecord('cms_pages', {
                ...editingPage,
                title: editingPage.title.trim(),
                slug: editingPage.slug.trim() || `/${editingPage.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
              });
              setEditingPage(null);
              dispatch({ type: 'SET_TOAST', payload: `Saved page: ${editingPage.title.trim()}` });
            }}
            className="w-full max-w-md h-full bg-[#08080e] border-l border-white/[0.09] text-white p-5 flex flex-col justify-between overflow-y-auto shadow-2xl text-xs"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.09]">
                <span className="text-sm font-bold">{bn ? 'পেজ এডিটর' : 'Page Editor'}</span>
                <button type="button" onClick={() => setEditingPage(null)} className="w-8 h-8 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                required
                value={editingPage.title}
                onChange={(e) => setEditingPage({ ...editingPage, title: e.target.value })}
                placeholder="Page Title *"
                className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 outline-none"
              />
              <input
                type="text"
                value={editingPage.slug}
                onChange={(e) => setEditingPage({ ...editingPage, slug: e.target.value })}
                placeholder="/pages/atelier"
                className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 font-mono outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={editingPage.template}
                  onChange={(e) => setEditingPage({ ...editingPage, template: e.target.value as TemplatePageKey })}
                  className="h-9 px-2.5 rounded bg-[#06060b] border border-white/15 outline-none"
                >
                  <option value="Home">Home</option>
                  <option value="Collection">Collection</option>
                  <option value="Product">Product</option>
                  <option value="Story">Story</option>
                </select>
                <select
                  value={editingPage.status}
                  onChange={(e) => setEditingPage({ ...editingPage, status: e.target.value as 'published' | 'draft' })}
                  className="h-9 px-2.5 rounded bg-[#06060b] border border-white/15 outline-none"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
              <textarea
                rows={4}
                value={editingPage.body}
                onChange={(e) => setEditingPage({ ...editingPage, body: e.target.value })}
                placeholder="Page content / summary..."
                className="w-full p-2.5 rounded bg-[#06060b] border border-white/15 outline-none resize-none"
              />
              <input
                type="text"
                value={editingPage.seoTitle || ''}
                onChange={(e) => setEditingPage({ ...editingPage, seoTitle: e.target.value })}
                placeholder="SEO Title"
                className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 outline-none"
              />
              <textarea
                rows={2}
                value={editingPage.seoDescription || ''}
                onChange={(e) => setEditingPage({ ...editingPage, seoDescription: e.target.value })}
                placeholder="SEO Meta Description"
                className="w-full p-2.5 rounded bg-[#06060b] border border-white/15 outline-none resize-none"
              />
            </div>
            <div className="pt-4 border-t border-white/[0.09] flex justify-end gap-2">
              <button type="button" onClick={() => setEditingPage(null)} className="h-9 px-3 rounded bg-[#0d0d16] border border-white/[0.09] text-zinc-300 cursor-pointer">
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
              <button type="submit" className="h-9 px-4 rounded bg-[#e11d48] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
                <Save className="w-3.5 h-3.5" />
                <span>{bn ? 'সংরক্ষণ' : 'Save Page'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* POST EDITOR DRAWER */}
      {editingPost && (
        <div className="fixed inset-0 z-50 bg-black/75 flex justify-end" onClick={() => setEditingPost(null)}>
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!editingPost.title.trim()) return;
              await saveCmsRecord('cms_posts', {
                ...editingPost,
                title: editingPost.title.trim(),
                slug: editingPost.slug.trim() || `/journal/${editingPost.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
              });
              setEditingPost(null);
              dispatch({ type: 'SET_TOAST', payload: `Saved post: ${editingPost.title.trim()}` });
            }}
            className="w-full max-w-md h-full bg-[#08080e] border-l border-white/[0.09] text-white p-5 flex flex-col justify-between overflow-y-auto shadow-2xl text-xs"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.09]">
                <span className="text-sm font-bold">{bn ? 'ব্লগ পোস্ট এডিটর' : 'Post Editor'}</span>
                <button type="button" onClick={() => setEditingPost(null)} className="w-8 h-8 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                required
                value={editingPost.title}
                onChange={(e) => setEditingPost({ ...editingPost, title: e.target.value })}
                placeholder="Post Title *"
                className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={editingPost.category}
                  onChange={(e) => setEditingPost({ ...editingPost, category: e.target.value })}
                  placeholder="Category"
                  className="h-9 px-3 rounded bg-[#06060b] border border-white/15 outline-none"
                />
                <select
                  value={editingPost.status}
                  onChange={(e) => setEditingPost({ ...editingPost, status: e.target.value as 'published' | 'draft' })}
                  className="h-9 px-2.5 rounded bg-[#06060b] border border-white/15 outline-none"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
              <input
                type="text"
                value={editingPost.slug}
                onChange={(e) => setEditingPost({ ...editingPost, slug: e.target.value })}
                placeholder="/journal/story-slug"
                className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 font-mono outline-none"
              />
              <input
                type="text"
                value={editingPost.excerpt}
                onChange={(e) => setEditingPost({ ...editingPost, excerpt: e.target.value })}
                placeholder="Short excerpt..."
                className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 outline-none"
              />
              <textarea
                rows={5}
                value={editingPost.body}
                onChange={(e) => setEditingPost({ ...editingPost, body: e.target.value })}
                placeholder="Article body..."
                className="w-full p-2.5 rounded bg-[#06060b] border border-white/15 outline-none resize-none"
              />
              <input
                type="text"
                value={editingPost.seoTitle || ''}
                onChange={(e) => setEditingPost({ ...editingPost, seoTitle: e.target.value })}
                placeholder="SEO Title"
                className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 outline-none"
              />
            </div>
            <div className="pt-4 border-t border-white/[0.09] flex justify-end gap-2">
              <button type="button" onClick={() => setEditingPost(null)} className="h-9 px-3 rounded bg-[#0d0d16] border border-white/[0.09] text-zinc-300 cursor-pointer">
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
              <button type="submit" className="h-9 px-4 rounded bg-[#e11d48] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
                <Save className="w-3.5 h-3.5" />
                <span>{bn ? 'সংরক্ষণ' : 'Save Post'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MEDIA EDITOR MODAL */}
      {editingMedia && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setEditingMedia(null)}>
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!editingMedia.title.trim() || !editingMedia.url.trim()) return;
              await saveCmsRecord('cms_media', editingMedia);
              setEditingMedia(null);
              dispatch({ type: 'SET_TOAST', payload: `Saved media: ${editingMedia.title}` });
            }}
            className="w-full max-w-md rounded-xl bg-[#08080e] border border-white/[0.09] p-5 space-y-3 text-white shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.09]">
              <span className="text-sm font-bold">{bn ? 'মিডিয়া অ্যাসেট' : 'Media Asset'}</span>
              <button type="button" onClick={() => setEditingMedia(null)} className="text-zinc-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              value={editingMedia.title}
              onChange={(e) => setEditingMedia({ ...editingMedia, title: e.target.value })}
              placeholder="Asset Title *"
              className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 outline-none"
            />
            <input
              type="text"
              required
              value={editingMedia.url}
              onChange={(e) => setEditingMedia({ ...editingMedia, url: e.target.value })}
              placeholder="Image / Reel URL *"
              className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 font-mono outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={editingMedia.kind}
                onChange={(e) => setEditingMedia({ ...editingMedia, kind: e.target.value as MediaAssetItem['kind'] })}
                className="h-9 px-2.5 rounded bg-[#06060b] border border-white/15 outline-none"
              >
                <option value="editorial">Editorial</option>
                <option value="reel">Reel</option>
                <option value="product">Product</option>
                <option value="hardware">Hardware</option>
              </select>
              <input
                type="text"
                value={editingMedia.brand}
                onChange={(e) => setEditingMedia({ ...editingMedia, brand: e.target.value })}
                placeholder="Brand"
                className="h-9 px-3 rounded bg-[#06060b] border border-white/15 outline-none"
              />
            </div>
            <div className="flex items-center justify-between pt-2">
              {editingMedia.archived ? (
                <button type="button" onClick={() => { void restoreCmsRecord('cms_media', editingMedia.id); setEditingMedia(null); }} className="text-[#10b981] font-semibold cursor-pointer">
                  Restore
                </button>
              ) : (
                <button type="button" onClick={() => { void archiveCmsRecord('cms_media', editingMedia.id); setEditingMedia(null); }} className="text-zinc-400 hover:text-[#e11d48] font-semibold cursor-pointer">
                  Archive
                </button>
              )}
              <div className="flex gap-2">
                <button type="button" onClick={() => setEditingMedia(null)} className="h-8 px-3 rounded bg-[#0d0d16] border border-white/[0.09] text-zinc-300 cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="h-8 px-4 rounded bg-[#e11d48] text-white font-bold cursor-pointer">
                  Save Media
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MENU EDITOR DRAWER */}
      {editingMenu && (
        <div className="fixed inset-0 z-50 bg-black/75 flex justify-end" onClick={() => setEditingMenu(null)}>
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!editingMenu.name.trim()) return;
              await saveCmsRecord('cms_menus', editingMenu);
              setEditingMenu(null);
              dispatch({ type: 'SET_TOAST', payload: `Saved menu: ${editingMenu.name}` });
            }}
            className="w-full max-w-md h-full bg-[#08080e] border-l border-white/[0.09] text-white p-5 flex flex-col justify-between overflow-y-auto shadow-2xl text-xs"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.09]">
                <span className="text-sm font-bold">{bn ? 'নেভিগেশন মেনু এডিটর' : 'Menu Editor'}</span>
                <button type="button" onClick={() => setEditingMenu(null)} className="w-8 h-8 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                required
                value={editingMenu.name}
                onChange={(e) => setEditingMenu({ ...editingMenu, name: e.target.value })}
                placeholder="Menu Name *"
                className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 outline-none"
              />
              <select
                value={editingMenu.location}
                onChange={(e) => setEditingMenu({ ...editingMenu, location: e.target.value as 'header' | 'footer' | 'mobile' })}
                className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/15 font-mono outline-none"
              >
                <option value="header">header</option>
                <option value="footer">footer</option>
                <option value="mobile">mobile</option>
              </select>

              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-zinc-400">MENU ITEMS</span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingMenu({
                        ...editingMenu,
                        items: [
                          ...editingMenu.items,
                          {
                            id: `mi-${Date.now().toString(36)}`,
                            label: 'New Link',
                            url: '/',
                            targetType: 'page',
                          },
                        ],
                      })
                    }
                    className="text-[11px] font-semibold text-[#facc15] cursor-pointer"
                  >
                    + Add Item
                  </button>
                </div>
                {editingMenu.items.map((item: CmsMenuItem, idx: number) => (
                  <div key={item.id} className="p-2.5 rounded bg-[#06060b] border border-white/10 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={item.label}
                        onChange={(e) => {
                          const next = [...editingMenu.items];
                          next[idx] = { ...item, label: e.target.value };
                          setEditingMenu({ ...editingMenu, items: next });
                        }}
                        placeholder="Label"
                        className="flex-1 h-8 px-2 rounded bg-[#08080e] border border-white/10 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setEditingMenu({
                            ...editingMenu,
                            items: editingMenu.items.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-zinc-500 hover:text-[#e11d48] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={item.url}
                      onChange={(e) => {
                        const next = [...editingMenu.items];
                        next[idx] = { ...item, url: e.target.value };
                        setEditingMenu({ ...editingMenu, items: next });
                      }}
                      placeholder="/collections/rawx"
                      className="w-full h-8 px-2 rounded bg-[#08080e] border border-white/10 font-mono outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>
            <div className="pt-4 border-t border-white/[0.09] flex justify-end gap-2">
              <button type="button" onClick={() => setEditingMenu(null)} className="h-9 px-3 rounded bg-[#0d0d16] border border-white/[0.09] text-zinc-300 cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="h-9 px-4 rounded bg-[#e11d48] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
                <Save className="w-3.5 h-3.5" />
                <span>Save Menu</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* METAOBJECT EDITOR MODAL */}
      {editingMeta && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setEditingMeta(null)}>
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!editingMeta.title.trim()) return;
              const fields = editingMeta.fields.length > 0
                ? editingMeta.fields
                : [
                    {
                      key: 'primary_spec',
                      label: metaFieldLabel.trim() || 'Spec',
                      value: metaFieldValue.trim() || 'Verified',
                    },
                  ];
              await saveCmsRecord('cms_metaobjects', {
                ...editingMeta,
                title: editingMeta.title.trim(),
                titleBn: editingMeta.titleBn || editingMeta.title.trim(),
                handle:
                  editingMeta.handle ||
                  editingMeta.title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
                fields,
              });
              setEditingMeta(null);
              dispatch({ type: 'SET_TOAST', payload: `Saved metaobject: ${editingMeta.title.trim()}` });
            }}
            className="w-full max-w-md rounded-xl bg-[#08080e] border border-white/[0.09] p-5 space-y-3 text-white shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.09]">
              <span className="text-sm font-bold">Metaobject</span>
              <button type="button" onClick={() => setEditingMeta(null)} className="text-zinc-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              value={editingMeta.title}
              onChange={(e) => setEditingMeta({ ...editingMeta, title: e.target.value })}
              placeholder="Title *"
              className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 outline-none"
            />
            <select
              value={editingMeta.kind}
              onChange={(e) => setEditingMeta({ ...editingMeta, kind: e.target.value as MetaobjectKind })}
              className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/15 outline-none"
            >
              {METAOBJECT_KINDS.map((k) => (
                <option key={k.id} value={k.id}>
                  {bn ? k.labelBn : k.label}
                </option>
              ))}
            </select>
            {editingMeta.fields.length === 0 && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={metaFieldLabel}
                  onChange={(e) => setMetaFieldLabel(e.target.value)}
                  placeholder="Field Label"
                  className="h-9 px-3 rounded bg-[#06060b] border border-white/15 outline-none"
                />
                <input
                  type="text"
                  value={metaFieldValue}
                  onChange={(e) => setMetaFieldValue(e.target.value)}
                  placeholder="Spec Value"
                  className="h-9 px-3 rounded bg-[#06060b] border border-white/15 outline-none"
                />
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingMeta(null)} className="h-8 px-3 rounded bg-[#0d0d16] border border-white/[0.09] text-zinc-300 cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="h-8 px-4 rounded bg-[#e11d48] text-white font-bold cursor-pointer">
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {revTarget && (
        <RevisionsDrawer
          open={Boolean(revTarget)}
          collection={revTarget.collection}
          docId={revTarget.id}
          title={revTarget.title}
          onClose={() => setRevTarget(null)}
        />
      )}

      {tab === 'creative' && <AiCreativeStudioPanel />}
    </div>
  );
};
