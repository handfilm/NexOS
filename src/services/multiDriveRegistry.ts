import {
  DriveAccountEntry,
  DriveAccountRuntimeStatus,
  DriveVaultItem,
  EngineHealthStatus,
  MonetizeTag,
  PRIMARY_DRIVE_ACCOUNT,
  SubdomainMode,
  VaultClipMetaDelta,
} from '../types/mediaVault';
import {
  AppsScriptDiagnosticError,
  DEFAULT_APPS_SCRIPT_URL,
  SUBDOMAIN_ENGINE_HOSTS,
  fetchAppsScriptDriveFiles,
  isValidAdapterHttpsUrl,
} from './dopamineDriveAdapter';
import { getVaultBearerToken, vaultFetch } from './driveVaultAuth';
import { formatSafeError } from '../utils/safeError';

export const PRIMARY_ACCOUNT_ID = 'acct_handfilm_primary';
const ACCOUNTS_STORAGE_KEY = 'hh_vault_accounts_v2';
const SECRETS_SESSION_KEY = 'hh_vault_account_secrets_v2';
const CLIP_DELTAS_STORAGE_KEY = 'hh_vault_clip_deltas_v1';

export const MONETIZE_TAG_LIST: MonetizeTag[] = [
  'B2B Showcase',
  'Promo/Ad Clip',
  'Client/Partner Asset',
  'HANDFILM Edit',
  'Paid/Exclusive Vault',
];

export interface AccountSecrets {
  appsScriptKey?: string;
  oauthAccessToken?: string;
  oauthExpiresAtMs?: number;
}

export interface MultiVaultItem extends DriveVaultItem {
  directStreamUrl?: string;
  accountId: string;
  accountEmail: string;
  accountLabel: string;
  adapterMode: 'apps_script' | 'oauth_client' | 'local';
}

export interface PlaybackSourceCandidate {
  id: string;
  label: string;
  host: string;
  url: string;
  kind: 'subdomain' | 'oauth_proxy' | 'apps_script' | 'drive_fallback' | 'local';
}

export const DEFAULT_PRIMARY_ACCOUNT: DriveAccountEntry = {
  id: PRIMARY_ACCOUNT_ID,
  email: PRIMARY_DRIVE_ACCOUNT,
  label: 'Primary Studio',
  mode: 'apps_script',
  endpointUrl: DEFAULT_APPS_SCRIPT_URL,
  rootFolderId: 'root',
  isPrimary: true,
  createdAt: '2026-01-01T00:00:00.000Z',
};

export function loadDriveAccounts(): DriveAccountEntry[] {
  if (typeof window === 'undefined') return [DEFAULT_PRIMARY_ACCOUNT];
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (!raw) return [DEFAULT_PRIMARY_ACCOUNT];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [DEFAULT_PRIMARY_ACCOUNT];
    }
    const valid = parsed.filter(
      (a): a is DriveAccountEntry =>
        Boolean(a && typeof a === 'object' && typeof a.id === 'string' && typeof a.email === 'string')
    );
    const hasPrimary = valid.some((a) => a.id === PRIMARY_ACCOUNT_ID || a.isPrimary);
    const normalized = valid.map((a) =>
      a.id === PRIMARY_ACCOUNT_ID
        ? {
            ...DEFAULT_PRIMARY_ACCOUNT,
            ...a,
            id: PRIMARY_ACCOUNT_ID,
            email: a.email || PRIMARY_DRIVE_ACCOUNT,
            mode: 'apps_script' as const,
            endpointUrl:
              a.endpointUrl && isValidAdapterHttpsUrl(a.endpointUrl)
                ? a.endpointUrl
                : DEFAULT_APPS_SCRIPT_URL,
            isPrimary: true,
          }
        : a
    );
    return hasPrimary ? normalized : [DEFAULT_PRIMARY_ACCOUNT, ...normalized];
  } catch {
    return [DEFAULT_PRIMARY_ACCOUNT];
  }
}

export function saveDriveAccounts(accounts: DriveAccountEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
  } catch {}
}

export function loadAccountSecretsMap(): Record<string, AccountSecrets> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.sessionStorage.getItem(SECRETS_SESSION_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, AccountSecrets>) : {};
  } catch {
    return {};
  }
}

export function saveAccountSecretsMap(map: Record<string, AccountSecrets>): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SECRETS_SESSION_KEY, JSON.stringify(map));
  } catch {}
}

