export const STUDIO_IMAGES = {
  wallet: '/src/assets/images/leather_wallet_studio_1796943730028.jpg',
  belt: '/src/assets/images/leather_belt_studio_1796943729590.jpg',
  tee: '/src/assets/images/heavyweight_tee_studio_1796943730360.jpg',
  heroBanner: '/src/assets/images/atelier_hero_banner_1796943730584.jpg',
  folio: '/src/assets/images/passport_folio_studio_1796943731540.jpg',
} as const;

export interface AdminProductItem {
  id: string;
  sku: string;
  title: string;
  status: 'Active' | 'Draft' | 'Archived';
  category: string;
  vendor: string;
  priceBdt: number;
  compareAtBdt?: number;
  costBdt: number;
  available: number;
  committed: number;
  onHand: number;
  incoming: number;
  location: string;
  channels: number;
  sales30d: number;
  unitsSold30d: number;
  image: string;
  tags: string[];
  description?: string;
}

export interface AdminCollectionItem {
  id: string;
  title: string;
  type: 'Automated' | 'Manual';
  description: string;
  rules: string[];
  productIds: string[];
  image: string;
  publishedOnline: boolean;
  updatedAt: string;
}

export interface PurchaseOrderLine {
  id: string;
  productId: string;
  sku: string;
  title: string;
  supplierSku: string;
  qty: number;
  cost: number;
  taxPct: number;
}

export interface PurchaseOrderRecord {
  id: string;
  poNumber: string;
  status: 'Draft' | 'Ordered' | 'Received';
  supplierName: string;
  supplierId: string;
  destination: string;
  estimatedArrival: string;
  referenceNumber: string;
  noteToSupplier: string;
  paymentTerms: string;
  currency: string;
  tags: string[];
  shippingCost: number;
  lines: PurchaseOrderLine[];
  createdAt: string;
}

export interface DraftOrderRecord {
  id: string;
  draftNumber: string;
  customerName: string;
  customerEmail: string;
  itemsSummary: string;
  status: 'Open' | 'Invoice sent' | 'Completed';
  totalBdt: number;
  createdAt: string;
}

export interface AbandonedCheckoutRecord {
  id: string;
  checkoutId: string;
  customerName: string;
  emailOrPhone: string;
  region: string;
  itemsSummary: string;
  recoveryStatus: 'Not sent' | 'Email sent' | 'WhatsApp sent' | 'Recovered';
  totalBdt: number;
  abandonedAt: string;
}

export interface B2BCompanyRecord {
  id: string;
  name: string;
  status: 'Approved' | 'Pending approval' | 'Ordering paused';
  orderingAllowed: boolean;
  paymentTerms: 'Net 30' | 'Net 45' | '50% Advance' | 'Due on fulfillment';
  country: string;
  locations: { id: string; name: string; city: string; taxId?: string }[];
  contacts: { id: string; name: string; email: string; role: string }[];
  ordersCount: number;
  totalSalesUsd: number;
  catalogAssigned: string;
}

export interface GrowthCampaign {
  id: string;
  trackingId: string;
  name: string;
  status: 'Draft' | 'Active' | 'Paused';
  channel: 'Meta Ads' | 'Google Search' | 'WhatsApp Flow' | 'Instagram Reels' | 'Email Newsletter';
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  budgetBdt: number;
  spentBdt: number;
  revenueBdt: number;
  sessions: number;
  orders: number;
  dateRange: 'Last 7 days' | 'Last 30 days' | 'Last 90 days';
  attributionModel: 'Last click' | 'First click' | 'Linear';
  autoMatchRule: string;
  activities: { id: string; timestamp: string; label: string; detail: string }[];
}

export interface AutopilotConfig {
  enabled: boolean;
  regions: string[];
  languages: string[];
  targetCacBdt: number;
  monthlyCapBdt: number;
  autoApproveCreative: boolean;
  autoPauseUnderRoas: number;
  channels: { id: string; name: string; connected: boolean; spendSharePct: number }[];
}

export interface MediaFileItem {
  id: string;
  name: string;
  folder: string;
  type: 'image' | 'video' | 'document';
  mime: string;
  sizeLabel: string;
  dimensions: string;
  url: string;
  altText: string;
  focalPoint: { x: number; y: number };
  bgColor: string;
  rotation: number;
  flipH: boolean;
  cropPreset: 'original' | '1:1' | '4:3' | '16:9';
  widthPx: number;
  heightPx: number;
  uploadedAt: string;
}

export interface MarketCatalogItem {
  id: string;
  name: string;
  status: 'Active' | 'Draft';
  markets: string[];
  currency: 'BDT' | 'EUR' | 'USD' | 'GBP' | 'JPY';
  adjustmentType: 'Increase' | 'Decrease';
  adjustmentPct: number;
  rolloutStatus: 'Live everywhere' | 'Staged 50%' | 'Scheduled';
  overrides: { sku: string; title: string; basePrice: number; overridePrice: number }[];
}

export interface AgenticKnowledgeState {
  about: string;
  brandDescription: string;
  targetAudience: string;
  brandsAndProducts: string[];
  customFacts: { id: string; label: string; value: string; published: boolean }[];
  policies: { id: string; title: string; status: 'Verified' | 'Needs review'; updatedAt: string }[];
  channels: { id: string; name: string; status: 'Connected' | 'Syncing' | 'Paused'; indexedItems: number }[];
  lastScannedAt: string;
}

