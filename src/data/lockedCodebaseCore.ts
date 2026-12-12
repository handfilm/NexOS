import { AdminCustomer, AdminOrder, AdminProduct } from '../types/admin';
import { BranchId } from '../types/builder';
import {
  ScaleCustomer,
  ScaleOrder,
  ScaleOrderLineItem,
  ScaleProduct,
  ScaleSupplier,
} from '../types/scaleEnterprise';
import {
  RAW_BASE_PRODUCTS_PACK,
  RAW_CUSTOMERS_PACK,
  RAW_ORDERS_PACK,
  RAW_SUPPLIERS_PACK,
} from './coreRawPack';

const IMG = {
  atelierHero: '/src/assets/images/atelier_hero_banner_1796943730584.jpg',
  handfilmBench: '/src/assets/images/handfilm_leather_atelier_1797036846433.jpg',
  rawxHoodie: '/src/assets/images/rawx_hoodie_editorial_1797036847767.jpg',
  handfilmLookbook: '/src/assets/images/handfilm_lookbook_portrait_1797036845055.jpg',
  rawxDuffel: '/src/assets/images/rawx_duffel_showcase_1797036845752.jpg',
  rawxHardware: '/src/assets/images/rawx_hardware_macro_1797036847939.jpg',
  wallet: '/src/assets/images/leather_wallet_studio_1796943730028.jpg',
  belt: '/src/assets/images/leather_belt_studio_1796943729590.jpg',
  tee: '/src/assets/images/heavyweight_tee_studio_1796943730360.jpg',
  folio: '/src/assets/images/passport_folio_studio_1796943731540.jpg',
} as const;

const MEDIA_BY_URL_ID: Record<string, string> = {
  [IMG.atelierHero]: 'media-atelier-hero',
  [IMG.handfilmBench]: 'media-handfilm-bench',
  [IMG.rawxHoodie]: 'media-rawx-hoodie',
  [IMG.handfilmLookbook]: 'media-handfilm-portrait',
  [IMG.rawxDuffel]: 'media-rawx-duffel',
  [IMG.rawxHardware]: 'media-rawx-hardware',
  [IMG.wallet]: 'media-hh-wallet',
  [IMG.belt]: 'media-hh-belt',
  [IMG.tee]: 'media-rawx-tee',
  [IMG.folio]: 'media-hh-folio',
};

const CERT_DECODE: Record<string, string> = {
  I: 'ISO 9001',
  B: 'BSCI',
  S: 'SEDEX',
  O: 'OEKO-TEX 100',
  W: 'WRAP Gold',
  G: 'GOTS',
  R: 'RCS',
  C: 'GRS',
  H: 'Higg FEM',
  A: 'RSC Cleared',
  T: 'C-TPAT II',
  L: 'LWG Gold',
};

const DIV_DECODE: Record<string, string> = {
  K: 'Knitwear',
  W: 'Woven & Denim',
  L: 'Full-Grain Leather',
  H: '316L & Brass Hardware',
  S: 'Lingerie & Seamless',
};

// ============================================================================
// 1. HYDRATE 15,250+ CUSTOMERS FROM CODEBASE CORE + JAPAN / EU KEY ACCOUNTS
// ============================================================================
const JP_EU_CORE_ACCOUNTS: ScaleCustomer[] = [
  {
    id: 'CUST-JP-001',
    name: 'Kenji Takahashi',
    company: 'Arutemika Tokyo Concept Store',
    email: 'buying@arutemika.jp',
    phone: '+81-3-5550-0142',
    segment: 'JP Concept Store',
    branchId: 'JP_EXPORT',
    city: 'Tokyo',
    country: 'Japan',
    tags: ['JP-CONCEPT', 'B2B-EXPORT', 'HIDE-AND-STEEL'],
    ordersCount: 14,
    lifetimeSpendBdt: 3840000,
    lastOrderAt: '2026-10-06',
    createdAt: '2025-04-12',
  },
  {
    id: 'CUST-JP-002',
    name: 'Haruki Sato',
    company: 'Kurogane Select Osaka',
    email: 'procurement@kurogane-osaka.jp',
    phone: '+81-6-6555-0199',
    segment: 'JP Concept Store',
    branchId: 'JP_EXPORT',
    city: 'Osaka',
    country: 'Japan',
    tags: ['JP-CONCEPT', 'RAWX-420'],
    ordersCount: 9,
    lifetimeSpendBdt: 2490000,
    lastOrderAt: '2026-10-04',
    createdAt: '2025-07-08',
  },
  {
    id: 'CUST-JP-003',
    name: 'Mina Watanabe',
    company: 'Shinsekai Tannery Gallery Kyoto',
    email: 'atelier@shinsekai-kyoto.jp',
    phone: '+81-75-555-0181',
    segment: 'JP Concept Store',
    branchId: 'JP_EXPORT',
    city: 'Kyoto',
    country: 'Japan',
    tags: ['JP-CONCEPT', 'VEG-TAN'],
    ordersCount: 7,
    lifetimeSpendBdt: 1920000,
    lastOrderAt: '2026-09-29',
    createdAt: '2025-09-14',
  },
  {
    id: 'CUST-JP-004',
    name: 'Daiki Kobayashi',
    company: 'Daikanyama Archive Store',
    email: 'orders@daikanyama-archive.jp',
    phone: '+81-3-5550-0277',
    segment: 'JP Concept Store',
    branchId: 'JP_EXPORT',
    city: 'Tokyo',
    country: 'Japan',
    tags: ['JP-CONCEPT', 'B2B-EXPORT'],
    ordersCount: 11,
    lifetimeSpendBdt: 2980000,
    lastOrderAt: '2026-10-01',
    createdAt: '2025-05-19',
  },
  {
    id: 'CUST-JP-005',
    name: 'Aoi Nakamura',
    company: 'Minato Brutalist Apparel',
    email: 'aoi@minato-brutalist.jp',
    phone: '+81-3-5550-0311',
    segment: 'JP Concept Store',
    branchId: 'JP_EXPORT',
    city: 'Tokyo',
    country: 'Japan',
    tags: ['JP-CONCEPT', 'RAWX-420'],
    ordersCount: 6,
    lifetimeSpendBdt: 1640000,
    lastOrderAt: '2026-09-22',
    createdAt: '2025-11-03',
  },
  {
    id: 'CUST-JP-006',
    name: 'Ren Fujimoto',
    company: 'Namba Hardware & Hide',
    email: 'ren@namba-hh.jp',
    phone: '+81-6-6555-0248',
    segment: 'JP Concept Store',
    branchId: 'JP_EXPORT',
    city: 'Osaka',
    country: 'Japan',
    tags: ['JP-CONCEPT', 'B2B-KEY'],
    ordersCount: 8,
    lifetimeSpendBdt: 2150000,
    lastOrderAt: '2026-09-18',
    createdAt: '2025-08-21',
  },
  {
    id: 'CUST-JP-007',
    name: 'Yuna Morita',
    company: 'Himeji Bridle Collective',
    email: 'yuna@himeji-bridle.jp',
    phone: '+81-79-555-0119',
    segment: 'JP Concept Store',
    branchId: 'JP_EXPORT',
    city: 'Tokyo',
    country: 'Japan',
    tags: ['JP-CONCEPT', 'LWG-GOLD'],
    ordersCount: 10,
    lifetimeSpendBdt: 2710000,
    lastOrderAt: '2026-10-05',
    createdAt: '2025-06-11',
  },
  {
    id: 'CUST-JP-008',
    name: 'Shota Yamamoto',
    company: 'Shibuya Heavyweight Lab',
    email: 'shota@shibuya-hwl.jp',
    phone: '+81-3-5550-0490',
    segment: 'JP Concept Store',
    branchId: 'JP_EXPORT',
    city: 'Tokyo',
    country: 'Japan',
    tags: ['JP-CONCEPT', 'B2B-EXPORT'],
    ordersCount: 5,
    lifetimeSpendBdt: 1420000,
    lastOrderAt: '2026-09-14',
    createdAt: '2026-01-12',
  },
  {
    id: 'CUST-JP-009',
    name: 'Kaito Yoshida',
    company: 'Aoyama Leather & Steel',
    email: 'kaito@aoyama-ls.jp',
    phone: '+81-3-5550-0564',
    segment: 'JP Concept Store',
    branchId: 'JP_EXPORT',
    city: 'Tokyo',
    country: 'Japan',
    tags: ['JP-CONCEPT', 'HIDE-AND-STEEL'],
    ordersCount: 12,
    lifetimeSpendBdt: 3340000,
    lastOrderAt: '2026-10-07',
    createdAt: '2025-03-27',
  },
  {
    id: 'CUST-JP-010',
    name: 'Riku Hayashi',
    company: 'Umeda Cargo Concepts',
    email: 'riku@umeda-cargo.jp',
    phone: '+81-6-6555-0392',
    segment: 'JP Concept Store',
    branchId: 'JP_EXPORT',
    city: 'Osaka',
    country: 'Japan',
    tags: ['JP-CONCEPT', 'B2B-EXPORT'],
    ordersCount: 6,
    lifetimeSpendBdt: 1580000,
    lastOrderAt: '2026-09-10',
    createdAt: '2025-12-05',
  },
  {
    id: 'CUST-EU-001',
    name: 'Lukas Van Der Berg',
    company: 'Nordic Tannery Distribution BV',
    email: 'lukas@nordictannery.nl',
    phone: '+31-20-555-0188',
    segment: 'EU Distributor',
    branchId: 'EU_WHOLESALE',
    city: 'Amsterdam',
    country: 'Netherlands',
    tags: ['EU-WHOLESALE', 'EUDR-VERIFIED'],
    ordersCount: 16,
    lifetimeSpendBdt: 4620000,
    lastOrderAt: '2026-10-05',
    createdAt: '2025-02-14',
  },
  {
    id: 'CUST-EU-002',
    name: 'Jonas Richter',
    company: 'Mitte Brutal Supply GmbH',
    email: 'j.richter@mittebrutal.de',
    phone: '+49-30-555-0133',
    segment: 'EU Distributor',
    branchId: 'EU_WHOLESALE',
    city: 'Berlin',
    country: 'Germany',
    tags: ['EU-WHOLESALE', 'RAWX-420'],
    ordersCount: 11,
    lifetimeSpendBdt: 3180000,
    lastOrderAt: '2026-09-28',
    createdAt: '2025-05-02',
  },
  {
    id: 'CUST-EU-003',
    name: 'Claire Moreau',
    company: 'Marais Hide Showroom SARL',
    email: 'claire@maraishide.fr',
    phone: '+33-1-55-50-01-44',
    segment: 'EU Distributor',
    branchId: 'EU_WHOLESALE',
    city: 'Paris',
    country: 'France',
    tags: ['EU-WHOLESALE', 'VEG-TAN'],
    ordersCount: 9,
    lifetimeSpendBdt: 2740000,
    lastOrderAt: '2026-09-25',
    createdAt: '2025-06-18',
  },
  {
    id: 'CUST-EU-004',
    name: 'Oliver Vance',
    company: 'Shoreditch Atelier Supply Ltd',
    email: 'oliver@shoreditchatelier.co.uk',
    phone: '+44-20-7946-0192',
    segment: 'EU Distributor',
    branchId: 'EU_WHOLESALE',
    city: 'London',
    country: 'United Kingdom',
    tags: ['EU-WHOLESALE', 'B2B-KEY'],
    ordersCount: 13,
    lifetimeSpendBdt: 3590000,
    lastOrderAt: '2026-10-03',
    createdAt: '2025-04-09',
  },
  {
    id: 'CUST-EU-005',
    name: 'Matteo Conti',
    company: 'Brera Cuoio & Steel Srl',
    email: 'matteo@breracuoio.it',
    phone: '+39-02-5550-0271',
    segment: 'B2B Key Account',
    branchId: 'EU_WHOLESALE',
    city: 'Milan',
    country: 'Italy',
    tags: ['B2B-KEY', 'LWG-GOLD'],
    ordersCount: 8,
    lifetimeSpendBdt: 2410000,
    lastOrderAt: '2026-09-30',
    createdAt: '2025-07-23',
  },
];

