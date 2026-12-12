export type SectionCategory =
  | 'cinema_hero'
  | 'story_theater'
  | 'commerce_merch'
  | 'social_telemetry'
  | 'conversion_utility';

export type LayoutDensity = 'Compact' | 'Balanced' | 'Expansive';

export type MotionPreset = 'Crisp Static' | 'Subtle Glide' | 'Cinema Reel';

export type ViewportMode = 'Desktop' | 'Tablet' | 'Mobile';

export type TemplatePageKey = 'Home' | 'Collection' | 'Product' | 'Story';

export type ShellMode =
  | 'Admin Overview'
  | 'Section Marketplace'
  | 'Theme & Section Customizer';

export type OsVisualMode =
  | 'Classic OS'
  | 'AI Command Stage'
  | 'Eye of AI'
  | 'Builder Studio'
  | 'Swarm Focus'
  | 'Billing Studio';

export type LocaleCode = 'en' | 'bn';

export type BranchId = 'ALL' | 'BD_D2C' | 'EU_WHOLESALE' | 'JP_EXPORT';

export type PrimaryNavId =
  | 'Home'
  | 'Orders'
  | 'Products'
  | 'Customers'
  | 'Suppliers'
  | 'Growth'
  | 'Discounts'
  | 'Content'
  | 'Markets'
  | 'Analytics'
  | 'Online Store'
  | 'Agentic'
  | 'Settings';

export type OnlineStoreSubView =
  | 'Themes'
  | 'Pages'
  | 'Preferences'
  | 'Section Library'
  | 'Live Customizer'
  | 'AI Swarm';

export interface MediaAssetItem {
  id: string;
  title: string;
  url: string;
  kind: 'reel' | 'editorial' | 'product' | 'hardware';
  aspect: '16:9' | '9:16' | '3:4' | '4:3' | '1:1';
  brand: 'HANDS & HEAD' | 'HANDFILM' | 'RAWx';
  durationSec?: number;
  specTag: string;
}

export interface SectionSlotMedia {
  primaryId: string;
  secondaryId?: string;
  galleryIds: string[];
}

export interface SectionPropsData {
  eyebrow: string;
  heading: string;
  subheading: string;
  ctaLabel: string;
  secondaryCtaLabel?: string;
  accentTone: 'crimson' | 'gold' | 'obsidian' | 'chalk';
  columns?: number;
  showPrices?: boolean;
  showSpecs?: boolean;
  countdownTargetHours?: number;
  tickerItems?: string[];
  badgeCode?: string;
  customJsonMeta?: Record<string, string | number | boolean>;
}

export interface SectionDefinition {
  type: string;
  name: string;
  category: SectionCategory;
  categoryLabel: string;
  defaultDensity: LayoutDensity;
  defaultMotion: MotionPreset;
  slotsCount: number;
  aspectHint: string;
  specSummary: string;
  version: string;
  defaultProps: SectionPropsData;
}

export interface SectionInstance {
  id: string;
  type: string;
  name: string;
  category: SectionCategory;
  visible: boolean;
  density: LayoutDensity;
  motionPreset: MotionPreset;
  media: SectionSlotMedia;
  props: SectionPropsData;
}

export interface ThemePresetItem {
  id: string;
  name: string;
  version: string;
  author: string;
  status: 'Live' | 'Draft';
  updatedAt: string;
  previewImageId: string;
  accentHex: string;
  osMode: OsVisualMode;
}

export interface StorePageRecord {
  id: string;
  title: string;
  handle: string;
  template: TemplatePageKey;
  visibility: 'Published' | 'Hidden';
  updatedAt: string;
  summary: string;
}

export interface BuilderTemplateExportPayload {
  schemaVersion: string;
  brand: 'HANDS & HEAD';
  exportedAt: string;
  activeTemplateKey: TemplatePageKey;
  templates: Record<TemplatePageKey, SectionInstance[]>;
  swarmPack?: {
    workflowsCount: number;
    recentWorkflows: unknown[];
    lastQaSummary?: {
      passedCount: number;
      totalChecks: number;
      zeroItalicsCompliant: boolean;
      schemaValid: boolean;
    };
  };
}
