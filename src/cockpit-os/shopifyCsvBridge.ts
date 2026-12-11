import { STUDIO_IMAGES } from '../components/cockpit/adminStateStore';
import { buildCsvDocument, triggerCsvDownload } from './csvUtils';
import {
  COCKPIT_LOCATIONS,
  CockpitLocation,
  CockpitProduct,
  CockpitVariant,
  ConcreteBrandId,
  HardwareGrade,
  HideType,
  LocationInventoryBucket,
  ProductStatus,
  SalesChannelName,
} from './types';

export const SHOPIFY_CSV_HEADERS = [
  'Handle',
  'Title',
  'Body (HTML)',
  'Vendor',
  'Product Category',
  'Type',
  'Tags',
  'Published',
  'Option1 Name',
  'Option1 Value',
  'Option2 Name',
  'Option2 Value',
  'Option3 Name',
  'Option3 Value',
  'Variant SKU',
  'Variant Grams',
  'Variant Inventory Tracker',
  'Variant Inventory Qty',
  'Variant Inventory Policy',
  'Variant Price',
  'Variant Compare At Price',
  'Cost per item',
  'Variant Barcode',
  'Image Src',
  'Image Alt Text',
  'SEO Title',
  'SEO Description',
  'Status',
  // Domain-Native Atelier Columns
  'Brand',
  'Wing',
  'Channels',
  'Fabric GSM',
  'AQL Level',
  'MOQ',
  'Gerber Nesting %',
  'Hide Type',
  'Hide Thickness mm',
  'Hardware Grade',
  'Stitch Spec',
  'Edge Finishing',
  'Lead Time Days',
  'HS Code',
  'Country of Origin',
] as const;

export function exportProductsToShopifyCsv(
  products: CockpitProduct[],
  filename = `hands-and-head-shopify-products-${new Date().toISOString().slice(0, 10)}.csv`
): void {
  const rows: unknown[][] = [];

  for (const p of products) {
    const opt1Name = p.options[0]?.name || 'Size';
    const opt2Name = p.options[1]?.name || 'Color';
    const opt3Name = p.options[2]?.name || 'Hardware';
    const primaryMedia = p.media.find((m) => m.featured) || p.media[0];
    const variants =
      p.variants.length > 0
        ? p.variants
        : [
            {
              id: `${p.id}-default`,
              productId: p.id,
              sku: p.sku,
              barcode: p.barcode,
              title: 'Default Title',
              size: 'Standard',
              color: 'Obsidian Black',
              hardware: p.metafields.hardwareGrade,
              edition: 'Core',
              priceBdt: p.priceBdt,
              compareAtBdt: p.compareAtBdt,
              costBdt: p.costBdt,
              enabled: true,
              image: primaryMedia?.url,
              stockByLocation: p.locationStock,
              totalAvailable: p.totalAvailable,
              totalCommitted: p.totalCommitted,
              totalOnHand: p.totalOnHand,
              totalIncoming: p.totalIncoming,
            } as CockpitVariant,
          ];

    variants.forEach((v, idx) => {
      const isFirst = idx === 0;
      const imgUrl = v.image || (isFirst ? primaryMedia?.url : p.media[idx]?.url) || '';
      const imgAlt = p.media[idx]?.alt || primaryMedia?.alt || p.title;
      rows.push([
        p.handle,
        isFirst ? p.title : '',
        isFirst ? p.description : '',
        isFirst ? p.vendor : '',
        isFirst ? p.category : '',
        isFirst ? p.wing : '',
        isFirst ? p.tags.join(', ') : '',
        isFirst ? (p.status === 'Active' ? 'TRUE' : 'FALSE') : '',
        isFirst ? opt1Name : '',
        v.size || 'Default',
        isFirst ? opt2Name : '',
        v.color || 'Default',
        isFirst ? opt3Name : '',
        v.hardware || 'None',
        v.sku,
        p.weightGrams,
        p.trackInventory ? 'shopify' : '',
        v.totalAvailable,
        p.continueSellingWhenOutOfStock ? 'continue' : 'deny',
        v.priceBdt,
        v.compareAtBdt ?? '',
        v.costBdt,
        v.barcode || p.barcode,
        imgUrl,
        imgAlt,
        isFirst ? p.seoTitle : '',
        isFirst ? p.seoDescription : '',
        isFirst ? p.status.toLowerCase() : '',
        isFirst ? p.brandId : '',
        isFirst ? p.wing : '',
        isFirst ? p.channels.join('; ') : '',
        isFirst ? (p.metafields.fabricGsm ?? '') : '',
        isFirst ? p.metafields.aqlLevel : '',
        isFirst ? p.metafields.moq : '',
        isFirst ? (p.metafields.gerberNestingPct ?? '') : '',
        isFirst ? p.metafields.hideType : '',
        isFirst ? (p.metafields.hideThicknessMm ?? '') : '',
        v.hardware || p.metafields.hardwareGrade,
        isFirst ? p.metafields.stitchSpec : '',
        isFirst ? p.metafields.edgeFinishing : '',
        isFirst ? p.metafields.productionLeadTimeDays : '',
        isFirst ? p.hsCode : '',
        isFirst ? p.countryOfOrigin : '',
      ]);
    });
  }

  const csvDoc = buildCsvDocument([...SHOPIFY_CSV_HEADERS], rows);
  triggerCsvDownload(filename, csvDoc);
}