export interface StorePageItem {
  id: string;
  title: string;
  handle: string;
  contentHtml: string;
  seoTitle: string;
  seoDescription: string;
  visibility: 'visible' | 'hidden' | 'scheduled';
  publishDate: string;
  template: 'Default page' | 'Contact' | 'Atelier Lookbook' | 'B2B Wholesale';
  updatedAt: string;
}

export interface StorePreferencesState {
  privateMode: boolean;
  storePassword: string;
  passwordMessage: string;
  restrictB2bOnly: boolean;
  homePageTitle: string;
  metaDescription: string;
  socialImage: string;
  automaticHreflang: boolean;
  autoRedirectCountry: boolean;
  autoRedirectLanguage: boolean;
}

export interface DraftThemeItem {
  id: string;
  name: string;
  version: string;
  author: string;
  updatedAt: string;
  isLive: boolean;
  accentColor: string;
  previewImage: string;
  badges: string[];
}

export interface ThemeSection {
  id: string;
  type: 'hero' | 'featured_collection' | 'blog_carousel' | 'pull_quote' | 'custom_liquid' | 'newsletter';
  name: string;
  visible: boolean;
  settings: Record<string, any>;
}

export interface ThemeCustomizerState {
  activeThemeId: string;
  previewPage: 'Home page' | 'Product page' | 'Collection page' | 'About page';
  header: {
    announcementText: string;
    showAnnouncement: boolean;
    stickyHeader: boolean;
    logoText: string;
    menuItems: string[];
    bgColor: string;
  };
  sections: ThemeSection[];
  footer: {
    brandNote: string;
    showNewsletter: boolean;
    showPaymentIcons: boolean;
    copyrightText: string;
  };
}

export interface AdminSettingsState {
  profile: {
    name: string;
    email: string;
    role: string;
    phone: string;
    twoFactorEnabled: boolean;
  };
  general: {
    storeName: string;
    legalName: string;
    contactEmail: string;
    supportPhone: string;
    address: string;
    city: string;
    country: string;
    currency: string;
    timezone: string;
    orderPrefix: string;
  };
  plan: {
    name: string;
    priceMonthlyUsd: number;
    billingCycle: 'Monthly' | 'Annual';
    nextBillingDate: string;
    staffSeatsUsed: number;
    staffSeatsLimit: number;
  };
  shipping: {
    profiles: {
      id: string;
      name: string;
      origin: string;
      zones: { id: string; name: string; countries: string; rateLabel: string; eta: string }[];
    }[];
    packages: { id: string; name: string; dimensions: string; weightLimit: string; isDefault: boolean }[];
    localDeliveryDhaka: boolean;
    localDeliveryFeeBdt: number;
    atelierPickupEnabled: boolean;
    pickupAddress: string;
  };
}

export interface AdminPersistedState {
  products: AdminProductItem[];
  collections: AdminCollectionItem[];
  purchaseOrders: PurchaseOrderRecord[];
  draftOrders: DraftOrderRecord[];
  abandonedCheckouts: AbandonedCheckoutRecord[];
  companies: B2BCompanyRecord[];
  autopilot: AutopilotConfig;
  campaigns: GrowthCampaign[];
  files: MediaFileItem[];
  folders: string[];
  markets: MarketCatalogItem[];
  agentic: AgenticKnowledgeState;
  pages: StorePageItem[];
  preferences: StorePreferencesState;
  themes: DraftThemeItem[];
  customizer: ThemeCustomizerState;
  settings: AdminSettingsState;
  storePublic: boolean;
}

const STORAGE_KEY = 'hh_shopify_admin_engine_v2';

