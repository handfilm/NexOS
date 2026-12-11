import { StateCreator } from 'zustand';
import {
  AuditLogEntry,
  BrandId,
  CockpitBuyer,
  CockpitCollection,
  CockpitDraftOrder,
  CockpitLocation,
  CockpitOrder,
  CockpitProduct,
  ConcurrencyResult,
  DirtyEditorRegistration,
  ProductStatus,
  SlaCheckpoint,
  StockMovementEntry,
  StockMovementReason,
  StorageTelemetry,
  UndoSnapshot,
} from '../types';

export interface PendingGuardedNavigation {
  label: string;
  proceed: () => void;
}

export interface ShellSlice {
  hydrated: boolean;
  hydrating: boolean;
  seedNumber: number;
  seededAt: string | null;
  activeBrand: BrandId;
  sidebarCollapsed: boolean;
  sidekickDrawerOpen: boolean;
  activeOperator: string;
  dirtyEditors: Record<string, DirtyEditorRegistration>;
  pendingNavigation: PendingGuardedNavigation | null;
  lastUndo: UndoSnapshot | null;
  shellToast: { id: string; message: string; tone: 'success' | 'warning' | 'error' } | null;

  setActiveBrand: (brand: BrandId) => void;
  toggleSidebarCollapsed: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidekickDrawer: () => void;
  setSidekickDrawerOpen: (open: boolean) => void;
  registerDirtyEditor: (reg: DirtyEditorRegistration) => void;
  clearDirtyEditor: (editorId: string) => void;
  hasUnsavedChanges: () => boolean;
  requestGuardedAction: (label: string, proceed: () => void) => void;
  saveAllDirtyAndProceed: () => Promise<void>;
  discardAllDirtyAndProceed: () => void;
  cancelGuardedNavigation: () => void;
  pushUndo: (label: string, restore: () => void) => void;
  executeUndo: () => void;
  notifyShell: (message: string, tone?: 'success' | 'warning' | 'error') => void;
  clearShellToast: () => void;
}

export interface AuditSlice {
  auditLog: AuditLogEntry[];
  appendAudit: (params: {
    brandId: BrandId;
    actor?: string;
    entityType: AuditLogEntry['entityType'];
    entityId: string;
    action: string;
    summary: string;
    prevVersion?: number;
    nextVersion?: number;
  }) => AuditLogEntry;
  verifyAuditIntegrity: () => { valid: boolean; checked: number; brokenAtSeq?: number };
}

export interface CatalogSlice {
  products: CockpitProduct[];
  collections: CockpitCollection[];
  stockLedger: StockMovementEntry[];
  selectedProductId: string | null;

  setSelectedProductId: (productId: string | null) => void;
  updateProductOptimistic: (
    productId: string,
    expectedVersion: number,
    patch: Partial<CockpitProduct>,
    summary?: string
  ) => ConcurrencyResult<CockpitProduct>;
  adjustInventorySafe: (params: {
    productId: string;
    variantId?: string;
    location: CockpitLocation;
    delta: number;
    compareQuantity: number;
    expectedVersion: number;
    reason: StockMovementReason;
    reference?: string;
  }) => ConcurrencyResult<CockpitProduct>;
  bulkUpdateProductsStatus: (productIds: string[], status: ProductStatus) => number;
  bulkAddProductTag: (productIds: string[], tag: string) => number;
  bulkRemoveProductTag: (productIds: string[], tag: string) => number;
  bulkAssignCollectionToProducts: (productIds: string[], collectionId: string) => number;
  bulkAdjustProductPricePct: (productIds: string[], pctDelta: number) => number;
  bulkAdjustProductInventory: (params: {
    productIds: string[];
    location: CockpitLocation;
    delta: number;
    reason: StockMovementReason;
    reference?: string;
  }) => number;
  duplicateProduct: (productId: string) => CockpitProduct | null;
  importProductsFromCsv: (
    items: CockpitProduct[],
    mode: 'upsert' | 'skip_existing'
  ) => { added: number; updated: number; skipped: number };
  upsertProduct: (product: CockpitProduct) => void;
  upsertCollection: (collection: CockpitCollection) => void;
}

export interface OrdersSlice {
  orders: CockpitOrder[];
  draftOrders: CockpitDraftOrder[];
  selectedOrderId: string | null;

  setSelectedOrderId: (orderId: string | null) => void;
  updateOrderOptimistic: (
    orderId: string,
    expectedVersion: number,
    patch: Partial<CockpitOrder>,
    timelineMessage?: string,
    timelineKind?: 'created' | 'payment' | 'fulfillment' | 'sla' | 'refund' | 'note'
  ) => ConcurrencyResult<CockpitOrder>;
  captureOrderPayment: (
    orderId: string,
    expectedVersion: number,
    amountBdt?: number
  ) => ConcurrencyResult<CockpitOrder>;
  refundOrder: (params: {
    orderId: string;
    expectedVersion: number;
    amountBdt: number;
    reason: string;
    restockLocation?: CockpitLocation;
  }) => ConcurrencyResult<CockpitOrder>;
  fulfillOrderLines: (params: {
    orderId: string;
    expectedVersion: number;
    lineQuantities: Record<string, number>;
    location: CockpitLocation;
    carrier: string;
    trackingNumber: string;
    markDelivered?: boolean;
  }) => ConcurrencyResult<CockpitOrder>;
  bulkFulfillOrders: (orderIds: string[]) => number;
  bulkCaptureOrders: (orderIds: string[]) => number;
  bulkTagOrders: (orderIds: string[], tag: string) => number;
  advanceOrderSlaStage: (
    orderId: string,
    stage: SlaCheckpoint['stage'],
    expectedVersion: number,
    note?: string
  ) => ConcurrencyResult<CockpitOrder>;
  addOrderTimelineComment: (
    orderId: string,
    expectedVersion: number,
    message: string
  ) => ConcurrencyResult<CockpitOrder>;
  upsertDraftOrder: (draft: CockpitDraftOrder) => void;
  convertDraftToOrder: (draftId: string) => ConcurrencyResult<CockpitOrder>;
}

export interface BuyersSlice {
  buyers: CockpitBuyer[];
  updateBuyerOptimistic: (
    buyerId: string,
    expectedVersion: number,
    patch: Partial<CockpitBuyer>,
    summary?: string
  ) => ConcurrencyResult<CockpitBuyer>;
  bulkTagBuyers: (buyerIds: string[], tag: string) => number;
  toggleBuyerMarketingConsent: (buyerId: string, expectedVersion: number) => ConcurrencyResult<CockpitBuyer>;
}

export interface PersistenceSlice {
  storageTelemetry: StorageTelemetry;
  hydrate: () => Promise<void>;
  reseedDemoData: (seedNumber?: number) => Promise<void>;
  schedulePersist: () => void;
  exportSnapshotJson: () => string;
}

export type CockpitStoreState = ShellSlice &
  AuditSlice &
  CatalogSlice &
  OrdersSlice &
  BuyersSlice &
  PersistenceSlice;

export type CockpitSliceCreator<T> = StateCreator<CockpitStoreState, [], [], T>;
