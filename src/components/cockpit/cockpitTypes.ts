export type CockpitModuleId =
  | 'COMMAND_HOME'
  | 'SELLER_OS'
  | 'FEDERATED_CATALOG'
  | 'SUPPLIERS'
  | 'CUSTOMERS'
  | 'ORDERS'
  | 'FACTORY_SLA'
  | 'B2B_DEALS'
  | 'VAULT_REORDER'
  | 'AI_ADVISOR';

export type CmsGroupId = 'COMMAND' | 'CMS_COMMERCE' | 'NETWORK' | 'PRODUCTION_AI';

export interface SubMenuAction {
  id: string;
  label: string;
  badge?: string;
  subTab?: string;
  action?: 'OPEN_TECHPACK' | 'OPEN_VOICE' | 'OPEN_VAULT' | 'SYNC_DRIVE';
}

export interface CockpitModuleDef {
  id: CockpitModuleId;
  code: string;
  title: string;
  shortLabel: string;
  cmsGroup: CmsGroupId;
  cmsGroupLabel: string;
  defaultCount: string;
  accent: 'crimson' | 'lime';
  subActions: SubMenuAction[];
}

export const BRAND_ENTITIES = {
  parent: 'HANDS & HEAD',
  rawx: 'RAWx',
  arutemika: {
    name: 'Arutemika',
    domain: 'arutemika.com',
    descriptor: 'Independent Real Leather Exporter — Tech by HANDS & HEAD',
    sampleLeadTime: '7-10 days',
  },
  b2b: {
    domain: 'b2b.handsandhead.com',
    label: 'HANDS & HEAD B2B Portal',
  },
  d2c: {
    domain: 'd2c.handsandhead.com',
    label: 'HANDS & HEAD D2C Store',
  },
} as const;

export const COCKPIT_MODULES: CockpitModuleDef[] = [
  {
    id: 'COMMAND_HOME',
    code: '01',
    title: 'COMMAND HOME',
    shortLabel: 'Home',
    cmsGroup: 'COMMAND',
    cmsGroupLabel: 'Command OS',
    defaultCount: '10 MODS',
    accent: 'lime',
    subActions: [
      { id: 'overview', label: 'Operations Telemetry Grid', subTab: 'OVERVIEW' },
      { id: 'sla-jump', label: 'Jump to SLA Breaches', badge: 'LIVE' },
      { id: 'vault-open', label: 'Dual-Site Backup Vault', action: 'OPEN_VAULT' },
    ],
  },
  {
    id: 'SELLER_OS',
    code: '02',
    title: 'SELLER OS · DRIVE STUDIO',
    shortLabel: 'Seller OS',
    cmsGroup: 'CMS_COMMERCE',
    cmsGroupLabel: 'Shopify / CMS Studio',
    defaultCount: 'INBOX',
    accent: 'crimson',
    subActions: [
      { id: 'inbox', label: 'Drive Inbox & Grouper', subTab: 'INBOX', badge: 'RAW' },
      { id: 'draft', label: 'AI Drafts (Gemini Vision)', subTab: 'AI_DRAFT' },
      { id: 'approved', label: 'Pending Approval Queue', subTab: 'PENDING_APPROVAL' },
      { id: 'live', label: 'Published Live Feeds', subTab: 'PUBLISHED_LIVE', badge: '<50ms' },
      { id: 'bulk', label: 'Bulk Spreadsheet Editor', subTab: 'BULK_SHEET' },
    ],
  },
  {
    id: 'FEDERATED_CATALOG',
    code: '03',
    title: 'FEDERATED CATALOG',
    shortLabel: 'Catalog',
    cmsGroup: 'CMS_COMMERCE',
    cmsGroupLabel: 'Shopify / CMS Studio',
    defaultCount: 'LIVE',
    accent: 'lime',
    subActions: [
      { id: 'all', label: 'All Verified Products', subTab: 'ALL' },
      { id: 'arutemika', label: 'Arutemika Leather (Independent)', subTab: 'ARUTEMIKA' },
      { id: 'hh', label: 'HANDS & HEAD Catalog', subTab: 'HANDSANDHEAD' },
    ],
  },
  {
    id: 'ORDERS',
    code: '06',
    title: 'BUYER ORDERS & LEDGER',
    shortLabel: 'Orders',
    cmsGroup: 'CMS_COMMERCE',
    cmsGroupLabel: 'Shopify / CMS Studio',
    defaultCount: 'LEDGER',
    accent: 'lime',
    subActions: [
      { id: 'cards', label: 'Hover Order Cards', subTab: 'CARDS' },
      { id: 'ledger', label: 'Full Settlement Ledger', subTab: 'FULL_LEDGER' },
    ],
  },
  {
    id: 'SUPPLIERS',
    code: '04',
    title: 'SUPPLIERS REGISTRY',
    shortLabel: 'Exporters',
    cmsGroup: 'NETWORK',
    cmsGroupLabel: 'Trade Network',
    defaultCount: '2,749',
    accent: 'lime',
    subActions: [
      { id: 'cards', label: 'Industrial Crest Matrix', subTab: 'CARDS' },
      { id: 'dhaka', label: 'Dhaka / Gazipur Bonded', subTab: 'DHAKA' },
      { id: 'full', label: 'Full 2,749 Exporter Directory', subTab: 'FULL_TABLE' },
    ],
  },
  {
    id: 'CUSTOMERS',
    code: '05',
    title: 'CUSTOMER DIRECTORY',
    shortLabel: 'Patrons',
    cmsGroup: 'NETWORK',
    cmsGroupLabel: 'Trade Network',
    defaultCount: '15,254',
    accent: 'lime',
    subActions: [
      { id: 'cards', label: 'Patron Cohort Tiles', subTab: 'CARDS' },
      { id: 'vip', label: 'EU Export & VIP Accounts', subTab: 'VIP' },
      { id: 'full', label: 'Full Patron CRM Table', subTab: 'FULL_CRM' },
    ],
  },
  {
    id: 'B2B_DEALS',
    code: '08',
    title: 'B2B DEALS & CORPORATE',
    shortLabel: 'B2B Deals',
    cmsGroup: 'NETWORK',
    cmsGroupLabel: 'Trade Network',
    defaultCount: 'PIPELINE',
    accent: 'crimson',
    subActions: [
      { id: 'cards', label: 'Active Deal Pipeline', subTab: 'CARDS' },
      { id: 'engine', label: 'B2B Deal Closer Engine', subTab: 'DEAL_ENGINE' },
      { id: 'corp', label: 'Corporate Supplies & Gifts', subTab: 'CORPORATE' },
    ],
  },
  {
    id: 'FACTORY_SLA',
    code: '07',
    title: 'FACTORY FLOOR & SLA',
    shortLabel: 'Factory SLA',
    cmsGroup: 'PRODUCTION_AI',
    cmsGroupLabel: 'Production & AI',
    defaultCount: 'FLOOR',
    accent: 'crimson',
    subActions: [
      { id: 'cards', label: 'SLA Gauge Tiles', subTab: 'CARDS' },
      { id: 'tracker', label: 'Full Floor Tracker', subTab: 'FULL_TRACKER' },
      { id: 'techpack', label: 'Open Tech-Pack PO', action: 'OPEN_TECHPACK' },
      { id: 'voice', label: 'Voice PO Ingestion', action: 'OPEN_VOICE' },
    ],
  },
  {
    id: 'VAULT_REORDER',
    code: '09',
    title: 'VAULT & REORDER',
    shortLabel: 'Vault',
    cmsGroup: 'PRODUCTION_AI',
    cmsGroupLabel: 'Production & AI',
    defaultCount: 'MATERIALS',
    accent: 'lime',
    subActions: [
      { id: 'cards', label: 'Material & Trim Vault', subTab: 'CARDS' },
      { id: 'engine', label: 'Full Remittance & Deadstock', subTab: 'FULL_VAULT' },
    ],
  },
  {
    id: 'AI_ADVISOR',
    code: '10',
    title: 'AI PRODUCT ADVISOR',
    shortLabel: 'AI Studio',
    cmsGroup: 'PRODUCTION_AI',
    cmsGroupLabel: 'Production & AI',
    defaultCount: 'GEMINI',
    accent: 'crimson',
    subActions: [
      { id: 'prompts', label: 'Pre-Seeded Prompt Matrix', subTab: 'MATRIX' },
      { id: 'chat', label: 'Live Advisor Terminal', subTab: 'CHAT' },
    ],
  },
];

