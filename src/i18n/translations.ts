import {
  BranchId,
  LayoutDensity,
  LocaleCode,
  MotionPreset,
  OnlineStoreSubView,
  OsVisualMode,
  PrimaryNavId,
  SectionCategory,
  SectionInstance,
  SectionPropsData,
  ShellMode,
  TemplatePageKey,
  ViewportMode,
} from '../types/builder';
import { OrderExportChannel, OrderFulfillmentStatus } from '../types/admin';

const EN_DICT = {
  // Top Utility Bar
  toggleNavTitle: 'Toggle navigation',
  collapseRail: 'Collapse rail',
  expandRail: 'Expand rail',
  searchPlaceholder: 'Search SKUs, orders, buyers, sections, presets...',
  shellOverview: 'Overview',
  shellMarketplace: 'Marketplace',
  shellCustomizer: 'Customizer',
  dramaticShuffleTitle: 'Dramatic media shuffle (↻)',
  jsonSchemaTitle: 'Export / Import JSON Schema Pack (↓)',
  resetWorkspaceTitle: 'Clear / Reset workspace overlays (✕)',
  openCustomizerTitle: 'Open Live Customizer',
  classicTerminal: 'Classic Terminal',
  banglaToggleTitle: 'Switch language to বাংলা',
  banglaToggleBadge: 'বাংলা',

  // Command Search Modal
  commandIndex: 'Command Index',
  escToClose: 'ESC to close',
  commandEmpty: 'No matching records or section presets.',
  adminWorkspace: 'Admin Workspace',
  grpNavigation: 'Navigation',
  grpSectionPreset: 'Section Preset',
  grpSku: 'SKU',
  grpOrder: 'Order',
  grpBuyer: 'Buyer',

  // Home Dashboard
  commandOverview: 'Command Overview',
  activeHomeSections: 'Active Home Sections',
  sectionMarketplaceBtn: 'Section Marketplace',
  liveCustomizerBtn: 'Live Customizer',
  grossPipeline: 'Gross Pipeline',
  activeOrdersSuffix: 'active orders',
  fulfillmentQueue: 'Fulfillment Queue',
  awaitingDispatch: 'Awaiting Dhaka / EU dispatch',
  conversionRate: 'Conversion Rate',
  sessions30dSuffix: 'sessions · 30d',
  lowStockAlerts: 'Low Stock Alerts',
  thresholdUnits: 'Threshold ≤ 20 units',
  orderSnapshotTitle: 'Order & Fulfillment Snapshot',
  quickSectionJumps: 'Quick Section Jumps',
  inventoryPulse: 'RAWx & Leather Inventory Pulse',
  unitsLabel: 'units',

  // Orders Panel
  ordersTitle: 'Orders',
  ordersSubtitle: 'records · D2C Dhaka COD & B2B Export Queue',
  filterOrdersPlaceholder: 'Filter order # or buyer...',
  allLabel: 'All',
  thOrder: 'Order',
  thBuyerDest: 'Buyer & Destination',
  thChannel: 'Channel',
  thSkus: 'SKUs',
  thPayment: 'Payment',
  thFulfillment: 'Fulfillment',
  thTotal: 'Total',
  thAction: 'Action',
  noOrdersMatch: 'No orders match active filters.',
  advanceTo: 'Advance to',

  // Products Panel
  productsTitle: 'Products',
  productsSubtitle: 'SKUs · GSM / Full-Grain Caliper & MOQ Specs',
  searchSkuPlaceholder: 'Search SKU or GSM...',
  tableViewTitle: 'Table view',
  gridViewTitle: 'Grid view',
  thProduct: 'Product',
  thSku: 'SKU',
  thGsmHide: 'GSM / Hide',
  thHardware: 'Hardware',
  thMoq: 'MOQ',
  thPriceFob: 'D2C / FOB',
  thStock: 'Stock',
  thQuick: 'Quick',
  pcsLabel: 'pcs',
  inStockLabel: 'in stock',
  d2cPriceLabel: 'D2C Price',
  fobExportLabel: 'FOB Export',
  moqLeadLabel: 'MOQ / Lead',

  // Customers Panel
  customersTitle: 'Customers',
  customersSubtitle: 'accounts · D2C Patrons & B2B Export Buyers',
  searchBuyerPlaceholder: 'Search buyer or city...',
  thAccount: 'Account',
  thSegment: 'Segment',
  thLocation: 'Location',
  thOrdersCount: 'Orders',
  thLifetimeVol: 'Lifetime Volume',
  thLastActive: 'Last Active',

  // Content Panel
  contentTitle: 'Content',
  contentSubtitle: 'studio assets · HANDFILM Reels, Lookbooks & Metaobjects',
  shuffleMediaBtn: 'Shuffle Storefront Media',
  mediaAll: 'All Media',
  mediaReels: 'Cinema Reels',
  mediaLookbooks: 'Lookbooks',
  mediaProducts: 'Studio Products',
  mediaHardware: 'Hardware Plates',

  // Markets Panel
  marketsTitle: 'Markets',
  marketsSubtitle: 'Regional catalogs · Currency & Export Markup Controls',
  activeCatalogLabel: 'Active Catalog',
  priceMarkupLabel: 'Price Markup',
  skusCountSuffix: 'SKUs',

  // Analytics Panel
  analyticsTitle: 'Analytics',
  analyticsSubtitle: 'Conversion Funnel · Viewport Share · Storefront Section Engagement',
  netRevenue30d: '30d Net Revenue',
  sessionsLabel: 'Sessions',
  avgOrderValue: 'Avg Order Value',
  funnelTitle: 'Storefront Conversion Funnel',
  viewportTelemetryTitle: 'Viewport Telemetry',
  sectionEngagementTitle: 'Section Engagement',
  dwellSuffix: 's dwell',
  ctrSuffix: '% CTR',

  // Online Store Hub
  launchCustomizer: 'Launch Customizer',
  customizeBtn: 'Customize',
  publishBtn: 'Publish',
  liveBadge: 'Live',
  draftBadge: 'Draft',
  thPage: 'Page',
  thHandle: 'Handle',
  thTemplate: 'Template',
  thStatus: 'Status',
  thEdit: 'Edit',
  openBuilderBtn: 'Open Builder',
  seoAccessTitle: 'Storefront SEO & Access',
  homepageTitleLabel: 'Homepage Title',
  metaDescLabel: 'Meta Description',
  pwdGateLabel: 'Enable private drop password gate',
  savePrefsBtn: 'Save Preferences',

  // Section Marketplace
  marketplaceTitle: 'Section Marketplace',
  modularSectionsOf: 'modular sections · Target:',
  openBuilderCount: 'Open Builder',
  searchSectionsPlaceholder: 'Search sections...',
  densityLabel: 'Density:',
  motionLabel: 'Motion:',
  noSectionsMatch: 'No sections match filters',
  resetFiltersBtn: 'Reset Filters',
  slotsLabel: 'slots',
  activeTimes: 'active',
  addToBtn: 'Add to',

  // Live Customizer
  shuffleBtn: 'Shuffle',
  backToLibrary: 'Back to Section Library',
  noVisibleSections: 'No visible sections on',
  addFirstSectionBtn: '+ Add First Section',
  selectToConfig: 'Select a section to configure properties.',
  eyebrowField: 'Eyebrow',
  headingField: 'Heading',
  subheadingField: 'Subheading',
  actionLabelField: 'Action Label',
  layoutDensityField: 'Layout Density',
  motionPresetField: 'Motion Preset',
  accentToneField: 'Accent Tone',
  mediaSlotsField: 'Media Slots',

  // Discounts Panel
  discountsTitle: 'Discounts',
  discountsSubtitle: 'Promo Codes · B2B Volume Rebates & Drop Allocations',
  newCodeBtn: 'New Code',
  thCode: 'Code',
  thCampaign: 'Campaign',
  thValue: 'Value',
  thRequirement: 'Requirement',
  thRedemptions: 'Redemptions',
  thActions: 'Actions',
  createPromoTitle: 'Create Promo Code',
  codeField: 'Code',
  titleField: 'Title',
  valueLabelField: 'Value Label',
  cancelBtn: 'Cancel',
  saveCodeBtn: 'Save Code',

  // Settings Panel
  settingsTitle: 'Settings',
  settingsSubtitle: 'Store Domains · Dhaka Atelier Config · Builder JSON Schema Export / Import',
  storeDomainRegistry: 'Storefront & Domain Registry',
  storeBrandNameLabel: 'Store Brand Name',
  primaryAdminDomainLabel: 'Primary Admin Domain',
  opsEmailLabel: 'Operations Email',
  dhakaHubLabel: 'Dhaka Atelier & Tannery Hub',
  saveConfigBtn: 'Save Configuration',
  builderJsonTitle: 'Builder Layout JSON Schema',
  copyBtn: 'Copy',
  copiedBtn: 'Copied',
  exportBtn: 'Export',
  importSchemaBtn: 'Import Schema',
  pasteJsonPlaceholder: 'Paste exported HANDS & HEAD layout JSON here to restore templates...',
  templatesSummary: 'templates',
  activeSectionsSummary: 'active sections',

  // JSON Drawer
  jsonDrawerTitle: 'JSON Layout Schema Inspector',
  exportJsonTab: 'Export JSON',
  importJsonTab: 'Import JSON',
  downloadBtn: 'Download',
  loadTemplateJsonBtn: 'Load Template JSON',
  pasteDrawerPlaceholder: 'Paste exported HANDS & HEAD layout JSON schema...',

  // SectionRenderer static UI
  itemCol: 'Item',
  weightCol: 'Weight / Caliper',
  hardwareCol: 'Hardware',
  leadTimeCol: 'Lead Time',
  platesSuffix: 'Plates',
  reelsSuffix: 'Reels · 9:16',
  skusBadgeSuffix: 'SKUs',
  pinPrefix: 'PIN',
  collectionsTitle: 'Collections',
  exportDeskTitle: 'Export Desk',
  vaultDispatchTitle: 'Vault Dispatch',
  footerAtelier: 'HANDS & HEAD · DHAKA ATELIER',

  // AI Swarm Control Deck
  swarmDeckTitle: 'AI Swarm Control Deck',
  swarmDockToggleTitle: 'Toggle AI Swarm Dock',
  swarmPromptPlaceholder: 'Direct swarm (e.g. Spawn RAWx brutalist hero + bind EU SKUs + shuffle)...',
  swarmRunBtn: 'Run',
  swarmRunningLabel: 'Executing',
  swarmPipelineLabel: 'Swarm Pipeline',
  swarmDirectivesLabel: 'One-Click Directives',
  swarmQaAuditTitle: 'QA-SENTINEL Audit',
  swarmAutoFixTitle: 'Auto-fix flagged density or repeat frames',
  swarmWorkflowHistoryTitle: 'Workflow Pack History',
  swarmTraceLogTitle: 'Swarm Execution & Handoff Log',
  swarmClearLogTitle: 'Clear log',
  swarmExportPackTitle: 'Inspect / Export Swarm + Schema JSON',
  swarmInspectCanvasTitle: 'Open Live Customizer Canvas',
  swarmTargetTemplateLabel: 'Target Template',
  swarmStatusIdle: 'Idle',
  swarmStatusRunning: 'Running',
  swarmStatusDone: 'Done',
  swarmStatusPatched: 'Patched',
  swarmNoRunsYet: 'Select a macro or enter a directive to dispatch the 6-agent swarm.',

  // Order Detail Drawer, SKU Bind & Swarm Settings
  orderDrawerTitle: 'Order Dossier',
  bindSkuTitle: 'Bind SKU to Active Section',
  swarmConfigTitle: 'Swarm Orchestrator Config',
  autoQaFixLabel: 'Auto-run QA-SENTINEL violations fix',
  strideSeedLabel: 'Distant Offset Seed (+1, +200, +30, +137)',
  packAuthorLabel: 'Pack Signature',
  packLicenseLabel: 'Pack License Tier',
} as const;

