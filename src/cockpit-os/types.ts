export type BrandId = 'ALL' | 'HANDS_AND_HEAD' | 'RAWX' | 'ARUTEMIKA' | 'HANDFILM';
export type ConcreteBrandId = Exclude<BrandId, 'ALL'>;

export interface BrandNamespace {
  id: BrandId;
  code: string;
  label: string;
  domain: string;
  accentHex: string;
  description: string;
}

export const BRAND_NAMESPACES: BrandNamespace[] = [
  {
    id: 'ALL',
    code: 'ALL',
    label: 'All Brands',
    domain: 'unified.handsandhead.com',
    accentHex: '#18181B',
    description: 'Unified multi-brand command scope across all 4 namespaces',
  },
  {
    id: 'HANDS_AND_HEAD',
    code: 'H&H',
    label: 'HANDS & HEAD',
    domain: 'shop.handsandhead.com',
    accentHex: '#008060',
    description: 'Master Atelier — Full-Grain Leather, Harness, Lingerie & Export',
  },
  {
    id: 'RAWX',
    code: 'RAWx',
    label: 'RAWx',
    domain: 'rawx.handsandhead.com',
    accentHex: '#2563EB',
    description: 'Heavyweight 280–420 GSM Architectural Streetwear & RMG Drops',
  },
  {
    id: 'ARUTEMIKA',
    code: 'ARU',
    label: 'Arutemika',
    domain: 'arutemika.com',
    accentHex: '#92400E',
    description: 'Independent Real Leather Exporter — EU/JP B2B Flagship',
  },
  {
    id: 'HANDFILM',
    code: 'HFM',
    label: 'HANDFILM',
    domain: 'handfilm.studio',
    accentHex: '#7C3AED',
    description: 'Editorial Lookbook Editions, Studio Media & Limited Capsules',
  },
];

export const COCKPIT_LOCATIONS = [
  'Dhaka Floor 01',
  'Dhaka Floor 02',
  'Dhaka Floor 03',
  'Hazaribagh Tannery',
  'Export Bonded Warehouse',
] as const;

export type CockpitLocation = (typeof COCKPIT_LOCATIONS)[number];

export type SalesChannelName =
  | 'Online Store'
  | 'B2B Wholesale'
  | 'RAWx Drop'
  | 'Arutemika';

export type ProductStatus = 'Active' | 'Draft' | 'Archived';
export type HardwareGrade = '316L' | '516L' | 'Solid Brass' | 'None';
export type HideType =
  | 'Vegetable-Tanned Cowhide'
  | 'Full-Grain Buffalo'
  | 'Aniline Calfskin'
  | 'N/A (RMG Textile)';
export type StockMovementReason =
  | 'Received'
  | 'Restock'
  | 'Correction'
  | 'Damaged'
  | 'Shrinkage'
  | 'Production Run'
  | 'Order Commit'
  | 'Order Fulfilled';

export interface ProductMediaAsset {
  id: string;
  url: string;
  alt: string;
  kind: 'image' | 'video' | '3d' | 'lookbook';
  featured: boolean;
  position: number;
  status: 'ok' | 'broken' | 'missing' | 'orphan';
}

export interface MoqPricingTier {
  minQty: number;
  maxQty: number | null;
  unitPriceBdt: number;
  discountPct: number;
}

export interface LocationInventoryBucket {
  available: number;
  committed: number;
  onHand: number;
  incoming: number;
}

export interface AtelierMetafields {
  fabricGsm?: number;
  aqlLevel: 'AQL 1.5' | 'AQL 2.5';
  moq: number;
  gerberNestingPct?: number;
  hideType: HideType;
  hideThicknessMm?: number;
  hardwareGrade: HardwareGrade;
  stitchSpec: string;
  edgeFinishing: string;
  productionLeadTimeDays: number;
  complianceTags: string[];
}

