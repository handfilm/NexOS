import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BookmarkCheck,
  Briefcase,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Code2,
  Copy,
  Download,
  Film,
  Filter,
  HardDrive,
  Image as ImageIcon,
  KeyRound,
  Lock,
  Megaphone,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  Scissors,
  Send,
  SlidersHorizontal,
  Terminal,
  Upload,
  Users,
  Video as VideoIcon,
  Zap,
} from 'lucide-react';
import {
  INITIAL_FAILED_RETRY_QUEUE,
  INITIAL_LINKED_DRIVES,
  INITIAL_SESSION_METRICS,
  INITIAL_SYNC_LOGS,
  MONETIZE_PIPELINE_STAGES,
  MONETIZE_TAGS,
  buildVaultCatalog,
} from '../../data/dopamineDriveSeed';
import {
  MAX_ACTIVE_SYNC_LOGS,
  SUBDOMAIN_ENGINE_HOSTS,
  buildDopamineHandfilmPayload,
  buildFailoverPlaybackChain,
  exportSyncLogsToCsv,
  exportSyncLogsToJson,
  isValidAdapterHttpsUrl,
  pingSubdomainEngines,
  rotateSyncLogs,
  syncLinkedDriveViaAdapter,
} from '../../services/dopamineDriveAdapter';
import {
  signInGoogleDrive,
  unlockOrClaimVault,
} from '../../services/driveVaultAuth';
import { dispatchHandfilmImport } from '../../services/mediaVaultApi';
import {
  DopamineSessionMetrics,
  DopamineVaultAsset,
  DriveAdapterSource,
  EngineHealthStatus,
  FailedRetryQueueItem,
  HandfilmTargetModule,
  LinkedDriveAccount,
  MonetizePipelineStage,
  MonetizeTag,
  PRIMARY_DRIVE_ACCOUNT,
  PRIMARY_DRIVE_ID,
  SubdomainMode,
  SyncLogEntry,
  SyncLogStatus,
  VaultAuthStatus,
} from '../../types/mediaVault';
import { formatBytesCompact, formatTimecode } from '../../utils/subdomainRouter';

const STORAGE_KEY = 'hh_dopamine_vault_deltas_v2';
const PAGE_SIZE = 24;
const SPEED_OPTIONS = [1, 1.25, 1.5, 2] as const;
const HANDFILM_TARGETS: HandfilmTargetModule[] = ['Storyboard', 'Cue', 'gapcut', 'gapshot'];

const SHORT_STAGE_LABELS: Record<MonetizePipelineStage, string> = {
  'Raw in 5TB Drive': 'Raw',
  'Harvested Clip': 'Clip',
  'In HANDFILM Edit': 'Edit',
  'Monetize-Ready / Pitched / Published': 'Ready',
};

const TAG_ICON_META: Record<
  MonetizeTag,
  { short: string; Icon: React.FC<{ className?: string }> }
> = {
  'B2B Showcase': { short: 'B2B', Icon: Briefcase },
  'Promo/Ad Clip': { short: 'Promo Ad', Icon: Megaphone },
  'Client/Partner Asset': { short: 'Client', Icon: Users },
  'HANDFILM Edit': { short: 'Edit', Icon: Film },
  'Paid/Exclusive Vault': { short: 'Paid Vault', Icon: Lock },
};

type UtilityTrayTab = 'filters' | 'logs' | 'retries' | 'json' | 'adapters' | null;

interface PersistedVaultDeltas {
  drives: LinkedDriveAccount[];
  assetEdits: Record<string, Partial<DopamineVaultAsset>>;
  customAssets: DopamineVaultAsset[];
  logs: SyncLogEntry[];
  rotatedArchiveCount: number;
  failedQueue: FailedRetryQueueItem[];
  metrics: DopamineSessionMetrics;
  activeDriveFilter: string;
}

function loadPersistedDeltas(): PersistedVaultDeltas | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedVaultDeltas>;
    return {
      drives:
        Array.isArray(parsed.drives) && parsed.drives.length > 0
          ? parsed.drives
          : INITIAL_LINKED_DRIVES,
      assetEdits: parsed.assetEdits && typeof parsed.assetEdits === 'object' ? parsed.assetEdits : {},
      customAssets: Array.isArray(parsed.customAssets) ? parsed.customAssets : [],
      logs: Array.isArray(parsed.logs) ? parsed.logs : INITIAL_SYNC_LOGS,
      rotatedArchiveCount: Number(parsed.rotatedArchiveCount || 0),
      failedQueue: Array.isArray(parsed.failedQueue)
        ? parsed.failedQueue
        : INITIAL_FAILED_RETRY_QUEUE,
      metrics: parsed.metrics || INITIAL_SESSION_METRICS,
      activeDriveFilter: String(parsed.activeDriveFilter || 'ALL'),
    };
  } catch {
    return null;
  }
}

function formatCompactDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0s';
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const secs = Math.floor(sec % 60);
  if (hrs > 0) return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  if (mins > 0) return `${mins}m ${String(secs).padStart(2, '0')}s`;
  return `${secs}s`;
}

function isImageAsset(item: DopamineVaultAsset): boolean {
  return item.mediaKind === 'image' || item.mimeType.startsWith('image/');
}

/**
 * Renders inactive Vault grid thumbnail with `object-fit: contain`.
 * Video items use `<video preload="metadata">` (no buffering) with crisp `object-contain` poster fallback.
 */
