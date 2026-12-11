import {
  AuditLogEntry,
  CockpitPersistedSnapshot,
  StorageTelemetry,
} from './types';

export const COMMERCE_STORAGE_SCHEMA_VERSION = 1;
export const COMMERCE_STORAGE_DB_NAME = 'nexos_cockpit_os_v1';

export const STORAGE_BOUNDARY_NOTICE =
  'Client-side IndexedDB persistence layer (isolated behind CommerceStorageAdapter). Optimistic concurrency (version + compareQuantity) and hash-chained audit logs run locally in browser storage; swap adapter to Cloudflare D1/R2, Google Drive/Apps Script, or Shopify Admin API for tamper-proof server-side enforcement.';

/**
 * Clean persistence boundary so future backends (Cloudflare D1/R2,
 * Google Drive/Apps Script, Shopify Admin/Storefront GraphQL API)
 * can drop in without rewriting Zustand slices or UI views.
 */
export interface CommerceStorageAdapter {
  readonly driverName: 'indexeddb-local' | 'memory-fallback';
  loadSnapshot(): Promise<CockpitPersistedSnapshot | null>;
  saveSnapshot(snapshot: CockpitPersistedSnapshot): Promise<void>;
  appendAuditEntries(entries: AuditLogEntry[]): Promise<void>;
  getAuditLog(limit?: number): Promise<AuditLogEntry[]>;
  clearAll(): Promise<void>;
  getTelemetry(snapshot: CockpitPersistedSnapshot | null): StorageTelemetry;
}

const SNAPSHOT_STORE = 'cockpit_snapshots';
const AUDIT_STORE = 'audit_log';
const PRIMARY_SNAPSHOT_KEY = 'primary_v1';

function isIndexedDbAvailable(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
  } catch {
    return false;
  }
}

export class IndexedDbCommerceAdapter implements CommerceStorageAdapter {
  public readonly driverName: 'indexeddb-local' | 'memory-fallback';
  private dbPromise: Promise<IDBDatabase> | null = null;
  private memorySnapshot: CockpitPersistedSnapshot | null = null;
  private memoryAudit: AuditLogEntry[] = [];
  private lastSavedAt: string | null = null;

  constructor() {
    this.driverName = isIndexedDbAvailable() ? 'indexeddb-local' : 'memory-fallback';
  }

  private openDb(): Promise<IDBDatabase> {
    if (!isIndexedDbAvailable()) {
      return Promise.reject(new Error('IndexedDB unavailable'));
    }
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const req = window.indexedDB.open(COMMERCE_STORAGE_DB_NAME, COMMERCE_STORAGE_SCHEMA_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SNAPSHOT_STORE)) {
          db.createObjectStore(SNAPSHOT_STORE, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(AUDIT_STORE)) {
          const auditStore = db.createObjectStore(AUDIT_STORE, { keyPath: 'id' });
          auditStore.createIndex('seq', 'seq', { unique: false });
          auditStore.createIndex('timestamp', 'timestamp', { unique: false });
          auditStore.createIndex('entityType', 'entityType', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
    });

    return this.dbPromise;
  }

  public async loadSnapshot(): Promise<CockpitPersistedSnapshot | null> {
    if (this.driverName === 'memory-fallback') {
      return this.memorySnapshot;
    }
    try {
      const db = await this.openDb();
      return await new Promise<CockpitPersistedSnapshot | null>((resolve, reject) => {
        const tx = db.transaction(SNAPSHOT_STORE, 'readonly');
        const store = tx.objectStore(SNAPSHOT_STORE);
        const req = store.get(PRIMARY_SNAPSHOT_KEY);
        req.onsuccess = () => {
          const rec = req.result as { key: string; savedAt?: string; payload?: CockpitPersistedSnapshot } | undefined;
          if (rec?.savedAt) this.lastSavedAt = rec.savedAt;
          resolve(rec?.payload ?? null);
        };
        req.onerror = () => reject(req.error);
      });
    } catch {
      return this.memorySnapshot;
    }
  }

  public async saveSnapshot(snapshot: CockpitPersistedSnapshot): Promise<void> {
    const savedAt = new Date().toISOString();
    this.lastSavedAt = savedAt;
    this.memorySnapshot = snapshot;
    if (this.driverName === 'memory-fallback') return;

    try {
      const db = await this.openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(SNAPSHOT_STORE, 'readwrite');
        const store = tx.objectStore(SNAPSHOT_STORE);
        store.put({
          key: PRIMARY_SNAPSHOT_KEY,
          savedAt,
          payload: snapshot,
        });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    } catch {
      // Keep memorySnapshot warm if quota or private-mode restriction triggers
    }
  }

  public async appendAuditEntries(entries: AuditLogEntry[]): Promise<void> {
    if (entries.length === 0) return;
    this.memoryAudit = [...entries, ...this.memoryAudit].slice(0, 2000);
    if (this.driverName === 'memory-fallback') return;

    try {
      const db = await this.openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(AUDIT_STORE, 'readwrite');
        const store = tx.objectStore(AUDIT_STORE);
        for (const entry of entries) {
          store.put(entry);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // Non-fatal fallback to memoryAudit
    }
  }

  public async getAuditLog(limit = 250): Promise<AuditLogEntry[]> {
    if (this.driverName === 'memory-fallback') {
      return this.memoryAudit.slice(0, limit);
    }
    try {
      const db = await this.openDb();
      return await new Promise<AuditLogEntry[]>((resolve, reject) => {
        const tx = db.transaction(AUDIT_STORE, 'readonly');
        const store = tx.objectStore(AUDIT_STORE);
        const req = store.getAll();
        req.onsuccess = () => {
          const all = (req.result as AuditLogEntry[]) || [];
          all.sort((a, b) => b.seq - a.seq);
          resolve(all.slice(0, limit));
        };
        req.onerror = () => reject(req.error);
      });
    } catch {
      return this.memoryAudit.slice(0, limit);
    }
  }

  public async clearAll(): Promise<void> {
    this.memorySnapshot = null;
    this.memoryAudit = [];
    this.lastSavedAt = null;
    if (this.driverName === 'memory-fallback') return;

    try {
      const db = await this.openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([SNAPSHOT_STORE, AUDIT_STORE], 'readwrite');
        tx.objectStore(SNAPSHOT_STORE).clear();
        tx.objectStore(AUDIT_STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // Ignore cleanup error on restricted browsers
    }
  }

  public getTelemetry(snapshot: CockpitPersistedSnapshot | null): StorageTelemetry {
    const products = snapshot?.products ?? [];
    const variantsCount = products.reduce((sum, p) => sum + p.variants.length, 0);
    return {
      driver: this.driverName,
      dbName: COMMERCE_STORAGE_DB_NAME,
      schemaVersion: COMMERCE_STORAGE_SCHEMA_VERSION,
      lastSavedAt: this.lastSavedAt,
      counts: {
        products: products.length,
        variants: variantsCount,
        orders: snapshot?.orders.length ?? 0,
        draftOrders: snapshot?.draftOrders.length ?? 0,
        buyers: snapshot?.buyers.length ?? 0,
        collections: snapshot?.collections.length ?? 0,
        stockLedger: snapshot?.stockLedger.length ?? 0,
        auditLog: snapshot?.auditLog.length ?? 0,
      },
      boundaryNote: STORAGE_BOUNDARY_NOTICE,
    };
  }
}

export const defaultCommerceStorageAdapter: CommerceStorageAdapter = new IndexedDbCommerceAdapter();