function hydrateCoreCustomers(): ScaleCustomer[] {
  const lines = RAW_CUSTOMERS_PACK.split('\n');
  const out = new Array<ScaleCustomer>(JP_EU_CORE_ACCOUNTS.length + lines.length);
  for (let j = 0; j < JP_EU_CORE_ACCOUNTS.length; j += 1) {
    out[j] = { ...JP_EU_CORE_ACCOUNTS[j] };
  }
  const offset = JP_EU_CORE_ACCOUNTS.length;
  for (let i = 0; i < lines.length; i += 1) {
    const p = lines[i].split('\t');
    const id = p[0] || `CUST-${i + 1}`;
    const name = p[1] || id;
    const company = p[2] || undefined;
    const email = p[3] || '';
    const phone = p[4] || '';
    const city = p[5] === 'D' || !p[5] ? 'Dhaka' : p[5];
    const cc = p[6];
    const country =
      cc === 'GB'
        ? 'United Kingdom'
        : cc === 'NL'
          ? 'Netherlands'
          : !cc || cc === 'BD'
            ? 'Bangladesh'
            : cc;
    const ordersCount = parseInt(p[7] || '0', 10) || 0;
    const lifetimeSpendBdt = parseInt(p[8] || '0', 10) || 0;
    const tagRaw = p[9];
    const branchId: Exclude<BranchId, 'ALL'> =
      country === 'United Kingdom' || country === 'Netherlands'
        ? 'EU_WHOLESALE'
        : 'BD_D2C';
    const segment =
      branchId === 'EU_WHOLESALE'
        ? 'EU Distributor'
        : ordersCount >= 8 || lifetimeSpendBdt >= 150000
          ? 'B2B Key Account'
          : 'VIP D2C';
    out[offset + i] = {
      id,
      name,
      company,
      email,
      phone,
      segment,
      branchId,
      city,
      country,
      tags: tagRaw ? tagRaw.split(',').map((t) => t.trim()).filter(Boolean) : ['retail-customer'],
      ordersCount,
      lifetimeSpendBdt,
      lastOrderAt: '2026-10-07',
      createdAt: '2026-01-15',
    };
  }
  return out;
}

