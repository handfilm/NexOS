import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ClipboardPaste,
  Database,
  Download,
  FileSpreadsheet,
  Globe,
  RefreshCw,
  ShoppingBag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  TARGET_FIELDS_BY_ENTITY,
  autoMapHeaders,
  bulkUpsertRecordsAsync,
  clearVaultEntity,
  detectEntityFromInput,
  exportVaultEntity,
  parseDelimitedOrJsonAsync,
  pullShopifyGraphqlToVault,
  saveSyncEndpoint,
  syncEntityFromUrl,
  useRealDataVault,
} from '../../engine/realDataVault';
import { useBuilderStore } from '../../store/builderStore';
import {
  BulkImportEntity,
  ChunkedParseProgress,
  IngestionPipelineTab,
} from '../../types/scaleEnterprise';

interface BulkCsvImportModalProps {
  open: boolean;
  defaultEntity?: BulkImportEntity;
  defaultPipeline?: IngestionPipelineTab;
  onClose: () => void;
}

interface QueuedFileDataset {
  id: string;
  fileName: string;
  sizeBytes: number;
  entity: BulkImportEntity;
  headers: string[];
  rows: Record<string, string>[];
  format: 'csv' | 'tsv' | 'json';
  mapping: Record<string, string>;
}

const ENTITY_LIST: BulkImportEntity[] = ['customers', 'suppliers', 'orders', 'products'];

