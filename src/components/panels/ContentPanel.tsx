import React, { useState } from 'react';
import { Database, Film, Maximize2, Play, Plus, Shuffle, Trash2, X } from 'lucide-react';
import { tr } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { MediaAssetItem } from '../../types/builder';
import { CmsMetaobjectRecord, MetaobjectKind } from '../../types/platform';
import { getShellTokens } from '../layout/themeTokens';

const METAOBJECT_KINDS: { id: MetaobjectKind; label: string; labelBn: string }[] = [
  { id: 'size_chart', label: 'Size Charts', labelBn: 'সাইজ চার্ট' },
  { id: 'material_spec', label: 'Material Specs', labelBn: 'ম্যাটেরিয়াল স্পেক' },
  { id: 'lookbook_chapter', label: 'Lookbooks', labelBn: 'লুকবুক' },
  { id: 'compliance_dossier', label: 'Compliance', labelBn: 'কমপ্লায়েন্স' },
];

export const ContentPanel: React.FC = () => {
  const { state, dispatch } = useBuilderStore();
  const locale = state.locale;
  const bn = locale === 'bn';
  const t = getShellTokens(state.osVisualMode);

  const [tab, setTab] = useState<'metaobjects' | 'media'>('metaobjects');
  const [kindFilter, setKindFilter] = useState<'all' | MediaAssetItem['kind']>('all');
  const [inspectMedia, setInspectMedia] = useState<MediaAssetItem | null>(null);

  const [showNewMeta, setShowNewMeta] = useState(false);
  const [metaTitle, setMetaTitle] = useState('');
  const [metaKind, setMetaKind] = useState<MetaobjectKind>('size_chart');
  const [metaFieldLabel, setMetaFieldLabel] = useState('Spec Value');
  const [metaFieldValue, setMetaFieldValue] = useState('');

  const kinds: { id: 'all' | MediaAssetItem['kind']; label: string }[] = [
    { id: 'all', label: tr(locale, 'mediaAll') },
    { id: 'reel', label: tr(locale, 'mediaReels') },
    { id: 'editorial', label: tr(locale, 'mediaLookbooks') },
    { id: 'product', label: tr(locale, 'mediaProducts') },
    { id: 'hardware', label: tr(locale, 'mediaHardware') },
  ];

  const filtered = state.mediaPool.filter((m) => kindFilter === 'all' || m.kind === kindFilter);

  const handleCreateMetaobject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!metaTitle.trim()) return;
    const handle =
      metaTitle
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || `meta-${Date.now().toString(36)}`;

    const record: CmsMetaobjectRecord = {
      id: `meta-${Date.now().toString(36)}`,
      handle,
      kind: metaKind,
      title: metaTitle.trim(),
      titleBn: metaTitle.trim(),
      status: 'Published',
      updatedAt: 'Just now',
      fields: [
        {
          key: 'primary_spec',
          label: metaFieldLabel.trim() || 'Spec',
          value: metaFieldValue.trim() || 'RAWx Standard Verified',
        },
        { key: 'author', label: 'Operator', value: state.account.displayName },
      ],
    };

    dispatch({ type: 'ADD_METAOBJECT', payload: record });
    setMetaTitle('');
    setMetaFieldValue('');
    setShowNewMeta(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className={`text-xl font-bold tracking-tight ${t.textPrimary}`}>
            {bn ? 'কন্টেন্ট ও CMS মেটাঅবজেক্ট' : 'Content & CMS Metaobjects'}
          </h1>
          <div className={`text-xs font-mono mt-0.5 ${t.textMuted}`}>
            {state.metaobjects.length} {bn ? 'টি মেটাঅবজেক্ট' : 'metaobjects'} · {filtered.length}{' '}
            {tr(locale, 'contentSubtitle')}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className={`inline-flex p-0.5 rounded-md border ${t.border} ${t.surfaceBg}`}>
            <button
              type="button"
              onClick={() => setTab('metaobjects')}
              className={`px-3 py-1.5 rounded text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                tab === 'metaobjects' ? 'bg-[#e11d48] text-white' : `${t.textSecondary}`
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>{bn ? 'মেটাঅবজেক্ট CMS' : 'Metaobjects CMS'}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('media')}
              className={`px-3 py-1.5 rounded text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                tab === 'media' ? 'bg-[#e11d48] text-white' : `${t.textSecondary}`
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              <span>{bn ? 'মিডিয়া ও রিলস' : 'Media & Reels'}</span>
            </button>
          </div>

          {tab === 'metaobjects' ? (
            <button
              type="button"
              onClick={() => setShowNewMeta((v) => !v)}
              className="px-3.5 py-2 rounded-md bg-[#facc15] hover:bg-[#eab308] text-[#050507] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{bn ? 'নতুন মেটাঅবজেক্ট' : 'New Metaobject'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => dispatch({ type: 'SHUFFLE_TEMPLATE_DRAMATIC' })}
              className={`px-3.5 py-2 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${t.primaryBtn}`}
            >
              <Shuffle className="w-3.5 h-3.5" />
              {tr(locale, 'shuffleMediaBtn')}
            </button>
          )}
        </div>
      </div>

      {tab === 'metaobjects' && (
        <div className="space-y-4">
          {showNewMeta && (
            <form
              onSubmit={handleCreateMetaobject}
              className="p-4 rounded-lg bg-[#09090e] border border-[#facc15]/40 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <input
                  type="text"
                  required
                  value={metaTitle}
                  onChange={(e) => setMetaTitle(e.target.value)}
                  placeholder={bn ? 'শিরোনাম (যেমন: 480 GSM Cut Spec)' : 'Title (e.g. 480 GSM Cut Spec)'}
                  className="h-9 px-3 rounded bg-[#050507] border border-white/15 text-xs text-white outline-none"
                />
                <select
                  value={metaKind}
                  onChange={(e) => setMetaKind(e.target.value as MetaobjectKind)}
                  className="h-9 px-2.5 rounded bg-[#050507] border border-white/15 text-xs text-white outline-none"
                >
                  {METAOBJECT_KINDS.map((k) => (
                    <option key={k.id} value={k.id}>
                      {bn ? k.labelBn : k.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={metaFieldLabel}
                  onChange={(e) => setMetaFieldLabel(e.target.value)}
                  placeholder={bn ? 'ফিল্ড লেবেল' : 'Field key label'}
                  className="h-9 px-3 rounded bg-[#050507] border border-white/15 text-xs text-white outline-none"
                />
                <input
                  type="text"
                  value={metaFieldValue}
                  onChange={(e) => setMetaFieldValue(e.target.value)}
                  placeholder={bn ? 'মান (যেমন: LWG Gold · ১.৮মিমি)' : 'Spec value...'}
                  className="h-9 px-3 rounded bg-[#050507] border border-white/15 text-xs text-white outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewMeta(false)}
                  className="h-8 px-3 rounded bg-[#101018] border border-white/10 text-xs text-zinc-300 cursor-pointer"
                >
                  {bn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="h-8 px-3.5 rounded bg-[#e11d48] text-white text-xs font-bold cursor-pointer"
                >
                  {bn ? 'প্রকাশ করুন' : 'Publish Metaobject'}
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {state.metaobjects.map((meta) => {
              const kindDef = METAOBJECT_KINDS.find((k) => k.id === meta.kind);
              return (
                <div
                  key={meta.id}
                  className="rounded-lg border border-white/10 bg-[#09090e] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] font-mono text-[#facc15] uppercase">
                        {bn ? kindDef?.labelBn : kindDef?.label} · {meta.status} · {meta.updatedAt}
                      </div>
                      <div className="text-sm font-bold text-white mt-0.5">
                        {bn ? meta.titleBn : meta.title}
                      </div>
                      <div className="text-[11px] font-mono text-zinc-500">{meta.handle}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'DELETE_METAOBJECT', payload: meta.id })}
                      title={bn ? 'মুছে ফেলুন' : 'Delete metaobject'}
                      aria-label="Delete metaobject"
                      className="w-7 h-7 rounded bg-[#101018] border border-white/10 text-zinc-400 hover:text-[#e11d48] flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="divide-y divide-white/5 rounded bg-[#050507] border border-white/10">
                    {meta.fields.map((f) => (
                      <div
                        key={f.key}
                        className="px-3 py-2 flex items-center justify-between gap-3 text-xs"
                      >
                        <span className="font-mono text-zinc-400">{f.label}</span>
                        <span className="font-mono text-zinc-100 text-right">{f.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'media' && (
        <>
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
                      {item.kind === 'reel' ? (
                        <Play className="w-3.5 h-3.5" />
                      ) : (
                        <Maximize2 className="w-3.5 h-3.5" />
                      )}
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
        </>
      )}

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