// ============================================================================
// 2. HYDRATE 2,749+ BAYXBENGAL EXPORTERS + LWG GOLD / 316L HARDWARE ATELIERS
// ============================================================================
const BAYXBENGAL_SPECIALTY_EXPORTERS: ScaleSupplier[] = [
  {
    id: 'sup_apex_hazaribagh_lwg_tannery_01',
    name: 'Hazaribagh & Savar LWG Gold Tannery Ltd',
    division: 'Full-Grain Leather',
    district: 'Gazipur',
    country: 'Bangladesh',
    compliance: ['LWG Gold', 'ISO 9001', 'BSCI'],
    moq: 250,
    sample72h: true,
    leadTimeDays: 14,
    rating: 4.9,
    capacityMonthly: 42000,
    contactEmail: 'exports@savarlwggold.com',
    bayxUrl: 'https://www.bayxbengal.com/suppliers/savar-lwg-gold-tannery',
    verified: true,
  },
  {
    id: 'sup_tongi_hide_craft_exports_02',
    name: 'Tongi Aniline Hide Craft Exports',
    division: 'Full-Grain Leather',
    district: 'Gazipur',
    country: 'Bangladesh',
    compliance: ['LWG Gold', 'SEDEX', 'ISO 9001'],
    moq: 300,
    sample72h: true,
    leadTimeDays: 16,
    rating: 4.9,
    capacityMonthly: 35000,
    contactEmail: 'trade@tongihidecraft.com',
    bayxUrl: 'https://www.bayxbengal.com/suppliers/tongi-aniline-hide-craft',
    verified: true,
  },
  {
    id: 'sup_konabari_vegetable_hide_03',
    name: 'Konabari Vegetable Bridle Tannery',
    division: 'Full-Grain Leather',
    district: 'Gazipur',
    country: 'Bangladesh',
    compliance: ['LWG Gold', 'BSCI', 'SEDEX'],
    moq: 200,
    sample72h: true,
    leadTimeDays: 15,
    rating: 4.8,
    capacityMonthly: 28000,
    contactEmail: 'desk@konabaribridle.com',
    bayxUrl: 'https://www.bayxbengal.com/suppliers/konabari-vegetable-bridle',
    verified: true,
  },
  {
    id: 'sup_chattogram_buffalo_saddle_04',
    name: 'Chattogram Buffalo Saddlecraft Export',
    division: 'Full-Grain Leather',
    district: 'Chattogram',
    country: 'Bangladesh',
    compliance: ['LWG Gold', 'ISO 9001'],
    moq: 350,
    sample72h: true,
    leadTimeDays: 18,
    rating: 4.8,
    capacityMonthly: 31000,
    contactEmail: 'sourcing@ctg-buffalo.com',
    bayxUrl: 'https://www.bayxbengal.com/suppliers/chattogram-buffalo-saddlecraft',
    verified: true,
  },
  {
    id: 'sup_savar_hemar_lwg_leather_05',
    name: 'Hemayetpur Eco Tannery Syndicate',
    division: 'Full-Grain Leather',
    district: 'Savar',
    country: 'Bangladesh',
    compliance: ['LWG Gold', 'SEDEX', 'OEKO-TEX 100'],
    moq: 400,
    sample72h: true,
    leadTimeDays: 17,
    rating: 4.9,
    capacityMonthly: 55000,
    contactEmail: 'lwg@hemayetpureco.com',
    bayxUrl: 'https://www.bayxbengal.com/suppliers/hemayetpur-eco-tannery',
    verified: true,
  },
  {
    id: 'sup_dongguan_316l_brass_forge_06',
    name: 'Dongguan 316L & Solid Brass Hardware Forge',
    division: '316L & Brass Hardware',
    district: 'Dongguan',
    country: 'China',
    compliance: ['ISO 9001', 'BSCI', 'SEDEX'],
    moq: 300,
    sample72h: true,
    leadTimeDays: 12,
    rating: 4.9,
    capacityMonthly: 180000,
    contactEmail: 'cnc@dg316lforge.cn',
    bayxUrl: 'https://www.bayxbengal.com/suppliers/dongguan-316l-brass-forge',
    verified: true,
  },
  {
    id: 'sup_dhaka_pvd_gunmetal_buckles_07',
    name: 'Dhaka PVD Steel & Buckle Foundry',
    division: '316L & Brass Hardware',
    district: 'Dhaka',
    country: 'Bangladesh',
    compliance: ['ISO 9001', 'BSCI'],
    moq: 250,
    sample72h: true,
    leadTimeDays: 10,
    rating: 4.8,
    capacityMonthly: 95000,
    contactEmail: 'orders@dhakapvd.com',
    bayxUrl: 'https://www.bayxbengal.com/suppliers/dhaka-pvd-steel-foundry',
    verified: true,
  },
  {
    id: 'sup_himeji_heritage_leather_08',
    name: 'Tokyo / Himeji Heritage Harness Guild',
    division: 'Full-Grain Leather',
    district: 'Tokyo/Himeji',
    country: 'Japan',
    compliance: ['LWG Gold', 'ISO 9001'],
    moq: 150,
    sample72h: true,
    leadTimeDays: 14,
    rating: 5.0,
    capacityMonthly: 12000,
    contactEmail: 'guild@himejiharness.jp',
    bayxUrl: 'https://www.bayxbengal.com/suppliers/tokyo-himeji-harness-guild',
    verified: true,
  },
  {
    id: 'sup_gazipur_420gsm_loopback_09',
    name: 'Gazipur RAWx 420 GSM Heavyweight Knit Mill',
    division: 'Knitwear',
    district: 'Gazipur',
    country: 'Bangladesh',
    compliance: ['LWG Gold', 'BSCI', 'OEKO-TEX 100', 'GOTS'],
    moq: 300,
    sample72h: true,
    leadTimeDays: 18,
    rating: 4.9,
    capacityMonthly: 120000,
    contactEmail: 'merchandiser@gazipur420gsm.com',
    bayxUrl: 'https://www.bayxbengal.com/suppliers/gazipur-420gsm-knit-mill',
    verified: true,
  },
  {
    id: 'sup_ashulia_selvedge_woven_10',
    name: 'Ashulia Indigo Selvedge & Duck Canvas Mill',
    division: 'Woven & Denim',
    district: 'Ashulia',
    country: 'Bangladesh',
    compliance: ['BSCI', 'SEDEX', 'ISO 9001'],
    moq: 400,
    sample72h: true,
    leadTimeDays: 21,
    rating: 4.8,
    capacityMonthly: 90000,
    contactEmail: 'denim@ashuliaselvedge.com',
    bayxUrl: 'https://www.bayxbengal.com/suppliers/ashulia-selvedge-canvas',
    verified: true,
  },
  {
    id: 'sup_narayanganj_seamless_lab_11',
    name: 'Narayanganj Compression & Seamless Knitworks',
    division: 'Lingerie & Seamless',
    district: 'Narayanganj',
    country: 'Bangladesh',
    compliance: ['OEKO-TEX 100', 'BSCI', 'WRAP Gold'],
    moq: 450,
    sample72h: true,
    leadTimeDays: 19,
    rating: 4.7,
    capacityMonthly: 140000,
    contactEmail: 'b2b@nrayanseamless.com',
    bayxUrl: 'https://www.bayxbengal.com/suppliers/narayanganj-seamless-knitworks',
    verified: true,
  },
  {
    id: 'sup_satkhira_coastal_hide_12',
    name: 'Bagerhat / Satkhira Coastal Salt-Cured Hide Hub',
    division: 'Full-Grain Leather',
    district: 'Bagerhat/Satkhira',
    country: 'Bangladesh',
    compliance: ['LWG Gold', 'ISO 9001'],
    moq: 300,
    sample72h: false,
    leadTimeDays: 20,
    rating: 4.7,
    capacityMonthly: 24000,
    contactEmail: 'hide@satkhiracured.com',
    bayxUrl: 'https://www.bayxbengal.com/suppliers/satkhira-salt-cured-hide',
    verified: true,
  },
];

function hydrateCoreSuppliers(): ScaleSupplier[] {
  const lines = RAW_SUPPLIERS_PACK.split('\n');
  const out = new Array<ScaleSupplier>(BAYXBENGAL_SPECIALTY_EXPORTERS.length + lines.length);
  for (let j = 0; j < BAYXBENGAL_SPECIALTY_EXPORTERS.length; j += 1) {
    const s = BAYXBENGAL_SPECIALTY_EXPORTERS[j];
    out[j] = { ...s, compliance: [...s.compliance] };
  }
  const offset = BAYXBENGAL_SPECIALTY_EXPORTERS.length;
  for (let i = 0; i < lines.length; i += 1) {
    const p = lines[i].split('\t');
    const id = p[0] || `sup_bayx_${i + 1}`;
    const name = p[1] || id;
    const division = DIV_DECODE[p[2]] || 'Knitwear';
    const district = p[3] || 'Dhaka';
    const certCodes = p[4] || '';
    const compliance: string[] = [];
    for (let k = 0; k < certCodes.length; k += 1) {
      const lbl = CERT_DECODE[certCodes[k]];
      if (lbl) compliance.push(lbl);
    }
    const moq = parseInt(p[5] || '500', 10) || 500;
    const leadTimeDays = parseInt(p[6] || '30', 10) || 30;
    const rating = parseFloat(p[7] || '4.7') || 4.7;
    const capacityMonthly = parseInt(p[8] || '50000', 10) || 50000;
    const contactEmail = p[9] || '';
    const slug = p[10] || id;
    out[offset + i] = {
      id,
      name,
      division,
      district,
      country: 'Bangladesh',
      compliance,
      moq,
      sample72h: moq <= 500 || leadTimeDays <= 24,
      leadTimeDays,
      rating,
      capacityMonthly,
      contactEmail,
      bayxUrl: `https://www.bayxbengal.com/suppliers/${slug}`,
      verified: true,
    };
  }
  return out;
}

