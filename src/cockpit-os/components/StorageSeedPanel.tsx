import React, { useState } from 'react';
import { Database, Download, RefreshCw, ShieldCheck } from 'lucide-react';
import { DEFAULT_DEMO_SEED } from '../seedGenerator';
import { useCockpitStore } from '../store/useCockpitStore';

export const StorageSeedPanel: React.FC = () => {
  const storageTelemetry = useCockpitStore((s) => s.storageTelemetry);
  const seedNumber = useCockpitStore((s) => s.seedNumber);
  const hydrating = useCockpitStore((s) => s.hydrating);
  const reseedDemoData = useCockpitStore((s) => s.reseedDemoData);
  const verifyAuditIntegrity = useCockpitStore((s) => s.verifyAuditIntegrity);
  const exportSnapshotJson = useCockpitStore((s) => s.exportSnapshotJson);
  const notifyShell = useCockpitStore((s) => s.notifyShell);

  const [seedInput, setSeedInput] = useState(String(seedNumber || DEFAULT_DEMO_SEED));
  const [confirmReseed, setConfirmReseed] = useState(false);

  const handleDownloadJson = () => {
    const json = exportSnapshotJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexos-cockpit-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notifyShell('Exported IndexedDB snapshot JSON', 'success');
  };

  return (
    <div className="shopify-card p-5 space-y-4 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EBEBEB] pb-3">
        <div>
          <h2 className="text-sm font-bold text-[#1A1A1A] flex items-center gap-2">
            <Database className="w-4 h-4 text-[#008060]" />
            <span>CommerceStorageAdapter &amp; Deterministic Scale Seed</span>
          </h2>
          <p className="text-[11px] text-[#616161] mt-1 max-w-2xl leading-relaxed">
            {storageTelemetry.boundaryNote}
          </p>
        </div>
        <div className="text-right text-[11px] text-[#616161] tabular-nums">
          <div className="font-mono font-semibold text-[#1A1A1A]">{storageTelemetry.driver}</div>
          <div>DB: {storageTelemetry.dbName}</div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
        <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#EBEBEB]">
          <div className="text-[11px] text-[#616161]">Products / Variants</div>
          <div className="text-base font-bold text-[#1A1A1A] mt-0.5">
            {storageTelemetry.counts.products.toLocaleString()} / {storageTelemetry.counts.variants.toLocaleString()}
          </div>
        </div>
        <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#EBEBEB]">
          <div className="text-[11px] text-[#616161]">Orders / Drafts</div>
          <div className="text-base font-bold text-[#1A1A1A] mt-0.5">
            {storageTelemetry.counts.orders.toLocaleString()} / {storageTelemetry.counts.draftOrders.toLocaleString()}
          </div>
        </div>
        <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#EBEBEB]">
          <div className="text-[11px] text-[#616161]">Buyers / Collections</div>
          <div className="text-base font-bold text-[#1A1A1A] mt-0.5">
            {storageTelemetry.counts.buyers.toLocaleString()} / {storageTelemetry.counts.collections.toLocaleString()}
          </div>
        </div>
        <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#EBEBEB]">
          <div className="text-[11px] text-[#616161]">Stock / Audit Ledger</div>
          <div className="text-base font-bold text-[#1A1A1A] mt-0.5">
            {storageTelemetry.counts.stockLedger.toLocaleString()} / {storageTelemetry.counts.auditLog.toLocaleString()}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3 pt-2 border-t border-[#EFEFEF]">
        <div className="flex items-end gap-2">
          <div>
            <label className="block text-[11px] font-semibold text-[#616161] mb-1">
              PRNG Seed (Mulberry32)
            </label>
            <input
              type="number"
              value={seedInput}
              onChange={(e) => setSeedInput(e.target.value)}
              className="h-8 w-36 px-2.5 rounded-lg border border-[#D4D4D4] font-mono text-xs tabular-nums"
            />
          </div>

          {!confirmReseed ? (
            <button
              type="button"
              disabled={hydrating}
              onClick={() => setConfirmReseed(true)}
              className="h-8 px-3 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F4F4F4] text-xs font-semibold text-[#1A1A1A] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${hydrating ? 'animate-spin' : ''}`} />
              <span>Reseed Demo Data</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const parsed = parseInt(seedInput, 10);
                  setConfirmReseed(false);
                  void reseedDemoData(Number.isFinite(parsed) ? parsed : DEFAULT_DEMO_SEED);
                }}
                className="h-8 px-3 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold cursor-pointer"
              >
                Confirm Reseed
              </button>
              <button
                type="button"
                onClick={() => setConfirmReseed(false)}
                className="h-8 px-2.5 rounded-lg border border-[#D4D4D4] bg-white text-xs font-semibold text-[#525252] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const res = verifyAuditIntegrity();
              notifyShell(
                res.valid
                  ? `Audit hash chain verified (${res.checked} entries intact)`
                  : `Audit hash mismatch at seq #${res.brokenAtSeq}`,
                res.valid ? 'success' : 'error'
              );
            }}
            className="h-8 px-3 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F4F4F4] text-xs font-semibold text-[#1A1A1A] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#008060]" />
            <span>Verify Audit Integrity</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadJson}
            className="h-8 px-3 rounded-lg bg-[#1A1A1A] hover:bg-[#303030] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Snapshot JSON</span>
          </button>
        </div>
      </div>
    </div>
  );
};
