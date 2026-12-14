import React, { useMemo, useState } from 'react';
import {
  ChevronRight,
  CloudLightning,
  Film,
  Folder,
  HardDrive,
  Image as ImageIcon,
  Music,
  Play,
  RefreshCw,
  Search,
  Send,
  Users,
} from 'lucide-react';
import {
  DriveVaultItem,
  R2ManifestRecord,
  SharedDriveEntry,
} from '../../types/mediaVault';
import { formatBytesCompact } from '../../utils/subdomainRouter';

export interface BreadcrumbNode {
  id: string;
  name: string;
}

interface DriveVaultExplorerProps {
  items: DriveVaultItem[];
  sharedDrives: SharedDriveEntry[];
  breadcrumbs: BreadcrumbNode[];
  nextPageToken: string | null;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  fromCache?: boolean;
  driveConnected: boolean;
  selectedFileId?: string | null;
  r2ManifestsByFileId: Record<string, R2ManifestRecord>;
  promotingFileId: string | null;
  searchQuery: string;
  mimeFilter: string;
  minSizeMb: number;
  orderBy: string;
  onConnectDrive: () => void;
  onSelectFolder: (folderId: string, folderName: string, resetTrail?: boolean) => void;
  onNavigateBreadcrumb: (index: number) => void;
  onSearchChange: (q: string) => void;
  onSearchSubmit: () => void;
  onMimeFilterChange: (mime: string) => void;
  onMinSizeChange: (mb: number) => void;
  onOrderByChange: (order: string) => void;
  onRefresh: () => void;
  onLoadMore: () => void;
  onSelectMedia: (item: DriveVaultItem) => void;
  onPromoteToR2: (item: DriveVaultItem) => void;
  onSendToBridge: (item: DriveVaultItem) => void;
}

function formatDateCompact(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toISOString().slice(0, 10);
}

function shortFormatLabel(item: DriveVaultItem): string {
  if (item.isFolder) return 'FOLDER';
  const ext = item.name.includes('.') ? item.name.split('.').pop()?.toUpperCase() : '';
  if (ext && ext.length <= 5) return ext;
  if (item.isVideo) return 'VIDEO';
  if (item.isImage) return 'IMAGE';
  if (item.isAudio) return 'AUDIO';
  return 'FILE';
}

