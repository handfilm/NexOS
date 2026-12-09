import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import {
  SellerOsProduct,
  SellerOsStage,
  PromoVerticalTag,
  GitHubPublishConfig,
  sanitizeChannelIsolation,
} from './sellerOsTypes';
import { MultiSiteDriveToolbar } from './MultiSiteDriveToolbar';
import { MultiSiteHoverCards } from './MultiSiteHoverCards';
import { BulkSpreadsheetEditor, VariantMatrixModal } from './VariantAndBulkEditor';
import { PublishSettingsModal } from './PublishSettingsModal';
import {
  scanAndGroupDriveStaging,
  uploadFilesToDriveStaging,
  aiAutofillSelectedProducts,
  bulkCleanAndAutoPriceProducts,
  publishApprovedCatalog,
} from '../../services/driveCatalogPublisher';

export interface MultiSiteDriveStudioProps {
  mode?: 'embedded' | 'overlay';
  initialStage?: SellerOsStage | 'ALL';
  initialVertical?: PromoVerticalTag | 'ALL';
  onClose?: () => void;
}

export const MultiSiteDriveStudio: React.FC<MultiSiteDriveStudioProps> = ({
  mode = 'embedded',
  initialStage = 'ALL',
  initialVertical = 'ALL',
  onClose,
}) => {
  const [products, setProducts] = useState<SellerOsProduct[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeStage, setActiveStage] = useState<SellerOsStage | 'ALL'>(initialStage);
  const [activeVertical, setActiveVertical] = useState<PromoVerticalTag | 'ALL'>(initialVertical);
  const [viewMode, setViewMode] = useState<'cards' | 'sheet'>('cards');
  const [folderId, setFolderId] = useState('1BNzQpgYtf-CB7GemrQVtqIWGQEkTiZIT');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [aiRunning, setAiRunning] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [banner, setBanner] = useState<{ text: string; tone: 'lime' | 'crimson' } | null>(null);
  const [editingProduct, setEditingProduct] = useState<SellerOsProduct | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [ghConfig, setGhConfig] = useState<GitHubPublishConfig>({
    enabled: false,
    owner: 'handfilm',
    repo: 'nexus',
    branch: 'main',
    path: 'public/export-catalog.json',
    sessionToken: '',
  });
  const [publishResult, setPublishResult] = useState<{
    feeds: Record<string, { url: string; count: number }>;
    mirroredMediaCount?: number;
  } | null>(null);

  const notify = (text: string, tone: 'lime' | 'crimson' = 'lime') => {
    setBanner({ text, tone });
    setTimeout(() => setBanner(null), 5000);
  };

  const syncDrive = async () => {
    setLoading(true);
    try {
      const grouped = await scanAndGroupDriveStaging(folderId);
      setProducts((prev) => {
        const byId = new Map(prev.map((p) => [p.id, p]));
        for (const item of grouped) {
          if (!byId.has(item.id)) byId.set(item.id, item);
        }
        return Array.from(byId.values());
      });
      notify(`Google Drive synced · ${grouped.length} multi-angle SKU group(s) ready`, 'lime');
    } catch (err: any) {
      notify(err?.message || 'Drive sync failed', 'crimson');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void syncDrive();
  }, []);

  useEffect(() => {
    setActiveVertical(initialVertical);
  }, [initialVertical]);

  const visibleProducts = useMemo(() => {
    return products.filter((p) => {
      if (activeStage !== 'ALL' && p.stage !== activeStage) return false;
      if (activeVertical !== 'ALL' && p.verticalTag !== activeVertical) return false;
      return true;
    });
  }, [products, activeStage, activeVertical]);

  const updateProduct = (id: string, patch: Partial<SellerOsProduct>) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === id ? sanitizeChannelIsolation({ ...p, ...patch, updatedAt: new Date().toISOString() }) : p))
    );
  };

  const handleBulkCleanAutoPrice = () => {
    const cleaned = bulkCleanAndAutoPriceProducts(products);
    setProducts(cleaned);
    notify(`Cleaned & auto-priced ${cleaned.length} SKUs across B2B, Arutemika & shop.handsandhead.com`, 'lime');
  };

  const toggleChannel = (id: string, ch: 'b2b' | 'arutemika' | 'd2c') => {
    const target = products.find((p) => p.id === id);
    if (!target) return;
    updateProduct(id, { channels: { ...target.channels, [ch]: !target.channels[ch] } });
  };

  const handleGroupSelected = () => {
    if (selectedIds.length < 2) return;
    const picked = products.filter((p) => selectedIds.includes(p.id));
    if (picked.length < 2) return;
    const primary = picked[0];
    const combinedAngles = picked.flatMap((p) => p.angles);
    const merged: SellerOsProduct = { ...primary, angles: combinedAngles, updatedAt: new Date().toISOString() };
    setProducts((prev) => [merged, ...prev.filter((p) => !selectedIds.includes(p.id))]);
    setSelectedIds([]);
    notify(`Grouped ${picked.length} photos into ${merged.sku} (${combinedAngles.length} angles)`, 'lime');
  };

  const handleFilesDropped = async (files: File[]) => {
    setUploading(true);
    try {
      const uploaded = await uploadFilesToDriveStaging(files);
      setProducts((prev) => [...uploaded, ...prev]);
      notify(`Uploaded ${uploaded.length} photo(s) into staging`, 'lime');
    } catch (err: any) {
      notify(err?.message || 'Upload failed', 'crimson');
    } finally {
      setUploading(false);
    }
  };

  const runAiAutoFill = async (subset?: SellerOsProduct[]) => {
    const targets = subset || (selectedIds.length > 0 ? products.filter((p) => selectedIds.includes(p.id)) : visibleProducts.slice(0, 6));
    if (targets.length === 0) return;
    setAiRunning(true);
    try {
      const patches = await aiAutofillSelectedProducts(targets);
      setProducts((prev) =>
        prev.map((p) => (patches[p.id] ? sanitizeChannelIsolation({ ...p, ...patches[p.id], updatedAt: new Date().toISOString() }) : p))
      );
      notify(`AI Auto-Fill populated ${Object.keys(patches).length} product(s)`, 'lime');
    } catch (err: any) {
      notify(err?.message || 'AI Auto-Fill failed', 'crimson');
    } finally {
      setAiRunning(false);
    }
  };

  const handlePublishLive = async (subset?: SellerOsProduct[]) => {
    const candidates = subset || (selectedIds.length > 0 ? products.filter((p) => selectedIds.includes(p.id)) : visibleProducts);
    if (candidates.length === 0) {
      notify('No products selected or staged to publish.', 'crimson');
      return;
    }
    setPublishing(true);
    try {
      const res: any = await publishApprovedCatalog(candidates, ghConfig);
      const ids = new Set(candidates.map((p) => p.id));
      setProducts((prev) => prev.map((p) => (ids.has(p.id) ? { ...p, stage: 'PUBLISHED_LIVE', updatedAt: new Date().toISOString() } : p)));
      setPublishResult({ feeds: res.feeds || {}, mirroredMediaCount: res.mirroredMediaCount });
      notify(`Published ${candidates.length} product(s) live + cached edge media (<50ms)`, 'lime');
    } catch (err: any) {
      notify(err?.message || 'Publish Live failed', 'crimson');
    } finally {
      setPublishing(false);
    }
  };

  const reorderCover = (productId: string, newIdx: number) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== productId || newIdx <= 0 || newIdx >= p.angles.length) return p;
        const next = [...p.angles];
        const [picked] = next.splice(newIdx, 1);
        next.unshift(picked);
        return { ...p, angles: next, updatedAt: new Date().toISOString() };
      })
    );
  };

  const shellClass =
    mode === 'overlay'
      ? 'fixed inset-0 z-[9990] bg-[#0a0a0a] text-zinc-100 overflow-y-auto flex flex-col'
      : 'flex flex-col bg-[#0a0a0a] text-zinc-100 border border-[#242424]';

  return (
    <div className={shellClass}>
      <MultiSiteDriveToolbar
        mode={mode}
        products={products}
        activeStage={activeStage}
        activeVertical={activeVertical}
        viewMode={viewMode}
        folderId={folderId}
        loading={loading}
        aiRunning={aiRunning}
        publishing={publishing}
        onClose={onClose}
        onSetViewMode={setViewMode}
        onSetStage={setActiveStage}
        onSetVertical={setActiveVertical}
        onFolderIdChange={setFolderId}
        onScanDrive={() => void syncDrive()}
        onBulkCleanAutoPrice={handleBulkCleanAutoPrice}
        onAiAutoFill={() => void runAiAutoFill()}
        onPublishLive={() => void handlePublishLive()}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {banner && (
        <div className={`px-4 py-2 border-b font-mono text-xs ${banner.tone === 'lime' ? 'bg-[#10b981]/15 border-[#10b981] text-[#10b981]' : 'bg-[#e11d48]/15 border-[#e11d48] text-[#e11d48]'}`}>
          {banner.text}
        </div>
      )}

      {publishResult && (
        <div className="px-4 py-2 bg-[#121212] border-b border-[#242424] flex flex-wrap items-center gap-2 font-mono text-[10px]">
          <span className="text-[#10b981] font-bold uppercase">
            EDGE STATIC JSON LIVE{publishResult.mirroredMediaCount ? ` · ${publishResult.mirroredMediaCount} PHOTOS CACHED (<50ms)` : ''}:
          </span>
          {Object.entries(publishResult.feeds).map(([name, info]) => (
            <a
              key={name}
              href={info.url}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2 py-0.5 border border-[#242424] bg-[#0a0a0a] text-zinc-200 hover:border-[#10b981] flex items-center gap-1"
            >
              <span>{name} ({info.count})</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
          ))}
        </div>
      )}

      <div className="p-3 sm:p-5 pb-16 max-w-[1600px] w-full mx-auto">
        {viewMode === 'sheet' ? (
          <BulkSpreadsheetEditor products={visibleProducts} onUpdateProduct={updateProduct} onEditVariants={setEditingProduct} />
        ) : (
          <MultiSiteHoverCards
            products={visibleProducts}
            selectedIds={selectedIds}
            uploading={uploading}
            onToggleSelect={(id) => setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))}
            onGroupSelected={handleGroupSelected}
            onFilesDropped={handleFilesDropped}
            onUpdateProduct={updateProduct}
            onToggleChannel={toggleChannel}
            onAiAutoFillOne={(p) => void runAiAutoFill([p])}
            onEditVariants={setEditingProduct}
            onPublishOne={(p) => void handlePublishLive([p])}
            onReorderCover={reorderCover}
          />
        )}
      </div>

      {editingProduct && <VariantMatrixModal product={editingProduct} onClose={() => setEditingProduct(null)} onSave={updateProduct} />}
      {settingsOpen && <PublishSettingsModal config={ghConfig} onChange={setGhConfig} onClose={() => setSettingsOpen(false)} />}
    </div>
  );
};