// ============================================================================
// 3. HYDRATE 36+ PRODUCTS (RAWx — HIDE & STEEL, LEATHER BAGS, APPAREL)
// ============================================================================
const CURATED_EXTENDED_PRODUCTS: ScaleProduct[] = [
  {
    id: 'prd-rawx-hs-01',
    sku: 'RX-HS-01',
    title: 'RAWx 316L Steel & 3.5mm Bridle Buckle Belt',
    collection: 'RAWx — Hide & Steel',
    category: 'Hardware & Belts',
    brandMark: 'RAWx',
    branchId: 'BD_D2C',
    specLabel: '3.5mm English Bridle · Milled 316L Buckle',
    gsmOrMm: '3.5 mm',
    hardwareGrade: '316L Stainless Steel',
    moq: 30,
    leadTimeDays: 14,
    priceBdt: 3850,
    fobUsd: 24.5,
    stock: 64,
    status: 'Active',
    supplierId: 'sup_dongguan_316l_brass_forge_06',
    mediaUrl: IMG.rawxHardware,
  },
  {
    id: 'prd-rawx-hs-02',
    sku: 'RX-HS-02',
    title: 'Hide & Steel Carabiner Crossbody Harness',
    collection: 'RAWx — Hide & Steel',
    category: 'Travel & Carry',
    brandMark: 'RAWx',
    branchId: 'JP_EXPORT',
    specLabel: '2.4mm Oil-Tanned Pull-Up · PVD Black Steel',
    gsmOrMm: '2.4 mm',
    hardwareGrade: 'PVD 316L Steel',
    moq: 25,
    leadTimeDays: 16,
    priceBdt: 6400,
    fobUsd: 41.0,
    stock: 38,
    status: 'Active',
    supplierId: 'sup_apex_hazaribagh_lwg_tannery_01',
    mediaUrl: IMG.handfilmLookbook,
  },
  {
    id: 'prd-rawx-hs-03',
    sku: 'RX-HS-03',
    title: 'Solid Brass Garrison Roller Buckle Belt',
    collection: 'RAWx — Hide & Steel',
    category: 'Hardware & Belts',
    brandMark: 'RAWx',
    branchId: 'EU_WHOLESALE',
    specLabel: '4.0mm Full-Grain Bend · Sand-Cast Brass',
    gsmOrMm: '4.0 mm',
    hardwareGrade: 'Solid Cast Brass',
    moq: 40,
    leadTimeDays: 14,
    priceBdt: 4250,
    fobUsd: 27.0,
    stock: 52,
    status: 'Active',
    supplierId: 'sup_dhaka_pvd_gunmetal_buckles_07',
    mediaUrl: IMG.belt,
  },
  {
    id: 'prd-rawx-hs-04',
    sku: 'RX-HS-04',
    title: '316L Shackle & Aniline Hide Key Tether',
    collection: 'RAWx — Hide & Steel',
    category: 'Hardware & Belts',
    brandMark: 'RAWx',
    branchId: 'BD_D2C',
    specLabel: '2.2mm Veg-Tan · CNC D-Ring Shackle',
    gsmOrMm: '2.2 mm',
    hardwareGrade: '316L CNC Steel',
    moq: 50,
    leadTimeDays: 10,
    priceBdt: 1650,
    fobUsd: 10.5,
    stock: 112,
    status: 'Active',
    supplierId: 'sup_dongguan_316l_brass_forge_06',
    mediaUrl: IMG.rawxHardware,
  },
  {
    id: 'prd-rawx-hs-05',
    sku: 'RX-HS-05',
    title: 'Gunmetal Steel-Riveted Atelier Tool Apron',
    collection: 'RAWx — Hide & Steel',
    category: 'Full-Grain Leather',
    brandMark: 'HANDFILM',
    branchId: 'JP_EXPORT',
    specLabel: '1.8mm Buffalo Suede · Copper & 316L Rivets',
    gsmOrMm: '1.8 mm',
    hardwareGrade: '316L + Copper Burr',
    moq: 20,
    leadTimeDays: 18,
    priceBdt: 7800,
    fobUsd: 49.0,
    stock: 17,
    status: 'Low Stock',
    supplierId: 'sup_himeji_heritage_leather_08',
    mediaUrl: IMG.handfilmBench,
  },
  {
    id: 'prd-rawx-hs-06',
    sku: 'RX-HS-06',
    title: 'RAWx Dual-Pin Tactical Dress Belt',
    collection: 'RAWx — Hide & Steel',
    category: 'Hardware & Belts',
    brandMark: 'RAWx',
    branchId: 'BD_D2C',
    specLabel: '3.6mm Drum-Dyed Steerhide · Brushed Steel',
    gsmOrMm: '3.6 mm',
    hardwareGrade: '316L Brushed Steel',
    moq: 35,
    leadTimeDays: 14,
    priceBdt: 3450,
    fobUsd: 22.0,
    stock: 46,
    status: 'Active',
    supplierId: 'sup_dhaka_pvd_gunmetal_buckles_07',
    mediaUrl: IMG.belt,
  },
  {
    id: 'prd-rawx-hs-07',
    sku: 'RX-HS-07',
    title: 'Steel-Core Mag-Latch Messenger Strap',
    collection: 'RAWx — Hide & Steel',
    category: 'Hardware & Belts',
    brandMark: 'RAWx',
    branchId: 'EU_WHOLESALE',
    specLabel: '2.0mm Harness Strap · Fidlock-Grade Steel',
    gsmOrMm: '2.0 mm',
    hardwareGrade: '316L Quick Release',
    moq: 50,
    leadTimeDays: 12,
    priceBdt: 2950,
    fobUsd: 18.5,
    stock: 68,
    status: 'Active',
    supplierId: 'sup_dongguan_316l_brass_forge_06',
    mediaUrl: IMG.rawxHardware,
  },
  {
    id: 'prd-bag-01',
    sku: 'HH-BAG-01',
    title: 'Obsidian Buffalo Leather Weekender Duffel',
    collection: 'Vegetable-Tanned Bags',
    category: 'Travel & Carry',
    brandMark: 'HANDS & HEAD',
    branchId: 'EU_WHOLESALE',
    specLabel: '1.8mm Full-Grain Buffalo · YKK Excella #8',
    gsmOrMm: '1.8 mm',
    hardwareGrade: 'YKK Excella Brass',
    moq: 20,
    leadTimeDays: 18,
    priceBdt: 16800,
    fobUsd: 98.0,
    stock: 28,
    status: 'Active',
    supplierId: 'sup_chattogram_buffalo_saddle_04',
    mediaUrl: IMG.rawxDuffel,
  },
  {
    id: 'prd-bag-02',
    sku: 'HH-BAG-02',
    title: 'HANDFILM Atelier Camera & Laptop Messenger',
    collection: 'Vegetable-Tanned Bags',
    category: 'Travel & Carry',
    brandMark: 'HANDFILM',
    branchId: 'BD_D2C',
    specLabel: '2.0mm Veg-Tan Cowhide · Padded 16" Cradle',
    gsmOrMm: '2.0 mm',
    hardwareGrade: 'Solid Brass Snap',
    moq: 20,
    leadTimeDays: 18,
    priceBdt: 13200,
    fobUsd: 78.0,
    stock: 24,
    status: 'Active',
    supplierId: 'sup_apex_hazaribagh_lwg_tannery_01',
    mediaUrl: IMG.handfilmLookbook,
  },
  {
    id: 'prd-bag-03',
    sku: 'HH-BAG-03',
    title: 'Savar Saddle-Stitched Architect Tote',
    collection: 'Vegetable-Tanned Bags',
    category: 'Travel & Carry',
    brandMark: 'HANDS & HEAD',
    branchId: 'JP_EXPORT',
    specLabel: '2.2mm Raw-Edge Bridle · 4-Ply Linen Thread',
    gsmOrMm: '2.2 mm',
    hardwareGrade: 'Antique Brass Rivet',
    moq: 25,
    leadTimeDays: 16,
    priceBdt: 10900,
    fobUsd: 64.0,
    stock: 31,
    status: 'Active',
    supplierId: 'sup_savar_hemar_lwg_leather_05',
    mediaUrl: IMG.atelierHero,
  },
  {
    id: 'prd-bag-04',
    sku: 'HH-BAG-04',
    title: 'Horizon Cabin Garment & Boot Holdall',
    collection: 'Vegetable-Tanned Bags',
    category: 'Travel & Carry',
    brandMark: 'HANDS & HEAD',
    branchId: 'EU_WHOLESALE',
    specLabel: '1.9mm Drum-Dyed Calfskin · Steel Feet',
    gsmOrMm: '1.9 mm',
    hardwareGrade: '316L Base Studs',
    moq: 15,
    leadTimeDays: 21,
    priceBdt: 19400,
    fobUsd: 115.0,
    stock: 14,
    status: 'Low Stock',
    supplierId: 'sup_chattogram_buffalo_saddle_04',
    mediaUrl: IMG.rawxDuffel,
  },
  {
    id: 'prd-bag-05',
    sku: 'HH-BAG-05',
    title: 'Monolith Slim Document Attaché',
    collection: 'Vegetable-Tanned Bags',
    category: 'Travel & Carry',
    brandMark: 'HANDS & HEAD',
    branchId: 'BD_D2C',
    specLabel: '1.6mm Semi-Aniline Hide · Alcantara Lining',
    gsmOrMm: '1.6 mm',
    hardwareGrade: 'Brushed Nickel Zip',
    moq: 25,
    leadTimeDays: 16,
    priceBdt: 11800,
    fobUsd: 69.0,
    stock: 29,
    status: 'Active',
    supplierId: 'sup_tongi_hide_craft_exports_02',
    mediaUrl: IMG.folio,
  },
  {
    id: 'prd-bag-06',
    sku: 'HH-BAG-06',
    title: 'Banani Courier Crossbody Sling',
    collection: 'Vegetable-Tanned Bags',
    category: 'Travel & Carry',
    brandMark: 'HANDFILM',
    branchId: 'BD_D2C',
    specLabel: '1.7mm Pull-Up Hide · 316L Swivel Hook',
    gsmOrMm: '1.7 mm',
    hardwareGrade: '316L Stainless Steel',
    moq: 30,
    leadTimeDays: 14,
    priceBdt: 7450,
    fobUsd: 44.0,
    stock: 41,
    status: 'Active',
    supplierId: 'sup_konabari_vegetable_hide_03',
    mediaUrl: IMG.handfilmLookbook,
  },
  {
    id: 'prd-bag-07',
    sku: 'HH-BAG-07',
    title: 'Tannery Roll-Top Rucksack — Espresso',
    collection: 'Vegetable-Tanned Bags',
    category: 'Travel & Carry',
    brandMark: 'HANDS & HEAD',
    branchId: 'EU_WHOLESALE',
    specLabel: '2.0mm Veg-Tan + 18oz Waxed Canvas',
    gsmOrMm: '2.0 mm',
    hardwareGrade: 'Solid Brass G-Hook',
    moq: 25,
    leadTimeDays: 19,
    priceBdt: 14900,
    fobUsd: 88.0,
    stock: 19,
    status: 'Low Stock',
    supplierId: 'sup_savar_hemar_lwg_leather_05',
    mediaUrl: IMG.rawxDuffel,
  },
  {
    id: 'prd-app-01',
    sku: 'RAWX-HD-420',
    title: 'RAWx 420 GSM Loopback Obsidian Hoodie',
    collection: 'Heavyweight Apparel',
    category: 'Heavyweight Apparel',
    brandMark: 'RAWx',
    branchId: 'BD_D2C',
    specLabel: '420 GSM French Terry · Dropped Shoulder',
    gsmOrMm: '420 GSM',
    hardwareGrade: '316L Aglet Tips',
    moq: 40,
    leadTimeDays: 14,
    priceBdt: 3650,
    fobUsd: 21.5,
    stock: 142,
    status: 'Active',
    supplierId: 'sup_gazipur_420gsm_loopback_09',
    mediaUrl: IMG.rawxHoodie,
  },
  {
    id: 'prd-app-02',
    sku: 'RAWX-HD-480',
    title: 'RAWx 480 GSM Concrete Fleece Half-Zip',
    collection: 'Heavyweight Apparel',
    category: 'Heavyweight Apparel',
    brandMark: 'RAWx',
    branchId: 'JP_EXPORT',
    specLabel: '480 GSM Brushed Fleece · Leather Pull',
    gsmOrMm: '480 GSM',
    hardwareGrade: 'YKK #8 Metal Zip',
    moq: 40,
    leadTimeDays: 16,
    priceBdt: 4200,
    fobUsd: 25.0,
    stock: 94,
    status: 'Active',
    supplierId: 'sup_gazipur_420gsm_loopback_09',
    mediaUrl: IMG.rawxHoodie,
  },
  {
    id: 'prd-app-03',
    sku: 'RAWX-CRW-420',
    title: 'RAWx 420 GSM Boxy Ribbed Crewneck',
    collection: 'Heavyweight Apparel',
    category: 'Heavyweight Apparel',
    brandMark: 'RAWx',
    branchId: 'EU_WHOLESALE',
    specLabel: '420 GSM Combed Ring-Spun · 2x2 Rib',
    gsmOrMm: '420 GSM',
    hardwareGrade: 'Double Needle Stitch',
    moq: 50,
    leadTimeDays: 15,
    priceBdt: 3150,
    fobUsd: 18.5,
    stock: 118,
    status: 'Active',
    supplierId: 'sup_gazipur_420gsm_loopback_09',
    mediaUrl: IMG.tee,
  },
  {
    id: 'prd-app-04',
    sku: 'RAWX-TEE-320',
    title: 'RAWx 320 GSM Heavy Jersey Mock-Neck Tee',
    collection: 'Heavyweight Apparel',
    category: 'Heavyweight Apparel',
    brandMark: 'RAWx',
    branchId: 'JP_EXPORT',
    specLabel: '320 GSM Dry-Hand Cotton · Raw Collar',
    gsmOrMm: '320 GSM',
    hardwareGrade: 'Garment-Dyed Seam',
    moq: 60,
    leadTimeDays: 12,
    priceBdt: 2150,
    fobUsd: 12.8,
    stock: 165,
    status: 'Active',
    supplierId: 'sup_gazipur_420gsm_loopback_09',
    mediaUrl: IMG.tee,
  },
  {
    id: 'prd-app-05',
    sku: 'RAWX-CRG-380',
    title: 'Ashulia Waxed Canvas Cargo Trouser',
    collection: 'Heavyweight Apparel',
    category: 'Heavyweight Apparel',
    brandMark: 'RAWx',
    branchId: 'EU_WHOLESALE',
    specLabel: '380 GSM Twill · Leather Gusset Tabs',
    gsmOrMm: '380 GSM',
    hardwareGrade: '316L Snap Rivets',
    moq: 40,
    leadTimeDays: 20,
    priceBdt: 4450,
    fobUsd: 26.5,
    stock: 76,
    status: 'Active',
    supplierId: 'sup_ashulia_selvedge_woven_10',
    mediaUrl: IMG.rawxHoodie,
  },
  {
    id: 'prd-app-06',
    sku: 'RAWX-JKT-510',
    title: 'Dhaka Atelier Leather-Trim Chore Coat',
    collection: 'Heavyweight Apparel',
    category: 'Heavyweight Apparel',
    brandMark: 'HANDFILM',
    branchId: 'JP_EXPORT',
    specLabel: '510 GSM Duck Canvas · 1.6mm Collar',
    gsmOrMm: '510 GSM',
    hardwareGrade: 'Cast Brass Tack',
    moq: 25,
    leadTimeDays: 21,
    priceBdt: 6850,
    fobUsd: 42.0,
    stock: 34,
    status: 'Active',
    supplierId: 'sup_ashulia_selvedge_woven_10',
    mediaUrl: IMG.atelierHero,
  },
  {
    id: 'prd-app-07',
    sku: 'RAWX-PNT-420',
    title: 'RAWx 420 GSM Wide-Leg Sweatpant',
    collection: 'Heavyweight Apparel',
    category: 'Heavyweight Apparel',
    brandMark: 'RAWx',
    branchId: 'BD_D2C',
    specLabel: '420 GSM Loopback · Raw Drawcord',
    gsmOrMm: '420 GSM',
    hardwareGrade: '316L Grommets',
    moq: 50,
    leadTimeDays: 14,
    priceBdt: 3100,
    fobUsd: 18.0,
    stock: 89,
    status: 'Active',
    supplierId: 'sup_gazipur_420gsm_loopback_09',
    mediaUrl: IMG.rawxHoodie,
  },
  {
    id: 'prd-atl-01',
    sku: 'HH-ATL-01',
    title: 'Hazaribagh Hand-Burnished Watch Strap (20mm)',
    collection: 'Atelier Leather',
    category: 'Full-Grain Leather',
    brandMark: 'HANDS & HEAD',
    branchId: 'JP_EXPORT',
    specLabel: '2.2mm Box Calf · Quick-Release Spring',
    gsmOrMm: '2.2 mm',
    hardwareGrade: '316L Tang Buckle',
    moq: 40,
    leadTimeDays: 10,
    priceBdt: 1950,
    fobUsd: 11.5,
    stock: 84,
    status: 'Active',
    supplierId: 'sup_himeji_heritage_leather_08',
    mediaUrl: IMG.handfilmBench,
  },
  {
    id: 'prd-atl-02',
    sku: 'HH-ATL-02',
    title: 'Archival Saddle-Stitched Desk Valet Tray',
    collection: 'Atelier Leather',
    category: 'Full-Grain Leather',
    brandMark: 'HANDS & HEAD',
    branchId: 'EU_WHOLESALE',
    specLabel: '3.2mm Moulded Veg-Tan · Corner Snaps',
    gsmOrMm: '3.2 mm',
    hardwareGrade: 'Antique Brass Snap',
    moq: 30,
    leadTimeDays: 12,
    priceBdt: 2450,
    fobUsd: 14.5,
    stock: 57,
    status: 'Active',
    supplierId: 'sup_konabari_vegetable_hide_03',
    mediaUrl: IMG.wallet,
  },
  {
    id: 'prd-atl-03',
    sku: 'HH-ATL-03',
    title: '6-Slot Vertical Atelier Card Sleeve',
    collection: 'Atelier Leather',
    category: 'Full-Grain Leather',
    brandMark: 'HANDS & HEAD',
    branchId: 'BD_D2C',
    specLabel: '1.4mm Full-Grain Aniline · Waxed Edge',
    gsmOrMm: '1.4 mm',
    hardwareGrade: 'Waxed Linen Thread',
    moq: 40,
    leadTimeDays: 10,
    priceBdt: 1750,
    fobUsd: 10.2,
    stock: 73,
    status: 'Active',
    supplierId: 'sup_tongi_hide_craft_exports_02',
    mediaUrl: IMG.wallet,
  },
  {
    id: 'prd-atl-04',
    sku: 'HH-ATL-04',
    title: 'Banani Monogram Notebook Cover (A5)',
    collection: 'Atelier Leather',
    category: 'Full-Grain Leather',
    brandMark: 'HANDFILM',
    branchId: 'BD_D2C',
    specLabel: '2.0mm Drum-Dyed Hide · Brass Pen Loop',
    gsmOrMm: '2.0 mm',
    hardwareGrade: 'Solid Brass Clip',
    moq: 30,
    leadTimeDays: 14,
    priceBdt: 3150,
    fobUsd: 18.8,
    stock: 42,
    status: 'Active',
    supplierId: 'sup_apex_hazaribagh_lwg_tannery_01',
    mediaUrl: IMG.folio,
  },
  {
    id: 'prd-atl-05',
    sku: 'HH-ATL-05',
    title: 'Long-Zip Continental Hide Clutch',
    collection: 'Atelier Leather',
    category: 'Full-Grain Leather',
    brandMark: 'HANDS & HEAD',
    branchId: 'EU_WHOLESALE',
    specLabel: '1.8mm Aniline Steerhide · 12 Card Bays',
    gsmOrMm: '1.8 mm',
    hardwareGrade: 'YKK Excella Silver',
    moq: 25,
    leadTimeDays: 15,
    priceBdt: 5400,
    fobUsd: 32.0,
    stock: 27,
    status: 'Active',
    supplierId: 'sup_savar_hemar_lwg_leather_05',
    mediaUrl: IMG.wallet,
  },
  {
    id: 'prd-atl-06',
    sku: 'HH-ATL-06',
    title: 'RAWx Embossed MagSafe Leather Folio',
    collection: 'Atelier Leather',
    category: 'Full-Grain Leather',
    brandMark: 'RAWx',
    branchId: 'BD_D2C',
    specLabel: '1.5mm Vegetable-Tanned · Micro-Suede',
    gsmOrMm: '1.5 mm',
    hardwareGrade: 'N52 Magnetic Array',
    moq: 50,
    leadTimeDays: 12,
    priceBdt: 2250,
    fobUsd: 13.5,
    stock: 61,
    status: 'Active',
    supplierId: 'sup_konabari_vegetable_hide_03',
    mediaUrl: IMG.folio,
  },
];

