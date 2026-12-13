import {
  AdminCustomer,
  AdminOrder,
  AdminProduct,
  AnalyticsSnapshot,
  BranchDefinition,
  DiscountRule,
  MarketRegionConfig,
  StoreSettingsState,
} from '../types/admin';
import { MediaAssetItem, StorePageRecord, ThemePresetItem } from '../types/builder';
import {
  buildLockedAdminCustomers,
  buildLockedAdminOrders,
  buildLockedAdminProducts,
  LOCKED_CORE_AD_SPEND,
  LOCKED_CORE_FUNNEL_EVENTS,
  LOCKED_CORE_ORDERS,
  LOCKED_CORE_PRODUCTS,
} from './lockedCodebaseCore';

export const BRANCH_DEFINITIONS: BranchDefinition[] = [
  {
    id: 'ALL',
    label: 'HANDS & HEAD · All Branch',
    shortLabel: 'All Branch',
    domain: 'admin.handsandhead.com',
    currency: 'BDT',
    fxPerUsd: 120,
  },
  {
    id: 'BD_D2C',
    label: 'Bangladesh D2C Vault',
    shortLabel: 'BD D2C Vault',
    domain: 'shop.handsandhead.com',
    currency: 'BDT',
    fxPerUsd: 120,
  },
  {
    id: 'EU_WHOLESALE',
    label: 'EU Wholesale & Boutique',
    shortLabel: 'EU Wholesale',
    domain: 'eu.handsandhead.com',
    currency: 'EUR',
    fxPerUsd: 0.93,
  },
  {
    id: 'JP_EXPORT',
    label: 'Japan Export Capsule',
    shortLabel: 'Japan Export',
    domain: 'jp.handsandhead.com',
    currency: 'JPY',
    fxPerUsd: 152,
  },
];

export const MEDIA_POOL: MediaAssetItem[] = [
  {
    id: 'media-atelier-hero',
    title: 'Dhaka Atelier Flagship Frame',
    url: '/src/assets/images/atelier_hero_banner_1796943730584.jpg',
    kind: 'editorial',
    aspect: '16:9',
    brand: 'HANDS & HEAD',
    durationSec: 18,
    specTag: '4K CINEMA · ANILINE',
  },
  {
    id: 'media-handfilm-bench',
    title: 'HANDFILM Leather Workbench',
    url: '/src/assets/images/handfilm_leather_atelier_1797036846433.jpg',
    kind: 'reel',
    aspect: '16:9',
    brand: 'HANDFILM',
    durationSec: 24,
    specTag: 'REEL 01 · SKIVING',
  },
  {
    id: 'media-rawx-hoodie',
    title: 'RAWx 420 GSM Concrete Stage',
    url: '/src/assets/images/rawx_hoodie_editorial_1797036847767.jpg',
    kind: 'editorial',
    aspect: '3:4',
    brand: 'RAWx',
    durationSec: 14,
    specTag: '420 GSM · LOOPBACK',
  },
  {
    id: 'media-handfilm-portrait',
    title: 'HANDFILM Crossbody Lookbook',
    url: '/src/assets/images/handfilm_lookbook_portrait_1797036845055.jpg',
    kind: 'reel',
    aspect: '9:16',
    brand: 'HANDFILM',
    durationSec: 19,
    specTag: '9:16 VERTICAL REEL',
  },
  {
    id: 'media-rawx-duffel',
    title: 'Buffalo Weekender Duffel',
    url: '/src/assets/images/rawx_duffel_showcase_1797036845752.jpg',
    kind: 'product',
    aspect: '4:3',
    brand: 'HANDS & HEAD',
    specTag: '1.8MM FULL-GRAIN',
  },
  {
    id: 'media-rawx-hardware',
    title: '316L & Solid Brass Buckles',
    url: '/src/assets/images/rawx_hardware_macro_1797036847939.jpg',
    kind: 'hardware',
    aspect: '1:1',
    brand: 'RAWx',
    specTag: '316L MILLED STEEL',
  },
  {
    id: 'media-hh-wallet',
    title: 'Saddle-Stitched Bi-Fold',
    url: '/src/assets/images/leather_wallet_studio_1796943730028.jpg',
    kind: 'product',
    aspect: '4:3',
    brand: 'HANDS & HEAD',
    specTag: 'VEG-TAN COWHIDE',
  },
  {
    id: 'media-hh-belt',
    title: 'Brushed Brass Atelier Belt',
    url: '/src/assets/images/leather_belt_studio_1796943729590.jpg',
    kind: 'product',
    aspect: '4:3',
    brand: 'HANDS & HEAD',
    specTag: '3.5MM BRIDLE',
  },
  {
    id: 'media-rawx-tee',
    title: 'RAWx 280 GSM Boxy Tee',
    url: '/src/assets/images/heavyweight_tee_studio_1796943730360.jpg',
    kind: 'product',
    aspect: '4:3',
    brand: 'RAWx',
    specTag: '280 GSM COMBED',
  },
  {
    id: 'media-hh-folio',
    title: 'Executive Passport Folio',
    url: '/src/assets/images/passport_folio_studio_1796943731540.jpg',
    kind: 'product',
    aspect: '4:3',
    brand: 'HANDS & HEAD',
    specTag: 'BURNISHED EDGE',
  },
];