export function resolveModuleRoute(raw: string): CockpitModuleId | null {
  const s = (raw || '').trim().toUpperCase();
  if (!s || s === 'DEFAULT' || s === 'HOME' || s === 'COMMAND_HOME' || s === 'DASHBOARD') return 'COMMAND_HOME';
  if (s === 'SELLER_OS' || s === 'SELLEROS' || s === 'DRIVESYNC' || s === 'DRIVE_SYNC') return 'SELLER_OS';
  if (s === 'FEDERATED_CATALOG' || s === 'CATALOG' || s === 'PRODUCTS' || s === 'FEDERATED') return 'FEDERATED_CATALOG';
  if (s === 'SUPPLIERS' || s === 'EXPORTERS' || s === 'GARMENTS') return 'SUPPLIERS';
  if (s === 'CUSTOMERS' || s === 'CRM' || s === 'PATRONS') return 'CUSTOMERS';
  if (s === 'ORDERS' || s === 'LOGISTICS' || s === 'LOGISTICS_HUB' || s === 'SETTLEMENT') return 'ORDERS';
  if (s === 'FACTORY_SLA' || s === 'FACTORYSLA' || s === 'SLA' || s === 'FACTORY' || s === 'FLOOR_TRACKER') return 'FACTORY_SLA';
  if (s === 'B2B_DEALS' || s === 'B2B' || s === 'DEALS' || s === 'CORPORATESUPPLIES' || s === 'CORPORATE') return 'B2B_DEALS';
  if (s === 'VAULT_REORDER' || s === 'VAULT' || s === 'REORDER_VAULT' || s === 'INVENTORY') return 'VAULT_REORDER';
  if (s === 'AI_ADVISOR' || s === 'AI_ASSISTANT' || s === 'ASSISTANT' || s === 'AI') return 'AI_ADVISOR';
  return null;
}
