import React, { useEffect, useState, useMemo } from 'react';
import { Layers, QrCode, MessageSquare, Edit3, LayoutGrid, Table, X } from 'lucide-react';
import { fetchLiveCatalog, Product } from '../../../services/nexusApi';
import { CockpitCommandStrip } from '../CockpitCommandStrip';
import { HoverDetailCard } from '../HoverDetailCard';

export interface CatalogCockpitViewProps {
  subTab?: string;
  onOpenChat: (product: Product) => void;
  onEditInSellerOs: (product: Product) => void;
}

export const CatalogCockpitView: React.FC<CatalogCockpitViewProps> = ({
  subTab = 'ALL',
  onOpenChat,
  onEditInSellerOs,
}) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [originFilter, setOriginFilter] = useState<string>(subTab);
  const [qrProduct, setQrProduct] = useState<Product | null>(null);

  useEffect(() => {
    setOriginFilter(subTab || 'ALL');
  }, [subTab]);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const live = await fetchLiveCatalog({ limitCount: 48 });
      if (live.length > 0) {
        setProducts(live);
      } else {
        const res = await fetch('/api/products?limit=48').then((r) => (r.ok ? r.json() : null)).catch(() => null);
        const list = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
        setProducts(
          list.map((p: any, idx: number) => ({
            id: String(p.id || `prod-${idx}`),
            sku: String(p.sku || `HH-${idx + 101}`),
            title: String(p.title || 'Atelier Item'),
            description: String(p.description || ''),
            category: String(p.category || p.productType || 'Leathercraft'),
            origin: String(p.origin || 'shop.handsandhead.com'),
            originDisplayName: String(p.originDisplayName || 'HANDS & HEAD'),
            status: String(p.status || 'ACTIVE'),
            retailPrice: Number(p.retailPrice || p.pricing?.price || 0),
            moq: Number(p.moq || 50),
            images: Array.isArray(p.images) ? p.images.map((im: any) => (typeof im === 'string' ? im : im?.url)).filter(Boolean) : [],
            thumbnailUrl: p.thumbnailUrl || (typeof p.images?.[0] === 'string' ? p.images[0] : p.images?.[0]?.url) || '',
            inStock: Number(p.totalInventory || p.inventoryCount || 1) > 0,
            inventoryCount: Number(p.totalInventory || p.inventoryCount || 120),
          }))
        );
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProducts();
  }, []);

  const filtered = useMemo(() => {
    if (originFilter === 'ARUTEMIKA') {
      return products.filter((p) => (p.origin || '').toLowerCase().includes('arutemika') || (p.title || '').toLowerCase().includes('arutemika'));
    }
    if (originFilter === 'HANDSANDHEAD') {
      return products.filter((p) => !(p.origin || '').toLowerCase().includes('arutemika'));
    }
    return products;
  }, [products, originFilter]);

  return (
    <div className="flex flex-col min-h-full bg-[#0a0a0a] text-zinc-100">
      <CockpitCommandStrip
        icon={<Layers className="w-4 h-4 text-[#10b981]" />}
        title="FEDERATED CATALOG"
        countText={`${filtered.length} SKUS`}
        accent="lime"
        onRefresh={loadProducts}
        isRefreshing={loading}
        viewSwitchers={[
          { id: 'cards', label: '4:5 Hover Cards', icon: <LayoutGrid className="w-3.5 h-3.5" />, active: viewMode === 'cards', onClick: () => setViewMode('cards') },
          { id: 'table', label: 'Ledger Table', icon: <Table className="w-3.5 h-3.5" />, active: viewMode === 'table', onClick: () => setViewMode('table') },
        ]}
        primaryAction={{
          label: originFilter === 'ARUTEMIKA' ? 'SHOW ALL' : 'ARUTEMIKA ONLY',
          tone: 'neutral',
          onClick: () => setOriginFilter((prev) => (prev === 'ARUTEMIKA' ? 'ALL' : 'ARUTEMIKA')),
        }}
      />

      <div className="p-3 sm:p-5 pb-24 max-w-[1600px] w-full mx-auto">
        {viewMode === 'table' ? (
          <div className="border border-[#242424] bg-[#121212] overflow-x-auto">
            <table className="w-full text-left border-collapse font-mono text-xs">
              <thead>
                <tr className="border-b border-[#242424] bg-[#0a0a0a] text-zinc-400 text-[10px] uppercase">
                  <th className="p-2.5">SKU</th>
                  <th className="p-2.5">TITLE</th>
                  <th className="p-2.5">ENTITY</th>
                  <th className="p-2.5">STOCK</th>
                  <th className="p-2.5">PRICE</th>
                  <th className="p-2.5 text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => {
                  const isAru = (p.origin || '').toLowerCase().includes('arutemika');
                  return (
                    <tr key={p.id} className="border-b border-[#242424] hover:bg-[#181818]">
                      <td className="p-2.5 text-[#10b981] tabular-nums whitespace-nowrap">{p.sku}</td>
                      <td className="p-2.5 text-zinc-100">{p.title}</td>
                      <td className="p-2.5 text-zinc-400 text-[10px]">
                        {isAru ? 'Arutemika (Independent · Tech by HANDS & HEAD)' : 'HANDS & HEAD'}
                      </td>
                      <td className="p-2.5 tabular-nums">{p.inventoryCount ?? 0}</td>
                      <td className="p-2.5 tabular-nums">৳{(p.retailPrice || 0).toLocaleString()}</td>
                      <td className="p-2.5 text-right space-x-1.5 whitespace-nowrap">
                        <button type="button" onClick={() => setQrProduct(p)} className="px-2 py-1 border border-[#242424] bg-[#0a0a0a] text-[10px] cursor-pointer">QR</button>
                        <button type="button" onClick={() => onOpenChat(p)} className="px-2 py-1 border border-[#242424] bg-[#0a0a0a] text-[10px] cursor-pointer">AI</button>
                        <button type="button" onClick={() => onEditInSellerOs(p)} className="px-2 py-1 border border-[#e11d48] text-[#e11d48] text-[10px] cursor-pointer">EDIT</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {filtered.map((p, idx) => {
              const isArutemika = (p.origin || '').toLowerCase().includes('arutemika');
              const basePrice = p.retailPriceUsd || p.retailPrice || 2400;
              const t1 = Math.round(basePrice * 0.9);
              const t2 = Math.round(basePrice * 0.8);
              const t3 = Math.round(basePrice * 0.65);
              const buyerCount = 14 + ((idx * 7) % 19);

              return (
                <HoverDetailCard
                  key={p.id}
                  aspect="portrait"
                  accent="lime"
                  statusDot={p.inStock ? 'lime' : 'crimson'}
                  imageUrl={p.thumbnailUrl || p.images?.[0]}
                  imageAlt={p.title}
                  emblem={<span className="font-mono text-xl font-black text-zinc-600">{p.sku.slice(0, 6)}</span>}
                  topLeftBadge={
                    <span className="px-1.5 py-0.5 bg-[#0a0a0a]/90 border border-[#242424] font-mono text-[9px] text-zinc-200 uppercase">
                      {p.sku}
                    </span>
                  }
                  topRightBadge={
                    <span className={`px-1.5 py-0.5 bg-[#0a0a0a]/90 border font-mono text-[9px] uppercase ${p.inStock ? 'border-[#10b981]/50 text-[#10b981]' : 'border-[#e11d48]/50 text-[#e11d48]'}`}>
                      {p.inStock ? `${p.inventoryCount || 'IN'} STK` : 'OUT'}
                    </span>
                  }
                  layer1Title={p.title}
                  layer1Metric={`৳${basePrice.toLocaleString()}`}
                  layer1MetricSub={isArutemika ? 'Arutemika Export' : 'HANDS & HEAD'}
                  overlayTitle={p.title}
                  overlaySubtitle={isArutemika ? 'Independent Real Leather Exporter · Tech by HANDS & HEAD' : `${p.sku} · MOQ ${p.moq || 50}`}
                  specs={[
                    { label: 'Active Buyers', value: `${buyerCount} Buyers`, highlight: true },
                    { label: '50-199 pcs', value: `৳${t1.toLocaleString()}` },
                    { label: '200-499 pcs', value: `৳${t2.toLocaleString()}` },
                    { label: '500+ pcs', value: `৳${t3.toLocaleString()}` },
                  ]}
                  actions={[
                    { id: 'qr', label: 'QR', icon: <QrCode className="w-3 h-3" />, onClick: () => setQrProduct(p) },
                    { id: 'ai', label: 'AI Chat', icon: <MessageSquare className="w-3 h-3" />, tone: 'lime', onClick: () => onOpenChat(p) },
                    { id: 'edit', label: 'Edit', icon: <Edit3 className="w-3 h-3" />, tone: 'crimson', onClick: () => onEditInSellerOs(p) },
                  ]}
                />
              );
            })}
          </div>
        )}
      </div>

      {qrProduct && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setQrProduct(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm bg-[#0a0a0a] border border-[#10b981] p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#242424] pb-2">
              <span className="font-mono text-xs font-bold uppercase text-white">HANGTAG QR · {qrProduct.sku}</span>
              <button type="button" onClick={() => setQrProduct(null)} className="text-zinc-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="bg-white p-4 flex flex-col items-center gap-2">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(`https://b2b.handsandhead.com/p/${qrProduct.sku}`)}`}
                alt={`QR ${qrProduct.sku}`}
                className="w-44 h-44"
              />
              <div className="font-mono text-[10px] text-black font-bold">{qrProduct.title}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
