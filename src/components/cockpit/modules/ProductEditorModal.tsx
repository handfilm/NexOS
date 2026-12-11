import React, { useMemo, useState } from 'react';
import {
  X,
  Plus,
  Trash2,
  Copy,
  CheckCircle2,
  AlertTriangle,
  Layers,
  MapPin,
  Image as ImageIcon,
  History,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';
import {
  AdminCollectionItem,
  AdminProductItem,
  MediaFileItem,
  ProductLocationStock,
  ProductVariant,
  STUDIO_IMAGES,
  WAREHOUSE_LOCATIONS,
} from '../adminStateStore';

export interface ProductEditorModalProps {
  product: AdminProductItem;
  isNew: boolean;
  collections: AdminCollectionItem[];
  files: MediaFileItem[];
  onClose: () => void;
  onSave: (product: AdminProductItem, selectedCollectionIds: string[]) => Promise<void> | void;
  onDuplicate: (product: AdminProductItem) => void;
  onOpenAiEnrich?: (product: AdminProductItem) => void;
}

const KNOWN_MEDIA_URLS = new Set<string>(Object.values(STUDIO_IMAGES));
const COMPLIANCE_OPTIONS = ['REACH', 'EUDR', 'BSCI', 'LWG', 'GOTS', 'OEKO-TEX', 'Sedex'];

export const ProductEditorModal: React.FC<ProductEditorModalProps> = ({
  product,
  isNew,
  collections,
  files,
  onClose,
  onSave,
  onDuplicate,
  onOpenAiEnrich,
}) => {
  const [draft, setDraft] = useState<AdminProductItem>(() => ({ ...product }));
  const [tab, setTab] = useState<'core' | 'variants' | 'locations' | 'media' | 'audit'>('core');
  const [selectedCollections, setSelectedCollections] = useState<string[]>(() => {
    if (Array.isArray(product.collectionIds) && product.collectionIds.length > 0) {
      return product.collectionIds;
    }
    return collections.filter((c) => c.productIds.includes(product.id)).map((c) => c.id);
  });
  const [tagsText, setTagsText] = useState(() => (product.tags || []).join(', '));
  const [matrixSizes, setMatrixSizes] = useState('M, L, XL');
  const [matrixColors, setMatrixColors] = useState('Chestnut, Onyx Black');
  const [matrixMaterial, setMatrixMaterial] = useState(
    product.category === 'Apparel' ? '280 GSM Cotton' : 'Full-Grain Leather'
  );
  const [customMediaUrl, setCustomMediaUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const fileUrlSet = useMemo(() => {
    const s = new Set<string>(KNOWN_MEDIA_URLS);
    files.forEach((f) => {
      if (f.url) s.add(f.url);
    });
    return s;
  }, [files]);

  const checkMediaRef = (url: string): { valid: boolean; reason: string } => {
    const trimmed = (url || '').trim();
    if (!trimmed) return { valid: false, reason: 'Empty URL' };
    if (fileUrlSet.has(trimmed)) return { valid: true, reason: 'Verified in Studio / Files' };
    if (trimmed.startsWith('data:image/') || trimmed.startsWith('blob:')) {
      return { valid: true, reason: 'Embedded Local Asset' };
    }
    if (trimmed.startsWith('https://') || trimmed.startsWith('/')) {
      return { valid: true, reason: 'External / Static Path' };
    }
    return { valid: false, reason: 'Unrecognized media reference' };
  };

  const marginPct = useMemo(() => {
    if (!draft.priceBdt || draft.priceBdt <= 0) return 0;
    return Math.round(((draft.priceBdt - (draft.costBdt || 0)) / draft.priceBdt) * 100);
  }, [draft.priceBdt, draft.costBdt]);

  const locEntries = useMemo(() => {
    const map: Record<string, ProductLocationStock> = {};
    for (const loc of WAREHOUSE_LOCATIONS) {
      map[loc] = draft.locationStock?.[loc] || {
        available: loc === draft.location ? draft.available : 0,
        committed: loc === draft.location ? draft.committed : 0,
        incoming: loc === draft.location ? draft.incoming : 0,
      };
    }
    return map;
  }, [draft.locationStock, draft.location, draft.available, draft.committed, draft.incoming]);

  const updateLocationCell = (
    loc: string,
    field: keyof ProductLocationStock,
    value: number
  ) => {
    const nextMap: Record<string, ProductLocationStock> = {
      ...locEntries,
      [loc]: {
        ...locEntries[loc],
        [field]: Math.max(0, Number(value) || 0),
      },
    };
    const vals = Object.values(nextMap);
    const totalAvail = vals.reduce((s, v) => s + v.available, 0);
    const totalComm = vals.reduce((s, v) => s + v.committed, 0);
    const totalInc = vals.reduce((s, v) => s + v.incoming, 0);
    setDraft((prev) => ({
      ...prev,
      locationStock: nextMap,
      available: totalAvail,
      committed: totalComm,
      incoming: totalInc,
      onHand: totalAvail + totalComm,
    }));
  };

  const syncVariantsStockToTotal = (variants: ProductVariant[]) => {
    const sum = variants.reduce((s, v) => s + Math.max(0, Number(v.stock) || 0), 0);
    setDraft((prev) => ({
      ...prev,
      variants,
      available: sum,
      onHand: sum + prev.committed,
    }));
  };

  const handleGenerateMatrix = () => {
    const sizes = matrixSizes
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const colors = matrixColors
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
    if (sizes.length === 0 || colors.length === 0) return;

    const existing = draft.variants || [];
    const generated: ProductVariant[] = [];
    for (const size of sizes) {
      for (const color of colors) {
        const suffix = `${size.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 3)}-${color
          .replace(/[^A-Z0-9]/gi, '')
          .toUpperCase()
          .slice(0, 3)}`;
        const candidateSku = `${draft.sku}-${suffix}`;
        const prevMatch = existing.find((v) => v.sku === candidateSku || (v.size === size && v.color === color));
        generated.push(
          prevMatch || {
            id: `v-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title: `${size} / ${color} / ${matrixMaterial}`,
            size,
            color,
            material: matrixMaterial,
            sku: candidateSku,
            priceBdt: draft.priceBdt,
            compareAtBdt: draft.compareAtBdt,
            costBdt: draft.costBdt,
            stock: 15,
          }
        );
      }
    }
    setDraft((prev) => ({ ...prev, variants: generated }));
  };

  const gallery = useMemo(
    () => Array.from(new Set([draft.image, ...(draft.gallery || [])].filter(Boolean))),
    [draft.image, draft.gallery]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const parsedTags = tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const finalProd: AdminProductItem = {
        ...draft,
        tags: parsedTags,
        collectionIds: selectedCollections,
        gallery,
        locationStock: locEntries,
        onHand: draft.available + draft.committed,
      };
      await onSave(finalProd, selectedCollections);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-4xl max-h-[90vh] bg-white rounded-2xl border border-[#E3E3E3] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#EFEFEF] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={draft.image || STUDIO_IMAGES.wallet}
              alt={draft.title || 'Product'}
              onError={(ev) => {
                (ev.currentTarget as HTMLImageElement).src = STUDIO_IMAGES.wallet;
              }}
              className="w-10 h-10 rounded-lg object-cover border border-[#E3E3E3] shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-[#1A1A1A] truncate">
                  {isNew ? 'Add product' : draft.title || 'Edit product'}
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-[#F1F1F1] text-[10px] font-mono font-semibold text-[#303030]">
                  rev {draft._rev || 1}
                </span>
              </div>
              <div className="text-[11px] text-[#616161] font-mono">
                {draft.sku} · {(draft.variants || []).length} variant(s) · {draft.available} avail
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {!isNew && (
              <button
                type="button"
                onClick={() => onDuplicate(draft)}
                className="shopify-btn-outline px-2.5 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Duplicate</span>
              </button>
            )}
            {onOpenAiEnrich && !isNew && (
              <button
                type="button"
                onClick={() => onOpenAiEnrich(draft)}
                className="shopify-btn-outline px-2.5 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#008060]" />
                <span>AI Enrich</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-[#F1F1F1] cursor-pointer"
              aria-label="Close product editor"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="px-5 py-2 border-b border-[#EFEFEF] bg-[#FAFAFA] flex flex-wrap gap-1.5 shrink-0">
          {(
            [
              { id: 'core', label: 'Core & Atelier', icon: null },
              { id: 'variants', label: `Variants (${(draft.variants || []).length})`, icon: <Layers className="w-3.5 h-3.5" /> },
              { id: 'locations', label: 'Locations Stock', icon: <MapPin className="w-3.5 h-3.5" /> },
              { id: 'media', label: `Media (${gallery.length})`, icon: <ImageIcon className="w-3.5 h-3.5" /> },
              { id: 'audit', label: `Audit (${(draft.auditLog || []).length})`, icon: <History className="w-3.5 h-3.5" /> },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                tab === t.id
                  ? 'bg-[#303030] text-white'
                  : 'bg-white border border-[#E3E3E3] text-[#303030] hover:bg-[#F1F1F1]'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {tab === 'core' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 space-y-3">
                <label className="block font-semibold text-[#303030]">
                  Title
                  <input
                    required
                    value={draft.title}
                    onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                    placeholder="Full-Grain Leather Bi-Fold Wallet"
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                  />
                </label>

                <label className="block font-semibold text-[#303030]">
                  Description
                  <textarea
                    rows={3}
                    value={draft.description || ''}
                    onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                    placeholder="Craftsmanship, hide grade, GSM, finish..."
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                  />
                </label>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <label className="block font-semibold text-[#303030]">
                    Price (৳)
                    <input
                      type="number"
                      min={0}
                      value={draft.priceBdt}
                      onChange={(e) => setDraft({ ...draft, priceBdt: Math.max(0, Number(e.target.value) || 0) })}
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] tabular-nums"
                    />
                  </label>
                  <label className="block font-semibold text-[#303030]">
                    Compare-at (৳)
                    <input
                      type="number"
                      min={0}
                      value={draft.compareAtBdt || 0}
                      onChange={(e) =>
                        setDraft({ ...draft, compareAtBdt: Math.max(0, Number(e.target.value) || 0) || undefined })
                      }
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] tabular-nums"
                    />
                  </label>
                  <label className="block font-semibold text-[#303030]">
                    Cost per item (৳)
                    <input
                      type="number"
                      min={0}
                      value={draft.costBdt}
                      onChange={(e) => setDraft({ ...draft, costBdt: Math.max(0, Number(e.target.value) || 0) })}
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] tabular-nums"
                    />
                  </label>
                  <div className="p-2 rounded-lg bg-[#F7F7F7] border border-[#E3E3E3] flex flex-col justify-center">
                    <span className="text-[10px] text-[#616161] font-medium">Gross Margin</span>
                    <span className="text-sm font-bold text-[#0C5132] tabular-nums">
                      {marginPct}% (৳{Math.max(0, draft.priceBdt - draft.costBdt).toLocaleString()})
                    </span>
                  </div>
                </div>

                {/* Atelier / Export Fields */}
                <div className="p-3.5 rounded-xl bg-[#FAFAFA] border border-[#E3E3E3] space-y-3">
                  <div className="font-bold text-[#1A1A1A] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#008060]" />
                    <span>Atelier &amp; B2B Export Specs</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="block font-semibold text-[#303030]">
                      MOQ (units)
                      <input
                        type="number"
                        min={1}
                        value={draft.atelierNotes?.moq || 50}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            atelierNotes: { ...(draft.atelierNotes || {}), moq: Math.max(1, Number(e.target.value) || 1) },
                          })
                        }
                        className="mt-1 w-full px-3 py-1.5 rounded-lg border border-[#D4D4D4] tabular-nums"
                      />
                    </label>
                    <label className="block font-semibold text-[#303030]">
                      Lead time
                      <input
                        value={draft.atelierNotes?.leadTimeDays || '10-14d'}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            atelierNotes: { ...(draft.atelierNotes || {}), leadTimeDays: e.target.value },
                          })
                        }
                        className="mt-1 w-full px-3 py-1.5 rounded-lg border border-[#D4D4D4]"
                      />
                    </label>
                    <label className="block font-semibold text-[#303030]">
                      HS Code
                      <input
                        value={draft.atelierNotes?.hsCode || '4202.31.00'}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            atelierNotes: { ...(draft.atelierNotes || {}), hsCode: e.target.value },
                          })
                        }
                        className="mt-1 w-full px-3 py-1.5 rounded-lg border border-[#D4D4D4] font-mono"
                      />
                    </label>
                  </div>
                  <div>
                    <div className="font-semibold text-[#303030] mb-1.5">Export compliance badges</div>
                    <div className="flex flex-wrap gap-1.5">
                      {COMPLIANCE_OPTIONS.map((tag) => {
                        const active = (draft.atelierNotes?.complianceTags || []).includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => {
                              const cur = draft.atelierNotes?.complianceTags || [];
                              const next = active ? cur.filter((x) => x !== tag) : [...cur, tag];
                              setDraft({
                                ...draft,
                                atelierNotes: { ...(draft.atelierNotes || {}), complianceTags: next },
                              });
                            }}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                              active ? 'bg-[#303030] text-white' : 'bg-white border border-[#D4D4D4] text-[#616161]'
                            }`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Status, Organization, Collections */}
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl border border-[#E3E3E3] space-y-3">
                  <label className="block font-semibold text-[#303030]">
                    Status
                    <select
                      value={draft.status}
                      onChange={(e) => setDraft({ ...draft, status: e.target.value as any })}
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                    >
                      <option value="Active">Active</option>
                      <option value="Draft">Draft</option>
                      <option value="Archived">Archived</option>
                    </select>
                  </label>
                  <label className="block font-semibold text-[#303030]">
                    SKU
                    <input
                      required
                      value={draft.sku}
                      onChange={(e) => setDraft({ ...draft, sku: e.target.value })}
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4] font-mono"
                    />
                  </label>
                  <label className="block font-semibold text-[#303030]">
                    Category
                    <input
                      value={draft.category}
                      onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                    />
                  </label>
                  <label className="block font-semibold text-[#303030]">
                    Vendor / Brand
                    <input
                      value={draft.vendor}
                      onChange={(e) => setDraft({ ...draft, vendor: e.target.value })}
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                    />
                  </label>
                  <label className="block font-semibold text-[#303030]">
                    Tags (comma separated)
                    <input
                      value={tagsText}
                      onChange={(e) => setTagsText(e.target.value)}
                      placeholder="Men, Aniline, Best Seller"
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-[#D4D4D4]"
                    />
                  </label>
                </div>

                <div className="p-3.5 rounded-xl border border-[#E3E3E3] space-y-2">
                  <div className="font-bold text-[#1A1A1A]">Collections</div>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {collections.map((c) => (
                      <label key={c.id} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedCollections.includes(c.id)}
                          onChange={() =>
                            setSelectedCollections((prev) =>
                              prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                            )
                          }
                        />
                        <span className="truncate">{c.title}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'variants' && (
            <div className="space-y-4">
              {/* Matrix Generator */}
              <div className="p-3.5 rounded-xl bg-[#FAFAFA] border border-[#E3E3E3] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-[#1A1A1A]">Multi-Variant Matrix Generator</div>
                    <div className="text-[11px] text-[#616161]">
                      Generate Size × Color × Material/Hardware variants with individual SKUs &amp; margins
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => syncVariantsStockToTotal(draft.variants || [])}
                      className="shopify-btn-outline px-3 py-1.5 text-xs cursor-pointer"
                    >
                      Sync sum to Available
                    </button>
                    <button
                      type="button"
                      onClick={handleGenerateMatrix}
                      className="shopify-btn-secondary px-3 py-1.5 text-xs cursor-pointer"
                    >
                      Generate Matrix
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <label className="block font-semibold">
                    Sizes (comma separated)
                    <input
                      value={matrixSizes}
                      onChange={(e) => setMatrixSizes(e.target.value)}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4D4D4]"
                    />
                  </label>
                  <label className="block font-semibold">
                    Colors (comma separated)
                    <input
                      value={matrixColors}
                      onChange={(e) => setMatrixColors(e.target.value)}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4D4D4]"
                    />
                  </label>
                  <label className="block font-semibold">
                    Material / Hardware
                    <input
                      value={matrixMaterial}
                      onChange={(e) => setMatrixMaterial(e.target.value)}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#D4D4D4]"
                    />
                  </label>
                </div>
              </div>

              <div className="flex justify-between items-center">
                <span className="font-bold text-[#1A1A1A]">Active Variants ({(draft.variants || []).length})</span>
                <button
                  type="button"
                  onClick={() => {
                    const nextVar: ProductVariant = {
                      id: `v-${Date.now()}`,
                      title: 'Custom Variant',
                      size: 'Standard',
                      color: 'Tan',
                      material: matrixMaterial,
                      sku: `${draft.sku}-V${(draft.variants || []).length + 1}`,
                      priceBdt: draft.priceBdt,
                      compareAtBdt: draft.compareAtBdt,
                      costBdt: draft.costBdt,
                      stock: 10,
                    };
                    setDraft((p) => ({ ...p, variants: [...(p.variants || []), nextVar] }));
                  }}
                  className="shopify-btn-outline px-3 py-1 text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add variant row</span>
                </button>
              </div>

              <div className="overflow-x-auto border border-[#E3E3E3] rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F7F7F7] border-b border-[#E3E3E3] text-[#616161]">
                      <th className="p-2.5">Size</th>
                      <th className="p-2.5">Color</th>
                      <th className="p-2.5">Material</th>
                      <th className="p-2.5">SKU</th>
                      <th className="p-2.5 text-right">Price (৳)</th>
                      <th className="p-2.5 text-right">Compare (৳)</th>
                      <th className="p-2.5 text-right">Cost (৳)</th>
                      <th className="p-2.5 text-right">Stock</th>
                      <th className="p-2.5"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFEF]">
                    {(draft.variants || []).map((v) => {
                      const patchVar = (patch: Partial<ProductVariant>) => {
                        setDraft((prev) => ({
                          ...prev,
                          variants: (prev.variants || []).map((x) => {
                            if (x.id !== v.id) return x;
                            const next = { ...x, ...patch };
                            next.title = `${next.size} / ${next.color} / ${next.material}`;
                            return next;
                          }),
                        }));
                      };
                      return (
                        <tr key={v.id}>
                          <td className="p-2">
                            <input
                              value={v.size}
                              onChange={(e) => patchVar({ size: e.target.value })}
                              className="w-16 px-2 py-1 rounded border border-[#D4D4D4]"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              value={v.color}
                              onChange={(e) => patchVar({ color: e.target.value })}
                              className="w-24 px-2 py-1 rounded border border-[#D4D4D4]"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              value={v.material}
                              onChange={(e) => patchVar({ material: e.target.value })}
                              className="w-28 px-2 py-1 rounded border border-[#D4D4D4]"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              value={v.sku}
                              onChange={(e) => patchVar({ sku: e.target.value })}
                              className="w-28 px-2 py-1 rounded border border-[#D4D4D4] font-mono"
                            />
                          </td>
                          <td className="p-2 text-right">
                            <input
                              type="number"
                              min={0}
                              value={v.priceBdt}
                              onChange={(e) => patchVar({ priceBdt: Math.max(0, Number(e.target.value) || 0) })}
                              className="w-20 px-2 py-1 rounded border border-[#D4D4D4] text-right tabular-nums"
                            />
                          </td>
                          <td className="p-2 text-right">
                            <input
                              type="number"
                              min={0}
                              value={v.compareAtBdt || 0}
                              onChange={(e) =>
                                patchVar({ compareAtBdt: Math.max(0, Number(e.target.value) || 0) || undefined })
                              }
                              className="w-20 px-2 py-1 rounded border border-[#D4D4D4] text-right tabular-nums"
                            />
                          </td>
                          <td className="p-2 text-right">
                            <input
                              type="number"
                              min={0}
                              value={v.costBdt}
                              onChange={(e) => patchVar({ costBdt: Math.max(0, Number(e.target.value) || 0) })}
                              className="w-20 px-2 py-1 rounded border border-[#D4D4D4] text-right tabular-nums"
                            />
                          </td>
                          <td className="p-2 text-right">
                            <input
                              type="number"
                              min={0}
                              value={v.stock}
                              onChange={(e) => patchVar({ stock: Math.max(0, Number(e.target.value) || 0) })}
                              className="w-16 px-2 py-1 rounded border border-[#D4D4D4] text-right tabular-nums"
                            />
                          </td>
                          <td className="p-2 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((p) => ({
                                  ...p,
                                  variants: (p.variants || []).filter((x) => x.id !== v.id),
                                }))
                              }
                              className="p-1 text-[#8A8A8A] hover:text-[#8E1F0B] cursor-pointer"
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
          )}

          {tab === 'locations' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-[#F7F7F7] border border-[#E3E3E3]">
                  <div className="text-[11px] text-[#616161]">Total Available</div>
                  <div className="text-lg font-bold text-[#1A1A1A] tabular-nums">{draft.available}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#F7F7F7] border border-[#E3E3E3]">
                  <div className="text-[11px] text-[#616161]">Total Committed</div>
                  <div className="text-lg font-bold text-[#1A1A1A] tabular-nums">{draft.committed}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#F7F7F7] border border-[#E3E3E3]">
                  <div className="text-[11px] text-[#616161]">Total On-Hand</div>
                  <div className="text-lg font-bold text-[#0C5132] tabular-nums">{draft.available + draft.committed}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#F7F7F7] border border-[#E3E3E3]">
                  <div className="text-[11px] text-[#616161]">Total Incoming</div>
                  <div className="text-lg font-bold text-[#00527C] tabular-nums">{draft.incoming}</div>
                </div>
              </div>

              <label className="block font-semibold text-[#303030]">
                Primary fulfillment warehouse
                <select
                  value={draft.location}
                  onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                  className="mt-1 w-full max-w-sm px-3 py-2 rounded-lg border border-[#D4D4D4]"
                >
                  {WAREHOUSE_LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </label>

              <div className="overflow-x-auto border border-[#E3E3E3] rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F7F7F7] border-b border-[#E3E3E3] text-[#616161]">
                      <th className="p-3">Warehouse / Vault Location</th>
                      <th className="p-3 text-right">Available</th>
                      <th className="p-3 text-right">Committed</th>
                      <th className="p-3 text-right">Incoming</th>
                      <th className="p-3 text-right">On-Hand</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEFEF]">
                    {WAREHOUSE_LOCATIONS.map((loc) => {
                      const row = locEntries[loc];
                      return (
                        <tr key={loc}>
                          <td className="p-3 font-semibold text-[#1A1A1A]">
                            {loc}
                            {draft.location === loc && (
                              <span className="ml-2 px-2 py-0.5 rounded-full bg-[#CDFEE1] text-[#0C5132] text-[10px]">
                                Primary
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-right">
                            <input
                              type="number"
                              min={0}
                              value={row.available}
                              onChange={(e) => updateLocationCell(loc, 'available', Number(e.target.value))}
                              className="w-20 px-2 py-1 rounded border border-[#D4D4D4] text-right tabular-nums"
                            />
                          </td>
                          <td className="p-3 text-right">
                            <input
                              type="number"
                              min={0}
                              value={row.committed}
                              onChange={(e) => updateLocationCell(loc, 'committed', Number(e.target.value))}
                              className="w-20 px-2 py-1 rounded border border-[#D4D4D4] text-right tabular-nums"
                            />
                          </td>
                          <td className="p-3 text-right">
                            <input
                              type="number"
                              min={0}
                              value={row.incoming}
                              onChange={(e) => updateLocationCell(loc, 'incoming', Number(e.target.value))}
                              className="w-20 px-2 py-1 rounded border border-[#D4D4D4] text-right tabular-nums"
                            />
                          </td>
                          <td className="p-3 text-right font-bold tabular-nums">
                            {row.available + row.committed}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'media' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[#FAFAFA] border border-[#E3E3E3] space-y-2.5">
                <div className="font-bold text-[#1A1A1A]">Add from Studio Assets or External URL</div>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={draft.image}
                    onChange={(e) => {
                      const url = e.target.value;
                      setDraft((prev) => ({
                        ...prev,
                        image: url,
                        gallery: Array.from(new Set([url, ...(prev.gallery || [])])),
                      }));
                    }}
                    className="px-3 py-2 rounded-lg border border-[#D4D4D4] bg-white"
                  >
                    <option value={STUDIO_IMAGES.wallet}>Studio: Aniline Leather Wallet</option>
                    <option value={STUDIO_IMAGES.belt}>Studio: Brushed Brass Belt</option>
                    <option value={STUDIO_IMAGES.tee}>Studio: RAWx 280 GSM Tee</option>
                    <option value={STUDIO_IMAGES.folio}>Studio: Cognac Passport Folio</option>
                    <option value={STUDIO_IMAGES.heroBanner}>Studio: Atelier Showroom</option>
                    {files.map((f) => (
                      <option key={f.id} value={f.url}>
                        File: {f.name}
                      </option>
                    ))}
                  </select>
                  <div className="flex-1 min-w-[220px] flex gap-1.5">
                    <input
                      value={customMediaUrl}
                      onChange={(e) => setCustomMediaUrl(e.target.value)}
                      placeholder="Paste image URL or /src/assets/..."
                      className="flex-1 px-3 py-2 rounded-lg border border-[#D4D4D4]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const u = customMediaUrl.trim();
                        if (!u) return;
                        setDraft((prev) => ({
                          ...prev,
                          image: prev.image || u,
                          gallery: Array.from(new Set([...(prev.gallery || [prev.image]), u].filter(Boolean))),
                        }));
                        setCustomMediaUrl('');
                      }}
                      className="shopify-btn-secondary px-3 py-2 text-xs cursor-pointer"
                    >
                      Add to gallery
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {gallery.map((url, idx) => {
                  const status = checkMediaRef(url);
                  const isPrimary = draft.image === url;
                  return (
                    <div key={`${url}-${idx}`} className="border border-[#E3E3E3] rounded-xl overflow-hidden bg-white">
                      <div className="aspect-[4/3] bg-[#F7F7F7] relative">
                        <img
                          src={url}
                          alt={`Gallery ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          onError={(ev) => {
                            (ev.currentTarget as HTMLImageElement).src = STUDIO_IMAGES.wallet;
                          }}
                          className="w-full h-full object-cover"
                        />
                        {isPrimary && (
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#303030] text-white text-[10px] font-semibold">
                            Primary
                          </span>
                        )}
                      </div>
                      <div className="p-2.5 space-y-2">
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              status.valid ? 'bg-[#CDFEE1] text-[#0C5132]' : 'bg-[#FFF1E3] text-[#5E4200]'
                            }`}
                          >
                            {status.valid ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                            {status.reason}
                          </span>
                        </div>
                        <div className="text-[10px] font-mono text-[#616161] truncate">{url}</div>
                        <div className="flex items-center gap-1.5 pt-1">
                          {!isPrimary && (
                            <button
                              type="button"
                              onClick={() => setDraft((prev) => ({ ...prev, image: url }))}
                              className="flex-1 py-1 rounded-lg border border-[#D4D4D4] text-[11px] font-semibold cursor-pointer hover:bg-[#F7F7F7]"
                            >
                              Set primary
                            </button>
                          )}
                          {!status.valid && (
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  image: prev.image === url ? STUDIO_IMAGES.wallet : prev.image,
                                  gallery: gallery.map((g) => (g === url ? STUDIO_IMAGES.wallet : g)),
                                }))
                              }
                              className="flex-1 py-1 rounded-lg bg-[#FFF1E3] text-[#5E4200] text-[11px] font-semibold cursor-pointer"
                            >
                              Repair ref
                            </button>
                          )}
                          {gallery.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                const nextGal = gallery.filter((g) => g !== url);
                                setDraft((prev) => ({
                                  ...prev,
                                  image: prev.image === url ? nextGal[0] || STUDIO_IMAGES.wallet : prev.image,
                                  gallery: nextGal,
                                }));
                              }}
                              className="p-1.5 rounded-lg border border-[#D4D4D4] text-[#8E1F0B] hover:bg-[#FEE8E8] cursor-pointer"
                              aria-label="Remove image"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'audit' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-bold text-[#1A1A1A]">Non-Destructive Revision History</div>
                  <div className="text-[11px] text-[#616161]">
                    Current optimistic revision: <strong className="font-mono">rev {draft._rev || 1}</strong> · Last updated{' '}
                    {draft.updatedAt ? new Date(draft.updatedAt).toLocaleString() : 'Just now'}
                  </div>
                </div>
              </div>
              <div className="divide-y divide-[#EFEFEF] border border-[#E3E3E3] rounded-xl overflow-hidden">
                {(draft.auditLog || []).length === 0 ? (
                  <div className="p-6 text-center text-[#616161]">No recorded audit mutations yet.</div>
                ) : (
                  (draft.auditLog || []).map((entry) => (
                    <div key={entry.id} className="p-3 bg-white space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-full bg-[#EFEFEF] text-[10px] font-bold text-[#303030]">
                            {entry.action}
                          </span>
                          <span className="font-semibold text-[#1A1A1A]">{entry.fieldSummary}</span>
                        </div>
                        <span className="text-[10px] font-mono text-[#616161]">
                          rev {entry.prevRev}→{entry.newRev} · {entry.hash}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#616161]">
                        {entry.actor} · {new Date(entry.timestamp).toLocaleString()}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#EFEFEF] flex items-center justify-between gap-2 bg-[#FAFAFA] shrink-0">
          <span className="text-[11px] text-[#616161]">
            Optimistic guard: saving advances rev {draft._rev || 1} → {(draft._rev || 1) + 1}
          </span>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="shopify-btn-secondary px-4 py-2 text-xs cursor-pointer">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="shopify-btn-primary px-4 py-2 text-xs cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save product'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
