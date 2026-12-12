import { ProSyncSnapshotPayload } from '../types/platform';

/**
 * Pro Data Sync Engine (↻ SYNCED)
 * Combines localStorage + IndexedDB mirror + BroadcastChannel / storage event
 * for live multi-tab synchronization and portable JSON workspace/theme pack export.
 */

export const PRO_SYNC_STORAGE_KEY = 'hh_saas_os_pro_sync_v3';
export const PRO_SYNC_CHANNEL_NAME = 'hh_saas_os_sync_channel';
const IDB_NAME = 'hh_saas_os_db';
const IDB_STORE = 'snapshots';

function openProSyncIdb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function writeProSyncSnapshotToIdb(
  tenantId: string,
  payload: unknown
): Promise<boolean> {
  const db = await openProSyncIdb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put({
        id: `tenant_${tenantId}`,
        updatedAt: new Date().toISOString(),
        payload,
      });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function readProSyncSnapshotFromIdb(
  tenantId: string
): Promise<{ updatedAt: string; payload: unknown } | null> {
  const db = await openProSyncIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(`tenant_${tenantId}`);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function broadcastProSyncPing(tenantId: string, reason: string): void {
  if (typeof window === 'undefined') return;
  try {
    if ('BroadcastChannel' in window) {
      const bc = new BroadcastChannel(PRO_SYNC_CHANNEL_NAME);
      bc.postMessage({ tenantId, reason, ts: Date.now() });
      bc.close();
    }
  } catch {
    // Ignore channel restrictions
  }
}

export function downloadJsonArtifact(filename: string, data: unknown): void {
  if (typeof document === 'undefined') return;
  const text = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function buildPortableBundlePayload(
  payload: ProSyncSnapshotPayload
): string {
  return JSON.stringify(payload, null, 2);
}
