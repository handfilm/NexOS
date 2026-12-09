export type ShopifyModuleId =
  | 'HOME'
  | 'ORDERS'
  | 'PRODUCTS'
  | 'CUSTOMERS'
  | 'SUPPLIERS'
  | 'CHANNELS'
  | 'FINANCE'
  | 'AI_SETTINGS';

export interface ShopifyNavItem {
  id: ShopifyModuleId;
  label: string;
  subLabel: string;
  badgeKey?: 'orders' | 'products' | 'customers' | 'suppliers' | 'channels';
}

export const SHOPIFY_NAV_ITEMS: ShopifyNavItem[] = [
  { id: 'HOME', label: 'Home', subLabel: "Today's Sales & Sync" },
  { id: 'ORDERS', label: 'Orders', subLabel: 'POS & Packing Slips', badgeKey: 'orders' },
  { id: 'PRODUCTS', label: 'Products', subLabel: 'Drive Studio & Stock', badgeKey: 'products' },
  { id: 'CUSTOMERS', label: 'Customers', subLabel: 'VIP & WhatsApp', badgeKey: 'customers' },
  { id: 'SUPPLIERS', label: 'Suppliers', subLabel: 'Exporters & SLA', badgeKey: 'suppliers' },
  { id: 'CHANNELS', label: 'Sales Channels', subLabel: 'B2B · Arutemika · Shop Vault', badgeKey: 'channels' },
  { id: 'FINANCE', label: 'Finance', subLabel: 'ERP, COD & Analytics' },
  { id: 'AI_SETTINGS', label: 'AI & Settings', subLabel: 'Gemini, Voice & Vault' },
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