export const DriveVaultExplorer: React.FC<DriveVaultExplorerProps> = ({
  items,
  sharedDrives,
  breadcrumbs,
  nextPageToken,
  loading,
  loadingMore,
  error,
  fromCache,
  driveConnected,
  selectedFileId,
  r2ManifestsByFileId,
  promotingFileId,
  searchQuery,
  mimeFilter,
  minSizeMb,
  orderBy,
  onConnectDrive,
  onSelectFolder,
  onNavigateBreadcrumb,
  onSearchChange,
  onSearchSubmit,
  onMimeFilterChange,
  onMinSizeChange,
  onOrderByChange,
  onRefresh,
  onLoadMore,
  onSelectMedia,
  onPromoteToR2,
  onSendToBridge,
}) => {
  const [localQuickFilter, setLocalQuickFilter] = useState('');

  const filteredItems = useMemo(() => {
    const q = localQuickFilter.trim().toLowerCase();
    const minBytes = minSizeMb * 1024 * 1024;
    return items.filter((item) => {
      if (minBytes > 0 && !item.isFolder && item.size < minBytes) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, localQuickFilter, minSizeMb]);

  const currentRootId = breadcrumbs[0]?.id || 'root';

  if (!driveConnected) {
    return (
      <div className="border border-white/[0.1] bg-[#111115] p-8 flex flex-col items-start justify-between gap-5">
        <div className="space-y-2 max-w-xl">
          <div className="text-xs font-mono text-zinc-400">
            5 TB Master Library · Google Drive API v3
          </div>
          <h2 className="font-display text-2xl font-bold text-white">
            Connect Google Drive to Browse Your Archive
          </h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Your Vault passphrase is unlocked. Sign in with Google to traverse folders, inspect multi-GB raw footage metadata, and stream directly via HTTP byte-range requests.
          </p>
        </div>
        <button
          type="button"
          onClick={onConnectDrive}
          className="px-5 py-2.5 bg-white text-zinc-950 text-xs font-semibold hover:bg-zinc-200 cursor-pointer whitespace-nowrap shrink-0"
        >
          Sign in with Google Drive
        </button>
      </div>
    );
  }

  return (
    <div className="border border-white/[0.1] bg-[#111115] flex flex-col lg:flex-row min-h-[580px]">
      {/* Left Directory Rail */}
      <aside className="w-full lg:w-60 shrink-0 border-b lg:border-b-0 lg:border-r border-white/[0.09] bg-[#0B0B0F] p-3 space-y-5">
        <div className="space-y-1">
          <div className="px-2 py-1 text-xs font-mono text-zinc-500">
            Drive Roots
          </div>
          <button
            type="button"
            onClick={() => onSelectFolder('root', 'My Drive', true)}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-xs text-left cursor-pointer transition-colors ${
              currentRootId === 'root'
                ? 'bg-white/[0.08] text-white border border-white/[0.12]'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">My Drive (5 TB)</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectFolder('sharedWithMe', 'Shared with Me', true)}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-xs text-left cursor-pointer transition-colors ${
              currentRootId === 'sharedWithMe'
                ? 'bg-white/[0.08] text-white border border-white/[0.12]'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Shared with Me</span>
          </button>
        </div>

        {sharedDrives.length > 0 && (
          <div className="space-y-1">
            <div className="px-2 py-1 text-xs font-mono text-zinc-500">
              Shared Drives
            </div>
            <div className="space-y-1 max-h-48 overflow-y-auto">
              {sharedDrives.map((sd) => (
                <button
                  key={sd.id}
                  type="button"
                  onClick={() => onSelectFolder(sd.id, sd.name, true)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-xs text-left cursor-pointer transition-colors ${
                    currentRootId === sd.id
                      ? 'bg-white/[0.08] text-white border border-white/[0.12]'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
                  }`}
                >
                  <Folder className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                  <span className="truncate">{sd.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-1 border-t border-white/[0.08] pt-3">
          <div className="px-2 py-1 text-xs font-mono text-zinc-500">
            Media Filter
          </div>
          {[
            { id: 'all', label: 'All Folders & Files' },
            { id: 'video', label: 'Folders + Videos' },
            { id: 'video_only', label: 'Videos Only' },
            { id: 'image', label: 'Stills & Lookbooks' },
            { id: 'audio', label: 'Audio & Stems' },
            { id: 'folder', label: 'Folders Only' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onMimeFilterChange(opt.id)}
              className={`w-full px-2.5 py-1.5 text-xs text-left cursor-pointer transition-colors ${
                mimeFilter === opt.id
                  ? 'bg-rose-600/20 text-rose-300 border border-rose-500/40'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </aside>

      {/* Main High-Density Asset Grid */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Toolbar & Breadcrumbs */}
        <div className="p-3 border-b border-white/[0.09] bg-[#0D0D12] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav className="flex items-center flex-wrap gap-1 text-xs font-mono">
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={`${crumb.id}-${idx}`}>
                  {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />}
                  <button
                    type="button"
                    onClick={() => onNavigateBreadcrumb(idx)}
                    className={`px-1.5 py-0.5 cursor-pointer whitespace-nowrap ${
                      idx === breadcrumbs.length - 1
                        ? 'text-white font-semibold'
                        : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {crumb.name}
                  </button>
                </React.Fragment>
              ))}
              {fromCache && (
                <span className="ml-2 text-[11px] text-zinc-500">· Cached</span>
              )}
            </nav>

            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-zinc-400 tabular-nums">
                {filteredItems.length} loaded
              </span>
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                className="px-3 py-1.5 text-xs font-medium text-zinc-200 bg-[#16161D] border border-white/[0.1] hover:border-white/[0.24] cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Sync</span>
              </button>
            </div>
          </div>

          {/* Search & Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSearchSubmit();
              }}
              className="flex-1 min-w-[220px] flex items-center gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search entire 5 TB Drive by filename…"
                  className="w-full h-9 pl-9 pr-3 bg-[#09090B] border border-white/[0.1] text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-rose-500"
                />
              </div>
              <button
                type="submit"
                className="h-9 px-3.5 bg-zinc-100 text-zinc-950 text-xs font-semibold hover:bg-white cursor-pointer whitespace-nowrap shrink-0"
              >
                Query Drive
              </button>
            </form>

            <input
              type="text"
              value={localQuickFilter}
              onChange={(e) => setLocalQuickFilter(e.target.value)}
              placeholder="Instant folder filter…"
              className="h-9 w-44 px-3 bg-[#09090B] border border-white/[0.1] text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-white/[0.3]"
            />

            <select
              value={minSizeMb}
              onChange={(e) => onMinSizeChange(Number(e.target.value))}
              aria-label="Minimum file size"
              className="h-9 px-2.5 bg-[#09090B] border border-white/[0.1] text-xs font-mono text-zinc-200 focus:outline-none"
            >
              <option value={0}>All Sizes</option>
              <option value={50}>&ge; 50 MB</option>
              <option value={250}>&ge; 250 MB</option>
              <option value={1024}>&ge; 1 GB Masters</option>
              <option value={5120}>&ge; 5 GB Raw</option>
            </select>

            <select
              value={orderBy}
              onChange={(e) => onOrderByChange(e.target.value)}
              aria-label="Sort order"
              className="h-9 px-2.5 bg-[#09090B] border border-white/[0.1] text-xs font-mono text-zinc-200 focus:outline-none"
            >
              <option value="folder,modifiedTime desc">Folders + Recent</option>
              <option value="folder,name">Folders + Name</option>
              <option value="quotaBytesUsed desc">Largest Bytes</option>
              <option value="modifiedTime desc">Modified Desc</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="m-3 p-3 border border-rose-500/50 bg-rose-950/30 text-xs font-mono text-rose-200">
            {error}
          </div>
        )}

        {/* Data Grid */}
        <div className="flex-1 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.09] text-[11px] font-mono text-zinc-500 bg-[#0B0B0F]">
                <th className="py-2.5 px-3 font-medium">Asset</th>
                <th className="py-2.5 px-3 font-medium">Format</th>
                <th className="py-2.5 px-3 font-medium text-right">Size</th>
                <th className="py-2.5 px-3 font-medium">Modified</th>
                <th className="py-2.5 px-3 font-medium">Origin</th>
                <th className="py-2.5 px-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs">
              {loading && items.length === 0 ? (
                Array.from({ length: 8 }).map((_, idx) => (
                  <tr key={idx} className="h-[42px]">
                    <td className="px-3 py-2" colSpan={6}>
                      <div className="h-4 bg-white/[0.05] w-full animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-zinc-400">
                    <div className="space-y-2">
                      <div className="text-sm font-medium text-zinc-200">
                        No assets match this folder or filter
                      </div>
                      <p className="text-xs text-zinc-500">
                        Adjust your size threshold or run a global Drive filename query above.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const r2Entry = r2ManifestsByFileId[item.id];
                  const isSelected = selectedFileId === item.id;
                  const durationSec = item.videoMediaMetadata?.durationMillis
                    ? Math.round(Number(item.videoMediaMetadata.durationMillis) / 1000)
                    : null;
                  const dims =
                    item.videoMediaMetadata?.width && item.videoMediaMetadata?.height
                      ? `${item.videoMediaMetadata.width}×${item.videoMediaMetadata.height}`
                      : null;

                  return (
                    <tr
                      key={item.id}
                      onClick={() => {
                        if (item.isFolder) {
                          onSelectFolder(item.id, item.name);
                        } else if (item.isVideo || item.isAudio) {
                          onSelectMedia(item);
                        }
                      }}
                      className={`h-[42px] transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-rose-950/25 text-white'
                          : 'hover:bg-white/[0.035] text-zinc-200'
                      }`}
                    >
                      <td className="px-3 py-2 max-w-[340px]">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {item.isFolder ? (
                            <Folder className="w-4 h-4 text-amber-400 shrink-0" />
                          ) : item.isVideo ? (
                            <Film className="w-4 h-4 text-rose-400 shrink-0" />
                          ) : item.isImage ? (
                            <ImageIcon className="w-4 h-4 text-zinc-400 shrink-0" />
                          ) : item.isAudio ? (
                            <Music className="w-4 h-4 text-zinc-400 shrink-0" />
                          ) : (
                            <HardDrive className="w-4 h-4 text-zinc-500 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="truncate font-medium text-zinc-100">{item.name}</div>
                            {(dims || durationSec !== null) && (
                              <div className="text-[11px] font-mono text-zinc-500 tabular-nums">
                                {[dims, durationSec !== null ? `${durationSec}s` : null]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2 font-mono text-zinc-400 whitespace-nowrap">
                        {shortFormatLabel(item)}
                      </td>
                      <td className="px-3 py-2 font-mono text-zinc-200 text-right tabular-nums whitespace-nowrap">
                        {item.isFolder ? '—' : formatBytesCompact(item.size)}
                      </td>
                      <td className="px-3 py-2 font-mono text-zinc-400 tabular-nums whitespace-nowrap">
                        {formatDateCompact(item.modifiedTime)}
                      </td>
                      <td className="px-3 py-2 font-mono whitespace-nowrap">
                        {item.isFolder ? (
                          <span className="text-zinc-500">Directory</span>
                        ) : r2Entry ? (
                          <span className="text-emerald-400">R2 HOT · xvideos-r2</span>
                        ) : (
                          <span className="text-zinc-400">Drive Master</span>
                        )}
                      </td>
                      <td
                        className="px-3 py-2 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {item.isFolder ? (
                          <button
                            type="button"
                            onClick={() => onSelectFolder(item.id, item.name)}
                            className="px-2.5 py-1 text-xs font-mono text-zinc-300 bg-[#09090B] border border-white/[0.1] hover:border-white/[0.25] cursor-pointer"
                          >
                            Open
                          </button>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            {(item.isVideo || item.isAudio) && (
                              <button
                                type="button"
                                onClick={() => onSelectMedia(item)}
                                title="Stream in Screening Deck"
                                className="px-2.5 py-1 text-xs font-medium text-white bg-rose-600 hover:bg-rose-500 cursor-pointer inline-flex items-center gap-1"
                              >
                                <Play className="w-3 h-3" />
                                <span>Stream</span>
                              </button>
                            )}
                            {item.isVideo && !r2Entry && (
                              <button
                                type="button"
                                onClick={() => onPromoteToR2(item)}
                                disabled={promotingFileId === item.id}
                                title="Promote to xvideos-r2 edge cache"
                                className="px-2.5 py-1 text-xs font-mono text-zinc-200 bg-[#09090B] border border-white/[0.12] hover:border-amber-400/60 disabled:opacity-50 cursor-pointer inline-flex items-center gap-1"
                              >
                                <CloudLightning className="w-3 h-3 text-amber-400" />
                                <span>{promotingFileId === item.id ? 'Syncing…' : 'Stage R2'}</span>
                              </button>
                            )}
                            {item.isVideo && (
                              <button
                                type="button"
                                onClick={() => onSendToBridge(item)}
                                title="Prepare HANDFILM Bridge payload"
                                className="px-2.5 py-1 text-xs font-mono text-zinc-200 bg-[#09090B] border border-white/[0.12] hover:border-white/[0.3] cursor-pointer inline-flex items-center gap-1"
                              >
                                <Send className="w-3 h-3" />
                                <span>HANDFILM</span>
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Cursor Pagination Footer */}
        {nextPageToken && (
          <div className="p-3 border-t border-white/[0.09] bg-[#0B0B0F] flex items-center justify-between gap-4">
            <span className="text-xs font-mono text-zinc-500">
              Showing {items.length} items · More pages available in Drive directory
            </span>
            <button
              type="button"
              onClick={onLoadMore}
              disabled={loadingMore}
              className="px-4 py-2 text-xs font-semibold bg-zinc-100 text-zinc-950 hover:bg-white disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              {loadingMore ? 'Loading Next 100…' : 'Load Next 100 Items'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
