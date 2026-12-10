export type ShopifyModuleId =
  | 'HOME'
  | 'ORDERS'
  | 'PRODUCTS'
  | 'CUSTOMERS'
  | 'GROWTH'
  | 'CONTENT'
  | 'MARKETS'
  | 'ANALYTICS'
  | 'AGENTIC'
  | 'ONLINE_STORE'
  | 'SUPPLIERS'
  | 'CHANNELS'
  | 'FINANCE'
  | 'AI_SETTINGS'
  | 'SETTINGS';

export type OrdersSubTab = 'orders' | 'drafts' | 'abandoned' | 'legacy_ledger';
export type ProductsSubTab = 'products' | 'collections' | 'inventory' | 'purchase_orders' | 'drive_studio' | 'catalog';
export type CustomersSubTab = 'customers' | 'companies';
export type GrowthSubTab = 'autopilot' | 'campaigns';
export type AnalyticsSubTab = 'analytics' | 'reports' | 'live_view';
export type OnlineStoreSubTab = 'overview' | 'pages' | 'preferences' | 'customizer';
export type SettingsSubTab = 'profile' | 'general' | 'plan' | 'shipping' | 'engines';

export interface ShopifySubNavItem {
  id: string;
  label: string;
}

export interface ShopifyNavItem {
  id: ShopifyModuleId;
  label: string;
  subLabel: string;
  badgeKey?: 'orders' | 'products' | 'customers' | 'suppliers' | 'channels';
  subItems?: ShopifySubNavItem[];
}

export const SHOPIFY_NAV_ITEMS: ShopifyNavItem[] = [
  { id: 'HOME', label: 'Home', subLabel: 'Sidekick & KPIs' },
  {
    id: 'ORDERS',
    label: 'Orders',
    subLabel: 'Orders, Drafts & Abandoned',
    badgeKey: 'orders',
    subItems: [
      { id: 'orders', label: 'All orders' },
      { id: 'drafts', label: 'Drafts' },
      { id: 'abandoned', label: 'Abandoned checkouts' },
      { id: 'legacy_ledger', label: 'Settlement ledger' },
    ],
  },
  {
    id: 'PRODUCTS',
    label: 'Products',
    subLabel: 'Catalog, Collections & Stock',
    badgeKey: 'products',
    subItems: [
      { id: 'products', label: 'All products' },
      { id: 'collections', label: 'Collections' },
      { id: 'inventory', label: 'Inventory' },
      { id: 'purchase_orders', label: 'Purchase orders' },
      { id: 'drive_studio', label: 'Drive Studio' },
      { id: 'catalog', label: 'Federated catalog' },
    ],
  },
  {
    id: 'CUSTOMERS',
    label: 'Customers',
    subLabel: 'ShopifyQL & Companies',
    badgeKey: 'customers',
    subItems: [
      { id: 'customers', label: 'Customers & Segments' },
      { id: 'companies', label: 'Companies (B2B)' },
    ],
  },
  {
    id: 'GROWTH',
    label: 'Growth',
    subLabel: 'Autopilot & Campaigns',
    subItems: [
      { id: 'autopilot', label: 'Autopilot' },
      { id: 'campaigns', label: 'Campaigns' },
    ],
  },
  {
    id: 'CONTENT',
    label: 'Content',
    subLabel: 'Files & Media Studio',
    subItems: [{ id: 'files', label: 'Files' }],
  },
  {
    id: 'MARKETS',
    label: 'Markets',
    subLabel: 'Catalogs & Price Lists',
  },
  {
    id: 'ANALYTICS',
    label: 'Analytics',
    subLabel: 'Reports & Live Globe',
    subItems: [
      { id: 'analytics', label: 'Analytics' },
      { id: 'reports', label: 'Reports' },
      { id: 'live_view', label: 'Live View' },
    ],
  },
  {
    id: 'AGENTIC',
    label: 'Agentic',
    subLabel: 'Knowledge Base & Swarm',
  },
  {
    id: 'ONLINE_STORE',
    label: 'Online Store',
    subLabel: 'Themes, Pages & Preferences',
    subItems: [
      { id: 'overview', label: 'Themes' },
      { id: 'pages', label: 'Pages' },
      { id: 'preferences', label: 'Preferences' },
      { id: 'customizer', label: 'Theme Customizer' },
    ],
  },
  {
    id: 'CHANNELS',
    label: 'Sales Channels',
    subLabel: 'B2B · Arutemika · Shop Vault',
    badgeKey: 'channels',
  },
  {
    id: 'SUPPLIERS',
    label: 'Exporters & SLA',
    subLabel: '2,749 Factories & Floor SLA',
    badgeKey: 'suppliers',
  },
  {
    id: 'FINANCE',
    label: 'Finance',
    subLabel: 'COD, ERP & Margins',
  },
  {
    id: 'SETTINGS',
    label: 'Settings',
    subLabel: 'Store, Shipping & Engines',
    subItems: [
      { id: 'profile', label: 'Rakib Himon' },
      { id: 'general', label: 'General' },
      { id: 'plan', label: 'Plan' },
      { id: 'shipping', label: 'Shipping & delivery' },
      { id: 'engines', label: 'System Engines' },
    ],
  },
];

export const CHANNEL_STOREFRONTS = [
  {
    id: 'b2b' as const,
    domain: 'b2b.handsandhead.com',
    name: 'HANDS & HEAD Wholesale B2B',
    feedUrl: '/api/seller-os/feeds/b2b-catalog.json',
    badge: 'ROW 01 · ROW 03 RAWx',
    accent: 'lime' as const,
    summary: 'Core volume leather manufacturing + Row 03 RAWx 280 GSM streetwear hook.',
  },
  {
    id: 'arutemika' as const,
    domain: 'arutemika.com',
    name: 'Arutemika Export Flagship',
    feedUrl: '/api/seller-os/feeds/arutemika-export.json',
    badge: 'INDEPENDENT EXPORTER',
    accent: 'crimson' as const,
    summary: 'Independent Real Leather Exporter — Tech by HANDS & HEAD (MOLD # · 7-10 day samples).',
  },
  {
    id: 'd2c' as const,
    domain: 'shop.handsandhead.com',
    name: 'Full Drop Vault',
    feedUrl: '/api/seller-os/feeds/shop-catalog.json',
    badge: 'BDT VAULT · CART + WA',
    accent: 'lime' as const,
    summary: 'Full Drop Vault retail catalog (Men, Women, Bags, Loafer, Sneaker, Polo, Sandal) with BDT ৳ & WhatsApp checkout.',
  },
];

export function openLegacyModuleFromCockpit(modName: string, onSwitchToClassic: () => void) {
  onSwitchToClassic();
  setTimeout(() => {
    const w = window as any;
    if (typeof w.openAppModule === 'function') {
      w.openAppModule(modName);
    }
  }, 60);
}
