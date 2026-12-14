import {
  DopamineHandfilmPayload,
  DopamineVaultAsset,
  DriveVaultItem,
  LinkedDriveAccount,
  PRIMARY_DRIVE_ACCOUNT,
  SyncLogEntry,
} from '../types/mediaVault';
import { getDriveAccessToken, getVaultBearerToken } from './driveVaultAuth';
import { fetchDriveFiles } from './mediaVaultApi';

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
    if (!res.ok) {
      throw new Error(`Apps Script adapter returned HTTP ${res.status}`);
    }
    const payload = await res.json();
    const rawFiles: unknown[] = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.files)
        ? payload.files
        : [];
    const assets: DopamineVaultAsset[] = rawFiles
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
              `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`
          ),
          modifiedAt: String(raw.modifiedAt || raw.modifiedTime || new Date().toISOString()),
          stage: 'Raw in 5TB Drive',
          tags: [],
          targetOfferOrProject: '',
          revenueNote: '',
          startSec: 0,
          endSec: Math.min(30, durationSec || 30),
          clipLabel: 'Apps Script Ingest Cut',
        };
      });
    return {
      assets,
      durationMs: Math.round(performance.now() - t0),
      adapterUsed: 'Google Apps Script Web App',
    };
  }

  if (drive.adapterSource === 'drive_oauth') {
    if (!getVaultBearerToken() || !getDriveAccessToken()) {
      throw new Error('Unlock Server Vault & Sign in with Google Drive OAuth first.');
    }
    const listing = await fetchDriveFiles({
      folderId: drive.folderId || 'root',
      mimeFilter: 'video',
      bypassCache: true,
    });
    const assets = listing.files
      .filter((f) => !f.isFolder)
      .map((f) => mapDriveItemToDopamineAsset(f, drive));
    return {
      assets,
      durationMs: Math.round(performance.now() - t0),
      adapterUsed: 'Google Drive API v3',
    };
  }

  throw new Error('Sample mode drive refreshed locally.');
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

export async function fetchAppsScriptDriveFiles(opts: {
  endpointUrl: string;
  folderId?: string;
  pageToken?: string | null;
  q?: string;
}): Promise<{ folderId: string; nextPageToken: string | null; files: Array<DriveVaultItem & { directStreamUrl?: string }> }> {
  const endpoint = String(opts.endpointUrl || '').trim();
  if (!isValidAdapterHttpsUrl(endpoint)) {
    throw new Error('Apps Script URL must be a valid public https:// URL.');
  }
  const u = new URL(endpoint);
  if (opts.folderId && opts.folderId !== 'root') {
    u.searchParams.set('folderId', opts.folderId);
  }
  if (opts.pageToken) {
    u.searchParams.set('pageToken', opts.pageToken);
  }
  if (opts.q) {
    u.searchParams.set('q', opts.q);
  }
  u.searchParams.set('driveAccount', PRIMARY_DRIVE_ACCOUNT);

  const res = await fetch(u.toString(), { method: 'GET' });
  if (!res.ok) {
    throw new Error(`Apps Script endpoint returned HTTP ${res.status}`);
  }
  const payload = await res.json();
  const rawFiles: unknown[] = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.files)
      ? payload.files
      : Array.isArray(payload?.items)
        ? payload.items
        : [];

  const files: Array<DriveVaultItem & { directStreamUrl?: string }> = rawFiles
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((raw, idx) => {
      const id = String(raw.fileId || raw.id || `gas_${idx}`);
      const name = String(raw.fileName || raw.name || `Item_${idx + 1}`);
      const mimeType = String(raw.mimeType || 'application/octet-stream');
      const isFolder =
        Boolean(raw.isFolder) || mimeType === 'application/vnd.google-apps.folder';
      const isVideo = Boolean(raw.isVideo) || mimeType.startsWith('video/');
      const isImage = Boolean(raw.isImage) || mimeType.startsWith('image/');
      const isAudio = Boolean(raw.isAudio) || mimeType.startsWith('audio/');
      return {
        id,
        name,
        mimeType,
        size: Number(raw.sizeBytes ?? raw.size ?? 0),
        modifiedTime: String(raw.modifiedTime || raw.modifiedAt || ''),
        parents: Array.isArray(raw.parents) ? raw.parents.map(String) : [],
        thumbnailLink:
          typeof raw.thumbnailLink === 'string'
            ? raw.thumbnailLink
            : typeof raw.thumbnailUrl === 'string'
              ? raw.thumbnailUrl
              : undefined,
        webViewLink:
          typeof raw.webViewLink === 'string'
            ? raw.webViewLink
            : typeof raw.fallbackDriveUrl === 'string'
              ? raw.fallbackDriveUrl
              : undefined,
        directStreamUrl: typeof raw.streamUrl === 'string' ? raw.streamUrl : undefined,
        isFolder,
        isVideo,
        isImage,
        isAudio,
      };
    });

  return {
    folderId: opts.folderId || 'root',
    nextPageToken: typeof payload?.nextPageToken === 'string' ? payload.nextPageToken : null,
    files,
  };
}