type DictKeys = keyof typeof EN_DICT;

const BN_DICT: Record<DictKeys, string> = {
  // Top Utility Bar
  toggleNavTitle: 'নেভিগেশন টগল করুন',
  collapseRail: 'সাইডবার সঙ্কুচিত করুন',
  expandRail: 'সাইডবার প্রসারিত করুন',
  searchPlaceholder: 'SKU, অর্ডার, বায়ার, সেকশন, প্রিসেট খুঁজুন...',
  shellOverview: 'ওভারভিউ',
  shellMarketplace: 'মার্কেটপ্লেস',
  shellCustomizer: 'কাস্টমাইজার',
  dramaticShuffleTitle: 'ড্রামাটিক মিডিয়া শাফল (↻)',
  jsonSchemaTitle: 'JSON স্কিমা প্যাক এক্সপোর্ট / ইমপোর্ট (↓)',
  resetWorkspaceTitle: 'ওয়ার্কস্পেস ক্লিয়ার / রিসেট (✕)',
  openCustomizerTitle: 'লাইভ কাস্টমাইজার খুলুন',
  classicTerminal: 'ক্লাসিক টার্মিনাল',
  banglaToggleTitle: 'Switch language to English',
  banglaToggleBadge: 'EN',

  // Command Search Modal
  commandIndex: 'কমান্ড ইনডেক্স',
  escToClose: 'বন্ধ করতে ESC চাপুন',
  commandEmpty: 'মিল থাকা কোনো রেকর্ড বা সেকশন প্রিসেট পাওয়া যায়নি।',
  adminWorkspace: 'অ্যাডমিন ওয়ার্কস্পেস',
  grpNavigation: 'নেভিগেশন',
  grpSectionPreset: 'সেকশন প্রিসেট',
  grpSku: 'SKU',
  grpOrder: 'অর্ডার',
  grpBuyer: 'ক্রেতা',

  // Home Dashboard
  commandOverview: 'কমান্ড ওভারভিউ',
  activeHomeSections: 'সক্রিয় হোম সেকশন',
  sectionMarketplaceBtn: 'সেকশন মার্কেটপ্লেস',
  liveCustomizerBtn: 'লাইভ কাস্টমাইজার',
  grossPipeline: 'মোট পাইপলাইন',
  activeOrdersSuffix: 'সক্রিয় অর্ডার',
  fulfillmentQueue: 'ফুলফিলমেন্ট কিউ',
  awaitingDispatch: 'ঢাকা / ইইউ ডিসপ্যাচের অপেক্ষায়',
  conversionRate: 'কনভার্সন রেট',
  sessions30dSuffix: 'সেশন · ৩০ দিন',
  lowStockAlerts: 'লো স্টক সতর্কতা',
  thresholdUnits: 'সীমা ≤ ২০ পিস',
  orderSnapshotTitle: 'অর্ডার ও ফুলফিলমেন্ট স্ন্যাপশট',
  quickSectionJumps: 'কুইক সেকশন জাম্প',
  inventoryPulse: 'RAWx ও লেদার ইনভেন্টরি পালস',
  unitsLabel: 'পিস',

  // Orders Panel
  ordersTitle: 'অর্ডার',
  ordersSubtitle: 'রেকর্ড · ঢাকা D2C COD ও B2B এক্সপোর্ট কিউ',
  filterOrdersPlaceholder: 'অর্ডার # বা বায়ার ফিল্টার করুন...',
  allLabel: 'সব',
  thOrder: 'অর্ডার',
  thBuyerDest: 'ক্রেতা ও গন্তব্য',
  thChannel: 'চ্যানেল',
  thSkus: 'SKU সমূহ',
  thPayment: 'পেমেন্ট',
  thFulfillment: 'ফুলফিলমেন্ট',
  thTotal: 'মোট',
  thAction: 'অ্যাকশন',
  noOrdersMatch: 'সক্রিয় ফিল্টারের সাথে কোনো অর্ডার মেলেনি।',
  advanceTo: 'পরবর্তী ধাপে নিন:',

  // Products Panel
  productsTitle: 'পণ্য তালিকা',
  productsSubtitle: 'SKU সমূহ · GSM / ফুল-গ্রেইন ক্যালিপার ও MOQ স্পেক',
  searchSkuPlaceholder: 'SKU বা GSM খুঁজুন...',
  tableViewTitle: 'টেবিল ভিউ',
  gridViewTitle: 'গ্রিড ভিউ',
  thProduct: 'পণ্য',
  thSku: 'SKU',
  thGsmHide: 'GSM / লেদার',
  thHardware: 'হার্ডওয়্যার',
  thMoq: 'MOQ',
  thPriceFob: 'D2C / FOB',
  thStock: 'স্টক',
  thQuick: 'দ্রুত',
  pcsLabel: 'পিস',
  inStockLabel: 'স্টকে আছে',
  d2cPriceLabel: 'D2C মূল্য',
  fobExportLabel: 'FOB এক্সপোর্ট',
  moqLeadLabel: 'MOQ / লিড টাইম',

  // Customers Panel
  customersTitle: 'গ্রাহক ও বায়ার',
  customersSubtitle: 'অ্যাকাউন্ট · D2C ক্রেতা ও B2B এক্সপোর্ট পার্টনার',
  searchBuyerPlaceholder: 'ক্রেতা বা শহর খুঁজুন...',
  thAccount: 'অ্যাকাউন্ট',
  thSegment: 'সেগমেন্ট',
  thLocation: 'অবস্থান',
  thOrdersCount: 'অর্ডার',
  thLifetimeVol: 'মোট ভলিউম',
  thLastActive: 'সর্বশেষ সক্রিয়',

  // Content Panel
  contentTitle: 'কনটেন্ট লাইব্রেরি',
  contentSubtitle: 'স্টুডিও অ্যাসেট · HANDFILM রিল, লুকবুক ও মেটাঅবজেক্ট',
  shuffleMediaBtn: 'স্টোরফ্রন্ট মিডিয়া শাফল করুন',
  mediaAll: 'সব মিডিয়া',
  mediaReels: 'সিনেমা রিল',
  mediaLookbooks: 'লুকবুক',
  mediaProducts: 'স্টুডিও পণ্য',
  mediaHardware: 'হার্ডওয়্যার প্লেট',

  // Markets Panel
  marketsTitle: 'মার্কেটসমূহ',
  marketsSubtitle: 'আঞ্চলিক ক্যাটালগ · কারেন্সি ও এক্সপোর্ট মার্কআপ নিয়ন্ত্রণ',
  activeCatalogLabel: 'সক্রিয় ক্যাটালগ',
  priceMarkupLabel: 'মূল্য মার্কআপ',
  skusCountSuffix: 'টি SKU',

  // Analytics Panel
  analyticsTitle: 'অ্যানালিটিক্স',
  analyticsSubtitle: 'কনভার্সন ফানেল · ভিউপোর্ট শেয়ার · সেকশন এনগেজমেন্ট',
  netRevenue30d: '৩০ দিনের নেট আয়',
  sessionsLabel: 'সেশন',
  avgOrderValue: 'গড় অর্ডার মূল্য',
  funnelTitle: 'স্টোরফ্রন্ট কনভার্সন ফানেল',
  viewportTelemetryTitle: 'ভিউপোর্ট টেলিমেট্রি',
  sectionEngagementTitle: 'সেকশন এনগেজমেন্ট',
  dwellSuffix: 'সে. অবস্থান',
  ctrSuffix: '% CTR',

  // Online Store Hub
  launchCustomizer: 'কাস্টমাইজার চালু করুন',
  customizeBtn: 'কাস্টমাইজ',
  publishBtn: 'পাবলিশ',
  liveBadge: 'লাইভ',
  draftBadge: 'খসড়া',
  thPage: 'পৃষ্ঠা',
  thHandle: 'হ্যান্ডেল',
  thTemplate: 'টেমপ্লেট',
  thStatus: 'অবস্থা',
  thEdit: 'সম্পাদনা',
  openBuilderBtn: 'বিল্ডার খুলুন',
  seoAccessTitle: 'স্টোরফ্রন্ট SEO ও অ্যাক্সেস',
  homepageTitleLabel: 'হোমপেজ শিরোনাম',
  metaDescLabel: 'মেটা বিবরণ',
  pwdGateLabel: 'প্রাইভেট ড্রপ পাসওয়ার্ড গেট সক্রিয় করুন',
  savePrefsBtn: 'পছন্দসমূহ সংরক্ষণ করুন',

  // Section Marketplace
  marketplaceTitle: 'সেকশন মার্কেটপ্লেস',
  modularSectionsOf: 'টি মডিউলার সেকশন · লক্ষ্য:',
  openBuilderCount: 'বিল্ডার খুলুন',
  searchSectionsPlaceholder: 'সেকশন খুঁজুন...',
  densityLabel: 'ঘনত্ব:',
  motionLabel: 'মোশন:',
  noSectionsMatch: 'ফিল্টারের সাথে কোনো সেকশন মেলেনি',
  resetFiltersBtn: 'ফিল্টার রিসেট করুন',
  slotsLabel: 'স্লট',
  activeTimes: 'সক্রিয়',
  addToBtn: 'যুক্ত করুন:',

  // Live Customizer
  shuffleBtn: 'শাফল',
  backToLibrary: 'সেকশন লাইব্রেরিতে ফিরুন',
  noVisibleSections: 'কোনো দৃশ্যমান সেকশন নেই:',
  addFirstSectionBtn: '+ প্রথম সেকশন যুক্ত করুন',
  selectToConfig: 'কনফিগার করতে বাম দিক থেকে একটি সেকশন নির্বাচন করুন।',
  eyebrowField: 'আইব্রো',
  headingField: 'শিরোনাম',
  subheadingField: 'উপ-শিরোনাম',
  actionLabelField: 'অ্যাকশন লেবেল',
  layoutDensityField: 'লেআউট ডেনসিটি',
  motionPresetField: 'মোশন প্রিসেট',
  accentToneField: 'অ্যাক্সেন্ট টোন',
  mediaSlotsField: 'মিডিয়া স্লট',

  // Discounts Panel
  discountsTitle: 'ডিসকাউন্ট',
  discountsSubtitle: 'প্রোমো কোড · B2B ভলিউম ছাড় ও ড্রপ বরাদ্দ',
  newCodeBtn: 'নতুন কোড',
  thCode: 'কোড',
  thCampaign: 'ক্যাম্পেইন',
  thValue: 'ছাড়ের মান',
  thRequirement: 'শর্ত',
  thRedemptions: 'ব্যবহার সংখ্যা',
  thActions: 'অ্যাকশন',
  createPromoTitle: 'নতুন প্রোমো কোড তৈরি করুন',
  codeField: 'কোড',
  titleField: 'শিরোনাম',
  valueLabelField: 'ছাড়ের বিবরণ',
  cancelBtn: 'বাতিল',
  saveCodeBtn: 'কোড সংরক্ষণ',

  // Settings Panel
  settingsTitle: 'সেটিংস',
  settingsSubtitle: 'স্টোর ডোমেইন · ঢাকা অ্যাটিলিয়ার কনফিগ · বিল্ডার JSON স্কিমা',
  storeDomainRegistry: 'স্টোরফ্রন্ট ও ডোমেইন রেজিস্ট্রি',
  storeBrandNameLabel: 'স্টোর ব্র্যান্ড নাম',
  primaryAdminDomainLabel: 'প্রাইমারি অ্যাডমিন ডোমেইন',
  opsEmailLabel: 'অপারেশনস ইমেইল',
  dhakaHubLabel: 'ঢাকা অ্যাটিলিয়ার ও ট্যানারি হাব',
  saveConfigBtn: 'কনফিগ সংরক্ষণ করুন',
  builderJsonTitle: 'বিল্ডার লেআউট JSON স্কিমা',
  copyBtn: 'কপি',
  copiedBtn: 'কপি হয়েছে',
  exportBtn: 'এক্সপোর্ট',
  importSchemaBtn: 'স্কিমা ইমপোর্ট করুন',
  pasteJsonPlaceholder: 'টেমপ্লেট পুনরুদ্ধার করতে HANDS & HEAD লেআউট JSON এখানে পেস্ট করুন...',
  templatesSummary: 'টি টেমপ্লেট',
  activeSectionsSummary: 'টি সক্রিয় সেকশন',

  // JSON Drawer
  jsonDrawerTitle: 'JSON লেআউট স্কিমা ইনস্পেক্টর',
  exportJsonTab: 'JSON এক্সপোর্ট',
  importJsonTab: 'JSON ইমপোর্ট',
  downloadBtn: 'ডাউনলোড',
  loadTemplateJsonBtn: 'টেমপ্লেট JSON লোড করুন',
  pasteDrawerPlaceholder: 'এক্সপোর্ট করা HANDS & HEAD লেআউট JSON স্কিমা এখানে পেস্ট করুন...',

  // SectionRenderer static UI
  itemCol: 'পণ্য',
  weightCol: 'ওজন / ক্যালিপার',
  hardwareCol: 'হার্ডওয়্যার',
  leadTimeCol: 'লিড টাইম',
  platesSuffix: 'প্লেট',
  reelsSuffix: 'রিল · ৯:১৬',
  skusBadgeSuffix: 'SKU',
  pinPrefix: 'পিন',
  collectionsTitle: 'কালেকশন',
  exportDeskTitle: 'এক্সপোর্ট ডেস্ক',
  vaultDispatchTitle: 'ভল্ট ডিসপ্যাচ',
  footerAtelier: 'HANDS & HEAD · ঢাকা অ্যাটিলিয়ার',

  // AI Swarm Control Deck
  swarmDeckTitle: 'AI সোয়ার্ম কন্ট্রোল ডেক',
  swarmDockToggleTitle: 'AI সোয়ার্ম ডক টগল করুন',
  swarmPromptPlaceholder: 'সোয়ার্ম নির্দেশ দিন (যেমন: RAWx হিরো + EU SKU বাইন্ড + শাফল)...',
  swarmRunBtn: 'চালান',
  swarmRunningLabel: 'চলমান',
  swarmPipelineLabel: 'সোয়ার্ম পাইপলাইন',
  swarmDirectivesLabel: 'এক-ক্লিক নির্দেশনা',
  swarmQaAuditTitle: 'QA-SENTINEL অডিট',
  swarmAutoFixTitle: 'ঘনত্ব বা পুনরাবৃত্ত ফ্রেম স্বয়ংক্রিয় ঠিক করুন',
  swarmWorkflowHistoryTitle: 'ওয়ার্কফ্লো প্যাক ইতিহাস',
  swarmTraceLogTitle: 'সোয়ার্ম এক্সিকিউশন ও হ্যান্ডঅফ লগ',
  swarmClearLogTitle: 'লগ মুছুন',
  swarmExportPackTitle: 'সোয়ার্ম ও স্কিমা JSON দেখুন / এক্সপোর্ট করুন',
  swarmInspectCanvasTitle: 'লাইভ কাস্টমাইজার ক্যানভাস খুলুন',
  swarmTargetTemplateLabel: 'টার্গেট টেমপ্লেট',
  swarmStatusIdle: 'প্রস্তুত',
  swarmStatusRunning: 'চলমান',
  swarmStatusDone: 'সম্পন্ন',
  swarmStatusPatched: 'প্যাচড',
  swarmNoRunsYet: '৬-এজেন্ট সোয়ার্ম চালাতে নিচের ম্যাক্রো বেছে নিন বা নির্দেশ লিখুন।',

  // Order Detail Drawer, SKU Bind & Swarm Settings
  orderDrawerTitle: 'অর্ডার বিবরণী',
  bindSkuTitle: 'সক্রিয় সেকশনে SKU যুক্ত করুন',
  swarmConfigTitle: 'সোয়ার্ম অর্কেস্ট্রেটর কনফিগ',
  autoQaFixLabel: 'স্বয়ংক্রিয় QA-SENTINEL সংশোধন চালু রাখুন',
  strideSeedLabel: 'দূরবর্তী অফসেট সিড (+১, +২০০, +৩০, +১৩৭)',
  packAuthorLabel: 'প্যাক স্বাক্ষর',
  packLicenseLabel: 'প্যাক লাইসেন্স',
};