export const BulkCsvImportModal: React.FC<BulkCsvImportModalProps> = ({
  open,
  defaultEntity = 'customers',
  defaultPipeline = 'dropzone',
  onClose,
}) => {
  const { state, dispatch, activeTenant } = useBuilderStore();
  const vault = useRealDataVault();
  const bn = state.locale === 'bn';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [pipeline, setPipeline] = useState<IngestionPipelineTab>(defaultPipeline);
  const [entity, setEntity] = useState<BulkImportEntity>(defaultEntity);
  const [mergeMode, setMergeMode] = useState<'merge' | 'replace'>('merge');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<ChunkedParseProgress | null>(null);
  const [statusNote, setStatusNote] = useState<string>('');
  const [confirmClearEntity, setConfirmClearEntity] = useState<BulkImportEntity | null>(null);

  // Pipeline 1: Multi-File Dropzone Queue
  const [queuedFiles, setQueuedFiles] = useState<QueuedFileDataset[]>([]);
  const [activeQueueId, setActiveQueueId] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  // Pipeline 2: Live Google Sheets / Apps Script / R2 / GitHub URL Sync
  const [urlDraft, setUrlDraft] = useState('');
  const [urlLabelDraft, setUrlLabelDraft] = useState('Google Apps Script / Sheet CSV / JSON');
  const [urlModeDraft, setUrlModeDraft] = useState<'merge' | 'replace'>('merge');
  const [autoSyncMinDraft, setAutoSyncMinDraft] = useState<0 | 5 | 15 | 60>(0);

  // Pipeline 3: Live Shopify GraphQL Pull (adminToken kept in React memory ONLY)
  const [shopDomain, setShopDomain] = useState(
    activeTenant.handle ? `${activeTenant.handle}.myshopify.com` : 'hands-and-head.myshopify.com'
  );
  const [apiVersion, setApiVersion] = useState('2025-10');
  const [adminToken, setAdminToken] = useState('');
  const [shopifyResources, setShopifyResources] = useState<('customers' | 'orders' | 'products')[]>([
    'customers',
    'orders',
    'products',
  ]);
  const [shopifyPullLog, setShopifyPullLog] = useState<string>('');

  // Pipeline 4: Clipboard Paste Importer
  const [pasteText, setPasteText] = useState('');
  const [pasteHeaders, setPasteHeaders] = useState<string[]>([]);
  const [pasteRows, setPasteRows] = useState<Record<string, string>[]>([]);
  const [pasteFormat, setPasteFormat] = useState<'csv' | 'tsv' | 'json'>('csv');
  const [pasteMapping, setPasteMapping] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setEntity(defaultEntity);
    setPipeline(defaultPipeline);
    setConfirmClearEntity(null);
    setStatusNote('');
  }, [open, defaultEntity, defaultPipeline]);

  useEffect(() => {
    const ep = vault.syncEndpoints[entity];
    setUrlDraft(ep.url);
    setUrlLabelDraft(ep.sourceLabel);
    setUrlModeDraft(ep.mode);
    setAutoSyncMinDraft(ep.autoSyncMinutes);
  }, [entity, vault.syncEndpoints]);

  const activeQueuedFile = useMemo(
    () => queuedFiles.find((f) => f.id === activeQueueId) || queuedFiles[0] || null,
    [queuedFiles, activeQueueId]
  );

  // Pipeline 1 Handlers
  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setBusy(true);
    setStatusNote('');
    const files = Array.from(fileList);
    const addedItems: QueuedFileDataset[] = [];

    for (let i = 0; i < files.length; i += 1) {
      const f = files[i];
      setProgress({ phase: 'reading', processed: i + 1, total: files.length, pct: 0 });
      const text = await f.text();
      const parsed = await parseDelimitedOrJsonAsync(text, f.name, (p) => setProgress(p));
      const detected = detectEntityFromInput(f.name, parsed.headers, entity);
      const mapping = autoMapHeaders(parsed.headers, detected);
      addedItems.push({
        id: `${f.name}-${Date.now()}-${i}`,
        fileName: f.name,
        sizeBytes: f.size,
        entity: detected,
        headers: parsed.headers,
        rows: parsed.rows,
        format: parsed.format,
        mapping,
      });
    }

    setQueuedFiles((prev) => {
      const next = [...prev, ...addedItems];
      if (!activeQueueId && next[0]) setActiveQueueId(next[0].id);
      return next;
    });
    if (addedItems.length === 1) {
      setEntity(addedItems[0].entity);
    }
    setBusy(false);
    setProgress(null);
  };

  const updateQueuedFileEntity = (id: string, nextEntity: BulkImportEntity) => {
    setQueuedFiles((prev) =>
      prev.map((q) =>
        q.id === id
          ? { ...q, entity: nextEntity, mapping: autoMapHeaders(q.headers, nextEntity) }
          : q
      )
    );
  };

  const updateQueuedFileMapping = (id: string, fieldKey: string, headerName: string) => {
    setQueuedFiles((prev) =>
      prev.map((q) =>
        q.id === id ? { ...q, mapping: { ...q.mapping, [fieldKey]: headerName } } : q
      )
    );
  };

  const removeQueuedFile = (id: string) => {
    setQueuedFiles((prev) => prev.filter((q) => q.id !== id));
    if (activeQueueId === id) setActiveQueueId(null);
  };

  const commitDropzoneQueue = async () => {
    if (queuedFiles.length === 0) return;
    setBusy(true);
    let totalAdded = 0;
    let totalUpdated = 0;

    for (const qf of queuedFiles) {
      if (qf.rows.length === 0) continue;
      setStatusNote(`Indexing ${qf.fileName} (${qf.rows.length.toLocaleString()} rows)...`);
      const res = await bulkUpsertRecordsAsync({
        entity: qf.entity,
        rows: qf.rows,
        mapping: qf.mapping,
        mode: mergeMode,
        onProgress: (p) => setProgress(p),
      });
      totalAdded += res.added;
      totalUpdated += res.updated;
    }

    setBusy(false);
    setProgress(null);
    setQueuedFiles([]);
    setActiveQueueId(null);
    dispatch({
      type: 'SET_TOAST',
      payload: bn
        ? `ভল্ট সিঙ্ক সম্পন্ন: +${totalAdded.toLocaleString()} যুক্ত, ${totalUpdated.toLocaleString()} আপডেট`
        : `Vault Synced: +${totalAdded.toLocaleString()} added, ${totalUpdated.toLocaleString()} updated`,
    });
    onClose();
  };

  // Pipeline 2 Handlers
  const handleSaveEndpointOnly = () => {
    const existing = vault.syncEndpoints[entity];
    saveSyncEndpoint({
      ...existing,
      entity,
      url: urlDraft.trim(),
      sourceLabel: urlLabelDraft.trim() || existing.sourceLabel,
      mode: urlModeDraft,
      autoSyncMinutes: autoSyncMinDraft,
    });
    setStatusNote(`Saved endpoint config for ${entity.toUpperCase()}.`);
  };

  const handleSyncLiveUrl = async () => {
    if (!urlDraft.trim()) return;
    setBusy(true);
    setStatusNote(`Fetching ${entity} from remote endpoint...`);
    const res = await syncEntityFromUrl({
      entity,
      url: urlDraft.trim(),
      mode: urlModeDraft,
      sourceLabel: urlLabelDraft.trim(),
      autoSyncMinutes: autoSyncMinDraft,
      onProgress: (p) => setProgress(p),
    });
    setBusy(false);
    setProgress(null);
    if (!res.ok) {
      setStatusNote(`Sync error: ${res.error}`);
      return;
    }
    setStatusNote(
      `Synced ${entity.toUpperCase()}: +${res.added.toLocaleString()} added, ${res.updated.toLocaleString()} updated (${res.total.toLocaleString()} total)`
    );
    dispatch({
      type: 'SET_TOAST',
      payload: `Live URL Sync (${entity.toUpperCase()}): ${res.total.toLocaleString()} records`,
    });
  };

  // Pipeline 3 Handlers
  const toggleShopifyResource = (resName: 'customers' | 'orders' | 'products') => {
    setShopifyResources((prev) =>
      prev.includes(resName) ? prev.filter((r) => r !== resName) : [...prev, resName]
    );
  };

  const handleShopifyPull = async () => {
    if (!shopDomain.trim() || shopifyResources.length === 0) return;
    setBusy(true);
    setShopifyPullLog('Authenticating Shopify Admin GraphQL cursor pull...');
    const res = await pullShopifyGraphqlToVault({
      shopDomain: shopDomain.trim(),
      adminToken: adminToken.trim(),
      apiVersion,
      resources: shopifyResources,
      mode: mergeMode,
      onProgress: (msg) => setShopifyPullLog(msg),
    });
    setBusy(false);
    if (!res.ok) {
      setShopifyPullLog(`Error: ${res.error}`);
      return;
    }
    const summary = `Pulled from ${res.shopName}: ${res.counts.customers} customers · ${res.counts.orders} orders · ${res.counts.products} products`;
    setShopifyPullLog(summary);
    dispatch({
      type: 'SET_TOAST',
      payload: summary,
    });
  };

  // Pipeline 4 Handlers
  const handlePasteAnalyze = async (text: string) => {
    setPasteText(text);
    if (!text.trim()) {
      setPasteHeaders([]);
      setPasteRows([]);
      setPasteMapping({});
      return;
    }
    const parsed = await parseDelimitedOrJsonAsync(text, `clipboard.${entity}.csv`);
    setPasteHeaders(parsed.headers);
    setPasteRows(parsed.rows);
    setPasteFormat(parsed.format);
    const detected = detectEntityFromInput('', parsed.headers, entity);
    setEntity(detected);
    setPasteMapping(autoMapHeaders(parsed.headers, detected));
  };

  const handleCommitPaste = async () => {
    if (pasteRows.length === 0) return;
    setBusy(true);
    const res = await bulkUpsertRecordsAsync({
      entity,
      rows: pasteRows,
      mapping: pasteMapping,
      mode: mergeMode,
      onProgress: (p) => setProgress(p),
    });
    setBusy(false);
    setProgress(null);
    setPasteText('');
    setPasteHeaders([]);
    setPasteRows([]);
    dispatch({
      type: 'SET_TOAST',
      payload: `${entity.toUpperCase()} synced: +${res.added.toLocaleString()} added, ${res.updated.toLocaleString()} updated (${res.total.toLocaleString()} total)`,
    });
    onClose();
  };

  if (!open) return null;

  const totalQueuedRows = queuedFiles.reduce((acc, q) => acc + q.rows.length, 0);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-xl bg-[#09090e] border border-white/15 text-white shadow-2xl overflow-hidden"
      >
        {/* Top Modal Header */}
        <div className="px-5 py-3.5 bg-[#050507] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Database className="w-4 h-4 text-[#facc15]" />
            <div>
              <div className="text-sm font-bold text-white">
                {bn ? 'রিয়েল-ডেটা ভল্ট ইনজেশন হাব' : 'Real-Data Vault Ingestion Hub'}
              </div>
              <div className="text-[11px] font-mono text-zinc-400 tabular-nums">
                IndexedDB ({vault.stats.totalRecords.toLocaleString()} records stored · Custom columns preserved verbatim)
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => exportVaultEntity(entity, 'csv')}
              disabled={vault[entity].length === 0}
              className="h-8 px-2.5 rounded bg-[#101018] hover:bg-white/10 border border-white/15 text-[11px] font-mono text-[#facc15] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Download className="w-3 h-3" />
              <span>CSV ({vault[entity].length.toLocaleString()})</span>
            </button>
            <button
              type="button"
              onClick={() => exportVaultEntity(entity, 'json')}
              disabled={vault[entity].length === 0}
              className="h-8 px-2.5 rounded bg-[#101018] hover:bg-white/10 border border-white/15 text-[11px] font-mono text-[#10b981] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Download className="w-3 h-3" />
              <span>JSON</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close real-data vault importer"
              className="w-8 h-8 rounded bg-[#101018] border border-white/10 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 4 Pipeline Switcher Tabs */}
        <div className="px-5 py-2.5 bg-[#050507] border-b border-white/10 grid grid-cols-2 lg:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => setPipeline('dropzone')}
            className={`px-3 py-2 rounded text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
              pipeline === 'dropzone'
                ? 'bg-[#e11d48] text-white'
                : 'bg-[#101018] border border-white/10 text-zinc-300 hover:text-white'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{bn ? '১. মাল্টি-ফাইল ড্রপ' : '1. Multi-File Drop'}</span>
          </button>

          <button
            type="button"
            onClick={() => setPipeline('live_url')}
            className={`px-3 py-2 rounded text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
              pipeline === 'live_url'
                ? 'bg-[#e11d48] text-white'
                : 'bg-[#101018] border border-white/10 text-zinc-300 hover:text-white'
            }`}
          >
            <Globe className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{bn ? '২. গুগল শিট / URL' : '2. Sheet / Live URL'}</span>
          </button>

          <button
            type="button"
            onClick={() => setPipeline('shopify')}
            className={`px-3 py-2 rounded text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
              pipeline === 'shopify'
                ? 'bg-[#e11d48] text-white'
                : 'bg-[#101018] border border-white/10 text-zinc-300 hover:text-white'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{bn ? '৩. Shopify পুল' : '3. Shopify GraphQL'}</span>
          </button>

          <button
            type="button"
            onClick={() => setPipeline('clipboard')}
            className={`px-3 py-2 rounded text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
              pipeline === 'clipboard'
                ? 'bg-[#e11d48] text-white'
                : 'bg-[#101018] border border-white/10 text-zinc-300 hover:text-white'
            }`}
          >
            <ClipboardPaste className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{bn ? '৪. পেস্ট JSON/CSV' : '4. Paste JSON/CSV'}</span>
          </button>
        </div>

        {/* Target Entity Selector & Safe Purge Control (Shown for Pipelines 1, 2, 4) */}
        {pipeline !== 'shopify' && (
          <div className="px-5 py-2.5 bg-[#09090e] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {ENTITY_LIST.map((ent) => (
                <button
                  key={ent}
                  type="button"
                  onClick={() => {
                    setEntity(ent);
                    if (pipeline === 'clipboard' && pasteHeaders.length > 0) {
                      setPasteMapping(autoMapHeaders(pasteHeaders, ent));
                    }
                  }}
                  className={`px-2.5 py-1 rounded text-[11px] font-mono font-bold uppercase cursor-pointer tabular-nums ${
                    entity === ent
                      ? 'bg-[#facc15] text-[#050507]'
                      : 'bg-[#101018] border border-white/10 text-zinc-300 hover:text-white'
                  }`}
                >
                  {ent} ({vault[ent].length.toLocaleString()})
                </button>
              ))}
            </div>

            {vault[entity].length > 0 && (
              <div className="flex items-center gap-1.5">
                {confirmClearEntity === entity ? (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        await clearVaultEntity(entity);
                        setConfirmClearEntity(null);
                        dispatch({
                          type: 'SET_TOAST',
                          payload: `Reset user additions for ${entity} (Codebase Core Locked & Synced)`,
                        });
                      }}
                      className="h-7 px-2.5 rounded bg-[#e11d48] text-white text-[11px] font-mono font-bold cursor-pointer"
                    >
                      RESET ADDITIONS ({entity.toUpperCase()} CORE LOCKED)
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearEntity(null)}
                      className="h-7 px-2 rounded bg-[#101018] border border-white/15 text-[11px] font-mono text-zinc-300 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearEntity(entity)}
                    className="h-7 px-2.5 rounded bg-[#101018] hover:bg-[#e11d48]/20 border border-white/10 text-[11px] font-mono text-zinc-400 hover:text-[#e11d48] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Reset Additions</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Progress indicator if parsing/indexing large 15K-100K+ batches */}
          {(busy || progress) && (
            <div className="p-3 rounded-lg bg-[#050507] border border-[#facc15]/40 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-[#facc15] font-bold">
                  {progress
                    ? `${progress.phase.toUpperCase()} · ${progress.processed.toLocaleString()} / ${progress.total.toLocaleString()}`
                    : statusNote || 'Processing...'}
                </span>
                <span className="text-white tabular-nums">{progress ? `${progress.pct}%` : ''}</span>
              </div>
              {progress && (
                <div className="h-1.5 w-full rounded bg-[#101018] overflow-hidden">
                  <div
                    className="h-full bg-[#facc15] transition-all duration-100"
                    style={{ width: `${Math.min(100, progress.pct)}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {/* PIPELINE 1: MULTI-FILE CSV / TSV / JSON DROPZONE */}
          {pipeline === 'dropzone' && (
            <div className="space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  void handleFilesSelected(e.dataTransfer.files);
                }}
                className={`rounded-lg border border-dashed p-6 text-center transition-colors ${
                  dragActive
                    ? 'border-[#facc15] bg-[#facc15]/10'
                    : 'border-white/20 bg-[#050507]'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".csv,.tsv,.json,.txt"
                  onChange={(e) => {
                    void handleFilesSelected(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
                <div className="flex flex-col items-center gap-2">
                  <Upload className="w-6 h-6 text-[#facc15]" />
                  <div className="text-sm font-bold text-white">
                    {bn
                      ? 'আপনার আসল Customers, Suppliers, Orders এবং Products ফাইলগুলো ড্র্যাগ-এন্ড-ড্রপ করুন'
                      : 'Drop multiple .CSV, .TSV, or .JSON files (15,000–100,000+ rows non-blocking)'}
                  </div>
                  <div className="text-[11px] font-mono text-zinc-400">
                    Auto-detects entity & maps headers · Extra columns preserved verbatim in Custom Columns
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={busy}
                    className="mt-1 h-8 px-4 rounded bg-[#101018] hover:bg-white/10 border border-white/15 text-xs font-semibold text-white cursor-pointer"
                  >
                    {bn ? 'একাধিক ফাইল নির্বাচন করুন' : 'Select Files (Multi-File)'}
                  </button>
                </div>
              </div>

              {queuedFiles.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-mono text-zinc-400">
                    STAGED FILES ({queuedFiles.length}) · {totalQueuedRows.toLocaleString()} TOTAL ROWS
                  </div>
                  <div className="space-y-1.5">
                    {queuedFiles.map((qf) => (
                      <div
                        key={qf.id}
                        onClick={() => setActiveQueueId(qf.id)}
                        className={`p-2.5 rounded-lg border flex flex-wrap items-center justify-between gap-2 cursor-pointer ${
                          activeQueuedFile?.id === qf.id
                            ? 'bg-[#101018] border-[#facc15]/60'
                            : 'bg-[#050507] border-white/10'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">
                            {qf.fileName}
                          </div>
                          <div className="text-[10px] font-mono text-zinc-400 tabular-nums">
                            {qf.rows.length.toLocaleString()} rows · {qf.headers.length} columns ·{' '}
                            {(qf.sizeBytes / 1024).toFixed(1)} KB
                          </div>
                        </div>
                        <div
                          className="flex items-center gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <select
                            value={qf.entity}
                            onChange={(e) =>
                              updateQueuedFileEntity(qf.id, e.target.value as BulkImportEntity)
                            }
                            className="h-7 px-2 rounded bg-[#09090e] border border-white/15 text-[11px] font-mono text-[#facc15] outline-none"
                          >
                            {ENTITY_LIST.map((eName) => (
                              <option key={eName} value={eName}>
                                Target: {eName.toUpperCase()}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => removeQueuedFile(qf.id)}
                            aria-label="Remove staged file"
                            className="w-7 h-7 rounded bg-[#09090e] border border-white/10 text-zinc-400 hover:text-[#e11d48] flex items-center justify-center cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeQueuedFile && activeQueuedFile.headers.length > 0 && (
                <div className="rounded-lg border border-white/10 bg-[#050507] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-[#10b981] font-bold">
                      FIELD MAPPING: {activeQueuedFile.fileName} -&gt;{' '}
                      {activeQueuedFile.entity.toUpperCase()}
                    </span>
                    <span className="text-zinc-400">
                      Unmapped columns kept in customFields
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {TARGET_FIELDS_BY_ENTITY[activeQueuedFile.entity].map((tf) => (
                      <div key={tf.key} className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono text-zinc-300 truncate">{tf.label}</span>
                        <select
                          value={activeQueuedFile.mapping[tf.key] || ''}
                          onChange={(e) =>
                            updateQueuedFileMapping(activeQueuedFile.id, tf.key, e.target.value)
                          }
                          className="w-40 h-7 px-2 rounded bg-[#101018] border border-white/15 font-mono text-[11px] text-white outline-none"
                        >
                          <option value="">-- Custom / Auto --</option>
                          {activeQueuedFile.headers.map((h) => (
                            <option key={h} value={h}>
                              {h}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PIPELINE 2: LIVE GOOGLE SHEETS / APPS SCRIPT / GITHUB RAW / R2 URL SYNC */}
          {pipeline === 'live_url' && (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-[#050507] border border-white/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-white">
                    {bn ? `${entity.toUpperCase()} লাইভ URL সিঙ্ক` : `Live Endpoint Sync — ${entity.toUpperCase()}`}
                  </div>
                  {vault.syncEndpoints[entity].lastSyncAt && (
                    <div className="text-[11px] font-mono text-[#10b981] tabular-nums">
                      Last Sync: {vault.syncEndpoints[entity].lastSyncAt} ·{' '}
                      {vault.syncEndpoints[entity].lastSyncCount.toLocaleString()} rows
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-mono text-zinc-400">
                    PUBLIC GOOGLE SHEET / APPS SCRIPT / GITHUB RAW / R2 URL (HTTPS)
                  </label>
                  <input
                    type="url"
                    value={urlDraft}
                    onChange={(e) => setUrlDraft(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/.../export?format=csv or https://script.google.com/macros/s/.../exec"
                    className="w-full h-9 px-3 rounded bg-[#09090e] border border-white/15 text-xs font-mono text-white outline-none focus:border-[#10b981]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[10px] font-mono text-zinc-400">SOURCE LABEL</label>
                    <input
                      type="text"
                      value={urlLabelDraft}
                      onChange={(e) => setUrlLabelDraft(e.target.value)}
                      className="w-full h-8 px-2.5 rounded bg-[#09090e] border border-white/15 text-xs text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-mono text-zinc-400">WRITE STRATEGY</label>
                    <select
                      value={urlModeDraft}
                      onChange={(e) => setUrlModeDraft(e.target.value as 'merge' | 'replace')}
                      className="w-full h-8 px-2.5 rounded bg-[#09090e] border border-white/15 text-xs font-mono text-white outline-none"
                    >
                      <option value="merge">Merge / Upsert</option>
                      <option value="replace">Replace All</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-mono text-zinc-400">AUTO-SYNC INTERVAL</label>
                    <select
                      value={autoSyncMinDraft}
                      onChange={(e) =>
                        setAutoSyncMinDraft(Number(e.target.value) as 0 | 5 | 15 | 60)
                      }
                      className="w-full h-8 px-2.5 rounded bg-[#09090e] border border-white/15 text-xs font-mono text-white outline-none"
                    >
                      <option value={0}>Manual Only</option>
                      <option value={5}>Every 5 min</option>
                      <option value={15}>Every 15 min</option>
                      <option value={60}>Every 60 min</option>
                    </select>
                  </div>
                </div>

                {vault.syncEndpoints[entity].lastError && (
                  <div className="p-2.5 rounded bg-[#e11d48]/10 border border-[#e11d48]/40 text-xs font-mono text-[#e11d48] flex items-center gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{vault.syncEndpoints[entity].lastError}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleSaveEndpointOnly}
                    className="h-8 px-3 rounded bg-[#101018] border border-white/15 text-xs font-semibold text-zinc-200 cursor-pointer"
                  >
                    Save URL Config
                  </button>
                  <button
                    type="button"
                    disabled={busy || !urlDraft.trim()}
                    onClick={() => void handleSyncLiveUrl()}
                    className="h-8 px-4 rounded bg-[#10b981] hover:bg-[#059669] text-[#050507] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                    <span>SYNC NOW</span>
                  </button>
                </div>
              </div>

              {/* Endpoint Overview Matrix */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ENTITY_LIST.map((ent) => {
                  const cfg = vault.syncEndpoints[ent];
                  return (
                    <button
                      key={ent}
                      type="button"
                      onClick={() => setEntity(ent)}
                      className={`p-2.5 rounded border text-left cursor-pointer ${
                        entity === ent
                          ? 'bg-[#101018] border-[#facc15]/60'
                          : 'bg-[#050507] border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="font-bold text-white uppercase">{ent}</span>
                        <span className={cfg.url ? 'text-[#10b981]' : 'text-zinc-500'}>
                          {cfg.url ? `${cfg.lastSyncCount.toLocaleString()} synced` : 'Not Connected'}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono text-zinc-400 truncate mt-0.5">
                        {cfg.url || cfg.sourceLabel}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* PIPELINE 3: LIVE SHOPIFY ADMIN GRAPHQL CURSOR PULL */}
          {pipeline === 'shopify' && (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-[#050507] border border-white/10 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="text-[10px] font-mono text-zinc-400">
                      SHOPIFY STORE DOMAIN (*.myshopify.com)
                    </label>
                    <input
                      type="text"
                      value={shopDomain}
                      onChange={(e) => setShopDomain(e.target.value)}
                      placeholder="your-store.myshopify.com"
                      className="w-full h-9 px-3 rounded bg-[#09090e] border border-white/15 text-xs font-mono text-white outline-none focus:border-[#e11d48]"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-mono text-zinc-400">API VERSION</label>
                    <select
                      value={apiVersion}
                      onChange={(e) => setApiVersion(e.target.value)}
                      className="w-full h-9 px-2.5 rounded bg-[#09090e] border border-white/15 text-xs font-mono text-white outline-none"
                    >
                      <option value="2025-10">2025-10</option>
                      <option value="2025-07">2025-07</option>
                      <option value="2025-04">2025-04</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-mono text-zinc-400">
                    ADMIN API ACCESS TOKEN (MEMORY ONLY · NEVER SAVED TO BROWSER STORAGE)
                  </label>
                  <input
                    type="password"
                    value={adminToken}
                    onChange={(e) => setAdminToken(e.target.value)}
                    placeholder="shpat_... (or leave blank if SHOPIFY_ADMIN_TOKEN env is configured)"
                    className="w-full h-9 px-3 rounded bg-[#09090e] border border-white/15 text-xs font-mono text-white outline-none focus:border-[#e11d48]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {(['customers', 'orders', 'products'] as const).map((r) => {
                      const active = shopifyResources.includes(r);
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() => toggleShopifyResource(r)}
                          className={`px-3 py-1.5 rounded text-xs font-mono font-bold uppercase cursor-pointer ${
                            active
                              ? 'bg-[#facc15] text-[#050507]'
                              : 'bg-[#101018] border border-white/10 text-zinc-400'
                          }`}
                        >
                          {active ? '✓ ' : ''}
                          {r}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={busy || !shopDomain.trim() || shopifyResources.length === 0}
                    onClick={() => void handleShopifyPull()}
                    className="h-9 px-4 rounded bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>{busy ? 'Pulling Cursor Pages...' : 'Pull Real Store Data'}</span>
                  </button>
                </div>

                {shopifyPullLog && (
                  <div className="p-2.5 rounded bg-[#09090e] border border-white/15 text-xs font-mono text-zinc-200">
                    {shopifyPullLog}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PIPELINE 4: PASTE RAW CSV / TSV / JSON */}
          {pipeline === 'clipboard' && (
            <div className="space-y-3">
              <div className="text-[11px] font-mono text-zinc-400">
                {bn
                  ? 'CSV, TSV বা JSON অ্যারে সরাসরি নিচে পেস্ট করুন (কাস্টম কলাম স্বয়ংক্রিয়ভাবে সংরক্ষিত হবে)'
                  : 'PASTE RAW CSV, TSV, OR JSON ARRAY (ALL EXTRA COLUMNS PRESERVED IN CUSTOM FIELDS)'}
              </div>
              <textarea
                rows={7}
                value={pasteText}
                onChange={(e) => void handlePasteAnalyze(e.target.value)}
                placeholder='[{"id":"CUST-001","name":"...","email":"..."}] or header1,header2,...'
                className="w-full p-3 rounded-lg bg-[#050507] border border-white/15 font-mono text-[11px] text-zinc-200 outline-none resize-none"
              />

              {pasteHeaders.length > 0 && (
                <div className="rounded-lg border border-white/10 bg-[#050507] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-[#10b981] font-bold tabular-nums">
                      {pasteRows.length.toLocaleString()} ROWS · {pasteHeaders.length} COLUMNS ({pasteFormat.toUpperCase()})
                    </span>
                    <span className="text-zinc-400">Target: {entity.toUpperCase()}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {TARGET_FIELDS_BY_ENTITY[entity].map((tf) => (
                      <div key={tf.key} className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono text-zinc-300 truncate">{tf.label}</span>
                        <select
                          value={pasteMapping[tf.key] || ''}
                          onChange={(e) =>
                            setPasteMapping((prev) => ({ ...prev, [tf.key]: e.target.value }))
                          }
                          className="w-40 h-7 px-2 rounded bg-[#101018] border border-white/15 font-mono text-[11px] text-white outline-none"
                        >
                          <option value="">-- Custom / Auto --</option>
                          {pasteHeaders.map((h) => (
                            <option key={h} value={h}>
                              {h}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Write Strategy Bar (Shared for Dropzone / Shopify / Clipboard) */}
          {pipeline !== 'live_url' && (
            <div className="p-3 rounded-lg bg-[#050507] border border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-semibold text-white">
                {bn ? 'রাইট স্ট্র্যাটেজি:' : 'Write Strategy (Default Upsert):'}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMergeMode('merge')}
                  className={`px-3 py-1.5 rounded text-xs font-mono font-bold cursor-pointer ${
                    mergeMode === 'merge'
                      ? 'bg-[#10b981] text-[#050507]'
                      : 'bg-[#101018] border border-white/10 text-zinc-400'
                  }`}
                >
                  UPSERT / SAFE MERGE
                </button>
                <button
                  type="button"
                  onClick={() => setMergeMode('replace')}
                  className={`px-3 py-1.5 rounded text-xs font-mono font-bold cursor-pointer ${
                    mergeMode === 'replace'
                      ? 'bg-[#e11d48] text-white'
                      : 'bg-[#101018] border border-white/10 text-zinc-400'
                  }`}
                >
                  REPLACE ADDITIONS (+ CORE)
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-[#050507] border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="text-[11px] font-mono text-zinc-400 tabular-nums">
            {statusNote ||
              (pipeline === 'dropzone'
                ? `${totalQueuedRows.toLocaleString()} queued rows across ${queuedFiles.length} file(s)`
                : pipeline === 'clipboard'
                  ? `${pasteRows.length.toLocaleString()} parsed rows ready for ${entity}`
                  : `IndexedDB persistent vault ready`)}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3 rounded bg-[#101018] border border-white/15 text-xs font-semibold text-zinc-300 cursor-pointer"
            >
              {bn ? 'বন্ধ করুন' : 'Close'}
            </button>

            {pipeline === 'dropzone' && (
              <button
                type="button"
                disabled={busy || totalQueuedRows === 0}
                onClick={() => void commitDropzoneQueue()}
                className="h-8 px-4 rounded bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  {bn
                    ? `IndexedDB-তে সিঙ্ক (${totalQueuedRows.toLocaleString()})`
                    : `Sync ${totalQueuedRows.toLocaleString()} Rows`}
                </span>
              </button>
            )}

            {pipeline === 'clipboard' && (
              <button
                type="button"
                disabled={busy || pasteRows.length === 0}
                onClick={() => void handleCommitPaste()}
                className="h-8 px-4 rounded bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  {bn
                    ? `পেইস্ট ডেটা সিঙ্ক (${pasteRows.length.toLocaleString()})`
                    : `Sync ${pasteRows.length.toLocaleString()} Rows`}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
