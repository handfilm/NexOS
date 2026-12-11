import { create } from 'zustand';
import { DEFAULT_DEMO_SEED, generateDeterministicCockpitSeed } from '../seedGenerator';
import {
  COMMERCE_STORAGE_SCHEMA_VERSION,
  defaultCommerceStorageAdapter,
} from '../storageAdapter';
import { CockpitPersistedSnapshot } from '../types';
import { createAuditSlice } from './auditSlice';
import { createBuyersSlice } from './buyersSlice';
import { createCatalogSlice } from './catalogSlice';
import { createOrdersSlice } from './ordersSlice';
import { createShellSlice } from './shellSlice';
import { CockpitStoreState } from './storeTypes';

let persistTimer: ReturnType<typeof setTimeout> | null = null;

function extractSnapshot(state: CockpitStoreState): CockpitPersistedSnapshot {
  return {
    schemaVersion: COMMERCE_STORAGE_SCHEMA_VERSION,
    seedNumber: state.seedNumber,
    seededAt: state.seededAt || new Date().toISOString(),
    activeBrand: state.activeBrand,
    products: state.products,
    orders: state.orders,
    draftOrders: state.draftOrders,
    buyers: state.buyers,
    collections: state.collections,
    stockLedger: state.stockLedger,
    auditLog: state.auditLog,
  };
}

export const useCockpitStore = create<CockpitStoreState>()((set, get, api) => ({
  ...createShellSlice(set, get, api),
  ...createAuditSlice(set, get, api),
  ...createCatalogSlice(set, get, api),
  ...createOrdersSlice(set, get, api),
  ...createBuyersSlice(set, get, api),

  storageTelemetry: defaultCommerceStorageAdapter.getTelemetry(null),

  hydrate: async () => {
    if (get().hydrated || get().hydrating) return;
    set({ hydrating: true });

    try {
      let snapshot = await defaultCommerceStorageAdapter.loadSnapshot();
      const isValid =
        snapshot &&
        snapshot.schemaVersion === COMMERCE_STORAGE_SCHEMA_VERSION &&
        Array.isArray(snapshot.products) &&
        snapshot.products.length >= 100 &&
        Array.isArray(snapshot.orders) &&
        snapshot.orders.length >= 500;

      if (!isValid) {
        snapshot = generateDeterministicCockpitSeed(DEFAULT_DEMO_SEED);
        await defaultCommerceStorageAdapter.saveSnapshot(snapshot);
        await defaultCommerceStorageAdapter.appendAuditEntries(snapshot.auditLog);
      }

      set({
        hydrated: true,
        hydrating: false,
        seedNumber: snapshot!.seedNumber,
        seededAt: snapshot!.seededAt,
        activeBrand: snapshot!.activeBrand || 'ALL',
        products: snapshot!.products,
        orders: snapshot!.orders,
        draftOrders: snapshot!.draftOrders,
        buyers: snapshot!.buyers,
        collections: snapshot!.collections,
        stockLedger: snapshot!.stockLedger,
        auditLog: snapshot!.auditLog,
        storageTelemetry: defaultCommerceStorageAdapter.getTelemetry(snapshot),
      });
    } catch {
      const fallback = generateDeterministicCockpitSeed(DEFAULT_DEMO_SEED);
      set({
        hydrated: true,
        hydrating: false,
        seedNumber: fallback.seedNumber,
        seededAt: fallback.seededAt,
        activeBrand: 'ALL',
        products: fallback.products,
        orders: fallback.orders,
        draftOrders: fallback.draftOrders,
        buyers: fallback.buyers,
        collections: fallback.collections,
        stockLedger: fallback.stockLedger,
        auditLog: fallback.auditLog,
        storageTelemetry: defaultCommerceStorageAdapter.getTelemetry(fallback),
      });
    }
  },

  reseedDemoData: async (seedNumber = DEFAULT_DEMO_SEED) => {
    set({ hydrating: true });
    await defaultCommerceStorageAdapter.clearAll();
    const fresh = generateDeterministicCockpitSeed(seedNumber);
    await defaultCommerceStorageAdapter.saveSnapshot(fresh);
    await defaultCommerceStorageAdapter.appendAuditEntries(fresh.auditLog);

    set({
      hydrated: true,
      hydrating: false,
      seedNumber: fresh.seedNumber,
      seededAt: fresh.seededAt,
      activeBrand: 'ALL',
      products: fresh.products,
      orders: fresh.orders,
      draftOrders: fresh.draftOrders,
      buyers: fresh.buyers,
      collections: fresh.collections,
      stockLedger: fresh.stockLedger,
      auditLog: fresh.auditLog,
      lastUndo: null,
      dirtyEditors: {},
      pendingNavigation: null,
      storageTelemetry: defaultCommerceStorageAdapter.getTelemetry(fresh),
    });

    get().notifyShell(
      `Reseeded ${fresh.products.length} products (${fresh.products.reduce((s, p) => s + p.variants.length, 0).toLocaleString()} variants), ${fresh.orders.length.toLocaleString()} orders & ${fresh.buyers.length} buyers`,
      'success'
    );
  },

  schedulePersist: () => {
    if (persistTimer) clearTimeout(persistTimer);
    persistTimer = setTimeout(() => {
      const snapshot = extractSnapshot(get());
      void defaultCommerceStorageAdapter.saveSnapshot(snapshot).then(() => {
        set({
          storageTelemetry: defaultCommerceStorageAdapter.getTelemetry(snapshot),
        });
      });
    }, 250);
  },

  exportSnapshotJson: () => {
    const snapshot = extractSnapshot(get());
    return JSON.stringify(snapshot, null, 2);
  },
}));