function hydrateCoreProducts(): ScaleProduct[] {
  const baseConverted: ScaleProduct[] = RAW_BASE_PRODUCTS_PACK.map((p) => {
    const isTee = p.sku.includes('TEE');
    const isBelt = p.sku.includes('3780') || p.sku.includes('BLT');
    const isBag = p.sku.includes('BRF') || p.sku.includes('FOL');
    const mediaUrl = isTee
      ? IMG.tee
      : p.sku.includes('BRF')
        ? IMG.rawxDuffel
        : p.sku.includes('FOL')
          ? IMG.folio
          : isBelt
            ? IMG.belt
            : IMG.wallet;
    const collection = isTee
      ? 'Heavyweight Apparel'
      : isBelt
        ? 'RAWx — Hide & Steel'
        : isBag
          ? 'Vegetable-Tanned Bags'
          : 'Atelier Leather';
    return {
      id: p.id,
      sku: p.sku,
      title: p.title,
      collection,
      category: isTee ? 'Heavyweight Apparel' : isBelt ? 'Hardware & Belts' : 'Full-Grain Leather',
      brandMark: isTee ? 'RAWx' : 'HANDS & HEAD',
      branchId: 'BD_D2C',
      specLabel: isTee ? '280 GSM Combed Jersey · Heavy Rib' : '2.2mm Full-Grain Veg-Tan Hide',
      gsmOrMm: isTee ? '280 GSM' : isBelt ? '3.5 mm' : '2.0 mm',
      hardwareGrade: isTee ? 'Combed Drop Cut' : isBelt ? '316L / Brushed Brass' : 'Waxed Saddle Stitch',
      moq: isTee ? 40 : 25,
      leadTimeDays: 14,
      priceBdt: p.price,
      fobUsd: Number((p.price / 160).toFixed(2)),
      stock: p.stock,
      status: p.stock <= 20 ? 'Low Stock' : 'Active',
      supplierId: isTee ? 'sup_gazipur_420gsm_loopback_09' : 'sup_apex_hazaribagh_lwg_tannery_01',
      mediaUrl,
    };
  });

  const combined = [...baseConverted, ...CURATED_EXTENDED_PRODUCTS];
  const seenSku = new Set<string>();
  return combined.filter((p) => {
    if (seenSku.has(p.sku)) return false;
    seenSku.add(p.sku);
    return true;
  });
}

