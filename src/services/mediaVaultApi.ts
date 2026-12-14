import {
  DopamineHandfilmPayload,
  DriveQuotaSummary,
  DriveVaultItem,
  HandfilmImportPayload,
  R2ManifestRecord,
  SharedDriveEntry,
} from '../types/mediaVault';
import { getVaultBearerToken, vaultFetch } from './driveVaultAuth';

export interface DriveListingResponse {
  folderId: string;
  nextPageToken: string | null;
  files: DriveVaultItem[];
  fromCache?: boolean;
}

export interface StreamTicketResponse {
  ticket: string;
  expiresAt: string;
  streamUrl: string;
  thumbnailUrl: string;
}

// In-memory LRU folder cache so 5 TB Drive navigation never re-queries unnecessarily
const folderListingCache = new Map<string, { data: DriveListingResponse; cachedAt: number }>();
const CACHE_TTL_MS = 60 * 1000;

export function clearDriveFolderCache(): void {
  folderListingCache.clear();
}

export async function fetchDriveAbout(): Promise<DriveQuotaSummary> {
  const res = await vaultFetch('/api/media-vault/drive/about');
  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Unable to load Google Drive quota.');
  }
  return data.quota as DriveQuotaSummary;
}

export async function fetchSharedDrives(): Promise<SharedDriveEntry[]> {
  const res = await vaultFetch('/api/media-vault/drive/drives');
  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Unable to load Shared Drives.');
  }
  return (data.drives || []) as SharedDriveEntry[];
}

export async function fetchDriveFiles(opts: {
  folderId: string;
  pageToken?: string | null;
  q?: string;
  mimeFilter?: string;
  orderBy?: string;
  bypassCache?: boolean;
}): Promise<DriveListingResponse> {
  const params = new URLSearchParams({
    folderId: opts.folderId || 'root',
    pageSize: '100',
    mimeFilter: opts.mimeFilter || 'all',
    orderBy: opts.orderBy || 'folder,modifiedTime desc',
  });
  if (opts.pageToken) params.set('pageToken', opts.pageToken);
  if (opts.q) params.set('q', opts.q);

  const cacheKey = params.toString();
  if (!opts.bypassCache) {
    const cached = folderListingCache.get(cacheKey);
    if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
      return { ...cached.data, fromCache: true };
    }
  }

  const res = await vaultFetch(`/api/media-vault/drive/files?${params.toString()}`);
  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Google Drive folder query failed.');
  }

  const normalized: DriveListingResponse = {
    folderId: String(data.folderId || opts.folderId),
    nextPageToken: data.nextPageToken || null,
    files: Array.isArray(data.files) ? (data.files as DriveVaultItem[]) : [],
  };

  if (folderListingCache.size > 80) {
    const oldestKey = folderListingCache.keys().next().value;
    if (oldestKey) folderListingCache.delete(oldestKey);
  }
  folderListingCache.set(cacheKey, { data: normalized, cachedAt: Date.now() });
  return normalized;
}

export async function createMediaStreamTicket(
  fileId: string,
  r2Key?: string
): Promise<StreamTicketResponse> {
  const res = await vaultFetch('/api/media-vault/auth/stream-ticket', {
    method: 'POST',
    body: JSON.stringify({ fileId, r2Key }),
  });
  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Failed to issue stream ticket.');
  }
  return {
    ticket: String(data.ticket),
    expiresAt: String(data.expiresAt),
    streamUrl: String(data.streamUrl),
    thumbnailUrl: String(data.thumbnailUrl),
  };
}

export async function createBrowseSessionTicket(): Promise<{
  ticket: string;
  expiresAt: string;
}> {
  const res = await vaultFetch('/api/media-vault/auth/browse-ticket', {
    method: 'POST',
    body: JSON.stringify({}),
  });
  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Failed to issue browse session ticket.');
  }
  return {
    ticket: String(data.ticket),
    expiresAt: String(data.expiresAt),
  };
}

export async function fetchR2Manifests(): Promise<{
  r2PublicBase: string;
  r2Configured: boolean;
  items: R2ManifestRecord[];
}> {
  const res = await vaultFetch('/api/media-vault/r2/manifests');
  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Failed to load R2 manifests.');
  }
  return {
    r2PublicBase: String(data.r2PublicBase || 'https://xvideos-r2.handsandhead.com'),
    r2Configured: Boolean(data.r2Configured),
    items: Array.isArray(data.items) ? (data.items as R2ManifestRecord[]) : [],
  };
}

