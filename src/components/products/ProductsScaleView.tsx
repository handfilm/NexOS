import React, { useMemo, useState } from 'react';
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Columns,
  Download,
  Eye,
  History,
  Layers,
  LayoutGrid,
  List,
  Minus,
  Package,
  Plus,
  RotateCcw,
  Save,
  Search,
  Upload,
  X,
} from 'lucide-react';
import {
  addVaultProduct,
  adjustVaultProductStock,
  archiveVaultProduct,
  exportVaultEntity,
  restoreVaultProduct,
  updateVaultProduct,
  useRealDataVault,
} from '../../engine/realDataVault';
import { useBuilderStore } from '../../store/builderStore';
import { IngestionPipelineTab, ScaleProduct, ScaleProductCollection } from '../../types/scaleEnterprise';
import { CollectionsView } from '../cms/CollectionsView';
import { MultiBranchInventoryView } from '../cms/MultiBranchInventoryView';
import { RevisionsDrawer } from '../cms/RevisionsDrawer';
import { BulkCsvImportModal } from '../sync/BulkCsvImportModal';
import { RealDataEmptyBanner } from '../sync/RealDataEmptyBanner';

export const ProductsScaleView: React.FC = () => {
  const { state, dispatch } = useBuilderStore();
  const vault = useRealDataVault();
  const bn = state.locale === 'bn';

  const [cmsSubTab, setCmsSubTab] = useState<'products' | 'collections' | 'branch_stock'>('products');
  const [archivedMode, setArchivedMode] = useState<'active' | 'archived'>('active');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [collectionFilter, setCollectionFilter] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [showCustomCols, setShowCustomCols] = useState(true);
  const [previewProd, setPreviewProd] = useState<ScaleProduct | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPrice, setEditPrice] = useState(0);
  const [editTags, setEditTags] = useState('');
  const [revTarget, setRevTarget] = useState<{ id: string; title: string } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importPipeline, setImportPipeline] = useState<IngestionPipelineTab>('dropzone');
  const [addModalOpen, setAddModalOpen] = useState(false);

  const [newSku, setNewSku] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newCollection, setNewCollection] = useState<ScaleProductCollection>('Leather Goods');
  const [newGsm, setNewGsm] = useState('');
  const [newHardware, setNewHardware] = useState('');
  const [newPriceBdt, setNewPriceBdt] = useState(0);
  const [newStock, setNewStock] = useState(0);

  const openProductDrawer = (p: ScaleProduct) => {
    setPreviewProd(p);
    setEditTitle(p.title);
    setEditPrice(p.priceBdt);
    setEditTags((p.tags || []).join(', '));
  };

  const customCols = vault.customColumns.products || [];
  const visibleCustomCols = showCustomCols ? customCols : [];

  const collections = useMemo(() => {
    const s = new Set<string>();
    vault.products.forEach((p) => {
      if (p.collection) s.add(p.collection);
    });
    return ['All', ...Array.from(s)];
  }, [vault.products]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return vault.products.filter((p) => {
      if (archivedMode === 'active' && p.archived) return false;
      if (archivedMode === 'archived' && !p.archived) return false;
      if (state.activeBranch !== 'ALL' && p.branchId !== state.activeBranch) return false;
      if (collectionFilter !== 'All' && p.collection !== collectionFilter) return false;
      if (q) {
        const extra = p.customFields ? Object.values(p.customFields).join(' ') : '';
        const line = `${p.sku} ${p.title} ${p.gsmOrMm || ''} ${p.hardwareGrade || ''} ${p.collection} ${p.brandMark} ${(p.tags || []).join(' ')} ${extra}`.toLowerCase();
        if (!line.includes(q)) return false;
      }
      return true;
    });
  }, [vault.products, archivedMode, state.activeBranch, collectionFilter, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageItems = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page, pageSize]
  );

  const openPipeline = (pipe: IngestionPipelineTab) => {
    setImportPipeline(pipe);
    setImportOpen(true);
  };

  const handleAddSku = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSku.trim() || !newTitle.trim()) return;
    addVaultProduct({
      sku: newSku.trim().toUpperCase(),
      title: newTitle.trim(),
      collection: newCollection,
      category: newCollection,
      brandMark: 'HANDS & HEAD',
      branchId: 'BD_D2C',
      specLabel: newGsm || newHardware ? [newGsm, newHardware].filter(Boolean).join(' · ') : null,
      gsmOrMm: newGsm.trim() || null,
      hardwareGrade: newHardware.trim() || null,
      moq: null,
      leadTimeDays: null,
      priceBdt: Number(newPriceBdt) || 0,
      fobUsd: null,
      stock: Number(newStock) || 0,
      supplierId: null,
      mediaUrl: null,
    });
    setAddModalOpen(false);
    setNewSku('');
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
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <span className="hh-status-dot bg-[#facc15]" aria-hidden="true" />
            <span>
              {bn ? 'পণ্য ক্যাটালগ ও SKU' : 'Products & Material Catalog'}{' '}
              <span className="font-mono text-[#facc15] tabular-nums">
                ({vault.stats.productsCount.toLocaleString()})
              </span>
            </span>
          </h1>
          <div className="text-xs font-mono text-zinc-400 mt-0.5 tabular-nums">
            Codebase Product Catalog · {filtered.length.toLocaleString()} SKUs matched
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 px-3 h-9 rounded-md bg-[#09090e] border border-white/15">
            <Search className="w-3.5 h-3.5 text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder={bn ? 'SKU, নাম বা টাইপ খুঁজুন...' : 'Search SKU, title, type...'}
              className="bg-transparent text-xs text-white placeholder:text-zinc-500 outline-none w-44"
            />
          </div>

          {customCols.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCustomCols((v) => !v)}
              className={`h-9 px-3 rounded-md border text-xs font-mono inline-flex items-center gap-1.5 cursor-pointer ${
                showCustomCols
                  ? 'bg-[#101018] border-[#facc15]/50 text-[#facc15]'
                  : 'bg-[#09090e] border-white/15 text-zinc-300'
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
              <span>+{customCols.length} Cols</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => openPipeline('dropzone')}
            className="h-9 px-3 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/15 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-[#facc15]" />
            <span>{bn ? 'ডেটা যুক্ত' : 'Connect / Import'}</span>
          </button>

          <button
            type="button"
            disabled={vault.products.length === 0}
            onClick={() => exportVaultEntity('products', 'csv')}
            className="h-9 px-2.5 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/15 text-xs font-mono text-[#10b981] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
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

      {/* Sub-navigation: Products | Collections | Branch Stock */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.09] pb-3">
        <div className="inline-flex p-0.5 rounded-md border border-white/[0.09] bg-[#08080e] text-xs font-semibold">
          <button
            type="button"
            onClick={() => setCmsSubTab('products')}
            className={`px-3 py-1.5 rounded cursor-pointer transition-colors ${
              cmsSubTab === 'products' ? 'bg-[#e11d48] text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {bn ? 'পণ্য ও SKU' : 'Products'}
          </button>
          <button
            type="button"
            onClick={() => setCmsSubTab('collections')}
            className={`px-3 py-1.5 rounded cursor-pointer transition-colors ${
              cmsSubTab === 'collections' ? 'bg-[#e11d48] text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {bn ? 'কালেকশন' : 'Collections'}
          </button>
          <button
            type="button"
            onClick={() => setCmsSubTab('branch_stock')}
            className={`px-3 py-1.5 rounded cursor-pointer transition-colors ${
              cmsSubTab === 'branch_stock' ? 'bg-[#e11d48] text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {bn ? 'ব্রাঞ্চ স্টক' : 'Branch Stock'}
          </button>
        </div>

        {cmsSubTab === 'products' && (
          <div className="inline-flex p-0.5 rounded-md border border-white/[0.09] bg-[#08080e] text-[11px] font-mono">
            <button
              type="button"
              onClick={() => {
                setArchivedMode('active');
                setPage(1);
              }}
              className={`px-2.5 py-1 rounded cursor-pointer ${
                archivedMode === 'active' ? 'bg-white text-[#06060b] font-bold' : 'text-zinc-400'
              }`}
            >
              {bn ? 'সক্রিয়' : 'Active'}
            </button>
            <button
              type="button"
              onClick={() => {
                setArchivedMode('archived');
                setPage(1);
              }}
              className={`px-2.5 py-1 rounded cursor-pointer ${
                archivedMode === 'archived' ? 'bg-white text-[#06060b] font-bold' : 'text-zinc-400'
              }`}
            >
              {bn ? 'আর্কাইভ' : 'Archived'} ({vault.products.filter((p) => p.archived).length})
            </button>
          </div>
        )}
      </div>

      {cmsSubTab === 'collections' ? (
        <CollectionsView />
      ) : cmsSubTab === 'branch_stock' ? (
        <MultiBranchInventoryView />
      ) : vault.products.length === 0 ? (
        <RealDataEmptyBanner entity="products" onOpenPipeline={openPipeline} />
      ) : (
        <>
          {/* Collection Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {collections.map((col) => (
              <button
                key={col}
                type="button"
                onClick={() => {
                  setCollectionFilter(col);
                  setPage(1);
                }}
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
            <div className="rounded-lg hh-section-shell overflow-hidden">
              <div className="hh-section-head px-4 py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="hh-status-dot bg-[#facc15]" aria-hidden="true" />
                  <span className="text-xs font-semibold text-white">
                    {bn ? 'SKU ও ম্যাটেরিয়াল লেজার' : 'SKU & Material Ledger'}
                  </span>
                  <span className="hh-hover-fade text-[11px] font-mono text-zinc-500 hidden sm:inline">
                    · {bn ? 'স্টক পরিবর্তন বা SKU প্রিভিউ করুন' : 'Adjust stock or inspect SKU'}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
                  {filtered.length.toLocaleString()} SKUs
                </span>
              </div>
              <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 z-10 bg-[#08080e] border-b border-white/[0.09]">
                    <tr className="text-[11px] font-mono text-zinc-400">
                      <th className="py-2.5 px-4">Product</th>
                      <th className="py-2.5 px-3">SKU</th>
                      <th className="py-2.5 px-3">Vendor / Type</th>
                      <th className="py-2.5 px-3">Status</th>
                      {visibleCustomCols.map((col) => (
                        <th key={col} className="py-2.5 px-3 text-[#facc15] whitespace-nowrap">
                          {col}
                        </th>
                      ))}
                      <th className="py-2.5 px-3 text-right">Price (BDT)</th>
                      <th className="py-2.5 px-3 text-right">Stock</th>
                      <th className="py-2.5 px-4 text-right">Quick</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-xs">
                    {pageItems.map((p) => (
                      <tr key={p.id} className="group hh-row-interactive hover:bg-white/[0.035]">
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-3">
                            {p.mediaUrl ? (
                              <img
                                src={p.mediaUrl}
                                alt={p.title}
                                referrerPolicy="no-referrer"
                                className="w-10 h-10 rounded object-cover shrink-0 bg-black"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded bg-black border border-white/10 flex items-center justify-center shrink-0">
                                <Package className="w-4 h-4 text-zinc-600" />
                              </div>
                            )}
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
                        <td className="py-2.5 px-3 font-mono text-zinc-300 whitespace-nowrap">
                          {p.brandMark || '—'} · {p.category || '—'}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[#10b981] whitespace-nowrap">
                          {p.status || '—'}
                        </td>
                        {visibleCustomCols.map((col) => (
                          <td
                            key={col}
                            className="py-2.5 px-3 font-mono text-[11px] text-zinc-300 whitespace-nowrap max-w-[180px] truncate"
                          >
                            {p.customFields?.[col] || '—'}
                          </td>
                        ))}
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-white whitespace-nowrap">
                          ৳{p.priceBdt.toLocaleString()}{' '}
                          {p.fobUsd != null && p.fobUsd > 0 ? `/ $${p.fobUsd.toFixed(2)}` : ''}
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
                              onClick={() => adjustVaultProductStock(p.id, -5)}
                              aria-label="Decrement stock"
                              className="w-6 h-6 rounded border border-white/15 flex items-center justify-center text-zinc-300 cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => adjustVaultProductStock(p.id, 10)}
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
                              onClick={() => setRevTarget({ id: p.id, title: p.sku })}
                              title="Revisions"
                              aria-label="Product revisions"
                              className="w-6 h-6 rounded border border-white/15 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer"
                            >
                              <History className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openProductDrawer(p)}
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

              {/* Pagination Footer */}
              <div className="px-4 py-2.5 bg-[#08080e] border-t border-white/[0.09] flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-zinc-400">
                <span className="tabular-nums">
                  Showing {filtered.length === 0 ? 0 : (page - 1) * pageSize + 1}–
                  {Math.min(page * pageSize, filtered.length)} of {filtered.length.toLocaleString()}
                </span>
                <div className="flex items-center gap-2">
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setPage(1);
                    }}
                    aria-label="Rows per page"
                    className="h-7 px-2 rounded bg-[#101018] border border-white/15 text-[11px] text-zinc-200 outline-none"
                  >
                    <option value={25}>25 / page</option>
                    <option value={50}>50 / page</option>
                    <option value={100}>100 / page</option>
                    <option value={250}>250 / page</option>
                  </select>
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    aria-label="Previous page"
                    className="w-7 h-7 rounded bg-[#101018] border border-white/15 flex items-center justify-center text-zinc-300 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="tabular-nums text-[11px]">
                    {page} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Next page"
                    className="w-7 h-7 rounded bg-[#101018] border border-white/15 flex items-center justify-center text-zinc-300 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {pageItems.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => openProductDrawer(p)}
                    className="group rounded-lg hh-kpi-card overflow-hidden cursor-pointer"
                  >
                    <div className="relative aspect-[4/3] bg-black overflow-hidden flex items-center justify-center">
                      {p.mediaUrl ? (
                        <img
                          src={p.mediaUrl}
                          alt={p.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        />
                      ) : (
                        <Package className="w-8 h-8 text-zinc-700" />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                      <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-[11px] font-mono text-white">
                        <span>{p.sku}</span>
                        {p.gsmOrMm && <span className="text-[#facc15] font-bold">{p.gsmOrMm}</span>}
                      </div>
                    </div>
                    <div className="p-3 space-y-1">
                      <div className="text-xs font-bold text-white truncate">{p.title}</div>
                      <div className="text-[11px] font-mono text-zinc-400 truncate">
                        {p.specLabel || p.collection}
                      </div>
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
            </div>
          )}
        </>
      )}

      {previewProd && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setPreviewProd(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#08080e] border border-white/[0.09] rounded-xl overflow-hidden text-white shadow-2xl"
          >
            <div className="relative h-52 bg-black flex items-center justify-center">
              {previewProd.mediaUrl ? (
                <img
                  src={previewProd.mediaUrl}
                  alt={previewProd.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Package className="w-10 h-10 text-zinc-700" />
              )}
              <button
                type="button"
                onClick={() => setPreviewProd(null)}
                aria-label="Close preview"
                className="absolute top-3 right-3 w-8 h-8 rounded bg-black/80 border border-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 max-h-[62vh] overflow-y-auto text-xs">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#facc15]">
                <span>{previewProd.collection} · {previewProd.sku}</span>
                <span>{previewProd.brandMark || '—'}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-mono text-zinc-500 mb-1">TITLE</label>
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full h-8 px-2.5 rounded bg-[#06060b] border border-white/15 outline-none text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-zinc-500 mb-1">PRICE (BDT)</label>
                  <input
                    type="number"
                    value={editPrice}
                    onChange={(e) => setEditPrice(Number(e.target.value))}
                    className="w-full h-8 px-2.5 rounded bg-[#06060b] border border-white/15 font-mono outline-none text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-mono text-zinc-500 mb-1">TAGS</label>
                <input
                  type="text"
                  value={editTags}
                  onChange={(e) => setEditTags(e.target.value)}
                  className="w-full h-8 px-2.5 rounded bg-[#06060b] border border-white/15 font-mono outline-none text-white"
                />
              </div>

              <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/10 text-xs font-mono tabular-nums">
                <div>
                  <div className="text-zinc-500">Stock</div>
                  <div className="font-bold mt-0.5">{previewProd.stock}</div>
                </div>
                <div>
                  <div className="text-zinc-500">FOB Export</div>
                  <div className="font-bold mt-0.5">
                    {previewProd.fobUsd != null && previewProd.fobUsd > 0
                      ? `$${previewProd.fobUsd.toFixed(2)}`
                      : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-zinc-500">Units Sold</div>
                  <div className="font-bold mt-0.5">
                    {previewProd.unitsSold != null ? previewProd.unitsSold.toLocaleString() : '—'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    updateVaultProduct(previewProd.id, {
                      title: editTitle.trim() || previewProd.title,
                      priceBdt: Number(editPrice) || 0,
                      tags: editTags
                        .split(',')
                        .map((t) => t.trim())
                        .filter(Boolean),
                    });
                    dispatch({ type: 'SET_TOAST', payload: `Updated ${previewProd.sku}` });
                    setPreviewProd(null);
                  }}
                  className="h-9 px-3 rounded bg-[#e11d48] hover:bg-[#be123c] text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{bn ? 'সংরক্ষণ' : 'Save'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRevTarget({ id: previewProd.id, title: previewProd.sku })}
                  className="h-9 px-3 rounded bg-[#0d0d16] border border-white/15 text-zinc-200 font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <History className="w-3.5 h-3.5 text-[#facc15]" />
                  <span>{bn ? 'রিভিশন' : 'Revisions'}</span>
                </button>
                {previewProd.archived ? (
                  <button
                    type="button"
                    onClick={() => {
                      restoreVaultProduct(previewProd.id);
                      setPreviewProd(null);
                    }}
                    className="h-9 px-3 rounded bg-[#0d0d16] border border-[#10b981]/40 text-[#10b981] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{bn ? 'রিস্টোর' : 'Restore'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      archiveVaultProduct(previewProd.id);
                      setPreviewProd(null);
                    }}
                    className="h-9 px-3 rounded bg-[#0d0d16] border border-white/15 text-zinc-300 hover:text-[#e11d48] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>{bn ? 'আর্কাইভ' : 'Archive'}</span>
                  </button>
                )}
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
                className="w-full py-2 rounded bg-[#0d0d16] border border-white/15 text-zinc-200 hover:text-white font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-[#facc15]" />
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
                placeholder="SKU Code *"
                className="h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none font-mono"
              />
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Product Title *"
                className="h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none"
              />
              <input
                type="text"
                value={newCollection}
                onChange={(e) => setNewCollection(e.target.value)}
                placeholder="Product Type / Category"
                className="h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newGsm}
                  onChange={(e) => setNewGsm(e.target.value)}
                  placeholder="Spec / GSM (Optional)"
                  className="h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none font-mono"
                />
                <input
                  type="text"
                  value={newHardware}
                  onChange={(e) => setNewHardware(e.target.value)}
                  placeholder="Hardware (Optional)"
                  className="h-9 px-3 rounded bg-[#050507] border border-white/15 outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={newPriceBdt}
                  onChange={(e) => setNewPriceBdt(Number(e.target.value))}
                  placeholder="Price BDT"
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

      {revTarget && (
        <RevisionsDrawer
          open={Boolean(revTarget)}
          collection="products"
          docId={revTarget.id}
          title={revTarget.title}
          onClose={() => setRevTarget(null)}
        />
      )}

      <BulkCsvImportModal
        open={importOpen}
        defaultEntity="products"
        defaultPipeline={importPipeline}
        onClose={() => setImportOpen(false)}
      />
    </div>
  );
};
