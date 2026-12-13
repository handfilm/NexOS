import React, { useState } from 'react';
import { Check, Code2, Copy, Download, Save, ShieldCheck, Upload, UserPlus, Zap } from 'lucide-react';
import {
  OWNER_EMAIL,
  getCmsPermissions,
  revokeTeamRole,
  upsertTeamRole,
  useCmsGateway,
} from '../../engine/cmsSyncGateway';
import { tr } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { CmsTeamRole } from '../../types/cms';
import { getShellTokens } from '../layout/themeTokens';
import { ShopifyBridgePanel } from '../saas/ShopifyBridgeDrawer';

export const SettingsPanel: React.FC = () => {
  const { state, dispatch, exportJsonString, importJsonString } = useBuilderStore();
  const cms = useCmsGateway();
  const locale = state.locale;
  const bn = locale === 'bn';
  const t = getShellTokens(state.osVisualMode);
  const perms = getCmsPermissions(cms.role, cms.userEmail);

  const [storeName, setStoreName] = useState(state.settings.storeName);
  const [primaryDomain, setPrimaryDomain] = useState(state.settings.primaryDomain);
  const [supportEmail, setSupportEmail] = useState(state.settings.supportEmail);
  const [dhakaHubAddress, setDhakaHubAddress] = useState(state.settings.dhakaHubAddress);
  const [importDraft, setImportDraft] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<CmsTeamRole>('editor');
  const [roleBusy, setRoleBusy] = useState(false);
  const [roleError, setRoleError] = useState<string | null>(null);

  const handleInviteRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || roleBusy) return;
    setRoleBusy(true);
    setRoleError(null);
    const res = await upsertTeamRole({
      email: inviteEmail.trim(),
      displayName: inviteName.trim() || undefined,
      role: inviteRole,
      active: true,
    });
    setRoleBusy(false);
    if (!res.ok) {
      setRoleError(res.error || 'Could not update role');
      return;
    }
    setInviteEmail('');
    setInviteName('');
    dispatch({
      type: 'SET_TOAST',
      payload: bn ? 'টিম রোল আপডেট হয়েছে' : 'Team role saved',
    });
  };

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

      {/* Team Roles & Lifetime Cloud Sync */}
      <div className={`p-5 rounded-lg border ${t.border} ${t.surfaceBg} space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400/90" />
            <div>
              <div className={`text-xs font-bold ${t.textPrimary}`}>
                {bn ? 'টিম রোল ও লাইফটাইম ক্লাউড সিঙ্ক' : 'Team Roles & Lifetime Cloud Sync'}
              </div>
              <div className="text-[11px] font-mono text-zinc-400">
                {cms.userEmail
                  ? `${cms.userEmail} · ${String(cms.role || 'viewer').toUpperCase()}`
                  : bn
                    ? 'Google সাইন-ইন অনুপস্থিত · লোকাল IndexedDB মোড'
                    : 'Not signed in with Google · Local IndexedDB Mode'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-mono">
            <span className="text-zinc-400">
              {cms.syncState === 'synced'
                ? 'Synced'
                : cms.syncState === 'syncing'
                  ? 'Syncing'
                  : 'Local'}{' '}
              · {Object.values(cms.revisionsByKey).reduce((s, arr) => s + arr.length, 0)} rev
            </span>
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_AUTH_MODAL_OPEN', payload: true })}
              className="h-8 px-3 rounded-md bg-[#0d0d16] hover:bg-white/[0.08] border border-white/[0.12] text-zinc-100 text-xs font-medium cursor-pointer"
            >
              {cms.userEmail ? (bn ? 'অ্যাকাউন্ট' : 'Google Account') : bn ? 'Google সাইন-ইন' : 'Google Sign-In'}
            </button>
          </div>
        </div>

        <form onSubmit={handleInviteRole} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
          <input
            type="email"
            required
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="teammate@domain.com"
            className={`h-9 px-3 rounded border font-mono ${t.inputBg}`}
          />
          <input
            type="text"
            value={inviteName}
            onChange={(e) => setInviteName(e.target.value)}
            placeholder={bn ? 'নাম (ঐচ্ছিক)' : 'Name (optional)'}
            className={`h-9 px-3 rounded border ${t.inputBg}`}
          />
          <select
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value as CmsTeamRole)}
            className={`h-9 px-2.5 rounded border ${t.inputBg}`}
          >
            <option value="admin">admin</option>
            <option value="editor">editor</option>
            <option value="fulfillment">fulfillment</option>
            <option value="viewer">viewer</option>
          </select>
          <button
            type="submit"
            disabled={roleBusy || (!perms.canAdmin && Boolean(cms.userEmail))}
            className={`h-9 px-3.5 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 ${t.primaryBtn}`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{bn ? 'রোল যুক্ত করুন' : 'Invite / Set Role'}</span>
          </button>
        </form>

        {roleError && <div className="text-xs font-mono text-[#e11d48]">{roleError}</div>}

        <div className="border border-white/[0.08] rounded-lg overflow-hidden divide-y divide-white/[0.06] text-xs">
          <div className="px-3.5 py-2.5 bg-[#06060b] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-mono text-zinc-100 truncate">{OWNER_EMAIL}</div>
              <div className="text-[11px] text-zinc-500">Primary Workspace Owner</div>
            </div>
            <div className="flex items-center gap-3 font-mono text-[11px] shrink-0">
              <span className="text-zinc-300">owner</span>
              <span className="text-emerald-400">Active</span>
            </div>
          </div>

          {cms.teamRoles
            .filter((r) => r.email !== OWNER_EMAIL)
            .map((member) => (
              <div
                key={member.id}
                className="px-3.5 py-2.5 bg-[#08080e] hover:bg-[#0d0d16] transition-colors flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-mono text-zinc-100 truncate">{member.email}</div>
                  <div className="text-[11px] text-zinc-500 truncate">
                    {member.displayName} · {member.active ? 'Active' : 'Revoked'}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={member.role}
                    onChange={(e) =>
                      void upsertTeamRole({
                        email: member.email,
                        displayName: member.displayName,
                        role: e.target.value as CmsTeamRole,
                        active: member.active,
                      })
                    }
                    className="h-7 px-2 rounded bg-[#06060b] border border-white/[0.10] text-[11px] font-mono text-zinc-200 outline-none"
                  >
                    <option value="admin">admin</option>
                    <option value="editor">editor</option>
                    <option value="fulfillment">fulfillment</option>
                    <option value="viewer">viewer</option>
                  </select>
                  {member.active ? (
                    <button
                      type="button"
                      onClick={() => void revokeTeamRole(member.email)}
                      className="h-7 px-2.5 rounded bg-[#06060b] border border-white/[0.10] text-[11px] text-zinc-400 hover:text-[#e11d48] cursor-pointer"
                    >
                      Revoke
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        void upsertTeamRole({
                          email: member.email,
                          displayName: member.displayName,
                          role: member.role,
                          active: true,
                        })
                      }
                      className="h-7 px-2.5 rounded bg-[#06060b] border border-white/[0.10] text-[11px] text-emerald-400 hover:text-emerald-300 cursor-pointer"
                    >
                      Restore
                    </button>
                  )}
                </div>
              </div>
            ))}
        </div>
      </div>

      {/* Shopify Admin GraphQL & Headless Storefront Bridge */}
      <ShopifyBridgePanel />
    </div>
  );
};
