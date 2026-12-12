import { BranchId } from './builder';

export type ScaleCustomerSegment =
  | 'VIP D2C'
  | 'B2B Key Account'
  | 'EU Distributor'
  | 'JP Concept Store';

export interface ScaleCustomer {
  id: string; // CUST-00001 .. CUST-15000
  name: string;
  company?: string;
  email: string;
  phone: string;
  segment: ScaleCustomerSegment;
  branchId: Exclude<BranchId, 'ALL'>;
  city: string;
  country: string;
  tags: string[];
  ordersCount: number;
  lifetimeSpendBdt: number;
  lastOrderAt: string;
  createdAt: string;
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
  id: string; // SUP-0001 .. SUP-3000
  name: string;
  division: SupplierDivision;
  district: SupplierDistrict;
  country: 'Bangladesh' | 'China' | 'Japan';
  compliance: SupplierCompliance[];
  moq: number;
  sample72h: boolean;
  leadTimeDays: number;
  rating: number;
  capacityMonthly: number;
  contactEmail: string;
  bayxUrl: string;
  verified: boolean;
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
  id: string; // ORD-1001 .. ORD-1060+
  orderNumber: string;
  customerId: string;
  customerName: string;
  company?: string;
  customerEmail: string;
  supplierId: string; // SUP-XXXX
  supplierName: string;
  branchId: Exclude<BranchId, 'ALL'>;
  channel: ScaleOrderChannel;
  status: ScaleOrderStatus;
  paymentMethod: 'Nagad' | 'LC At Sight' | 'PayPal' | 'Wire TT' | 'COD';
  incoterm: 'DOMESTIC' | 'FOB' | 'DDP' | 'EXW';
  lineItems: ScaleOrderLineItem[];
  skuSummary: string;
  totalUnits: number;
  totalBdt: number;
  totalDisplay: string;
  destination: string;
  createdAt: string;
  isoDate: string;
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
  collection: ScaleProductCollection;
  category: 'Full-Grain Leather' | 'Heavyweight Apparel' | 'Hardware & Belts' | 'Travel & Carry';
  brandMark: 'HANDS & HEAD' | 'RAWx' | 'HANDFILM';
  branchId: Exclude<BranchId, 'ALL'>;
  specLabel: string;
  gsmOrMm: string;
  hardwareGrade: string;
  moq: number;
  leadTimeDays: number;
  priceBdt: number;
  fobUsd: number;
  stock: number;
  status: 'Active' | 'Low Stock' | 'Draft';
  supplierId: string;
  mediaUrl: string;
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

export interface ScaleDatasetStats {
  customersCount: number;
  suppliersCount: number;
  ordersCount: number;
  productsCount: number;
  rfqsCount: number;
  totalGmvBdt: number;
  avgOrderValueBdt: number;
  openProductionOrders: number;
  totalCustomerLtvBdt: number;
  repeatCustomersCount: number;
  repeatRatePct: number;
  hydratedFromIdb: boolean;
  indexBuildMs: number;
}

export interface ScaleQueryIntentResult {
  matched: boolean;
  entityType: 'customers' | 'suppliers' | 'orders' | 'products';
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