// ============================================================================
// 4. HYDRATE 44 REAL ORDERS + B2B EXPORT POs (50 TOTAL)
// ============================================================================
const B2B_EXPORT_POS: ScaleOrder[] = [
  {
    id: 'ord-po-jp-2601',
    orderNumber: 'PO-JP-2601',
    customerId: 'CUST-JP-001',
    customerName: 'Kenji Takahashi',
    company: 'Arutemika Tokyo Concept Store',
    customerEmail: 'buying@arutemika.jp',
    supplierId: 'sup_apex_hazaribagh_lwg_tannery_01',
    supplierName: 'Hazaribagh & Savar LWG Gold Tannery Ltd',
    branchId: 'JP_EXPORT',
    channel: 'Japan Export',
    status: 'LC Opened',
    paymentMethod: 'Irrevocable LC at Sight',
    incoterm: 'FOB Chattogram',
    lineItems: [
      { sku: 'HH-BAG-01', title: 'Obsidian Buffalo Leather Weekender Duffel', qty: 120, unitPriceBdt: 11800, gsmOrMm: '1.8 mm' },
      { sku: 'RX-HS-01', title: 'RAWx 316L Steel & 3.5mm Bridle Buckle Belt', qty: 180, unitPriceBdt: 2850, gsmOrMm: '3.5 mm' },
    ],
    skuSummary: 'HH-BAG-01 ×120 + RX-HS-01 ×180',
    totalUnits: 300,
    totalBdt: 1929000,
    totalDisplay: '৳1,929,000',
    destination: 'Tokyo, Japan',
    createdAt: '2026-10-06',
    isoDate: '2026-10-06T09:30:00.000Z',
  },
  {
    id: 'ord-po-eu-2602',
    orderNumber: 'PO-EU-2602',
    customerId: 'CUST-EU-001',
    customerName: 'Lukas Van Der Berg',
    company: 'Nordic Tannery Distribution BV',
    customerEmail: 'lukas@nordictannery.nl',
    supplierId: 'sup_gazipur_420gsm_loopback_09',
    supplierName: 'Gazipur RAWx 420 GSM Heavyweight Knit Mill',
    branchId: 'EU_WHOLESALE',
    channel: 'EU Wholesale',
    status: 'In Production',
    paymentMethod: '50% Escrow / TT',
    incoterm: 'DDP Rotterdam',
    lineItems: [
      { sku: 'RAWX-HD-420', title: 'RAWx 420 GSM Loopback Obsidian Hoodie', qty: 240, unitPriceBdt: 2450, gsmOrMm: '420 GSM' },
    ],
    skuSummary: 'RAWX-HD-420 ×240',
    totalUnits: 240,
    totalBdt: 588000,
    totalDisplay: '৳588,000',
    destination: 'Amsterdam, Netherlands',
    createdAt: '2026-10-05',
    isoDate: '2026-10-05T14:15:00.000Z',
  },
  {
    id: 'ord-po-jp-2603',
    orderNumber: 'PO-JP-2603',
    customerId: 'CUST-JP-002',
    customerName: 'Haruki Sato',
    company: 'Kurogane Select Osaka',
    customerEmail: 'procurement@kurogane-osaka.jp',
    supplierId: 'sup_himeji_heritage_leather_08',
    supplierName: 'Tokyo / Himeji Heritage Harness Guild',
    branchId: 'JP_EXPORT',
    channel: 'Japan Export',
    status: 'QA Passed ±1.2mm',
    paymentMethod: 'LC Opened · AQL 1.5',
    incoterm: 'CIF Osaka',
    lineItems: [
      { sku: 'RX-HS-02', title: 'Hide & Steel Carabiner Crossbody Harness', qty: 90, unitPriceBdt: 4600, gsmOrMm: '2.4 mm' },
    ],
    skuSummary: 'RX-HS-02 ×90',
    totalUnits: 90,
    totalBdt: 414000,
    totalDisplay: '৳414,000',
    destination: 'Osaka, Japan',
    createdAt: '2026-10-04',
    isoDate: '2026-10-04T11:45:00.000Z',
  },
  {
    id: 'ord-po-eu-2604',
    orderNumber: 'PO-EU-2604',
    customerId: 'CUST-EU-002',
    customerName: 'Jonas Richter',
    company: 'Mitte Brutal Supply GmbH',
    customerEmail: 'j.richter@mittebrutal.de',
    supplierId: 'sup_ashulia_selvedge_woven_10',
    supplierName: 'Ashulia Indigo Selvedge & Duck Canvas Mill',
    branchId: 'EU_WHOLESALE',
    channel: 'EU Wholesale',
    status: 'LC Opened',
    paymentMethod: 'Deutsche Bank LC',
    incoterm: 'FOB Dhaka Air',
    lineItems: [
      { sku: 'RAWX-CRG-380', title: 'Ashulia Waxed Canvas Cargo Trouser', qty: 160, unitPriceBdt: 3100, gsmOrMm: '380 GSM' },
    ],
    skuSummary: 'RAWX-CRG-380 ×160',
    totalUnits: 160,
    totalBdt: 496000,
    totalDisplay: '৳496,000',
    destination: 'Berlin, Germany',
    createdAt: '2026-10-03',
    isoDate: '2026-10-03T16:10:00.000Z',
  },
  {
    id: 'ord-po-rawx-2605',
    orderNumber: 'PO-RAWX-2605',
    customerId: 'CUST-EU-004',
    customerName: 'Oliver Vance',
    company: 'Shoreditch Atelier Supply Ltd',
    customerEmail: 'oliver@shoreditchatelier.co.uk',
    supplierId: 'sup_dongguan_316l_brass_forge_06',
    supplierName: 'Dongguan 316L & Solid Brass Hardware Forge',
    branchId: 'EU_WHOLESALE',
    channel: 'RAWx Drop',
    status: 'Shipped',
    paymentMethod: 'Wire Paid (Wise/HSBC)',
    incoterm: 'DDP London',
    lineItems: [
      { sku: 'RX-HS-03', title: 'Solid Brass Garrison Roller Buckle Belt', qty: 110, unitPriceBdt: 3150, gsmOrMm: '4.0 mm' },
    ],
    skuSummary: 'RX-HS-03 ×110',
    totalUnits: 110,
    totalBdt: 346500,
    totalDisplay: '৳346,500',
    destination: 'London, United Kingdom',
    createdAt: '2026-10-02',
    isoDate: '2026-10-02T10:00:00.000Z',
  },
  {
    id: 'ord-po-eu-2606',
    orderNumber: 'PO-EU-2606',
    customerId: 'CUST-EU-003',
    customerName: 'Claire Moreau',
    company: 'Marais Hide Showroom SARL',
    customerEmail: 'claire@maraishide.fr',
    supplierId: 'sup_savar_hemar_lwg_leather_05',
    supplierName: 'Hemayetpur Eco Tannery Syndicate',
    branchId: 'EU_WHOLESALE',
    channel: 'EU Wholesale',
    status: 'LC Opened',
    paymentMethod: 'BNP Paribas LC',
    incoterm: 'CIF Le Havre',
    lineItems: [
      { sku: 'HH-BAG-03', title: 'Savar Saddle-Stitched Architect Tote', qty: 75, unitPriceBdt: 7900, gsmOrMm: '2.2 mm' },
    ],
    skuSummary: 'HH-BAG-03 ×75',
    totalUnits: 75,
    totalBdt: 592500,
    totalDisplay: '৳592,500',
    destination: 'Paris, France',
    createdAt: '2026-10-01',
    isoDate: '2026-10-01T08:40:00.000Z',
  },
];

