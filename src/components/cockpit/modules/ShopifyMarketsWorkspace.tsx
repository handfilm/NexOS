import React, { useMemo, useState } from 'react';
import { Globe, Plus, CheckCircle2, X, DollarSign } from 'lucide-react';
import { AdminPersistedState, MarketCatalogItem } from '../adminStateStore';

export interface ShopifyMarketsWorkspaceProps {
  adminState: AdminPersistedState;
  onUpdateAdminState: (updater: (prev: AdminPersistedState) => AdminPersistedState) => void;
}

export const ShopifyMarketsWorkspace: React.FC<ShopifyMarketsWorkspaceProps> = ({
  adminState,
  onUpdateAdminState,
}) => {
  const [selectedId, setSelectedId] = useState<string>(adminState.markets[0]?.id || '');
  const [createOpen, setCreateOpen] = useState(false);
  const [newCatalogForm, setNewCatalogForm] = useState({
    name: '',
    markets: 'United Kingdom, France',
    currency: 'EUR' as MarketCatalogItem['currency'],
    adjustmentType: 'Increase' as MarketCatalogItem['adjustmentType'],
    adjustmentPct: 10,
  });

  const selectedCatalog = useMemo(
    () => adminState.markets.find((m) => m.id === selectedId) || adminState.markets[0],
    [adminState.markets, selectedId]
  );

  const updateCatalog = (id: string, patch: Partial<MarketCatalogItem>) => {
    onUpdateAdminState((prev) => ({
      ...prev,
      markets: prev.markets.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
  };

  const handleCreateCatalog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatalogForm.name.trim()) return;
    const mult =
      newCatalogForm.adjustmentType === 'Increase'
        ? 1 + newCatalogForm.adjustmentPct / 100
        : 1 - newCatalogForm.adjustmentPct / 100;
    const created: MarketCatalogItem = {
      id: `mkt-${Date.now()}`,
      name: newCatalogForm.name.trim(),
      status: 'Active',
      markets: newCatalogForm.markets
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      currency: newCatalogForm.currency,
      adjustmentType: newCatalogForm.adjustmentType,
      adjustmentPct: Number(newCatalogForm.adjustmentPct) || 0,
      rolloutStatus: 'Live everywhere',
      overrides: adminState.products.slice(0, 3).map((p) => ({
        sku: p.sku,
        title: p.title,
        basePrice: p.priceBdt,
        overridePrice: Math.round(p.priceBdt * mult),
      })),
    };
    onUpdateAdminState((prev) => ({ ...prev, markets: [created, ...prev.markets] }));
    setSelectedId(created.id);
    setCreateOpen(false);
    setNewCatalogForm({ name: '', markets: 'United Kingdom, France', currency: 'EUR', adjustmentType: 'Increase', adjustmentPct: 10 });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-[#303030] tracking-tight">Markets &amp; Catalogs</h1>
          <p className="text-xs text-[#616161]">
            Regional price books, currency adjustments, rollout stages &amp; SKU-level price overrides
          </p>
        </div>
        <button type="button" onClick={() => setCreateOpen(true)} className="shopify-btn-primary">
          <Plus className="w-3.5 h-3.5" />
          Create catalog
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Catalog List */}
        <div className="lg:col-span-5 space-y-2.5">
          {adminState.markets.map((m) => (
            <div
              key={m.id}
              onClick={() => setSelectedId(m.id)}
              className={`shopify-card p-4 cursor-pointer transition-colors ${
                selectedCatalog?.id === m.id ? 'border-[#303030] ring-1 ring-[#303030]' : 'hover:border-[#A3A3A3]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#F1F1F1] flex items-center justify-center text-[#303030]">
                    <Globe className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#303030]">{m.name}</div>
                    <div className="text-[11px] text-[#616161]">
                      {m.markets.join(' · ')}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    updateCatalog(m.id, { status: m.status === 'Active' ? 'Draft' : 'Active' });
                  }}
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer ${
                    m.status === 'Active' ? 'bg-[#D1F7C4] text-[#0C5132]' : 'bg-[#FFF3CD] text-[#7A4F01]'
                  }`}
                >
                  {m.status}
                </button>
              </div>
              <div className="mt-3 pt-2.5 border-t border-[#F0F0F0] flex items-center justify-between text-[11px] text-[#616161]">
                <span>
                  {m.currency} · {m.adjustmentType} {m.adjustmentPct}%
                </span>
                <span className="font-medium text-[#303030]">{m.rolloutStatus}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Selected Catalog Editor */}
        {selectedCatalog && (
          <div className="lg:col-span-7 shopify-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EBEBEB] pb-3">
              <div>
                <h2 className="text-sm font-bold text-[#303030]">{selectedCatalog.name}</h2>
                <p className="text-xs text-[#616161]">Assigned markets: {selectedCatalog.markets.join(', ')}</p>
              </div>
              <select
                value={selectedCatalog.rolloutStatus}
                onChange={(e) => updateCatalog(selectedCatalog.id, { rolloutStatus: e.target.value as any })}
                className="h-8 px-2.5 text-xs font-semibold border border-[#D4D4D4] rounded-lg"
              >
                <option value="Live everywhere">Rollout: Live everywhere</option>
                <option value="Staged 50%">Rollout: Staged 50%</option>
                <option value="Scheduled">Rollout: Scheduled</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#616161] mb-1">Catalog Currency</label>
                <select
                  value={selectedCatalog.currency}
                  onChange={(e) => updateCatalog(selectedCatalog.id, { currency: e.target.value as any })}
                  className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg font-semibold"
                >
                  <option value="BDT">BDT (৳)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="USD">USD ($)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="JPY">JPY (¥)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#616161] mb-1">Price Adjustment</label>
                <select
                  value={selectedCatalog.adjustmentType}
                  onChange={(e) => updateCatalog(selectedCatalog.id, { adjustmentType: e.target.value as any })}
                  className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                >
                  <option value="Increase">Increase prices</option>
                  <option value="Decrease">Decrease prices</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#616161] mb-1">Adjustment %</label>
                <input
                  type="number"
                  value={selectedCatalog.adjustmentPct}
                  onChange={(e) => {
                    const pct = Number(e.target.value) || 0;
                    const mult = selectedCatalog.adjustmentType === 'Increase' ? 1 + pct / 100 : 1 - pct / 100;
                    updateCatalog(selectedCatalog.id, {
                      adjustmentPct: pct,
                      overrides: selectedCatalog.overrides.map((ov) => ({
                        ...ov,
                        overridePrice: Number((ov.basePrice * mult).toFixed(2)),
                      })),
                    });
                  }}
                  className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-[#303030] flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-[#008060]" />
                Fixed SKU Price Overrides ({selectedCatalog.currency})
              </div>
              <div className="border border-[#EBEBEB] rounded-xl overflow-hidden">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F9F9F9] border-b border-[#EBEBEB] text-[11px] text-[#616161]">
                      <th className="py-2 px-3">Product</th>
                      <th className="py-2 px-3 text-right">Base price</th>
                      <th className="py-2 px-3 text-right">Fixed override ({selectedCatalog.currency})</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F0F0]">
                    {selectedCatalog.overrides.map((ov) => (
                      <tr key={ov.sku}>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-[#303030]">{ov.title}</div>
                          <div className="font-mono text-[10px] text-[#8A8A8A]">{ov.sku}</div>
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-[#616161]">
                          {ov.basePrice.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <input
                            type="number"
                            value={ov.overridePrice}
                            onChange={(e) => {
                              const nextVal = Number(e.target.value) || 0;
                              updateCatalog(selectedCatalog.id, {
                                overrides: selectedCatalog.overrides.map((item) =>
                                  item.sku === ov.sku ? { ...item, overridePrice: nextVal } : item
                                ),
                              });
                            }}
                            className="w-28 h-8 px-2 text-right border border-[#D4D4D4] rounded-lg font-semibold tabular-nums"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Create Catalog Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setCreateOpen(false)}>
          <form
            onSubmit={handleCreateCatalog}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-xl border border-[#D4D4D4] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#EBEBEB] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#303030]">Create regional catalog</h3>
              <button type="button" onClick={() => setCreateOpen(false)} className="p-1 hover:bg-[#F1F1F1] rounded cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[#303030] mb-1">Catalog title *</label>
                <input
                  required
                  value={newCatalogForm.name}
                  onChange={(e) => setNewCatalogForm({ ...newCatalogForm, name: e.target.value })}
                  placeholder="e.g. UK & Nordics Luxury Wholesale"
                  className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#303030] mb-1">Assigned markets (comma separated)</label>
                <input
                  value={newCatalogForm.markets}
                  onChange={(e) => setNewCatalogForm({ ...newCatalogForm, markets: e.target.value })}
                  className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold text-[#303030] mb-1">Currency</label>
                  <select
                    value={newCatalogForm.currency}
                    onChange={(e) => setNewCatalogForm({ ...newCatalogForm, currency: e.target.value as any })}
                    className="w-full h-9 px-2 border border-[#D4D4D4] rounded-lg"
                  >
                    <option value="EUR">EUR</option>
                    <option value="USD">USD</option>
                    <option value="GBP">GBP</option>
                    <option value="BDT">BDT</option>
                    <option value="JPY">JPY</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#303030] mb-1">Type</label>
                  <select
                    value={newCatalogForm.adjustmentType}
                    onChange={(e) => setNewCatalogForm({ ...newCatalogForm, adjustmentType: e.target.value as any })}
                    className="w-full h-9 px-2 border border-[#D4D4D4] rounded-lg"
                  >
                    <option value="Increase">Increase</option>
                    <option value="Decrease">Decrease</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#303030] mb-1">Pct %</label>
                  <input
                    type="number"
                    value={newCatalogForm.adjustmentPct}
                    onChange={(e) => setNewCatalogForm({ ...newCatalogForm, adjustmentPct: Number(e.target.value) || 0 })}
                    className="w-full h-9 px-2 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
              </div>
            </div>
            <div className="px-5 py-3 bg-[#F9F9F9] border-t border-[#EBEBEB] flex justify-end gap-2">
              <button type="button" onClick={() => setCreateOpen(false)} className="shopify-btn-secondary">
                Cancel
              </button>
              <button type="submit" className="shopify-btn-primary">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Save catalog
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