/** RFC-4180 multi-line CSV parser */
export function parseRfc4180Csv(rawText: string): string[][] {
  const clean = rawText.replace(/^\uFEFF/, '');
  const table: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      if (clean[i + 1] === '\n') i += 1;
      row.push(cell);
      if (row.some((c) => c.trim().length > 0)) table.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      if (row.some((c) => c.trim().length > 0)) table.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell);
  if (row.some((c) => c.trim().length > 0)) table.push(row);
  return table;
}

export interface CsvParsedPreviewRow {
  handle: string;
  title: string;
  sku: string;
  brandId: ConcreteBrandId;
  variantsCount: number;
  priceBdt: number;
  totalAvailable: number;
  action: 'create' | 'update' | 'invalid';
  warnings: string[];
  product: CockpitProduct;
}

export interface CsvParseSummary {
  format: 'shopify' | 'compact' | 'unknown';
  totalRawRows: number;
  parsedProducts: CsvParsedPreviewRow[];
  validProducts: CockpitProduct[];
  errors: string[];
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `item-${Date.now()}`
  );
}

function normalizeBrand(raw: string): ConcreteBrandId {
  const upper = raw.trim().toUpperCase();
  if (upper === 'RAWX' || upper === 'RAWX HEAVY LAB') return 'RAWX';
  if (upper === 'ARUTEMIKA') return 'ARUTEMIKA';
  if (upper === 'HANDFILM') return 'HANDFILM';
  return 'HANDS_AND_HEAD';
}

function normalizeStatus(raw: string, publishedRaw?: string): ProductStatus {
  const lower = raw.trim().toLowerCase();
  if (lower === 'draft') return 'Draft';
  if (lower === 'archived') return 'Archived';
  if (lower === 'active') return 'Active';
  if (publishedRaw && publishedRaw.trim().toLowerCase() === 'false') return 'Draft';
  return 'Active';
}

function normalizeHardware(raw: string): HardwareGrade {
  const s = raw.trim().toLowerCase();
  if (s.includes('516')) return '516L';
  if (s.includes('brass')) return 'Solid Brass';
  if (s === 'none' || s === 'n/a') return 'None';
  return '316L';
}

function normalizeHide(raw: string): HideType {
  const s = raw.trim().toLowerCase();
  if (s.includes('buffalo')) return 'Full-Grain Buffalo';
  if (s.includes('calf')) return 'Aniline Calfskin';
  if (s.includes('textile') || s.includes('rmg') || s === 'n/a') return 'N/A (RMG Textile)';
  return 'Vegetable-Tanned Cowhide';
}

function normalizeWing(raw: string): CockpitProduct['wing'] {
  const s = raw.trim().toLowerCase();
  if (s === 'lingerie') return 'Lingerie';
  if (s === 'harness') return 'Harness';
  if (s === 'leather') return 'Leather';
  if (s === 'rmg') return 'RMG';
  if (s === 'editorial') return 'Editorial';
  return 'Hub';
}

function emptyStockMap(): Record<CockpitLocation, LocationInventoryBucket> {
  return {
    'Dhaka Floor 01': { available: 0, committed: 0, onHand: 0, incoming: 0 },
    'Dhaka Floor 02': { available: 0, committed: 0, onHand: 0, incoming: 0 },
    'Dhaka Floor 03': { available: 0, committed: 0, onHand: 0, incoming: 0 },
    'Hazaribagh Tannery': { available: 0, committed: 0, onHand: 0, incoming: 0 },
    'Export Bonded Warehouse': { available: 0, committed: 0, onHand: 0, incoming: 0 },
  };
}