export function tr(locale: LocaleCode, key: DictKeys): string {
  return locale === 'bn' ? BN_DICT[key] : EN_DICT[key];
}

const NAV_BN: Record<PrimaryNavId, string> = {
  Home: 'হোম',
  Orders: 'অর্ডার',
  Products: 'পণ্য',
  Customers: 'গ্রাহক',
  Suppliers: 'সাপ্লায়ার',
  Growth: 'গ্রোথ',
  Discounts: 'ডিসকাউন্ট',
  Content: 'কনটেন্ট',
  'Media Vault': 'মিডিয়া ভল্ট',
  Markets: 'মার্কেট',
  Analytics: 'অ্যানালিটিক্স',
  'Online Store': 'অনলাইন স্টোর',
  POS: 'POS ও কুরিয়ার',
  Agentic: 'এজেন্টিক',
  'POD Outreach': 'POD আউটরিচ',
  'SaaS Sales': 'SaaS প্রাইসিং',
  Settings: 'সেটিংস',
};

export function trNav(locale: LocaleCode, id: PrimaryNavId): string {
  return locale === 'bn' ? NAV_BN[id] : id;
}

const SUBVIEW_BN: Record<OnlineStoreSubView, string> = {
  Themes: 'থিমসমূহ',
  Pages: 'পেজসমূহ',
  Preferences: 'পছন্দসমূহ',
  'Section Library': 'সেকশন লাইব্রেরি',
  'Live Customizer': 'ফ্রন্ট-পেজ বিল্ডার',
  'AI Swarm': 'AI সোয়ার্ম',
  'Creative Studio': 'AI ক্রিয়েটিভ স্টুডিও',
};