export async function promoteDriveAssetToR2(input: {
  item: DriveVaultItem;
  inPointSec?: number;
  outPointSec?: number;
}): Promise<{ manifest: R2ManifestRecord; truncatedToEdgeCap: boolean }> {
  const durationMillis = Number(input.item.videoMediaMetadata?.durationMillis || 0);
  const durationSec = durationMillis > 0 ? durationMillis / 1000 : undefined;

  const res = await vaultFetch('/api/media-vault/r2/promote', {
    method: 'POST',
    body: JSON.stringify({
      fileId: input.item.id,
      fileName: input.item.name,
      mimeType: input.item.mimeType,
      bytes: input.item.size || 0,
      durationSec,
      width: input.item.videoMediaMetadata?.width,
      height: input.item.videoMediaMetadata?.height,
      inPointSec: input.inPointSec,
      outPointSec: input.outPointSec,
    }),
  });
  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Failed to promote asset to xvideos-r2.');
  }
  return {
    manifest: data.manifest as R2ManifestRecord,
    truncatedToEdgeCap: Boolean(data.truncatedToEdgeCap),
  };
}

export async function evictR2Manifest(fileId: string): Promise<void> {
  const res = await vaultFetch(`/api/media-vault/r2/manifests/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
  });
  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Failed to remove R2 hot cache entry.');
  }
}

export async function fetchHandfilmHandoffs(): Promise<HandfilmImportPayload[]> {
  const res = await vaultFetch('/api/media-vault/handfilm/handoffs');
  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Failed to load HANDFILM handoff queue.');
  }
  return Array.isArray(data.items) ? (data.items as HandfilmImportPayload[]) : [];
}

export async function fetchHandfilmHandoffById(handoffId: string): Promise<HandfilmImportPayload> {
  const res = await vaultFetch(`/api/media-vault/handfilm/handoffs/${encodeURIComponent(handoffId)}`);
  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Handoff payload not found.');
  }
  return data.item as HandfilmImportPayload;
}

export async function dispatchHandfilmImport<
  T extends HandfilmImportPayload | DopamineHandfilmPayload
>(
  payload: T
): Promise<{ handoff: T; deepLinkUrl: string; postMessageDelivered: boolean }> {
  let handoffRecord: T = payload;
  let deepLinkUrl = `https://bridge.xvideos.handsandhead.com/?handfilm_import=${encodeURIComponent(payload.handoffId)}&target=${encodeURIComponent(payload.targetModule)}`;

  if (getVaultBearerToken()) {
    const res = await vaultFetch('/api/media-vault/handfilm/dispatch', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data?.ok) {
      throw new Error(data?.error || 'HANDFILM dispatch failed.');
    }
    handoffRecord = data.handoff as T;
    deepLinkUrl = String(data.deepLinkUrl || deepLinkUrl);
  }

  let postMessageDelivered = false;
  if (typeof window !== 'undefined') {
    let openerOrigin = window.location.origin;
    try {
      if (document.referrer) {
        const refOrigin = new URL(document.referrer).origin;
        const refHost = new URL(document.referrer).hostname.toLowerCase();
        if (
          refHost === 'handsandhead.com' ||
          refHost.endsWith('.handsandhead.com') ||
          refOrigin === window.location.origin
        ) {
          openerOrigin = refOrigin;
        }
      }
    } catch {}

    const allowedTargetOrigin =
      window.location.hostname.endsWith('.handsandhead.com')
        ? `https://${window.location.hostname}`
        : window.location.origin;

    try {
      window.dispatchEvent(new CustomEvent('handfilm:import', { detail: handoffRecord }));
      if (window.opener && !window.opener.closed) {
        window.opener.postMessage(handoffRecord, openerOrigin);
        postMessageDelivered = true;
      }
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(handoffRecord, allowedTargetOrigin);
        postMessageDelivered = true;
      }
    } catch {
      // Non-fatal if cross-origin opener restricts postMessage
    }
  }

  return {
    handoff: handoffRecord,
    deepLinkUrl,
    postMessageDelivered,
  };
}