export function loadClipMetaDeltas(): Record<string, VaultClipMetaDelta> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(CLIP_DELTAS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, VaultClipMetaDelta>)
      : {};
  } catch {
    return {};
  }
}

export function saveClipMetaDeltas(map: Record<string, VaultClipMetaDelta>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CLIP_DELTAS_STORAGE_KEY, JSON.stringify(map));
  } catch {}
}

// ── Custom Google OAuth Client ID (Browser GIS Token Client — Zero Firebase Popup) ──

let gisScriptPromise: Promise<void> | null = null;

function ensureGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Browser required'));
  const w = window as unknown as {
    google?: { accounts?: { oauth2?: { initTokenClient?: unknown } } };
  };
  if (w.google?.accounts?.oauth2?.initTokenClient) {
    return Promise.resolve();
  }
  if (gisScriptPromise) return gisScriptPromise;
  gisScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Identity script')), {
        once: true,
      });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisScriptPromise = null;
      reject(new Error('Unable to load Google Identity Services (gsi/client).'));
    };
    document.head.appendChild(script);
  });
  return gisScriptPromise;
}

export async function authorizeCustomGoogleOAuthClient(opts: {
  clientId: string;
  loginHint?: string;
}): Promise<{ accessToken: string; expiresInSec: number }> {
  const clientId = opts.clientId.trim();
  if (!clientId || !clientId.includes('.apps.googleusercontent.com')) {
    throw new Error('Enter a valid Google OAuth Client ID (*.apps.googleusercontent.com).');
  }
  await ensureGoogleIdentityScript();
  const w = window as unknown as {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (cfg: {
            client_id: string;
            scope: string;
            hint?: string;
            callback: (resp: { access_token?: string; expires_in?: number; error?: string; error_description?: string }) => void;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }) => { requestAccessToken: (override?: { prompt?: string }) => void };
        };
      };
    };
  };
  const oauth2 = w.google?.accounts?.oauth2;
  if (!oauth2?.initTokenClient) {
    throw new Error('Google Identity Services OAuth2 client unavailable.');
  }
  return new Promise((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: 'https://www.googleapis.com/auth/drive.readonly',
      hint: opts.loginHint,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error_description || resp.error || 'Google OAuth consent cancelled.'));
          return;
        }
        resolve({
          accessToken: resp.access_token,
          expiresInSec: Number(resp.expires_in || 3500),
        });
      },
      error_callback: (err) => {
        reject(new Error(err?.message || err?.type || 'Google OAuth popup failed or closed.'));
      },
    });
    client.requestAccessToken({ prompt: '' });
  });
}

// ── Unified Account Folder Fetch & Parallel Multi-Account Search ──

