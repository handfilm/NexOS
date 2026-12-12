import React, { useState } from 'react';
import { Check, Code2, Copy, Download, Save, Upload, Zap } from 'lucide-react';
import { tr } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { getShellTokens } from '../layout/themeTokens';
import { ShopifyBridgePanel } from '../saas/ShopifyBridgeDrawer';

export const SettingsPanel: React.FC = () => {
  const { state, dispatch, exportJsonString, importJsonString } = useBuilderStore();
  const locale = state.locale;
  const t = getShellTokens(state.osVisualMode);

  const [storeName, setStoreName] = useState(state.settings.storeName);
  const [primaryDomain, setPrimaryDomain] = useState(state.settings.primaryDomain);
  const [supportEmail, setSupportEmail] = useState(state.settings.supportEmail);
  const [dhakaHubAddress, setDhakaHubAddress] = useState(state.settings.dhakaHubAddress);
  const [importDraft, setImportDraft] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    dispatch({
      type: 'UPDATE_SETTINGS',
      payload: { storeName, primaryDomain, supportEmail, dhakaHubAddress },
    });
  };

  const handleDownloadJson = () => {
    const json = exportJsonString();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hands-and-head-layout-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    dispatch({ type: 'SET_TOAST', payload: 'Exported template schema JSON' });
  };

  const handleCopyJson = () => {
    navigator.clipboard?.writeText(exportJsonString()).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleImport = () => {
    const res = importJsonString(importDraft);
    if (!res.ok) {
      setImportError(res.error || 'Import failed');
      return;
    }
    setImportError(null);
    setImportDraft('');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className={`text-xl font-bold tracking-tight ${t.textPrimary}`}>{tr(locale, 'settingsTitle')}</h1>
        <div className={`text-xs font-mono mt-0.5 ${t.textMuted}`}>
          {tr(locale, 'settingsSubtitle')}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Store & Domains */}
        <form
          onSubmit={handleSave}
          className={`lg:col-span-6 p-5 rounded-lg border ${t.border} ${t.surfaceBg} space-y-4`}
        >
          <div className={`text-xs font-bold ${t.textPrimary}`}>{tr(locale, 'storeDomainRegistry')}</div>
          <div className="space-y-3 text-xs">
            <div>
              <label className={`block font-mono mb-1 ${t.textMuted}`}>{tr(locale, 'storeBrandNameLabel')}</label>
              <input
                type="text"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className={`w-full h-9 px-3 rounded border ${t.inputBg}`}
              />
            </div>
            <div>
              <label className={`block font-mono mb-1 ${t.textMuted}`}>{tr(locale, 'primaryAdminDomainLabel')}</label>
              <input
                type="text"
                value={primaryDomain}
                onChange={(e) => setPrimaryDomain(e.target.value)}
                className={`w-full h-9 px-3 rounded border font-mono ${t.inputBg}`}
              />
            </div>
            <div>
              <label className={`block font-mono mb-1 ${t.textMuted}`}>{tr(locale, 'opsEmailLabel')}</label>
              <input
                type="email"
                value={supportEmail}
                onChange={(e) => setSupportEmail(e.target.value)}
                className={`w-full h-9 px-3 rounded border font-mono ${t.inputBg}`}
              />
            </div>
            <div>
              <label className={`block font-mono mb-1 ${t.textMuted}`}>{tr(locale, 'dhakaHubLabel')}</label>
              <input
                type="text"
                value={dhakaHubAddress}
                onChange={(e) => setDhakaHubAddress(e.target.value)}
                className={`w-full h-9 px-3 rounded border ${t.inputBg}`}
              />
            </div>
          </div>

          <button
            type="submit"
            className={`px-4 py-2 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${t.primaryBtn}`}
          >
            <Save className="w-3.5 h-3.5" />
            {tr(locale, 'saveConfigBtn')}
          </button>
        </form>

        {/* Builder Schema Export / Import */}
        <div className={`lg:col-span-6 p-5 rounded-lg border ${t.border} ${t.surfaceBg} space-y-4`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Code2 className="w-4 h-4 text-[#facc15]" />
              <span className={`text-xs font-bold ${t.textPrimary}`}>{tr(locale, 'builderJsonTitle')}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyJson}
                title={tr(locale, 'copyBtn')}
                className={`px-2.5 py-1.5 rounded text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${t.secondaryBtn}`}
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#10b981]" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? tr(locale, 'copiedBtn') : tr(locale, 'copyBtn')}
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                title={tr(locale, 'exportBtn')}
                className={`px-2.5 py-1.5 rounded text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${t.secondaryBtn}`}
              >
                <Download className="w-3.5 h-3.5" />
                {tr(locale, 'exportBtn')}
              </button>
            </div>
          </div>

          <textarea
            rows={6}
            value={importDraft}
            onChange={(e) => setImportDraft(e.target.value)}
            placeholder={tr(locale, 'pasteJsonPlaceholder')}
            className={`w-full p-3 rounded border font-mono text-[11px] ${t.inputBg}`}
          />

          {importError && (
            <div className="text-xs font-mono text-[#e11d48]">{importError}</div>
          )}

          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-mono ${t.textMuted}`}>
              4 {tr(locale, 'templatesSummary')} · {Object.values(state.templates).flat().length} {tr(locale, 'activeSectionsSummary')}
            </span>
            <button
              type="button"
              onClick={handleImport}
              disabled={!importDraft.trim()}
              className={`px-3.5 py-2 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 ${t.primaryBtn}`}
            >
              <Upload className="w-3.5 h-3.5" />
              {tr(locale, 'importSchemaBtn')}
            </button>
          </div>
        </div>
      </div>

      {/* Swarm Config */}
      <div className={`p-5 rounded-lg border ${t.border} ${t.surfaceBg} space-y-4`}>
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-[#facc15]" />
          <span className={`text-xs font-bold ${t.textPrimary}`}>{tr(locale, 'swarmConfigTitle')}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className={`block font-mono mb-1 ${t.textMuted}`}>{tr(locale, 'strideSeedLabel')}</label>
            <input
              type="number"
              min={1}
              max={99}
              value={state.swarm.config.distantStrideSeed}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_SWARM_CONFIG',
                  payload: { distantStrideSeed: Math.max(1, Number(e.target.value) || 1) },
                })
              }
              className={`w-full h-9 px-3 rounded border font-mono ${t.inputBg}`}
            />
          </div>

          <div>
            <label className={`block font-mono mb-1 ${t.textMuted}`}>{tr(locale, 'packAuthorLabel')}</label>
            <input
              type="text"
              value={state.swarm.config.packAuthor}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_SWARM_CONFIG',
                  payload: { packAuthor: e.target.value },
                })
              }
              className={`w-full h-9 px-3 rounded border font-mono ${t.inputBg}`}
            />
          </div>

          <div>
            <label className={`block font-mono mb-1 ${t.textMuted}`}>{tr(locale, 'packLicenseLabel')}</label>
            <input
              type="text"
              value={state.swarm.config.packLicense}
              onChange={(e) =>
                dispatch({
                  type: 'UPDATE_SWARM_CONFIG',
                  payload: { packLicense: e.target.value },
                })
              }
              className={`w-full h-9 px-3 rounded border font-mono ${t.inputBg}`}
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={state.swarm.config.autoQaFix}
            onChange={(e) =>
              dispatch({
                type: 'UPDATE_SWARM_CONFIG',
                payload: { autoQaFix: e.target.checked },
              })
            }
          />
          <span className={t.textPrimary}>{tr(locale, 'autoQaFixLabel')}</span>
        </label>
      </div>

      {/* Shopify Admin GraphQL & Headless Storefront Bridge */}
      <ShopifyBridgePanel />
    </div>
  );
};