export const INITIAL_ORDERS: AdminOrder[] = buildLockedAdminOrders();

export const INITIAL_PRODUCTS: AdminProduct[] = buildLockedAdminProducts();

export const INITIAL_CUSTOMERS: AdminCustomer[] = buildLockedAdminCustomers();

export const INITIAL_MARKETS: MarketRegionConfig[] = [
  {
    id: 'mkt-bd',
    name: 'Bangladesh Domestic Vault',
    branchId: 'BD_D2C',
    currency: 'BDT',
    markupPct: 0,
    dutiesMode: 'Included',
    activeSkus: INITIAL_PRODUCTS.length,
    complianceStandard: 'BSTI · Local COD',
    enabled: true,
  },
  {
    id: 'mkt-eu',
    name: 'European Union Wholesale',
    branchId: 'EU_WHOLESALE',
    currency: 'EUR',
    markupPct: 14,
    dutiesMode: 'DDP Ready',
    activeSkus: 0,
    complianceStandard: 'REACH · EUDR',
    enabled: true,
  },
  {
    id: 'mkt-jp',
    name: 'Japan Concept Retail',
    branchId: 'JP_EXPORT',
    currency: 'JPY',
    markupPct: 22,
    dutiesMode: 'EXW / FOB',
    activeSkus: 0,
    complianceStandard: 'JIS Textile',
    enabled: true,
  },
];

export const INITIAL_DISCOUNTS: DiscountRule[] = [
  {
    id: 'dsc-1',
    code: 'RAWX420DROP',
    title: 'RAWx Heavyweight Launch Allocation',
    type: 'Percentage',
    valueLabel: '12% OFF',
    minRequirement: 'Min ৳5,000',
    redemptions: 184,
    active: true,
    branchScope: 'BD_D2C',
  },
  {
    id: 'dsc-2',
    code: 'EUTIER250',
    title: 'EU B2B 250+ Units Volume Rebate',
    type: 'B2B Volume Tier',
    valueLabel: '18% FOB',
    minRequirement: 'Min 250 units',
    redemptions: 27,
    active: true,
    branchScope: 'EU_WHOLESALE',
  },
  {
    id: 'dsc-3',
    code: 'DHAKAEXPRESS',
    title: 'Dhaka Same-Day Courier Credit',
    type: 'Fixed BDT',
    valueLabel: '৳100 OFF',
    minRequirement: 'Any D2C order',
    redemptions: 412,
    active: true,
    branchScope: 'BD_D2C',
  },
  {
    id: 'dsc-4',
    code: 'JPCAPSULE10',
    title: 'Tokyo Concept Store Sample Credit',
    type: 'Percentage',
    valueLabel: '10% OFF',
    minRequirement: 'Min 100 units',
    redemptions: 19,
    active: false,
    branchScope: 'JP_EXPORT',
  },
];

const _adImpressions = LOCKED_CORE_AD_SPEND.reduce((s, a) => s + a.impressions, 0);
const _adClicks = LOCKED_CORE_AD_SPEND.reduce((s, a) => s + a.clicks, 0);
const _adPurchases = LOCKED_CORE_AD_SPEND.reduce((s, a) => s + a.purchases, 0);
const _ordersRevenue = LOCKED_CORE_ORDERS.reduce((s, o) => s + o.totalBdt, 0);
const _ordersCount = LOCKED_CORE_ORDERS.length;