export function trSubView(locale: LocaleCode, sub: OnlineStoreSubView): string {
  return locale === 'bn' ? SUBVIEW_BN[sub] : sub;
}

const BRANCH_SHORT_BN: Record<BranchId, string> = {
  ALL: 'সকল শাখা',
  BD_D2C: 'ঢাকা D2C ভল্ট',
  EU_WHOLESALE: 'ইইউ হোলসেল',
  JP_EXPORT: 'জাপান এক্সপোর্ট',
};

const BRANCH_LABEL_BN: Record<BranchId, string> = {
  ALL: 'HANDS & HEAD · সকল শাখা',
  BD_D2C: 'বাংলাদেশ D2C ভল্ট',
  EU_WHOLESALE: 'ইউরোপীয় ইউনিয়ন হোলসেল',
  JP_EXPORT: 'জাপান এক্সপোর্ট',
};

export function trBranchShort(locale: LocaleCode, id: BranchId, fallback: string): string {
  return locale === 'bn' ? BRANCH_SHORT_BN[id] : fallback;
}

export function trBranchLabel(locale: LocaleCode, id: BranchId, fallback: string): string {
  return locale === 'bn' ? BRANCH_LABEL_BN[id] : fallback;
}

const OS_MODE_BN: Record<OsVisualMode, string> = {
  'Classic OS': 'ক্লাসিক OS',
  'AI Command Stage': 'AI কমান্ড স্টেজ',
  'Eye of AI': 'EYE OF AI (ক্যামেরা ও ভিশন কোর)',
  'Builder Studio': 'সেকশন ও CMS বিল্ডার',
  'Swarm Focus': 'এজেন্টিক সোয়ার্ম + লোকাল ব্রেন',
  'Billing Studio': 'SaaS প্ল্যান ও বিলিং',
};