export async function fetchAccountFiles(opts: {
  account: DriveAccountEntry;
  secrets?: AccountSecrets;
  folderId?: string;
  pageToken?: string | null;
  q?: string;
}): Promise<{
  folderId: string;
  nextPageToken: string | null;
  files: MultiVaultItem[];
  latencyMs: number;
}> {
  const t0 = performance.now();
  const folderId = opts.folderId || opts.account.rootFolderId || 'root';

  if (opts.account.mode === 'oauth_client') {
    const token = opts.secrets?.oauthAccessToken;
    const exp = opts.secrets?.oauthExpiresAtMs || 0;
    if (!token || (exp > 0 && Date.now() > exp)) {
      throw new AppsScriptDiagnosticError(
        `${opts.account.email} requires OAuth authorization.`,
        { authRequired: true }
      );
    }
    const params = new URLSearchParams({
      folderId,
      pageSize: '100',
      mimeFilter: 'all',
      orderBy: 'folder,modifiedTime desc',
    });
    if (opts.pageToken) params.set('pageToken', opts.pageToken);
    if (opts.q) params.set('q', opts.q);

    const res = await vaultFetch(`/api/media-vault/drive/files?${params.toString()}`, {
      headers: {
        'x-drive-access-token': token,
      },
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) {
      throw new AppsScriptDiagnosticError(
        data?.error || `Drive API returned HTTP ${res.status}.`,
        { authRequired: res.status === 401 || res.status === 403 }
      );
    }
    const rawFiles = Array.isArray(data.files) ? (data.files as DriveVaultItem[]) : [];
    const files: MultiVaultItem[] = rawFiles.map((f) => ({
      ...f,
      accountId: opts.account.id,
      accountEmail: opts.account.email,
      accountLabel: opts.account.label,
      adapterMode: 'oauth_client',
    }));
    return {
      folderId: String(data.folderId || folderId),
      nextPageToken: typeof data.nextPageToken === 'string' ? data.nextPageToken : null,
      files,
      latencyMs: Math.max(1, Math.round(performance.now() - t0)),
    };
  }

  // Apps Script /exec endpoint
  const endpointUrl = (opts.account.endpointUrl || '').trim();
  if (!isValidAdapterHttpsUrl(endpointUrl)) {
    throw new AppsScriptDiagnosticError(
      `Invalid Apps Script URL for ${opts.account.email}.`,
      { authRequired: false }
    );
  }
  const listing = await fetchAppsScriptDriveFiles({
    endpointUrl,
    folderId,
    key: opts.secrets?.appsScriptKey,
    pageToken: opts.pageToken,
    q: opts.q,
  });

  const files: MultiVaultItem[] = listing.files.map((f) => ({
    ...f,
    accountId: opts.account.id,
    accountEmail: opts.account.email,
    accountLabel: opts.account.label,
    adapterMode: 'apps_script',
  }));

  return {
    folderId: listing.folderId,
    nextPageToken: listing.nextPageToken,
    files,
    latencyMs: Math.max(1, Math.round(performance.now() - t0)),
  };
}

export async function fetchAllAccountsUnifiedFiles(opts: {
  accounts: DriveAccountEntry[];
  secretsMap: Record<string, AccountSecrets>;
  q?: string;
}): Promise<{
  files: MultiVaultItem[];
  statuses: Record<string, DriveAccountRuntimeStatus>;
}> {
  const statuses: Record<string, DriveAccountRuntimeStatus> = {};
  const results = await Promise.all(
    opts.accounts.map(async (account) => {
      const secrets = opts.secretsMap[account.id];
      try {
        const res = await fetchAccountFiles({
          account,
          secrets,
          folderId: account.rootFolderId || 'root',
          q: opts.q,
        });
        statuses[account.id] = {
          status: 'connected',
          itemCount: res.files.length,
          latencyMs: res.latencyMs,
          lastSyncAt: new Date().toISOString(),
        };
        return res.files;
      } catch (err: unknown) {
        const authRequired = err instanceof AppsScriptDiagnosticError && err.authRequired;
        statuses[account.id] = {
          status: authRequired ? 'auth_needed' : 'error',
          error: formatSafeError(err, 'Sync failed'),
          lastSyncAt: new Date().toISOString(),
        };
        return [] as MultiVaultItem[];
      }
    })
  );

  const merged = results.flat();
  return { files: merged, statuses };
}

// ── Stream URL Mapping Across *.handsandhead.com Engines + Drive Fallback ──

function slugifyFileName(name: string): string {
  return encodeURIComponent(String(name || 'media').replace(/\s+/g, '_'));
}

export async function resolvePlaybackSources(opts: {
  item: MultiVaultItem;
  preferredEngineHost: string;
  allEngineHosts: string[];
  engineHealth: Record<string, EngineHealthStatus>;
  secrets?: AccountSecrets;
}): Promise<PlaybackSourceCandidate[]> {
  const { item, preferredEngineHost, allEngineHosts, engineHealth, secrets } = opts;

  if (item.adapterMode === 'local' && item.directStreamUrl) {
    return [
      {
        id: 'local-blob',
        label: 'Local Disk',
        host: 'local',
        url: item.directStreamUrl,
        kind: 'local',
      },
    ];
  }

  if (item.isImage) {
    const thumb =
      item.directStreamUrl ||
      item.thumbnailLink ||
      (item.id && !item.id.startsWith('gas_')
        ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(item.id)}&sz=w1600`
        : '');
    return thumb
      ? [
          {
            id: 'image-direct',
            label: 'Image Plate',
            host: 'drive.google.com',
            url: thumb,
            kind: 'apps_script',
          },
        ]
      : [];
  }

  const candidates: PlaybackSourceCandidate[] = [];

  // 1. If account has a real OAuth token, issue a scoped 206 byte-range ticket first
  if (
    item.adapterMode === 'oauth_client' &&
    secrets?.oauthAccessToken &&
    getVaultBearerToken()
  ) {
    try {
      const res = await vaultFetch('/api/media-vault/auth/stream-ticket', {
        method: 'POST',
        headers: { 'x-drive-access-token': secrets.oauthAccessToken },
        body: JSON.stringify({ fileId: item.id }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok && data.streamUrl) {
        candidates.push({
          id: 'oauth-206-proxy',
          label: 'admin.handsandhead.com · 206 Range',
          host: 'admin.handsandhead.com',
          url: String(data.streamUrl),
          kind: 'oauth_proxy',
        });
      }
    } catch {
      // Fall through cleanly to subdomain / Drive stream URLs
    }
  }

  // 2. Map onto selected & healthy *.handsandhead.com subdomain video engines
  const fileSlug = slugifyFileName(item.name);
  const safeId = encodeURIComponent(item.id);
  const orderedHosts = Array.from(new Set([preferredEngineHost, ...allEngineHosts])).filter(Boolean);

  orderedHosts.sort((a, b) => {
    if (a === preferredEngineHost) return -1;
    if (b === preferredEngineHost) return 1;
    const aOnline = engineHealth[a]?.status === 'online' ? 0 : 1;
    const bOnline = engineHealth[b]?.status === 'online' ? 0 : 1;
    return aOnline - bOnline;
  });

  const onlineSubdomainCandidates: PlaybackSourceCandidate[] = [];
  const offlineSubdomainCandidates: PlaybackSourceCandidate[] = [];

  for (const host of orderedHosts) {
    if (host === 'bridge.xvideos.handsandhead.com' || host === 'admin.handsandhead.com') continue;
    const health = engineHealth[host];
    const isOnline = health?.status === 'online';
    const mappedUrl =
      host === 'xvideos-r2.handsandhead.com'
        ? `https://${host}/clips/${safeId}-${fileSlug}`
        : `https://${host}/stream/${safeId}/${fileSlug}`;
    const candidate: PlaybackSourceCandidate = {
      id: `sub-${host}`,
      label: isOnline ? host : `${host} (offline)`,
      host,
      url: mappedUrl,
      kind: 'subdomain',
    };
    if (isOnline) {
      onlineSubdomainCandidates.push(candidate);
    } else if (host === preferredEngineHost || host === 'xvideos-r2.handsandhead.com') {
      offlineSubdomainCandidates.push(candidate);
    }
  }

  candidates.push(...onlineSubdomainCandidates);

  // 3. Explicit Apps Script directStreamUrl (if distinct from generic drive download)
  if (item.directStreamUrl && !candidates.some((c) => c.url === item.directStreamUrl)) {
    candidates.push({
      id: 'apps-script-stream',
      label: 'Apps Script Stream',
      host: 'drive.google.com',
      url: item.directStreamUrl,
      kind: 'apps_script',
    });
  }

  // 4. Direct Google Drive fallback URL with confirm=t for large 1080p masters
  if (item.id && !item.id.startsWith('gas_')) {
    const driveConfirmUrl = `https://drive.google.com/uc?export=download&confirm=t&id=${encodeURIComponent(item.id)}`;
    if (!candidates.some((c) => c.url === driveConfirmUrl)) {
      candidates.push({
        id: 'drive-confirm-fallback',
        label: 'Google Drive Direct',
        host: 'drive.google.com',
        url: driveConfirmUrl,
        kind: 'drive_fallback',
      });
    }
  }

  // Keep mapped preferred subdomain URL available for manual retry even if probe reported offline
  for (const c of offlineSubdomainCandidates) {
    if (!candidates.some((existing) => existing.url === c.url)) {
      candidates.push(c);
    }
  }

  return candidates;
}

export function getDefaultEngineHosts(): Array<{ mode: SubdomainMode; host: string; shortLabel: string }> {
  return [
    { mode: 'r2', host: 'xvideos-r2.handsandhead.com', shortLabel: 'xvideos-r2' },
    { mode: 'xvideos', host: 'xvideos.handsandhead.com', shortLabel: 'xvideos' },
    { mode: 'admin', host: 'admin.handsandhead.com', shortLabel: 'admin' },
    { mode: 'stream', host: 'stream.xvideos.handsandhead.com', shortLabel: 'stream' },
    { mode: 'vault', host: 'vault.xvideos.handsandhead.com', shortLabel: 'vault' },
    { mode: 'bridge', host: 'bridge.xvideos.handsandhead.com', shortLabel: 'bridge' },
    { mode: 'deeper', host: 'deeper.handsandhead.com', shortLabel: 'deeper' },
    { mode: 'lab', host: 'lab.handsandhead.com', shortLabel: 'lab' },
  ];
}

export function getEngineHostList(): string[] {
  return SUBDOMAIN_ENGINE_HOSTS.map((e) => e.host);
}