function hydrateCoreOrders(): ScaleOrder[] {
  const realOrders: ScaleOrder[] = RAW_ORDERS_PACK.map((o, idx) => {
    const lineItems: ScaleOrderLineItem[] = (o.li.length > 0
      ? o.li
      : [{ s: 'HH-ATL-01', t: 'HANDS & HEAD Atelier Piece', q: 1, p: o.tot }]
    ).map((li) => ({
      sku: li.s,
      title: li.t,
      qty: li.q,
      unitPriceBdt: li.p,
      gsmOrMm: li.s.includes('TEE') ? '280 GSM' : '2.0 mm',
    }));
    const totalUnits = lineItems.reduce((s, li) => s + li.qty, 0);
    const totalBdt = Math.max(o.tot, lineItems.reduce((s, li) => s + li.qty * li.unitPriceBdt, 0));
    const skuSummary = lineItems.map((li) => `${li.sku} ×${li.qty}`).join(', ');
    const isPaid = o.ps.toLowerCase() === 'paid' || o.st === 'completed';
    const isFulfilled = o.fs.toLowerCase() === 'fulfilled' || o.st === 'completed';
    const status = isFulfilled
      ? idx % 2 === 0
        ? 'Delivered'
        : 'Shipped'
      : isPaid
        ? 'Paid'
        : idx % 3 === 0
          ? 'In Production'
          : 'QA Passed ±1.2mm';

    return {
      id: o.id,
      orderNumber: o.num || `HH-${1000 + idx}`,
      customerId: o.cid,
      customerName: o.cn,
      customerEmail: o.ce,
      supplierId: o.li.some((i) => i.s.includes('TEE'))
        ? 'sup_gazipur_420gsm_loopback_09'
        : 'sup_apex_hazaribagh_lwg_tannery_01',
      supplierName: o.li.some((i) => i.s.includes('TEE'))
        ? 'Gazipur RAWx 420 GSM Heavyweight Knit Mill'
        : 'Hazaribagh & Savar LWG Gold Tannery Ltd',
      branchId: 'BD_D2C',
      channel: o.li.some((i) => i.s.includes('TEE')) ? 'RAWx Drop' : 'Dhaka D2C',
      status,
      paymentMethod: o.pm.toUpperCase() || 'COD',
      incoterm: 'Dhaka Same-Day',
      lineItems,
      skuSummary,
      totalUnits,
      totalBdt,
      totalDisplay: `৳${totalBdt.toLocaleString()}`,
      destination: `${o.city || 'Dhaka'}, Bangladesh`,
      createdAt: o.ca.slice(0, 10),
      isoDate: o.ca,
    };
  });

  return [...B2B_EXPORT_POS, ...realOrders];
}

// ============================================================================
// 5. FROZEN IMMUTABLE CORE DATASETS & MERGE GUARDS (NEVER WIPE / NEVER 0)
// ============================================================================
export const LOCKED_CORE_CUSTOMERS: readonly ScaleCustomer[] = Object.freeze(hydrateCoreCustomers());
export const LOCKED_CORE_SUPPLIERS: readonly ScaleSupplier[] = Object.freeze(hydrateCoreSuppliers());
export const LOCKED_CORE_ORDERS: readonly ScaleOrder[] = Object.freeze(hydrateCoreOrders());
export const LOCKED_CORE_PRODUCTS: readonly ScaleProduct[] = Object.freeze(hydrateCoreProducts());

export const LOCKED_CORE_COUNTS = Object.freeze({
  customers: LOCKED_CORE_CUSTOMERS.length,
  suppliers: LOCKED_CORE_SUPPLIERS.length,
  orders: LOCKED_CORE_ORDERS.length,
  products: LOCKED_CORE_PRODUCTS.length,
});

export const LOCKED_CORE_IDS = {
  customers: new Set(LOCKED_CORE_CUSTOMERS.map((c) => c.id)),
  suppliers: new Set(LOCKED_CORE_SUPPLIERS.map((s) => s.id)),
  orders: new Set(LOCKED_CORE_ORDERS.map((o) => o.id)),
  products: new Set(LOCKED_CORE_PRODUCTS.map((p) => p.id)),
  productSkus: new Set(LOCKED_CORE_PRODUCTS.map((p) => p.sku)),
};

export const LOCKED_CODEBASE_CORE = Object.freeze({
  badgeLabel: 'LOCKED // CODEBASE CORE SYNCED',
  counts: LOCKED_CORE_COUNTS,
  customers: LOCKED_CORE_CUSTOMERS,
  suppliers: LOCKED_CORE_SUPPLIERS,
  orders: LOCKED_CORE_ORDERS,
  products: LOCKED_CORE_PRODUCTS,
});