export function trOsMode(locale: LocaleCode, m: OsVisualMode): string {
  return locale === 'bn' ? OS_MODE_BN[m] : m;
}

const SHELL_MODE_BN: Record<ShellMode, string> = {
  'Admin Overview': 'ওভারভিউ',
  'Section Marketplace': 'মার্কেটপ্লেস',
  'Theme & Section Customizer': 'কাস্টমাইজার',
};

export function trShellMode(locale: LocaleCode, m: ShellMode): string {
  if (locale === 'bn') return SHELL_MODE_BN[m];
  return m === 'Admin Overview'
    ? 'Overview'
    : m === 'Section Marketplace'
      ? 'Marketplace'
      : 'Customizer';
}

const TEMPLATE_KEY_BN: Record<TemplatePageKey, string> = {
  Home: 'হোম',
  Collection: 'কালেকশন',
  Product: 'পণ্য',
  Story: 'স্টোরি',
};

export function trTemplateKey(locale: LocaleCode, k: TemplatePageKey): string {
  return locale === 'bn' ? TEMPLATE_KEY_BN[k] : k;
}

const VIEWPORT_BN: Record<ViewportMode, string> = {
  Desktop: 'ডেস্কটপ',
  Tablet: 'ট্যাবলেট',
  Mobile: 'মোবাইল',
};

