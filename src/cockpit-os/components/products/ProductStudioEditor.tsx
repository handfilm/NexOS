import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Globe,
  Lock,
  MoveLeft,
  MoveRight,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { STUDIO_IMAGES } from '../../../components/cockpit/adminStateStore';
import { Product } from '../../../services/nexusApi';
import { doesProductBelongToCollection } from '../../collectionRuleEvaluator';
import { useCockpitStore } from '../../store/useCockpitStore';
import {
  BRAND_NAMESPACES,
  COCKPIT_LOCATIONS,
  CockpitLocation,
  CockpitProduct,
  CockpitVariant,
  ConcreteBrandId,
  HardwareGrade,
  HideType,
  LocationInventoryBucket,
  MoqPricingTier,
  ProductMediaAsset,
  ProductStatus,
  SalesChannelName,
  StockMovementReason,
} from '../../types';

export interface ProductStudioEditorProps {
  product: CockpitProduct;
  isNew: boolean;
  onClose: () => void;
  onSwitchProduct?: (productId: string) => void;
  onOpenAssistant?: (prod?: Product) => void;
}

const SALES_CHANNELS: SalesChannelName[] = [
  'Online Store',
  'B2B Wholesale',
  'RAWx Drop',
  'Arutemika',
];

const PRODUCT_WINGS: CockpitProduct['wing'][] = [
  'Hub',
  'Lingerie',
  'Harness',
  'Leather',
  'RMG',
  'Editorial',
];

const HIDE_TYPES: HideType[] = [
  'Vegetable-Tanned Cowhide',
  'Full-Grain Buffalo',
  'Aniline Calfskin',
  'N/A (RMG Textile)',
];

const HARDWARE_GRADES: HardwareGrade[] = ['316L', '516L', 'Solid Brass', 'None'];

const STOCK_REASONS: StockMovementReason[] = [
  'Received',
  'Restock',
  'Correction',
  'Damaged',
  'Shrinkage',
  'Production Run',
];

const STUDIO_GALLERY_CHOICES: { label: string; url: string }[] = [
  { label: 'Wallet Studio', url: STUDIO_IMAGES.wallet },
  { label: 'Harness & Belt Studio', url: STUDIO_IMAGES.belt },
  { label: 'Heavyweight Tee Studio', url: STUDIO_IMAGES.tee },
  { label: 'Passport Folio Studio', url: STUDIO_IMAGES.folio },
  { label: 'Atelier Lookbook Banner', url: STUDIO_IMAGES.heroBanner },
];

const COMPLIANCE_PRESETS = ['BSCI', 'EUDR', 'REACH Annex XVII', 'OEKO-TEX 100', 'LWG Gold', 'ISO 9001'];

function createEmptyLocationMap(): Record<CockpitLocation, LocationInventoryBucket> {
  return {
    'Dhaka Floor 01': { available: 0, committed: 0, onHand: 0, incoming: 0 },
    'Dhaka Floor 02': { available: 0, committed: 0, onHand: 0, incoming: 0 },
    'Dhaka Floor 03': { available: 0, committed: 0, onHand: 0, incoming: 0 },
    'Hazaribagh Tannery': { available: 0, committed: 0, onHand: 0, incoming: 0 },
    'Export Bonded Warehouse': { available: 0, committed: 0, onHand: 0, incoming: 0 },
  };
}

function slugifyHandle(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'untitled-atelier-item'
  );
}

function cloneProduct(p: CockpitProduct): CockpitProduct {
  return JSON.parse(JSON.stringify(p)) as CockpitProduct;
}

export function createBlankStudioProduct(brandId: ConcreteBrandId): CockpitProduct {
  const now = new Date().toISOString();
  const id = `prod-new-${Date.now()}`;
  const sku = `${brandId === 'HANDS_AND_HEAD' ? 'HH' : brandId.slice(0, 2)}-NEW-${String(Date.now()).slice(-4)}`;
  const locMap = createEmptyLocationMap();
  locMap['Dhaka Floor 01'] = { available: 40, committed: 0, onHand: 40, incoming: 20 };

  const defaultVariant: CockpitVariant = {
    id: `${id}-var-1`,
    productId: id,
    sku: `${sku}-STD-BLK`,
    barcode: `880${String(Date.now()).slice(-9)}`,
    title: 'Standard / Obsidian Black / 316L',
    size: 'Standard',
    color: 'Obsidian Black',
    hardware: '316L',
    edition: 'Core',
    priceBdt: 4800,
    compareAtBdt: 5800,
    costBdt: 2050,
    enabled: true,
    image: STUDIO_IMAGES.wallet,
    stockByLocation: locMap,
    totalAvailable: 40,
    totalCommitted: 0,
    totalOnHand: 40,
    totalIncoming: 20,
  };

  return {
    id,
    brandId,
    title: 'Untitled Atelier Piece',
    subtitle: 'Full-Grain Craftsmanship · Dhaka Atelier',
    handle: slugifyHandle(`untitled-atelier-piece-${String(Date.now()).slice(-4)}`),
    description:
      '<p>Constructed with hand-selected full-grain hides and architectural <strong>316L Stainless Steel</strong> hardware.</p>',
    status: 'Draft',
    channels: ['Online Store', 'B2B Wholesale'],
    wing: brandId === 'RAWX' ? 'RMG' : 'Leather',
    category: brandId === 'RAWX' ? 'Heavyweight Tees' : 'Leather Goods',
    vendor: BRAND_NAMESPACES.find((b) => b.id === brandId)?.label || 'HANDS & HEAD Atelier',
    sku,
    barcode: defaultVariant.barcode,
    priceBdt: 4800,
    compareAtBdt: 5800,
    costBdt: 2050,
    taxable: true,
    moqTiers: [
      { minQty: 25, maxQty: 99, unitPriceBdt: 4220, discountPct: 12 },
      { minQty: 100, maxQty: 499, unitPriceBdt: 3740, discountPct: 22 },
      { minQty: 500, maxQty: null, unitPriceBdt: 3260, discountPct: 32 },
    ],
    trackInventory: true,
    continueSellingWhenOutOfStock: false,
    media: [
      {
        id: `${id}-med-1`,
        url: STUDIO_IMAGES.wallet,
        alt: 'Primary studio photograph',
        kind: 'image',
        featured: true,
        position: 0,
        status: 'ok',
      },
    ],
    weightGrams: 380,
    dimensionsCm: '24 x 18 x 6',
    hsCode: '4202.31',
    countryOfOrigin: 'BD',
    metafields: {
      fabricGsm: brandId === 'RAWX' ? 320 : undefined,
      aqlLevel: 'AQL 1.5',
      moq: 50,
      gerberNestingPct: 91.5,
      hideType: brandId === 'RAWX' ? 'N/A (RMG Textile)' : 'Vegetable-Tanned Cowhide',
      hideThicknessMm: brandId === 'RAWX' ? undefined : 1.8,
      hardwareGrade: '316L',
      stitchSpec: '0.8mm Waxed Linen @ 7 SPI',
      edgeFinishing: 'Hand-Burnished Tokonole',
      productionLeadTimeDays: 21,
      complianceTags: ['BSCI', 'EUDR'],
    },
    options: [
      { name: 'Size', values: ['Standard'] },
      { name: 'Color', values: ['Obsidian Black'] },
      { name: 'Hardware', values: ['316L'] },
    ],
    variants: [defaultVariant],
    locationStock: cloneProduct({ variants: [defaultVariant] } as CockpitProduct).variants[0].stockByLocation,
    totalAvailable: 40,
    totalCommitted: 0,
    totalOnHand: 40,
    totalIncoming: 20,
    tags: ['Atelier', 'Export Ready'],
    collectionIds: [],
    seoTitle: 'Untitled Atelier Piece | HANDS & HEAD',
    seoDescription: 'Small-batch Dhaka atelier leather & RMG craftsmanship with export-grade QC.',
    sales30dBdt: 0,
    unitsSold30d: 0,
    version: 1,
    createdAt: now,
    updatedAt: now,
  };
}