export const INITIAL_ANALYTICS: AnalyticsSnapshot = {
  sessions30d: _adClicks,
  conversionRatePct: _adClicks > 0 ? Number(((_ordersCount / _adClicks) * 100).toFixed(2)) : 0,
  avgOrderValueBdt: _ordersCount > 0 ? Math.round(_ordersRevenue / _ordersCount) : 0,
  revenue30dBdt: _ordersRevenue,
  viewportShare: {
    desktop: 100,
    tablet: 0,
    mobile: 0,
  },
  sectionEngagement: LOCKED_CORE_FUNNEL_EVENTS.map((ev) => ({
    sectionName: ev.clip_title,
    category: ev.subdomain,
    dwellSec: 0,
    ctrPct: 0,
  })),
  funnelSteps: [
    { label: 'Ad Impressions', sessions: _adImpressions, pct: 100 },
    {
      label: 'Tracked Link Clicks',
      sessions: _adClicks,
      pct: _adImpressions > 0 ? Number(((_adClicks / _adImpressions) * 100).toFixed(2)) : 0,
    },
    {
      label: 'Ad Attributed Purchases',
      sessions: _adPurchases,
      pct: _adClicks > 0 ? Number(((_adPurchases / _adClicks) * 100).toFixed(2)) : 0,
    },
    {
      label: 'Codebase Orders Recorded',
      sessions: _ordersCount,
      pct: _adClicks > 0 ? Number(((_ordersCount / _adClicks) * 100).toFixed(2)) : 0,
    },
  ],
};
void LOCKED_CORE_PRODUCTS;

export const INITIAL_THEMES: ThemePresetItem[] = [
  {
    id: 'thm-handfilm-rawx',
    name: 'HANDFILM × RAWx Cinema 2.0',
    version: 'v4.2.0',
    author: 'ARCH // RAKIB HIMON',
    status: 'Live',
    updatedAt: 'Published 14m ago',
    previewImageId: 'media-atelier-hero',
    accentHex: '#e11d48',
    osMode: 'AI Command Stage',
  },
  {
    id: 'thm-atelier-minimal',
    name: 'Dhaka Obsidian Monograph',
    version: 'v3.8.1',
    author: 'HANDS & HEAD Studio',
    status: 'Draft',
    updatedAt: 'Saved 2h ago',
    previewImageId: 'media-handfilm-bench',
    accentHex: '#facc15',
    osMode: 'Builder Studio',
  },
  {
    id: 'thm-eu-wholesale',
    name: 'Arutemika B2B Trade Desk',
    version: 'v2.4.0',
    author: 'Export Engineering',
    status: 'Draft',
    updatedAt: 'Saved yesterday',
    previewImageId: 'media-rawx-duffel',
    accentHex: '#18181b',
    osMode: 'Classic OS',
  },
];

export const INITIAL_PAGES: StorePageRecord[] = [
  {
    id: 'pg-home',
    title: 'Flagship Drop Home',
    handle: '/',
    template: 'Home',
    visibility: 'Published',
    updatedAt: 'Today · 14:20',
    summary: 'Full-bleed cinema hero, vertical reel theater, RAWx 420 GSM drop grid, B2B specs.',
  },
  {
    id: 'pg-rawx',
    title: 'RAWx Heavyweight Collection',
    handle: '/collections/rawx',
    template: 'Collection',
    visibility: 'Published',
    updatedAt: 'Today · 11:05',
    summary: '420 GSM hoodies, 280 GSM boxy tees, and GSM comparison matrix.',
  },
  {
    id: 'pg-duffel',
    title: 'Obsidian Buffalo Weekender PDP',
    handle: '/products/obsidian-weekender',
    template: 'Product',
    visibility: 'Published',
    updatedAt: 'Yesterday',
    summary: 'Shop-the-look hotspots, 316L hardware breakdown, B2B MOQ tier pricing.',
  },
  {
    id: 'pg-story',
    title: 'HANDFILM Dhaka Atelier Story',
    handle: '/pages/atelier-film',
    template: 'Story',
    visibility: 'Published',
    updatedAt: '2d ago',
    summary: 'Editorial chapter split, vertical theater reels, REACH & LWG compliance telemetry.',
  },
];

export const INITIAL_SETTINGS: StoreSettingsState = {
  storeName: 'HANDS & HEAD',
  primaryDomain: 'admin.handsandhead.com',
  supportEmail: 'atelier@handsandhead.com',
  dhakaHubAddress: 'Road 11, Banani · Hazaribagh Tannery Unit 04, Dhaka 1213',
  passwordProtected: false,
  seoTitle: 'HANDS & HEAD — Full-Grain Leathercraft & RAWx Heavyweight Apparel',
  seoDescription: 'Dhaka atelier manufacturing full-grain vegetable-tanned leather goods and 420 GSM RAWx apparel for D2C and EU/Japan wholesale.',
  analyticsCode: 'G-HHRAWX2026',
};
