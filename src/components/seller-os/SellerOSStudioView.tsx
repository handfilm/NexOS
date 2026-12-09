import React, { useEffect, useMemo, useState } from 'react';
import {
  FolderSync,
  LayoutGrid,
  Table,
  Sparkles,
  Rocket,
  CheckCheck,
  Settings,
  ExternalLink,
} from 'lucide-react';
import { CockpitCommandStrip } from '../cockpit/CockpitCommandStrip';
import {
  SellerOsProduct,
  SellerOsStage,
  GitHubPublishConfig,
  sanitizeChannelIsolation,
} from './sellerOsTypes';
import { DriveMediaGrouper } from './DriveMediaGrouper';
import { BulkSpreadsheetEditor, VariantMatrixModal } from './VariantAndBulkEditor';
import { PublishSettingsModal } from './PublishSettingsModal';
import {
  scanAndGroupDriveStaging,
  uploadFilesToDriveStaging,
  aiAutofillSelectedProducts,
  publishApprovedCatalog,
} from '../../services/driveCatalogPublisher';

export interface SellerOSStudioViewProps {
  subTab?: string;
}

const CMS_TABS: { id: SellerOsStage | 'ALL'; label: string }[] = [
  { id: 'ALL', label: 'ALL STAGED' },
  { id: 'INBOX', label: 'Drive Inbox' },
  { id: 'AI_DRAFT', label: 'AI Draft' },
  { id: 'PENDING_APPROVAL', label: 'Pending Approval' },
  { id: 'PUBLISHED_LIVE', label: 'Published Live' },
  { id: 'ARCHIVED', label: 'Archived' },
];