export const ProductStudioEditor: React.FC<ProductStudioEditorProps> = ({
  product,
  isNew,
  onClose,
  onSwitchProduct,
  onOpenAssistant,
}) => {
  const allProducts = useCockpitStore((s) => s.products);
  const collections = useCockpitStore((s) => s.collections);
  const stockLedger = useCockpitStore((s) => s.stockLedger);
  const updateProductOptimistic = useCockpitStore((s) => s.updateProductOptimistic);
  const upsertProduct = useCockpitStore((s) => s.upsertProduct);
  const upsertCollection = useCockpitStore((s) => s.upsertCollection);
  const duplicateProduct = useCockpitStore((s) => s.duplicateProduct);
  const adjustInventorySafe = useCockpitStore((s) => s.adjustInventorySafe);
  const registerDirtyEditor = useCockpitStore((s) => s.registerDirtyEditor);
  const clearDirtyEditor = useCockpitStore((s) => s.clearDirtyEditor);
  const notifyShell = useCockpitStore((s) => s.notifyShell);

  const [baseline, setBaseline] = useState<CockpitProduct>(() => cloneProduct(product));
  const [draft, setDraft] = useState<CockpitProduct>(() => cloneProduct(product));
  const [htmlSourceMode, setHtmlSourceMode] = useState(false);
  const [conflictBanner, setConflictBanner] = useState<string | null>(null);

  // Media manager state
  const [dragMediaIdx, setDragMediaIdx] = useState<number | null>(null);
  const [newMediaUrl, setNewMediaUrl] = useState('');
  const [newMediaKind, setNewMediaKind] = useState<ProductMediaAsset['kind']>('image');
  const [brokenMediaUrls, setBrokenMediaUrls] = useState<Record<string, boolean>>({});

  // Section 4: Safe stock adjustment controls
  const [selectedInvVariantId, setSelectedInvVariantId] = useState<string>(
    product.variants[0]?.id || ''
  );
  const [adjLocation, setAdjLocation] = useState<CockpitLocation>('Dhaka Floor 01');
  const [adjReason, setAdjReason] = useState<StockMovementReason>('Received');
  const [adjDelta, setAdjDelta] = useState<number>(10);
  const [adjReference, setAdjReference] = useState<string>('PO-2026-ATELIER');

  // Section 6: Variant Matrix & Bulk Editor
  const [optInputs, setOptInputs] = useState<string[]>(() =>
    product.options.map((o) => o.values.join(', '))
  );
  const [selectedVariantIds, setSelectedVariantIds] = useState<string[]>([]);
  const [bulkVarPrice, setBulkVarPrice] = useState<string>('');
  const [bulkVarCost, setBulkVarCost] = useState<string>('');
  const [bulkVarStock, setBulkVarStock] = useState<string>('');
  const [bulkVarSkuPrefix, setBulkVarSkuPrefix] = useState<string>('');

  // Section 7: Tags autocomplete
  const [tagInput, setTagInput] = useState('');
  const [tagSuggestOpen, setTagSuggestOpen] = useState(false);

  // Sync if parent switches to another product id
  useEffect(() => {
    const cloned = cloneProduct(product);
    setBaseline(cloned);
    setDraft(cloneProduct(cloned));
    setOptInputs(cloned.options.map((o) => o.values.join(', ')));
    setSelectedInvVariantId(cloned.variants[0]?.id || '');
    setSelectedVariantIds([]);
    setConflictBanner(null);
    setBrokenMediaUrls({});
  }, [product.id]);

  // Count changed top-level fields between draft and baseline
  const changedFieldsCount = useMemo(() => {
    const keys: (keyof CockpitProduct)[] = [
      'title',
      'subtitle',
      'handle',
      'description',
      'status',
      'brandId',
      'wing',
      'channels',
      'category',
      'vendor',
      'sku',
      'barcode',
      'priceBdt',
      'compareAtBdt',
      'costBdt',
      'taxable',
      'moqTiers',
      'trackInventory',
      'continueSellingWhenOutOfStock',
      'media',
      'weightGrams',
      'dimensionsCm',
      'hsCode',
      'countryOfOrigin',
      'metafields',
      'options',
      'variants',
      'tags',
      'collectionIds',
      'seoTitle',
      'seoDescription',
    ];
    let count = 0;
    for (const k of keys) {
      if (JSON.stringify(draft[k]) !== JSON.stringify(baseline[k])) {
        count += 1;
      }
    }
    return count;
  }, [draft, baseline]);

  const handleSave = useCallback(() => {
    if (!draft.title.trim()) {
      notifyShell('Product title is required.', 'error');
      return;
    }
    if (!draft.sku.trim()) {
      notifyShell('Primary SKU is required.', 'error');
      return;
    }

    if (isNew || !allProducts.some((p) => p.id === draft.id)) {
      upsertProduct(draft);
      const saved = { ...draft, version: Math.max(1, draft.version) };
      setBaseline(cloneProduct(saved));
      setDraft(cloneProduct(saved));
      clearDirtyEditor(`product-editor-${draft.id}`);
      notifyShell(`Created "${draft.title}" (${draft.sku})`, 'success');
      return;
    }

    const res = updateProductOptimistic(
      draft.id,
      baseline.version,
      draft,
      `7-Section Studio edit on ${draft.sku}`
    );
    if (!res.ok) {
      setConflictBanner(res.error || 'Optimistic lock conflict detected.');
      notifyShell(res.error || 'Save blocked by version conflict', 'error');
      return;
    }
    if (res.data) {
      const nextSnap = cloneProduct(res.data);
      setBaseline(nextSnap);
      setDraft(cloneProduct(nextSnap));
      setConflictBanner(null);
      clearDirtyEditor(`product-editor-${draft.id}`);
      notifyShell(`Saved "${res.data.title}" (v${res.data.version})`, 'success');
    }
  }, [
    allProducts,
    baseline.version,
    clearDirtyEditor,
    draft,
    isNew,
    notifyShell,
    updateProductOptimistic,
    upsertProduct,
  ]);

  const handleDiscard = useCallback(() => {
    const reverted = cloneProduct(baseline);
    setDraft(reverted);
    setOptInputs(reverted.options.map((o) => o.values.join(', ')));
    clearDirtyEditor(`product-editor-${draft.id}`);
    setConflictBanner(null);
  }, [baseline, clearDirtyEditor, draft.id]);

  const onSaveRef = useRef(handleSave);
  const onDiscardRef = useRef(handleDiscard);
  onSaveRef.current = handleSave;
  onDiscardRef.current = handleDiscard;

  const editorId = `product-editor-${draft.id}`;
  useEffect(() => {
    if (changedFieldsCount > 0) {
      registerDirtyEditor({
        editorId,
        label: `Product: ${draft.title || draft.sku}`,
        changedFieldsCount,
        onSave: () => onSaveRef.current(),
        onDiscard: () => onDiscardRef.current(),
      });
    } else {
      clearDirtyEditor(editorId);
    }
  }, [changedFieldsCount, clearDirtyEditor, draft.sku, draft.title, editorId, registerDirtyEditor]);

  useEffect(() => {
    return () => {
      clearDirtyEditor(editorId);
    };
  }, [clearDirtyEditor, editorId]);

  const handleReloadLatest = () => {
    const latest = allProducts.find((p) => p.id === draft.id);
    if (!latest) return;
    const snap = cloneProduct(latest);
    setBaseline(snap);
    setDraft(cloneProduct(snap));
    setOptInputs(snap.options.map((o) => o.values.join(', ')));
    setConflictBanner(null);
    notifyShell(`Reloaded latest version v${latest.version} from store`, 'warning');
  };

  // Pricing calculations
  const grossProfit = draft.priceBdt - draft.costBdt;
  const marginPct = draft.priceBdt > 0 ? (grossProfit / draft.priceBdt) * 100 : 0;
  const markupPct = draft.costBdt > 0 ? (grossProfit / draft.costBdt) * 100 : 0;

  // Media Diagnostics Engine
  const mediaDiagnostics = useMemo(() => {
    const issues: { assetId: string; type: 'broken' | 'missing' | 'orphan'; message: string }[] = [];
    const seenUrls = new Set<string>();

    if (draft.media.length === 0) {
      issues.push({
        assetId: 'gallery-empty',
        type: 'missing',
        message: 'Product has zero gallery media assets.',
      });
    }

    for (const m of draft.media) {
      const urlTrim = m.url.trim();
      const looksMalformed =
        !urlTrim ||
        urlTrim.includes('broken') ||
        urlTrim.includes('404') ||
        (!urlTrim.startsWith('/') && !urlTrim.startsWith('http://') && !urlTrim.startsWith('https://') && !urlTrim.startsWith('data:'));

      if (brokenMediaUrls[m.id] || m.status === 'broken' || looksMalformed) {
        issues.push({
          assetId: m.id,
          type: 'broken',
          message: `Broken media slot #${m.position + 1}: "${urlTrim || '(empty URL)'}"`,
        });
      }
      if (!m.alt.trim() || m.status === 'missing') {
        issues.push({
          assetId: m.id,
          type: 'missing',
          message: `Media slot #${m.position + 1} is missing descriptive Alt Text.`,
        });
      }
      if (urlTrim && seenUrls.has(urlTrim)) {
        issues.push({
          assetId: m.id,
          type: 'orphan',
          message: `Duplicate/orphan asset reference at slot #${m.position + 1}.`,
        });
      }
      if (urlTrim) seenUrls.add(urlTrim);
    }

    // Check if any variant references an image missing from gallery
    const gallerySet = new Set(draft.media.map((m) => m.url));
    for (const v of draft.variants) {
      if (v.image && !gallerySet.has(v.image)) {
        issues.push({
          assetId: v.id,
          type: 'orphan',
          message: `Variant ${v.sku} points to orphan image not registered in gallery.`,
        });
      }
    }

    return issues;
  }, [brokenMediaUrls, draft.media, draft.variants]);

  const repairAllMediaDiagnostics = () => {
    const fallbackUrl =
      draft.wing === 'RMG'
        ? STUDIO_IMAGES.tee
        : draft.wing === 'Harness'
          ? STUDIO_IMAGES.belt
          : draft.wing === 'Editorial'
            ? STUDIO_IMAGES.heroBanner
            : STUDIO_IMAGES.wallet;

    let repairedMedia: ProductMediaAsset[] =
      draft.media.length > 0
        ? draft.media.map((m, idx) => {
            const bad =
              brokenMediaUrls[m.id] ||
              m.status === 'broken' ||
              !m.url.trim() ||
              m.url.includes('broken') ||
              m.url.includes('404');
            return {
              ...m,
              url: bad ? fallbackUrl : m.url,
              alt: m.alt.trim() || `${draft.title} studio angle ${idx + 1}`,
              status: 'ok' as const,
              position: idx,
            };
          })
        : [
            {
              id: `${draft.id}-med-1`,
              url: fallbackUrl,
              alt: `${draft.title} primary studio angle`,
              kind: 'image',
              featured: true,
              position: 0,
              status: 'ok',
            },
          ];

    // Deduplicate orphan duplicates while preserving at least 1
    const seen = new Set<string>();
    repairedMedia = repairedMedia
      .filter((m) => {
        if (seen.has(m.url)) return false;
        seen.add(m.url);
        return true;
      })
      .map((m, idx) => ({ ...m, position: idx, featured: idx === 0 || m.featured }));

    if (!repairedMedia.some((m) => m.featured) && repairedMedia[0]) {
      repairedMedia[0] = { ...repairedMedia[0], featured: true };
    }

    const repairedVariants = draft.variants.map((v) => ({
      ...v,
      image: seen.has(v.image || '') ? v.image : repairedMedia[0]?.url || fallbackUrl,
    }));

    setBrokenMediaUrls({});
    setDraft((d) => ({ ...d, media: repairedMedia, variants: repairedVariants }));
    notifyShell('Repaired broken URLs, missing alt text, and orphan variant links.', 'success');
  };

  // Drag & Drop gallery reorder
  const moveMediaItem = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || toIdx < 0 || toIdx >= draft.media.length) return;
    const copy = [...draft.media];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    const normalized = copy.map((m, i) => ({ ...m, position: i }));
    setDraft((d) => ({ ...d, media: normalized }));
  };

  // Rich Text Helper
  const insertDescriptionSnippet = (snippet: string) => {
    setDraft((d) => ({
      ...d,
      description: `${d.description}${d.description.endsWith('>') || !d.description ? '' : '\n'}${snippet}`,
    }));
  };

  // Safe Stock Movement Commit (Section 4)
  const activeInvVariant =
    draft.variants.find((v) => v.id === selectedInvVariantId) || draft.variants[0] || null;
  const activeInvLocationBucket = activeInvVariant?.stockByLocation[adjLocation] ||
    draft.locationStock[adjLocation] || { available: 0, committed: 0, onHand: 0, incoming: 0 };

  const handleCommitSafeStockMovement = () => {
    if (adjDelta === 0) {
      notifyShell('Enter a non-zero quantity delta.', 'warning');
      return;
    }
    const existsInStore = !isNew && allProducts.some((p) => p.id === draft.id);

    if (existsInStore && activeInvVariant) {
      const res = adjustInventorySafe({
        productId: draft.id,
        variantId: activeInvVariant.id,
        location: adjLocation,
        delta: adjDelta,
        compareQuantity: activeInvLocationBucket.available,
        expectedVersion: baseline.version,
        reason: adjReason,
        reference: adjReference.trim() || undefined,
      });

      if (!res.ok) {
        setConflictBanner(res.error || 'Inventory compareQuantity conflict.');
        notifyShell(res.error || 'Stock adjustment blocked', 'error');
        return;
      }
      if (res.data) {
        // Update baseline & draft stock/version cleanly without dropping other unsaved edits
        const refreshed = cloneProduct(res.data);
        setBaseline(refreshed);
        setDraft((cur) => ({
          ...cur,
          variants: refreshed.variants,
          locationStock: refreshed.locationStock,
          totalAvailable: refreshed.totalAvailable,
          totalCommitted: refreshed.totalCommitted,
          totalOnHand: refreshed.totalOnHand,
          totalIncoming: refreshed.totalIncoming,
          version: refreshed.version,
          updatedAt: refreshed.updatedAt,
        }));
        notifyShell(
          `${adjReason}: ${activeInvVariant.sku} @ ${adjLocation} (${adjDelta >= 0 ? `+${adjDelta}` : adjDelta})`,
          'success'
        );
      }
    } else if (activeInvVariant) {
      // Unsaved new draft: mutate draft stock locally
      const nextAvail = Math.max(0, activeInvLocationBucket.available + adjDelta);
      setDraft((cur) => {
        const nextVars = cur.variants.map((v) =>
          v.id !== activeInvVariant.id
            ? v
            : {
                ...v,
                stockByLocation: {
                  ...v.stockByLocation,
                  [adjLocation]: {
                    ...v.stockByLocation[adjLocation],
                    available: nextAvail,
                    onHand: nextAvail + v.stockByLocation[adjLocation].committed,
                  },
                },
              }
        );
        return { ...cur, variants: nextVars };
      });
      notifyShell(`Updated draft stock (${adjDelta >= 0 ? `+${adjDelta}` : adjDelta}) — Save product to commit ledger`, 'success');
    }
  };

  // Filtered stock history for this product
  const productMovements = useMemo(
    () => stockLedger.filter((m) => m.productId === draft.id || m.sku.startsWith(draft.sku)).slice(0, 25),
    [stockLedger, draft.id, draft.sku]
  );

  // Variant Matrix Generator (Section 6)
  const handleGenerateVariantMatrix = () => {
    const parsedAxes = draft.options
      .map((opt, i) => ({
        name: opt.name.trim() || `Option ${i + 1}`,
        values: (optInputs[i] ?? opt.values.join(','))
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean),
      }))
      .filter((a) => a.values.length > 0);

    if (parsedAxes.length === 0) {
      notifyShell('Add at least one option axis with comma-separated values.', 'warning');
      return;
    }

    const sizes = parsedAxes[0]?.values || ['Standard'];
    const colors = parsedAxes[1]?.values || ['Obsidian Black'];
    const hardwares = parsedAxes[2]?.values || [draft.metafields.hardwareGrade];
    const editions = parsedAxes[3]?.values || ['Core'];

    const combinations: { size: string; color: string; hardware: HardwareGrade; edition: string }[] = [];
    for (const size of sizes) {
      for (const color of colors) {
        for (const hwRaw of hardwares) {
          const hardware: HardwareGrade =
            hwRaw === '316L' || hwRaw === '516L' || hwRaw === 'Solid Brass' || hwRaw === 'None'
              ? hwRaw
              : draft.metafields.hardwareGrade;
          for (const edition of editions) {
            combinations.push({ size, color, hardware, edition });
          }
        }
      }
    }

    const limited = combinations.slice(0, 64);
    const primaryImg = draft.media.find((m) => m.featured)?.url || draft.media[0]?.url || STUDIO_IMAGES.wallet;

    const existingMap = new Map<string, CockpitVariant>();
    for (const v of draft.variants) {
      const key = `${v.size}|${v.color}|${v.hardware}|${v.edition}`.toLowerCase();
      existingMap.set(key, v);
    }

    const nextVariants: CockpitVariant[] = limited.map((c, idx) => {
      const key = `${c.size}|${c.color}|${c.hardware}|${c.edition}`.toLowerCase();
      const matched = existingMap.get(key);
      if (matched) return matched;

      const stockByLocation = createEmptyLocationMap();
      stockByLocation['Dhaka Floor 01'] = { available: 15, committed: 0, onHand: 15, incoming: 0 };

      const sizeCode = c.size.replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase() || 'STD';
      const colorCode = c.color.replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase() || 'BLK';
      return {
        id: `${draft.id}-var-${Date.now()}-${idx}`,
        productId: draft.id,
        sku: `${draft.sku}-${sizeCode}-${colorCode}-${idx + 1}`,
        barcode: `${draft.barcode.slice(0, 9)}${String(idx + 10).padStart(3, '0')}`,
        title: `${c.size} / ${c.color} / ${c.hardware}${c.edition !== 'Core' ? ` / ${c.edition}` : ''}`,
        size: c.size,
        color: c.color,
        hardware: c.hardware,
        edition: c.edition,
        priceBdt: draft.priceBdt,
        compareAtBdt: draft.compareAtBdt,
        costBdt: draft.costBdt,
        enabled: true,
        image: primaryImg,
        stockByLocation,
        totalAvailable: 15,
        totalCommitted: 0,
        totalOnHand: 15,
        totalIncoming: 0,
      };
    });

    setDraft((d) => ({
      ...d,
      options: parsedAxes,
      variants: nextVariants,
    }));
    setSelectedVariantIds([]);
    notifyShell(`Generated ${nextVariants.length} variant combination(s) cleanly.`, 'success');
  };

  // Bulk Variant Editor Apply
  const applyBulkVariantEdits = (toggleEnabled?: boolean) => {
    if (selectedVariantIds.length === 0) return;
    const sel = new Set(selectedVariantIds);
    const pNum = Number(bulkVarPrice);
    const cNum = Number(bulkVarCost);
    const sNum = Number(bulkVarStock);

    setDraft((d) => ({
      ...d,
      variants: d.variants.map((v, idx) => {
        if (!sel.has(v.id)) return v;
        const nextPrice = bulkVarPrice.trim() && Number.isFinite(pNum) && pNum >= 0 ? Math.round(pNum) : v.priceBdt;
        const nextCost = bulkVarCost.trim() && Number.isFinite(cNum) && cNum >= 0 ? Math.round(cNum) : v.costBdt;
        const nextSku = bulkVarSkuPrefix.trim()
          ? `${bulkVarSkuPrefix.trim().toUpperCase()}-${idx + 1}`
          : v.sku;
        let nextLoc = v.stockByLocation;
        let nextTotalAvail = v.totalAvailable;
        let nextTotalOnHand = v.totalOnHand;

        if (bulkVarStock.trim() && Number.isFinite(sNum) && sNum >= 0) {
          const curFloor = v.stockByLocation['Dhaka Floor 01'] || { available: 0, committed: 0, onHand: 0, incoming: 0 };
          const updatedAvail = Math.round(sNum);
          nextLoc = {
            ...v.stockByLocation,
            'Dhaka Floor 01': { ...curFloor, available: updatedAvail, onHand: updatedAvail + curFloor.committed },
          };
          nextTotalAvail = COCKPIT_LOCATIONS.reduce((sum, loc) => sum + (nextLoc[loc]?.available ?? 0), 0);
          nextTotalOnHand = nextTotalAvail + v.totalCommitted;
        }

        return {
          ...v,
          priceBdt: nextPrice,
          costBdt: nextCost,
          sku: nextSku,
          stockByLocation: nextLoc,
          totalAvailable: nextTotalAvail,
          totalOnHand: nextTotalOnHand,
          enabled: toggleEnabled === undefined ? v.enabled : toggleEnabled,
        };
      }),
    }));

    setBulkVarPrice('');
    setBulkVarCost('');
    setBulkVarStock('');
    setBulkVarSkuPrefix('');
    notifyShell(`Applied bulk updates to ${selectedVariantIds.length} variant(s).`, 'success');
  };

  // Tag Autocomplete Pool (Section 7)
  const tagSuggestions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of allProducts.slice(0, 400)) {
      for (const t of p.tags) {
        counts.set(t, (counts.get(t) || 0) + 1);
      }
    }
    const existing = new Set(draft.tags.map((t) => t.toLowerCase()));
    const q = tagInput.trim().toLowerCase();
    return Array.from(counts.entries())
      .filter(([tag]) => !existing.has(tag.toLowerCase()) && (!q || tag.toLowerCase().includes(q)))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([tag]) => tag);
  }, [allProducts, draft.tags, tagInput]);

  const addTag = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    if (draft.tags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setTagInput('');
      return;
    }
    setDraft((d) => ({ ...d, tags: [...d.tags, clean] }));
    setTagInput('');
    setTagSuggestOpen(false);
  };

  // Brand Domain for Google SERP Preview
  const brandMeta = BRAND_NAMESPACES.find((b) => b.id === draft.brandId) || BRAND_NAMESPACES[1];

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-4 pb-12">
      {/* Sticky Top Editor Command Header */}
      <div className="sticky top-0 z-20 -mx-4 sm:-mx-6 px-4 sm:px-6 py-3 bg-[#F1F1F1]/95 backdrop-blur border-b border-[#DCDCDC] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] flex items-center justify-center text-[#303030] cursor-pointer shrink-0"
            title="Back to Products List"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-[#1A1A1A] truncate max-w-md">
                {draft.title || 'Untitled Product'}
              </h1>
              <span
                className={`text-xs font-semibold ${
                  draft.status === 'Active'
                    ? 'text-[#008060]'
                    : draft.status === 'Draft'
                      ? 'text-[#B45309]'
                      : 'text-[#616161]'
                }`}
              >
                · {draft.status}
              </span>
              <span className="text-xs font-mono text-[#616161]">
                · {draft.sku} · v{baseline.version}
              </span>
              {changedFieldsCount > 0 && (
                <span className="text-xs font-semibold text-[#B45309]">
                  · {changedFieldsCount} unsaved change(s)
                </span>
              )}
            </div>
            <div className="text-[11px] text-[#616161] truncate">
              {brandMeta.label} · {draft.wing} Wing · {draft.variants.length} Variant(s) ·{' '}
              <span className="tabular-nums font-semibold text-[#1A1A1A]">{draft.totalAvailable}</span> available across{' '}
              {COCKPIT_LOCATIONS.length} locations
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isNew && (
            <button
              type="button"
              onClick={() => {
                const copy = duplicateProduct(draft.id);
                if (copy) {
                  notifyShell(`Duplicated ${draft.sku} -> ${copy.sku}`, 'success');
                  onSwitchProduct?.(copy.id);
                }
              }}
              className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] text-xs font-semibold text-[#303030] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Duplicate
            </button>
          )}
          {onOpenAssistant && (
            <button
              type="button"
              onClick={() =>
                onOpenAssistant({
                  id: draft.id,
                  sku: draft.sku,
                  title: draft.title,
                  category: draft.category,
                  origin: brandMeta.domain,
                  originDisplayName: draft.vendor,
                  status: draft.status,
                  retailPrice: draft.priceBdt,
                  moq: draft.metafields.moq,
                  images: draft.media.map((m) => m.url),
                  inStock: draft.totalAvailable > 0,
                } as unknown as Product)
              }
              className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] text-xs font-semibold text-[#303030] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#008060]" />
              AI Enrich
            </button>
          )}
          {changedFieldsCount > 0 && (
            <button
              type="button"
              onClick={handleDiscard}
              className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] text-xs font-semibold text-[#303030] cursor-pointer"
            >
              Discard
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="px-4 py-1.5 rounded-lg bg-[#008060] hover:bg-[#006E52] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Save className="w-3.5 h-3.5" />
            {isNew ? 'Create Product' : 'Save Changes'}
          </button>
        </div>
      </div>

      {/* Section Quick Jump Rail */}
      <div className="bg-white border border-[#E3E3E3] rounded-xl px-3 py-2 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-[11px] font-semibold text-[#616161] mr-1">7-Section Studio:</span>
        {[
          ['sec-1-identity', '1. Identity & Channels'],
          ['sec-2-media', `2. Media (${draft.media.length})`],
          ['sec-3-pricing', '3. Pricing & MOQ'],
          ['sec-4-inventory', '4. Multi-Location Ledger'],
          ['sec-5-specs', '5. Atelier Metafields'],
          ['sec-6-variants', `6. Variant Matrix (${draft.variants.length})`],
          ['sec-7-seo', '7. Organization & SEO'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => scrollToSection(id)}
            className="px-2.5 py-1 rounded-md border border-[#E3E3E3] hover:border-[#008060] hover:text-[#008060] text-[#303030] font-medium cursor-pointer transition-colors"
          >
            {label}
          </button>
        ))}
      </div>

      {conflictBanner && (
        <div className="p-3 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B] text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold">
            <Lock className="w-4 h-4 shrink-0" />
            <span>{conflictBanner}</span>
          </div>
          <button
            type="button"
            onClick={handleReloadLatest}
            className="px-3 py-1 rounded-lg bg-[#991B1B] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Reload Latest Version
          </button>
        </div>
      )}

      {/* Shopify 2-Column Main Canvas + Full-Width Technical Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        {/* LEFT / MAIN 2 COLUMNS */}
        <div className="lg:col-span-2 space-y-4">
          {/* SECTION 1: CORE IDENTITY */}
          <section id="sec-1-identity" className="bg-white border border-[#E3E3E3] rounded-xl p-4 sm:p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-2.5">
              <div>
                <h2 className="text-sm font-bold text-[#1A1A1A]">1. Core Identity &amp; Copy</h2>
                <p className="text-[11px] text-[#616161]">
                  Title, subtitle, canonical URL handle, and formatted atelier description
                </p>
              </div>
              <span className="text-[11px] font-mono text-[#616161]">#{draft.id}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block font-semibold text-[#303030] sm:col-span-2">
                Product Title
                <input
                  value={draft.title}
                  onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                  placeholder="e.g. Full-Grain Aniline Harness"
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] text-sm font-semibold text-[#1A1A1A] focus:outline-none focus:border-[#008060]"
                />
              </label>

              <label className="block font-semibold text-[#303030]">
                Subtitle / Spec Callout
                <input
                  value={draft.subtitle}
                  onChange={(e) => setDraft((d) => ({ ...d, subtitle: e.target.value }))}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] text-[#1A1A1A] focus:outline-none focus:border-[#008060]"
                />
              </label>

              <div>
                <div className="flex items-center justify-between font-semibold text-[#303030]">
                  <span>URL Handle / Slug</span>
                  <button
                    type="button"
                    onClick={() => setDraft((d) => ({ ...d, handle: slugifyHandle(d.title) }))}
                    className="text-[11px] text-[#008060] hover:underline cursor-pointer font-medium"
                  >
                    Sync from title
                  </button>
                </div>
                <div className="mt-1 flex items-center rounded-lg border border-[#D4D4D4] overflow-hidden bg-[#FAFAFA]">
                  <span className="px-2.5 py-2 text-[#616161] border-r border-[#E3E3E3] font-mono text-[11px]">
                    /products/
                  </span>
                  <input
                    value={draft.handle}
                    onChange={(e) => setDraft((d) => ({ ...d, handle: slugifyHandle(e.target.value) }))}
                    className="flex-1 px-2.5 py-2 bg-white font-mono text-[11px] text-[#1A1A1A] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Rich Description Editor Toolbar */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#303030]">Description (HTML Rich Body)</span>
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => insertDescriptionSnippet('<strong>Highlight</strong>')}
                    className="px-2 py-1 rounded border border-[#D4D4D4] bg-[#FAFAFA] hover:bg-[#EFEFEF] font-bold cursor-pointer"
                    title="Insert Bold Tag"
                  >
                    B
                  </button>
                  <button
                    type="button"
                    onClick={() => insertDescriptionSnippet('<em>Atelier Note</em>')}
                    className="px-2 py-1 rounded border border-[#D4D4D4] bg-[#FAFAFA] hover:bg-[#EFEFEF] italic cursor-pointer"
                    title="Insert Italic Tag"
                  >
                    I
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      insertDescriptionSnippet(
                        '<ul><li>Hand-cut from Dhaka Floor 01 batch</li><li>316L corrosion-tested hardware</li></ul>'
                      )
                    }
                    className="px-2 py-1 rounded border border-[#D4D4D4] bg-[#FAFAFA] hover:bg-[#EFEFEF] cursor-pointer"
                  >
                    + Spec List
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      insertDescriptionSnippet(
                        `<p><strong>Atelier Spec:</strong> ${draft.metafields.hideType} · ${draft.metafields.hardwareGrade} · ${draft.metafields.aqlLevel}</p>`
                      )
                    }
                    className="px-2 py-1 rounded border border-[#D4D4D4] bg-[#FAFAFA] hover:bg-[#EFEFEF] cursor-pointer"
                  >
                    + Insert Metafield Block
                  </button>
                  <button
                    type="button"
                    onClick={() => setHtmlSourceMode((v) => !v)}
                    className={`px-2 py-1 rounded border cursor-pointer font-semibold ${
                      htmlSourceMode
                        ? 'border-[#008060] bg-[#ECFDF5] text-[#008060]'
                        : 'border-[#D4D4D4] bg-white text-[#303030]'
                    }`}
                  >
                    {htmlSourceMode ? 'Preview' : 'HTML'}
                  </button>
                </div>
              </div>

              {htmlSourceMode ? (
                <div
                  className="p-3 rounded-lg border border-[#E3E3E3] bg-[#FAFAFA] text-[#303030] prose prose-xs max-w-none min-h-[110px]"
                  dangerouslySetInnerHTML={{ __html: draft.description }}
                />
              ) : (
                <textarea
                  rows={5}
                  value={draft.description}
                  onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                  className="w-full p-3 rounded-lg border border-[#D4D4D4] font-mono text-[11px] text-[#1A1A1A] focus:outline-none focus:border-[#008060]"
                />
              )}
            </div>
          </section>

          {/* SECTION 2: RICH MEDIA MANAGER & DIAGNOSTICS */}
          <section id="sec-2-media" className="bg-white border border-[#E3E3E3] rounded-xl p-4 sm:p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEFEF] pb-2.5">
              <div>
                <h2 className="text-sm font-bold text-[#1A1A1A]">2. Rich Media Manager &amp; Diagnostics</h2>
                <p className="text-[11px] text-[#616161]">
                  Drag cards to reorder gallery, assign featured badge, alt text, and video/3D/lookbook slots
                </p>
              </div>
              {mediaDiagnostics.length > 0 ? (
                <button
                  type="button"
                  onClick={repairAllMediaDiagnostics}
                  className="px-3 py-1.5 rounded-lg bg-[#B45309] hover:bg-[#92400E] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  Repair {mediaDiagnostics.length} Media Issue(s)
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-[#008060] font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  All Media Healthy
                </span>
              )}
            </div>

            {mediaDiagnostics.length > 0 && (
              <div className="p-3 rounded-lg border border-[#FCD34D] bg-[#FFFBEB] text-[#92400E] space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Media Diagnostics ({mediaDiagnostics.length} detected)
                </div>
                <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
                  {mediaDiagnostics.map((iss, idx) => (
                    <li key={idx}>
                      <span className="uppercase font-semibold">[{iss.type}]</span> {iss.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Gallery Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {draft.media.map((m, idx) => {
                const isBroken = Boolean(brokenMediaUrls[m.id]) || m.url.includes('broken') || !m.url.trim();
                return (
                  <div
                    key={m.id}
                    draggable
                    onDragStart={() => setDragMediaIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragMediaIdx !== null) moveMediaItem(dragMediaIdx, idx);
                      setDragMediaIdx(null);
                    }}
                    className={`border rounded-xl p-2.5 space-y-2 bg-[#FAFAFA] transition-colors ${
                      m.featured ? 'border-[#008060]' : 'border-[#E3E3E3]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="w-20 h-20 rounded-lg border border-[#E3E3E3] bg-white overflow-hidden shrink-0 flex items-center justify-center relative">
                        {isBroken ? (
                          <div className="text-[10px] text-[#B91C1C] font-semibold text-center px-1">
                            Broken Slot
                          </div>
                        ) : (
                          <img
                            src={m.url}
                            alt={m.alt || draft.title}
                            onError={() =>
                              setBrokenMediaUrls((prev) => ({ ...prev, [m.id]: true }))
                            }
                            className="w-full h-full object-cover"
                          />
                        )}
                        {m.featured && (
                          <span className="absolute top-1 left-1 bg-[#008060] text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                            FEATURED
                          </span>
                        )}
                      </div>

                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-center justify-between gap-1">
                          <select
                            value={m.kind}
                            onChange={(e) => {
                              const kind = e.target.value as ProductMediaAsset['kind'];
                              setDraft((d) => ({
                                ...d,
                                media: d.media.map((x) => (x.id === m.id ? { ...x, kind } : x)),
                              }));
                            }}
                            className="px-2 py-1 rounded border border-[#D4D4D4] bg-white text-[11px] font-semibold"
                          >
                            <option value="image">Image</option>
                            <option value="lookbook">Lookbook Slot</option>
                            <option value="video">Video Reel</option>
                            <option value="3d">3D / GLB Model</option>
                          </select>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => moveMediaItem(idx, idx - 1)}
                              disabled={idx === 0}
                              className="p-1 rounded border border-[#D4D4D4] bg-white disabled:opacity-40 cursor-pointer"
                              title="Move Earlier"
                            >
                              <MoveLeft className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveMediaItem(idx, idx + 1)}
                              disabled={idx === draft.media.length - 1}
                              className="p-1 rounded border border-[#D4D4D4] bg-white disabled:opacity-40 cursor-pointer"
                              title="Move Later"
                            >
                              <MoveRight className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((d) => ({
                                  ...d,
                                  media: d.media
                                    .filter((x) => x.id !== m.id)
                                    .map((x, i) => ({ ...x, position: i, featured: i === 0 ? true : x.featured })),
                                }))
                              }
                              className="p-1 rounded border border-[#D4D4D4] bg-white text-[#B91C1C] cursor-pointer"
                              title="Remove Media"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <input
                          value={m.alt}
                          onChange={(e) => {
                            const alt = e.target.value;
                            setDraft((d) => ({
                              ...d,
                              media: d.media.map((x) =>
                                x.id === m.id ? { ...x, alt, status: alt.trim() ? 'ok' : 'missing' } : x
                              ),
                            }));
                          }}
                          placeholder="Alt text for accessibility & SEO..."
                          className="w-full px-2 py-1 rounded border border-[#D4D4D4] bg-white text-[11px]"
                        />

                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] text-[#616161] truncate">{m.url}</span>
                          {!m.featured && (
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((d) => ({
                                  ...d,
                                  media: d.media.map((x) => ({ ...x, featured: x.id === m.id })),
                                }))
                              }
                              className="text-[11px] font-semibold text-[#008060] hover:underline shrink-0 cursor-pointer"
                            >
                              Set Featured
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Add Local Studio Asset or Custom Slot */}
            <div className="p-3 rounded-lg border border-[#E3E3E3] bg-[#F9F9F9] space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-[#303030] mr-1">Add Studio Asset:</span>
                {STUDIO_GALLERY_CHOICES.map((choice) => (
                  <button
                    key={choice.label}
                    type="button"
                    onClick={() => {
                      const nextAsset: ProductMediaAsset = {
                        id: `${draft.id}-med-${Date.now()}-${draft.media.length}`,
                        url: choice.url,
                        alt: `${draft.title} - ${choice.label}`,
                        kind: choice.label.includes('Banner') ? 'lookbook' : 'image',
                        featured: draft.media.length === 0,
                        position: draft.media.length,
                        status: 'ok',
                      };
                      setDraft((d) => ({ ...d, media: [...d.media, nextAsset] }));
                    }}
                    className="px-2.5 py-1 rounded-md border border-[#D4D4D4] bg-white hover:border-[#008060] text-[11px] font-medium cursor-pointer"
                  >
                    + {choice.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={newMediaKind}
                  onChange={(e) => setNewMediaKind(e.target.value as ProductMediaAsset['kind'])}
                  className="px-2.5 py-1.5 rounded-lg border border-[#D4D4D4] bg-white text-[11px] font-semibold"
                >
                  <option value="image">Image</option>
                  <option value="video">Video Reel</option>
                  <option value="3d">3D Model</option>
                  <option value="lookbook">Lookbook</option>
                </select>
                <input
                  value={newMediaUrl}
                  onChange={(e) => setNewMediaUrl(e.target.value)}
                  placeholder="Paste asset path or R2/Drive URL (try 'https://broken-404.test' to test diagnostics)"
                  className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-[#D4D4D4] bg-white text-[11px]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newMediaUrl.trim()) return;
                    const asset: ProductMediaAsset = {
                      id: `${draft.id}-med-${Date.now()}`,
                      url: newMediaUrl.trim(),
                      alt: `${draft.title} ${newMediaKind}`,
                      kind: newMediaKind,
                      featured: draft.media.length === 0,
                      position: draft.media.length,
                      status: newMediaUrl.includes('broken') || newMediaUrl.includes('404') ? 'broken' : 'ok',
                    };
                    setDraft((d) => ({ ...d, media: [...d.media, asset] }));
                    setNewMediaUrl('');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#1A1A1A] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Attach Media
                </button>
              </div>
            </div>
          </section>

          {/* SECTION 3: PRICING, COST & MARGIN ENGINE */}
          <section id="sec-3-pricing" className="bg-white border border-[#E3E3E3] rounded-xl p-4 sm:p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEFEF] pb-2.5">
              <div>
                <h2 className="text-sm font-bold text-[#1A1A1A]">3. Pricing, Cost &amp; B2B MOQ Margin Engine</h2>
                <p className="text-[11px] text-[#616161]">
                  Live unit economics, gross margin %, and tiered wholesale MOQ pricing rules
                </p>
              </div>
              <label className="inline-flex items-center gap-2 font-semibold text-[#303030] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.taxable}
                  onChange={(e) => setDraft((d) => ({ ...d, taxable: e.target.checked }))}
                />
                Charge VAT / Export Duty Tax
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block font-semibold text-[#303030]">
                Retail Price (৳ BDT)
                <input
                  type="number"
                  min={0}
                  value={draft.priceBdt}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, priceBdt: Math.max(0, Number(e.target.value) || 0) }))
                  }
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] tabular-nums font-bold text-[#1A1A1A]"
                />
              </label>
              <label className="block font-semibold text-[#303030]">
                Compare-at Price (৳)
                <input
                  type="number"
                  min={0}
                  value={draft.compareAtBdt ?? ''}
                  onChange={(e) => {
                    const val = e.target.value.trim();
                    setDraft((d) => ({
                      ...d,
                      compareAtBdt: val === '' ? undefined : Math.max(0, Number(val) || 0),
                    }));
                  }}
                  placeholder="Optional MSRP"
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] tabular-nums text-[#1A1A1A]"
                />
              </label>
              <label className="block font-semibold text-[#303030]">
                Cost per Item (৳ COGS)
                <input
                  type="number"
                  min={0}
                  value={draft.costBdt}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, costBdt: Math.max(0, Number(e.target.value) || 0) }))
                  }
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] tabular-nums text-[#1A1A1A]"
                />
              </label>
            </div>

            {/* Live Economics Readout */}
            <div className="grid grid-cols-3 gap-3 p-3 rounded-lg border border-[#E3E3E3] bg-[#FAFAFA]">
              <div>
                <div className="text-[11px] text-[#616161]">Gross Profit / Unit</div>
                <div
                  className={`text-base font-bold tabular-nums ${
                    grossProfit >= 0 ? 'text-[#008060]' : 'text-[#B91C1C]'
                  }`}
                >
                  ৳{Math.round(grossProfit).toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#616161]">Gross Margin</div>
                <div
                  className={`text-base font-bold tabular-nums ${
                    marginPct >= 40 ? 'text-[#008060]' : marginPct >= 20 ? 'text-[#B45309]' : 'text-[#B91C1C]'
                  }`}
                >
                  {marginPct.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#616161]">Markup on COGS</div>
                <div className="text-base font-bold tabular-nums text-[#1A1A1A]">
                  {markupPct.toFixed(1)}%
                </div>
              </div>
            </div>

            {/* Tiered B2B MOQ Pricing Rules */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#1A1A1A]">Tiered B2B MOQ Pricing Rules</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((d) => ({
                        ...d,
                        moqTiers: [
                          { minQty: 25, maxQty: 99, discountPct: 12, unitPriceBdt: Math.round(d.priceBdt * 0.88) },
                          { minQty: 100, maxQty: 499, discountPct: 22, unitPriceBdt: Math.round(d.priceBdt * 0.78) },
                          { minQty: 500, maxQty: null, discountPct: 32, unitPriceBdt: Math.round(d.priceBdt * 0.68) },
                        ],
                      }))
                    }
                    className="px-2.5 py-1 rounded border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] text-[11px] font-semibold cursor-pointer"
                  >
                    Recalculate B2B Ladder
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((d) => ({
                        ...d,
                        moqTiers: [
                          ...d.moqTiers,
                          {
                            minQty: (d.moqTiers[d.moqTiers.length - 1]?.minQty || 50) + 100,
                            maxQty: null,
                            discountPct: 25,
                            unitPriceBdt: Math.round(d.priceBdt * 0.75),
                          },
                        ],
                      }))
                    }
                    className="px-2.5 py-1 rounded bg-[#1A1A1A] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Add MOQ Tier
                  </button>
                </div>
              </div>

              <div className="border border-[#E3E3E3] rounded-lg overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-[#F5F5F5] text-[11px] text-[#616161] border-b border-[#E3E3E3]">
                    <tr>
                      <th className="py-2 px-3">Min Qty</th>
                      <th className="py-2 px-3">Max Qty</th>
                      <th className="py-2 px-3">Discount %</th>
                      <th className="py-2 px-3">Tier Unit Price (৳)</th>
                      <th className="py-2 px-3 text-right">Tier Margin %</th>
                      <th className="py-2 px-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFEF]">
                    {draft.moqTiers.map((tier, idx) => {
                      const tierMargin =
                        tier.unitPriceBdt > 0 ? ((tier.unitPriceBdt - draft.costBdt) / tier.unitPriceBdt) * 100 : 0;
                      return (
                        <tr key={idx}>
                          <td className="py-1.5 px-3">
                            <input
                              type="number"
                              min={1}
                              value={tier.minQty}
                              onChange={(e) => {
                                const minQty = Math.max(1, Number(e.target.value) || 1);
                                setDraft((d) => ({
                                  ...d,
                                  moqTiers: d.moqTiers.map((t, i) => (i === idx ? { ...t, minQty } : t)),
                                }));
                              }}
                              className="w-20 px-2 py-1 rounded border border-[#D4D4D4] tabular-nums"
                            />
                          </td>
                          <td className="py-1.5 px-3">
                            <input
                              type="number"
                              min={1}
                              placeholder="∞"
                              value={tier.maxQty ?? ''}
                              onChange={(e) => {
                                const val = e.target.value.trim();
                                setDraft((d) => ({
                                  ...d,
                                  moqTiers: d.moqTiers.map((t, i) =>
                                    i === idx ? { ...t, maxQty: val ? Math.max(t.minQty, Number(val) || t.minQty) : null } : t
                                  ),
                                }));
                              }}
                              className="w-20 px-2 py-1 rounded border border-[#D4D4D4] tabular-nums"
                            />
                          </td>
                          <td className="py-1.5 px-3">
                            <input
                              type="number"
                              min={0}
                              max={90}
                              value={tier.discountPct}
                              onChange={(e) => {
                                const disc = Math.min(90, Math.max(0, Number(e.target.value) || 0));
                                const unitPriceBdt = Math.round(draft.priceBdt * (1 - disc / 100));
                                setDraft((d) => ({
                                  ...d,
                                  moqTiers: d.moqTiers.map((t, i) =>
                                    i === idx ? { ...t, discountPct: disc, unitPriceBdt } : t
                                  ),
                                }));
                              }}
                              className="w-16 px-2 py-1 rounded border border-[#D4D4D4] tabular-nums"
                            />
                          </td>
                          <td className="py-1.5 px-3">
                            <input
                              type="number"
                              min={1}
                              value={tier.unitPriceBdt}
                              onChange={(e) => {
                                const unit = Math.max(1, Number(e.target.value) || 1);
                                const disc = draft.priceBdt > 0 ? Math.max(0, Math.round((1 - unit / draft.priceBdt) * 100)) : 0;
                                setDraft((d) => ({
                                  ...d,
                                  moqTiers: d.moqTiers.map((t, i) =>
                                    i === idx ? { ...t, unitPriceBdt: unit, discountPct: disc } : t
                                  ),
                                }));
                              }}
                              className="w-24 px-2 py-1 rounded border border-[#D4D4D4] tabular-nums font-semibold"
                            />
                          </td>
                          <td className="py-1.5 px-3 text-right tabular-nums font-semibold">
                            <span className={tierMargin >= 20 ? 'text-[#008060]' : 'text-[#B91C1C]'}>
                              {tierMargin.toFixed(1)}%
                            </span>
                          </td>
                          <td className="py-1.5 px-2 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((d) => ({
                                  ...d,
                                  moqTiers: d.moqTiers.filter((_, i) => i !== idx),
                                }))
                              }
                              className="p-1 text-[#8A8A8A] hover:text-[#B91C1C] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* SECTION 4: INVENTORY & MULTI-LOCATION LEDGER */}
          <section id="sec-4-inventory" className="bg-white border border-[#E3E3E3] rounded-xl p-4 sm:p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEFEF] pb-2.5">
              <div>
                <h2 className="text-sm font-bold text-[#1A1A1A]">4. Inventory &amp; Multi-Location Ledger</h2>
                <p className="text-[11px] text-[#616161]">
                  5-Facility stock buckets &amp; compareQuantity-guarded append-only movements
                </p>
              </div>
              <span className="font-mono text-[11px] text-[#008060] font-semibold">
                Optimistic Lock v{baseline.version}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block font-semibold text-[#303030]">
                Primary SKU
                <input
                  value={draft.sku}
                  onChange={(e) => setDraft((d) => ({ ...d, sku: e.target.value.toUpperCase() }))}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] font-mono text-[#1A1A1A]"
                />
              </label>
              <label className="block font-semibold text-[#303030]">
                Barcode / GTIN-13
                <input
                  value={draft.barcode}
                  onChange={(e) => setDraft((d) => ({ ...d, barcode: e.target.value }))}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] font-mono text-[#1A1A1A]"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-5">
              <label className="inline-flex items-center gap-2 font-semibold text-[#303030] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.trackInventory}
                  onChange={(e) => setDraft((d) => ({ ...d, trackInventory: e.target.checked }))}
                />
                Track inventory across locations
              </label>
              <label className="inline-flex items-center gap-2 font-semibold text-[#303030] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.continueSellingWhenOutOfStock}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, continueSellingWhenOutOfStock: e.target.checked }))
                  }
                />
                Continue selling / allow B2B pre-order when out of stock
              </label>
            </div>

            {/* Per-Variant Selector + 5-Location Breakdown */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#1A1A1A]">Location Stock Breakdown</span>
                {draft.variants.length > 0 && (
                  <select
                    value={activeInvVariant?.id || ''}
                    onChange={(e) => setSelectedInvVariantId(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-[#D4D4D4] bg-white font-semibold text-[11px]"
                  >
                    {draft.variants.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.sku} · {v.title} ({v.totalAvailable} avail)
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="border border-[#E3E3E3] rounded-lg overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-[#F5F5F5] text-[11px] text-[#616161] border-b border-[#E3E3E3]">
                    <tr>
                      <th className="py-2 px-3">Facility / Location</th>
                      <th className="py-2 px-3 text-right">Available</th>
                      <th className="py-2 px-3 text-right">Committed</th>
                      <th className="py-2 px-3 text-right">On Hand</th>
                      <th className="py-2 px-3 text-right">Incoming</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFEF]">
                    {COCKPIT_LOCATIONS.map((loc) => {
                      const b = activeInvVariant?.stockByLocation[loc] ||
                        draft.locationStock[loc] || { available: 0, committed: 0, onHand: 0, incoming: 0 };
                      return (
                        <tr
                          key={loc}
                          onClick={() => setAdjLocation(loc)}
                          className={`cursor-pointer ${
                            adjLocation === loc ? 'bg-[#F0FDF4]' : 'hover:bg-[#FAFAFA]'
                          }`}
                        >
                          <td className="py-2 px-3 font-semibold text-[#1A1A1A]">{loc}</td>
                          <td className="py-2 px-3 text-right tabular-nums font-bold text-[#008060]">{b.available}</td>
                          <td className="py-2 px-3 text-right tabular-nums text-[#616161]">{b.committed}</td>
                          <td className="py-2 px-3 text-right tabular-nums text-[#1A1A1A]">{b.onHand}</td>
                          <td className="py-2 px-3 text-right tabular-nums text-[#2563EB]">{b.incoming}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Append-Only Safe Adjustment Controls */}
            <div className="p-3.5 rounded-lg border border-[#E3E3E3] bg-[#FAFAFA] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#1A1A1A]">
                  Record Append-Only Stock Movement ({activeInvVariant?.sku || draft.sku})
                </span>
                <span className="text-[11px] font-mono text-[#616161]">
                  compareQuantity = {activeInvLocationBucket.available}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <select
                  value={adjLocation}
                  onChange={(e) => setAdjLocation(e.target.value as CockpitLocation)}
                  className="px-2.5 py-2 rounded-lg border border-[#D4D4D4] bg-white font-medium"
                >
                  {COCKPIT_LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
                <select
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value as StockMovementReason)}
                  className="px-2.5 py-2 rounded-lg border border-[#D4D4D4] bg-white font-medium"
                >
                  {STOCK_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  value={adjDelta}
                  onChange={(e) => setAdjDelta(Number(e.target.value) || 0)}
                  placeholder="Delta (+/-)"
                  className="px-2.5 py-2 rounded-lg border border-[#D4D4D4] bg-white tabular-nums font-bold"
                />
                <input
                  value={adjReference}
                  onChange={(e) => setAdjReference(e.target.value)}
                  placeholder="Batch / PO Ref"
                  className="px-2.5 py-2 rounded-lg border border-[#D4D4D4] bg-white font-mono text-[11px]"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleCommitSafeStockMovement}
                  className="px-3.5 py-1.5 rounded-lg bg-[#1A1A1A] hover:bg-[#303030] text-white font-semibold cursor-pointer"
                >
                  Commit Safe Movement ({adjDelta >= 0 ? `+${adjDelta}` : adjDelta})
                </button>
              </div>
            </div>

            {productMovements.length > 0 && (
              <div className="space-y-1.5">
                <div className="font-semibold text-[#303030]">Recent Stock Movements</div>
                <div className="max-h-40 overflow-y-auto border border-[#E3E3E3] rounded-lg divide-y divide-[#EFEFEF]">
                  {productMovements.map((m) => (
                    <div key={m.id} className="px-3 py-1.5 flex items-center justify-between gap-2 text-[11px]">
                      <div className="min-w-0">
                        <span className="font-semibold text-[#1A1A1A]">{m.reason}</span>
                        <span className="text-[#616161]"> · {m.location} · {m.sku}</span>
                        {m.reference && <span className="font-mono text-[#616161]"> · {m.reference}</span>}
                      </div>
                      <div className="shrink-0 tabular-nums font-mono">
                        <span className={m.delta >= 0 ? 'text-[#008060] font-bold' : 'text-[#B91C1C] font-bold'}>
                          {m.delta >= 0 ? `+${m.delta}` : m.delta}
                        </span>{' '}
                        <span className="text-[#616161]">
                          ({m.previousAvailable}→{m.newAvailable})
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* SECTION 5: SHIPPING, PHYSICAL SPECS & ATELIER METAFIELDS */}
          <section id="sec-5-specs" className="bg-white border border-[#E3E3E3] rounded-xl p-4 sm:p-5 space-y-4 text-xs">
            <div className="border-b border-[#EFEFEF] pb-2.5">
              <h2 className="text-sm font-bold text-[#1A1A1A]">5. Shipping, Physical Specs &amp; Atelier Metafields</h2>
              <p className="text-[11px] text-[#616161]">
                Customs HS classification plus native RMG (GSM/AQL/Gerber), Full-Grain Leather &amp; Hardware grades
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="block font-semibold text-[#303030]">
                Weight (Grams)
                <input
                  type="number"
                  min={0}
                  value={draft.weightGrams}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, weightGrams: Math.max(0, Number(e.target.value) || 0) }))
                  }
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] tabular-nums"
                />
                <span className="text-[10px] text-[#616161]">{(draft.weightGrams / 1000).toFixed(2)} kg</span>
              </label>

              <label className="block font-semibold text-[#303030]">
                Dimensions (L×W×H cm)
                <input
                  value={draft.dimensionsCm}
                  onChange={(e) => setDraft((d) => ({ ...d, dimensionsCm: e.target.value }))}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                />
              </label>

              <label className="block font-semibold text-[#303030]">
                HS Customs Code
                <input
                  value={draft.hsCode}
                  onChange={(e) => setDraft((d) => ({ ...d, hsCode: e.target.value }))}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] font-mono"
                />
              </label>

              <label className="block font-semibold text-[#303030]">
                Country of Origin
                <input
                  value={draft.countryOfOrigin}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, countryOfOrigin: e.target.value.toUpperCase() }))
                  }
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] font-mono"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#EFEFEF]">
              <label className="block font-semibold text-[#303030]">
                Hide Type
                <select
                  value={draft.metafields.hideType}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      metafields: { ...d.metafields, hideType: e.target.value as HideType },
                    }))
                  }
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] bg-white"
                >
                  {HIDE_TYPES.map((ht) => (
                    <option key={ht} value={ht}>
                      {ht}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block font-semibold text-[#303030]">
                Hide Thickness (mm)
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={draft.metafields.hideThicknessMm ?? ''}
                  onChange={(e) => {
                    const val = e.target.value.trim();
                    setDraft((d) => ({
                      ...d,
                      metafields: {
                        ...d.metafields,
                        hideThicknessMm: val ? Math.max(0, Number(val) || 0) : undefined,
                      },
                    }));
                  }}
                  placeholder="e.g. 1.8"
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] tabular-nums"
                />
              </label>

              <label className="block font-semibold text-[#303030]">
                Hardware Grade
                <select
                  value={draft.metafields.hardwareGrade}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      metafields: { ...d.metafields, hardwareGrade: e.target.value as HardwareGrade },
                    }))
                  }
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] bg-white"
                >
                  {HARDWARE_GRADES.map((hg) => (
                    <option key={hg} value={hg}>
                      {hg}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block font-semibold text-[#303030]">
                Fabric GSM (RMG / RAWx)
                <input
                  type="number"
                  min={0}
                  value={draft.metafields.fabricGsm ?? ''}
                  onChange={(e) => {
                    const val = e.target.value.trim();
                    setDraft((d) => ({
                      ...d,
                      metafields: {
                        ...d.metafields,
                        fabricGsm: val ? Math.max(0, Number(val) || 0) : undefined,
                      },
                    }));
                  }}
                  placeholder="e.g. 320"
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] tabular-nums"
                />
              </label>

              <label className="block font-semibold text-[#303030]">
                AQL Inspection Standard
                <select
                  value={draft.metafields.aqlLevel}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      metafields: { ...d.metafields, aqlLevel: e.target.value as 'AQL 1.5' | 'AQL 2.5' },
                    }))
                  }
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] bg-white"
                >
                  <option value="AQL 1.5">AQL 1.5 (Export Strict)</option>
                  <option value="AQL 2.5">AQL 2.5 (Standard)</option>
                </select>
              </label>

              <label className="block font-semibold text-[#303030]">
                Gerber Marker Nesting (%)
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  value={draft.metafields.gerberNestingPct ?? ''}
                  onChange={(e) => {
                    const val = e.target.value.trim();
                    setDraft((d) => ({
                      ...d,
                      metafields: {
                        ...d.metafields,
                        gerberNestingPct: val ? Math.min(100, Math.max(0, Number(val) || 0)) : undefined,
                      },
                    }));
                  }}
                  placeholder="e.g. 92.4"
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] tabular-nums"
                />
              </label>

              <label className="block font-semibold text-[#303030]">
                Stitch Spec
                <input
                  value={draft.metafields.stitchSpec}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      metafields: { ...d.metafields, stitchSpec: e.target.value },
                    }))
                  }
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                />
              </label>

              <label className="block font-semibold text-[#303030]">
                Edge Finishing
                <input
                  value={draft.metafields.edgeFinishing}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      metafields: { ...d.metafields, edgeFinishing: e.target.value },
                    }))
                  }
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="block font-semibold text-[#303030]">
                  MOQ (Units)
                  <input
                    type="number"
                    min={1}
                    value={draft.metafields.moq}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        metafields: { ...d.metafields, moq: Math.max(1, Number(e.target.value) || 1) },
                      }))
                    }
                    className="mt-1 w-full px-2.5 py-2 rounded-lg border border-[#D4D4D4] tabular-nums"
                  />
                </label>
                <label className="block font-semibold text-[#303030]">
                  Lead Time (Days)
                  <input
                    type="number"
                    min={1}
                    value={draft.metafields.productionLeadTimeDays}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        metafields: {
                          ...d.metafields,
                          productionLeadTimeDays: Math.max(1, Number(e.target.value) || 1),
                        },
                      }))
                    }
                    className="mt-1 w-full px-2.5 py-2 rounded-lg border border-[#D4D4D4] tabular-nums"
                  />
                </label>
              </div>
            </div>

            <div className="pt-2 border-t border-[#EFEFEF] flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[#303030]">Compliance Certifications:</span>
              {COMPLIANCE_PRESETS.map((cert) => {
                const active = draft.metafields.complianceTags.includes(cert);
                return (
                  <button
                    key={cert}
                    type="button"
                    onClick={() =>
                      setDraft((d) => ({
                        ...d,
                        metafields: {
                          ...d.metafields,
                          complianceTags: active
                            ? d.metafields.complianceTags.filter((c) => c !== cert)
                            : [...d.metafields.complianceTags, cert],
                        },
                      }))
                    }
                    className={`px-2.5 py-1 rounded-md border font-semibold cursor-pointer ${
                      active
                        ? 'border-[#008060] bg-[#ECFDF5] text-[#008060]'
                        : 'border-[#D4D4D4] bg-white text-[#616161]'
                    }`}
                  >
                    {active ? '✓ ' : '+ '}
                    {cert}
                  </button>
                );
              })}
            </div>
          </section>

          {/* SECTION 6: VARIANTS & OPTION MATRIX */}
          <section id="sec-6-variants" className="bg-white border border-[#E3E3E3] rounded-xl p-4 sm:p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEFEF] pb-2.5">
              <div>
                <h2 className="text-sm font-bold text-[#1A1A1A]">6. Variants &amp; Option Matrix</h2>
                <p className="text-[11px] text-[#616161]">
                  Multi-axis option generator (Size, Color, Hardware, Edition) &amp; multi-row bulk variant editor
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = draft.options.length + 1;
                    setDraft((d) => ({
                      ...d,
                      options: [...d.options, { name: nextIdx === 4 ? 'Edition' : `Axis ${nextIdx}`, values: ['Core'] }],
                    }));
                    setOptInputs((prev) => [...prev, 'Core']);
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] font-semibold cursor-pointer"
                >
                  + Add Option Axis
                </button>
                <button
                  type="button"
                  onClick={handleGenerateVariantMatrix}
                  className="px-3 py-1.5 rounded-lg bg-[#1A1A1A] hover:bg-[#303030] text-white font-semibold cursor-pointer"
                >
                  Generate Variant Matrix
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {draft.options.map((opt, idx) => (
                <div key={idx} className="p-2.5 rounded-lg border border-[#E3E3E3] bg-[#FAFAFA] space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      value={opt.name}
                      onChange={(e) => {
                        const name = e.target.value;
                        setDraft((d) => ({
                          ...d,
                          options: d.options.map((o, i) => (i === idx ? { ...o, name } : o)),
                        }));
                      }}
                      className="px-2 py-1 rounded border border-[#D4D4D4] bg-white font-semibold w-32"
                    />
                    {draft.options.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraft((d) => ({ ...d, options: d.options.filter((_, i) => i !== idx) }));
                          setOptInputs((prev) => prev.filter((_, i) => i !== idx));
                        }}
                        className="text-[#8A8A8A] hover:text-[#B91C1C] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <input
                    value={optInputs[idx] ?? opt.values.join(', ')}
                    onChange={(e) => {
                      const val = e.target.value;
                      setOptInputs((prev) => {
                        const next = [...prev];
                        next[idx] = val;
                        return next;
                      });
                    }}
                    placeholder="Comma-separated values (e.g. S, M, L, XL)"
                    className="w-full px-2.5 py-1.5 rounded border border-[#D4D4D4] bg-white"
                  />
                </div>
              ))}
            </div>

            {/* Bulk Variant Editor */}
            {selectedVariantIds.length > 0 && (
              <div className="p-3 rounded-lg border border-[#008060] bg-[#ECFDF5]/60 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#0C5132]">
                    Bulk Editing {selectedVariantIds.length} Selected Variant(s)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => applyBulkVariantEdits(true)}
                      className="px-2 py-1 rounded bg-white border border-[#008060] text-[#008060] font-semibold cursor-pointer"
                    >
                      Enable All
                    </button>
                    <button
                      type="button"
                      onClick={() => applyBulkVariantEdits(false)}
                      className="px-2 py-1 rounded bg-white border border-[#D4D4D4] text-[#616161] font-semibold cursor-pointer"
                    >
                      Disable All
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <input
                    type="number"
                    placeholder="Set Price (৳)"
                    value={bulkVarPrice}
                    onChange={(e) => setBulkVarPrice(e.target.value)}
                    className="px-2.5 py-1.5 rounded border border-[#D4D4D4] bg-white tabular-nums"
                  />
                  <input
                    type="number"
                    placeholder="Set Cost (৳)"
                    value={bulkVarCost}
                    onChange={(e) => setBulkVarCost(e.target.value)}
                    className="px-2.5 py-1.5 rounded border border-[#D4D4D4] bg-white tabular-nums"
                  />
                  <input
                    type="number"
                    placeholder="Dhaka Fl-01 Qty"
                    value={bulkVarStock}
                    onChange={(e) => setBulkVarStock(e.target.value)}
                    className="px-2.5 py-1.5 rounded border border-[#D4D4D4] bg-white tabular-nums"
                  />
                  <input
                    placeholder="SKU Prefix"
                    value={bulkVarSkuPrefix}
                    onChange={(e) => setBulkVarSkuPrefix(e.target.value)}
                    className="px-2.5 py-1.5 rounded border border-[#D4D4D4] bg-white font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => applyBulkVariantEdits()}
                    className="px-3 py-1.5 rounded bg-[#008060] text-white font-semibold cursor-pointer"
                  >
                    Apply to Selected
                  </button>
                </div>
              </div>
            )}

            {/* Variants Matrix Table */}
            <div className="border border-[#E3E3E3] rounded-lg overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[680px]">
                <thead className="bg-[#F5F5F5] text-[11px] text-[#616161] border-b border-[#E3E3E3]">
                  <tr>
                    <th className="py-2 px-2.5 w-8">
                      <input
                        type="checkbox"
                        checked={
                          draft.variants.length > 0 && selectedVariantIds.length === draft.variants.length
                        }
                        onChange={(e) =>
                          setSelectedVariantIds(e.target.checked ? draft.variants.map((v) => v.id) : [])
                        }
                      />
                    </th>
                    <th className="py-2 px-2.5">Variant</th>
                    <th className="py-2 px-2.5">SKU</th>
                    <th className="py-2 px-2.5">Price (৳)</th>
                    <th className="py-2 px-2.5">Cost (৳)</th>
                    <th className="py-2 px-2.5 text-right">Total Avail</th>
                    <th className="py-2 px-2.5 text-center">Active</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEFEF]">
                  {draft.variants.map((v) => {
                    const checked = selectedVariantIds.includes(v.id);
                    return (
                      <tr key={v.id} className={v.enabled ? 'hover:bg-[#FAFAFA]' : 'bg-[#F5F5F5]/70 opacity-65'}>
                        <td className="py-2 px-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedVariantIds((prev) =>
                                checked ? prev.filter((id) => id !== v.id) : [...prev, v.id]
                              )
                            }
                          />
                        </td>
                        <td className="py-2 px-2.5">
                          <div className="font-semibold text-[#1A1A1A]">{v.title}</div>
                          <div className="text-[10px] text-[#616161]">
                            {v.hardware} · {v.edition}
                          </div>
                        </td>
                        <td className="py-2 px-2.5">
                          <input
                            value={v.sku}
                            onChange={(e) =>
                              setDraft((d) => ({
                                ...d,
                                variants: d.variants.map((x) =>
                                  x.id === v.id ? { ...x, sku: e.target.value.toUpperCase() } : x
                                ),
                              }))
                            }
                            className="w-36 px-2 py-1 rounded border border-[#D4D4D4] font-mono text-[11px]"
                          />
                        </td>
                        <td className="py-2 px-2.5">
                          <input
                            type="number"
                            min={0}
                            value={v.priceBdt}
                            onChange={(e) =>
                              setDraft((d) => ({
                                ...d,
                                variants: d.variants.map((x) =>
                                  x.id === v.id ? { ...x, priceBdt: Math.max(0, Number(e.target.value) || 0) } : x
                                ),
                              }))
                            }
                            className="w-24 px-2 py-1 rounded border border-[#D4D4D4] tabular-nums font-semibold"
                          />
                        </td>
                        <td className="py-2 px-2.5">
                          <input
                            type="number"
                            min={0}
                            value={v.costBdt}
                            onChange={(e) =>
                              setDraft((d) => ({
                                ...d,
                                variants: d.variants.map((x) =>
                                  x.id === v.id ? { ...x, costBdt: Math.max(0, Number(e.target.value) || 0) } : x
                                ),
                              }))
                            }
                            className="w-24 px-2 py-1 rounded border border-[#D4D4D4] tabular-nums"
                          />
                        </td>
                        <td className="py-2 px-2.5 text-right tabular-nums font-bold text-[#1A1A1A]">
                          {v.totalAvailable}
                        </td>
                        <td className="py-2 px-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={v.enabled}
                            onChange={(e) =>
                              setDraft((d) => ({
                                ...d,
                                variants: d.variants.map((x) =>
                                  x.id === v.id ? { ...x, enabled: e.target.checked } : x
                                ),
                              }))
                            }
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* SECTION 7B: LIVE GOOGLE SERP PREVIEW & SEO */}
          <section id="sec-7-seo" className="bg-white border border-[#E3E3E3] rounded-xl p-4 sm:p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-2.5">
              <div>
                <h2 className="text-sm font-bold text-[#1A1A1A]">7. Search Engine Listing &amp; Google SERP Preview</h2>
                <p className="text-[11px] text-[#616161]">
                  Live search result snippet preview, meta title/description optimization &amp; URL slug
                </p>
              </div>
              <Globe className="w-4 h-4 text-[#616161]" />
            </div>

            {/* Live SERP Preview Card */}
            <div className="p-4 rounded-xl border border-[#E3E3E3] bg-[#FAFAFA] space-y-1">
              <div className="text-[11px] text-[#202124] font-mono">
                https://{brandMeta.domain} &rsaquo; products &rsaquo; {draft.handle}
              </div>
              <div className="text-base font-medium text-[#1A0DAB] leading-snug">
                {draft.seoTitle || `${draft.title} | ${draft.vendor}`}
              </div>
              <div className="text-xs text-[#4D5156] leading-relaxed">
                {draft.seoDescription ||
                  `${draft.title} crafted by ${draft.vendor} (${draft.metafields.hardwareGrade} · ${draft.metafields.aqlLevel}).`}
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between font-semibold text-[#303030]">
                  <span>Page SEO Title</span>
                  <span
                    className={`tabular-nums text-[11px] ${
                      draft.seoTitle.length > 65 ? 'text-[#B45309]' : 'text-[#616161]'
                    }`}
                  >
                    {draft.seoTitle.length} / 60 chars recommended
                  </span>
                </div>
                <input
                  value={draft.seoTitle}
                  onChange={(e) => setDraft((d) => ({ ...d, seoTitle: e.target.value }))}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] text-[#1A1A1A]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between font-semibold text-[#303030]">
                  <span>Meta Description</span>
                  <span
                    className={`tabular-nums text-[11px] ${
                      draft.seoDescription.length > 160 ? 'text-[#B45309]' : 'text-[#616161]'
                    }`}
                  >
                    {draft.seoDescription.length} / 160 chars recommended
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={draft.seoDescription}
                  onChange={(e) => setDraft((d) => ({ ...d, seoDescription: e.target.value }))}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] text-[#1A1A1A]"
                />
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT RAIL (STATUS, CHANNELS, ORGANIZATION, COLLECTIONS PREVIEW) */}
        <div className="space-y-4 text-xs">
          {/* Status & Multi-Brand Namespace */}
          <div className="bg-white border border-[#E3E3E3] rounded-xl p-4 space-y-3">
            <div className="text-sm font-bold text-[#1A1A1A]">Publishing &amp; Brand Scope</div>

            <label className="block font-semibold text-[#303030]">
              Product Status
              <select
                value={draft.status}
                onChange={(e) => setDraft((d) => ({ ...d, status: e.target.value as ProductStatus }))}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] bg-white font-semibold"
              >
                <option value="Active">Active</option>
                <option value="Draft">Draft</option>
                <option value="Archived">Archived</option>
              </select>
            </label>

            <label className="block font-semibold text-[#303030]">
              Brand Namespace
              <select
                value={draft.brandId}
                onChange={(e) => setDraft((d) => ({ ...d, brandId: e.target.value as ConcreteBrandId }))}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] bg-white font-semibold"
              >
                {BRAND_NAMESPACES.filter((b) => b.id !== 'ALL').map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label} ({b.code})
                  </option>
                ))}
              </select>
            </label>

            <label className="block font-semibold text-[#303030]">
              Operational Wing
              <select
                value={draft.wing}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, wing: e.target.value as CockpitProduct['wing'] }))
                }
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] bg-white font-semibold"
              >
                {PRODUCT_WINGS.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </label>

            <div className="pt-2 border-t border-[#EFEFEF] space-y-1.5">
              <div className="font-semibold text-[#303030]">Sales Channels</div>
              {SALES_CHANNELS.map((ch) => {
                const checked = draft.channels.includes(ch);
                return (
                  <label key={ch} className="flex items-center gap-2 py-0.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setDraft((d) => ({
                          ...d,
                          channels: checked ? d.channels.filter((x) => x !== ch) : [...d.channels, ch],
                        }))
                      }
                    />
                    <span className="font-medium text-[#1A1A1A]">{ch}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Organization & Tags with Autocomplete */}
          <div className="bg-white border border-[#E3E3E3] rounded-xl p-4 space-y-3">
            <div className="text-sm font-bold text-[#1A1A1A]">Product Organization</div>

            <label className="block font-semibold text-[#303030]">
              Category / Type
              <input
                value={draft.category}
                onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
              />
            </label>

            <label className="block font-semibold text-[#303030]">
              Vendor / Atelier
              <input
                value={draft.vendor}
                onChange={(e) => setDraft((d) => ({ ...d, vendor: e.target.value }))}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
              />
            </label>

            <div className="space-y-1.5 relative">
              <div className="font-semibold text-[#303030]">Tags (Autocomplete)</div>
              <div className="flex gap-1.5">
                <input
                  value={tagInput}
                  onFocus={() => setTagSuggestOpen(true)}
                  onChange={(e) => {
                    setTagInput(e.target.value);
                    setTagSuggestOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addTag(tagInput);
                    }
                  }}
                  placeholder="Type tag & press Enter..."
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#D4D4D4]"
                />
                <button
                  type="button"
                  onClick={() => addTag(tagInput)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#1A1A1A] text-white font-semibold cursor-pointer"
                >
                  Add
                </button>
              </div>

              {tagSuggestOpen && tagSuggestions.length > 0 && (
                <div className="border border-[#E3E3E3] rounded-lg bg-white shadow-md p-1 space-y-0.5">
                  <div className="px-2 py-0.5 text-[10px] font-semibold text-[#616161] flex items-center justify-between">
                    <span>Catalog Suggestions</span>
                    <button
                      type="button"
                      onClick={() => setTagSuggestOpen(false)}
                      className="text-[#616161] cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  {tagSuggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => addTag(s)}
                      className="w-full text-left px-2 py-1 rounded hover:bg-[#F5F5F5] text-[11px] font-medium text-[#1A1A1A] cursor-pointer flex items-center justify-between"
                    >
                      <span>{s}</span>
                      <span className="text-[#008060] text-[10px]">+ Add</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-1.5 pt-1">
                {draft.tags.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F1F1F1] border border-[#E3E3E3] text-[11px] text-[#303030]"
                  >
                    {t}
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((d) => ({ ...d, tags: d.tags.filter((x) => x !== t) }))
                      }
                      className="text-[#616161] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Live Collection Membership Preview (Manual + Smart Rules) */}
          <div className="bg-white border border-[#E3E3E3] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-[#1A1A1A]">Collections Membership</div>
              <span className="text-[11px] text-[#616161]">{collections.length} total</span>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {collections.map((col) => {
                const matches = doesProductBelongToCollection(col, draft);
                return (
                  <div
                    key={col.id}
                    className={`p-2.5 rounded-lg border text-[11px] space-y-1 ${
                      matches ? 'border-[#008060] bg-[#F0FDF4]' : 'border-[#E3E3E3] bg-[#FAFAFA]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#1A1A1A]">{col.title}</span>
                      <span className="font-mono text-[10px] text-[#616161]">{col.mode}</span>
                    </div>

                    {col.mode === 'Manual' ? (
                      <label className="flex items-center justify-between cursor-pointer pt-0.5">
                        <span className="text-[#525252]">
                          {matches ? 'Included in manual collection' : 'Not in manual collection'}
                        </span>
                        <input
                          type="checkbox"
                          checked={matches}
                          onChange={(e) => {
                            const include = e.target.checked;
                            setDraft((d) => ({
                              ...d,
                              collectionIds: include
                                ? Array.from(new Set([...d.collectionIds, col.id]))
                                : d.collectionIds.filter((id) => id !== col.id),
                            }));
                            upsertCollection({
                              ...col,
                              manualProductIds: include
                                ? Array.from(new Set([...col.manualProductIds, draft.id]))
                                : col.manualProductIds.filter((id) => id !== draft.id),
                            });
                          }}
                        />
                      </label>
                    ) : (
                      <div className="text-[10px] text-[#525252]">
                        {matches ? '✓ Matches' : '○ Does not match'} ({col.ruleCombinator}):{' '}
                        {col.rules.map((r) => `${r.field} ${r.operator} "${r.value}"`).join(` ${col.ruleCombinator} `)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
