export type SellerOsStage =
  | 'INBOX'
  | 'AI_DRAFT'
  | 'PENDING_APPROVAL'
  | 'PUBLISHED_LIVE'
  | 'ARCHIVED';

export type SellerChannelId =
  | 'b2b.handsandhead.com'
  | 'arutemika.com'
  | 'shop.handsandhead.com';

export type PromoVerticalTag =
  | 'Lingerie'
  | 'Harness'
  | 'Leather Goods'
  | 'Jackets'
  | 'Bracelets';

export const PROMO_VERTICAL_TAGS: PromoVerticalTag[] = [
  'Lingerie',
  'Harness',
  'Leather Goods',
  'Jackets',
  'Bracelets',
];

export const SHOP_VAULT_TAGS = [
  'Men',
  'Women',
  'Bags',
  'Loafer',
  'Sneaker',
  'Polo',
  'Sandal',
] as const;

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

export interface SellerOsMediaVideo {
  clipId: string;
  title: string;
  r2Url: string;
  channel?: string;
}

export interface SellerOsProduct {
  id: string;
  groupKey: string;
  sku: string;
  moldNumber: string;
  title: string;
  handle: string;
  category: string;
  verticalTag?: PromoVerticalTag;
  vaultTags?: string[];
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
  attachedVideo?: SellerOsMediaVideo;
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

export function classifyProductVertical(text: string): {
  verticalTag: PromoVerticalTag;
  vaultTags: string[];
} {
  const s = String(text || '').toUpperCase();
  const vaultTags: string[] = [];
  if (s.includes('WOMEN') || s.includes('LINGERIE') || s.includes('LADIES')) vaultTags.push('Women');
  else vaultTags.push('Men');
  if (s.includes('BAG') || s.includes('TOTE') || s.includes('BRIEF')) vaultTags.push('Bags');
  if (s.includes('LOAFER') || s.includes('MOLD')) vaultTags.push('Loafer');
  if (s.includes('SNEAKER')) vaultTags.push('Sneaker');
  if (s.includes('POLO')) vaultTags.push('Polo');
  if (s.includes('SANDAL')) vaultTags.push('Sandal');

  if (s.includes('LINGERIE') || s.includes('CORSET') || s.includes('BODYSUIT')) {
    return { verticalTag: 'Lingerie', vaultTags: Array.from(new Set(['Women', ...vaultTags])) };
  }
  if (s.includes('HARNESS') || s.includes('CHOKER') || s.includes('STRAP')) {
    return { verticalTag: 'Harness', vaultTags };
  }
  if (s.includes('JACKET') || s.includes('BIKER') || s.includes('COAT') || s.includes('POLO')) {
    return { verticalTag: 'Jackets', vaultTags };
  }
  if (s.includes('BRACELET') || s.includes('CUFF') || s.includes('RAWX')) {
    return { verticalTag: 'Bracelets', vaultTags };
  }
  return { verticalTag: 'Leather Goods', vaultTags };
}

export function sanitizeChannelIsolation(product: SellerOsProduct): SellerOsProduct {
  // Enforce Arutemika strict isolation:
  // Independent Real Leather Exporter — Tech by HANDS & HEAD; NEVER tag with RAWx.
  if (product.channels.arutemika) {
    return {
      ...product,
      isRawxTagged: false,
      title: product.title.replace(/\brawx\b/gi, '').replace(/\s{2,}/g, ' ').trim(),
      b2bRow: product.b2bRow === 'ROW_03_RAWX_HOOK' ? 'ROW_01_MANUFACTURING' : product.b2bRow,
      sampleLeadTime: product.sampleLeadTime || '7-10 days',
    };
  }
  return product;
}

export function extractGroupPrefix(filename: string, rawCode?: string): string {
  const base = (filename || rawCode || '').trim().replace(/\.[^/.]+$/, '');
  const dunder = base.split('__')[0];
  if (dunder && dunder !== base) return dunder.toUpperCase();
  const suffixStripped = base.replace(/(?:[_-](?:angle|view|img|photo)?\d{1,2}|_\d+)$/i, '');
  return (suffixStripped || base || 'HH-STAGED').toUpperCase();
}