const VaultGridThumb: React.FC<{
  item: DopamineVaultAsset;
  previewSrc: string;
}> = React.memo(({ item, previewSrc }) => {
  const isImage = isImageAsset(item);
  const [videoMetaReady, setVideoMetaReady] = useState(false);
  const [videoErrored, setVideoErrored] = useState(false);
  const [imgErrored, setImgErrored] = useState(false);

  useEffect(() => {
    setVideoMetaReady(false);
    setVideoErrored(false);
    setImgErrored(false);
  }, [item.fileId, previewSrc]);

  if (isImage) {
    return (
      <div className="relative w-full aspect-video bg-black flex items-center justify-center overflow-hidden">
        {!imgErrored && (item.thumbnailUrl || item.streamUrl) ? (
          <img
            src={item.thumbnailUrl || item.streamUrl}
            alt={item.fileName}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImgErrored(true)}
            className="w-full h-full object-contain bg-black"
          />
        ) : (
          <ImageIcon className="w-7 h-7 text-zinc-700" />
        )}
      </div>
    );
  }

  return (
    <div className="relative w-full aspect-video bg-black flex items-center justify-center overflow-hidden">
      {!imgErrored && item.thumbnailUrl && (!videoMetaReady || videoErrored) && (
        <img
          src={item.thumbnailUrl}
          alt={item.fileName}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgErrored(true)}
          className="absolute inset-0 w-full h-full object-contain bg-black"
        />
      )}
      {!videoErrored && (
        <video
          src={previewSrc}
          poster={item.thumbnailUrl}
          preload="metadata"
          muted
          playsInline
          onLoadedMetadata={() => setVideoMetaReady(true)}
          onError={() => setVideoErrored(true)}
          className={`w-full h-full object-contain bg-black ${
            videoMetaReady ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
      {imgErrored && videoErrored && <VideoIcon className="w-7 h-7 text-zinc-700" />}
    </div>
  );
});

VaultGridThumb.displayName = 'VaultGridThumb';

interface DopamineDrivePanelProps {
  vaultUnlocked: boolean;
  authStatus: VaultAuthStatus;
  driveConnected: boolean;
  driveUserEmail: string | null;
  activeSubdomain: SubdomainMode;
  onSwitchSubdomain?: (mode: SubdomainMode) => void;
  onVaultUnlocked: () => void;
  onDriveConnected: (email: string) => void;
  utilityTabRequest?: { tab: UtilityTrayTab; seq: number } | null;
}

export const DopamineDrivePanel: React.FC<DopamineDrivePanelProps> = ({
  vaultUnlocked,
  authStatus,
  driveConnected,
  activeSubdomain,
  onSwitchSubdomain,
  onVaultUnlocked,
  onDriveConnected,
  utilityTabRequest,
}) => {
  const persisted = useMemo(() => loadPersistedDeltas(), []);
  const baseCatalog = useMemo(() => buildVaultCatalog(2400), []);

  // Multi-Drive & Delta State
  const [drives, setDrives] = useState<LinkedDriveAccount[]>(
    () => persisted?.drives || INITIAL_LINKED_DRIVES
  );
  const [assetEdits, setAssetEdits] = useState<Record<string, Partial<DopamineVaultAsset>>>(
    () => persisted?.assetEdits || {}
  );
  const [customAssets, setCustomAssets] = useState<DopamineVaultAsset[]>(
    () => persisted?.customAssets || []
  );

  // Merge deterministic 2400 catalog + custom + delta edits efficiently
  const assets = useMemo<DopamineVaultAsset[]>(() => {
    const mergedCustom = customAssets.map((a) =>
      assetEdits[a.fileId] ? { ...a, ...assetEdits[a.fileId] } : a
    );
    const customIds = new Set(mergedCustom.map((a) => a.fileId));
    const mergedBase = baseCatalog
      .filter((a) => !customIds.has(a.fileId))
      .map((a) => (assetEdits[a.fileId] ? { ...a, ...assetEdits[a.fileId] } : a));
    return [...mergedCustom, ...mergedBase];
  }, [baseCatalog, customAssets, assetEdits]);

  // Filters & Pagination
  const [activeDriveFilter, setActiveDriveFilter] = useState<string>(
    () => persisted?.activeDriveFilter || 'ALL'
  );
  const [mediaFilter, setMediaFilter] = useState<'all' | 'video' | 'image'>('all');
  const [stageFilter, setStageFilter] = useState<'ALL' | MonetizePipelineStage>('ALL');
  const [librarySearch, setLibrarySearch] = useState('');
  const [sortBy, setSortBy] = useState<'modified' | 'size' | 'duration'>('modified');
  const [page, setPage] = useState(1);
  const [selectedFileId, setSelectedFileId] = useState<string>(
    () => baseCatalog[0]?.fileId || 'hfai_1hr_tannery_01'
  );

  // Metrics & Streak
  const [metrics, setMetrics] = useState<DopamineSessionMetrics>(
    () => persisted?.metrics || INITIAL_SESSION_METRICS
  );
  const [flashStatus, setFlashStatus] = useState<string | null>(null);

  // Subdomain Engine Status & Failover
  const [activeEngine, setActiveEngine] = useState<SubdomainMode>(() =>
    activeSubdomain === 'admin' ? 'r2' : activeSubdomain
  );
  const [engineHealth, setEngineHealth] = useState<Record<string, EngineHealthStatus>>(() => {
    const map: Record<string, EngineHealthStatus> = {};
    SUBDOMAIN_ENGINE_HOSTS.forEach((e) => {
      map[e.mode] = { mode: e.mode, host: e.host, status: 'online', latencyMs: null };
    });
    return map;
  });
  const [pingingEngines, setPingingEngines] = useState(false);

  // Collapsed Utility Tray
  const [openTray, setOpenTray] = useState<UtilityTrayTab>(null);

  // Adapter Inputs
  const [passphraseInput, setPassphraseInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [newDriveId, setNewDriveId] = useState('');
  const [newDriveEmail, setNewDriveEmail] = useState<string>(PRIMARY_DRIVE_ACCOUNT);
  const [newDriveFolderId, setNewDriveFolderId] = useState('root');
  const [newDriveAdapter, setNewDriveAdapter] = useState<DriveAdapterSource>('apps_script');
  const [newDriveEndpointUrl, setNewDriveEndpointUrl] = useState('');
  const [syncingDriveId, setSyncingDriveId] = useState<string | null>(null);

  // Active Player State
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [failoverIndex, setFailoverIndex] = useState(0);
  const [deckFallbackMode, setDeckFallbackMode] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [loopCut, setLoopCut] = useState(false);

  // HANDFILM State
  const [targetModule, setTargetModule] = useState<HandfilmTargetModule>('gapcut');
  const [copiedHandoff, setCopiedHandoff] = useState(false);
  const [dispatchingHandoff, setDispatchingHandoff] = useState(false);

  // Sync Log & Retries State
  const [logs, setLogs] = useState<SyncLogEntry[]>(() => persisted?.logs || INITIAL_SYNC_LOGS);
  const [rotatedArchiveCount, setRotatedArchiveCount] = useState<number>(
    () => persisted?.rotatedArchiveCount || 0
  );
  const [failedQueue, setFailedQueue] = useState<FailedRetryQueueItem[]>(
    () => persisted?.failedQueue || INITIAL_FAILED_RETRY_QUEUE
  );
  const [logStatusFilter, setLogStatusFilter] = useState<'ALL' | SyncLogStatus>('ALL');
  const [logDriveFilter, setLogDriveFilter] = useState<string>('ALL');
  const [logSearch, setLogSearch] = useState('');
  const [retryingQueue, setRetryingQueue] = useState(false);

  useEffect(() => {
    if (utilityTabRequest) {
      setOpenTray(utilityTabRequest.tab);
    }
  }, [utilityTabRequest]);

  useEffect(() => {
    if (activeSubdomain !== 'admin') {
      setActiveEngine(activeSubdomain);
    }
  }, [activeSubdomain]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const payload: PersistedVaultDeltas = {
        drives,
        assetEdits,
        customAssets: customAssets.slice(0, 200),
        logs,
        rotatedArchiveCount,
        failedQueue,
        metrics,
        activeDriveFilter,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {}
  }, [drives, assetEdits, customAssets, logs, rotatedArchiveCount, failedQueue, metrics, activeDriveFilter]);

  const appendSyncLog = useCallback((entry: Omit<SyncLogEntry, 'id' | 'timestamp'>) => {
    const fullEntry: SyncLogEntry = {
      id: `log-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    setLogs((prev) => {
      const { activeLogs, rotatedCount } = rotateSyncLogs(
        [fullEntry, ...prev],
        MAX_ACTIVE_SYNC_LOGS
      );
      if (rotatedCount > 0) setRotatedArchiveCount((c) => c + rotatedCount);
      return activeLogs;
    });
  }, []);

  const handlePingEngines = useCallback(async () => {
    setPingingEngines(true);
    setEngineHealth((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((k) => {
        next[k] = { ...next[k], status: 'checking' };
      });
      return next;
    });
    const results = await pingSubdomainEngines();
    setEngineHealth(() => {
      const next: Record<string, EngineHealthStatus> = {};
      results.forEach((r) => {
        next[r.mode] = r;
      });
      return next;
    });
    setPingingEngines(false);
    const onlineCount = results.filter((r) => r.status === 'online').length;
    setFlashStatus(
      onlineCount > 0 ? `${onlineCount}/${results.length} online` : 'Fallback active'
    );
    window.setTimeout(() => setFlashStatus(null), 2200);
  }, []);

  useEffect(() => {
    handlePingEngines().catch(() => {});
  }, [handlePingEngines]);

  const awardMomentum = useCallback(
    (
      xpDelta: number,
      label: string,
      counters?: Partial<
        Pick<
          DopamineSessionMetrics,
          'harvestedCount' | 'taggedCount' | 'recoveredAssetsCount' | 'handoffsDispatchedCount'
        >
      >
    ) => {
      setMetrics((prev) => {
        const nextStreak = prev.streakCount + 1;
        const multiplier = Math.min(4, 1 + Math.floor(nextStreak / 4));
        const earned = xpDelta * multiplier;
        return {
          streakCount: nextStreak,
          momentumXp: prev.momentumXp + earned,
          harvestedCount: prev.harvestedCount + (counters?.harvestedCount || 0),
          taggedCount: prev.taggedCount + (counters?.taggedCount || 0),
          recoveredAssetsCount: prev.recoveredAssetsCount + (counters?.recoveredAssetsCount || 0),
          handoffsDispatchedCount:
            prev.handoffsDispatchedCount + (counters?.handoffsDispatchedCount || 0),
          lastActionLabel: `${label} (+${earned})`,
        };
      });
      setFlashStatus(`${label} +${xpDelta}XP`);
      window.setTimeout(() => setFlashStatus(null), 2200);
    },
    []
  );

  const selectedAsset = useMemo(
    () => assets.find((a) => a.fileId === selectedFileId) || assets[0] || null,
    [assets, selectedFileId]
  );

  const failoverChain = useMemo(() => {
    if (!selectedAsset) return [];
    return buildFailoverPlaybackChain(selectedAsset, activeEngine, engineHealth, vaultUnlocked);
  }, [selectedAsset, activeEngine, engineHealth, vaultUnlocked]);

  const activeCandidate = failoverChain[failoverIndex] || failoverChain[0] || null;

  useEffect(() => {
    setIsPlaying(false);
    setFailoverIndex(0);
    setDeckFallbackMode(false);
    setCurrentTime(selectedAsset?.startSec || 0);
  }, [selectedAsset?.fileId, activeEngine]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, selectedAsset?.fileId, failoverIndex]);

  useEffect(() => {
    if (!isPlaying || !selectedAsset || !deckFallbackMode || isImageAsset(selectedAsset)) {
      return;
    }
    const timer = window.setInterval(() => {
      setCurrentTime((prev) => {
        const next = prev + 0.25 * playbackRate;
        const maxBound =
          loopCut && selectedAsset.endSec > selectedAsset.startSec
            ? selectedAsset.endSec
            : selectedAsset.durationSec || 60;
        if (next >= maxBound) {
          if (loopCut) return selectedAsset.startSec;
          setIsPlaying(false);
          return maxBound;
        }
        return next;
      });
    }, 250);
    return () => window.clearInterval(timer);
  }, [isPlaying, selectedAsset, deckFallbackMode, loopCut, playbackRate]);

  // Exponential backoff auto-retry worker
  useEffect(() => {
    const waiting = failedQueue.filter((q) => q.status === 'WAITING_BACKOFF');
    if (waiting.length === 0) return;

    const timer = window.setInterval(() => {
      const now = Date.now();
      setFailedQueue((prev) =>
        prev.map((item) => {
          if (item.status !== 'WAITING_BACKOFF' || now < item.nextRetryAtMs) return item;
          const nextAttempt = item.attempts + 1;
          if (nextAttempt >= item.maxAttempts) {
            appendSyncLog({
              driveAccount: item.driveAccount,
              driveId: item.driveId,
              action: 'BACKOFF_FAIL',
              status: 'ERROR',
              fileName: item.fileName,
              sizeMB: item.sizeMB,
              durationMs: 1200 * nextAttempt,
              attempt: nextAttempt,
              fileId: item.fileId,
              note: `Max ${nextAttempt} attempts`,
            });
            return {
              ...item,
              attempts: nextAttempt,
              status: 'FAILED' as const,
              lastError: `${nextAttempt}/${item.maxAttempts} failed`,
            };
          }
          const backoffMs = 1500 * Math.pow(2, nextAttempt - 1);
          appendSyncLog({
            driveAccount: item.driveAccount,
            driveId: item.driveId,
            action: 'AUTO_RETRY',
            status: 'RETRY',
            fileName: item.fileName,
            sizeMB: item.sizeMB,
            durationMs: backoffMs,
            attempt: nextAttempt,
            fileId: item.fileId,
            note: `Attempt ${nextAttempt}/${item.maxAttempts}`,
          });
          return {
            ...item,
            attempts: nextAttempt,
            nextRetryAtMs: now + backoffMs,
          };
        })
      );
    }, 1000);

    return () => window.clearInterval(timer);
  }, [failedQueue, appendSyncLog]);

  const summaryStats = useMemo(() => {
    let rawCount = 0;
    let readyCount = 0;
    for (let i = 0; i < assets.length; i += 1) {
      const a = assets[i];
      if (a.stage === 'Raw in 5TB Drive' && a.tags.length === 0) rawCount += 1;
      if (a.stage === 'Monetize-Ready / Pitched / Published' || a.tags.length > 0) readyCount += 1;
    }
    return { rawCount, readyCount };
  }, [assets]);

  const filteredAssets = useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    const list = assets.filter((a) => {
      if (activeDriveFilter !== 'ALL' && a.driveId !== activeDriveFilter) return false;
      if (mediaFilter === 'video' && isImageAsset(a)) return false;
      if (mediaFilter === 'image' && !isImageAsset(a)) return false;
      if (stageFilter !== 'ALL' && a.stage !== stageFilter) return false;
      if (q) {
        const hit =
          a.fileName.toLowerCase().includes(q) ||
          a.driveId.toLowerCase().includes(q) ||
          a.driveAccount.toLowerCase().includes(q) ||
          a.targetOfferOrProject.toLowerCase().includes(q) ||
          a.tags.some((t) => t.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
    if (sortBy === 'size') {
      return [...list].sort((a, b) => b.sizeBytes - a.sizeBytes);
    }
    if (sortBy === 'duration') {
      return [...list].sort((a, b) => b.durationSec - a.durationSec);
    }
    return list;
  }, [assets, activeDriveFilter, mediaFilter, stageFilter, librarySearch, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredAssets.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedAssets = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredAssets.slice(start, start + PAGE_SIZE);
  }, [filteredAssets, safePage]);

  useEffect(() => {
    setPage(1);
  }, [activeDriveFilter, mediaFilter, stageFilter, librarySearch, sortBy]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return logs.filter((l) => {
      if (logStatusFilter !== 'ALL' && l.status !== logStatusFilter) return false;
      if (logDriveFilter !== 'ALL' && l.driveId !== logDriveFilter) return false;
      if (q) {
        return (
          l.fileName.toLowerCase().includes(q) ||
          l.action.toLowerCase().includes(q) ||
          l.driveAccount.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [logs, logStatusFilter, logDriveFilter, logSearch]);

  const updateAssetById = useCallback(
    (fileId: string, patch: Partial<DopamineVaultAsset>) => {
      setAssetEdits((prev) => ({
        ...prev,
        [fileId]: { ...(prev[fileId] || {}), ...patch },
      }));
    },
    []
  );

  const updateSelectedAsset = useCallback(
    (patch: Partial<DopamineVaultAsset>) => {
      if (!selectedAsset) return;
      updateAssetById(selectedAsset.fileId, patch);
    },
    [selectedAsset, updateAssetById]
  );

  const togglePlay = useCallback(() => {
    if (!selectedAsset || isImageAsset(selectedAsset)) return;
    const vid = videoRef.current;
    if (vid && !deckFallbackMode) {
      if (vid.paused) {
        vid.play().catch(() => {
          setDeckFallbackMode(true);
          setIsPlaying(true);
        });
      } else {
        vid.pause();
      }
      return;
    }
    setIsPlaying((p) => !p);
  }, [selectedAsset, deckFallbackMode]);

  const seekTo = useCallback(
    (sec: number) => {
      if (!selectedAsset) return;
      const clamped = Math.max(0, Math.min(sec, selectedAsset.durationSec || 60));
      setCurrentTime(clamped);
      const vid = videoRef.current;
      if (vid && !deckFallbackMode) {
        try {
          vid.currentTime = clamped;
        } catch {}
      }
    },
    [selectedAsset, deckFallbackMode]
  );

  const markIn = useCallback(() => {
    if (!selectedAsset) return;
    const nextIn = Number(currentTime.toFixed(1));
    updateSelectedAsset({
      startSec: nextIn,
      endSec: Math.max(Number((nextIn + 1).toFixed(1)), selectedAsset.endSec),
    });
  }, [selectedAsset, currentTime, updateSelectedAsset]);

  const markOut = useCallback(() => {
    if (!selectedAsset) return;
    const nextOut = Math.max(selectedAsset.startSec + 0.5, Number(currentTime.toFixed(1)));
    updateSelectedAsset({ endSec: nextOut });
  }, [selectedAsset, currentTime, updateSelectedAsset]);

  // Keyboard shortcuts: I, O, Space, ArrowLeft/Right
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'i' || e.key === 'I') {
        e.preventDefault();
        markIn();
      } else if (e.key === 'o' || e.key === 'O') {
        e.preventDefault();
        markOut();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        seekTo(currentTime - (e.shiftKey ? 60 : 10));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        seekTo(currentTime + (e.shiftKey ? 60 : 10));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePlay, markIn, markOut, seekTo, currentTime]);

  const handleVideoError = () => {
    if (!selectedAsset) return;
    const failedCandidate = failoverChain[failoverIndex];
    if (failedCandidate && failedCandidate.mode !== 'drive_proxy' && failedCandidate.mode !== 'fallback') {
      const failedMode = failedCandidate.mode as SubdomainMode;
      setEngineHealth((prev) => ({
        ...prev,
        [failedMode]: {
          mode: failedMode,
          host: failedCandidate.host,
          latencyMs: prev[failedMode]?.latencyMs ?? null,
          acceptRanges: prev[failedMode]?.acceptRanges,
          checkedAt: prev[failedMode]?.checkedAt,
          status: 'fallback',
        },
      }));
    }
    if (failoverIndex + 1 < failoverChain.length) {
      const nextCand = failoverChain[failoverIndex + 1];
      setFailoverIndex((i) => i + 1);
      appendSyncLog({
        driveAccount: selectedAsset.driveAccount,
        driveId: selectedAsset.driveId,
        action: 'ENGINE_FAILOVER',
        status: 'RETRY',
        fileName: selectedAsset.fileName,
        sizeMB: Number((selectedAsset.sizeBytes / (1024 * 1024)).toFixed(1)),
        durationMs: 25,
        fileId: selectedAsset.fileId,
        note: `${failedCandidate?.host || 'origin'} -> ${nextCand.host}`,
      });
    } else {
      setDeckFallbackMode(true);
    }
  };

  const handleToggleTag = (item: DopamineVaultAsset, tag: MonetizeTag) => {
    const exists = item.tags.includes(tag);
    updateAssetById(item.fileId, {
      tags: exists ? item.tags.filter((t) => t !== tag) : [...item.tags, tag],
    });
  };

  const handleSaveClip = (item: DopamineVaultAsset) => {
    const nextStage: MonetizePipelineStage =
      item.stage === 'Raw in 5TB Drive' ? 'Harvested Clip' : item.stage;
    updateAssetById(item.fileId, { stage: nextStage, harvestedAt: new Date().toISOString() });
    appendSyncLog({
      driveAccount: item.driveAccount,
      driveId: item.driveId,
      action: 'HARVEST_CLIP',
      status: 'OK',
      fileName: item.fileName,
      sizeMB: Number((item.sizeBytes / (1024 * 1024)).toFixed(1)),
      durationMs: 18,
      fileId: item.fileId,
      note: `${item.startSec.toFixed(1)}s-${item.endSec.toFixed(1)}s`,
    });
    awardMomentum(25, 'Saved', {
      harvestedCount: item.harvestedAt ? 0 : 1,
      taggedCount: item.tags.length > 0 ? 1 : 0,
    });
  };

  const handfilmPayload = useMemo(() => {
    if (!selectedAsset) return null;
    return buildDopamineHandfilmPayload(selectedAsset, targetModule);
  }, [selectedAsset, targetModule]);

  const handleCopyHandoff = async () => {
    if (!handfilmPayload) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(handfilmPayload, null, 2));
      setCopiedHandoff(true);
      setTimeout(() => setCopiedHandoff(false), 1600);
    } catch {}
  };

  const handleSendHandfilm = async (item: DopamineVaultAsset, mod: HandfilmTargetModule = targetModule) => {
    const payload = buildDopamineHandfilmPayload(item, mod);
    setDispatchingHandoff(true);
    try {
      await dispatchHandfilmImport(payload);
      const nextStage: MonetizePipelineStage =
        item.stage === 'Raw in 5TB Drive' || item.stage === 'Harvested Clip'
          ? 'In HANDFILM Edit'
          : item.stage;
      updateAssetById(item.fileId, { stage: nextStage });
      appendSyncLog({
        driveAccount: item.driveAccount,
        driveId: item.driveId,
        action: 'HANDFILM_SEND',
        status: 'OK',
        fileName: item.fileName,
        sizeMB: Number((item.sizeBytes / (1024 * 1024)).toFixed(1)),
        durationMs: 42,
        fileId: item.fileId,
        note: `${mod} · ${payload.handoffId}`,
      });
      awardMomentum(40, mod, { handoffsDispatchedCount: 1 });
    } catch (err: unknown) {
      appendSyncLog({
        driveAccount: item.driveAccount,
        driveId: item.driveId,
        action: 'HANDFILM_SEND',
        status: 'ERROR',
        fileName: item.fileName,
        sizeMB: Number((item.sizeBytes / (1024 * 1024)).toFixed(1)),
        durationMs: 280,
        fileId: item.fileId,
        note: err instanceof Error ? err.message : 'Send failed',
      });
    } finally {
      setDispatchingHandoff(false);
    }
  };

  const handleRetryAllFailed = () => {
    if (failedQueue.length === 0) return;
    setRetryingQueue(true);
    const items = [...failedQueue];
    window.setTimeout(() => {
      items.forEach((item) => {
        appendSyncLog({
          driveAccount: item.driveAccount,
          driveId: item.driveId,
          action: 'RETRY_OK',
          status: 'OK',
          fileName: item.fileName,
          sizeMB: item.sizeMB,
          durationMs: 360,
          attempt: item.attempts + 1,
          fileId: item.fileId,
          note: 'Recovered',
        });
        updateAssetById(item.fileId, { recoveredFromRetry: true });
      });
      setFailedQueue([]);
      awardMomentum(35 * items.length, 'Recovered', { recoveredAssetsCount: items.length });
      setRetryingQueue(false);
    }, 240);
  };

  const handleTestRetry = () => {
    const candidate = selectedAsset || assets[0];
    if (!candidate) return;
    const sizeMb = Number((candidate.sizeBytes / (1024 * 1024)).toFixed(1));
    setFailedQueue((prev) => [
      {
        id: `rq-${Date.now().toString(36)}`,
        fileId: candidate.fileId,
        fileName: candidate.fileName,
        driveId: candidate.driveId,
        driveAccount: candidate.driveAccount,
        sizeMB: sizeMb,
        attempts: 1,
        maxAttempts: 3,
        nextRetryAtMs: Date.now() + 1800,
        lastError: '429 Timeout',
        status: 'WAITING_BACKOFF',
      },
      ...prev.filter((x) => x.fileId !== candidate.fileId),
    ]);
    appendSyncLog({
      driveAccount: candidate.driveAccount,
      driveId: candidate.driveId,
      action: 'RANGE_PROBE',
      status: 'RETRY',
      fileName: candidate.fileName,
      sizeMB: sizeMb,
      durationMs: 920,
      attempt: 1,
      fileId: candidate.fileId,
      note: 'Backoff queued',
    });
  };

  const handleUnlockPassphrase = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passphraseInput.trim().length < 6) {
      setAuthError('Min 6 chars');
      return;
    }
    setAuthBusy(true);
    try {
      await unlockOrClaimVault(passphraseInput.trim());
      setPassphraseInput('');
      onVaultUnlocked();
      appendSyncLog({
        driveAccount: PRIMARY_DRIVE_ACCOUNT,
        driveId: PRIMARY_DRIVE_ID,
        action: 'UNLOCK',
        status: 'OK',
        fileName: 'vault-gate',
        sizeMB: 0,
        durationMs: 32,
        note: 'Verified',
      });
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Unlock failed');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleConnectGoogleDrive = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = await signInGoogleDrive();
      const email = res.user.email || PRIMARY_DRIVE_ACCOUNT;
      onDriveConnected(email);
      setDrives((prev) =>
        prev.map((d) =>
          d.driveId === PRIMARY_DRIVE_ID
            ? { ...d, driveAccount: email, adapterSource: 'drive_oauth' }
            : d
        )
      );
      appendSyncLog({
        driveAccount: email,
        driveId: PRIMARY_DRIVE_ID,
        action: 'OAUTH',
        status: 'OK',
        fileName: 'drive-v3',
        sizeMB: 0,
        durationMs: 380,
        note: 'Connected',
      });
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in cancelled');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAddDrive = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const id =
      newDriveId.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '_') || `DRV_${drives.length + 1}`;
    const endpoint = newDriveEndpointUrl.trim();
    if (newDriveAdapter === 'apps_script' && !isValidAdapterHttpsUrl(endpoint)) {
      setAuthError('Invalid HTTPS URL');
      return;
    }
    const next: LinkedDriveAccount = {
      driveId: id,
      driveAccount: newDriveEmail.trim() || PRIMARY_DRIVE_ACCOUNT,
      label: id,
      folderId: newDriveFolderId.trim() || 'root',
      quotaLabel: 'Linked',
      adapterSource: newDriveAdapter,
      endpointUrl: endpoint || undefined,
    };
    setDrives((prev) => [...prev.filter((d) => d.driveId !== id), next]);
    setActiveDriveFilter(id);
    setNewDriveId('');
    setNewDriveEndpointUrl('');
  };

  const handleSyncDrive = async (drv: LinkedDriveAccount) => {
    setSyncingDriveId(drv.driveId);
    if (drv.adapterSource === 'sample') {
      appendSyncLog({
        driveAccount: drv.driveAccount,
        driveId: drv.driveId,
        action: 'SCAN',
        status: 'OK',
        fileName: drv.driveId,
        sizeMB: 0,
        durationMs: 44,
        note: 'Sample OK',
      });
      setSyncingDriveId(null);
      return;
    }
    try {
      const res = await syncLinkedDriveViaAdapter(drv);
      setCustomAssets((prev) => {
        const map = new Map(prev.map((p) => [p.fileId, p]));
        res.assets.forEach((a) => map.set(a.fileId, a));
        return Array.from(map.values());
      });
      appendSyncLog({
        driveAccount: drv.driveAccount,
        driveId: drv.driveId,
        action: 'SYNC',
        status: 'OK',
        fileName: `${res.assets.length} files`,
        sizeMB: 0,
        durationMs: res.durationMs,
        note: res.adapterUsed,
      });
      awardMomentum(20, 'Synced');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Sync failed';
      setAuthError(msg);
      appendSyncLog({
        driveAccount: drv.driveAccount,
        driveId: drv.driveId,
        action: 'SYNC',
        status: 'RETRY',
        fileName: drv.driveId,
        sizeMB: 0,
        durationMs: 420,
        attempt: 1,
        note: msg,
      });
    } finally {
      setSyncingDriveId(null);
    }
  };

  const multiplier = Math.min(4, 1 + Math.floor(metrics.streakCount / 4));
  const toggleTray = (tab: Exclude<UtilityTrayTab, null>) =>
    setOpenTray((curr) => (curr === tab ? null : tab));

  return (
    <section className="border border-white/[0.12] bg-[#09090B] text-zinc-100 divide-y divide-white/[0.09]">
      {/* 1. SUBDOMAIN ENGINE SWITCHER & STATUS STRIP + HANDFILM TARGET */}
      <div className="px-4 py-2.5 bg-[#0D0D12] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {SUBDOMAIN_ENGINE_HOSTS.map((eng) => {
            const active = activeEngine === eng.mode;
            const health = engineHealth[eng.mode];
            const latencyText = health?.latencyMs ? `${health.latencyMs}ms` : '';
            const statusTone =
              health?.status === 'online'
                ? 'text-emerald-400'
                : health?.status === 'checking'
                  ? 'text-amber-300'
                  : 'text-zinc-500';
            return (
              <button
                key={eng.mode}
                type="button"
                title={`${eng.host} · ${health?.status || 'ready'}${latencyText ? ` (${latencyText})` : ''}`}
                onClick={() => {
                  setActiveEngine(eng.mode);
                  if (eng.mode === 'admin') {
                    onSwitchSubdomain?.('admin');
                  }
                }}
                className={`px-2 py-1 border text-[11px] font-mono cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                  active
                    ? 'bg-zinc-100 border-zinc-100 text-zinc-950 font-semibold'
                    : 'bg-[#111115] border-white/[0.1] text-zinc-300 hover:border-white/[0.28]'
                }`}
              >
                <span>{eng.host}</span>
                {health && (
                  <span className={`tabular-nums ${active ? 'text-zinc-700' : statusTone}`}>
                    {health.status === 'checking'
                      ? '...'
                      : latencyText || (health.status === 'online' ? 'OK' : 'FB')}
                  </span>
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={handlePingEngines}
            disabled={pingingEngines}
            title="Ping subdomain engines"
            aria-label="Ping subdomain engines"
            className="h-7 w-7 border border-white/[0.12] bg-[#111115] text-zinc-300 hover:text-white cursor-pointer inline-flex items-center justify-center shrink-0"
          >
            <Activity className={`w-3.5 h-3.5 ${pingingEngines ? 'animate-spin text-rose-400' : ''}`} />
          </button>
        </div>

        <div className="flex items-center gap-1">
          {HANDFILM_TARGETS.map((mod) => {
            const active = targetModule === mod;
            return (
              <button
                key={mod}
                type="button"
                title={`Target: ${mod}`}
                onClick={() => setTargetModule(mod)}
                className={`px-2.5 py-1 border text-[11px] font-mono cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-rose-600 border-rose-600 text-white font-semibold'
                    : 'bg-[#111115] border-white/[0.1] text-zinc-300 hover:border-white/[0.28]'
                }`}
              >
                {mod}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. COMPACT UNBOXED IDENTITY & SESSION STRIP */}
      <div className="px-4 py-2 bg-[#09090B] flex flex-wrap items-center justify-between gap-4 text-xs font-mono tabular-nums">
        <div className="flex flex-wrap items-center gap-2 text-zinc-400">
          <span className="text-rose-400 font-semibold">{PRIMARY_DRIVE_ACCOUNT}</span>
          <span aria-hidden="true">·</span>
          <span>{assets.length.toLocaleString()} Files</span>
          <span aria-hidden="true">·</span>
          <span>{summaryStats.rawCount.toLocaleString()} Raw</span>
          <span aria-hidden="true">·</span>
          <span className="text-emerald-400">{summaryStats.readyCount.toLocaleString()} Tagged</span>
          <span aria-hidden="true">·</span>
          <span className="text-zinc-300">
            {activeCandidate?.host || 'xvideos-r2.handsandhead.com'}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-rose-400 font-semibold inline-flex items-center gap-1 whitespace-nowrap">
            <Zap className="w-3.5 h-3.5" />
            <span>
              x{multiplier} · {metrics.momentumXp} XP
            </span>
          </span>
          {flashStatus && <span className="text-emerald-400 whitespace-nowrap">{flashStatus}</span>}
        </div>
      </div>

      {/* 3. ACTIVE LONG-VIDEO / STILL SCREENING ENGINE (ACTIVE-ONLY STREAMING) */}
      {selectedAsset && (
        <div className="p-4 bg-[#0B0B0F] space-y-3">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Viewport + Scrub */}
            <div className="lg:col-span-7 space-y-2">
              <div className="relative aspect-video max-h-[340px] w-full bg-black border border-white/[0.12] overflow-hidden flex items-center justify-center">
                {isImageAsset(selectedAsset) ? (
                  <img
                    src={selectedAsset.thumbnailUrl || selectedAsset.streamUrl}
                    alt={selectedAsset.fileName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain bg-black"
                  />
                ) : !deckFallbackMode && activeCandidate ? (
                  <video
                    ref={videoRef}
                    key={`${selectedAsset.fileId}-${activeCandidate.url}`}
                    src={activeCandidate.url}
                    poster={selectedAsset.thumbnailUrl}
                    preload="auto"
                    controls={false}
                    playsInline
                    onClick={togglePlay}
                    onTimeUpdate={(e) => {
                      const t = e.currentTarget.currentTime;
                      setCurrentTime(t);
                      if (
                        loopCut &&
                        selectedAsset.endSec > selectedAsset.startSec &&
                        t >= selectedAsset.endSec
                      ) {
                        e.currentTarget.currentTime = selectedAsset.startSec;
                      }
                    }}
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                    onError={handleVideoError}
                    className="w-full h-full object-contain bg-black cursor-pointer"
                  />
                ) : (
                  <div
                    onClick={togglePlay}
                    className="relative w-full h-full bg-black flex items-center justify-center cursor-pointer select-none"
                  >
                    {selectedAsset.thumbnailUrl && (
                      <img
                        src={selectedAsset.thumbnailUrl}
                        alt={selectedAsset.fileName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain opacity-65"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent flex flex-col items-center justify-end pb-4 gap-1">
                      <div className="font-mono text-2xl sm:text-3xl font-bold text-white tabular-nums">
                        {formatTimecode(currentTime)} / {formatTimecode(selectedAsset.durationSec)}
                      </div>
                      <div className="text-[11px] font-mono text-zinc-300 tabular-nums">
                        [{selectedAsset.startSec.toFixed(1)}s &rarr; {selectedAsset.endSec.toFixed(1)}s]
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Byte-Range Timecode Scrub Bar */}
              <div
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  seekTo(ratio * (selectedAsset.durationSec || 60));
                }}
                title="Scrub timeline"
                className="relative h-5 bg-[#111115] border border-white/[0.12] cursor-pointer select-none"
              >
                <div
                  className="absolute top-0 bottom-0 bg-rose-600/35 border-x border-rose-500"
                  style={{
                    left: `${Math.min(
                      100,
                      (selectedAsset.startSec / Math.max(1, selectedAsset.durationSec)) * 100
                    )}%`,
                    width: `${Math.max(
                      1,
                      ((selectedAsset.endSec - selectedAsset.startSec) /
                        Math.max(1, selectedAsset.durationSec)) *
                        100
                    )}%`,
                  }}
                />
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-white"
                  style={{
                    left: `${Math.min(
                      100,
                      (currentTime / Math.max(1, selectedAsset.durationSec)) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>

            {/* Active Asset Transport, Speed, I/O, Monetize Tag Icons & HANDFILM Dispatch */}
            <div className="lg:col-span-5 space-y-3 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-display font-bold text-white truncate">
                    {selectedAsset.fileName}
                  </div>
                  <div className="text-[11px] font-mono text-zinc-400 tabular-nums flex items-center gap-1.5">
                    <span>{formatCompactDuration(selectedAsset.durationSec)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatBytesCompact(selectedAsset.sizeBytes)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedAsset.driveId}</span>
                  </div>
                </div>
              </div>

              {/* Fast Long-Video Seek & Speed Controls */}
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  title="Seek back 60s"
                  onClick={() => seekTo(currentTime - 60)}
                  className="h-8 px-2 bg-[#111115] border border-white/[0.12] text-[11px] font-mono text-zinc-200 hover:border-white/[0.3] cursor-pointer"
                >
                  -60s
                </button>
                <button
                  type="button"
                  title="Seek back 10s"
                  onClick={() => seekTo(currentTime - 10)}
                  className="h-8 px-2 bg-[#111115] border border-white/[0.12] text-[11px] font-mono text-zinc-200 hover:border-white/[0.3] cursor-pointer"
                >
                  -10s
                </button>
                <button
                  type="button"
                  title={isPlaying ? 'Pause' : 'Play'}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  onClick={togglePlay}
                  className="h-8 w-9 bg-zinc-100 hover:bg-white text-zinc-950 cursor-pointer inline-flex items-center justify-center"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  title="Seek forward 10s"
                  onClick={() => seekTo(currentTime + 10)}
                  className="h-8 px-2 bg-[#111115] border border-white/[0.12] text-[11px] font-mono text-zinc-200 hover:border-white/[0.3] cursor-pointer"
                >
                  +10s
                </button>
                <button
                  type="button"
                  title="Seek forward 60s"
                  onClick={() => seekTo(currentTime + 60)}
                  className="h-8 px-2 bg-[#111115] border border-white/[0.12] text-[11px] font-mono text-zinc-200 hover:border-white/[0.3] cursor-pointer"
                >
                  +60s
                </button>

                <div className="ml-auto flex items-center gap-0.5 border border-white/[0.12] bg-[#111115] p-0.5">
                  {SPEED_OPTIONS.map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      title={`Speed ${spd}x`}
                      onClick={() => setPlaybackRate(spd)}
                      className={`px-1.5 py-0.5 text-[11px] font-mono cursor-pointer ${
                        playbackRate === spd
                          ? 'bg-zinc-100 text-zinc-950 font-semibold'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>

              {/* I / O Clip Markers & Time Inputs */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  title="Mark In (I)"
                  onClick={markIn}
                  className="h-8 px-2.5 bg-[#111115] border border-white/[0.12] hover:border-rose-500 text-xs font-mono text-rose-300 font-semibold cursor-pointer"
                >
                  I
                </button>
                <button
                  type="button"
                  title="Mark Out (O)"
                  onClick={markOut}
                  className="h-8 px-2.5 bg-[#111115] border border-white/[0.12] hover:border-rose-500 text-xs font-mono text-rose-300 font-semibold cursor-pointer"
                >
                  O
                </button>
                <button
                  type="button"
                  title="Loop Cut"
                  aria-label="Loop Cut"
                  onClick={() => setLoopCut((v) => !v)}
                  className={`h-8 w-8 border cursor-pointer inline-flex items-center justify-center ${
                    loopCut
                      ? 'bg-rose-600/20 border-rose-500 text-rose-200'
                      : 'bg-[#111115] border-white/[0.12] text-zinc-400 hover:text-white'
                  }`}
                >
                  <Repeat className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Reset In/Out"
                  aria-label="Reset In/Out"
                  onClick={() =>
                    updateSelectedAsset({ startSec: 0, endSec: selectedAsset.durationSec })
                  }
                  className="h-8 w-8 bg-[#111115] border border-white/[0.12] text-zinc-400 hover:text-white cursor-pointer inline-flex items-center justify-center"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>

                <input
                  type="number"
                  step="0.5"
                  min={0}
                  max={selectedAsset.durationSec}
                  value={selectedAsset.startSec}
                  onChange={(e) =>
                    updateSelectedAsset({ startSec: Math.max(0, Number(e.target.value)) })
                  }
                  title="In seconds"
                  aria-label="In seconds"
                  className="w-16 h-8 px-2 bg-[#111115] border border-white/[0.12] text-xs font-mono text-white tabular-nums"
                />
                <span className="text-zinc-500 text-xs">&rarr;</span>
                <input
                  type="number"
                  step="0.5"
                  min={0.5}
                  max={selectedAsset.durationSec}
                  value={selectedAsset.endSec}
                  onChange={(e) =>
                    updateSelectedAsset({
                      endSec: Math.max(selectedAsset.startSec + 0.5, Number(e.target.value)),
                    })
                  }
                  title="Out seconds"
                  aria-label="Out seconds"
                  className="w-16 h-8 px-2 bg-[#111115] border border-white/[0.12] text-xs font-mono text-white tabular-nums"
                />
              </div>

              {/* Monetize Tag Icons & Pipeline Stage */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {MONETIZE_TAGS.map((tag) => {
                    const active = selectedAsset.tags.includes(tag);
                    const { Icon } = TAG_ICON_META[tag];
                    return (
                      <button
                        key={tag}
                        type="button"
                        title={tag}
                        aria-label={tag}
                        onClick={() => handleToggleTag(selectedAsset, tag)}
                        className={`h-8 w-8 border cursor-pointer inline-flex items-center justify-center transition-colors ${
                          active
                            ? 'bg-emerald-600 border-emerald-500 text-white'
                            : 'bg-[#111115] border-white/[0.12] text-zinc-400 hover:text-white'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1">
                  {MONETIZE_PIPELINE_STAGES.map((st) => {
                    const active = selectedAsset.stage === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        title={st}
                        onClick={() => updateSelectedAsset({ stage: st })}
                        className={`h-8 px-2 border text-[11px] font-mono cursor-pointer ${
                          active
                            ? 'bg-zinc-100 border-zinc-100 text-zinc-950 font-semibold'
                            : 'bg-[#111115] border-white/[0.12] text-zinc-400 hover:text-white'
                        }`}
                      >
                        {SHORT_STAGE_LABELS[st]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Offer Input + Icon-Only Save & One-Click HANDFILM Send */}
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={selectedAsset.targetOfferOrProject}
                  onChange={(e) => updateSelectedAsset({ targetOfferOrProject: e.target.value })}
                  placeholder="Offer / Project"
                  className="h-9 flex-1 min-w-0 px-2.5 bg-[#111115] border border-white/[0.12] text-xs text-white focus:outline-none focus:border-rose-500"
                />
                <button
                  type="button"
                  title="Mark Clip"
                  aria-label="Mark Clip"
                  onClick={() => handleSaveClip(selectedAsset)}
                  className="h-9 w-9 bg-[#111115] border border-white/[0.2] hover:border-white text-white cursor-pointer inline-flex items-center justify-center shrink-0"
                >
                  <BookmarkCheck className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title={`Send to ${targetModule}`}
                  disabled={dispatchingHandoff}
                  onClick={() => handleSendHandfilm(selectedAsset, targetModule)}
                  className="h-9 px-3 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{targetModule}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. BIG VAULT SECTION (MAIN WORKSPACE FOR THOUSANDS OF VIDEOS & STILL IMAGES) */}
      <div className="p-4 bg-[#09090B] space-y-3">
        {/* Vault Browser Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveDriveFilter('ALL')}
              className={`h-8 px-2.5 border text-[11px] font-mono cursor-pointer whitespace-nowrap ${
                activeDriveFilter === 'ALL'
                  ? 'bg-zinc-100 border-zinc-100 text-zinc-950 font-semibold'
                  : 'bg-[#111115] border-white/[0.1] text-zinc-400 hover:text-white'
              }`}
            >
              All ({assets.length.toLocaleString()})
            </button>
            {drives.map((drv) => (
              <button
                key={drv.driveId}
                type="button"
                onClick={() => setActiveDriveFilter(drv.driveId)}
                className={`h-8 px-2.5 border text-[11px] font-mono cursor-pointer whitespace-nowrap ${
                  activeDriveFilter === drv.driveId
                    ? 'bg-zinc-100 border-zinc-100 text-zinc-950 font-semibold'
                    : 'bg-[#111115] border-white/[0.1] text-zinc-400 hover:text-white'
                }`}
              >
                {drv.driveId}
              </button>
            ))}

            <div className="flex items-center gap-0.5 ml-1 border border-white/[0.12] bg-[#111115] p-0.5">
              <button
                type="button"
                title="All media"
                onClick={() => setMediaFilter('all')}
                className={`h-7 px-2 text-[11px] font-mono cursor-pointer ${
                  mediaFilter === 'all' ? 'bg-zinc-100 text-zinc-950 font-semibold' : 'text-zinc-400'
                }`}
              >
                All
              </button>
              <button
                type="button"
                title="Videos only"
                aria-label="Videos only"
                onClick={() => setMediaFilter('video')}
                className={`h-7 w-7 cursor-pointer inline-flex items-center justify-center ${
                  mediaFilter === 'video' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <VideoIcon className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Images only"
                aria-label="Images only"
                onClick={() => setMediaFilter('image')}
                className={`h-7 w-7 cursor-pointer inline-flex items-center justify-center ${
                  mediaFilter === 'image' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="text"
              value={librarySearch}
              onChange={(e) => setLibrarySearch(e.target.value)}
              placeholder="Search 2,400+ files"
              className="h-8 w-44 sm:w-56 px-2.5 bg-[#111115] border border-white/[0.12] text-xs text-white focus:outline-none focus:border-rose-500"
            />
            <span className="text-[11px] font-mono text-zinc-400 tabular-nums px-1.5">
              {safePage}/{totalPages} ({filteredAssets.length.toLocaleString()})
            </span>
            <button
              type="button"
              title="First page"
              aria-label="First page"
              disabled={safePage <= 1}
              onClick={() => setPage(1)}
              className="h-8 w-8 border border-white/[0.12] bg-[#111115] text-zinc-300 hover:text-white disabled:opacity-35 cursor-pointer inline-flex items-center justify-center"
            >
              <ChevronsLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Previous page"
              aria-label="Previous page"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-8 w-8 border border-white/[0.12] bg-[#111115] text-zinc-300 hover:text-white disabled:opacity-35 cursor-pointer inline-flex items-center justify-center"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Next page"
              aria-label="Next page"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-8 w-8 border border-white/[0.12] bg-[#111115] text-zinc-300 hover:text-white disabled:opacity-35 cursor-pointer inline-flex items-center justify-center"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Last page"
              aria-label="Last page"
              disabled={safePage >= totalPages}
              onClick={() => setPage(totalPages)}
              className="h-8 w-8 border border-white/[0.12] bg-[#111115] text-zinc-300 hover:text-white disabled:opacity-35 cursor-pointer inline-flex items-center justify-center"
            >
              <ChevronsRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Paginated Big object-contain Grid */}
        {pagedAssets.length === 0 ? (
          <div className="py-14 border border-white/[0.08] bg-[#0B0B0F] text-center space-y-2">
            <div className="text-xs font-mono text-zinc-400">No matching files</div>
            <button
              type="button"
              onClick={() => {
                setLibrarySearch('');
                setActiveDriveFilter('ALL');
                setMediaFilter('all');
                setStageFilter('ALL');
              }}
              className="px-3 py-1.5 border border-white/[0.15] text-xs font-mono text-white cursor-pointer"
            >
              Reset
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {pagedAssets.map((item) => {
              const isSelected = selectedAsset?.fileId === item.fileId;
              const isImg = isImageAsset(item);
              const previewHost =
                SUBDOMAIN_ENGINE_HOSTS.find((e) => e.mode === activeEngine)?.host ||
                'xvideos-r2.handsandhead.com';
              let previewUrl = item.streamUrl;
              try {
                if (!isImg && item.streamUrl.startsWith('http')) {
                  const u = new URL(item.streamUrl);
                  if (activeEngine !== 'admin' && activeEngine !== 'bridge') {
                    u.hostname = previewHost;
                  }
                  previewUrl = u.toString();
                }
              } catch {}

              return (
                <div
                  key={item.fileId}
                  onClick={() => setSelectedFileId(item.fileId)}
                  className={`border transition-colors cursor-pointer flex flex-col bg-[#0D0D12] ${
                    isSelected
                      ? 'border-rose-500 bg-[#130D11]'
                      : 'border-white/[0.1] hover:border-white/[0.24]'
                  }`}
                >
                  <VaultGridThumb item={item} previewSrc={previewUrl} />

                  <div className="p-2.5 flex items-center justify-between gap-2 border-t border-white/[0.08]">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-xs font-medium text-white truncate" title={item.fileName}>
                        {item.fileName}
                      </div>
                      <div className="text-[11px] font-mono text-zinc-400 tabular-nums truncate flex items-center gap-1.5">
                        <span>{isImg ? 'IMG' : formatCompactDuration(item.durationSec)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatBytesCompact(item.sizeBytes)}</span>
                        {item.tags.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-400">{item.tags.length}T</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Icon-only quick actions */}
                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        title="Load in player"
                        aria-label="Load in player"
                        onClick={() => setSelectedFileId(item.fileId)}
                        className="h-7 w-7 border border-white/[0.12] bg-[#111115] text-zinc-300 hover:text-white cursor-pointer inline-flex items-center justify-center"
                      >
                        <Play className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        title="Harvest clip"
                        aria-label="Harvest clip"
                        onClick={() => handleSaveClip(item)}
                        className="h-7 w-7 border border-white/[0.12] bg-[#111115] text-zinc-300 hover:text-emerald-400 cursor-pointer inline-flex items-center justify-center"
                      >
                        <Scissors className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        title={`Send to ${targetModule}`}
                        aria-label={`Send to ${targetModule}`}
                        onClick={() => handleSendHandfilm(item, targetModule)}
                        className="h-7 w-7 border border-rose-500/40 bg-rose-600/20 text-rose-200 hover:bg-rose-600 hover:text-white cursor-pointer inline-flex items-center justify-center"
                      >
                        <Send className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 5. COLLAPSED BOTTOM UTILITY TRAY (ICON-ONLY + ULTRA-LOW TEXT) */}
      <div className="bg-[#0D0D12]">
        <div className="px-4 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'filters' as const, title: 'Filters', Icon: Filter },
                { id: 'logs' as const, title: `Logs (${logs.length})`, Icon: Terminal },
                { id: 'retries' as const, title: `Retries (${failedQueue.length})`, Icon: RefreshCw },
                { id: 'json' as const, title: 'Raw JSON', Icon: Code2 },
                { id: 'adapters' as const, title: 'Drive Auth', Icon: KeyRound },
              ] as const
            ).map(({ id, title, Icon }) => {
              const active = openTray === id;
              return (
                <button
                  key={id}
                  type="button"
                  title={title}
                  aria-label={title}
                  onClick={() => toggleTray(id)}
                  className={`h-8 px-2.5 border text-[11px] font-mono cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                    active
                      ? 'bg-zinc-100 border-zinc-100 text-zinc-950 font-semibold'
                      : 'bg-[#111115] border-white/[0.1] text-zinc-300 hover:border-white/[0.28]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{title}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {failedQueue.length > 0 && (
              <button
                type="button"
                title={`Retry Failed (${failedQueue.length})`}
                onClick={handleRetryAllFailed}
                disabled={retryingQueue}
                className="h-8 px-2.5 bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-mono cursor-pointer inline-flex items-center gap-1"
              >
                <RefreshCw className={`w-3 h-3 ${retryingQueue ? 'animate-spin' : ''}`} />
                <span>Retry ({failedQueue.length})</span>
              </button>
            )}
            {openTray && (
              <button
                type="button"
                title="Collapse"
                onClick={() => setOpenTray(null)}
                className="h-8 px-2.5 text-[11px] font-mono text-zinc-400 hover:text-white cursor-pointer inline-flex items-center gap-1"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>Hide</span>
              </button>
            )}
          </div>
        </div>

        {/* Filters */}
        {openTray === 'filters' && (
          <div className="p-4 border-t border-white/[0.08] bg-[#09090B] flex flex-wrap items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'modified' | 'size' | 'duration')}
              aria-label="Sort"
              className="h-8 px-2 bg-[#111115] border border-white/[0.12] text-xs font-mono text-zinc-200"
            >
              <option value="modified">Newest</option>
              <option value="size">Largest</option>
              <option value="duration">Longest</option>
            </select>
            <button
              type="button"
              onClick={() => setStageFilter('ALL')}
              className={`h-8 px-2.5 border text-xs font-mono cursor-pointer ${
                stageFilter === 'ALL'
                  ? 'bg-zinc-100 text-zinc-950 font-semibold'
                  : 'bg-[#111115] border-white/[0.1] text-zinc-300'
              }`}
            >
              All
            </button>
            {MONETIZE_PIPELINE_STAGES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStageFilter(st)}
                className={`h-8 px-2.5 border text-xs font-mono cursor-pointer ${
                  stageFilter === st
                    ? 'bg-rose-600 border-rose-600 text-white font-semibold'
                    : 'bg-[#111115] border-white/[0.1] text-zinc-300'
                }`}
              >
                {SHORT_STAGE_LABELS[st]}
              </button>
            ))}
          </div>
        )}

        {/* Logs */}
        {openTray === 'logs' && (
          <div className="border-t border-white/[0.08] bg-[#09090B] divide-y divide-white/[0.08]">
            <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['ALL', 'OK', 'RETRY', 'ERROR'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setLogStatusFilter(st)}
                    className={`px-2.5 py-1 border text-xs font-mono cursor-pointer ${
                      logStatusFilter === st
                        ? 'bg-zinc-100 border-zinc-100 text-zinc-950 font-semibold'
                        : 'bg-[#111115] border-white/[0.1] text-zinc-300'
                    }`}
                  >
                    {st}
                  </button>
                ))}
                <select
                  value={logDriveFilter}
                  onChange={(e) => setLogDriveFilter(e.target.value)}
                  aria-label="Drive log filter"
                  className="h-7 px-2 bg-[#111115] border border-white/[0.12] text-xs font-mono text-zinc-200"
                >
                  <option value="ALL">All Drives</option>
                  {drives.map((d) => (
                    <option key={d.driveId} value={d.driveId}>
                      {d.driveId}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  placeholder="Filter logs"
                  className="h-7 w-40 px-2 bg-[#111115] border border-white/[0.12] text-xs text-white"
                />
              </div>

              <div className="flex items-center gap-2 text-xs font-mono">
                <span className="text-zinc-500 tabular-nums">Rotated: {rotatedArchiveCount}</span>
                <button
                  type="button"
                  title="Export JSON"
                  onClick={() => exportSyncLogsToJson(filteredLogs)}
                  className="px-2.5 py-1 bg-[#111115] border border-white/[0.12] text-zinc-200 cursor-pointer inline-flex items-center gap-1"
                >
                  <Download className="w-3 h-3" />
                  <span>JSON</span>
                </button>
                <button
                  type="button"
                  title="Export CSV"
                  onClick={() => exportSyncLogsToCsv(filteredLogs)}
                  className="px-2.5 py-1 bg-[#111115] border border-white/[0.12] text-zinc-200 cursor-pointer inline-flex items-center gap-1"
                >
                  <Upload className="w-3 h-3" />
                  <span>CSV</span>
                </button>
              </div>
            </div>

            <div className="max-h-56 overflow-auto">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead className="sticky top-0 bg-[#0D0D12] border-b border-white/[0.1] text-[11px] text-zinc-500">
                  <tr>
                    <th className="py-1.5 px-3">timestamp</th>
                    <th className="py-1.5 px-3">driveAccount</th>
                    <th className="py-1.5 px-3">driveId</th>
                    <th className="py-1.5 px-3">action</th>
                    <th className="py-1.5 px-3">status</th>
                    <th className="py-1.5 px-3">fileName</th>
                    <th className="py-1.5 px-3 text-right">sizeMB</th>
                    <th className="py-1.5 px-3 text-right">ms</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] tabular-nums">
                  {filteredLogs.map((l) => (
                    <tr key={l.id} className="hover:bg-white/[0.03]">
                      <td className="py-1.5 px-3 text-zinc-500">{l.timestamp.slice(11, 19)}</td>
                      <td className="py-1.5 px-3 text-zinc-300">{l.driveAccount}</td>
                      <td className="py-1.5 px-3 text-zinc-400">{l.driveId}</td>
                      <td className="py-1.5 px-3 text-zinc-200">{l.action}</td>
                      <td
                        className={`py-1.5 px-3 font-semibold ${
                          l.status === 'OK'
                            ? 'text-emerald-400'
                            : l.status === 'RETRY'
                              ? 'text-amber-300'
                              : 'text-rose-400'
                        }`}
                      >
                        {l.status}
                      </td>
                      <td className="py-1.5 px-3 text-zinc-200 max-w-[180px] truncate">{l.fileName}</td>
                      <td className="py-1.5 px-3 text-right text-zinc-300">{l.sizeMB.toFixed(1)}</td>
                      <td className="py-1.5 px-3 text-right text-zinc-400">{l.durationMs}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Retries */}
        {openTray === 'retries' && (
          <div className="p-4 border-t border-white/[0.08] bg-[#09090B] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-mono text-zinc-300 tabular-nums">
                Queue: {failedQueue.length} · Recovered: {metrics.recoveredAssetsCount}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleTestRetry}
                  className="px-3 py-1 bg-[#111115] border border-white/[0.14] text-xs font-mono text-amber-300 cursor-pointer"
                >
                  Test Backoff
                </button>
                {failedQueue.length > 0 && (
                  <button
                    type="button"
                    onClick={handleRetryAllFailed}
                    disabled={retryingQueue}
                    className="px-3 py-1 bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Retry Failed
                  </button>
                )}
              </div>
            </div>
            {failedQueue.length > 0 && (
              <div className="divide-y divide-white/[0.06] border border-white/[0.1]">
                {failedQueue.map((q) => (
                  <div
                    key={q.id}
                    className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums"
                  >
                    <span className="text-zinc-200 truncate">{q.fileName}</span>
                    <span className="text-zinc-400">
                      {q.driveId} · {q.attempts}/{q.maxAttempts} · {q.lastError}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Raw JSON */}
        {openTray === 'json' && handfilmPayload && (
          <div className="p-4 border-t border-white/[0.08] bg-[#09090B] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-zinc-400">HANDFILM v1.0</span>
              <button
                type="button"
                title="Copy JSON"
                onClick={handleCopyHandoff}
                className="px-2.5 py-1 bg-[#111115] border border-white/[0.14] text-xs font-mono text-zinc-200 cursor-pointer inline-flex items-center gap-1"
              >
                {copiedHandoff ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                <span>{copiedHandoff ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <pre className="p-3 bg-[#111115] border border-white/[0.1] text-[11px] font-mono text-zinc-300 overflow-x-auto max-h-52">
              {JSON.stringify(handfilmPayload, null, 2)}
            </pre>
          </div>
        )}

        {/* Adapters & Drive Auth */}
        {openTray === 'adapters' && (
          <div className="p-4 border-t border-white/[0.08] bg-[#09090B] space-y-3">
            {authError && (
              <div className="p-2 border border-rose-500/50 bg-rose-950/30 text-xs font-mono text-rose-200">
                {authError}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {!vaultUnlocked ? (
                <form onSubmit={handleUnlockPassphrase} className="flex items-center gap-2">
                  <input
                    type="password"
                    value={passphraseInput}
                    onChange={(e) => setPassphraseInput(e.target.value)}
                    placeholder={authStatus.requiresFirstRunClaim ? 'Set passcode' : 'Passcode'}
                    className="h-8 w-44 px-2.5 bg-[#111115] border border-white/[0.12] text-xs text-white"
                  />
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="h-8 px-3 bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Unlock
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={handleConnectGoogleDrive}
                  disabled={authBusy}
                  className="h-8 px-3 bg-white text-[#1f1f1f] text-xs font-medium cursor-pointer inline-flex items-center gap-1.5"
                >
                  <HardDrive className="w-3.5 h-3.5" />
                  <span>{driveConnected ? 'Switch OAuth' : 'Google Drive'}</span>
                </button>
              )}

              {drives.map((drv) => (
                <button
                  key={drv.driveId}
                  type="button"
                  onClick={() => handleSyncDrive(drv)}
                  disabled={syncingDriveId === drv.driveId}
                  className="h-8 px-2.5 bg-[#111115] border border-white/[0.12] text-xs font-mono text-zinc-200 cursor-pointer inline-flex items-center gap-1"
                >
                  <RefreshCw
                    className={`w-3 h-3 ${syncingDriveId === drv.driveId ? 'animate-spin' : ''}`}
                  />
                  <span>Sync {drv.driveId}</span>
                </button>
              ))}
            </div>

            <form onSubmit={handleAddDrive} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={newDriveId}
                onChange={(e) => setNewDriveId(e.target.value)}
                placeholder="Drive ID"
                className="h-8 w-28 px-2 bg-[#111115] border border-white/[0.12] text-xs font-mono text-white"
              />
              <input
                type="email"
                value={newDriveEmail}
                onChange={(e) => setNewDriveEmail(e.target.value)}
                placeholder="Email"
                className="h-8 w-44 px-2 bg-[#111115] border border-white/[0.12] text-xs font-mono text-white"
              />
              <select
                value={newDriveAdapter}
                onChange={(e) => setNewDriveAdapter(e.target.value as DriveAdapterSource)}
                aria-label="Adapter"
                className="h-8 px-2 bg-[#111115] border border-white/[0.12] text-xs font-mono text-white"
              >
                <option value="apps_script">Apps Script</option>
                <option value="drive_oauth">Drive API</option>
                <option value="sample">Sample</option>
              </select>
              <input
                type="text"
                value={newDriveFolderId}
                onChange={(e) => setNewDriveFolderId(e.target.value)}
                placeholder="Folder ID"
                className="h-8 w-28 px-2 bg-[#111115] border border-white/[0.12] text-xs font-mono text-white"
              />
              {newDriveAdapter === 'apps_script' && (
                <input
                  type="url"
                  value={newDriveEndpointUrl}
                  onChange={(e) => setNewDriveEndpointUrl(e.target.value)}
                  placeholder="https://script.google.com/..."
                  className="h-8 flex-1 min-w-[180px] px-2 bg-[#111115] border border-white/[0.12] text-xs font-mono text-white"
                />
              )}
              <button
                type="submit"
                className="h-8 px-3 bg-zinc-100 text-zinc-950 text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Link</span>
              </button>
            </form>
          </div>
        )}
      </div>
    </section>
  );
};
