import React from 'react';
import {
  FolderSync,
  LayoutGrid,
  Table,
  Sparkles,
  Rocket,
  Settings,
  ArrowLeft,
  X,
} from 'lucide-react';
import { SellerOsProduct, SellerOsStage } from './sellerOsTypes';

export interface MultiSiteDriveToolbarProps {
  mode: 'embedded' | 'overlay';
  products: SellerOsProduct[];
  activeStage: SellerOsStage | 'ALL';
  viewMode: 'cards' | 'sheet';
  folderId: string;
  loading: boolean;
  aiRunning: boolean;
  publishing: boolean;
  onClose?: () => void;
  onSetViewMode: (m: 'cards' | 'sheet') => void;
  onSetStage: (s: SellerOsStage | 'ALL') => void;
  onFolderIdChange: (id: string) => void;
  onScanDrive: () => void;
  onAiAutoFill: () => void;
  onPublishLive: () => void;
  onOpenSettings: () => void;
}

const STAGE_FILTERS: { id: SellerOsStage | 'ALL'; label: string }[] = [
  { id: 'ALL', label: 'All Products' },
  { id: 'INBOX', label: 'Drive Inbox' },
  { id: 'AI_DRAFT', label: 'AI Filled' },
  { id: 'PENDING_APPROVAL', label: 'Ready' },
  { id: 'PUBLISHED_LIVE', label: 'Published Live' },
];

export const MultiSiteDriveToolbar: React.FC<MultiSiteDriveToolbarProps> = ({
  mode,
  products,
  activeStage,
  viewMode,
  folderId,
  loading,
  aiRunning,
  publishing,
  onClose,
  onSetViewMode,
  onSetStage,
  onFolderIdChange,
  onScanDrive,
  onAiAutoFill,
  onPublishLive,
  onOpenSettings,
}) => (
  <>
    <div className="sticky top-0 z-20 bg-[#0a0a0a]/95 border-b border-[#242424] px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2.5 min-w-0">
        {mode === 'overlay' && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1.5 border border-[#242424] bg-[#121212] hover:border-zinc-400 text-zinc-200 font-mono text-[10px] uppercase flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Classic OS</span>
          </button>
        )}
        <FolderSync className="w-4 h-4 text-[#10b981] shrink-0" />
        <span className="font-mono text-xs font-bold uppercase tracking-wider text-white truncate">
          Drive Product Studio · 1-Click Multi-Site Publisher
        </span>
        <span className="px-2 py-0.5 bg-[#121212] border border-[#242424] font-mono text-[10px] text-zinc-300 tabular-nums">
          {products.length} SKUs
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <div className="flex border border-[#242424] bg-[#121212] p-0.5">
          <button
            type="button"
            onClick={() => onSetViewMode('cards')}
            className={`px-2 py-1 font-mono text-[10px] flex items-center gap-1 cursor-pointer ${
              viewMode === 'cards' ? 'bg-[#242424] text-white font-bold' : 'text-zinc-400'
            }`}
          >
            <LayoutGrid className="w-3 h-3" />
            <span>Cards</span>
          </button>
          <button
            type="button"
            onClick={() => onSetViewMode('sheet')}
            className={`px-2 py-1 font-mono text-[10px] flex items-center gap-1 cursor-pointer ${
              viewMode === 'sheet' ? 'bg-[#242424] text-white font-bold' : 'text-zinc-400'
            }`}
          >
            <Table className="w-3 h-3" />
            <span>Bulk Table</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onAiAutoFill}
          disabled={aiRunning}
          className="px-2.5 py-1.5 border border-[#10b981]/60 bg-[#10b981]/10 hover:bg-[#10b981]/20 text-[#10b981] font-mono text-[10px] font-bold uppercase flex items-center gap-1 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{aiRunning ? 'AI Filling...' : 'AI Auto-Fill'}</span>
        </button>

        <button
          type="button"
          onClick={onPublishLive}
          disabled={publishing}
          className="px-3 py-1.5 bg-[#e11d48] hover:bg-[#be123c] text-white font-mono text-[10px] font-bold uppercase flex items-center gap-1.5 cursor-pointer"
        >
          <Rocket className="w-3.5 h-3.5" />
          <span>{publishing ? 'Publishing...' : '1-Click Publish Live'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          title="GitHub Auto-Commit Settings"
          className="p-1.5 border border-[#242424] bg-[#121212] text-zinc-300 hover:text-white cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5" />
        </button>

        {mode === 'overlay' && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Studio"
            className="p-1.5 border border-[#242424] bg-[#121212] text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>

    <div className="border-b border-[#242424] bg-[#0a0a0a] px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-1 overflow-x-auto">
        {STAGE_FILTERS.map((f) => {
          const count = f.id === 'ALL' ? products.length : products.filter((p) => p.stage === f.id).length;
          const active = activeStage === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => onSetStage(f.id)}
              className={`px-2.5 py-1 border font-mono text-[10px] uppercase whitespace-nowrap cursor-pointer ${
                active ? 'bg-[#e11d48] border-[#e11d48] text-white font-bold' : 'bg-[#121212] border-[#242424] text-zinc-400 hover:text-white'
              }`}
            >
              {f.label} ({count})
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1.5">
        <input
          value={folderId}
          onChange={(e) => onFolderIdChange(e.target.value)}
          placeholder="Master Google Drive Folder ID"
          className="w-44 bg-[#121212] border border-[#242424] px-2 py-1 font-mono text-[10px] text-zinc-200 outline-none"
        />
        <button
          type="button"
          onClick={onScanDrive}
          disabled={loading}
          className="px-2.5 py-1 border border-[#242424] bg-[#121212] hover:border-[#10b981] text-zinc-200 font-mono text-[10px] uppercase cursor-pointer"
        >
          {loading ? 'Scanning...' : 'Scan Drive'}
        </button>
      </div>
    </div>
  </>
);
