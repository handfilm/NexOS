import {
  DopamineHandfilmPayload,
  DopamineVaultAsset,
  DriveVaultItem,
  LinkedDriveAccount,
  PRIMARY_DRIVE_ACCOUNT,
  SyncLogEntry,
} from '../types/mediaVault';
import { getVaultBearerToken } from './driveVaultAuth';
import { formatSafeError } from '../utils/safeError';

export const MAX_ACTIVE_SYNC_LOGS = 150;

export function isValidAdapterHttpsUrl(rawUrl: string): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return false;
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'https:') return false;
    const h = u.hostname.toLowerCase();
    if (
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h === '0.0.0.0' ||
      h.endsWith('.local') ||
      h.startsWith('10.') ||
      h.startsWith('192.168.')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function rotateSyncLogs(
  logs: SyncLogEntry[],
  maxEntries: number = MAX_ACTIVE_SYNC_LOGS
): { activeLogs: SyncLogEntry[]; rotatedCount: number } {
  if (logs.length <= maxEntries) {
    return { activeLogs: logs, rotatedCount: 0 };
  }
  return {
    activeLogs: logs.slice(0, maxEntries),
    rotatedCount: logs.length - maxEntries,
  };
}

function escapeCsvCell(raw: unknown): string {
  const str = String(raw ?? '');
  // Neutralize spreadsheet formula triggers before quoting
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportSyncLogsToJson(logs: SyncLogEntry[]): void {
  const blob = new Blob([JSON.stringify(logs, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `dopamine-drive-sync-logs-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportSyncLogsToCsv(logs: SyncLogEntry[]): void {
  const headers = [
    'timestamp',
    'driveAccount',
    'driveId',
    'action',
    'status',
    'fileName',
    'sizeMB',
    'durationMs',
    'note',
  ];
  const rows = logs.map((l) =>
    [
      l.timestamp,
      l.driveAccount,
      l.driveId,
      l.action,
      l.status,
      l.fileName,
      l.sizeMB.toFixed(2),
      l.durationMs,
      l.note,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `dopamine-drive-sync-logs-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function mapDriveItemToDopamineAsset(
  item: DriveVaultItem,
  drive: LinkedDriveAccount
): DopamineVaultAsset {
  const durationMillis = Number(item.videoMediaMetadata?.durationMillis || 0);
  const durationSec = durationMillis > 0 ? Math.round((durationMillis / 1000) * 10) / 10 : 60;
  const slug = item.name.replace(/[^a-zA-Z0-9._-]+/g, '_');

  return {
    fileId: item.id,
    fileName: item.name,
    mimeType: item.mimeType || 'video/mp4',
    sizeBytes: Number(item.size || 0),
    durationSec,
    width: item.videoMediaMetadata?.width,
    height: item.videoMediaMetadata?.height,
    driveId: drive.driveId,
    driveAccount: drive.driveAccount || PRIMARY_DRIVE_ACCOUNT,
    folderPath: `/${drive.folderId}`,
    streamUrl: `https://xvideos-r2.handsandhead.com/${drive.driveId.toLowerCase()}/${encodeURIComponent(slug)}`,
    fallbackDriveUrl:
      item.webViewLink || `https://drive.google.com/file/d/${encodeURIComponent(item.id)}/view`,
    modifiedAt: item.modifiedTime || new Date().toISOString(),
    stage: 'Raw in 5TB Drive',
    tags: [],
    targetOfferOrProject: '',
    revenueNote: '',
    startSec: 0,
    endSec: Math.min(30, durationSec),
    clipLabel: 'Opening Harvest Cut',
  };
}

export async function syncLinkedDriveViaAdapter(drive: LinkedDriveAccount): Promise<{
  assets: DopamineVaultAsset[];
  durationMs: number;
  adapterUsed: string;
}> {
  const t0 = performance.now();

  if (drive.adapterSource === 'apps_script') {
    const endpoint = String(drive.endpointUrl || '').trim();
    if (!isValidAdapterHttpsUrl(endpoint)) {
      throw new Error('Apps Script Web App URL must be a valid public https:// URL.');
    }
    const u = new URL(endpoint);
    if (drive.folderId && drive.folderId !== 'root') {
      u.searchParams.set('folderId', drive.folderId);
    }
    u.searchParams.set('driveId', drive.driveId);
    u.searchParams.set('driveAccount', drive.driveAccount);

    const res = await fetch(u.toString(), { method: 'GET' });
    const rawText = await res.text().catch(() => '');
    let payload: Record<string, unknown> | unknown[] | null = null;
    try {
      payload = rawText.trim() ? JSON.parse(rawText) : null;
    } catch {
      payload = null;
    }
    const obj =
      payload && typeof payload === 'object' && !Array.isArray(payload)
        ? (payload as Record<string, unknown>)
        : null;
    if (!res.ok) {
      throw new Error(
        formatSafeError(obj?.error ?? obj?.message ?? rawText, `Apps Script adapter returned HTTP ${res.status}`)
      );
    }
    if (obj && obj.ok === false) {
      throw new Error(formatSafeError(obj.error ?? obj.message ?? obj, 'Apps Script returned ok: false'));
    }
    const rawFolders: unknown[] = obj && Array.isArray(obj.folders) ? obj.folders : [];
    const rawFiles: unknown[] = Array.isArray(payload)
      ? payload
      : [
          ...(obj && Array.isArray(obj.items) ? obj.items : []),
          ...(obj && Array.isArray(obj.files) ? obj.files : []),
        ];
    const seenIds = new Set<string>();
    const assets: DopamineVaultAsset[] = [...rawFolders, ...rawFiles]
      .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
      .map((raw, idx) => {
        const fileId = String(raw.fileId || raw.id || `gas_${drive.driveId}_${idx}`);
        const fileName = String(raw.fileName || raw.name || `Clip_${idx + 1}.mp4`);
        const sizeBytes = Number(raw.sizeBytes || raw.size || 0);
        const durationSec = Number(raw.durationSec || 60);
        return {
          fileId,
          fileName,
          mimeType: String(raw.mimeType || 'video/mp4'),
          sizeBytes,
          durationSec,
          width: raw.width ? Number(raw.width) : undefined,
          height: raw.height ? Number(raw.height) : undefined,
          driveId: drive.driveId,
          driveAccount: drive.driveAccount,
          folderPath: String(raw.folderPath || `/${drive.folderId}`),
          streamUrl: String(
            raw.streamUrl ||
              `https://xvideos-r2.handsandhead.com/${drive.driveId.toLowerCase()}/${encodeURIComponent(fileName)}`
          ),
          fallbackDriveUrl: String(
            raw.fallbackDriveUrl ||
              raw.webViewLink ||
              raw.url ||
              raw.viewUrl ||
              `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`
          ),
          modifiedAt: String(raw.modifiedAt || raw.modifiedTime || raw.updatedAt || new Date().toISOString()),
          stage: 'Raw in 5TB Drive' as const,
          tags: [],
          targetOfferOrProject: '',
          revenueNote: '',
          startSec: 0,
          endSec: Math.min(30, durationSec || 30),
          clipLabel: 'Apps Script Ingest Cut',
        };
      })
      .filter((asset) => {
        if (seenIds.has(asset.fileId)) return false;
        seenIds.add(asset.fileId);
        return true;
      });
    return {
      assets,
      durationMs: Math.round(performance.now() - t0),
      adapterUsed: 'Google Apps Script Web App',
    };
  }

  throw new Error('Use Google Apps Script Web App URL to sync real Drive files.');
}

export function buildDopamineHandfilmPayload(
  asset: DopamineVaultAsset,
  targetModule: DopamineHandfilmPayload['targetModule']
): DopamineHandfilmPayload {
  const startSec = Math.max(0, Number(asset.startSec || 0));
  const endSec = Math.max(startSec + 0.5, Number(asset.endSec || asset.durationSec || 15));
  const durationSec = Number((endSec - startSec).toFixed(2));

  return {
    handoffVersion: '1.0',
    handoffId: `hf-${Date.now().toString(36)}-${asset.fileId.slice(0, 6)}`,
    createdAt: new Date().toISOString(),
    targetModule,
    source: {
      driveAccount: asset.driveAccount || PRIMARY_DRIVE_ACCOUNT,
      driveId: asset.driveId,
      fileId: asset.fileId,
      fileName: asset.fileName,
      streamUrl: asset.streamUrl,
      fallbackDriveUrl: asset.fallbackDriveUrl,
      sizeBytes: asset.sizeBytes,
    },
    clip: {
      startSec: Number(startSec.toFixed(2)),
      endSec: Number(endSec.toFixed(2)),
      durationSec,
      label: asset.clipLabel || asset.fileName,
    },
    monetize: {
      stage: asset.stage,
      tags: asset.tags,
      targetOfferOrProject: asset.targetOfferOrProject || 'Unassigned Offer',
      revenueNote: asset.revenueNote || '',
    },
  };
}

export const SUBDOMAIN_ENGINE_HOSTS: ReadonlyArray<{
  mode: import('../types/mediaVault').SubdomainMode;
  host: string;
  shortLabel: string;
}> = [
  { mode: 'r2', host: 'xvideos-r2.handsandhead.com', shortLabel: 'xvideos-r2' },
  { mode: 'stream', host: 'stream.xvideos.handsandhead.com', shortLabel: 'stream' },
  { mode: 'xvideos', host: 'xvideos.handsandhead.com', shortLabel: 'xvideos' },
  { mode: 'vault', host: 'vault.xvideos.handsandhead.com', shortLabel: 'vault' },
  { mode: 'bridge', host: 'bridge.xvideos.handsandhead.com', shortLabel: 'bridge' },
  { mode: 'admin', host: 'admin.handsandhead.com', shortLabel: 'admin' },
  { mode: 'deeper', host: 'deeper.handsandhead.com', shortLabel: 'deeper' },
  { mode: 'lab', host: 'lab.handsandhead.com', shortLabel: 'lab' },
];

export interface PlaybackCandidate {
  mode: import('../types/mediaVault').SubdomainMode | 'drive_proxy' | 'fallback';
  host: string;
  url: string;
}

export function buildFailoverPlaybackChain(
  asset: DopamineVaultAsset,
  preferredMode: import('../types/mediaVault').SubdomainMode,
  engineHealth: Record<string, import('../types/mediaVault').EngineHealthStatus>,
  vaultUnlocked: boolean
): PlaybackCandidate[] {
  const isImage = asset.mediaKind === 'image' || asset.mimeType.startsWith('image/');
  if (isImage) {
    return [
      {
        mode: preferredMode,
        host: SUBDOMAIN_ENGINE_HOSTS.find((e) => e.mode === preferredMode)?.host || 'xvideos-r2.handsandhead.com',
        url: asset.thumbnailUrl || asset.streamUrl,
      },
    ];
  }

  let pathSuffix = `/${encodeURIComponent(asset.fileName)}`;
  try {
    if (asset.streamUrl.startsWith('http://') || asset.streamUrl.startsWith('https://')) {
      const parsed = new URL(asset.streamUrl);
      pathSuffix = `${parsed.pathname}${parsed.search}`;
    } else if (asset.streamUrl.startsWith('/')) {
      pathSuffix = asset.streamUrl;
    }
  } catch {}

  const candidates: PlaybackCandidate[] = [];

  if (vaultUnlocked && getVaultBearerToken()) {
    candidates.push({
      mode: 'drive_proxy',
      host: 'admin.handsandhead.com/api',
      url: `/api/media-vault/stream/${encodeURIComponent(asset.fileId)}`,
    });
  }

  const ordered = [...SUBDOMAIN_ENGINE_HOSTS].sort((a, b) => {
    if (a.mode === preferredMode) return -1;
    if (b.mode === preferredMode) return 1;
    const statusA = engineHealth[a.mode]?.status === 'online' ? 0 : 1;
    const statusB = engineHealth[b.mode]?.status === 'online' ? 0 : 1;
    return statusA - statusB;
  });

  for (const eng of ordered) {
    if (eng.mode === 'admin' || eng.mode === 'bridge') continue;
    const url = `https://${eng.host}${pathSuffix.startsWith('/') ? pathSuffix : `/${pathSuffix}`}`;
    if (!candidates.some((c) => c.url === url)) {
      candidates.push({ mode: eng.mode, host: eng.host, url });
    }
  }

  if (asset.fallbackDriveUrl) {
    candidates.push({
      mode: 'fallback',
      host: 'drive.google.com',
      url: asset.fallbackDriveUrl,
    });
  }

  return candidates;
}

export async function pingSubdomainEngines(
  modes?: import('../types/mediaVault').SubdomainMode[],
  customHosts?: string[]
): Promise<import('../types/mediaVault').EngineHealthStatus[]> {
  try {
    const res = await fetch('/api/media-vault/engines/ping', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(modes ? { modes } : {}),
        ...(customHosts && customHosts.length > 0 ? { hosts: customHosts } : {}),
      }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as {
      ok?: boolean;
      engines?: import('../types/mediaVault').EngineHealthStatus[];
    };
    if (Array.isArray(data?.engines)) {
      return data.engines;
    }
  } catch {}

  return SUBDOMAIN_ENGINE_HOSTS.map((e) => ({
    mode: e.mode,
    host: e.host,
    status: 'fallback',
    latencyMs: null,
    acceptRanges: false,
    frameBlocked: true,
    checkedAt: new Date().toISOString(),
  }));
}

export function isValidHandsAndHeadHost(host: string): boolean {
  const clean = String(host || '').trim().toLowerCase();
  return /^(?:[a-z0-9-]{1,63}\.)+handsandhead\.com$/.test(clean) || clean === 'handsandhead.com';
}

export const DEFAULT_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbz1R35siUfAXz4MJoNOU0jwUoR46PJg5ueY_gRo90rQ91sMFGwI9OXQB8sv_HlZ3tDH/exec';

function inferFallbackMime(name: string): string {
  const lower = String(name || '').toLowerCase();
  if (/\.(mp4|m4v|mkv|mov|webm|avi|wmv|flv|ts|3gp)$/.test(lower)) return 'video/mp4';
  if (/\.(jpg|jpeg|png|webp|gif|bmp|avif|heic|svg)$/.test(lower)) return 'image/jpeg';
  if (/\.(mp3|wav|aac|m4a|flac|ogg|opus)$/.test(lower)) return 'audio/mpeg';
  return 'application/octet-stream';
}

function mapRawAppsScriptEntry(
  raw: Record<string, unknown>,
  idx: number,
  forceFolder = false
): DriveVaultItem & { directStreamUrl?: string } {
  const id = String(raw.fileId || raw.id || `gas_${idx}`);
  const name = String(raw.fileName || raw.name || raw.title || `Item_${idx + 1}`);
  const rawMime = raw.mimeType || raw.mime || raw.type;
  const mimeType = forceFolder
    ? 'application/vnd.google-apps.folder'
    : typeof rawMime === 'string' && rawMime.includes('/')
      ? rawMime
      : inferFallbackMime(name);
  const isFolder =
    forceFolder ||
    Boolean(raw.isFolder) ||
    raw.type === 'folder' ||
    raw.kind === 'folder' ||
    mimeType === 'application/vnd.google-apps.folder';
  const isVideo =
    !isFolder && (Boolean(raw.isVideo) || raw.kind === 'video' || mimeType.startsWith('video/'));
  const isImage =
    !isFolder && (Boolean(raw.isImage) || raw.kind === 'image' || mimeType.startsWith('image/'));
  const isAudio =
    !isFolder && (Boolean(raw.isAudio) || raw.kind === 'audio' || mimeType.startsWith('audio/'));

  const explicitThumb =
    typeof raw.thumbnailLink === 'string' && raw.thumbnailLink
      ? raw.thumbnailLink
      : typeof raw.thumbnailUrl === 'string' && raw.thumbnailUrl
        ? raw.thumbnailUrl
        : typeof raw.thumbnail === 'string' && raw.thumbnail
          ? raw.thumbnail
          : undefined;

  const fallbackDriveThumb =
    !isFolder && (isVideo || isImage) && id && !id.startsWith('gas_')
      ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w1200`
      : undefined;

  const explicitStream =
    typeof raw.streamUrl === 'string' && raw.streamUrl
      ? raw.streamUrl
      : typeof raw.directUrl === 'string' && raw.directUrl
        ? raw.directUrl
        : typeof raw.downloadUrl === 'string' && raw.downloadUrl
          ? raw.downloadUrl
          : typeof raw.webContentLink === 'string' && raw.webContentLink
            ? raw.webContentLink
            : typeof raw.contentUrl === 'string' && raw.contentUrl
              ? raw.contentUrl
              : undefined;

  const webViewLink =
    typeof raw.webViewLink === 'string' && raw.webViewLink
      ? raw.webViewLink
      : typeof raw.fallbackDriveUrl === 'string' && raw.fallbackDriveUrl
        ? raw.fallbackDriveUrl
        : typeof raw.url === 'string' && raw.url
          ? raw.url
          : typeof raw.viewUrl === 'string' && raw.viewUrl
            ? raw.viewUrl
            : !isFolder && id && !id.startsWith('gas_')
              ? `https://drive.google.com/file/d/${encodeURIComponent(id)}/view`
              : undefined;

  const durationMillis =
    raw.durationMillis !== undefined
      ? Number(raw.durationMillis)
      : raw.durationSec !== undefined
        ? Number(raw.durationSec) * 1000
        : undefined;

  return {
    id,
    name,
    mimeType,
    size: Number(raw.sizeBytes ?? raw.size ?? raw.bytes ?? 0),
    modifiedTime: String(raw.modifiedTime || raw.modifiedAt || raw.updatedAt || ''),
    parents: Array.isArray(raw.parents) ? raw.parents.map(String) : [],
    thumbnailLink: explicitThumb || fallbackDriveThumb,
    webViewLink,
    directStreamUrl:
      explicitStream ||
      (isImage && !id.startsWith('gas_')
        ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w1600`
        : isVideo && !id.startsWith('gas_')
          ? `https://drive.google.com/uc?export=download&id=${encodeURIComponent(id)}`
          : undefined),
    videoMediaMetadata:
      durationMillis || raw.width || raw.height
        ? {
            durationMillis: durationMillis ? String(Math.round(durationMillis)) : undefined,
            width: raw.width ? Number(raw.width) : undefined,
            height: raw.height ? Number(raw.height) : undefined,
          }
        : undefined,
    isFolder,
    isVideo,
    isImage,
    isAudio,
  };
}

export interface AppsScriptFetchResult {
  folderId: string;
  nextPageToken: string | null;
  files: Array<DriveVaultItem & { directStreamUrl?: string }>;
  diagnostics?: {
    httpStatus?: number;
    finalHost?: string;
    rawKeys?: string[];
    itemCount?: number;
  };
}

export class AppsScriptDiagnosticError extends Error {
  authRequired: boolean;
  diagnostics?: AppsScriptFetchResult['diagnostics'];
  constructor(
    message: string,
    opts?: { authRequired?: boolean; diagnostics?: AppsScriptFetchResult['diagnostics'] }
  ) {
    super(message);
    this.name = 'AppsScriptDiagnosticError';
    this.authRequired = Boolean(opts?.authRequired);
    this.diagnostics = opts?.diagnostics;
  }
}

function collectArrayFields(obj: Record<string, unknown> | null, keys: string[]): unknown[] {
  if (!obj) return [];
  const out: unknown[] = [];
  for (const key of keys) {
    if (Array.isArray(obj[key])) {
      out.push(...(obj[key] as unknown[]));
    }
  }
  return out;
}

export async function fetchAppsScriptDriveFiles(opts: {
  endpointUrl: string;
  folderId?: string;
  key?: string;
  pageToken?: string | null;
  q?: string;
}): Promise<AppsScriptFetchResult> {
  const endpoint = String(opts.endpointUrl || '').trim();
  if (!isValidAdapterHttpsUrl(endpoint)) {
    throw new AppsScriptDiagnosticError('Apps Script URL must be a valid public https:// URL.');
  }

  // Prefer server proxy fetch when a real server Vault session is active (handles 302 redirects & login diagnostics).
  // Skip proxy if running on a local-only session token, and fall back to direct browser fetch if proxy is unavailable.
  const vaultToken = getVaultBearerToken();
  if (vaultToken && !vaultToken.startsWith('local_')) {
    try {
      const { vaultFetch } = await import('./driveVaultAuth');
      const proxyRes = await vaultFetch('/api/media-vault/apps-script/files', {
        method: 'POST',
        body: JSON.stringify({
          endpointUrl: endpoint,
          folderId: opts.folderId || 'root',
          key: opts.key?.trim() || undefined,
          pageToken: opts.pageToken || undefined,
          q: opts.q?.trim() || undefined,
        }),
      });
      const data = await proxyRes.json().catch(() => null);
      if (proxyRes.ok && data?.ok) {
        const proxyItems = Array.isArray(data.files)
          ? data.files
          : Array.isArray(data.items)
            ? data.items
            : [];
        return {
          folderId: String(data.folderId || opts.folderId || 'root'),
          nextPageToken: typeof data.nextPageToken === 'string' ? data.nextPageToken : null,
          files: proxyItems,
          diagnostics: data.diagnostics,
        };
      }
      if (data?.authRequired) {
        throw new AppsScriptDiagnosticError(
          formatSafeError(
            data?.error ?? data?.message,
            'Apps Script requires Web App access ("Anyone") or ?key= parameter.'
          ),
          {
            authRequired: true,
            diagnostics: data?.diagnostics,
          }
        );
      }
      if (proxyRes.status === 400 && data && data.ok === false) {
        throw new AppsScriptDiagnosticError(
          formatSafeError(data?.error ?? data?.message ?? data, `Apps Script returned HTTP ${proxyRes.status}.`),
          { diagnostics: data?.diagnostics }
        );
      }
      // For 401/404/502 proxy issues, fall through to direct CORS-enabled Apps Script fetch below
    } catch (proxyErr: unknown) {
      if (proxyErr instanceof AppsScriptDiagnosticError) {
        throw proxyErr;
      }
      // Fall through cleanly to direct browser fetch
    }
  }

  const u = new URL(endpoint);
  if (opts.folderId && opts.folderId !== 'root') {
    u.searchParams.set('folderId', opts.folderId);
  }
  if (opts.key && opts.key.trim()) {
    u.searchParams.set('key', opts.key.trim());
  }
  if (opts.pageToken) {
    u.searchParams.set('pageToken', opts.pageToken);
  }
  if (opts.q) {
    u.searchParams.set('q', opts.q);
  }

  let res: Response;
  try {
    res = await fetch(u.toString(), { method: 'GET' });
  } catch (err: unknown) {
    throw new AppsScriptDiagnosticError(
      formatSafeError(err, 'Unable to reach Apps Script endpoint.')
    );
  }

  const rawText = await res.text().catch(() => '');
  const trimmed = rawText.trim();

  if (!res.ok) {
    let parsedErr: unknown = null;
    if (trimmed && !trimmed.startsWith('<')) {
      try {
        parsedErr = JSON.parse(trimmed);
      } catch {
        parsedErr = trimmed;
      }
    }
    throw new AppsScriptDiagnosticError(
      formatSafeError(parsedErr, `Apps Script endpoint returned HTTP ${res.status}`)
    );
  }

  if (!trimmed) {
    return { folderId: opts.folderId || 'root', nextPageToken: null, files: [] };
  }
  if (trimmed.startsWith('<')) {
    throw new AppsScriptDiagnosticError(
      'Apps Script returned a Google login/HTML page instead of JSON. Enter the ?key= parameter or set Web App access to "Anyone".',
      { authRequired: true }
    );
  }

  let payload: unknown;
  try {
    payload = JSON.parse(trimmed);
  } catch {
    throw new AppsScriptDiagnosticError('Apps Script response is not valid JSON.');
  }

  const obj =
    payload && typeof payload === 'object' && !Array.isArray(payload)
      ? (payload as Record<string, unknown>)
      : null;

  if (
    obj &&
    (obj.ok === false ||
      (obj.error !== undefined &&
        obj.error !== null &&
        !Array.isArray(obj.items) &&
        !Array.isArray(obj.files)))
  ) {
    throw new AppsScriptDiagnosticError(
      formatSafeError(obj.error ?? obj.message ?? obj, 'Apps Script returned an error.')
    );
  }

  const nested =
    obj && obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)
      ? (obj.data as Record<string, unknown>)
      : obj && obj.result && typeof obj.result === 'object' && !Array.isArray(obj.result)
        ? (obj.result as Record<string, unknown>)
        : null;

  const rawFolders: unknown[] = [
    ...collectArrayFields(obj, ['folders', 'directories', 'subfolders']),
    ...collectArrayFields(nested, ['folders', 'directories', 'subfolders']),
  ];
  const rawFiles: unknown[] = Array.isArray(payload)
    ? payload
    : [
        ...collectArrayFields(obj, ['items', 'files', 'entries', 'children', 'records', 'rows']),
        ...collectArrayFields(nested, ['items', 'files', 'entries', 'children', 'records', 'rows']),
        ...(obj && Array.isArray(obj.data) ? obj.data : []),
        ...(obj && Array.isArray(obj.result) ? obj.result : []),
      ];

  const mappedFolders = rawFolders
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((raw, idx) => mapRawAppsScriptEntry(raw, idx, true));

  const mappedFiles = rawFiles
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((raw, idx) => mapRawAppsScriptEntry(raw, idx + mappedFolders.length, false));

  const combined = [...mappedFolders];
  const seen = new Set(mappedFolders.map((f) => f.id));
  for (const f of mappedFiles) {
    if (!seen.has(f.id)) {
      seen.add(f.id);
      combined.push(f);
    }
  }

  const query = (opts.q || '').trim().toLowerCase();
  const searched = query
    ? combined.filter((item) => item.name.toLowerCase().includes(query))
    : combined;

  return {
    folderId: opts.folderId || 'root',
    nextPageToken:
      obj && typeof obj.nextPageToken === 'string'
        ? obj.nextPageToken
        : nested && typeof nested.nextPageToken === 'string'
          ? nested.nextPageToken
          : null,
    files: searched,
  };
}