export const SellerOSStudioView: React.FC<SellerOSStudioViewProps> = ({ subTab = 'INBOX' }) => {
  const [products, setProducts] = useState<SellerOsProduct[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<SellerOsStage | 'ALL'>('ALL');
  const [viewMode, setViewMode] = useState<'cards' | 'sheet'>(subTab === 'BULK_SHEET' ? 'sheet' : 'cards');
  const [folderId, setFolderId] = useState('1BNzQpgYtf-CB7GemrQVtqIWGQEkTiZIT');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [aiRunning, setAiRunning] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [banner, setBanner] = useState<{ text: string; tone: 'lime' | 'crimson' } | null>(null);
  const [editingVariantsProduct, setEditingVariantsProduct] = useState<SellerOsProduct | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [ghConfig, setGhConfig] = useState<GitHubPublishConfig>({
    enabled: false,
    owner: 'handfilm',
    repo: 'nexus',
    branch: 'main',
    path: 'public/export-catalog.json',
    sessionToken: '',
  });
  const [publishedFeeds, setPublishedFeeds] = useState<Record<string, { url: string; count: number }> | null>(null);

  useEffect(() => {
    if (subTab === 'BULK_SHEET') setViewMode('sheet');
    else if (subTab === 'INBOX' || subTab === 'AI_DRAFT' || subTab === 'PENDING_APPROVAL' || subTab === 'PUBLISHED_LIVE') {
      setViewMode('cards');
      setActiveTab(subTab as SellerOsStage);
    }
  }, [subTab]);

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
      notify(`Drive Staging synced · ${grouped.length} multi-angle products ready`, 'lime');
    } catch (err: any) {
      notify(err?.message || 'Drive sync failed', 'crimson');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void syncDrive();
  }, []);

  const visibleProducts = useMemo(() => {
    if (activeTab === 'ALL') return products;
    return products.filter((p) => p.stage === activeTab);
  }, [products, activeTab]);

  const updateProduct = (id: string, patch: Partial<SellerOsProduct>) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === id ? sanitizeChannelIsolation({ ...p, ...patch, updatedAt: new Date().toISOString() }) : p))
    );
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
    notify(`Grouped ${picked.length} Drive assets into 1 product (${merged.sku} · ${combinedAngles.length} angles)`, 'lime');
  };

  const handleFilesDropped = async (files: File[]) => {
    setUploading(true);
    try {
      const uploaded = await uploadFilesToDriveStaging(files);
      setProducts((prev) => [...uploaded, ...prev]);
      notify(`Uploaded ${uploaded.length} product photo(s) to staging`, 'lime');
    } catch (err: any) {
      notify(err?.message || 'Upload failed', 'crimson');
    } finally {
      setUploading(false);
    }
  };

  const runAiBatch = async (subset?: SellerOsProduct[]) => {
    const targets = subset || (selectedIds.length > 0 ? products.filter((p) => selectedIds.includes(p.id)) : visibleProducts.slice(0, 6));
    if (targets.length === 0) return;
    setAiRunning(true);
    try {
      const patches = await aiAutofillSelectedProducts(targets);
      setProducts((prev) =>
        prev.map((p) => (patches[p.id] ? sanitizeChannelIsolation({ ...p, ...patches[p.id], updatedAt: new Date().toISOString() }) : p))
      );
      notify(`Gemini Vision enriched ${Object.keys(patches).length} SKU(s) -> moved to AI Draft`, 'lime');
    } catch (err: any) {
      notify(err?.message || 'Gemini Vision Auto-Fill failed', 'crimson');
    } finally {
      setAiRunning(false);
    }
  };

  const handleApproveSelected = () => {
    const ids = selectedIds.length > 0 ? selectedIds : visibleProducts.filter((p) => p.stage !== 'PUBLISHED_LIVE').map((p) => p.id);
    if (ids.length === 0) return;
    setProducts((prev) => prev.map((p) => (ids.includes(p.id) ? { ...p, stage: 'PENDING_APPROVAL', updatedAt: new Date().toISOString() } : p)));
    setSelectedIds([]);
    notify(`Moved ${ids.length} product(s) to Pending Approval queue`, 'lime');
  };

  const handlePublishLive = async (subset?: SellerOsProduct[]) => {
    const candidates =
      subset ||
      products.filter((p) =>
        selectedIds.length > 0 ? selectedIds.includes(p.id) : p.stage === 'PENDING_APPROVAL' || p.stage === 'AI_DRAFT' || p.stage === 'PUBLISHED_LIVE'
      );
    const toPublish = candidates.length > 0 ? candidates : visibleProducts;
    if (toPublish.length === 0) {
      notify('No staged products ready to publish.', 'crimson');
      return;
    }
    setPublishing(true);
    try {
      const res = await publishApprovedCatalog(toPublish, ghConfig);
      const publishedIds = new Set(toPublish.map((p) => p.id));
      setProducts((prev) => prev.map((p) => (publishedIds.has(p.id) ? { ...p, stage: 'PUBLISHED_LIVE', updatedAt: new Date().toISOString() } : p)));
      setPublishedFeeds(res.feeds || null);
      notify(`Published ${toPublish.length} SKU(s) live to edge JSON feeds (<50ms)`, 'lime');
    } catch (err: any) {
      notify(err?.message || 'Publish Live failed', 'crimson');
    } finally {
      setPublishing(false);
    }
  };

  const reorderCover = (productId: string, newCoverIndex: number) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== productId || newCoverIndex <= 0 || newCoverIndex >= p.angles.length) return p;
        const copy = [...p.angles];
        const [picked] = copy.splice(newCoverIndex, 1);
        copy.unshift(picked);
        return { ...p, angles: copy, updatedAt: new Date().toISOString() };
      })
    );
  };

  return (
    <div className="flex flex-col min-h-full bg-[#0a0a0a] text-zinc-100">
      <CockpitCommandStrip
        icon={<FolderSync className="w-4 h-4 text-[#e11d48]" />}
        title="SELLER OS v2 · DRIVE PRODUCT STUDIO"
        countText={`${products.length} PRODUCTS`}
        accent="crimson"
        onRefresh={syncDrive}
        isRefreshing={loading}
        viewSwitchers={[
          { id: 'cards', label: '4:5 Visual Hover Cards', icon: <LayoutGrid className="w-3.5 h-3.5" />, active: viewMode === 'cards', onClick: () => setViewMode('cards') },
          { id: 'sheet', label: 'Shopify Bulk Spreadsheet', icon: <Table className="w-3.5 h-3.5" />, active: viewMode === 'sheet', onClick: () => setViewMode('sheet') },
        ]}
        secondaryAction={{
          label: aiRunning ? 'AI FILLING...' : 'AI AUTO-FILL SELECTED',
          icon: <Sparkles className="w-3.5 h-3.5 text-[#10b981]" />,
          onClick: () => void runAiBatch(),
        }}
        primaryAction={{
          label: publishing ? 'PUBLISHING...' : 'PUBLISH LIVE (1-CLICK)',
          icon: <Rocket className="w-3.5 h-3.5" />,
          tone: 'crimson',
          disabled: publishing,
          onClick: () => void handlePublishLive(),
        }}
      />

      {/* WordPress CMS Pipeline Tabs + Drive Folder Toolbar */}
      <div className="bg-[#0a0a0a] border-b border-[#242424] px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
          {CMS_TABS.map((tab) => {
            const count = tab.id === 'ALL' ? products.length : products.filter((p) => p.stage === tab.id).length;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-2.5 py-1 border font-mono text-[10px] uppercase whitespace-nowrap cursor-pointer ${
                  active ? 'bg-[#e11d48] border-[#e11d48] text-white font-bold' : 'bg-[#121212] border-[#242424] text-zinc-400 hover:text-white'
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <input
            value={folderId}
            onChange={(e) => setFolderId(e.target.value)}
            placeholder="Drive Folder ID"
            className="w-40 bg-[#121212] border border-[#242424] px-2 py-1 font-mono text-[10px] text-zinc-200 outline-none"
          />
          <button
            type="button"
            onClick={handleApproveSelected}
            className="px-2.5 py-1 border border-[#10b981]/50 bg-[#10b981]/10 text-[#10b981] font-mono text-[10px] uppercase flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <CheckCheck className="w-3 h-3" />
            <span>APPROVE</span>
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title="GitHub Auto-Commit & Static Feed Settings"
            className="p-1.5 border border-[#242424] bg-[#121212] text-zinc-300 hover:text-white cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {banner && (
        <div className={`px-4 py-2 border-b font-mono text-xs ${banner.tone === 'lime' ? 'bg-[#10b981]/15 border-[#10b981] text-[#10b981]' : 'bg-[#e11d48]/15 border-[#e11d48] text-[#e11d48]'}`}>
          {banner.text}
        </div>
      )}

      {publishedFeeds && (
        <div className="px-4 py-2 bg-[#121212] border-b border-[#242424] flex flex-wrap items-center gap-3 font-mono text-[10px]">
          <span className="text-[#10b981] font-bold uppercase">LIVE STATIC JSON FEEDS (&lt;50ms):</span>
          {Object.entries(publishedFeeds).map(([name, info]) => (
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

      <div className="p-3 sm:p-5 pb-24 max-w-[1600px] w-full mx-auto">
        {viewMode === 'sheet' ? (
          <BulkSpreadsheetEditor
            products={visibleProducts}
            onUpdateProduct={updateProduct}
            onEditVariants={setEditingVariantsProduct}
          />
        ) : (
          <DriveMediaGrouper
            products={visibleProducts}
            selectedIds={selectedIds}
            onToggleSelect={(id) =>
              setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
            }
            onGroupSelected={handleGroupSelected}
            onFilesDropped={handleFilesDropped}
            onToggleChannel={toggleChannel}
            onAiAutoFillOne={(p) => void runAiBatch([p])}
            onEditVariants={setEditingVariantsProduct}
            onPublishOne={(p) => void handlePublishLive([p])}
            onReorderCover={reorderCover}
            uploading={uploading}
          />
        )}
      </div>

      {editingVariantsProduct && (
        <VariantMatrixModal
          product={editingVariantsProduct}
          onClose={() => setEditingVariantsProduct(null)}
          onSave={updateProduct}
        />
      )}

      {settingsOpen && (
        <PublishSettingsModal
          config={ghConfig}
          onChange={setGhConfig}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
};
