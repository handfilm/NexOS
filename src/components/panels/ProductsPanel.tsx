import React, { useMemo, useState } from 'react';
import { Eye, Layers, LayoutGrid, List, Minus, Plus, Search, X } from 'lucide-react';
import { tr, trProductCategory } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { AdminProduct } from '../../types/admin';
import { getShellTokens } from '../layout/themeTokens';

export const ProductsPanel: React.FC = () => {
  const { state, dispatch, resolveMedia } = useBuilderStore();
  const locale = state.locale;
  const t = getShellTokens(state.osVisualMode);
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [previewProd, setPreviewProd] = useState<AdminProduct | null>(null);

  const categories = ['All', 'Full-Grain Leather', 'Heavyweight Apparel', 'Hardware & Belts', 'Travel & Carry'];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.products.filter((p) => {
      if (state.activeBranch !== 'ALL' && p.branchId !== state.activeBranch) return false;
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      if (
        q &&
        !p.title.toLowerCase().includes(q) &&
        !p.sku.toLowerCase().includes(q) &&
        !p.gsmOrMm.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.products, state.activeBranch, categoryFilter, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className={`text-xl font-bold tracking-tight ${t.textPrimary}`}>{tr(locale, 'productsTitle')}</h1>
          <div className={`text-xs font-mono mt-0.5 ${t.textMuted}`}>
            {filtered.length} {tr(locale, 'productsSubtitle')}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className={`flex items-center gap-2 px-3 h-9 rounded-md border ${t.inputBg}`}>
            <Search className="w-3.5 h-3.5 text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr(locale, 'searchSkuPlaceholder')}
              className="bg-transparent text-xs outline-none w-40"
            />
          </div>

          <div className={`inline-flex p-0.5 rounded-md border ${t.border} ${t.surfaceBg}`}>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              title={tr(locale, 'tableViewTitle')}
              aria-label={tr(locale, 'tableViewTitle')}
              className={`p-1.5 rounded cursor-pointer ${viewMode === 'table' ? 'bg-[#e11d48] text-white' : t.textMuted}`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              title={tr(locale, 'gridViewTitle')}
              aria-label={tr(locale, 'gridViewTitle')}
              className={`p-1.5 rounded cursor-pointer ${viewMode === 'grid' ? 'bg-[#e11d48] text-white' : t.textMuted}`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Category Switcher */}
      <div className="flex flex-wrap items-center gap-1.5">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              categoryFilter === cat
                ? 'bg-[#e11d48] text-white'
                : `${t.surfaceBg} border ${t.border} ${t.textSecondary}`
            }`}
          >
            {trProductCategory(locale, cat)}
          </button>
        ))}
      </div>

      {viewMode === 'table' ? (
        <div className={`rounded-lg border ${t.border} ${t.surfaceBg} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className={`border-b ${t.border} text-[11px] font-mono ${t.textMuted}`}>
                  <th className="py-2.5 px-4">{tr(locale, 'thProduct')}</th>
                  <th className="py-2.5 px-3">{tr(locale, 'thSku')}</th>
                  <th className="py-2.5 px-3">{tr(locale, 'thGsmHide')}</th>
                  <th className="py-2.5 px-3">{tr(locale, 'thHardware')}</th>
                  <th className="py-2.5 px-3 text-right">{tr(locale, 'thMoq')}</th>
                  <th className="py-2.5 px-3 text-right">{tr(locale, 'thPriceFob')}</th>
                  <th className="py-2.5 px-3 text-right">{tr(locale, 'thStock')}</th>
                  <th className="py-2.5 px-4 text-right">{tr(locale, 'thQuick')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-xs">
                {filtered.map((p) => {
                  const media = resolveMedia(p.mediaId);
                  return (
                    <tr key={p.id} className={`group ${t.rowHover} transition-colors`}>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={media.url}
                            alt={p.title}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded object-cover shrink-0 bg-black"
                          />
                          <div className="min-w-0">
                            <div className={`font-semibold truncate ${t.textPrimary}`}>{p.title}</div>
                            <div className={`text-[11px] font-mono ${t.textMuted}`}>
                              {p.brandMark} · {p.category}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className={`py-2.5 px-3 font-mono whitespace-nowrap ${t.textSecondary}`}>
                        {p.sku}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-[#facc15] whitespace-nowrap">
                        {p.gsmOrMm}
                      </td>
                      <td className={`py-2.5 px-3 font-mono whitespace-nowrap ${t.textSecondary}`}>
                        {p.hardwareGrade}
                      </td>
                      <td className={`py-2.5 px-3 text-right font-mono tabular-nums ${t.textSecondary}`}>
                        {p.moq} {tr(locale, 'pcsLabel')}
                      </td>
                      <td className={`py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap ${t.textPrimary}`}>
                        ৳{p.priceBdt.toLocaleString()} / ${p.fobUsd.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className={p.stock <= 20 ? 'text-[#e11d48] font-bold' : t.textPrimary}>
                          {p.stock}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1 opacity-75 group-hover:opacity-100 transition-opacity">
                          <button
                            type="button"
                            onClick={() => dispatch({ type: 'ADJUST_PRODUCT_STOCK', payload: { id: p.id, delta: -5 } })}
                            title="Decrement stock by 5"
                            aria-label="Decrease stock"
                            className={`w-6 h-6 rounded border ${t.border} flex items-center justify-center cursor-pointer`}
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => dispatch({ type: 'ADJUST_PRODUCT_STOCK', payload: { id: p.id, delta: 10 } })}
                            title="Restock +10"
                            aria-label="Restock"
                            className={`w-6 h-6 rounded border ${t.border} flex items-center justify-center cursor-pointer`}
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
                            title={tr(locale, 'bindSkuTitle')}
                            aria-label={tr(locale, 'bindSkuTitle')}
                            className="w-6 h-6 rounded border border-[#facc15]/40 text-[#facc15] hover:bg-[#facc15] hover:text-[#050507] flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <Layers className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewProd(p)}
                            title="Quick preview"
                            aria-label="Quick preview"
                            className="w-6 h-6 rounded bg-[#e11d48] text-white flex items-center justify-center cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filtered.map((p) => {
            const media = resolveMedia(p.mediaId);
            return (
              <div
                key={p.id}
                className={`group rounded-lg border ${t.border} ${t.surfaceBg} overflow-hidden transition-transform duration-150 hover:-translate-y-0.5`}
              >
                <div className="relative aspect-[4/3] bg-black overflow-hidden">
                  <img
                    src={media.url}
                    alt={p.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                  <button
                    type="button"
                    onClick={() => setPreviewProd(p)}
                    title="Quick preview"
                    aria-label="Quick preview"
                    className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 w-8 h-8 rounded-md bg-black/80 text-white border border-white/20 flex items-center justify-center cursor-pointer transition-opacity"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-[11px] font-mono text-white">
                    <span>{p.sku}</span>
                    <span className="text-[#facc15] font-bold">{p.gsmOrMm}</span>
                  </div>
                </div>

                <div className="p-3 space-y-1.5">
                  <div className={`text-xs font-bold truncate ${t.textPrimary}`}>{p.title}</div>
                  <div className={`text-[11px] font-mono truncate ${t.textMuted}`}>
                    {p.specLabel}
                  </div>
                  <div className="flex items-center justify-between pt-1 text-xs font-mono tabular-nums">
                    <span className={t.textPrimary}>৳{p.priceBdt.toLocaleString()}</span>
                    <span className={p.stock <= 20 ? 'text-[#e11d48] font-bold' : t.textSecondary}>
                      {p.stock} {tr(locale, 'inStockLabel')}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quick Preview Modal */}
      {previewProd && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setPreviewProd(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#0C0C10] border border-white/15 rounded-xl overflow-hidden text-white shadow-2xl"
          >
            <div className="relative h-60 bg-black">
              <img
                src={resolveMedia(previewProd.mediaId).url}
                alt={previewProd.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setPreviewProd(null)}
                title="Close"
                aria-label="Close preview"
                className="absolute top-3 right-3 w-8 h-8 rounded-md bg-black/80 border border-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#facc15]">
                <span>{previewProd.brandMark} · {previewProd.sku}</span>
                <span>{previewProd.gsmOrMm}</span>
              </div>
              <h3 className="text-lg font-bold">{previewProd.title}</h3>
              <div className="text-xs text-zinc-400">{previewProd.specLabel}</div>
              <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/10 text-xs font-mono tabular-nums">
                <div>
                  <div className="text-zinc-500">{tr(locale, 'd2cPriceLabel')}</div>
                  <div className="font-bold mt-0.5">৳{previewProd.priceBdt.toLocaleString()}</div>
                </div>
                <div>
                  <div className="text-zinc-500">{tr(locale, 'fobExportLabel')}</div>
                  <div className="font-bold mt-0.5">${previewProd.fobUsd.toFixed(2)}</div>
                </div>
                <div>
                  <div className="text-zinc-500">{tr(locale, 'moqLeadLabel')}</div>
                  <div className="font-bold mt-0.5">{previewProd.moq} · {previewProd.leadTimeDays}d</div>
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
                {tr(locale, 'bindSkuTitle')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