export function trViewport(locale: LocaleCode, v: ViewportMode): string {
  return locale === 'bn' ? VIEWPORT_BN[v] : v;
}

const DENSITY_BN: Record<'All' | LayoutDensity, string> = {
  All: 'সব',
  Compact: 'কমপ্যাক্ট',
  Balanced: 'ব্যালেন্সড',
  Expansive: 'বিস্তৃত',
};

export function trDensity(locale: LocaleCode, d: 'All' | LayoutDensity): string {
  return locale === 'bn' ? DENSITY_BN[d] : d;
}

const MOTION_BN: Record<'All' | MotionPreset, string> = {
  All: 'সব',
  'Crisp Static': 'ক্রিস্প স্ট্যাটিক',
  'Subtle Glide': 'সাবটল গ্লাইড',
  'Cinema Reel': 'সিনেমা রিল',
};

export function trMotion(locale: LocaleCode, m: 'All' | MotionPreset): string {
  return locale === 'bn' ? MOTION_BN[m] : m;
}

const CATEGORY_BN: Record<'all' | SectionCategory, string> = {
  all: 'সব সেকশন',
  cinema_hero: 'সিনেমা ও হিরো',
  story_theater: 'স্টোরি ও থিয়েটার',
  commerce_merch: 'কমার্স ও গ্রিড',
  social_telemetry: 'প্রুফ ও টেলিমেট্রি',
  conversion_utility: 'কনভার্সন ও ফুটার',
};

export function trCategory(locale: LocaleCode, c: 'all' | SectionCategory, fallback?: string): string {
  if (locale === 'bn') return CATEGORY_BN[c];
  return fallback || c;
}

const ORDER_STATUS_BN: Record<'All' | OrderFulfillmentStatus, string> = {
  All: 'সব',
  Unfulfilled: 'আনফুলফিলড',
  'In Production': 'উৎপাদনে',
  'In Transit': 'পরিবহনে',
  Fulfilled: 'সম্পন্ন',
};

export function trOrderStatus(locale: LocaleCode, s: 'All' | OrderFulfillmentStatus): string {
  return locale === 'bn' ? ORDER_STATUS_BN[s] : s;
}

const CHANNEL_BN: Record<'All' | OrderExportChannel, string> = {
  All: 'সব',
  'Dhaka D2C': 'ঢাকা D2C',
  'EU Wholesale': 'ইইউ হোলসেল',
  'Japan Export': 'জাপান এক্সপোর্ট',
  'RAWx Drop': 'RAWx ড্রপ',
};

export function trChannel(locale: LocaleCode, c: 'All' | OrderExportChannel): string {
  return locale === 'bn' ? CHANNEL_BN[c] : c;
}

const PRODUCT_CAT_BN: Record<string, string> = {
  All: 'সব',
  'Full-Grain Leather': 'ফুল-গ্রেইন লেদার',
  'Heavyweight Apparel': 'হেভিওয়েট অ্যাপারেল',
  'Hardware & Belts': 'হার্ডওয়্যার ও বেল্ট',
  'Travel & Carry': 'ট্রাভেল ও ক্যারি',
};

export function trProductCategory(locale: LocaleCode, c: string): string {
  return locale === 'bn' ? PRODUCT_CAT_BN[c] || c : c;
}

const SEGMENT_BN: Record<string, string> = {
  All: 'সব',
  'VIP D2C': 'ভিআইপি D2C',
  'B2B Key Account': 'B2B মূল অ্যাকাউন্ট',
  'EU Distributor': 'ইইউ ডিস্ট্রিবিউটর',
  'JP Concept Store': 'জাপান কনসেপ্ট স্টোর',
};

export function trSegment(locale: LocaleCode, seg: string): string {
  return locale === 'bn' ? SEGMENT_BN[seg] || seg : seg;
}

const ACCENT_TONE_BN: Record<SectionPropsData['accentTone'], string> = {
  crimson: 'ক্রিমসন',
  gold: 'গোল্ড',
  obsidian: 'অবসিডিয়ান',
  chalk: 'চক',
};

export function trAccentTone(locale: LocaleCode, tone: SectionPropsData['accentTone']): string {
  return locale === 'bn' ? ACCENT_TONE_BN[tone] : tone;
}

