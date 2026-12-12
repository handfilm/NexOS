export interface NativeLiveSiteEntry {
  id: string;
  label: string;
  domain: string;
  url: string;
  kind: 'storefront' | 'b2b' | 'brand' | 'repo';
  badge: string;
  summary: string;
  highlightMetrics: string[];
  accentHex?: string;
}

export const NATIVE_LIVE_SITES: NativeLiveSiteEntry[] = [
  {
    id: 'rawx_storefront',
    label: 'RAWx',
    domain: 'rawx.handsandhead.com',
    url: 'https://rawx.handsandhead.com',
    kind: 'storefront',
    badge: '18-STAGE CINEMA',
    summary:
      'Flagship RAWx Hide & Steel trilingual storefront featuring 3-Reel Sync Theater, 5-Rail Slider Cinema, and locked 30+ SKU drops.',
    highlightMetrics: ['18 Living Stages', '420 GSM + 2.4mm Hide', 'Live Schema Sync'],
    accentHex: '#e11d48',
  },
  {
    id: 'arutemika_jp',
    label: 'ARUTEMIKA',
    domain: 'arutemika.com',
    url: 'https://arutemika.com',
    kind: 'brand',
    badge: 'INDEPENDENT EXPORTER',
    summary:
      'Independent Real Leather Exporter — Tech by HANDS & HEAD. Tokyo & EU structural mold atelier with 7–10 day sample turnaround.',
    highlightMetrics: ['Independent Leather Exporter', 'Tokyo / EU Mold Series', '7-10 Day Samples'],
    accentHex: '#facc15',
  },
  {
    id: 'storyboard',
    label: 'STORYBOARD',
    domain: 'storyboard.handsandhead.com',
    url: 'https://storyboard.handsandhead.com',
    kind: 'brand',
    badge: 'HANDFILM REELS',
    summary:
      'HANDFILM visual storyboard, 9:16 editorial cinema reels, and Dhaka leather atelier lookbook stage.',
    highlightMetrics: ['HANDFILM Reels', 'Lookbook Series IV', 'Live Media Sync'],
    accentHex: '#38bdf8',
  },
  {
    id: 'handsandhead_hub',
    label: 'HANDS & HEAD',
    domain: 'handsandhead.com',
    url: 'https://handsandhead.com',
    kind: 'brand',
    badge: 'ATELIER HUB',
    summary:
      'Primary Dhaka export atelier uniting full-grain leather manufacturing, HANDFILM reels, and wholesale inquiry capture.',
    highlightMetrics: ['Road 11 Banani', 'Hazaribagh Unit 04', 'LWG Gold Tannery'],
    accentHex: '#f4f4f5',
  },
  {
    id: 'b2b_export',
    label: 'B2B',
    domain: 'b2b.handsandhead.com',
    url: 'https://b2b.handsandhead.com',
    kind: 'b2b',
    badge: 'FOB / LC PORTAL',
    summary:
      'Export wholesale terminal for EU & Japan buyers managing MOQ specs, container lead times, and irrevocable LC documentation.',
    highlightMetrics: ['2,700+ Suppliers', '±1.2mm QA Spec', 'FOB Chattogram'],
    accentHex: '#10b981',
  },
  {
    id: 'shop_d2c',
    label: 'SHOP',
    domain: 'shop.handsandhead.com',
    url: 'https://shop.handsandhead.com',
    kind: 'storefront',
    badge: 'BDT VAULT',
    summary:
      'Bangladesh same-day D2C storefront powered by Nagad instant checkout, COD courier dispatch, and 15,000+ customer loyalty CRM.',
    highlightMetrics: ['15,000+ Customers', 'Same-Day Dhaka', 'Nagad + COD'],
    accentHex: '#fb923c',
  },
  {
    id: 'repo_hands_os',
    label: 'Repo: hands-and-head-os',
    domain: 'github.com/rakibhimon/hands-and-head-os',
    url: 'https://github.com/rakibhimon/hands-and-head-os',
    kind: 'repo',
    badge: 'CORE ENGINE',
    summary:
      'Admin OS core repository: IndexedDB zero-deviation vault, 6-agent AI Swarm + Local Brain, Eye of AI vision scanner, and webhook billing.',
    highlightMetrics: ['React 19 + TS', 'Zero Italics Spec', 'ARCH // RAKIB HIMON'],
  },
  {
    id: 'repo_rawx_theme',
    label: 'Repo: rawx-heavy-theme',
    domain: 'github.com/rakibhimon/rawx-heavy-theme',
    url: 'https://github.com/rakibhimon/rawx-heavy-theme',
    kind: 'repo',
    badge: 'THEME PACK OS',
    summary:
      'Portable RAWx Heavy Theme JSON & Shopify Liquid schema repository powering 18 storefront stages and BroadcastChannel instant publish.',
    highlightMetrics: ['RAWX_HEAVY_THEME_OS', 'Distant Shuffler +1/+200/+30', 'Liquid + JSON'],
  },
];

export const LIVE_DOMAIN_DOCK_SITES: NativeLiveSiteEntry[] = NATIVE_LIVE_SITES.filter(
  (site) => site.kind !== 'repo'
);
