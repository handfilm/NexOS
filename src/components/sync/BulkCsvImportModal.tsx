import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Database,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import {
  TARGET_FIELDS_BY_ENTITY,
  autoMapHeaders,
  bulkUpsertRecords,
  exportScaleEntity,
  parseDelimitedOrJson,
} from '../../engine/scaleDataStore';
import { useBuilderStore } from '../../store/builderStore';
import { BulkImportEntity } from '../../types/scaleEnterprise';

interface BulkCsvImportModalProps {
  open: boolean;
  defaultEntity?: BulkImportEntity;
  onClose: () => void;
}

const SAMPLE_CSV_SNIPPET = `id,name,company,email,phone,city,country,segment,ordersCount,lifetimeSpendBdt
CUST-15001,Sora Watanabe,Kansai Studio KK,s.watanabe@kansaistudio.jp,+81 6 6120 8821,Osaka,Japan,JP Concept Store,6,1840000
CUST-15002,Rafiul Islam,,rafiul@dhakavault.bd,+8801712-991042,Dhaka,Bangladesh,VIP D2C,5,48500`;

export const BulkCsvImportModal: React.FC<BulkCsvImportModalProps> = ({
  open,
  defaultEntity = 'customers',
  onClose,
}) => {
  const { state, dispatch } = useBuilderStore();
  const bn = state.locale === 'bn';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [entity, setEntity] = useState<BulkImportEntity>(defaultEntity);
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState('');
  const [mergeMode, setMergeMode] = useState<'merge' | 'replace'>('merge');
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [dragActive, setDragActive] = useState(false);

  const parsed = useMemo(() => {
    const res = parseDelimitedOrJson(rawText, fileName);
    return res;
  }, [rawText, fileName]);

  const applyRawContent = (text: string, name: string, targetEntity: BulkImportEntity) => {
    setRawText(text);
    setFileName(name);
    const p = parseDelimitedOrJson(text, name);
    setMapping(autoMapHeaders(p.headers, targetEntity));
  };

  const handleEntitySwitch = (next: BulkImportEntity) => {
    setEntity(next);
    if (parsed.headers.length > 0) {
      setMapping(autoMapHeaders(parsed.headers, next));
    }
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      applyRawContent(content, file.name, entity);
    };
    reader.readAsText(file);
  };

  const handleCommit = () => {
    if (parsed.rows.length === 0) return;
    const result = bulkUpsertRecords({
      entity,
      rows: parsed.rows,
      mapping,
      mode: mergeMode,
    });
    dispatch({
      type: 'SET_TOAST',
      payload: bn
        ? `${entity.toUpperCase()}: +${result.added} যুক্ত, ${result.updated} আপডেট (মোট ${result.total.toLocaleString()})`
        : `${entity.toUpperCase()} synced: +${result.added} added, ${result.updated} updated (${result.total.toLocaleString()} total)`,
    });
    setRawText('');
    setFileName('');
    onClose();
  };

  if (!open) return null;

  const targetFields = TARGET_FIELDS_BY_ENTITY[entity];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-xl bg-[#09090e] border border-white/15 text-white shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#050507] border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-4 h-4 text-[#facc15]" />
            <div>
              <div className="text-sm font-bold text-white">
                {bn ? 'বাল্ক CSV / Google Sheets / JSON ইম্পোর্টার' : 'Bulk CSV / Sheets / JSON Sync Engine'}
              </div>
              <div className="text-[11px] font-mono text-zinc-400">
                IndexedDB Persistent Upsert · Safe Merge Mode · Zero 5MB Quota Limit
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close bulk importer"
            className="w-8 h-8 rounded bg-[#101018] border border-white/10 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Entity Target & Export Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['customers', 'suppliers', 'orders', 'products'] as BulkImportEntity[]).map((ent) => (
                <button
                  key={ent}
                  type="button"
                  onClick={() => handleEntitySwitch(ent)}
                  className={`px-3 py-1.5 rounded text-xs font-mono font-bold uppercase cursor-pointer transition-colors ${
                    entity === ent
                      ? 'bg-[#e11d48] text-white'
                      : 'bg-[#101018] border border-white/10 text-zinc-300 hover:text-white'
                  }`}
                >
                  {ent}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => exportScaleEntity(entity, 'csv')}
                className="h-8 px-2.5 rounded bg-[#101018] hover:bg-white/10 border border-white/15 text-[11px] font-mono text-[#facc15] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>EXPORT .CSV</span>
              </button>
              <button
                type="button"
                onClick={() => exportScaleEntity(entity, 'json')}
                className="h-8 px-2.5 rounded bg-[#101018] hover:bg-white/10 border border-white/15 text-[11px] font-mono text-[#10b981] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>EXPORT .JSON</span>
              </button>
            </div>
          </div>

          {/* Drag & Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              handleFile(e.dataTransfer.files?.[0]);
            }}
            className={`rounded-lg border border-dashed p-5 text-center transition-colors ${
              dragActive
                ? 'border-[#facc15] bg-[#facc15]/10'
                : 'border-white/20 bg-[#050507]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.tsv,.json,.txt"
              onChange={(e) => handleFile(e.target.files?.[0])}
              className="hidden"
            />
            <div className="flex flex-col items-center gap-2">
              <Upload className="w-5 h-5 text-[#facc15]" />
              <div className="text-xs font-semibold text-white">
                {fileName
                  ? `${fileName} (${parsed.rows.length.toLocaleString()} rows · ${parsed.format.toUpperCase()})`
                  : bn
                    ? '.CSV, .TSV অথবা .JSON ফাইল ড্র্যাগ-এন্ড-ড্রপ করুন'
                    : 'Drop Shopify CSV, BayXBengal Sheet (.csv/.tsv), or .json export'}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-8 px-3 rounded bg-[#101018] hover:bg-white/10 border border-white/15 text-xs font-semibold text-white cursor-pointer"
                >
                  {bn ? 'ফাইল নির্বাচন' : 'Browse File'}
                </button>
                <button
                  type="button"
                  onClick={() => applyRawContent(SAMPLE_CSV_SNIPPET, 'sample_customers.csv', 'customers')}
                  className="h-8 px-3 rounded bg-[#101018] hover:bg-white/10 border border-white/15 text-[11px] font-mono text-[#facc15] cursor-pointer"
                >
                  {bn ? 'স্যাম্পল CSV লোড' : 'Load Sample CSV'}
                </button>
              </div>
            </div>
          </div>

          {/* Or Paste Raw CSV / TSV / Google Sheets */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-mono text-zinc-400">
              {bn ? 'অথবা Google Sheets / CSV / JSON ডেটা সরাসরি পেস্ট করুন' : 'OR PASTE CSV / TSV / GOOGLE SHEETS / JSON ROWS'}
            </div>
            <textarea
              rows={4}
              value={rawText}
              onChange={(e) => applyRawContent(e.target.value, fileName || 'pasted.csv', entity)}
              placeholder="id,name,email,city,country,segment,ordersCount,lifetimeSpendBdt..."
              className="w-full p-3 rounded-lg bg-[#050507] border border-white/15 font-mono text-[11px] text-zinc-200 outline-none resize-none"
            />
          </div>

          {/* Auto-Header Mapper */}
          {parsed.headers.length > 0 && (
            <div className="rounded-lg border border-white/10 bg-[#050507] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-[#10b981] font-bold">
                  AUTO-MAPPED {parsed.headers.length} COLUMNS · {parsed.rows.length.toLocaleString()} ROWS DETECTED
                </span>
                <span className="text-zinc-500 uppercase">{parsed.format}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {targetFields.map((tf) => (
                  <div key={tf.key} className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-zinc-300 truncate">{tf.label}</span>
                    <select
                      value={mapping[tf.key] || ''}
                      onChange={(e) => setMapping((prev) => ({ ...prev, [tf.key]: e.target.value }))}
                      className="w-40 h-7 px-2 rounded bg-[#101018] border border-white/15 font-mono text-[11px] text-white outline-none"
                    >
                      <option value="">-- Skip --</option>
                      {parsed.headers.map((h) => (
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

          {/* Safe Upsert vs Replace */}
          <div className="p-3 rounded-lg bg-[#050507] border border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              <Database className="w-4 h-4 text-[#10b981]" />
              <span className="font-semibold text-white">
                {bn ? 'ইম্পোর্ট মোড:' : 'Import Strategy:'}
              </span>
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
                REPLACE ALL
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-[#050507] border-t border-white/10 flex items-center justify-between gap-3">
          <div className="text-[11px] font-mono text-zinc-400 tabular-nums">
            {parsed.rows.length > 0
              ? `${parsed.rows.length.toLocaleString()} rows ready for ${entity}`
              : 'Waiting for CSV, TSV, or JSON input'}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3 rounded bg-[#101018] border border-white/15 text-xs font-semibold text-zinc-300 cursor-pointer"
            >
              {bn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={parsed.rows.length === 0}
              onClick={handleCommit}
              className="h-8 px-4 rounded bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Check className="w-3.5 h-3.5" />
              <span>
                {bn ? 'IndexedDB-তে সিঙ্ক করুন' : `Sync ${parsed.rows.length} Rows`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