const SECTION_NAME_BN: Record<string, string> = {
  full_bleed_reel_hero: 'ফুল-ব্লিড রিল হিরো',
  split_atelier_hero: 'স্প্লিট অ্যাটিলিয়ার হিরো',
  brutalist_typographic_stage: 'ব্রুটালিস্ট টাইপোগ্রাফিক স্টেজ',
  dual_frame_lookbook_hero: 'ডুয়াল-ফ্রেম লুকবুক হিরো',
  vertical_scroll_reel_strip: 'ভার্টিক্যাল স্ক্রল রিল স্ট্রিপ',
  editorial_chapter_split: 'এডিটোরিয়াল চ্যাপ্টার স্প্লিট',
  asymmetric_tension_grid: 'অ্যাসিমেট্রিক টেনশন গ্রিড',
  silent_frame_showcase: 'সাইলেন্ট ফ্রেম শোকেস',
  featured_drop_grid: 'ফিচার্ড ড্রপ গ্রিড',
  spec_gsm_comparison_matrix: 'স্পেক ও GSM তুলনা ম্যাট্রিক্স',
  shop_the_look_hotspot_strip: 'শপ-দ্য-লুক হটস্পট স্ট্রিপ',
  b2b_moq_lead_time_table: 'B2B MOQ ও লিড-টাইম টেবিল',
  precision_telemetry_strip: 'প্রিসিশন টেলিমেট্রি স্ট্রিপ',
  partner_craft_marquee: 'পার্টনার ও ক্রাফট মার্কি',
  curated_press_buyer_strip: 'প্রেস ও বায়ার রিভিউ স্ট্রিপ',
  minimal_drop_countdown: 'মিনিমাল ড্রপ কাউন্টডাউন',
  compact_lookbook_drawer_trigger: 'কমপ্যাক্ট লুকবুক ড্রয়ার ট্রিগার',
  clean_footer_matrix: 'ক্লিন ফুটার ম্যাট্রিক্স',
  sellable_theme_pack_card: 'সেলেবল থিম প্যাক কার্ড',
  HERO_CINEMA_STAGE: 'HERO_CINEMA_STAGE · ভিডিও হিরো',
  '3_REEL_SYNC_THEATER': '3_REEL_SYNC_THEATER · ৩-পেন মনিটর',
  '5_RAIL_SLIDER_CINEMA': '5_RAIL_SLIDER_CINEMA · ৫-মোড স্লাইডার',
  '3D_TILT_STORY_GRID': '3D_TILT_STORY_GRID · ৩ডি টিল্ট গ্রিড',
  ASYMMETRIC_MAGAZINE_GRID: 'ASYMMETRIC_MAGAZINE_GRID · ম্যাগাজিন',
  ATELIER_SPEC_MATRIX: 'ATELIER_SPEC_MATRIX · স্পেক ম্যাট্রিক্স',
  LIVE_SKU_DROP_GRID: 'LIVE_SKU_DROP_GRID · লাইভ SKU ড্রপ',
};

export function trSectionName(locale: LocaleCode, type: string, fallback: string): string {
  if (locale === 'bn') return SECTION_NAME_BN[type] || fallback;
  return fallback;
}

interface LocalizedSectionCopy {
  eyebrow: string;
  heading: string;
  subheading: string;
  ctaLabel: string;
  secondaryCtaLabel?: string;
}

