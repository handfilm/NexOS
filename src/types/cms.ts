import { BranchId, SectionInstance, TemplatePageKey } from './builder';
import { CmsMetaobjectField, MetaobjectKind } from './platform';

export type CmsTeamRole = 'owner' | 'admin' | 'editor' | 'fulfillment' | 'viewer';

export type CmsCollectionKey =
  | 'orders'
  | 'products'
  | 'collections'
  | 'customers'
  | 'suppliers'
  | 'price_rules'
  | 'cms_pages'
  | 'cms_posts'
  | 'cms_media'
  | 'cms_menus'
  | 'cms_metaobjects'
  | 'store_themes';

export type CmsRevisionOperation = 'create' | 'update' | 'archive' | 'restore';

export interface CmsLifetimeEnvelope {
  schemaVersion?: number;
  version?: number;
  archived?: boolean;
  archivedAt?: string | null;
  archivedByUid?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  updatedByUid?: string | null;
  updatedByEmail?: string | null;
  customFields?: Record<string, string>;
  extraRaw?: Record<string, unknown>;
}

export interface CmsRevisionEntry {
  id: string;
  collection: CmsCollectionKey;
  docId: string;
  version: number;
  operation: CmsRevisionOperation;
  snapshot: Record<string, unknown>;
  changedFields: string[];
  actorUid: string;
  actorEmail: string;
  createdAt: string;
}

export interface CmsCollectionRecord extends CmsLifetimeEnvelope {
  id: string;
  title: string;
  handle: string;
  mode: 'manual' | 'automated';
  ruleTag?: string;
  ruleCategory?: string;
  productIds: string[];
  branchId: BranchId;
  status: 'active' | 'draft';
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CmsPageRecord extends CmsLifetimeEnvelope {
  id: string;
  title: string;
  slug: string;
  body: string;
  template: TemplatePageKey;
  status: 'published' | 'draft';
  seoTitle?: string;
  seoDescription?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CmsPostRecord extends CmsLifetimeEnvelope {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  category: string;
  tags: string[];
  featuredMediaUrl?: string;
  status: 'published' | 'draft';
  seoTitle?: string;
  seoDescription?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CmsMediaRecord extends CmsLifetimeEnvelope {
  id: string;
  title: string;
  url: string;
  altText?: string;
  kind: 'reel' | 'editorial' | 'product' | 'hardware';
  aspect: string;
  brand: string;
  specTag?: string;
  durationSec?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CmsMenuItem {
  id: string;
  label: string;
  labelBn?: string;
  url: string;
  targetType: 'page' | 'collection' | 'post' | 'external';
}

export interface CmsMenuRecord extends CmsLifetimeEnvelope {
  id: string;
  name: string;
  location: 'header' | 'footer' | 'mobile';
  items: CmsMenuItem[];
  createdAt: string;
  updatedAt: string;
}

export interface CmsPriceRuleRecord extends CmsLifetimeEnvelope {
  id: string;
  title: string;
  code?: string;
  ruleKind: 'promo_code' | 'b2b_tier' | 'market_markup' | 'moq_discount';
  discountType: 'percentage' | 'fixed_bdt' | 'fixed_usd';
  discountValue: number;
  minMoq?: number;
  minSpendBdt?: number;
  branchScope: BranchId;
  customerSegment?: string;
  active: boolean;
  redemptions?: number;
  createdAt: string;
  updatedAt: string;
}

export interface CmsMetaobjectEnvelope extends CmsLifetimeEnvelope {
  id: string;
  handle: string;
  kind: MetaobjectKind;
  title: string;
  titleBn: string;
  status: 'Published' | 'Draft';
  fields: CmsMetaobjectField[];
  createdAt: string;
  updatedAt: string;
}

export interface CmsInventoryMovement {
  id: string;
  productId: string;
  sku: string;
  branchId: Exclude<BranchId, 'ALL'>;
  delta: number;
  previousQty: number;
  nextQty: number;
  reason: string;
  actorEmail: string;
  createdAt: string;
}

export interface CmsTeamRoleRecord {
  id: string;
  email: string;
  displayName?: string;
  role: CmsTeamRole;
  active: boolean;
  invitedByEmail?: string;
  createdAt: string;
  updatedAt: string;
}

export type CloudSyncState = 'synced' | 'syncing' | 'local_only' | 'error';

export type StorefrontSurfaceTheme = 'obsidian_dark' | 'dhaka_chalk' | 'raw_concrete';

export interface StoreThemeHeaderGroup {
  announcementEnabled: boolean;
  announcementTextEn: string;
  announcementTextBn: string;
  announcementUrl: string;
  announcementDismissible: boolean;
  stickyHeader: boolean;
  brandTitleEn: string;
  brandTitleBn: string;
  menuId: string;
  showSearch: boolean;
  showBag: boolean;
  showLanguageSwitch: boolean;
}

export interface StoreThemeFooterGroup {
  menuId: string;
  brandBlurbEn: string;
  brandBlurbBn: string;
  showNewsletter: boolean;
  newsletterTitleEn: string;
  newsletterTitleBn: string;
  copyrightText: string;
  showBranchBadge: boolean;
}

export interface StoreThemeSettings {
  surfaceTheme: StorefrontSurfaceTheme;
  accentHex: string;
  buttonRadius: 'sharp' | 'soft' | 'rounded';
  cardAspect: '3:4' | '4:3' | '1:1';
  defaultStoreLocale: 'bn' | 'en';
  currencySymbol: '৳' | '€' | '¥' | '$';
  freeDeliveryThresholdBdt: number;
  codEnabled: boolean;
  nagadEnabled: boolean;
  seoTitleBn: string;
  seoTitleEn: string;
}

export interface StoreThemeRecord extends CmsLifetimeEnvelope {
  id: string;
  name: string;
  author: string;
  displayVersion: string;
  status: 'live' | 'draft';
  previewImageId: string;
  headerGroup: StoreThemeHeaderGroup;
  footerGroup: StoreThemeFooterGroup;
  themeSettings: StoreThemeSettings;
  templates: Record<TemplatePageKey, SectionInstance[]>;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type QuickAddEntityKind =
  | 'order'
  | 'product'
  | 'customer'
  | 'supplier'
  | 'page'
  | 'post'
  | 'collection'
  | 'price_rule';
