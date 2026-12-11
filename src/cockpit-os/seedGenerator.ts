import { STUDIO_IMAGES } from '../components/cockpit/adminStateStore';
import { createAuditEntry } from './auditHash';
import { COMMERCE_STORAGE_SCHEMA_VERSION } from './storageAdapter';
import {
  AuditLogEntry,
  COCKPIT_LOCATIONS,
  CockpitBuyer,
  CockpitCollection,
  CockpitDraftOrder,
  CockpitLocation,
  CockpitOrder,
  CockpitPersistedSnapshot,
  CockpitProduct,
  CockpitVariant,
  ConcreteBrandId,
  FinancialStatus,
  FulfillmentStatus,
  HardwareGrade,
  HideType,
  IncotermsCode,
  LocationInventoryBucket,
  OrderLineItem,
  ProductStatus,
  SalesChannelName,
  SlaCheckpoint,
  StockMovementEntry,
} from './types';

export const DEFAULT_DEMO_SEED = 20261211;

/** Mulberry32 deterministic PRNG */
function createPrng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, list: readonly T[]): T {
  return list[Math.floor(rng() * list.length)];
}

function intRange(rng: () => number, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const BRAND_PROFILES: Record<
  ConcreteBrandId,
  {
    prefix: string;
    vendor: string;
    channels: SalesChannelName[];
    wings: CockpitProduct['wing'][];
    categories: string[];
    adjectives: string[];
    nouns: string[];
    defaultHide: HideType;
    hardwarePool: HardwareGrade[];
    images: string[];
  }
> = {
  HANDS_AND_HEAD: {
    prefix: 'HH',
    vendor: 'HANDS & HEAD Atelier',
    channels: ['Online Store', 'B2B Wholesale'],
    wings: ['Leather', 'Harness', 'Lingerie', 'Hub'],
    categories: ['Leather Goods', 'Harness & Straps', 'Lingerie Atelier', 'Travel & Folios', 'Belts'],
    adjectives: ['Full-Grain', 'Aniline', 'Architectural', 'Hand-Burnished', 'Saddle-Stitched', 'Artisan', 'Heritage'],
    nouns: ['Bi-Fold Wallet', 'Chest Harness', 'Contour Bralette', 'Weekender Duffel', 'Passport Folio', 'Dress Belt', 'Card Case', 'Messenger Satchel'],
    defaultHide: 'Vegetable-Tanned Cowhide',
    hardwarePool: ['316L', 'Solid Brass', '516L'],
    images: [STUDIO_IMAGES.wallet, STUDIO_IMAGES.belt, STUDIO_IMAGES.folio, STUDIO_IMAGES.heroBanner],
  },
  RAWX: {
    prefix: 'RX',
    vendor: 'RAWx Heavy Lab',
    channels: ['RAWx Drop', 'Online Store', 'B2B Wholesale'],
    wings: ['RMG', 'Hub'],
    categories: ['Heavyweight Tees', 'Drop-Shoulder Hoodies', 'Cargo Trousers', 'Atelier Outerwear', 'Knitwear'],
    adjectives: ['280 GSM', '360 GSM', '420 GSM', 'Raw-Edge', 'Boxy', 'Overdyed', 'Enzyme-Washed'],
    nouns: ['Heavyweight Tee', 'Zip Hoodie', 'Utility Jacket', 'Wide-Leg Cargo', 'Crewneck Sweatshirt', 'Workwear Overshirt', 'Compression Tank'],
    defaultHide: 'N/A (RMG Textile)',
    hardwarePool: ['316L', '516L', 'None'],
    images: [STUDIO_IMAGES.tee, STUDIO_IMAGES.heroBanner],
  },
  ARUTEMIKA: {
    prefix: 'AR',
    vendor: 'Arutemika Export',
    channels: ['Arutemika', 'B2B Wholesale'],
    wings: ['Leather', 'Harness'],
    categories: ['Export Belts', 'Executive Folios', 'Small Leather Goods', 'Bespoke Straps', 'Tannery Capsules'],
    adjectives: ['Vegetable-Tanned', 'EUDR-Certified', 'Full-Grain Buffalo', 'Calfskin', 'Bespoke', 'Waxed', 'Drum-Dyed'],
    nouns: ['Executive Belt', 'Portfolio Sleeve', 'Watch Strap', 'Briefcase', 'Valet Tray', 'Key Organizer', 'Luggage Tag', 'Dopp Kit'],
    defaultHide: 'Full-Grain Buffalo',
    hardwarePool: ['Solid Brass', '316L', '516L'],
    images: [STUDIO_IMAGES.belt, STUDIO_IMAGES.folio, STUDIO_IMAGES.wallet],
  },
  HANDFILM: {
    prefix: 'HF',
    vendor: 'HANDFILM Studio',
    channels: ['Online Store', 'RAWx Drop'],
    wings: ['Editorial', 'Lingerie', 'Harness'],
    categories: ['Editorial Editions', 'Lookbook Capsules', 'Camera Straps', 'Studio Apparel', 'Collector Prints'],
    adjectives: ['Monochrome', 'Archival', 'Director-Cut', 'Limited Edition', 'Noir', 'Tactile', 'Studio'],
    nouns: ['Camera Harness', 'Field Vest', 'Monograph Set', 'Silk Slip Set', 'Leather Lens Pouch', 'Gaffer Tote', 'Editorial Cap'],
    defaultHide: 'Aniline Calfskin',
    hardwarePool: ['316L', 'Solid Brass', 'None'],
    images: [STUDIO_IMAGES.heroBanner, STUDIO_IMAGES.folio, STUDIO_IMAGES.tee, STUDIO_IMAGES.wallet],
  },
};

const COLOR_POOL = ['Obsidian Black', 'Chestnut', 'Espresso', 'Cognac', 'Oxblood', 'Bone Chalk', 'Slate Charcoal', 'Olive Drab'] as const;
const SIZE_POOL_APPAREL = ['S', 'M', 'L', 'XL'] as const;
const SIZE_POOL_LEATHER = ['Standard', '32"', '34"', '36"'] as const;
const EDITION_POOL = ['Core', 'Atelier', 'Export Batch', 'Limited'] as const;

const BUYER_FIRST_NAMES = [
  'Rakib', 'Nadia', 'Tanvir', 'Farhana', 'Hendrik', 'Sanne', 'Lukas', 'Elena',
  'Kenji', 'Yuki', 'Camille', 'Oliver', 'Tariq', 'Zara', 'Mateo', 'Freya',
  'Arjun', 'Mei', 'Sofia', 'Jonas', 'Amina', 'Liam', 'Hana', 'Darius',
];
const BUYER_LAST_NAMES = [
  'Himon', 'Rahman', 'Chowdhury', 'Islam', 'Bakker', 'de Vries', 'Weber', 'Rostova',
  'Takahashi', 'Sato', 'Laurent', 'Bennett', 'Al-Mansoor', 'Keller', 'Vargas', 'Lindholm',
  'Kapoor', 'Chen', 'Moretti', 'Vogel', 'Hossain', 'Kowalski', 'Novak', 'Ahmadi',
];
const COMPANY_SUFFIXES = [
  'Leather Collective B.V.', 'Apparel GmbH', 'Craft Trading Co.', 'Concept Store',
  'Atelier Group', 'Export House Ltd.', 'Department Berlin', 'Boutique Paris',
  'Supply Co.', 'Studio Tokyo', 'Mercantile UK', 'Fashion Syndicate',
];
const MARKETS = [
  { country: 'Bangladesh', city: 'Dhaka', street: 'Road 11, Banani', incoterm: 'DOMESTIC' as IncotermsCode, currency: 'BDT' as const },
  { country: 'Bangladesh', city: 'Chattogram', street: 'CDA Avenue, Nasirabad', incoterm: 'DOMESTIC' as IncotermsCode, currency: 'BDT' as const },
  { country: 'Netherlands', city: 'Amsterdam', street: 'Keizersgracht 412', incoterm: 'FOB' as IncotermsCode, currency: 'EUR' as const },
  { country: 'Germany', city: 'Berlin', street: 'Torstrasse 94, Mitte', incoterm: 'DDP' as IncotermsCode, currency: 'EUR' as const },
  { country: 'United Kingdom', city: 'London', street: 'Redchurch St, Shoreditch', incoterm: 'FOB' as IncotermsCode, currency: 'EUR' as const },
  { country: 'Japan', city: 'Tokyo', street: 'Minami-Aoyama, Minato-ku', incoterm: 'EXW' as IncotermsCode, currency: 'USD' as const },
  { country: 'France', city: 'Paris', street: 'Rue Vieille-du-Temple, Le Marais', incoterm: 'DDP' as IncotermsCode, currency: 'EUR' as const },
  { country: 'United States', city: 'New York', street: 'Mercer St, SoHo', incoterm: 'FOB' as IncotermsCode, currency: 'USD' as const },
  { country: 'UAE', city: 'Dubai', street: 'Alserkal Avenue, Al Quoz', incoterm: 'EXW' as IncotermsCode, currency: 'USD' as const },
];

const CARRIERS_DOMESTIC = ['Steadfast Courier', 'Pathao Express', 'RedX Priority'] as const;
const CARRIERS_EXPORT = ['DHL Express', 'FedEx Priority Freight', 'Maersk Air Cargo', 'UPS Worldwide'] as const;

function buildEmptyLocationMap(): Record<CockpitLocation, LocationInventoryBucket> {
  return {
    'Dhaka Floor 01': { available: 0, committed: 0, onHand: 0, incoming: 0 },
    'Dhaka Floor 02': { available: 0, committed: 0, onHand: 0, incoming: 0 },
    'Dhaka Floor 03': { available: 0, committed: 0, onHand: 0, incoming: 0 },
    'Hazaribagh Tannery': { available: 0, committed: 0, onHand: 0, incoming: 0 },
    'Export Bonded Warehouse': { available: 0, committed: 0, onHand: 0, incoming: 0 },
  };
}

export function generateDeterministicCockpitSeed(seedNumber = DEFAULT_DEMO_SEED): CockpitPersistedSnapshot {
  const rng = createPrng(seedNumber);
  const baseEpoch = Date.UTC(2026, 11, 11, 12, 0, 0); // 2026-12-11T12:00:00Z
  const brands: ConcreteBrandId[] = ['HANDS_AND_HEAD', 'RAWX', 'ARUTEMIKA', 'HANDFILM'];

  // 1. Generate 360 Products with ~1,150 Variants across all 4 brands
  const products: CockpitProduct[] = [];
  const stockLedger: StockMovementEntry[] = [];
  const totalProducts = 360;

  for (let i = 0; i < totalProducts; i += 1) {
    const brandId = brands[i % brands.length];
    const profile = BRAND_PROFILES[brandId];
    const adj = profile.adjectives[i % profile.adjectives.length];
    const noun = profile.nouns[Math.floor(i / profile.adjectives.length) % profile.nouns.length];
    const seriesCode = String(i + 101).padStart(3, '0');
    const title = `${adj} ${noun} ${seriesCode}`;
    const handle = slugify(`${profile.prefix}-${title}`);
    const baseSku = `${profile.prefix}-${slugify(noun).slice(0, 3).toUpperCase()}-${seriesCode}`;
    const wing = profile.wings[i % profile.wings.length];
    const category = profile.categories[i % profile.categories.length];
    const isRmg = brandId === 'RAWX' || wing === 'RMG' || wing === 'Lingerie';
    const basePrice = isRmg ? intRange(rng, 1450, 5800) : intRange(rng, 2200, 14500);
    const compareAt = rng() > 0.45 ? Math.round(basePrice * (1.15 + rng() * 0.18)) : undefined;
    const baseCost = Math.round(basePrice * (0.34 + rng() * 0.16));
    const statusRoll = rng();
    const status: ProductStatus = statusRoll < 0.78 ? 'Active' : statusRoll < 0.92 ? 'Draft' : 'Archived';
    const hardware = pick(rng, profile.hardwarePool);
    const hideType: HideType = isRmg
      ? 'N/A (RMG Textile)'
      : pick(rng, ['Vegetable-Tanned Cowhide', 'Full-Grain Buffalo', 'Aniline Calfskin'] as const);
    const image = profile.images[i % profile.images.length];
    const variantCount = 3 + (i % 2); // 3 or 4 variants -> ~1,260 variants total!

    const sizePool = isRmg ? SIZE_POOL_APPAREL : SIZE_POOL_LEATHER;
    const chosenSizes = sizePool.slice(0, variantCount);
    const chosenColor = pick(rng, COLOR_POOL);
    const chosenEdition = pick(rng, EDITION_POOL);

    const productLocStock = buildEmptyLocationMap();
    const variants: CockpitVariant[] = [];

    for (let vIdx = 0; vIdx < variantCount; vIdx += 1) {
      const size = chosenSizes[vIdx];
      const color = vIdx === variantCount - 1 && variantCount > 3 ? pick(rng, COLOR_POOL) : chosenColor;
      const vSku = `${baseSku}-${size.replace(/"/g, '')}-${color.slice(0, 2).toUpperCase()}`;
      const vPrice = basePrice + vIdx * 100;
      const vCost = baseCost + vIdx * 35;
      const vStock = buildEmptyLocationMap();

      // Intentionally create realistic low-stock SKUs (~14%) for alerts & filters
      const isLowStockSku = i % 7 === 0;
      let vAvail = 0;
      let vComm = 0;
      let vInc = 0;

      for (const loc of COCKPIT_LOCATIONS) {
        const av = isLowStockSku
          ? loc === 'Dhaka Floor 01'
            ? intRange(rng, 0, 5)
            : intRange(rng, 0, 2)
          : intRange(rng, 4, 48);
        const cm = intRange(rng, 0, Math.min(12, av + 4));
        const inc = rng() > 0.65 ? intRange(rng, 20, 150) : 0;
        vStock[loc] = { available: av, committed: cm, onHand: av + cm, incoming: inc };
        vAvail += av;
        vComm += cm;
        vInc += inc;

        productLocStock[loc].available += av;
        productLocStock[loc].committed += cm;
        productLocStock[loc].onHand += av + cm;
        productLocStock[loc].incoming += inc;
      }

      variants.push({
        id: `var-${baseSku.toLowerCase()}-${vIdx + 1}`,
        productId: `prod-${baseSku.toLowerCase()}`,
        sku: vSku,
        barcode: `880${String(100000000 + i * 10 + vIdx)}`,
        title: `${size} / ${color} / ${hardware}`,
        size,
        color,
        hardware,
        edition: chosenEdition,
        priceBdt: vPrice,
        compareAtBdt: compareAt ? compareAt + vIdx * 100 : undefined,
        costBdt: vCost,
        enabled: status !== 'Archived',
        image,
        stockByLocation: vStock,
        totalAvailable: vAvail,
        totalCommitted: vComm,
        totalOnHand: vAvail + vComm,
        totalIncoming: vInc,
      });
    }

    const totalAvailable = COCKPIT_LOCATIONS.reduce((s, l) => s + productLocStock[l].available, 0);
    const totalCommitted = COCKPIT_LOCATIONS.reduce((s, l) => s + productLocStock[l].committed, 0);
    const totalIncoming = COCKPIT_LOCATIONS.reduce((s, l) => s + productLocStock[l].incoming, 0);
    const createdMs = baseEpoch - intRange(rng, 5, 180) * 86400000;
    const updatedMs = createdMs + intRange(rng, 1, 5) * 86400000;
    const unitsSold30d = status === 'Active' ? intRange(rng, 4, 140) : 0;

    const tags = Array.from(
      new Set([
        wing,
        category,
        profile.prefix,
        hardware !== 'None' ? hardware : 'RMG',
        isRmg ? `${intRange(rng, 220, 420)} GSM` : 'Full-Grain',
        ...(i % 5 === 0 ? ['Export-SLA', 'EUDR'] : []),
        ...(i % 7 === 0 ? ['Low-Stock-Watch'] : []),
      ])
    );

    const product: CockpitProduct = {
      id: `prod-${baseSku.toLowerCase()}`,
      brandId,
      title,
      subtitle: isRmg
        ? `${intRange(rng, 240, 420)} GSM combed ring-spun · AQL 1.5 export spec`
        : `${hideType} (${(1.4 + rng() * 2.2).toFixed(1)}mm) · ${hardware} hardware`,
      handle,
      description: `${title} manufactured under ${profile.vendor} tolerances with verified AQL 1.5 inspection and serialized lot tracking across Dhaka & Gazipur.`,
      status,
      channels: profile.channels,
      wing,
      category,
      vendor: profile.vendor,
      sku: baseSku,
      barcode: `880${String(900000000 + i)}`,
      priceBdt: basePrice,
      compareAtBdt: compareAt,
      costBdt: baseCost,
      taxable: true,
      moqTiers: [
        { minQty: 50, maxQty: 199, unitPriceBdt: Math.round(basePrice * 0.72), discountPct: 28 },
        { minQty: 200, maxQty: 499, unitPriceBdt: Math.round(basePrice * 0.62), discountPct: 38 },
        { minQty: 500, maxQty: null, unitPriceBdt: Math.round(basePrice * 0.54), discountPct: 46 },
      ],
      trackInventory: true,
      continueSellingWhenOutOfStock: false,
      media: [
        {
          id: `med-${i}-1`,
          url: image,
          alt: `${title} primary studio angle`,
          kind: 'image',
          featured: true,
          position: 0,
          status: 'ok',
        },
        {
          id: `med-${i}-2`,
          url: profile.images[(i + 1) % profile.images.length],
          alt: `${title} lookbook detail`,
          kind: 'lookbook',
          featured: false,
          position: 1,
          status: 'ok',
        },
      ],
      weightGrams: isRmg ? intRange(rng, 260, 780) : intRange(rng, 140, 1450),
      dimensionsCm: isRmg ? '32 × 26 × 5' : '24 × 16 × 6',
      hsCode: isRmg ? '6109.10.00' : '4202.31.00',
      countryOfOrigin: 'Bangladesh',
      metafields: {
        fabricGsm: isRmg ? intRange(rng, 220, 420) : undefined,
        aqlLevel: i % 4 === 0 ? 'AQL 2.5' : 'AQL 1.5',
        moq: isRmg ? 200 : 50,
        gerberNestingPct: isRmg ? Number((81.5 + rng() * 9.5).toFixed(1)) : undefined,
        hideType,
        hideThicknessMm: isRmg ? undefined : Number((1.4 + rng() * 2.2).toFixed(1)),
        hardwareGrade: hardware,
        stitchSpec: isRmg ? 'Twin-needle 5-thread overlock' : '7 SPI waxed linen saddle stitch',
        edgeFinishing: isRmg ? 'Enzyme bio-wash + double rib bind' : '3-coat beeswax hand burnish',
        productionLeadTimeDays: isRmg ? intRange(rng, 18, 32) : intRange(rng, 10, 21),
        complianceTags: isRmg ? ['GOTS', 'OEKO-TEX', 'BSCI'] : ['REACH', 'LWG', 'EUDR'],
      },
      options: [
        { name: 'Size', values: [...chosenSizes] },
        { name: 'Color', values: [chosenColor] },
        { name: 'Hardware', values: [hardware] },
      ],
      variants,
      locationStock: productLocStock,
      totalAvailable,
      totalCommitted,
      totalOnHand: totalAvailable + totalCommitted,
      totalIncoming,
      tags,
      collectionIds: [],
      seoTitle: `${title} — ${profile.vendor}`,
      seoDescription: `Factory-direct ${title} crafted in Dhaka with ${isRmg ? 'heavyweight GSM knit' : hideType}.`,
      sales30dBdt: unitsSold30d * basePrice,
      unitsSold30d,
      version: 1,
      createdAt: new Date(createdMs).toISOString(),
      updatedAt: new Date(updatedMs).toISOString(),
    };

    products.push(product);

    if (i < 60) {
      stockLedger.push({
        id: `stk-seed-${i + 1}`,
        timestamp: new Date(updatedMs).toISOString(),
        brandId,
        productId: product.id,
        variantId: variants[0].id,
        sku: variants[0].sku,
        location: COCKPIT_LOCATIONS[i % COCKPIT_LOCATIONS.length],
        reason: i % 3 === 0 ? 'Production Run' : 'Received',
        delta: intRange(rng, 25, 180),
        previousAvailable: Math.max(0, variants[0].totalAvailable - 20),
        newAvailable: variants[0].totalAvailable,
        actor: 'Dhaka Floor Ledger',
        reference: `LOT-2026-${seriesCode}`,
      });
    }
  }

  // 2. Generate 520 Buyers across all 4 brands
  const buyers: CockpitBuyer[] = [];
  const totalBuyers = 520;
  for (let i = 0; i < totalBuyers; i += 1) {
    const brandId = brands[i % brands.length];
    const first = BUYER_FIRST_NAMES[i % BUYER_FIRST_NAMES.length];
    const last = BUYER_LAST_NAMES[Math.floor(i / BUYER_FIRST_NAMES.length) % BUYER_LAST_NAMES.length];
    const market = MARKETS[i % MARKETS.length];
    const isB2b = i % 3 === 0 || market.country !== 'Bangladesh';
    const companyName = isB2b
      ? `${last} ${COMPANY_SUFFIXES[i % COMPANY_SUFFIXES.length]}`
      : undefined;
    const emailSlug = slugify(`${first}.${last}.${i + 1}`);
    const createdMs = baseEpoch - intRange(rng, 10, 360) * 86400000;

    buyers.push({
      id: `buyer-${String(i + 1).padStart(4, '0')}`,
      brandId,
      name: `${first} ${last}`,
      email: `${emailSlug}@${isB2b ? 'trade-buyer.example' : 'patron.example'}`,
      phone: market.country === 'Bangladesh' ? `+880 17${intRange(rng, 10, 99)}-${intRange(rng, 100000, 999999)}` : `+31 20 ${intRange(rng, 200, 999)} ${intRange(rng, 1000, 9999)}`,
      companyName,
      buyerType: !isB2b ? 'D2C Patron' : i % 6 === 0 ? 'Export Distributor' : 'B2B Wholesale',
      country: market.country,
      city: market.city,
      shippingAddress: `${market.street}, ${market.city}, ${market.country}`,
      paymentTerms: isB2b ? pick(rng, ['Net 30', 'Net 45', '50% Advance'] as const) : pick(rng, ['Immediate', 'COD'] as const),
      ordersCount: 0,
      lifetimeSpendBdt: 0,
      segment: isB2b ? 'B2B Key Account' : i % 5 === 0 ? 'VIP' : i % 4 === 0 ? 'At Risk' : 'Repeat Buyer',
      tags: isB2b ? ['B2B', market.country, 'SLA-Tier'] : ['D2C', market.city],
      marketingConsent: rng() > 0.25,
      notes: isB2b ? `Preferred Incoterm: ${market.incoterm}. AQL 1.5 inspection report required.` : 'Standard patron profile.',
      version: 1,
      createdAt: new Date(createdMs).toISOString(),
      updatedAt: new Date(createdMs + 86400000).toISOString(),
    });
  }

  // 3. Generate 2,040 Orders across all 4 brands & aggregate buyer lifetime spend
  const orders: CockpitOrder[] = [];
  const totalOrders = 2040;
  const buyerById = new Map<string, CockpitBuyer>(buyers.map((b) => [b.id, b]));
  const productsByBrand: Record<ConcreteBrandId, CockpitProduct[]> = {
    HANDS_AND_HEAD: products.filter((p) => p.brandId === 'HANDS_AND_HEAD'),
    RAWX: products.filter((p) => p.brandId === 'RAWX'),
    ARUTEMIKA: products.filter((p) => p.brandId === 'ARUTEMIKA'),
    HANDFILM: products.filter((p) => p.brandId === 'HANDFILM'),
  };

  for (let i = 0; i < totalOrders; i += 1) {
    const brandId = brands[i % brands.length];
    const profile = BRAND_PROFILES[brandId];
    const buyer = buyers[(i * 7 + intRange(rng, 0, 5)) % buyers.length];
    const brandPool = productsByBrand[brandId];
    const lineCount = 1 + (i % 3);
    const items: OrderLineItem[] = [];

    const isExportSla = buyer.buyerType !== 'D2C Patron' || i % 5 === 0;
    const finRoll = rng();
    const financialStatus: FinancialStatus =
      finRoll < 0.62
        ? 'Paid'
        : finRoll < 0.8
          ? 'Pending'
          : finRoll < 0.91
            ? 'Authorized'
            : finRoll < 0.96
              ? 'Partially Refunded'
              : 'Refunded';

    const fulRoll = rng();
    const fulfillmentStatus: FulfillmentStatus =
      fulRoll < 0.56
        ? 'Fulfilled'
        : fulRoll < 0.78
          ? 'Unfulfilled'
          : fulRoll < 0.91
            ? 'In Progress'
            : 'Partially Fulfilled';

    let subtotal = 0;
    for (let li = 0; li < lineCount; li += 1) {
      const prod = brandPool[(i * 3 + li) % brandPool.length];
      const variant = prod.variants[li % prod.variants.length];
      const qty = isExportSla ? intRange(rng, 10, 65) : intRange(rng, 1, 4);
      const fulfilledQuantity =
        fulfillmentStatus === 'Fulfilled'
          ? qty
          : fulfillmentStatus === 'Partially Fulfilled'
            ? Math.max(1, Math.floor(qty / 2))
            : 0;
      const lineTotal = variant.priceBdt * qty;
      subtotal += lineTotal;
      items.push({
        id: `li-${i}-${li}`,
        productId: prod.id,
        variantId: variant.id,
        sku: variant.sku,
        title: prod.title,
        variantSpec: variant.title,
        image: prod.media[0]?.url || STUDIO_IMAGES.wallet,
        unitPriceBdt: variant.priceBdt,
        quantity: qty,
        fulfilledQuantity,
        lineTotalBdt: lineTotal,
      });
    }

    const discountBdt = i % 4 === 0 ? Math.round(subtotal * 0.08) : 0;
    const shippingBdt = isExportSla ? intRange(rng, 4500, 18500) : 120;
    const taxBdt = Math.round((subtotal - discountBdt) * 0.05);
    const totalBdt = subtotal - discountBdt + shippingBdt + taxBdt;
    const refundedBdt =
      financialStatus === 'Refunded'
        ? totalBdt
        : financialStatus === 'Partially Refunded'
          ? Math.round(totalBdt * 0.3)
          : 0;
    const paidBdt =
      financialStatus === 'Paid'
        ? totalBdt
        : financialStatus === 'Partially Refunded'
          ? totalBdt - refundedBdt
          : financialStatus === 'Refunded'
            ? 0
            : 0;
    const balanceDueBdt = Math.max(0, totalBdt - paidBdt - refundedBdt);

    const createdMs = baseEpoch - intRange(rng, 0, 120) * 86400000 - intRange(rng, 0, 86000) * 1000;
    const createdIso = new Date(createdMs).toISOString();
    const orderNumber = `#${profile.prefix}-${String(10001 + i)}`;
    const incoterms: IncotermsCode = isExportSla ? pick(rng, ['EXW', 'FOB', 'DDP'] as const) : 'DOMESTIC';
    const carrier = isExportSla ? pick(rng, CARRIERS_EXPORT) : pick(rng, CARRIERS_DOMESTIC);
    const trackingNumber =
      fulfillmentStatus === 'Fulfilled' || fulfillmentStatus === 'Partially Fulfilled'
        ? `${profile.prefix}TRK${String(740000 + i)}`
        : undefined;

    const stageDepth =
      fulfillmentStatus === 'Fulfilled'
        ? 4
        : fulfillmentStatus === 'Partially Fulfilled'
          ? 3
          : fulfillmentStatus === 'In Progress'
            ? 2
            : 1;

    const slaStages: SlaCheckpoint['stage'][] = [
      'Tech Pack Approved',
      'Cutting/Hide Selection',
      'QC / AQL 1.5',
      'Dispatched',
    ];

    const slaCheckpoints: SlaCheckpoint[] = slaStages.map((stage, idx) => ({
      stage,
      completed: idx < stageDepth,
      completedAt: idx < stageDepth ? new Date(createdMs + (idx + 1) * 43200000).toISOString() : undefined,
      assignee: idx === 0 ? 'Tech Desk' : idx === 1 ? 'Dhaka Floor 01' : idx === 2 ? 'AQL QA Team' : 'Export Dispatch',
    }));

    const order: CockpitOrder = {
      id: `ord-${profile.prefix.toLowerCase()}-${10001 + i}`,
      brandId,
      orderNumber,
      buyerId: buyer.id,
      buyerName: buyer.name,
      buyerEmail: buyer.email,
      buyerCompany: buyer.companyName,
      channel: pick(rng, profile.channels),
      financialStatus,
      fulfillmentStatus,
      incoterms,
      currency: isExportSla ? 'USD' : 'BDT',
      items,
      subtotalBdt: subtotal,
      discountBdt,
      shippingBdt,
      taxBdt,
      totalBdt,
      paidBdt,
      refundedBdt,
      balanceDueBdt,
      carrier,
      trackingNumber,
      shippingAddress: buyer.shippingAddress,
      billingAddress: buyer.shippingAddress,
      isExportSla,
      slaDueDate: isExportSla ? new Date(createdMs + 14 * 86400000).toISOString().slice(0, 10) : undefined,
      slaCheckpoints,
      tags: Array.from(new Set([profile.prefix, incoterms, ...(isExportSla ? ['Export/SLA', 'B2B'] : ['D2C'])])),
      notes: isExportSla ? `Export consignment (${incoterms}) · AQL 1.5 dossier attached.` : 'Standard retail fulfillment.',
      timeline: [
        {
          id: `tl-${i}-1`,
          timestamp: createdIso,
          actor: 'Order Engine',
          kind: 'created',
          message: `Order ${orderNumber} placed via ${profile.channels[0]} (${items.length} line item${items.length > 1 ? 's' : ''}).`,
        },
        ...(financialStatus === 'Paid'
          ? [
              {
                id: `tl-${i}-2`,
                timestamp: new Date(createdMs + 3600000).toISOString(),
                actor: 'Settlement Engine',
                kind: 'payment' as const,
                message: `Captured ৳${paidBdt.toLocaleString()} payment.`,
              },
            ]
          : []),
      ],
      version: 1,
      createdAt: createdIso,
      updatedAt: createdIso,
    };

    orders.push(order);

    const refBuyer = buyerById.get(buyer.id);
    if (refBuyer) {
      refBuyer.ordersCount += 1;
      refBuyer.lifetimeSpendBdt += Math.max(0, totalBdt - refundedBdt);
    }
  }

  // Sort orders newest first
  orders.sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));

  // 4. Generate 12 Collections (Manual + Smart AND/OR)
  const collections: CockpitCollection[] = [
    {
      id: 'col-hh-leather',
      brandId: 'HANDS_AND_HEAD',
      title: 'Full-Grain Atelier Leather',
      handle: 'full-grain-atelier-leather',
      description: 'Vegetable-tanned cowhide and aniline essentials with 316L & Solid Brass hardware.',
      mode: 'Smart',
      ruleCombinator: 'AND',
      rules: [
        { id: 'r-1', field: 'wing', operator: 'equals', value: 'Leather' },
        { id: 'r-2', field: 'status', operator: 'equals', value: 'Active' },
      ],
      manualProductIds: [],
      sortOrder: 'best_selling',
      published: true,
      version: 1,
      updatedAt: new Date(baseEpoch).toISOString(),
    },
    {
      id: 'col-hh-harness',
      brandId: 'HANDS_AND_HEAD',
      title: 'Architectural Harness & Straps',
      handle: 'architectural-harness',
      description: 'Precision harness leathercraft with 316L and 516L surgical-grade steel buckles.',
      mode: 'Smart',
      ruleCombinator: 'AND',
      rules: [{ id: 'r-3', field: 'wing', operator: 'equals', value: 'Harness' }],
      manualProductIds: [],
      sortOrder: 'newest',
      published: true,
      version: 1,
      updatedAt: new Date(baseEpoch).toISOString(),
    },
    {
      id: 'col-hh-lingerie',
      brandId: 'HANDS_AND_HEAD',
      title: 'Lingerie & Contour Atelier',
      handle: 'lingerie-atelier',
      description: 'Small-batch Dhaka atelier lingerie line engineered to AQL 1.5 export standards.',
      mode: 'Smart',
      ruleCombinator: 'AND',
      rules: [{ id: 'r-4', field: 'wing', operator: 'equals', value: 'Lingerie' }],
      manualProductIds: [],
      sortOrder: 'manual',
      published: true,
      version: 1,
      updatedAt: new Date(baseEpoch).toISOString(),
    },
    {
      id: 'col-rawx-280',
      brandId: 'RAWX',
      title: 'RAWx 280–420 GSM Heavy Drop',
      handle: 'rawx-heavy-drop',
      description: 'Heavyweight compact jersey & drop-shoulder outerwear isolated from Arutemika export lines.',
      mode: 'Smart',
      ruleCombinator: 'OR',
      rules: [
        { id: 'r-5', field: 'wing', operator: 'equals', value: 'RMG' },
        { id: 'r-6', field: 'tag', operator: 'contains', value: 'GSM' },
      ],
      manualProductIds: [],
      sortOrder: 'best_selling',
      published: true,
      version: 1,
      updatedAt: new Date(baseEpoch).toISOString(),
    },
    {
      id: 'col-aru-export',
      brandId: 'ARUTEMIKA',
      title: 'Arutemika EU/JP Export Capsule',
      handle: 'arutemika-export-capsule',
      description: 'EUDR-traceable buffalo and cowhide export leatherwear for European & Tokyo buyers.',
      mode: 'Manual',
      ruleCombinator: 'AND',
      rules: [],
      manualProductIds: productsByBrand.ARUTEMIKA.slice(0, 24).map((p) => p.id),
      sortOrder: 'manual',
      published: true,
      version: 1,
      updatedAt: new Date(baseEpoch).toISOString(),
    },
    {
      id: 'col-hf-editorial',
      brandId: 'HANDFILM',
      title: 'HANDFILM Director Editions',
      handle: 'handfilm-director-editions',
      description: 'Curated visual monograph capsules, camera harnesses, and studio wear.',
      mode: 'Manual',
      ruleCombinator: 'AND',
      rules: [],
      manualProductIds: productsByBrand.HANDFILM.slice(0, 18).map((p) => p.id),
      sortOrder: 'newest',
      published: true,
      version: 1,
      updatedAt: new Date(baseEpoch).toISOString(),
    },
  ];

  // 5. Generate 48 Draft Orders / B2B Quotes
  const draftOrders: CockpitDraftOrder[] = [];
  for (let i = 0; i < 48; i += 1) {
    const brandId = brands[i % brands.length];
    const profile = BRAND_PROFILES[brandId];
    const buyer = buyers[i * 3];
    const prod = productsByBrand[brandId][i % productsByBrand[brandId].length];
    const variant = prod.variants[0];
    const qty = intRange(rng, 25, 150);
    const lineTotal = variant.priceBdt * qty;
    const freightBdt = intRange(rng, 4500, 14000);
    const discountBdt = Math.round(lineTotal * 0.12);
    const taxBdt = Math.round((lineTotal - discountBdt) * 0.05);

    draftOrders.push({
      id: `drf-${String(1001 + i)}`,
      brandId,
      draftNumber: `#D-${profile.prefix}-${1001 + i}`,
      buyerId: buyer.id,
      buyerName: buyer.companyName || buyer.name,
      buyerEmail: buyer.email,
      incoterms: pick(rng, ['FOB', 'EXW', 'DDP'] as const),
      channel: 'B2B Wholesale',
      items: [
        {
          id: `dli-${i}`,
          productId: prod.id,
          variantId: variant.id,
          sku: variant.sku,
          title: prod.title,
          variantSpec: variant.title,
          image: prod.media[0]?.url || STUDIO_IMAGES.wallet,
          unitPriceBdt: variant.priceBdt,
          quantity: qty,
          fulfilledQuantity: 0,
          lineTotalBdt: lineTotal,
        },
      ],
      discountBdt,
      freightBdt,
      taxBdt,
      totalBdt: lineTotal - discountBdt + freightBdt + taxBdt,
      status: i % 3 === 0 ? 'Quote Sent' : 'Open',
      notes: 'Proforma quote awaiting buyer PO confirmation.',
      version: 1,
      createdAt: new Date(baseEpoch - i * 43200000).toISOString(),
      updatedAt: new Date(baseEpoch - i * 21600000).toISOString(),
    });
  }

  // 6. Genesis client-side append-only audit entries
  const auditLog: AuditLogEntry[] = [];
  const totalVariants = products.reduce((s, p) => s + p.variants.length, 0);
  const e1 = createAuditEntry({
    prevEntry: undefined,
    brandId: 'ALL',
    actor: 'Cockpit OS Seed Engine',
    entityType: 'system',
    entityId: `seed-${seedNumber}`,
    action: 'SEED_INITIALIZED',
    summary: `Seeded ${products.length} products (${totalVariants} variants), ${orders.length} orders, ${buyers.length} buyers, ${draftOrders.length} B2B drafts across 4 brands.`,
    timestamp: new Date(baseEpoch).toISOString(),
  });
  auditLog.push(e1);

  return {
    schemaVersion: COMMERCE_STORAGE_SCHEMA_VERSION,
    seedNumber,
    seededAt: new Date(baseEpoch).toISOString(),
    activeBrand: 'ALL',
    products,
    orders,
    draftOrders,
    buyers,
    collections,
    stockLedger,
    auditLog,
  };
}