export function parseShopifyOrCatalogCsv(
  rawText: string,
  existingProducts: CockpitProduct[],
  defaultBrand: ConcreteBrandId = 'HANDS_AND_HEAD'
): CsvParseSummary {
  const matrix = parseRfc4180Csv(rawText);
  if (matrix.length < 2) {
    return {
      format: 'unknown',
      totalRawRows: matrix.length,
      parsedProducts: [],
      validProducts: [],
      errors: ['CSV must include a header row and at least 1 data row.'],
    };
  }

  const rawHeaders = matrix[0].map((h) => h.trim());
  const headerLower = rawHeaders.map((h) => h.toLowerCase());
  const colIndex = (candidates: string[]): number => {
    for (const c of candidates) {
      const idx = headerLower.indexOf(c.toLowerCase());
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const isShopify = headerLower.includes('handle') || headerLower.includes('variant sku') || headerLower.includes('variant price');
  const format: CsvParseSummary['format'] = isShopify
    ? 'shopify'
    : headerLower.includes('sku') || headerLower.includes('title')
      ? 'compact'
      : 'unknown';

  if (format === 'unknown') {
    return {
      format,
      totalRawRows: matrix.length - 1,
      parsedProducts: [],
      validProducts: [],
      errors: ['Unrecognized CSV headers. Expected Shopify ("Handle", "Title", "Variant SKU", "Variant Price") or Compact ("SKU", "Title", "Price_BDT") headers.'],
    };
  }

  const idxHandle = colIndex(['Handle']);
  const idxTitle = colIndex(['Title', 'Product']);
  const idxBody = colIndex(['Body (HTML)', 'Description']);
  const idxVendor = colIndex(['Vendor', 'Atelier']);
  const idxCategory = colIndex(['Product Category', 'Category', 'Type']);
  const idxTags = colIndex(['Tags']);
  const idxPublished = colIndex(['Published']);
  const idxStatus = colIndex(['Status']);
  const idxOpt1Name = colIndex(['Option1 Name']);
  const idxOpt1Val = colIndex(['Option1 Value']);
  const idxOpt2Name = colIndex(['Option2 Name']);
  const idxOpt2Val = colIndex(['Option2 Value']);
  const idxOpt3Name = colIndex(['Option3 Name']);
  const idxOpt3Val = colIndex(['Option3 Value']);
  const idxVarSku = colIndex(['Variant SKU', 'SKU']);
  const idxGrams = colIndex(['Variant Grams', 'Weight Grams']);
  const idxTracker = colIndex(['Variant Inventory Tracker']);
  const idxQty = colIndex(['Variant Inventory Qty', 'Available', 'Stock']);
  const idxPolicy = colIndex(['Variant Inventory Policy']);
  const idxPrice = colIndex(['Variant Price', 'Price_BDT', 'Price']);
  const idxCompare = colIndex(['Variant Compare At Price', 'Compare At BDT']);
  const idxCost = colIndex(['Cost per item', 'Cost_BDT', 'Cost']);
  const idxBarcode = colIndex(['Variant Barcode', 'Barcode']);
  const idxImage = colIndex(['Image Src', 'Image']);
  const idxAlt = colIndex(['Image Alt Text', 'Alt Text']);
  const idxSeoTitle = colIndex(['SEO Title']);
  const idxSeoDesc = colIndex(['SEO Description']);
  const idxBrand = colIndex(['Brand']);
  const idxWing = colIndex(['Wing', 'Type']);
  const idxChannels = colIndex(['Channels']);
  const idxGsm = colIndex(['Fabric GSM', 'GSM']);
  const idxAql = colIndex(['AQL Level', 'AQL']);
  const idxMoq = colIndex(['MOQ']);
  const idxGerber = colIndex(['Gerber Nesting %']);
  const idxHide = colIndex(['Hide Type']);
  const idxThickness = colIndex(['Hide Thickness mm']);
  const idxHardware = colIndex(['Hardware Grade']);
  const idxStitch = colIndex(['Stitch Spec']);
  const idxEdge = colIndex(['Edge Finishing']);
  const idxLead = colIndex(['Lead Time Days']);
  const idxHs = colIndex(['HS Code']);
  const idxOrigin = colIndex(['Country of Origin']);

  const read = (r: string[], idx: number): string => (idx >= 0 && idx < r.length ? r[idx].trim() : '');

  // Group rows by Handle (Shopify) or SKU/Title (Compact)
  const groups = new Map<string, string[][]>();
  matrix.slice(1).forEach((r, rowIdx) => {
    const rawHandle = read(r, idxHandle);
    const rawTitle = read(r, idxTitle);
    const rawSku = read(r, idxVarSku);
    const key = rawHandle || slugify(rawTitle || rawSku || `csv-row-${rowIdx + 1}`);
    const list = groups.get(key) || [];
    list.push(r);
    groups.set(key, list);
  });

  const existingBySku = new Map(existingProducts.map((p) => [p.sku.toLowerCase(), p]));
  const existingByHandle = new Map(existingProducts.map((p) => [p.handle.toLowerCase(), p]));

  const parsedProducts: CsvParsedPreviewRow[] = [];
  const validProducts: CockpitProduct[] = [];
  const errors: string[] = [];
  const now = new Date().toISOString();

  let seq = 0;
  for (const [handleKey, groupRows] of groups.entries()) {
    seq += 1;
    const head = groupRows[0];
    const warnings: string[] = [];

    const title = read(head, idxTitle) || handleKey.replace(/-/g, ' ');
    const handle = slugify(read(head, idxHandle) || title);
    const primarySku = read(head, idxVarSku) || `CSV-${seq}-${handle.slice(0, 8).toUpperCase()}`;

    if (!read(head, idxTitle) && !read(head, idxVarSku)) {
      warnings.push('Missing both Title and SKU');
    }

    const brandId = read(head, idxBrand) ? normalizeBrand(read(head, idxBrand)) : defaultBrand;
    const wing = normalizeWing(read(head, idxWing) || 'Leather');
    const status = normalizeStatus(read(head, idxStatus), read(head, idxPublished));
    const vendor = read(head, idxVendor) || 'HANDS & HEAD Atelier';
    const category = read(head, idxCategory) || 'Leather Goods';
    const tags = read(head, idxTags)
      .split(/[,;]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    const channelsParsed = read(head, idxChannels)
      .split(/[;,]+/)
      .map((s) => s.trim())
      .filter((s): s is SalesChannelName =>
        s === 'Online Store' || s === 'B2B Wholesale' || s === 'RAWx Drop' || s === 'Arutemika'
      );
    const channels: SalesChannelName[] = channelsParsed.length > 0 ? channelsParsed : ['Online Store', 'B2B Wholesale'];

    const hardwareDefault = normalizeHardware(read(head, idxHardware));
    const hideType = normalizeHide(read(head, idxHide));

    const prodId = `prod-csv-${Date.now()}-${seq}`;
    const sizeSet = new Set<string>();
    const colorSet = new Set<string>();
    const hwSet = new Set<string>();
    const mediaMap = new Map<string, { url: string; alt: string }>();

    const variants: CockpitVariant[] = groupRows.map((r, vIdx) => {
      const size = read(r, idxOpt1Val) || 'Standard';
      const color = read(r, idxOpt2Val) || 'Obsidian Black';
      const opt3 = read(r, idxOpt3Val);
      const hw = opt3 ? normalizeHardware(opt3) : normalizeHardware(read(r, idxHardware) || hardwareDefault);
      sizeSet.add(size);
      colorSet.add(color);
      hwSet.add(hw);

      const rawPrice = Number(read(r, idxPrice));
      const rawCompare = Number(read(r, idxCompare));
      const rawCost = Number(read(r, idxCost));
      const rawQty = Number(read(r, idxQty));

      if (Number.isNaN(rawPrice) || rawPrice < 0) {
        warnings.push(`Variant ${vIdx + 1}: invalid/negative price coerced`);
      }
      if (rawQty < 0) {
        warnings.push(`Variant ${vIdx + 1}: negative qty clamped to 0`);
      }

      const priceBdt = Number.isFinite(rawPrice) && rawPrice > 0 ? Math.round(rawPrice) : 4500;
      const costBdt = Number.isFinite(rawCost) && rawCost > 0 ? Math.round(rawCost) : Math.round(priceBdt * 0.45);
      const compareAtBdt = Number.isFinite(rawCompare) && rawCompare > priceBdt ? Math.round(rawCompare) : undefined;
      const avail = Number.isFinite(rawQty) ? Math.max(0, Math.round(rawQty)) : 25;

      const stockMap = emptyStockMap();
      stockMap['Dhaka Floor 01'] = { available: avail, committed: 0, onHand: avail, incoming: 0 };

      const imgSrc = read(r, idxImage);
      const altText = read(r, idxAlt) || `${title} - ${color}`;
      if (imgSrc) {
        mediaMap.set(imgSrc, { url: imgSrc, alt: altText });
      }

      const vSku = read(r, idxVarSku) || `${primarySku}-V${vIdx + 1}`;
      return {
        id: `${prodId}-var-${vIdx + 1}`,
        productId: prodId,
        sku: vSku,
        barcode: read(r, idxBarcode) || `880${String(seq).padStart(6, '0')}${vIdx}`,
        title: `${size} / ${color}${hw !== 'None' ? ` / ${hw}` : ''}`,
        size,
        color,
        hardware: hw,
        edition: 'Core',
        priceBdt,
        compareAtBdt,
        costBdt,
        enabled: true,
        image: imgSrc || STUDIO_IMAGES.wallet,
        stockByLocation: stockMap,
        totalAvailable: avail,
        totalCommitted: 0,
        totalOnHand: avail,
        totalIncoming: 0,
      };
    });

    if (mediaMap.size === 0) {
      mediaMap.set(STUDIO_IMAGES.wallet, { url: STUDIO_IMAGES.wallet, alt: title });
    }

    const media = Array.from(mediaMap.values()).map((m, idx) => ({
      id: `${prodId}-med-${idx + 1}`,
      url: m.url,
      alt: m.alt,
      kind: 'image' as const,
      featured: idx === 0,
      position: idx,
      status: m.url ? ('ok' as const) : ('missing' as const),
    }));

    const locationStock = emptyStockMap();
    for (const v of variants) {
      for (const loc of COCKPIT_LOCATIONS) {
        locationStock[loc].available += v.stockByLocation[loc].available;
        locationStock[loc].committed += v.stockByLocation[loc].committed;
        locationStock[loc].onHand += v.stockByLocation[loc].onHand;
        locationStock[loc].incoming += v.stockByLocation[loc].incoming;
      }
    }
    const totalAvailable = COCKPIT_LOCATIONS.reduce((s, l) => s + locationStock[l].available, 0);

    const basePrice = variants[0]?.priceBdt || 4500;
    const baseCost = variants[0]?.costBdt || Math.round(basePrice * 0.45);
    const gsmRaw = Number(read(head, idxGsm));
    const moqRaw = Number(read(head, idxMoq));
    const gerberRaw = Number(read(head, idxGerber));
    const thickRaw = Number(read(head, idxThickness));
    const leadRaw = Number(read(head, idxLead));
    const gramsRaw = Number(read(head, idxGrams));

    const product: CockpitProduct = {
      id: prodId,
      brandId,
      title,
      subtitle: `${category} · ${vendor}`,
      handle,
      description: read(head, idxBody) || `<p>${title} crafted in Dhaka Atelier.</p>`,
      status,
      channels,
      wing,
      category,
      vendor,
      sku: primarySku,
      barcode: variants[0]?.barcode || `880${String(seq).padStart(7, '0')}`,
      priceBdt: basePrice,
      compareAtBdt: variants[0]?.compareAtBdt,
      costBdt: baseCost,
      taxable: true,
      moqTiers: [
        { minQty: 25, maxQty: 99, unitPriceBdt: Math.round(basePrice * 0.88), discountPct: 12 },
        { minQty: 100, maxQty: 499, unitPriceBdt: Math.round(basePrice * 0.78), discountPct: 22 },
        { minQty: 500, maxQty: null, unitPriceBdt: Math.round(basePrice * 0.68), discountPct: 32 },
      ],
      trackInventory: read(head, idxTracker).toLowerCase() !== 'none',
      continueSellingWhenOutOfStock: read(head, idxPolicy).toLowerCase() === 'continue',
      media,
      weightGrams: Number.isFinite(gramsRaw) && gramsRaw > 0 ? gramsRaw : 420,
      dimensionsCm: '28 x 20 x 8',
      hsCode: read(head, idxHs) || '4202.31',
      countryOfOrigin: read(head, idxOrigin) || 'BD',
      metafields: {
        fabricGsm: Number.isFinite(gsmRaw) && gsmRaw > 0 ? gsmRaw : undefined,
        aqlLevel: read(head, idxAql).includes('2.5') ? 'AQL 2.5' : 'AQL 1.5',
        moq: Number.isFinite(moqRaw) && moqRaw > 0 ? moqRaw : 50,
        gerberNestingPct: Number.isFinite(gerberRaw) && gerberRaw > 0 ? gerberRaw : undefined,
        hideType,
        hideThicknessMm: Number.isFinite(thickRaw) && thickRaw > 0 ? thickRaw : hideType === 'N/A (RMG Textile)' ? undefined : 1.8,
        hardwareGrade: hardwareDefault,
        stitchSpec: read(head, idxStitch) || '0.8mm Waxed Linen @ 7 SPI',
        edgeFinishing: read(head, idxEdge) || 'Hand-Burnished Tokonole',
        productionLeadTimeDays: Number.isFinite(leadRaw) && leadRaw > 0 ? leadRaw : 21,
        complianceTags: ['BSCI', 'EUDR'],
      },
      options: [
        { name: read(head, idxOpt1Name) || 'Size', values: Array.from(sizeSet) },
        { name: read(head, idxOpt2Name) || 'Color', values: Array.from(colorSet) },
        { name: read(head, idxOpt3Name) || 'Hardware', values: Array.from(hwSet) },
      ],
      variants,
      locationStock,
      totalAvailable,
      totalCommitted: 0,
      totalOnHand: totalAvailable,
      totalIncoming: 0,
      tags: tags.length > 0 ? tags : ['Atelier', category],
      collectionIds: [],
      seoTitle: read(head, idxSeoTitle) || `${title} | ${vendor}`,
      seoDescription: read(head, idxSeoDesc) || `${title} — crafted by ${vendor} with full export provenance.`,
      sales30dBdt: 0,
      unitsSold30d: 0,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };

    const isUpdate =
      existingBySku.has(product.sku.toLowerCase()) || existingByHandle.has(product.handle.toLowerCase());
    const invalid = !title.trim() || !primarySku.trim();
    if (invalid) errors.push(`Row group "${handleKey}" is missing Title or SKU.`);

    parsedProducts.push({
      handle: product.handle,
      title: product.title,
      sku: product.sku,
      brandId: product.brandId,
      variantsCount: product.variants.length,
      priceBdt: product.priceBdt,
      totalAvailable: product.totalAvailable,
      action: invalid ? 'invalid' : isUpdate ? 'update' : 'create',
      warnings,
      product,
    });

    if (!invalid) {
      validProducts.push(product);
    }
  }

  return {
    format,
    totalRawRows: matrix.length - 1,
    parsedProducts,
    validProducts,
    errors,
  };
}

export function downloadShopifySampleTemplate(): void {
  const sampleRows = [
    [
      'atelier-brass-harness-pro',
      'Atelier Brass Harness Pro',
      '<p>Full-grain 2.2mm vegetable-tanned cowhide architectural harness with <strong>Solid Brass</strong> cast buckles.</p>',
      'HANDS & HEAD Atelier',
      'Harness & Straps',
      'Harness',
      'Harness, Solid Brass, Atelier, Export',
      'TRUE',
      'Size',
      'S/M',
      'Color',
      'Obsidian Black',
      'Hardware',
      'Solid Brass',
      'HH-HAR-901-SM',
      680,
      'shopify',
      45,
      'deny',
      11500,
      13800,
      4900,
      '880901000101',
      STUDIO_IMAGES.belt,
      'Atelier Brass Harness Pro Obsidian S/M',
      'Atelier Brass Harness Pro | HANDS & HEAD',
      'Hand-burnished 2.2mm full-grain cowhide harness with Solid Brass buckles.',
      'active',
      'HANDS_AND_HEAD',
      'Harness',
      'Online Store; B2B Wholesale',
      '',
      'AQL 1.5',
      50,
      91.4,
      'Vegetable-Tanned Cowhide',
      2.2,
      'Solid Brass',
      '1.0mm Ritza Tiger @ 6 SPI',
      'Beeswax Heat-Burnished',
      18,
      '4203.30',
      'BD',
    ],
    [
      'atelier-brass-harness-pro',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      'L/XL',
      '',
      'Espresso',
      '',
      '316L',
      'HH-HAR-901-LXL',
      680,
      'shopify',
      32,
      'deny',
      11900,
      13800,
      5100,
      '880901000102',
      STUDIO_IMAGES.belt,
      'Atelier Brass Harness Pro Espresso L/XL',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '316L',
      '',
      '',
      '',
      '',
      '',
    ],
  ];

  const doc = buildCsvDocument([...SHOPIFY_CSV_HEADERS], sampleRows);
  triggerCsvDownload('shopify-atelier-import-template.csv', doc);
}
