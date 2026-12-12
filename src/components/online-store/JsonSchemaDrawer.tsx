import React, { useState } from 'react';
import { Check, Code2, Copy, Download, Upload, X } from 'lucide-react';
import { tr } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';

export const JsonSchemaDrawer: React.FC = () => {
  const { state, dispatch, exportJsonString, importJsonString } = useBuilderStore();
  const locale = state.locale;
  const [mode, setMode] = useState<'export' | 'import'>('export');
  const [importText, setImportText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (!state.jsonDrawerOpen) return null;

  const jsonPayload = exportJsonString();

  const handleCopy = () => {
    navigator.clipboard?.writeText(jsonPayload).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const blob = new Blob([jsonPayload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `handsandhead-${state.activeTemplateKey.toLowerCase()}-schema.json`;
    a.click();
    URL.revokeObjectURL(url);
    dispatch({
      type: 'SET_TOAST',
      payload:
        locale === 'bn'
          ? 'JSON লেআউট স্কিমা ডাউনলোড হয়েছে'
          : 'Downloaded JSON layout schema',
    });
  };

  const handleImport = () => {
    const res = importJsonString(importText);
    if (!res.ok) {
      setError(
        res.error || (locale === 'bn' ? 'অবৈধ লেআউট JSON' : 'Invalid layout JSON')
      );
      return;
    }
    setError(null);
    setImportText('');
    dispatch({ type: 'SET_JSON_DRAWER_OPEN', payload: false });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex justify-end"
      onClick={() => dispatch({ type: 'SET_JSON_DRAWER_OPEN', payload: false })}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl h-full bg-[#0C0C10] border-l border-white/15 text-white flex flex-col shadow-2xl"
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-[#facc15]" />
            <span className="text-sm font-bold">{tr(locale, 'jsonDrawerTitle')}</span>
          </div>
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_JSON_DRAWER_OPEN', payload: false })}
            title="Close"
            aria-label="Close JSON drawer"
            className="w-7 h-7 rounded bg-[#14141B] border border-white/10 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-white/10 flex items-center justify-between gap-2">
          <div className="inline-flex p-0.5 rounded bg-[#050507] border border-white/10">
            <button
              type="button"
              onClick={() => setMode('export')}
              className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer ${
                mode === 'export' ? 'bg-[#e11d48] text-white' : 'text-zinc-400'
              }`}
            >
              {tr(locale, 'exportJsonTab')}
            </button>
            <button
              type="button"
              onClick={() => setMode('import')}
              className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer ${
                mode === 'import' ? 'bg-[#e11d48] text-white' : 'text-zinc-400'
              }`}
            >
              {tr(locale, 'importJsonTab')}
            </button>
          </div>

          {mode === 'export' && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 py-1.5 rounded bg-[#14141B] border border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#10b981]" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? tr(locale, 'copiedBtn') : tr(locale, 'copyBtn')}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="px-3 py-1.5 rounded bg-[#facc15] text-[#050507] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {tr(locale, 'downloadBtn')}
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 min-h-0 p-5 overflow-hidden flex flex-col">
          {mode === 'export' ? (
            <pre className="flex-1 overflow-auto p-4 rounded-lg bg-[#050507] border border-white/10 font-mono text-[11px] text-zinc-300 leading-relaxed">
              {jsonPayload}
            </pre>
          ) : (
            <div className="flex-1 flex flex-col gap-3">
              <textarea
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={tr(locale, 'pasteDrawerPlaceholder')}
                className="flex-1 p-4 rounded-lg bg-[#050507] border border-white/15 font-mono text-[11px] text-zinc-200 outline-none resize-none"
              />
              {error && <div className="text-xs font-mono text-[#e11d48]">{error}</div>}
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleImport}
                  disabled={!importText.trim()}
                  className="px-4 py-2 rounded bg-[#e11d48] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {tr(locale, 'loadTemplateJsonBtn')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
