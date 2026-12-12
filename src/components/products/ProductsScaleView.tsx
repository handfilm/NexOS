import React, { useMemo, useState } from 'react';
import {
  Download,
  Eye,
  Layers,
  LayoutGrid,
  List,
  Minus,
  Plus,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { MEDIA_POOL } from '../../data/mockStoreData';
import {
  addScaleProduct,
  adjustScaleProductStock,
  exportScaleEntity,
  useScaleEnterprise,
} from '../../engine/scaleDataStore';
import { useBuilderStore } from '../../store/builderStore';
import { ScaleProduct, ScaleProductCollection } from '../../types/scaleEnterprise';
import { BulkCsvImportModal } from '../sync/BulkCsvImportModal';

const COLLECTIONS: ('All' | ScaleProductCollection)[] = [
  'All',
  'RAWx — Hide & Steel',
  'Vegetable-Tanned Bags',
  'Heavyweight Apparel',
];

export const ProductsScaleView: React.FC = () => {
  const { state, dispatch } = useBuilderStore();
  const scale = useScaleEnterprise();
  const bn = state.locale === 'bn';

  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [collectionFilter, setCollectionFilter] = useState<'All' | ScaleProductCollection>('All');
  const [query, setQuery] = useState('');
  const [previewProd, setPreviewProd] = useState<ScaleProduct | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);

  const [newSku, setNewSku] = useState('RX-HS-99');
  const [newTitle, setNewTitle] = useState('');
  const [newCollection, setNewCollection] = useState<ScaleProductCollection>('RAWx — Hide & Steel');
  const [newGsm, setNewGsm] = useState('3.2 mm');
  const [newHardware, setNewHardware] = useState('316L Stainless Steel');
  const [newPriceBdt, setNewPriceBdt] = useState(3600);
  const [newStock, setNewStock] = useState(45);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scale.products.filter((p) => {
      if (state.activeBranch !== 'ALL' && p.branchId !== state.activeBranch) return false;
      if (collectionFilter !== 'All' && p.collection !== collectionFilter) return false;
      if (q) {
        const line = `${p.sku} ${p.title} ${p.gsmOrMm} ${p.hardwareGrade} ${p.collection}`.toLowerCase();
        if (!line.includes(q)) return false;
      }
      return true;
    });
  }, [scale.products, state.activeBranch, collectionFilter, query]);

  const handleAddSku = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSku.trim() || !newTitle.trim()) return;
    addScaleProduct({
      sku: newSku.trim().toUpperCase(),
      title: newTitle.trim(),
      collection: newCollection,
      category:
        newCollection === 'Vegetable-Tanned Bags'
          ? 'Travel & Carry'
          : newCollection === 'Heavyweight Apparel'
            ? 'Heavyweight Apparel'
            : 'Hardware & Belts',
      brandMark: newCollection === 'Vegetable-Tanned Bags' ? 'HANDS & HEAD' : 'RAWx',
      branchId: 'BD_D2C',
      specLabel: `${newGsm} · ${newHardware}`,
      gsmOrMm: newGsm,
      hardwareGrade: newHardware,
      moq: 40,
      leadTimeDays: 16,
      priceBdt: Number(newPriceBdt) || 3200,
      fobUsd: Number(((Number(newPriceBdt) || 3200) / 220).toFixed(2)),
      stock: Number(newStock) || 40,
      supplierId: 'SUP-0001',
      mediaUrl: MEDIA_POOL[0].url,
    });
    setAddModalOpen(false);
    setNewTitle('');
    dispatch({
      type: 'SET_TOAST',
      payload: `Added SKU ${newSku.trim().toUpperCase()} to IndexedDB`,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white">
            {bn ? 'পণ্য ক্যাটালগ ও SKU' : 'Products & Material Catalog'}{' '}
            <span className="font-mono text-[#facc15] tabular-nums">
              ({scale.stats.productsCount})
            </span>
          </h1>
          <div className="text-xs font-mono text-zinc-400 mt-0.5 tabular-nums">
            RAWx — Hide &amp; Steel · Veg-Tan Bags · 220–450 GSM Apparel
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 px-3 h-9 rounded-md bg-[#09090e] border border-white/15">
            <Search className="w-3.5 h-3.5 text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={bn ? 'SKU, GSM বা নাম খুঁজুন...' : 'Search SKU, GSM, 316L...'}
              className="bg-transparent text-xs text-white placeholder:text-zinc-500 outline-none w-44"
            />
          </div>

          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="h-9 px-3 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/15 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-[#facc15]" />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={() => exportScaleEntity('products', 'csv')}
            className="h-9 px-2.5 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/15 text-xs font-mono text-[#10b981] inline-flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
          </button>

          <div className="inline-flex p-0.5 rounded-md border border-white/15 bg-[#09090e]">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`p-1.5 rounded cursor-pointer ${viewMode === 'table' ? 'bg-[#e11d48] text-white' : 'text-zinc-400'}`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`p-1.5 rounded cursor-pointer ${viewMode === 'grid' ? 'bg-[#e11d48] text-white' : 'text-zinc-400'}`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="h-9 px-3.5 rounded-md bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add SKU</span>
          </button>
        </div>
      </div>

      {/* Collection Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {COLLECTIONS.map((col) => (
          <button
            key={col}
            type="button"
            onClick={() => setCollectionFilter(col)}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              collectionFilter === col
                ? 'bg-[#e11d48] text-white'
                : 'bg-[#09090e] border border-white/10 text-zinc-300 hover:text-white'
            }`}
          >
            {col}
          </button>
        ))}
      </div>

      {viewMode === 'table' ? (
        <div className="rounded-lg border border-white/10 bg-[#09090e] overflow-hidden">
          <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-[#050507] border-b border-white/10">
                <tr className="text-[11px] font-mono text-zinc-400">
                  <th className="py-2.5 px-4">Product</th>
                  <th className="py-2.5 px-3">SKU</th>
                  <th className="py-2.5 px-3">GSM / Hide</th>
                  <th className="py-2.5 px-3">Hardware</th>
                  <th className="py-2.5 px-3">Supplier</th>
                  <th className="py-2.5 px-3 text-right">D2C / FOB</th>
                  <th className="py-2.5 px-3 text-right">Stock</th>
                  <th className="py-2.5 px-4 text-right">Quick</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-xs">
                {filtered.map((p) => (
                  <tr key={p.id} className="group hover:bg-[#101018] transition-colors">
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={p.mediaUrl}
                          alt={p.title}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded object-cover shrink-0 bg-black"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate max-w-[260px]">
                            {p.title}
                          </div>
                          <div className="text-[11px] font-mono text-zinc-500">
                            {p.collection}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-zinc-200 whitespace-nowrap">{p.sku}</td>
                    <td className="py-2.5 px-3 font-mono font-bold text-[#facc15] whitespace-nowrap">
                      {p.gsmOrMm}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-zinc-300 whitespace-nowrap">
                      {p.hardwareGrade}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-zinc-400 whitespace-nowrap">
                      {p.supplierId}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-white whitespace-nowrap">
                      ৳{p.priceBdt.toLocaleString()} / ${p.fobUsd.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      <span className={p.stock <= 20 ? 'text-[#e11d48] font-bold' : 'text-white'}>
                        {p.stock}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => adjustScaleProductStock(p.id, -5)}
                          aria-label="Decrement stock"
                          className="w-6 h-6 rounded border border-white/15 flex items-center justify-center text-zinc-300 cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustScaleProductStock(p.id, 10)}
                          aria-label="Increment stock"
                          className="w-6 h-6 rounded border border-white/15 flex items-center justify-center text-zinc-300 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            dispatch({
                              type: 'BIND_SKU_TO_TEMPLATE',
                              payload: { sku: p.sku, title: p.title },
                            })
                          }
                          title="Bind SKU to Active Section"
                          aria-label="Bind SKU"
                          className="w-6 h-6 rounded border border-[#facc15]/40 text-[#facc15] hover:bg-[#facc15] hover:text-[#050507] flex items-center justify-center cursor-pointer"
                        >
                          <Layers className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewProd(p)}
                          aria-label="Preview product"
                          className="w-6 h-6 rounded bg-[#e11d48] text-white flex items-center justify-center cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filtered.map((p) => (
            <div
              key={p.id}
              onClick={() => setPreviewProd(p)}
              className="group rounded-lg border border-white/10 bg-[#09090e] overflow-hidden cursor-pointer hover:border-[#e11d48]/60 transition-all"
            >
              <div className="relative aspect-[4/3] bg-black overflow-hidden">
                <img
                  src={p.mediaUrl}
                  alt={p.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-[11px] font-mono text-white">
                  <span>{p.sku}</span>
                  <span className="text-[#facc15] font-bold">{p.gsmOrMm}</span>
                </div>
              </div>
              <div className="p-3 space-y-1">
                <div className="text-xs font-bold text-white truncate">{p.title}</div>
                <div className="text-[11px] font-mono text-zinc-400 truncate">{p.specLabel}</div>
                <div className="flex items-center justify-between pt-1 text-xs font-mono tabular-nums">
                  <span className="text-white font-bold">৳{p.priceBdt.toLocaleString()}</span>
                  <span className={p.stock <= 20 ? 'text-[#e11d48] font-bold' : 'text-zinc-300'}>
                    {p.stock} pcs
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {previewProd && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setPreviewProd(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#0C0C10] border border-white/15 rounded-xl overflow-hidden text-white shadow-2xl"
          >
            <div className="relative h-56 bg-black">
              <img
                src={previewProd.mediaUrl}
                alt={previewProd.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setPreviewProd(null)}
                aria-label="Close preview"
                className="absolute top-3 right-3 w-8 h-8 rounded bg-black/80 border border-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#facc15]">
                <span>{previewProd.collection} · {previewProd.sku}</span>
                <span>{previewProd.gsmOrMm}</span>
              </div>
              <h3 className="text-lg font-bold">{previewProd.title}</h3>
              <div className="text-xs text-zinc-400">{previewProd.specLabel}</div>
              <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/10 text-xs font-mono tabular-nums">
                <div>
                  <div className="text-zinc-500">D2C Price</div>
                  <div className="font-bold mt-0.5">৳{previewProd.priceBdt.toLocaleString()}</div>
                </div>
                <div>
                  <div className="text-zinc-500">FOB Export</div>
                  <div className="font-bold mt-0.5">${previewProd.fobUsd.toFixed(2)}</div>
                </div>
                <div>
                  <div className="text-zinc-500">Supplier</div>
                  <div className="font-bold mt-0.5">{previewProd.supplierId}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  dispatch({
                    type: 'BIND_SKU_TO_TEMPLATE',
                    payload: { sku: previewProd.sku, title: previewProd.title },
                  });
                  setPreviewProd(null);
                }}
                className="w-full py-2 rounded bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Bind SKU to Active Section</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {addModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setAddModalOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAddSku}
            className="w-full max-w-md rounded-xl bg-[#09090e] border border-white/15 p-5 space-y-3 text-white shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="text-sm font-bold">Add Catalog SKU</div>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 text-xs">
              <input
                type="text"
                required
                value={newSku}
                onChange={(e) => setNewSku(e.target.value)}
                placeholder="SKU Code (e.g. RX-HS-16)"
                className="h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none font-mono"
              />
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Product Title"
                className="h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none"
              />
              <select
                value={newCollection}
                onChange={(e) => setNewCollection(e.target.value as ScaleProductCollection)}
                className="h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none"
              >
                <option value="RAWx — Hide & Steel">RAWx — Hide &amp; Steel</option>
                <option value="Vegetable-Tanned Bags">Vegetable-Tanned Bags</option>
                <option value="Heavyweight Apparel">Heavyweight Apparel</option>
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newGsm}
                  onChange={(e) => setNewGsm(e.target.value)}
                  placeholder="GSM / mm"
                  className="h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none font-mono"
                />
                <input
                  type="text"
                  value={newHardware}
                  onChange={(e) => setNewHardware(e.target.value)}
                  placeholder="Hardware Grade"
                  className="h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={newPriceBdt}
                  onChange={(e) => setNewPriceBdt(Number(e.target.value))}
                  placeholder="D2C BDT"
                  className="h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none font-mono"
                />
                <input
                  type="number"
                  value={newStock}
                  onChange={(e) => setNewStock(Number(e.target.value))}
                  placeholder="Initial Stock"
                  className="h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none font-mono"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="h-8 px-3 rounded bg-[#101018] border border-white/15 text-xs text-zinc-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-8 px-4 rounded bg-[#e11d48] text-white text-xs font-bold cursor-pointer"
              >
                Save SKU
              </button>
            </div>
          </form>
        </div>
      )}

      <BulkCsvImportModal
        open={importOpen}
        defaultEntity="products"
        onClose={() => setImportOpen(false)}
      />
    </div>
  );
};
