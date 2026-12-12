import { BranchId } from './builder';

export type ScaleCustomerSegment =
  | 'VIP D2C'
  | 'B2B Key Account'
  | 'EU Distributor'
  | 'JP Concept Store';

export interface ScaleCustomer {
  id: string;
  name: string;
  company?: string;
  email: string;
  phone: string;
  segment: ScaleCustomerSegment | string;
  branchId: Exclude<BranchId, 'ALL'>;
  city: string;
  country: string;
  tags: string[];
  ordersCount: number;
  lifetimeSpendBdt: number;
  lastOrderAt: string;
  createdAt: string;
  customFields?: Record<string, string>;
}

export type SupplierDivision =
  | 'Knitwear'
  | 'Woven & Denim'
  | 'Full-Grain Leather'
  | '316L & Brass Hardware'
  | 'Lingerie & Seamless';

export type SupplierCompliance = 'ISO 9001' | 'BSCI' | 'SEDEX' | 'LWG Gold';

export type SupplierDistrict =
  | 'Dhaka'
  | 'Gazipur'
  | 'Savar'
  | 'Narayanganj'
  | 'Ashulia'
  | 'Chattogram'
  | 'Bagerhat/Satkhira'
  | 'Dongguan'
  | 'Tokyo/Himeji';

export interface ScaleSupplier {
  id: string;
  name: string;
  division: SupplierDivision | string;
  district: SupplierDistrict | string;
  country: string;
  compliance: string[];
  moq: number;
  sample72h: boolean;
  leadTimeDays: number;
  rating: number;
  capacityMonthly: number;
  contactEmail: string;
  bayxUrl: string;
  verified: boolean;
  customFields?: Record<string, string>;
}

export type ScaleOrderStatus =
  | 'Paid'
  | 'LC Opened'
  | 'In Production'
  | 'QA Passed ±1.2mm'
  | 'Shipped'
  | 'Delivered';

export type ScaleOrderChannel =
  | 'Dhaka D2C'
  | 'EU Wholesale'
  | 'Japan Export'
  | 'RAWx Drop';

export interface ScaleOrderLineItem {
  sku: string;
  title: string;
  qty: number;
  unitPriceBdt: number;
  gsmOrMm: string;
}

export interface ScaleOrder {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  company?: string;
  customerEmail: string;
  supplierId: string;
  supplierName: string;
  branchId: Exclude<BranchId, 'ALL'>;
  channel: ScaleOrderChannel | string;
  status: ScaleOrderStatus | string;
  paymentMethod: string;
  incoterm: string;
  lineItems: ScaleOrderLineItem[];
  skuSummary: string;
  totalUnits: number;
  totalBdt: number;
  totalDisplay: string;
  destination: string;
  createdAt: string;
  isoDate: string;
  customFields?: Record<string, string>;
}

export type ScaleProductCollection =
  | 'RAWx — Hide & Steel'
  | 'Vegetable-Tanned Bags'
  | 'Heavyweight Apparel'
  | 'Atelier Leather';

export interface ScaleProduct {
  id: string;
  sku: string;
  title: string;
  collection: ScaleProductCollection | string;
  category: string;
  brandMark: 'HANDS & HEAD' | 'RAWx' | 'HANDFILM' | string;
  branchId: Exclude<BranchId, 'ALL'>;
  specLabel: string;
  gsmOrMm: string;
  hardwareGrade: string;
  moq: number;
  leadTimeDays: number;
  priceBdt: number;
  fobUsd: number;
  stock: number;
  status: 'Active' | 'Low Stock' | 'Draft' | string;
  supplierId: string;
  mediaUrl: string;
  customFields?: Record<string, string>;
}

export interface RfqRecord {
  id: string;
  supplierId: string;
  supplierName: string;
  sku: string;
  quantity: number;
  targetFobUsd: number;
  sample72hRequested: boolean;
  notes: string;
  status: 'Sent' | 'Quoted' | 'Sample Dispatch';
  createdAt: string;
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
