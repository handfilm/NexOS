import React, { useMemo, useState } from 'react';
import { Archive, FolderKanban, History, Plus, RotateCcw, Save, X } from 'lucide-react';
import {
  archiveCmsRecord,
  restoreCmsRecord,
  saveCmsRecord,
  useCmsGateway,
} from '../../engine/cmsSyncGateway';
import { useRealDataVault } from '../../engine/realDataVault';
import { useBuilderStore } from '../../store/builderStore';
import { BranchId } from '../../types/builder';
import { CmsCollectionRecord } from '../../types/cms';
import { RevisionsDrawer } from './RevisionsDrawer';

export const CollectionsView: React.FC = () => {
  const { state, dispatch } = useBuilderStore();
  const cms = useCmsGateway();
  const vault = useRealDataVault();
  const bn = state.locale === 'bn';

  const [archivedTab, setArchivedTab] = useState<'active' | 'archived'>('active');
  const [editing, setEditing] = useState<CmsCollectionRecord | null>(null);
  const [revTarget, setRevTarget] = useState<{ id: string; title: string } | null>(null);

  const countMatchedProducts = (col: CmsCollectionRecord): number => {
    const activeProds = vault.products.filter((p) => !p.archived);
    if (col.mode === 'manual') {
      const idSet = new Set(col.productIds || []);
      return activeProds.filter((p) => idSet.has(p.id) || idSet.has(p.sku)).length;
    }
    const tagQ = (col.ruleTag || '').trim().toLowerCase();
    const catQ = (col.ruleCategory || '').trim().toLowerCase();
    return activeProds.filter((p) => {
      const tagOk =
        !tagQ ||
        (p.tags || []).some((t) => t.toLowerCase().includes(tagQ)) ||
        p.brandMark.toLowerCase().includes(tagQ) ||
        p.title.toLowerCase().includes(tagQ);
      const catOk =
        !catQ ||
        p.category.toLowerCase().includes(catQ) ||
        p.collection.toLowerCase().includes(catQ);
      return tagOk && catOk;
    }).length;
  };

  const visibleCollections = useMemo(() => {
    return cms.collections.filter((c) => {
      if (archivedTab === 'active' && c.archived) return false;
      if (archivedTab === 'archived' && !c.archived) return false;
      if (state.activeBranch !== 'ALL' && c.branchId !== 'ALL' && c.branchId !== state.activeBranch) {
        return false;
      }
      return true;
    });
  }, [cms.collections, archivedTab, state.activeBranch]);

  const handleOpenNew = () => {
    const ts = new Date().toISOString();
    setEditing({
      id: `col-${Date.now().toString(36)}`,
      title: '',
      handle: '',
      mode: 'automated',
      ruleTag: '',
      ruleCategory: '',
      productIds: [],
      branchId: state.activeBranch,
      status: 'active',
      description: '',
      createdAt: ts,
      updatedAt: ts,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.title.trim()) return;
    const handle =
      editing.handle.trim() ||
      editing.title
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
    await saveCmsRecord('collections', {
      ...editing,
      title: editing.title.trim(),
      handle,
    });
    setEditing(null);
    dispatch({
      type: 'SET_TOAST',
      payload: bn ? 'কালেকশন সংরক্ষিত ও সিঙ্ক হয়েছে' : `Collection saved: ${editing.title.trim()}`,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="inline-flex p-0.5 rounded-md border border-white/[0.09] bg-[#08080e] text-xs font-mono">
            <button
              type="button"
              onClick={() => setArchivedTab('active')}
              className={`px-3 py-1 rounded cursor-pointer ${
                archivedTab === 'active' ? 'bg-[#e11d48] text-white font-bold' : 'text-zinc-400'
              }`}
            >
              {bn ? 'সক্রিয়' : 'Active'} ({cms.collections.filter((c) => !c.archived).length})
            </button>
            <button
              type="button"
              onClick={() => setArchivedTab('archived')}
              className={`px-3 py-1 rounded cursor-pointer ${
                archivedTab === 'archived' ? 'bg-[#e11d48] text-white font-bold' : 'text-zinc-400'
              }`}
            >
              {bn ? 'আর্কাইভ' : 'Archived'} ({cms.collections.filter((c) => c.archived).length})
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenNew}
          className="h-9 px-3.5 rounded-md bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{bn ? 'নতুন কালেকশন' : 'New Collection'}</span>
        </button>
      </div>

      <div className="rounded-lg hh-section-shell overflow-hidden">
        <div className="hh-section-head px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="hh-status-dot bg-[#facc15]" aria-hidden="true" />
            <FolderKanban className="w-3.5 h-3.5 text-zinc-400" />
            <span className="text-xs font-semibold text-white">
              {bn ? 'শপিফাই কালেকশন (অটো + ম্যানুয়াল)' : 'Collections CMS'}
            </span>
          </div>
          <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
            {visibleCollections.length} {bn ? 'টি' : 'collections'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#08080e] border-b border-white/[0.09]">
              <tr className="text-[11px] font-mono text-zinc-400">
                <th className="py-2.5 px-4">{bn ? 'শিরোনাম' : 'Collection'}</th>
                <th className="py-2.5 px-3">{bn ? 'মোড / রুল' : 'Mode / Rule'}</th>
                <th className="py-2.5 px-3">{bn ? 'শাখা' : 'Branch'}</th>
                <th className="py-2.5 px-3 text-right">{bn ? 'মিলিত SKU' : 'SKUs'}</th>
                <th className="py-2.5 px-3">{bn ? 'অবস্থা' : 'Status'}</th>
                <th className="py-2.5 px-4 text-right">{bn ? 'কাজ' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-xs">
              {visibleCollections.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-zinc-500 font-mono">
                    {bn ? 'কোনো কালেকশন নেই' : 'No collections in this view.'}
                  </td>
                </tr>
              )}
              {visibleCollections.map((col) => {
                const matchedSkus = countMatchedProducts(col);
                return (
                  <tr
                    key={col.id}
                    onClick={() => setEditing(col)}
                    className="hh-row-interactive hover:bg-white/[0.035] cursor-pointer"
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-white">{col.title}</div>
                      <div className="text-[11px] font-mono text-zinc-500">/collections/{col.handle}</div>
                    </td>
                    <td className="py-3 px-3 font-mono text-zinc-300">
                      {col.mode === 'automated'
                        ? [col.ruleTag && `tag:${col.ruleTag}`, col.ruleCategory && `cat:${col.ruleCategory}`]
                            .filter(Boolean)
                            .join(' · ') || 'Automated'
                        : `Manual (${col.productIds.length} SKUs)`}
                    </td>
                    <td className="py-3 px-3 font-mono text-zinc-400">{col.branchId}</td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-[#facc15] tabular-nums">
                      {matchedSkus}
                    </td>
                    <td className="py-3 px-3 font-mono">
                      <span className={col.status === 'active' ? 'text-[#10b981]' : 'text-zinc-400'}>
                        {col.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setRevTarget({ id: col.id, title: col.title })}
                          title="Revisions"
                          className="w-7 h-7 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
                        >
                          <History className="w-3.5 h-3.5" />
                        </button>
                        {col.archived ? (
                          <button
                            type="button"
                            onClick={() => void restoreCmsRecord('collections', col.id)}
                            title="Restore"
                            className="w-7 h-7 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-[#10b981] cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void archiveCmsRecord('collections', col.id)}
                            title="Soft Archive"
                            className="w-7 h-7 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-zinc-400 hover:text-[#e11d48] cursor-pointer"
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {editing && (
        <div
          className="fixed inset-0 z-[60] bg-black/75 flex justify-end"
          onClick={() => setEditing(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleSave(e)}
            className="w-full max-w-md h-full bg-[#08080e] border-l border-white/[0.09] text-white p-5 flex flex-col justify-between overflow-y-auto shadow-2xl"
          >
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.09]">
                <span className="text-sm font-bold">{bn ? 'কালেকশন এডিটর' : 'Collection Editor'}</span>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="w-8 h-8 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-[10px] font-mono text-zinc-400 mb-1">TITLE</label>
                <input
                  type="text"
                  required
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono text-zinc-400 mb-1">HANDLE / SLUG</label>
                <input
                  type="text"
                  value={editing.handle}
                  onChange={(e) => setEditing({ ...editing, handle: e.target.value })}
                  placeholder="rawx-heavyweight"
                  className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 font-mono outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-mono text-zinc-400 mb-1">MODE</label>
                  <select
                    value={editing.mode}
                    onChange={(e) =>
                      setEditing({ ...editing, mode: e.target.value as 'manual' | 'automated' })
                    }
                    className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/15 outline-none"
                  >
                    <option value="automated">Automated Rule</option>
                    <option value="manual">Manual SKU List</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-zinc-400 mb-1">STATUS</label>
                  <select
                    value={editing.status}
                    onChange={(e) =>
                      setEditing({ ...editing, status: e.target.value as 'active' | 'draft' })
                    }
                    className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/15 outline-none"
                  >
                    <option value="active">Active</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-mono text-zinc-400 mb-1">BRANCH</label>
                <select
                  value={editing.branchId}
                  onChange={(e) => setEditing({ ...editing, branchId: e.target.value as BranchId })}
                  className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/15 outline-none font-mono"
                >
                  <option value="ALL">ALL BRANCHES</option>
                  <option value="BD_D2C">BD_D2C</option>
                  <option value="EU_WHOLESALE">GLOBAL_B2B (EU)</option>
                  <option value="JP_EXPORT">JAPAN_EXPORT</option>
                </select>
              </div>

              {editing.mode === 'automated' ? (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-mono text-zinc-400 mb-1">TAG MATCH</label>
                    <input
                      type="text"
                      value={editing.ruleTag || ''}
                      onChange={(e) => setEditing({ ...editing, ruleTag: e.target.value })}
                      placeholder="RAWx"
                      className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono text-zinc-400 mb-1">CATEGORY MATCH</label>
                    <input
                      type="text"
                      value={editing.ruleCategory || ''}
                      onChange={(e) => setEditing({ ...editing, ruleCategory: e.target.value })}
                      placeholder="Leather"
                      className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 outline-none"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-[10px] font-mono text-zinc-400 mb-1">
                    MANUAL SKUS (COMMA SEPARATED)
                  </label>
                  <input
                    type="text"
                    value={editing.productIds.join(', ')}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        productIds: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    className="w-full h-9 px-3 rounded bg-[#06060b] border border-white/15 font-mono outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-[10px] font-mono text-zinc-400 mb-1">DESCRIPTION</label>
                <textarea
                  rows={3}
                  value={editing.description || ''}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="w-full p-2.5 rounded bg-[#06060b] border border-white/15 outline-none resize-none"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-white/[0.09] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="h-9 px-3 rounded bg-[#0d0d16] border border-white/[0.09] text-xs text-zinc-300 cursor-pointer"
              >
                {bn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded bg-[#e11d48] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{bn ? 'সংরক্ষণ' : 'Save'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {revTarget && (
        <RevisionsDrawer
          open={Boolean(revTarget)}
          collection="collections"
          docId={revTarget.id}
          title={revTarget.title}
          onClose={() => setRevTarget(null)}
        />
      )}
    </div>
  );
};