export function cloneLockedCustomers(): ScaleCustomer[] {
  return LOCKED_CORE_CUSTOMERS.map((c) => ({ ...c, tags: [...c.tags] }));
}

export function cloneLockedSuppliers(): ScaleSupplier[] {
  return LOCKED_CORE_SUPPLIERS.map((s) => ({ ...s, compliance: [...s.compliance] }));
}

export function cloneLockedOrders(): ScaleOrder[] {
  return LOCKED_CORE_ORDERS.map((o) => ({
    ...o,
    lineItems: o.lineItems.map((li) => ({ ...li })),
  }));
}

export function cloneLockedProducts(): ScaleProduct[] {
  return LOCKED_CORE_PRODUCTS.map((p) => ({ ...p }));
}

/**
 * Permanent Merge Guard (`baseRecords + userAdditions`):
 * Guarantees locked baseline records can never be cleared, replaced with [], or wiped.
 */
export function mergeWithLockedCustomers(incoming?: ScaleCustomer[] | null): ScaleCustomer[] {
  const base = cloneLockedCustomers();
  if (!Array.isArray(incoming) || incoming.length === 0) return base;
  const idxById = new Map<string, number>();
  for (let i = 0; i < base.length; i += 1) idxById.set(base[i].id, i);
  const additions: ScaleCustomer[] = [];
  for (let i = 0; i < incoming.length; i += 1) {
    const item = incoming[i];
    if (!item || !item.id) continue;
    const hit = idxById.get(item.id);
    if (hit !== undefined) {
      base[hit] = { ...base[hit], ...item };
    } else {
      additions.push(item);
    }
  }
  return additions.length > 0 ? [...additions, ...base] : base;
}

export function mergeWithLockedSuppliers(incoming?: ScaleSupplier[] | null): ScaleSupplier[] {
  const base = cloneLockedSuppliers();
  if (!Array.isArray(incoming) || incoming.length === 0) return base;
  const idxById = new Map<string, number>();
  for (let i = 0; i < base.length; i += 1) idxById.set(base[i].id, i);
  const additions: ScaleSupplier[] = [];
  for (let i = 0; i < incoming.length; i += 1) {
    const item = incoming[i];
    if (!item || !item.id) continue;
    const hit = idxById.get(item.id);
    if (hit !== undefined) {
      base[hit] = { ...base[hit], ...item };
    } else {
      additions.push(item);
    }
  }
  return additions.length > 0 ? [...additions, ...base] : base;
}

export function mergeWithLockedOrders(incoming?: ScaleOrder[] | null): ScaleOrder[] {
  const base = cloneLockedOrders();
  if (!Array.isArray(incoming) || incoming.length === 0) return base;
  const idxById = new Map<string, number>();
  for (let i = 0; i < base.length; i += 1) idxById.set(base[i].id, i);
  const additions: ScaleOrder[] = [];
  for (let i = 0; i < incoming.length; i += 1) {
    const item = incoming[i];
    if (!item || !item.id) continue;
    const hit = idxById.get(item.id);
    if (hit !== undefined) {
      base[hit] = { ...base[hit], ...item };
    } else {
      additions.push(item);
    }
  }
  return additions.length > 0 ? [...additions, ...base] : base;
}

export function mergeWithLockedProducts(incoming?: ScaleProduct[] | null): ScaleProduct[] {
  const base = cloneLockedProducts();
  if (!Array.isArray(incoming) || incoming.length === 0) return base;
  const idxBySku = new Map<string, number>();
  for (let i = 0; i < base.length; i += 1) idxBySku.set(base[i].sku, i);
  const additions: ScaleProduct[] = [];
  for (let i = 0; i < incoming.length; i += 1) {
    const item = incoming[i];
    if (!item || !item.sku) continue;
    const hit = idxBySku.get(item.sku);
    if (hit !== undefined) {
      base[hit] = { ...base[hit], ...item };
    } else {
      additions.push(item);
    }
  }
  return additions.length > 0 ? [...additions, ...base] : base;
}

// ============================================================================
// 6. ADAPTERS & MERGE GUARDS FOR ADMIN STORE (builderStore / mockStoreData)
// ============================================================================
export function buildLockedAdminOrders(): AdminOrder[] {
  return LOCKED_CORE_ORDERS.map((o) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    customerName: o.customerName,
    company: o.company,
    branchId: o.branchId,
    channel:
      o.channel === 'EU Wholesale' || o.channel === 'Japan Export' || o.channel === 'RAWx Drop'
        ? o.channel
        : 'Dhaka D2C',
    itemsCount: o.totalUnits,
    skuSummary: o.skuSummary,
    totalBdt: o.totalBdt,
    totalDisplay: o.totalDisplay,
    paymentStatus: /lc/i.test(o.paymentMethod)
      ? 'Net 30'
      : /escrow/i.test(o.paymentMethod)
        ? '50% Escrow'
        : /cod/i.test(o.paymentMethod)
          ? 'COD Pending'
          : 'Paid',
    fulfillmentStatus:
      o.status === 'Delivered'
        ? 'Fulfilled'
        : o.status === 'Shipped'
          ? 'In Transit'
          : o.status === 'In Production' || o.status === 'QA Passed ±1.2mm'
            ? 'In Production'
            : 'Unfulfilled',
    destination: o.destination,
    createdAt: o.createdAt,
  }));
}

export function buildLockedAdminProducts(): AdminProduct[] {
  return LOCKED_CORE_PRODUCTS.map((p) => ({
    id: p.id,
    sku: p.sku,
    title: p.title,
    category:
      p.category === 'Heavyweight Apparel' ||
      p.category === 'Hardware & Belts' ||
      p.category === 'Travel & Carry'
        ? p.category
        : 'Full-Grain Leather',
    brandMark:
      p.brandMark === 'RAWx' || p.brandMark === 'HANDFILM' ? p.brandMark : 'HANDS & HEAD',
    branchId: p.branchId,
    specLabel: p.specLabel,
    gsmOrMm: p.gsmOrMm,
    hardwareGrade: p.hardwareGrade,
    moq: p.moq,
    leadTimeDays: p.leadTimeDays,
    priceBdt: p.priceBdt,
    fobUsd: p.fobUsd,
    stock: p.stock,
    status: p.status === 'Low Stock' || p.status === 'Draft' ? p.status : 'Active',
    mediaId: MEDIA_BY_URL_ID[p.mediaUrl] || 'media-atelier-hero',
  }));
}

export function buildLockedAdminCustomers(): AdminCustomer[] {
  return LOCKED_CORE_CUSTOMERS.slice(0, 100).map((c) => ({
    id: c.id,
    name: c.name,
    company: c.company,
    segment:
      c.segment === 'B2B Key Account' ||
      c.segment === 'EU Distributor' ||
      c.segment === 'JP Concept Store'
        ? c.segment
        : 'VIP D2C',
    branchId: c.branchId,
    city: c.city,
    country: c.country,
    ordersCount: c.ordersCount,
    lifetimeSpendBdt: c.lifetimeSpendBdt,
    lastOrderAt: c.lastOrderAt,
  }));
}

export function mergeWithLockedAdminOrders(incoming?: AdminOrder[] | null): AdminOrder[] {
  const base = buildLockedAdminOrders();
  if (!Array.isArray(incoming) || incoming.length === 0) return base;
  const idxById = new Map<string, number>();
  base.forEach((o, i) => idxById.set(o.id, i));
  const additions: AdminOrder[] = [];
  incoming.forEach((item) => {
    if (!item || !item.id) return;
    const hit = idxById.get(item.id);
    if (hit !== undefined) base[hit] = { ...base[hit], ...item };
    else additions.push(item);
  });
  return additions.length > 0 ? [...additions, ...base] : base;
}

export function mergeWithLockedAdminProducts(incoming?: AdminProduct[] | null): AdminProduct[] {
  const base = buildLockedAdminProducts();
  if (!Array.isArray(incoming) || incoming.length === 0) return base;
  const idxBySku = new Map<string, number>();
  base.forEach((p, i) => idxBySku.set(p.sku, i));
  const additions: AdminProduct[] = [];
  incoming.forEach((item) => {
    if (!item || !item.sku) return;
    const hit = idxBySku.get(item.sku);
    if (hit !== undefined) base[hit] = { ...base[hit], ...item };
    else additions.push(item);
  });
  return additions.length > 0 ? [...additions, ...base] : base;
}
