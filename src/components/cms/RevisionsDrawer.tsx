import React, { useEffect, useState } from 'react';
import { History, RotateCcw, X } from 'lucide-react';
import {
  fetchRevisionsForDoc,
  saveCmsRecord,
  useCmsGateway,
} from '../../engine/cmsSyncGateway';
import { restoreVaultRecordFromSnapshot } from '../../engine/realDataVault';
import { useBuilderStore } from '../../store/builderStore';
import { CmsCollectionKey, CmsRevisionEntry } from '../../types/cms';

interface RevisionsDrawerProps {
  open: boolean;
  collection: CmsCollectionKey;
  docId: string;
  title: string;
  onClose: () => void;
}

export const RevisionsDrawer: React.FC<RevisionsDrawerProps> = ({
  open,
  collection,
  docId,
  title,
  onClose,
}) => {
  const { state, dispatch } = useBuilderStore();
  const cms = useCmsGateway();
  const bn = state.locale === 'bn';
  const [loading, setLoading] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const revisions: CmsRevisionEntry[] =
    cms.revisionsByKey[`${collection}:${docId}`] || [];

  useEffect(() => {
    if (!open || !docId) return;
    setLoading(true);
    void fetchRevisionsForDoc(collection, docId).finally(() => setLoading(false));
  }, [open, collection, docId]);

  if (!open) return null;

  const handleRestore = async (rev: CmsRevisionEntry) => {
    const snap = { ...(rev.snapshot || {}), id: docId };
    if (
      collection === 'orders' ||
      collection === 'products' ||
      collection === 'customers' ||
      collection === 'suppliers'
    ) {
      restoreVaultRecordFromSnapshot(collection, docId, snap);
    } else {
      await saveCmsRecord(
        collection,
        {
          ...snap,
          id: docId,
          archived: false,
        } as { id: string },
        'restore'
      );
    }
    dispatch({
      type: 'SET_TOAST',
      payload: bn
        ? `সংস্করণ v${rev.version} পুনরুদ্ধার করা হয়েছে`
        : `Restored v${rev.version} (${title})`,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/75 flex justify-end"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-full bg-[#08080e] border-l border-white/[0.09] text-white flex flex-col justify-between overflow-hidden shadow-2xl"
      >
        <div className="px-5 py-4 border-b border-white/[0.09] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-mono text-[#facc15]">
              <History className="w-3.5 h-3.5" />
              <span>{bn ? 'রিভিশন ইতিহাস' : 'REVISIONS'} · {collection}</span>
            </div>
            <div className="text-sm font-bold text-white truncate mt-0.5">{title}</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close revisions"
            className="w-8 h-8 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {loading && (
            <div className="p-4 text-xs font-mono text-zinc-400">
              {bn ? 'রিভিশন লোড হচ্ছে...' : 'Loading immutable snapshots...'}
            </div>
          )}

          {!loading && revisions.length === 0 && (
            <div className="p-4 rounded-lg bg-[#0d0d16] border border-white/[0.09] text-xs text-zinc-400 space-y-1">
              <div className="font-semibold text-white">
                {bn ? 'কোনো পূর্ববর্তী রিভিশন নেই' : 'No prior revisions yet'}
              </div>
              <div className="font-mono text-[11px] text-zinc-500">
                {bn
                  ? 'পরবর্তী প্রতিটি সংরক্ষণ বা আর্কাইভ স্বয়ংক্রিয়ভাবে স্ন্যাপশট তৈরি করবে।'
                  : 'Every edit, archive, or restore creates an immutable snapshot here.'}
              </div>
            </div>
          )}

          {revisions.map((rev) => {
            const isExpanded = expandedId === rev.id;
            return (
              <div
                key={rev.id}
                className="rounded-lg bg-[#0d0d16] border border-white/[0.09] p-3 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-mono">
                    <span className="font-bold text-white">v{rev.version}</span>
                    <span className="text-[11px] text-[#facc15] uppercase">{rev.operation}</span>
                  </div>
                  <span className="text-[10px] font-mono text-zinc-500">
                    {rev.createdAt.slice(0, 19).replace('T', ' ')}
                  </span>
                </div>

                <div className="text-[11px] font-mono text-zinc-400 truncate">
                  {rev.actorEmail} · {rev.changedFields.slice(0, 4).join(', ') || 'snapshot'}
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : rev.id)}
                    className="text-[11px] font-mono text-zinc-400 hover:text-white cursor-pointer"
                  >
                    {isExpanded
                      ? bn
                        ? 'তথ্য লুকান'
                        : 'Hide snapshot'
                      : bn
                        ? 'স্ন্যাপশট দেখুন'
                        : 'Inspect snapshot'}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleRestore(rev)}
                    className="h-7 px-2.5 rounded bg-[#08080e] hover:bg-[#e11d48] border border-white/[0.09] text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{bn ? 'রিস্টোর' : 'Restore'}</span>
                  </button>
                </div>

                {isExpanded && (
                  <pre className="p-2.5 rounded bg-[#06060b] border border-white/[0.07] text-[10px] font-mono text-zinc-300 overflow-x-auto max-h-48">
                    {JSON.stringify(rev.snapshot, null, 2)}
                  </pre>
                )}
              </div>
            );
          })}
        </div>

        <div className="px-5 py-3 border-t border-white/[0.09] text-[10px] font-mono text-zinc-500 flex items-center justify-between">
          <span>APPEND-ONLY LIFETIME VAULT</span>
          <span>ID: {docId}</span>
        </div>
      </div>
    </div>
  );
};
