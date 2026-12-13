import { BranchId } from './builder';

export type ScaleCustomerSegment =
  | 'VIP D2C'
  | 'B2B Key Account'
  | 'EU Distributor'
  | 'JP Concept Store'
  | string;

export interface CustomerPurchaseHistoryEntry {
  orderId: string;
  orderNumber: string;
  total: number;
  date: string | null;
  itemsCount: number;
}

export interface ScaleCustomer {
  id: string;
  numericIndex?: number;
  name: string;
  company?: string;
  contactPerson?: string | null;
  email: string | null;
  phone: string | null;
  segment: ScaleCustomerSegment;
  branchId: Exclude<BranchId, 'ALL'>;
  city: string | null;
  country: string | null;
  addressLine1?: string | null;
  tags: string[];
  purchasedSkus?: string[];
  ordersCount: number;
  lifetimeSpendBdt: number;
  lastOrderAt: string | null;
  createdAt: string | null;
  purchaseHistory?: CustomerPurchaseHistoryEntry[];
  customFields?: Record<string, string>;
  userClearedFields?: string[];
  archived?: boolean;
  archivedAt?: string | null;
  archivedByUid?: string | null;
  version?: number;
  schemaVersion?: number;
  updatedAt?: string | null;
  updatedByUid?: string | null;
  updatedByEmail?: string | null;
  extraRaw?: Record<string, unknown>;
}

export type SupplierDivision =
  | 'Knitwear'
  | 'Woven & Denim'
  | 'Full-Grain Leather'
  | '316L & Brass Hardware'
  | 'Lingerie & Seamless'
  | string;

export type SupplierCompliance = 'ISO 9001' | 'BSCI' | 'SEDEX' | 'LWG Gold';

export type SupplierDistrict =
  | 'Dhaka'
  | 'Gazipur'
  | 'Savar'
  | 'Narayanganj'
  | 'Chittagong'
  | 'Chattogram'
  | string;

export interface ScaleSupplier {
  id: string;
  numericIndex?: number;
  name: string;
  slug?: string;
  division: SupplierDivision;
  productTypes?: string[];
  bondStatus?: string | null;
  district: SupplierDistrict;
  country: string;
  compliance: string[];
  moq: number | null;
  moqDisplay?: string | null;
  sample72h: boolean;
  leadTimeDays: number | null;
  rating: number | null;
  capacityMonthly: number | null;
  capacityDisplay?: string | null;
  contactEmail: string | null;
  phone?: string | null;
  contactPerson?: string | null;
  designation?: string | null;
  factoryAddress?: string | null;
  website?: string | null;
  bayxUrl: string | null;
  epbId?: string | null;
  verificationSource?: string | null;
  exportMarkets?: string[];
  machineryLines?: string | null;
  complianceScore?: number | null;
  notes?: string | null;
  verified: boolean;
  customFields?: Record<string, string>;
  archived?: boolean;
  archivedAt?: string | null;
  archivedByUid?: string | null;
  version?: number;
  schemaVersion?: number;
  createdAt?: string | null;
  updatedAt?: string | null;
  updatedByUid?: string | null;
  updatedByEmail?: string | null;
  extraRaw?: Record<string, unknown>;
}

export type ScaleOrderStatus = string;

export type ScaleOrderChannel = string;

export interface ScaleOrderLineItem {
  sku: string;
  title: string;
  qty: number;
  unitPriceBdt: number;
  gsmOrMm: string | null;
  image?: string | null;
  productId?: string | null;
  variantId?: string | null;
}

export interface ScaleOrderTimelineEntry {
  by?: string;
  at?: string;
  event?: string;
}

export interface ScaleOrder {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  company?: string;
  customerEmail: string | null;
  customerPhone?: string | null;
  customerAddress?: string | null;
  supplierId: string | null;
  supplierName: string | null;
  branchId: Exclude<BranchId, 'ALL'>;
  channel: ScaleOrderChannel;
  source?: string | null;
  status: ScaleOrderStatus;
  paymentStatus?: string | null;
  fulfillmentStatus?: string | null;
  paymentMethod: string | null;
  incoterm: string | null;
  lineItems: ScaleOrderLineItem[];
  skuSummary: string;
  totalUnits: number;
  subtotalBdt?: number | null;
  discountBdt?: number | null;
  shippingBdt?: number | null;
  paidAmountBdt?: number | null;
  dueAmountBdt?: number | null;
  totalBdt: number;
  totalDisplay: string;
  destination: string;
  courier?: string | null;
  trackingNumber?: string | null;
  consignmentId?: string | null;
  notes?: string | null;
  timeline?: ScaleOrderTimelineEntry[];
  createdAt: string | null;
  isoDate: string | null;
  customFields?: Record<string, string>;
  archived?: boolean;
  archivedAt?: string | null;
  archivedByUid?: string | null;
  version?: number;
  schemaVersion?: number;
  updatedAt?: string | null;
  updatedByUid?: string | null;
  updatedByEmail?: string | null;
  extraRaw?: Record<string, unknown>;
}

