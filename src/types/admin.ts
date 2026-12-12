import { BranchId } from './builder';

export interface BranchDefinition {
  id: BranchId;
  label: string;
  shortLabel: string;
  domain: string;
  currency: 'BDT' | 'EUR' | 'JPY';
  fxPerUsd: number;
}

export type OrderFulfillmentStatus =
  | 'Unfulfilled'
  | 'In Production'
  | 'In Transit'
  | 'Fulfilled';

export type OrderExportChannel = 'Dhaka D2C' | 'EU Wholesale' | 'Japan Export' | 'RAWx Drop';

export interface AdminOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  company?: string;
  branchId: Exclude<BranchId, 'ALL'>;
  channel: OrderExportChannel;
  itemsCount: number;
  skuSummary: string;
  totalBdt: number;
  totalDisplay: string;
  paymentStatus: 'Paid' | 'COD Pending' | '50% Escrow' | 'Net 30';
  fulfillmentStatus: OrderFulfillmentStatus;
  destination: string;
  createdAt: string;
}

export interface AdminProduct {
  id: string;
  sku: string;
  title: string;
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
  mediaId: string;
}

export interface AdminCustomer {
  id: string;
  name: string;
  company?: string;
  segment: 'VIP D2C' | 'B2B Key Account' | 'EU Distributor' | 'JP Concept Store';
  branchId: Exclude<BranchId, 'ALL'>;
  city: string;
  country: string;
  ordersCount: number;
  lifetimeSpendBdt: number;
  lastOrderAt: string;
}

export interface MarketRegionConfig {
  id: string;
  name: string;
  branchId: Exclude<BranchId, 'ALL'>;
  currency: 'BDT' | 'EUR' | 'JPY' | 'GBP';
  markupPct: number;
  dutiesMode: 'Included' | 'EXW / FOB' | 'DDP Ready';
  activeSkus: number;
  complianceStandard: string;
  enabled: boolean;
}

export interface DiscountRule {
  id: string;
  code: string;
  title: string;
  type: 'Percentage' | 'Fixed BDT' | 'B2B Volume Tier';
  valueLabel: string;
  minRequirement: string;
  redemptions: number;
  active: boolean;
  branchScope: BranchId;
}

export interface AnalyticsSnapshot {
  sessions30d: number;
  conversionRatePct: number;
  avgOrderValueBdt: number;
  revenue30dBdt: number;
  viewportShare: {
    desktop: number;
    tablet: number;
    mobile: number;
  };
  sectionEngagement: {
    sectionName: string;
    category: string;
    dwellSec: number;
    ctrPct: number;
  }[];
  funnelSteps: {
    label: string;
    sessions: number;
    pct: number;
  }[];
}

export interface StoreSettingsState {
  storeName: string;
  primaryDomain: string;
  supportEmail: string;
  dhakaHubAddress: string;
  passwordProtected: boolean;
  seoTitle: string;
  seoDescription: string;
  analyticsCode: string;
}
