import React, { useState } from 'react';
import {
  Camera,
  Check,
  Database,
  Download,
  FileSpreadsheet,
  History,
  RefreshCw,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { downloadJsonArtifact } from '../../engine/proSync';
import { useRealDataVault } from '../../engine/realDataVault';
import { useBuilderStore } from '../../store/builderStore';
import { BulkCsvImportModal } from '../sync/BulkCsvImportModal';

export const ProSyncDrawer: React.FC = () => {
  const {
    state,
    dispatch,
    activeTenant,
    exportJsonString,
    exportPortableBundleString,
    importJsonString,
  } = useBuilderStore();

  const bn = state.locale === 'bn';
  const scale = useRealDataVault();
  const [snapshotLabel, setSnapshotLabel] = useState('');
  const [bundleInput, setBundleInput] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [csvImportOpen, setCsvImportOpen] = useState(false);

  if (!state.proSyncDrawerOpen) return null;

  const handleExportThemePack = () => {
    downloadJsonArtifact('STORE_OS_PACK.json', exportJsonString());
    dispatch({
      type: 'SET_TOAST',
      payload: bn ? 'STORE_OS_PACK.json এক্সপোর্ট সম্পন্ন' : 'Exported STORE_OS_PACK.json',
    });
  };

  const handleExportBundle = () => {
    downloadJsonArtifact(
      `HANDS_HEAD_${activeTenant.handle.toUpperCase()}_BUNDLE.json`,
      exportPortableBundleString()
    );
    dispatch({
      type: 'SET_TOAST',
      payload: bn ? 'সম্পূর্ণ ওয়ার্কস্পেস বান্ডেল ডাউনলোড হয়েছে' : 'Full workspace bundle exported',
    });
  };

  const handleImportBundle = () => {
    const res = importJsonString(bundleInput);
    if (!res.ok) {
      setImportError(res.error || (bn ? 'অবৈধ JSON বান্ডেল' : 'Invalid JSON bundle'));
      return;
    }
    setImportError(null);
    setBundleInput('');
  };

  const handleSaveSnapshot = (e: React.FormEvent) => {
    e.preventDefault();
    dispatch({ type: 'SAVE_SNAPSHOT', payload: snapshotLabel.trim() || undefined });
    setSnapshotLabel('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex justify-end"
      onClick={() => dispatch({ type: 'SET_PRO_SYNC_DRAWER_OPEN', payload: false })}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl h-full bg-[#09090e] border-l border-white/15 text-white flex flex-col shadow-2xl"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 bg-[#050507] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <RefreshCw className="w-4 h-4 text-[#10b981]" />
            <div>
              <div className="text-sm font-bold text-white">
                {bn ? 'প্রো ডেটা সিঙ্ক ও ভল্ট' : 'Pro Data Sync & Snapshot Vault'}
              </div>
              <div className="text-[11px] font-mono text-zinc-400">
                {state.syncStatus.toUpperCase()} · {state.lastSyncAt} ·{' '}
                {state.cloudSync.status === 'firestore' ? 'FIRESTORE + IDB' : 'CROSS-TAB + IDB'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_PRO_SYNC_DRAWER_OPEN', payload: false })}
            title={bn ? 'বন্ধ করুন' : 'Close'}
            aria-label="Close Pro Sync Drawer"
            className="w-8 h-8 rounded-md bg-[#101018] border border-white/10 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Quick Sync + Portable Pack + Bulk CSV Actions */}
          <div className="p-3 rounded-lg bg-[#050507] border border-[#10b981]/35 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
            <div className="space-y-0.5">
              <div className="text-[#10b981] font-bold">LOCKED // CODEBASE CORE SYNCED</div>
              <div className="text-zinc-300 tabular-nums">
                {scale.stats.customersCount.toLocaleString()} CUST · {scale.stats.suppliersCount.toLocaleString()} SUP · {scale.stats.ordersCount} ORD · {scale.stats.productsCount} SKUs
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCsvImportOpen(true)}
              className="h-7 px-2.5 rounded bg-[#e11d48] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <FileSpreadsheet className="w-3 h-3" />
              <span>Bulk CSV / JSON</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => dispatch({ type: 'TRIGGER_EDGE_SYNC' })}
              className="h-9 px-3 rounded-md bg-[#10b981] hover:bg-[#059669] text-[#050507] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{bn ? 'সব সিঙ্ক করুন' : 'Sync All Now'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportThemePack}
              className="h-9 px-3 rounded-md bg-[#facc15] hover:bg-[#eab308] text-[#050507] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>STORE_OS_PACK.json</span>
            </button>

            <button
              type="button"
              onClick={handleExportBundle}
              className="h-9 px-3 rounded-md bg-[#101018] hover:bg-[#181824] border border-white/15 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#facc15]" />
              <span>{bn ? 'ফুল বান্ডেল' : 'Full Bundle'}</span>
            </button>
          </div>

          {/* Edge & Storage Endpoints */}
          <div className="space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-[#facc15]" />
              <span>{bn ? 'এজ ও ব্রাউজার সিঙ্ক এন্ডপয়েন্ট' : 'EDGE & BROWSER SYNC TARGETS'}</span>
            </div>
            <div className="divide-y divide-white/10 rounded-lg border border-white/10 bg-[#050507] overflow-hidden">
              {state.edgeEndpoints.map((ep) => (
                <div key={ep.id} className="p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white flex items-center gap-2">
                      <span>{ep.name}</span>
                      <span
                        className={`text-[10px] font-mono ${
                          ep.status === 'Synced' ? 'text-[#10b981]' : 'text-[#facc15]'
                        }`}
                      >
                        {ep.status} · {ep.latencyMs}ms
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-zinc-500 truncate">
                      {ep.endpointUrl} · {ep.recordsCount} rec · {ep.lastSyncAt}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'TRIGGER_EDGE_SYNC', payload: ep.id })}
                    className="h-7 px-2.5 rounded bg-[#101018] hover:bg-[#181824] border border-white/15 text-[11px] font-mono text-zinc-200 cursor-pointer shrink-0 inline-flex items-center gap-1"
                  >
                    <Check className="w-3 h-3 text-[#10b981]" />
                    <span>{bn ? 'পুশ' : 'Push'}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Snapshot Vault */}
          <div className="space-y-2.5">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-[#e11d48]" />
              <span>{bn ? 'স্ন্যাপশট ভল্ট' : 'SNAPSHOT VAULT'}</span>
            </div>

            <form onSubmit={handleSaveSnapshot} className="flex gap-2">
              <input
                type="text"
                value={snapshotLabel}
                onChange={(e) => setSnapshotLabel(e.target.value)}
                placeholder={bn ? 'স্ন্যাপশট নাম (যেমন: Drop v3.2 Ready)' : 'Snapshot label...'}
                className="flex-1 h-8 px-3 rounded bg-[#050507] border border-white/15 text-xs text-white outline-none"
              />
              <button
                type="submit"
                className="h-8 px-3 rounded bg-[#e11d48] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>{bn ? 'স্ন্যাপশট নিন' : 'Save Snapshot'}</span>
              </button>
            </form>

            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {state.snapshots.map((snap) => (
                <div
                  key={snap.id}
                  className="p-2.5 rounded-md bg-[#050507] border border-white/10 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">{snap.label}</div>
                    <div className="text-[10px] font-mono text-zinc-400">
                      {snap.createdAt} · {snap.sectionCount} sec · {snap.brainMode.toUpperCase()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'RESTORE_SNAPSHOT', payload: snap.id })}
                    className="h-7 px-2.5 rounded bg-[#101018] hover:bg-[#181824] border border-white/15 text-[11px] font-mono text-[#facc15] inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{bn ? 'রিস্টোর' : 'Restore'}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Portable Bundle Import */}
          <div className="space-y-2 pt-2 border-t border-white/10">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
              {bn ? 'পোর্টেবল .JSON বান্ডেল / প্যাক ইম্পোর্ট' : 'IMPORT PORTABLE .JSON BUNDLE OR PACK'}
            </div>
            <textarea
              rows={4}
              value={bundleInput}
              onChange={(e) => setBundleInput(e.target.value)}
              placeholder={
                bn
                  ? 'STORE_OS_PACK.json অথবা সম্পূর্ণ ওয়ার্কস্পেস বান্ডেল JSON পেস্ট করুন...'
                  : 'Paste STORE_OS_PACK.json or full portable workspace bundle JSON...'
              }
              className="w-full p-3 rounded-lg bg-[#050507] border border-white/15 font-mono text-[11px] text-zinc-200 outline-none resize-none"
            />
            {importError && <div className="text-xs font-mono text-[#e11d48]">{importError}</div>}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleImportBundle}
                disabled={!bundleInput.trim()}
                className="h-8 px-3.5 rounded bg-[#e11d48] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{bn ? 'বান্ডেল লোড করুন' : 'Import JSON'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <BulkCsvImportModal
        open={csvImportOpen}
        defaultEntity="customers"
        onClose={() => setCsvImportOpen(false)}
      />
    </div>
  );
};