export type ScaleProductCollection = string;

export interface ProductBranchStock {
  BD_D2C: number;
  EU_WHOLESALE: number;
  JP_EXPORT: number;
}

export interface ScaleProduct {
  id: string;
  sku: string;
  title: string;
  handle?: string | null;
  collection: ScaleProductCollection;
  category: string;
  brandMark: string;
  branchId: Exclude<BranchId, 'ALL'>;
  specLabel: string | null;
  gsmOrMm: string | null;
  hardwareGrade: string | null;
  moq: number | null;
  leadTimeDays: number | null;
  priceBdt: number;
  fobUsd: number | null;
  stock: number;
  branchStock?: ProductBranchStock;
  status: string;
  supplierId: string | null;
  mediaUrl: string | null;
  images?: { url: string; alt?: string }[];
  tags?: string[];
  unitsSold?: number | null;
  totalRevenueBdt?: number | null;
  lastSoldAt?: string | null;
  buyerCustomerIds?: string[];
  createdAt?: string | null;
  updatedAt?: string | null;
  customFields?: Record<string, string>;
  archived?: boolean;
  archivedAt?: string | null;
  archivedByUid?: string | null;
  version?: number;
  schemaVersion?: number;
  updatedByUid?: string | null;
  updatedByEmail?: string | null;
  extraRaw?: Record<string, unknown>;
}

export interface RfqRecord {
  id: string;
  rfqId?: string;
  supplierId: string | null;
  supplierName: string | null;
  sku: string | null;
  category?: string | null;
  quantity: number;
  targetFobUsd: number | null;
  estimatedTotalUsd?: number | null;
  currency?: string | null;
  advanceTerms?: string | null;
  buyerEmail?: string | null;
  source?: string | null;
  sample72hRequested: boolean;
  notes: string;
  status: string;
  createdAt: string;
}

export interface CodebaseCampaignRecord {
  id: string;
  name: string;
  timestamp: string;
  recipientCount: number;
  promoCode: string | null;
  status: string;
  attributedRevenue: number;
  attributedOrdersCount: number;
  featuredProducts: string[];
  createdAt: string;
}

export interface CodebaseFunnelEvent {
  id: string;
  clip_id: string;
  clip_title: string;
  subdomain: string;
  event_type: string;
  session_id: string;
  order_id: string | null;
  revenue_bdt: number;
  created_at: string;
}

export interface CodebaseAdSpendRecord {
  id: string;
  spend_date: string;
  clip_id: string;
  clip_title: string;
  channel: string;
  spend_bdt: number;
  impressions: number;
  clicks: number;
  purchases: number;
  attributed_revenue_bdt: number;
}

export type BulkImportEntity = 'customers' | 'suppliers' | 'orders' | 'products';

export type IngestionPipelineTab = 'dropzone' | 'live_url' | 'shopify' | 'clipboard';

export interface SyncEndpointConfig {
  entity: BulkImportEntity;
  url: string;
  sourceLabel: string; // 'Google Apps Script' | 'Google Sheet CSV' | 'GitHub / R2 JSON'
  mode: 'merge' | 'replace';
  autoSyncMinutes: 0 | 5 | 15 | 60;
  lastSyncAt: string | null;
  lastSyncCount: number;
  lastError: string | null;
}

export interface VaultDatasetStats {
  customersCount: number;
  suppliersCount: number;
  ordersCount: number;
  productsCount: number;
  rfqsCount: number;
  totalRecords: number;
  totalGmvBdt: number;
  avgOrderValueBdt: number;
  openProductionOrders: number;
  totalCustomerLtvBdt: number;
  repeatCustomersCount: number;
  repeatRatePct: number;
  hydratedFromIdb: boolean;
  lockedCoreSynced: boolean;
  indexBuildMs: number;
}

export interface VaultQueryIntentResult {
  matched: boolean;
  entityType: BulkImportEntity;
  titleEn: string;
  titleBn: string;
  latencyMs: number;
  totalMatched: number;
  summaryTokens: string[];
  targetNav: 'Customers' | 'Suppliers' | 'Orders' | 'Products';
  previewRows: {
    id: string;
    primary: string;
    secondary: string;
    metric: string;
    badge: string;
  }[];
}

export interface ChunkedParseProgress {
  phase: 'reading' | 'parsing' | 'indexing' | 'persisting';
  processed: number;
  total: number;
  pct: number;
}
