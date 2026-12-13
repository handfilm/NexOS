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
  | 'Fulfilled'
  | string;

export type OrderExportChannel = string;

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
  paymentStatus: string;
  fulfillmentStatus: OrderFulfillmentStatus;
  destination: string;
  createdAt: string | null;
}

export interface AdminProduct {
  id: string;
  sku: string;
  title: string;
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
  status: string;
  mediaId: string;
  mediaUrl?: string | null;
}

export interface AdminCustomer {
  id: string;
  name: string;
  company?: string;
  segment: string;
  branchId: Exclude<BranchId, 'ALL'>;
  city: string | null;
  country: string | null;
  ordersCount: number;
  lifetimeSpendBdt: number;
  lastOrderAt: string | null;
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