export function getDefaultAdminState(): AdminPersistedState {
  return {
    storePublic: true,
    products: [
      {
        id: 'prod-hh-wlt-01',
        sku: 'HH-WLT-01',
        title: 'Full-Grain Aniline Bi-Fold Wallet',
        status: 'Active',
        category: 'Leather Goods',
        vendor: 'HANDS & HEAD',
        priceBdt: 2800,
        compareAtBdt: 3400,
        costBdt: 1120,
        available: 84,
        committed: 14,
        onHand: 98,
        incoming: 120,
        location: 'Dhaka Atelier Vault',
        channels: 4,
        sales30d: 184800,
        unitsSold30d: 66,
        image: STUDIO_IMAGES.wallet,
        tags: ['Men', 'Leather Goods', 'Best Seller', 'Aniline'],
        description: 'Hand-burnished chestnut full-grain cowhide crafted in our Dhaka atelier.',
      },
      {
        id: 'prod-hh-blt-03',
        sku: 'HH-BLT-03',
        title: 'Executive Leather Belt (Brushed Brass)',
        status: 'Active',
        category: 'Leather Goods',
        vendor: 'Arutemika',
        priceBdt: 3200,
        compareAtBdt: 3800,
        costBdt: 1340,
        available: 42,
        committed: 8,
        onHand: 50,
        incoming: 60,
        location: 'Dhaka Atelier Vault',
        channels: 3,
        sales30d: 124800,
        unitsSold30d: 39,
        image: STUDIO_IMAGES.belt,
        tags: ['Men', 'Belts', '316L Brass', 'Arutemika'],
        description: 'Vegetable-tanned strap with solid brushed brass buckle and 7-day sample turnaround.',
      },
      {
        id: 'prod-rx-tee-01',
        sku: 'RX-TEE-280',
        title: 'RAWx 280 GSM Heavyweight Boxy Tee',
        status: 'Active',
        category: 'Apparel',
        vendor: 'RAWx',
        priceBdt: 1850,
        costBdt: 680,
        available: 196,
        committed: 24,
        onHand: 220,
        incoming: 300,
        location: 'Gazipur Bonded Hub',
        channels: 3,
        sales30d: 266400,
        unitsSold30d: 144,
        image: STUDIO_IMAGES.tee,
        tags: ['RAWx', '280 GSM', 'Streetwear', 'Men'],
        description: 'Compact ring-spun 280 GSM combed cotton jersey engineered for architectural drape.',
      },
      {
        id: 'prod-hh-fol-04',
        sku: 'HH-FOL-04',
        title: 'Cognac Passport Folio & Travel Organizer',
        status: 'Active',
        category: 'Travel & Folios',
        vendor: 'Arutemika',
        priceBdt: 3800,
        compareAtBdt: 4500,
        costBdt: 1520,
        available: 19,
        committed: 6,
        onHand: 25,
        incoming: 80,
        location: 'Dhaka Atelier Vault',
        channels: 4,
        sales30d: 106400,
        unitsSold30d: 28,
        image: STUDIO_IMAGES.folio,
        tags: ['Bags', 'Travel', 'Cognac', 'EUDR'],
        description: 'Export-grade travel organizer with dedicated passport sleeve and 4 RFID-shielded slots.',
      },
      {
        id: 'prod-hh-crd-02',
        sku: 'HH-CRD-02',
        title: 'Minimalist Cardholder — Aniline Tan',
        status: 'Draft',
        category: 'Leather Goods',
        vendor: 'HANDS & HEAD',
        priceBdt: 1450,
        costBdt: 540,
        available: 11,
        committed: 2,
        onHand: 13,
        incoming: 100,
        location: 'Dhaka Atelier Vault',
        channels: 2,
        sales30d: 31900,
        unitsSold30d: 22,
        image: STUDIO_IMAGES.wallet,
        tags: ['Leather Goods', 'Minimalist'],
        description: 'Slim 5-pocket cardholder with waxed linen saddle stitching.',
      },
    ],
    collections: [
      {
        id: 'col-leather',
        title: 'Full-Grain Atelier Leather',
        type: 'Automated',
        description: 'Vegetable-tanned and aniline leather essentials crafted in Dhaka.',
        rules: ['Category equals Leather Goods', 'Tag includes Aniline OR EUDR'],
        productIds: ['prod-hh-wlt-01', 'prod-hh-blt-03', 'prod-hh-fol-04', 'prod-hh-crd-02'],
        image: STUDIO_IMAGES.wallet,
        publishedOnline: true,
        updatedAt: '2026-12-09T10:15:00Z',
      },
      {
        id: 'col-rawx',
        title: 'RAWx 280 GSM Heavyweight Drop',
        type: 'Manual',
        description: 'Limited architectural heavyweight knitwear and studio essentials.',
        rules: ['Manual curation (RAWx isolated from Arutemika)'],
        productIds: ['prod-rx-tee-01'],
        image: STUDIO_IMAGES.tee,
        publishedOnline: true,
        updatedAt: '2026-12-08T14:30:00Z',
      },
      {
        id: 'col-arutemika',
        title: 'Arutemika Export Capsule',
        type: 'Automated',
        description: 'Independent Real Leather Exporter — Tech by HANDS & HEAD.',
        rules: ['Vendor equals Arutemika', 'Exclude tag RAWx'],
        productIds: ['prod-hh-blt-03', 'prod-hh-fol-04'],
        image: STUDIO_IMAGES.folio,
        publishedOnline: true,
        updatedAt: '2026-12-10T08:00:00Z',
      },
    ],
    purchaseOrders: [
      {
        id: 'po-8812',
        poNumber: 'PO-2026-8812',
        status: 'Ordered',
        supplierName: 'Bengal Tannery & Craft Ltd.',
        supplierId: 'sup-bengal-01',
        destination: 'Dhaka Atelier Vault',
        estimatedArrival: '2026-12-22',
        referenceNumber: 'REF-NL-AUTUMN-09',
        noteToSupplier: 'Ensure Chromium VI < 3ppm REACH test certificate accompanies drum lot.',
        paymentTerms: '50% Advance · 50% on QC',
        currency: 'BDT (৳)',
        tags: ['EUDR', 'Aniline', 'Q4-Restock'],
        shippingCost: 4500,
        lines: [
          {
            id: 'pol-1',
            productId: 'prod-hh-wlt-01',
            sku: 'HH-WLT-01',
            title: 'Full-Grain Aniline Bi-Fold Wallet',
            supplierSku: 'BT-WLT-CHESTNUT',
            qty: 120,
            cost: 1080,
            taxPct: 5,
          },
          {
            id: 'pol-2',
            productId: 'prod-hh-fol-04',
            sku: 'HH-FOL-04',
            title: 'Cognac Passport Folio & Travel Organizer',
            supplierSku: 'BT-FOL-COGNAC',
            qty: 80,
            cost: 1480,
            taxPct: 5,
          },
        ],
        createdAt: '2026-12-05T11:20:00Z',
      },
    ],
    draftOrders: [
      {
        id: 'draft-101',
        draftNumber: '#D1042',
        customerName: 'Van Der Berg Concept Store',
        customerEmail: 'buying@vanderberg.nl',
        itemsSummary: '60× Full-Grain Wallet, 40× Executive Belt',
        status: 'Invoice sent',
        totalBdt: 288000,
        createdAt: '2026-12-09T16:40:00Z',
      },
      {
        id: 'draft-102',
        draftNumber: '#D1043',
        customerName: 'Aarong Heritage Pop-up',
        customerEmail: 'merch@heritagebd.com',
        itemsSummary: '35× RAWx 280 GSM Heavyweight Tee',
        status: 'Open',
        totalBdt: 64750,
        createdAt: '2026-12-10T09:15:00Z',
      },
    ],
    abandonedCheckouts: [
      {
        id: 'ab-201',
        checkoutId: '#CHK-9914',
        customerName: 'Tanvir Ahmed',
        emailOrPhone: '+880 1711-884210',
        region: 'Banani, Dhaka',
        itemsSummary: '1× Cognac Passport Folio, 1× Aniline Wallet',
        recoveryStatus: 'Not sent',
        totalBdt: 6600,
        abandonedAt: '2 hours ago',
      },
      {
        id: 'ab-202',
        checkoutId: '#CHK-9910',
        customerName: 'Elena Rostova',
        emailOrPhone: 'elena@ateliernord.de',
        region: 'Berlin, Germany',
        itemsSummary: '2× Executive Leather Belt (Brushed Brass)',
        recoveryStatus: 'Email sent',
        totalBdt: 6400,
        abandonedAt: 'Yesterday, 19:12',
      },
    ],
    companies: [
      {
        id: 'comp-nl-01',
        name: 'Amsterdam Leather Collective B.V.',
        status: 'Approved',
        orderingAllowed: true,
        paymentTerms: 'Net 30',
        country: 'Netherlands',
        locations: [
          { id: 'loc-1', name: 'Keizersgracht Flagship', city: 'Amsterdam', taxId: 'NL859201441B01' },
          { id: 'loc-2', name: 'Rotterdam Bonded Depot', city: 'Rotterdam', taxId: 'NL859201441B02' },
        ],
        contacts: [
          { id: 'con-1', name: 'Hendrik Bakker', email: 'h.bakker@amsterdamleather.nl', role: 'Head of Buying' },
          { id: 'con-2', name: 'Sanne de Vries', email: 'finance@amsterdamleather.nl', role: 'AP Finance' },
        ],
        ordersCount: 14,
        totalSalesUsd: 84200,
        catalogAssigned: 'EU Export B2B Tier-1',
      },
      {
        id: 'comp-de-02',
        name: 'Kulturhaus Berlin Apparel GmbH',
        status: 'Approved',
        orderingAllowed: true,
        paymentTerms: '50% Advance',
        country: 'Germany',
        locations: [{ id: 'loc-3', name: 'Mitte Showroom', city: 'Berlin', taxId: 'DE312994810' }],
        contacts: [{ id: 'con-3', name: 'Lukas Weber', email: 'lukas@kulturhaus-berlin.de', role: 'Creative Buyer' }],
        ordersCount: 7,
        totalSalesUsd: 41650,
        catalogAssigned: 'RAWx Wholesale EU',
      },
      {
        id: 'comp-jp-03',
        name: 'Aoyama Craft Trading Co.',
        status: 'Pending approval',
        orderingAllowed: false,
        paymentTerms: 'Net 45',
        country: 'Japan',
        locations: [{ id: 'loc-4', name: 'Minato-ku Studio', city: 'Tokyo' }],
        contacts: [{ id: 'con-4', name: 'Kenji Takahashi', email: 'k.takahashi@aoyamacraft.jp', role: 'Sourcing Director' }],
        ordersCount: 2,
        totalSalesUsd: 12900,
        catalogAssigned: 'Arutemika Japan Capsule',
      },
    ],
    autopilot: {
      enabled: true,
      regions: ['Bangladesh (Dhaka · Chattogram)', 'Netherlands', 'Germany', 'United Kingdom'],
      languages: ['English', 'Bengali', 'Dutch', 'German'],
      targetCacBdt: 420,
      monthlyCapBdt: 150000,
      autoApproveCreative: false,
      autoPauseUnderRoas: 2.4,
      channels: [
        { id: 'ch-wa', name: 'WhatsApp Catalog Flow', connected: true, spendSharePct: 35 },
        { id: 'ch-meta', name: 'Meta Reels & Advantage+', connected: true, spendSharePct: 40 },
        { id: 'ch-google', name: 'Google Shopping & Search', connected: true, spendSharePct: 20 },
        { id: 'ch-shop', name: 'Shop App Campaigns', connected: false, spendSharePct: 5 },
      ],
    },
    campaigns: [
      {
        id: 'cmp-winter-vault',
        trackingId: 'HH-CMP-26W-01',
        name: 'Winter Leather Vault · Dhaka & EU',
        status: 'Active',
        channel: 'Meta Ads',
        utmSource: 'meta',
        utmMedium: 'paid_social',
        utmCampaign: 'winter_leather_vault_2026',
        budgetBdt: 85000,
        spentBdt: 52400,
        revenueBdt: 318600,
        sessions: 14820,
        orders: 112,
        dateRange: 'Last 30 days',
        attributionModel: 'Last click',
        autoMatchRule: 'utm_campaign CONTAINS "winter_leather_vault"',
        activities: [
          { id: 'act-1', timestamp: 'Today, 14:20', label: 'ROAS threshold exceeded (6.08x)', detail: 'Autopilot reallocated +৳5,000 from low-performing ad set.' },
          { id: 'act-2', timestamp: 'Yesterday, 11:05', label: 'Creative refreshed', detail: 'Added studio hero wallet shot (leather_wallet_studio).' },
        ],
      },
      {
        id: 'cmp-rawx-drop',
        trackingId: 'RX-CMP-280-04',
        name: 'RAWx 280 GSM Heavyweight Launch',
        status: 'Draft',
        channel: 'Instagram Reels',
        utmSource: 'instagram',
        utmMedium: 'reels',
        utmCampaign: 'rawx_280gsm_drop',
        budgetBdt: 45000,
        spentBdt: 0,
        revenueBdt: 0,
        sessions: 0,
        orders: 0,
        dateRange: 'Last 30 days',
        attributionModel: 'Last click',
        autoMatchRule: 'utm_campaign EQUALS "rawx_280gsm_drop"',
        activities: [
          { id: 'act-3', timestamp: 'Today, 09:40', label: 'Draft created', detail: 'Awaiting final video cut approval before launch.' },
        ],
      },
    ],
    folders: ['Studio Products', 'Showroom Hero', 'Tech Packs & PDFs', 'Campaign Reels'],
    files: [
      {
        id: 'file-01',
        name: 'leather-wallet-chestnut-hero.jpg',
        folder: 'Studio Products',
        type: 'image',
        mime: 'image/jpeg',
        sizeLabel: '1.24 MB',
        dimensions: '1600 × 1200',
        url: STUDIO_IMAGES.wallet,
        altText: 'Handcrafted full-grain aniline chestnut leather bi-fold wallet on travertine stone',
        focalPoint: { x: 50, y: 50 },
        bgColor: '#FFFFFF',
        rotation: 0,
        flipH: false,
        cropPreset: '4:3',
        widthPx: 1600,
        heightPx: 1200,
        uploadedAt: '2026-12-10',
      },
      {
        id: 'file-02',
        name: 'executive-belt-brass-coil.jpg',
        folder: 'Studio Products',
        type: 'image',
        mime: 'image/jpeg',
        sizeLabel: '1.18 MB',
        dimensions: '1600 × 1200',
        url: STUDIO_IMAGES.belt,
        altText: 'Dark espresso vegetable-tanned leather belt with brushed brass buckle on limestone',
        focalPoint: { x: 52, y: 48 },
        bgColor: '#FFFFFF',
        rotation: 0,
        flipH: false,
        cropPreset: '4:3',
        widthPx: 1600,
        heightPx: 1200,
        uploadedAt: '2026-12-10',
      },
      {
        id: 'file-03',
        name: 'rawx-280gsm-charcoal-tee.jpg',
        folder: 'Studio Products',
        type: 'image',
        mime: 'image/jpeg',
        sizeLabel: '1.31 MB',
        dimensions: '1600 × 1200',
        url: STUDIO_IMAGES.tee,
        altText: 'Folded charcoal 280 GSM heavyweight cotton t-shirt on travertine surface',
        focalPoint: { x: 50, y: 50 },
        bgColor: '#FFFFFF',
        rotation: 0,
        flipH: false,
        cropPreset: '4:3',
        widthPx: 1600,
        heightPx: 1200,
        uploadedAt: '2026-12-10',
      },
      {
        id: 'file-04',
        name: 'hands-and-head-showroom-banner.jpg',
        folder: 'Showroom Hero',
        type: 'image',
        mime: 'image/jpeg',
        sizeLabel: '1.86 MB',
        dimensions: '1920 × 1080',
        url: STUDIO_IMAGES.heroBanner,
        altText: 'Minimalist leathercraft and apparel showroom with travertine shelving and daylight',
        focalPoint: { x: 50, y: 45 },
        bgColor: '#F5F3EE',
        rotation: 0,
        flipH: false,
        cropPreset: '16:9',
        widthPx: 1920,
        heightPx: 1080,
        uploadedAt: '2026-12-10',
      },
      {
        id: 'file-05',
        name: 'arutemika-passport-folio-cognac.jpg',
        folder: 'Studio Products',
        type: 'image',
        mime: 'image/jpeg',
        sizeLabel: '1.15 MB',
        dimensions: '1600 × 1200',
        url: STUDIO_IMAGES.folio,
        altText: 'Cognac full-grain leather passport folio open with travel documents',
        focalPoint: { x: 50, y: 50 },
        bgColor: '#FFFFFF',
        rotation: 0,
        flipH: false,
        cropPreset: '4:3',
        widthPx: 1600,
        heightPx: 1200,
        uploadedAt: '2026-12-10',
      },
    ],
    markets: [
      {
        id: 'mkt-bd',
        name: 'Bangladesh D2C Vault',
        status: 'Active',
        markets: ['Dhaka', 'Chattogram', 'Sylhet', 'Nationwide'],
        currency: 'BDT',
        adjustmentType: 'Increase',
        adjustmentPct: 0,
        rolloutStatus: 'Live everywhere',
        overrides: [
          { sku: 'HH-WLT-01', title: 'Full-Grain Aniline Bi-Fold Wallet', basePrice: 2800, overridePrice: 2800 },
          { sku: 'RX-TEE-280', title: 'RAWx 280 GSM Heavyweight Boxy Tee', basePrice: 1850, overridePrice: 1850 },
        ],
      },
      {
        id: 'mkt-eu',
        name: 'European Union Wholesale & Boutique',
        status: 'Active',
        markets: ['Netherlands', 'Germany', 'France', 'Spain'],
        currency: 'EUR',
        adjustmentType: 'Increase',
        adjustmentPct: 12,
        rolloutStatus: 'Live everywhere',
        overrides: [
          { sku: 'HH-WLT-01', title: 'Full-Grain Aniline Bi-Fold Wallet', basePrice: 22, overridePrice: 24.5 },
          { sku: 'HH-FOL-04', title: 'Cognac Passport Folio & Travel Organizer', basePrice: 30, overridePrice: 34 },
        ],
      },
      {
        id: 'mkt-jp',
        name: 'Japan Export Capsule (Arutemika)',
        status: 'Draft',
        markets: ['Tokyo', 'Osaka', 'Kyoto'],
        currency: 'JPY',
        adjustmentType: 'Increase',
        adjustmentPct: 18,
        rolloutStatus: 'Scheduled',
        overrides: [
          { sku: 'HH-BLT-03', title: 'Executive Leather Belt (Brushed Brass)', basePrice: 3800, overridePrice: 4480 },
        ],
      },
    ],
    agentic: {
      about: 'Hands & Head is a Dhaka-based full-grain leathercraft atelier, heavyweight apparel studio (RAWx 280 GSM), and certified B2B exporter serving European and global boutiques.',
      brandDescription: 'Every leather piece is cut from vegetable-tanned or aniline cowhide, edge-burnished by hand, and backed by REACH Annex XVII, LWG Gold-partner, and EUDR geolocation compliance.',
      targetAudience: 'Discerning D2C collectors in Bangladesh and independent European/Japanese fashion & leatherwear buyers ordering 50–1,000+ pcs.',
      brandsAndProducts: ['HANDS & HEAD', 'Arutemika (Independent Exporter)', 'RAWx 280 GSM', 'Full-Grain Wallets', 'Brushed Brass Belts', 'Passport Folios'],
      customFacts: [
        { id: 'fact-1', label: 'Dhaka Courier SLA', value: 'Inside Dhaka ৳80 (24h), Express ৳100 (6h), Nationwide ৳150.', published: true },
        { id: 'fact-2', label: 'Sample Turnaround', value: 'Arutemika leather sample molds ship in 7–10 business days.', published: true },
        { id: 'fact-3', label: 'Wholesale Volume Tiers', value: '50–199 pcs (Standard FOB), 200–499 pcs (-12%), 500+ pcs (-24%).', published: false },
      ],
      policies: [
        { id: 'pol-ship', title: 'Shipping & Export Customs Policy', status: 'Verified', updatedAt: 'Dec 2026' },
        { id: 'pol-ret', title: '14-Day Atelier Return & Exchange', status: 'Verified', updatedAt: 'Dec 2026' },
        { id: 'pol-eudr', title: 'EU Deforestation (EUDR) & REACH Dossier', status: 'Verified', updatedAt: 'Dec 2026' },
        { id: 'pol-priv', title: 'GDPR & Buyer Data Privacy', status: 'Needs review', updatedAt: 'Nov 2026' },
      ],
      channels: [
        { id: 'ag-shop', name: 'Shop App & Shopify Storefront', status: 'Connected', indexedItems: 48 },
        { id: 'ag-chatgpt', name: 'Agentic Commerce Feeds (JSON)', status: 'Connected', indexedItems: 48 },
        { id: 'ag-wa', name: 'WhatsApp Sidekick Concierge', status: 'Connected', indexedItems: 112 },
      ],
      lastScannedAt: '2026-12-10T11:30:00Z',
    },
    pages: [
      {
        id: 'pg-about',
        title: 'Our Dhaka Atelier & Craftsmanship',
        handle: 'our-atelier',
        contentHtml: '<h2>Crafted in Dhaka. Worn Worldwide.</h2><p>Hands &amp; Head pairs full-grain vegetable-tanned hides with 280 GSM compact cotton knitwear. Every seam is stress-tested to AQL 2.5 export tolerances.</p><ul><li>100% Full-Grain Cowhide</li><li>REACH &amp; EUDR Traceable</li><li>7–10 Day Sample Turnaround</li></ul>',
        seoTitle: 'Dhaka Leather Atelier & Craftsmanship — HANDS & HEAD',
        seoDescription: 'Discover how Hands & Head produces full-grain leather wallets, belts, and heavyweight apparel in Dhaka for global D2C and B2B markets.',
        visibility: 'visible',
        publishDate: '2026-12-01',
        template: 'Atelier Lookbook',
        updatedAt: '2026-12-09 15:10',
      },
      {
        id: 'pg-wholesale',
        title: 'B2B Wholesale & Private Label Export',
        handle: 'b2b-wholesale',
        contentHtml: '<h2>Partner With Verified Bangladeshi Manufacturing</h2><p>Minimum order quantities start at 50 units per colorway with 3-tier FOB Dhaka pricing in EUR, USD, GBP, and JPY.</p>',
        seoTitle: 'B2B Leather & Apparel Wholesale — HANDS & HEAD',
        seoDescription: 'Direct factory FOB quotes, custom mold development, and EUDR-compliant leather manufacturing from Dhaka.',
        visibility: 'visible',
        publishDate: '2026-12-04',
        template: 'B2B Wholesale',
        updatedAt: '2026-12-08 11:45',
      },
      {
        id: 'pg-contact',
        title: 'Contact & Banani Showroom Appointments',
        handle: 'contact',
        contentHtml: '<p>Visit our Dhaka showroom or request a WhatsApp video inspection of raw leather hides and fabric GSM swatches.</p>',
        seoTitle: 'Contact HANDS & HEAD Dhaka Showroom',
        seoDescription: 'Book a private showroom appointment or connect with our export merchandising desk.',
        visibility: 'hidden',
        publishDate: '2026-12-15',
        template: 'Contact',
        updatedAt: '2026-12-10 08:20',
      },
    ],
    preferences: {
      privateMode: false,
      storePassword: 'ATELIER2026',
      passwordMessage: 'Our winter archive drop is currently reserved for private buyers. Enter your access code below.',
      restrictB2bOnly: false,
      homePageTitle: 'HANDS & HEAD — Full-Grain Leather Goods & Heavyweight Apparel',
      metaDescription: 'Shop handcrafted full-grain aniline leather wallets, brushed brass belts, passport folios, and 280 GSM heavyweight tees directly from our Dhaka atelier.',
      socialImage: STUDIO_IMAGES.heroBanner,
      automaticHreflang: true,
      autoRedirectCountry: true,
      autoRedirectLanguage: false,
    },
    themes: [
      {
        id: 'thm-dawn-atelier',
        name: 'Dawn Atelier Pro',
        version: 'v15.2.0',
        author: 'Hands & Head Studio',
        updatedAt: 'Updated 2 hours ago',
        isLive: true,
        accentColor: '#1A1A1A',
        previewImage: STUDIO_IMAGES.heroBanner,
        badges: ['OS 2.0', 'LCP 1.4s'],
      },
      {
        id: 'thm-arutemika-minimal',
        name: 'Arutemika Lookbook Edition',
        version: 'v4.1.0',
        author: 'Hands & Head Studio',
        updatedAt: 'Saved yesterday',
        isLive: false,
        accentColor: '#7C4A2D',
        previewImage: STUDIO_IMAGES.folio,
        badges: ['Editorial', 'B2B Ready'],
      },
      {
        id: 'thm-rawx-brutal',
        name: 'RAWx Heavy Drop Grid',
        version: 'v2.4.0',
        author: 'RAWx Lab',
        updatedAt: 'Saved Dec 6',
        isLive: false,
        accentColor: '#111827',
        previewImage: STUDIO_IMAGES.tee,
        badges: ['280 GSM', 'High Contrast'],
      },
    ],
    customizer: {
      activeThemeId: 'thm-dawn-atelier',
      previewPage: 'Home page',
      header: {
        announcementText: 'Complimentary Dhaka Express delivery on orders over ৳5,000 · Worldwide DHL Export',
        showAnnouncement: true,
        stickyHeader: true,
        logoText: 'HANDS & HEAD',
        menuItems: ['Leather Goods', 'RAWx Drop', 'Arutemika', 'Our Atelier'],
        bgColor: '#FFFFFF',
      },
      sections: [
        {
          id: 'sec-hero',
          type: 'hero',
          name: 'Hero Banner',
          visible: true,
          settings: {
            eyebrow: 'DHAKA ATELIER · WINTER VAULT',
            heading: 'Tactile Full-Grain Leather & Architectural Cotton',
            subheading: 'Hand-burnished cowhide accessories and 280 GSM compact jersey engineered for daily permanence.',
            ctaLabel: 'Explore Winter Vault',
            secondaryCtaLabel: 'B2B Wholesale',
            image: STUDIO_IMAGES.heroBanner,
            overlayOpacity: 45,
          },
        },
        {
          id: 'sec-featured',
          type: 'featured_collection',
          name: 'Featured Collection Grid',
          visible: true,
          settings: {
            heading: 'Atelier Signatures',
            subheading: 'Direct from Dhaka craftsmen · Same-day dispatch inside Dhaka',
            columns: 4,
            showPrices: true,
            showQuickAdd: true,
          },
        },
        {
          id: 'sec-quote',
          type: 'pull_quote',
          name: 'Pull Quote',
          visible: true,
          settings: {
            quote: '“Every edge is hand-waxed and burnished until the hide seals naturally—zero plastic edge paint, built to develop patina for decades.”',
            attribution: 'Rakib Himon · Founder & Creative Director, HANDS & HEAD',
            bgColor: '#F5F4F0',
          },
        },
        {
          id: 'sec-blog',
          type: 'blog_carousel',
          name: 'Blog Posts Carousel',
          visible: true,
          settings: {
            heading: 'From the Atelier Journal',
            posts: [
              { title: 'Inside Our Vegetable-Tanned Hide Selection', date: 'Dec 2026', readTime: '4 min read', image: STUDIO_IMAGES.wallet },
              { title: 'Why 280 GSM Ring-Spun Cotton Holds Its Structure', date: 'Nov 2026', readTime: '3 min read', image: STUDIO_IMAGES.tee },
              { title: 'EU REACH & EUDR Traceability in Bangladesh Leathercraft', date: 'Nov 2026', readTime: '5 min read', image: STUDIO_IMAGES.belt },
            ],
          },
        },
        {
          id: 'sec-liquid',
          type: 'custom_liquid',
          name: 'Custom Liquid',
          visible: true,
          settings: {
            heading: 'Export Readiness Strip',
            liquidCode: '<div style="padding:14px 20px;background:#1A1A1A;color:#FFF;border-radius:8px;display:flex;justify-content:space-between;align-items:center;font-size:12px;"><span><strong>{{ shop.name }}</strong> · Verified BSCI, REACH &amp; EUDR Export Division</span><span>MOQ 50+ pcs · FOB Dhaka</span></div>',
          },
        },
      ],
      footer: {
        brandNote: 'Hands & Head — Dhaka Leather Atelier, RAWx Knitwear & Global B2B Export.',
        showNewsletter: true,
        showPaymentIcons: true,
        copyrightText: '© 2026 HANDS & HEAD. All rights reserved.',
      },
    },
    settings: {
      profile: {
        name: 'Rakib Himon',
        email: 'admin@handsandhead.com',
        role: 'Store Owner · Nexus Root Operator',
        phone: '+880 1974-518600',
        twoFactorEnabled: true,
      },
      general: {
        storeName: 'Hands & Head',
        legalName: 'Hands & Head Leathercraft & Apparel Ltd.',
        contactEmail: 'admin@handsandhead.com',
        supportPhone: '+880 1974-518600',
        address: 'House 24, Road 11, Banani',
        city: 'Dhaka 1213',
        country: 'Bangladesh',
        currency: 'BDT (৳)',
        timezone: '(GMT+06:00) Asia/Dhaka',
        orderPrefix: '#HH-',
      },
      plan: {
        name: 'Shopify Plus · Enterprise Nexus',
        priceMonthlyUsd: 299,
        billingCycle: 'Annual',
        nextBillingDate: 'Jan 15, 2027',
        staffSeatsUsed: 6,
        staffSeatsLimit: 15,
      },
      shipping: {
        profiles: [
          {
            id: 'prof-general',
            name: 'General Atelier & Apparel Profile',
            origin: 'Banani Atelier & Gazipur Bonded Hub',
            zones: [
              { id: 'z-dhaka', name: 'Inside Dhaka Metro', countries: 'Bangladesh (Dhaka)', rateLabel: '৳80 Standard · ৳100 Express', eta: '6–24 hours' },
              { id: 'z-bd', name: 'Bangladesh Nationwide', countries: 'Chattogram, Sylhet, Rajshahi, Khulna', rateLabel: '৳150 Steadfast / RedX COD', eta: '48–72 hours' },
              { id: 'z-eu', name: 'European Union Export', countries: 'NL, DE, FR, ES, IT, UK', rateLabel: '€18 DHL Express · Free > €250', eta: '3–5 business days' },
            ],
          },
        ],
        packages: [
          { id: 'pkg-1', name: 'Atelier Rigid Gift Box (Medium)', dimensions: '24 × 18 × 8 cm', weightLimit: '1.5 kg', isDefault: true },
          { id: 'pkg-2', name: 'Export Master Carton (25 pcs)', dimensions: '60 × 40 × 35 cm', weightLimit: '18.0 kg', isDefault: false },
        ],
        localDeliveryDhaka: true,
        localDeliveryFeeBdt: 80,
        atelierPickupEnabled: true,
        pickupAddress: 'Banani Flagship Atelier, Road 11, Dhaka',
      },
    },
  };
}

export function loadAdminState(): AdminPersistedState {
  const fallback = getDefaultAdminState();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      ...fallback,
      ...parsed,
      autopilot: { ...fallback.autopilot, ...(parsed.autopilot || {}) },
      agentic: { ...fallback.agentic, ...(parsed.agentic || {}) },
      preferences: { ...fallback.preferences, ...(parsed.preferences || {}) },
      customizer: { ...fallback.customizer, ...(parsed.customizer || {}) },
      settings: {
        profile: { ...fallback.settings.profile, ...(parsed.settings?.profile || {}) },
        general: { ...fallback.settings.general, ...(parsed.settings?.general || {}) },
        plan: { ...fallback.settings.plan, ...(parsed.settings?.plan || {}) },
        shipping: { ...fallback.settings.shipping, ...(parsed.settings?.shipping || {}) },
      },
    };
  } catch {
    return fallback;
  }
}

export function saveAdminState(state: AdminPersistedState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}