export interface CockpitVariant {
  id: string;
  productId: string;
  sku: string;
  barcode: string;
  title: string;
  size: string;
  color: string;
  hardware: HardwareGrade;
  edition: string;
  priceBdt: number;
  compareAtBdt?: number;
  costBdt: number;
  enabled: boolean;
  image?: string;
  stockByLocation: Record<CockpitLocation, LocationInventoryBucket>;
  totalAvailable: number;
  totalCommitted: number;
  totalOnHand: number;
  totalIncoming: number;
}

export interface CockpitProduct {
  id: string;
  brandId: ConcreteBrandId;
  title: string;
  subtitle: string;
  handle: string;
  description: string;
  status: ProductStatus;
  channels: SalesChannelName[];
  wing: 'Hub' | 'Lingerie' | 'Harness' | 'Leather' | 'RMG' | 'Editorial';
  category: string;
  vendor: string;
  sku: string;
  barcode: string;
  priceBdt: number;
  compareAtBdt?: number;
  costBdt: number;
  taxable: boolean;
  moqTiers: MoqPricingTier[];
  trackInventory: boolean;
  continueSellingWhenOutOfStock: boolean;
  media: ProductMediaAsset[];
  weightGrams: number;
  dimensionsCm: string;
  hsCode: string;
  countryOfOrigin: string;
  metafields: AtelierMetafields;
  options: { name: string; values: string[] }[];
  variants: CockpitVariant[];
  locationStock: Record<CockpitLocation, LocationInventoryBucket>;
  totalAvailable: number;
  totalCommitted: number;
  totalOnHand: number;
  totalIncoming: number;
  tags: string[];
  collectionIds: string[];
  seoTitle: string;
  seoDescription: string;
  sales30dBdt: number;
  unitsSold30d: number;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface StockMovementEntry {
  id: string;
  timestamp: string;
  brandId: ConcreteBrandId;
  productId: string;
  variantId?: string;
  sku: string;
  location: CockpitLocation;
  reason: StockMovementReason;
  delta: number;
  previousAvailable: number;
  newAvailable: number;
  actor: string;
  reference?: string;
}

export type FinancialStatus =
  | 'Paid'
  | 'Pending'
  | 'Authorized'
  | 'Partially Refunded'
  | 'Refunded';

export type FulfillmentStatus =
  | 'Unfulfilled'
  | 'In Progress'
  | 'Partially Fulfilled'
  | 'Fulfilled';

export type IncotermsCode = 'EXW' | 'FOB' | 'DDP' | 'DOMESTIC';

export interface OrderLineItem {
  id: string;
  productId: string;
  variantId: string;
  sku: string;
  title: string;
  variantSpec: string;
  image: string;
  unitPriceBdt: number;
  quantity: number;
  fulfilledQuantity: number;
  lineTotalBdt: number;
}

export interface SlaCheckpoint {
  stage:
    | 'Tech Pack Approved'
    | 'Cutting/Hide Selection'
    | 'QC / AQL 1.5'
    | 'Dispatched';
  completed: boolean;
  completedAt?: string;
  assignee: string;
  note?: string;
}

export interface OrderTimelineEvent {
  id: string;
  timestamp: string;
  actor: string;
  kind: 'created' | 'payment' | 'fulfillment' | 'sla' | 'refund' | 'note';
  message: string;
}

export interface CockpitOrder {
  id: string;
  brandId: ConcreteBrandId;
  orderNumber: string;
  buyerId: string;
  buyerName: string;
  buyerEmail: string;
  buyerCompany?: string;
  channel: SalesChannelName;
  financialStatus: FinancialStatus;
  fulfillmentStatus: FulfillmentStatus;
  incoterms: IncotermsCode;
  currency: 'BDT' | 'USD' | 'EUR';
  items: OrderLineItem[];
  subtotalBdt: number;
  discountBdt: number;
  shippingBdt: number;
  taxBdt: number;
  totalBdt: number;
  paidBdt: number;
  refundedBdt: number;
  balanceDueBdt: number;
  carrier?: string;
  trackingNumber?: string;
  shippingAddress: string;
  billingAddress: string;
  isExportSla: boolean;
  slaDueDate?: string;
  slaCheckpoints: SlaCheckpoint[];
  tags: string[];
  notes: string;
  timeline: OrderTimelineEvent[];
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface CockpitDraftOrder {
  id: string;
  brandId: ConcreteBrandId;
  draftNumber: string;
  buyerId?: string;
  buyerName: string;
  buyerEmail: string;
  incoterms: IncotermsCode;
  channel: SalesChannelName;
  items: OrderLineItem[];
  discountBdt: number;
  freightBdt: number;
  taxBdt: number;
  totalBdt: number;
  status: 'Open' | 'Quote Sent' | 'Converted';
  notes: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface CockpitBuyer {
  id: string;
  brandId: ConcreteBrandId;
  name: string;
  email: string;
  phone: string;
  companyName?: string;
  buyerType: 'D2C Patron' | 'B2B Wholesale' | 'Export Distributor';
  country: string;
  city: string;
  shippingAddress: string;
  paymentTerms: 'Immediate' | 'COD' | 'Net 30' | 'Net 45' | '50% Advance';
  ordersCount: number;
  lifetimeSpendBdt: number;
  segment: 'VIP' | 'B2B Key Account' | 'Repeat Buyer' | 'New' | 'At Risk';
  tags: string[];
  marketingConsent: boolean;
  notes: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface CollectionRule {
  id: string;
  field: 'tag' | 'category' | 'vendor' | 'wing' | 'priceBdt' | 'hardwareGrade' | 'status';
  operator: 'equals' | 'not_equals' | 'contains' | 'gt' | 'lt';
  value: string;
}

export interface CockpitCollection {
  id: string;
  brandId: ConcreteBrandId;
  title: string;
  handle: string;
  description: string;
  mode: 'Manual' | 'Smart';
  ruleCombinator: 'AND' | 'OR';
  rules: CollectionRule[];
  manualProductIds: string[];
  sortOrder: 'manual' | 'best_selling' | 'price_asc' | 'price_desc' | 'newest';
  published: boolean;
  version: number;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  seq: number;
  timestamp: string;
  brandId: BrandId;
  actor: string;
  entityType: 'product' | 'variant' | 'inventory' | 'order' | 'draft_order' | 'buyer' | 'collection' | 'system';
  entityId: string;
  action: string;
  summary: string;
  prevVersion?: number;
  nextVersion?: number;
  prevHash: string;
  hash: string;
  boundary: 'CLIENT_INDEXEDDB_LOCAL';
}

export interface UndoSnapshot {
  id: string;
  label: string;
  timestamp: string;
  restore: () => void;
}

export interface DirtyEditorRegistration {
  editorId: string;
  label: string;
  changedFieldsCount: number;
  onSave: () => Promise<void> | void;
  onDiscard: () => void;
}

export interface CockpitPersistedSnapshot {
  schemaVersion: number;
  seedNumber: number;
  seededAt: string;
  activeBrand: BrandId;
  products: CockpitProduct[];
  orders: CockpitOrder[];
  draftOrders: CockpitDraftOrder[];
  buyers: CockpitBuyer[];
  collections: CockpitCollection[];
  stockLedger: StockMovementEntry[];
  auditLog: AuditLogEntry[];
}

export interface StorageTelemetry {
  driver: 'indexeddb-local' | 'memory-fallback';
  dbName: string;
  schemaVersion: number;
  lastSavedAt: string | null;
  counts: {
    products: number;
    variants: number;
    orders: number;
    draftOrders: number;
    buyers: number;
    collections: number;
    stockLedger: number;
    auditLog: number;
  };
  boundaryNote: string;
}

export interface ConcurrencyResult<T = void> {
  ok: boolean;
  error?: string;
  conflict?: {
    expectedVersion?: number;
    actualVersion?: number;
    expectedQuantity?: number;
    actualQuantity?: number;
  };
  data?: T;
}
