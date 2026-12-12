import {
  BranchId,
  LocaleCode,
  OnlineStoreSubView,
  OsVisualMode,
  PrimaryNavId,
  SectionInstance,
  TemplatePageKey,
} from './builder';
import {
  AdminCustomer,
  AdminOrder,
  AdminProduct,
  DiscountRule,
  MarketRegionConfig,
  StoreSettingsState,
} from './admin';
import { SwarmAgentId, SwarmBrainMode, SwarmWorkflowRecord } from './swarm';
import { RawxDesignTokens, RawxMoodId } from '../data/rawxHeavyTheme';

export type SaaSPlanId = 'starter' | 'growth' | 'pro_swarm';

export interface SaaSPlanTier {
  id: SaaSPlanId;
  code: string;
  name: string;
  nameBn: string;
  audienceEn: string;
  audienceBn: string;
  priceBdt: number;
  priceUsd: number;
  storeLimit: number | 'unlimited';
  sectionsLimit: number | 'all';
  badge?: string;
  limits: {
    storesLabel: string;
    sectionsLabel: string;
    swarmModeLabel: string;
    syncLabel: string;
  };
  featuresEn: string[];
  featuresBn: string[];
}

export type PaymentGateway = 'nagad' | 'paypal';

export interface BillingInvoice {
  id: string;
  invoiceNumber: string;
  planId: SaaSPlanId;
  planName: string;
  gateway: PaymentGateway;
  amountBdt: number;
  amountUsd: number;
  trxId: string;
  payerAccount: string;
  status: 'Verified' | 'Pending';
  paidAt: string;
  tenantId: string;
}

export interface GoogleAccountProfile {
  uid: string;
  email: string;
  displayName: string;
  initials: string;
  photoUrl?: string;
  provider: 'google' | 'workspace';
  signedInAt: string;
}

export interface StoreTenant {
  id: string;
  name: string;
  handle: string;
  domain: string;
  branchId: BranchId;
  currency: 'BDT' | 'USD' | 'EUR' | 'JPY';
  planId: SaaSPlanId;
  subscriptionStatus?: 'active' | 'trialing' | 'past_due';
  expiresAt?: string;
  ownerUid?: string;
  ownerEmail: string;
  badgeCode: string;
  createdAt: string;
}

export type MetaobjectKind = 'size_chart' | 'material_spec' | 'lookbook_chapter' | 'compliance_dossier';

export interface CmsMetaobjectField {
  key: string;
  label: string;
  value: string;
}

export interface CmsMetaobjectRecord {
  id: string;
  handle: string;
  kind: MetaobjectKind;
  title: string;
  titleBn: string;
  status: 'Published' | 'Draft';
  updatedAt: string;
  fields: CmsMetaobjectField[];
}

export type EdgeSyncTargetId = 'cloudflare_d1' | 'cloudflare_r2' | 'google_sheets' | 'cross_tab_idb';

export interface EdgeSyncEndpoint {
  id: EdgeSyncTargetId;
  name: string;
  endpointUrl: string;
  status: 'Synced' | 'Standby' | 'Error';
  lastSyncAt: string;
  recordsCount: number;
  latencyMs: number;
}

export interface GrowthCampaignMetric {
  id: string;
  channel: 'WhatsApp Broadcast' | 'Meta Catalog Feed' | 'B2B Buyer Lookbook' | 'Shopify Pixel';
  status: 'Active' | 'Paused';
  reach: number;
  ctrPct: number;
  attributedBdt: number;
  roas: string;
}

export interface ProSyncSnapshotPayload {
  bundleVersion: string;
  exportedAt: string;
  tenant: StoreTenant;
  account: GoogleAccountProfile;
  locale: LocaleCode;
  activeNav: PrimaryNavId;
  onlineStoreSubView: OnlineStoreSubView;
  osVisualMode: OsVisualMode;
  activeTemplateKey: TemplatePageKey;
  templates: Record<TemplatePageKey, SectionInstance[]>;
  metaobjects: CmsMetaobjectRecord[];
  orders: AdminOrder[];
  products: AdminProduct[];
  customers: AdminCustomer[];
  markets: MarketRegionConfig[];
  discounts: DiscountRule[];
  settings: StoreSettingsState;
  invoices: BillingInvoice[];
  swarmWorkflows: SwarmWorkflowRecord[];
  brainMode: SwarmBrainMode;
  visualMemories?: VisualMemoryRecord[];
}

export interface StoreSnapshotVaultItem {
  id: string;
  label: string;
  createdAt: string;
  tenantId: string;
  sectionCount: number;
  brainMode: SwarmBrainMode;
  agentsTouched: SwarmAgentId[];
  templates: Record<TemplatePageKey, SectionInstance[]>;
  designTokens?: RawxDesignTokens;
  moodId?: RawxMoodId;
}

export type EyeVisionScanMode = 'material_sku' | 'read_iq' | 'qa_defect';

export interface EyeReadIqResult {
  extractedText: string;
  gradeLevel: number;
  cefrLevel: 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
  technicalDensityPct: number;
  clarityIndex: number;
  wordCount: number;
  summaryEn: string;
  checklist: string[];
  translations: {
    en: string;
    bn: string;
    hi: string;
    ja: string;
  };
}

export interface EyeQaDefectReport {
  stitchAlignmentOk: boolean;
  cutToleranceMm: number;
  surfaceGrade: 'A+' | 'A' | 'B';
  passed: boolean;
  notesEn: string;
  notesBn: string;
}

export interface VisualMemoryRecord {
  id: string;
  tag: string;
  title: string;
  titleBn: string;
  mode: EyeVisionScanMode;
  materialSpec: string;
  gsmOrMm: string;
  hardwareGrade: string;
  estimatedCostBdt: number;
  fobUsd: number;
  moq: number;
  suggestedSku: string;
  confidencePct: number;
  luminanceAvg: number;
  edgeContrastPct: number;
  boundingBox: {
    xPct: number;
    yPct: number;
    wPct: number;
    hPct: number;
    label: string;
  };
  readIq?: EyeReadIqResult;
  qaReport?: EyeQaDefectReport;
  imageDataUrl?: string;
  sourceLabel: string;
  capturedAt: string;
  trainedInLocalBrain: boolean;
}
