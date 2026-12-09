export type SellerOsStage =
  | 'INBOX'
  | 'AI_DRAFT'
  | 'PENDING_APPROVAL'
  | 'PUBLISHED_LIVE'
  | 'ARCHIVED';

export type SellerChannelId =
  | 'b2b.handsandhead.com'
  | 'arutemika.com'
  | 'd2c.handsandhead.com';

export type B2bShowcaseRow = 'ROW_01_MANUFACTURING' | 'ROW_03_RAWX_HOOK';

export interface SellerOsMediaAngle {
  id: string;
  fileId: string;
  filename: string;
  thumbnailUrl: string;
  driveUrl: string;
}

export interface SellerOsVariantRow {
  id: string;
  sku: string;
  color: string;
  size: string;
  gradeOrGsm: string;
  hardwareFinish: string;
  priceBdt: number;
  fobUsd: number;
  stock: number;
}

export interface SellerOsVolumeTier {
  label: '50-199 pcs' | '200-499 pcs' | '500+ pcs';
  minQty: number;
  unitPriceFobUsd: number;
  unitPriceBdt: number;
}

export interface SellerOsProduct {
  id: string;
  groupKey: string;
  sku: string;
  moldNumber: string;
  title: string;
  handle: string;
  category: string;
  materialSpec: string;
  leatherGrade: string;
  sampleLeadTime: string;
  retailPriceBdt: number;
  fobPriceUsd: number;
  moq: number;
  stock: number;
  stage: SellerOsStage;
  channels: {
    b2b: boolean;
    arutemika: boolean;
    d2c: boolean;
  };
  b2bRow: B2bShowcaseRow;
  isRawxTagged: boolean;
  angles: SellerOsMediaAngle[];
  variants: SellerOsVariantRow[];
  volumeLadder: [SellerOsVolumeTier, SellerOsVolumeTier, SellerOsVolumeTier];
  aiEnriched?: boolean;
  updatedAt: string;
}

export interface GitHubPublishConfig {
  enabled: boolean;
  owner: string;
  repo: string;
  branch: string;
  path: string;
  sessionToken?: string;
}

export function sanitizeChannelIsolation(product: SellerOsProduct): SellerOsProduct {
  // Enforce Arutemika strict isolation:
  // Independent Real Leather Exporter — Tech by HANDS & HEAD; NEVER tag with RAWx.
  if (product.channels.arutemika) {
    return {
      ...product,
      isRawxTagged: false,
      b2bRow: product.b2bRow === 'ROW_03_RAWX_HOOK' ? 'ROW_01_MANUFACTURING' : product.b2bRow,
      sampleLeadTime: product.sampleLeadTime || '7-10 days',
    };
  }
  return product;
}

export function extractGroupPrefix(filename: string, rawCode?: string): string {
  const base = (filename || rawCode || '').trim().replace(/\.[^/.]+$/, '');
  // Match MOLD-14_1, MOLD-14-02, RAWX-JKT-001__BLACK__L__01 -> group key
  const dunder = base.split('__')[0];
  if (dunder && dunder !== base) return dunder.toUpperCase();
  const suffixStripped = base.replace(/(?:[_-](?:angle|view|img|photo)?\d{1,2}|_\d+)$/i, '');
  return (suffixStripped || base || 'HH-STAGED').toUpperCase();
}