const SECTION_COPY_BN: Record<string, LocalizedSectionCopy> = {
  full_bleed_reel_hero: {
    eyebrow: 'HANDFILM × RAWx সিজন ০৬',
    heading: 'ফুল-গ্রেইন আর্কিটেকচার ও ৪২০ GSM হেভিওয়েট',
    subheading: 'ঢাকায় কাটিং, স্কাইভিং ও এনজাইম-ওয়াশ সম্পন্ন গ্লোবাল ফ্ল্যাগশিপ সংগ্রহ।',
    ctaLabel: 'ড্রপ দেখুন',
    secondaryCtaLabel: 'B2B স্পেক শিট',
  },
  split_atelier_hero: {
    eyebrow: 'ঢাকা লেদার অ্যাটিলিয়ার',
    heading: 'ভেজিটেবল-ট্যানড বাফেলো ও ৩১৬L স্টিল',
    subheading: '১.৮ মিমি সিঙ্গল-বেন্ড হাইড ও CNC-মিলড মেরিন বাকলের সমন্বয়।',
    ctaLabel: 'ক্যারি দেখুন',
    secondaryCtaLabel: 'বেঞ্চ ফিল্ম দেখুন',
  },
  brutalist_typographic_stage: {
    eyebrow: 'RAWx মনোলিথ ক্যাপসুল',
    heading: 'আপসহীন ওজন ও বুনন',
    subheading: '৪২০ GSM লুপব্যাক ফ্রেঞ্চ টেরি · ২৮০ GSM কমপ্যাক্ট জার্সি।',
    ctaLabel: 'ক্যাপসুলে প্রবেশ করুন',
  },
  dual_frame_lookbook_hero: {
    eyebrow: 'লুকবুক সিরিজ IV',
    heading: 'কনক্রিট সিলুয়েট ও ম্যাট গ্রেইন ক্যারি',
    subheading: 'আউটারওয়্যার ও মডিউলার ক্রসবডি ইঞ্জিনিয়ারিংয়ের সমন্বিত ফ্রেম।',
    ctaLabel: 'লুকবুক কিনুন',
    secondaryCtaLabel: 'PDF ডাউনলোড',
  },
  vertical_scroll_reel_strip: {
    eyebrow: 'HANDFILM ভার্টিক্যাল থিয়েটার',
    heading: 'অ্যাটিলিয়ার মোশন সিকোয়েন্স',
    subheading: 'কাপড়ের ঘনত্ব ও চামড়ার পুরুত্ব দেখতে যেকোনো ফ্রেমে ট্যাপ করুন।',
    ctaLabel: 'পূর্ণ রিল দেখুন',
  },
  editorial_chapter_split: {
    eyebrow: '০১. উৎস ও ট্যানিং',
    heading: 'বি-ওয়াক্স এজ বার্নিশিং ও স্যাডল স্টিচ',
    subheading: 'প্রতিটি প্রান্ত হাতে স্কাইভ করা, মৌমাছির মোমে সিল ও টেনশন পরীক্ষিত।',
    ctaLabel: 'ডোসিয়ার পড়ুন',
  },
  asymmetric_tension_grid: {
    eyebrow: 'RAWx ভিজ্যুয়াল আর্কাইভ',
    heading: 'ভারসাম্য ও কাঠামোগত দৃঢ়তা',
    subheading: '৪টি সারফেস স্টাডিতে আর্কিটেকচারাল সিম এবং মিলড হার্ডওয়্যার।',
    ctaLabel: 'আর্কাইভ দেখুন',
  },
  silent_frame_showcase: {
    eyebrow: 'প্লেট ০৪ · ঢাকা বেঞ্চ',
    heading: 'ফুল-গ্রেইন কাফস্কিনে নিখুঁত পরিমিতি',
    subheading: 'প্রাকৃতিক প্যাটিনার জন্য ২৮ দিন ধরে কিউর করা LWG গোল্ড-রেটেড চামড়া।',
    ctaLabel: 'উপাদান স্পেক দেখুন',
  },
  featured_drop_grid: {
    eyebrow: 'লাইভ বরাদ্দ',
    heading: 'সিগনেচার ক্যারি ও RAWx এসেনশিয়ালস',
    subheading: 'ঢাকা D2C ভল্ট ও ইউরোপীয় হোলসেলের সাথে সরাসরি সিঙ্ক।',
    ctaLabel: 'ব্যাগে যুক্ত করুন',
  },
  spec_gsm_comparison_matrix: {
    eyebrow: 'টেকনিক্যাল বেঞ্চমার্ক',
    heading: 'ম্যাটেরিয়াল ঘনত্ব ও হার্ডওয়্যার ম্যাট্রিক্স',
    subheading: 'ফ্যাব্রিক GSM, চামড়ার ক্যালিপার ও সেলাইয়ের নির্ভুলতা পাশাপাশি তুলনা।',
    ctaLabel: 'SKU তুলনা করুন',
  },
  shop_the_look_hotspot_strip: {
    eyebrow: 'ইন্টারঅ্যাক্টিভ স্টাইলিং',
    heading: 'কনক্রিট লুকটি কিনুন',
    subheading: 'আলাদা পণ্য দেখতে ছবির নম্বরযুক্ত পিনগুলোতে ক্লিক করুন।',
    ctaLabel: 'নির্বাচিতটি কিনুন',
  },
  b2b_moq_lead_time_table: {
    eyebrow: 'এক্সপোর্ট ও হোলসেল ডেস্ক',
    heading: 'FOB ঢাকা ভলিউম স্তর ও লিড টাইম',
    subheading: 'রিটেইল পার্টনারদের জন্য REACH, EUDR ও BSCI মানদণ্ডে উৎপাদন।',
    ctaLabel: 'প্রোফর্মা ইনভয়েস চান',
  },
  precision_telemetry_strip: {
    eyebrow: 'অ্যাটিলিয়ার উৎপাদন মেট্রিক্স',
    heading: 'যাচাইকৃত উৎপাদন ও ডিসপ্যাচ বেঞ্চমার্ক',
    subheading: 'হাজারীবাগ ট্যানারি ও বনানী স্টুডিওতে ত্রৈমাসিক অডিটকৃত।',
    ctaLabel: 'কমপ্লায়েন্স দেখুন',
  },
  partner_craft_marquee: {
    eyebrow: 'স্টকিস্ট ও সনদসমূহ',
    heading: 'গ্লোবাল পার্টনার নেটওয়ার্ক',
    subheading: 'আমস্টারডাম · বার্লিন · টোকিও · লন্ডন · ঢাকা',
    ctaLabel: 'পার্টনার অনুসন্ধান',
  },
  curated_press_buyer_strip: {
    eyebrow: 'বায়ার ও প্রেস নোট',
    heading: 'গ্লোবাল স্টকিস্টদের অভিজ্ঞতা',
    subheading: 'ইউরোপ ও জাপানের কনসেপ্ট স্টোর পরিচালকদের সরাসরি মতামত।',
    ctaLabel: 'রিভিউ পড়ুন',
  },
  minimal_drop_countdown: {
    eyebrow: 'পরবর্তী ড্রপ সময়সীমা',
    heading: 'RAWx ব্যাচ ০৭ ভল্ট রিলিজ',
    subheading: 'সীমিত ২৫০ পিসের সংস্করণ ড্রপ লকের ৪৮ ঘণ্টার মধ্যে শিপ করা হবে।',
    ctaLabel: 'বরাদ্দ সংরক্ষণ করুন',
  },
  compact_lookbook_drawer_trigger: {
    eyebrow: 'আর্কাইভ অ্যাক্সেস',
    heading: 'সিজন ০৬ সম্পূর্ণ লুকবুক সূচি',
    subheading: 'উচ্চ-রেজুলেশনের ছবি, ফ্যাব্রিক কার্ড ও সাইজ চার্ট দেখুন।',
    ctaLabel: 'লুকবুক খুলুন',
  },
  clean_footer_matrix: {
    eyebrow: 'HANDS & HEAD · ঢাকা',
    heading: 'বাংলাদেশে তৈরি · বিশ্বব্যাপী পরিবেশিত',
    subheading: 'shop.handsandhead.com · eu.handsandhead.com · jp.handsandhead.com',
    ctaLabel: 'সাবস্ক্রাইব',
  },
  sellable_theme_pack_card: {
    eyebrow: 'কমার্শিয়াল বিল্ডার প্যাক',
    heading: 'HANDFILM × RAWx থিম কিট',
    subheading: '১৯টি মডুলার JSON সেকশন ও ৬-এজেন্ট সোয়ার্ম প্যাক কমার্শিয়াল এক্সপোর্টের জন্য প্রস্তুত।',
    ctaLabel: 'প্যাক JSON এক্সপোর্ট',
    secondaryCtaLabel: 'স্কিমা প্রিভিউ',
  },
};

export function resolveLocalizedSectionProps(
  section: SectionInstance,
  locale: LocaleCode,
  defaultPropsRef?: SectionPropsData
): SectionPropsData {
  if (locale !== 'bn') return section.props;
  const bn = SECTION_COPY_BN[section.type];
  if (!bn) return section.props;
  const p = section.props;
  return {
    ...p,
    eyebrow: !defaultPropsRef || p.eyebrow === defaultPropsRef.eyebrow ? bn.eyebrow : p.eyebrow,
    heading: !defaultPropsRef || p.heading === defaultPropsRef.heading ? bn.heading : p.heading,
    subheading:
      !defaultPropsRef || p.subheading === defaultPropsRef.subheading ? bn.subheading : p.subheading,
    ctaLabel: !defaultPropsRef || p.ctaLabel === defaultPropsRef.ctaLabel ? bn.ctaLabel : p.ctaLabel,
    secondaryCtaLabel:
      !defaultPropsRef || p.secondaryCtaLabel === defaultPropsRef.secondaryCtaLabel
        ? bn.secondaryCtaLabel || p.secondaryCtaLabel
        : p.secondaryCtaLabel,
  };
}

export function trFunnelLabel(locale: LocaleCode, label: string): string {
  if (locale !== 'bn') return label;
  const map: Record<string, string> = {
    'Hero / Reel Impression': 'হিরো / রিল ভিউ',
    'Product Grid Click': 'পণ্য গ্রিড ক্লিক',
    'Add to Bag / B2B Inquiry': 'ব্যাগে যুক্ত / B2B অনুসন্ধান',
    'Completed Order': 'সম্পন্ন অর্ডার',
  };
  return map[label] || label;
}
