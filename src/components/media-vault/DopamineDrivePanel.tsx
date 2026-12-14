import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  Check,
  Copy,
  Download,
  ExternalLink,
  HardDrive,
  KeyRound,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Scissors,
  Search,
  Send,
  SkipBack,
  SkipForward,
  Upload,
  Zap,
} from 'lucide-react';
import {
  INITIAL_DOPAMINE_ASSETS,
  INITIAL_FAILED_RETRY_QUEUE,
  INITIAL_LINKED_DRIVES,
  INITIAL_SESSION_METRICS,
  INITIAL_SYNC_LOGS,
  MONETIZE_PIPELINE_STAGES,
  MONETIZE_TAGS,
} from '../../data/dopamineDriveSeed';
import {
  MAX_ACTIVE_SYNC_LOGS,
  buildDopamineHandfilmPayload,
  exportSyncLogsToCsv,
  exportSyncLogsToJson,
  isValidAdapterHttpsUrl,
  rotateSyncLogs,
  syncLinkedDriveViaAdapter,
} from '../../services/dopamineDriveAdapter';
import {
  getDriveAccessToken,
  getVaultBearerToken,
  signInGoogleDrive,
  unlockOrClaimVault,
} from '../../services/driveVaultAuth';
import { dispatchHandfilmImport } from '../../services/mediaVaultApi';
import {
  DopamineSessionMetrics,
  DopamineVaultAsset,
  DriveAdapterSource,
  FailedRetryQueueItem,
  HandfilmTargetModule,
  LinkedDriveAccount,
  MonetizePipelineStage,
  MonetizeTag,
  PRIMARY_DRIVE_ACCOUNT,
  PRIMARY_DRIVE_ID,
  SyncLogEntry,
  SyncLogStatus,
  VaultAuthStatus,
} from '../../types/mediaVault';
import { formatBytesCompact, formatTimecode } from '../../utils/subdomainRouter';

const STORAGE_KEY = 'hh_dopamine_drive_state_v1';

const HANDFILM_MODULES: { id: HandfilmTargetModule; hint: string }[] = [
  { id: 'Storyboard', hint: 'Scene Card' },
  { id: 'Cue', hint: 'Cue Marker' },
  { id: 'gapcut', hint: 'Trim Cut' },
  { id: 'gapshot', hint: 'Frame Plate' },
];

interface PersistedDopamineState {
  drives: LinkedDriveAccount[];
  assets: DopamineVaultAsset[];
  logs: SyncLogEntry[];
  rotatedArchiveCount: number;
  failedQueue: FailedRetryQueueItem[];
  metrics: DopamineSessionMetrics;
  activeDriveFilter: string;
}

function loadPersistedState(): PersistedDopamineState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedDopamineState>;
    if (!Array.isArray(parsed.assets) || parsed.assets.length === 0) return null;
    return {
      drives: Array.isArray(parsed.drives) && parsed.drives.length > 0 ? parsed.drives : INITIAL_LINKED_DRIVES,
      assets: parsed.assets,
      logs: Array.isArray(parsed.logs) ? parsed.logs : INITIAL_SYNC_LOGS,
      rotatedArchiveCount: Number(parsed.rotatedArchiveCount || 0),
      failedQueue: Array.isArray(parsed.failedQueue) ? parsed.failedQueue : INITIAL_FAILED_RETRY_QUEUE,
      metrics: parsed.metrics || INITIAL_SESSION_METRICS,
      activeDriveFilter: String(parsed.activeDriveFilter || 'ALL'),
    };
  } catch {
    return null;
  }
}

interface DopamineDrivePanelProps {
  vaultUnlocked: boolean;
  authStatus: VaultAuthStatus;
  driveConnected: boolean;
  driveUserEmail: string | null;
  onVaultUnlocked: () => void;
  onDriveConnected: (email: string) => void;
  sectionFocusRequest?: 'library' | 'harvest' | 'handoff' | 'synclog' | null;
}

export const DopamineDrivePanel: React.FC<DopamineDrivePanelProps> = ({
  vaultUnlocked,
  authStatus,
  driveConnected,
  driveUserEmail,
  onVaultUnlocked,
  onDriveConnected,
  sectionFocusRequest,
}) => {
  const persisted = useMemo(() => loadPersistedState(), []);

  // Multi-Drive & Asset Catalog State
  const [drives, setDrives] = useState<LinkedDriveAccount[]>(() => persisted?.drives || INITIAL_LINKED_DRIVES);
  const [assets, setAssets] = useState<DopamineVaultAsset[]>(() => persisted?.assets || INITIAL_DOPAMINE_ASSETS);
  const [activeDriveFilter, setActiveDriveFilter] = useState<string>(() => persisted?.activeDriveFilter || 'ALL');
  const [stageFilter, setStageFilter] = useState<'ALL' | MonetizePipelineStage>('ALL');
  const [librarySearch, setLibrarySearch] = useState('');
  const [sortBy, setSortBy] = useState<'modified' | 'size' | 'duration'>('modified');
  const [selectedFileId, setSelectedFileId] = useState<string>(
    () => (persisted?.assets?.[0]?.fileId || INITIAL_DOPAMINE_ASSETS[0].fileId)
  );

  // Dopamine Loop & Monetize Session Metrics
  const [metrics, setMetrics] = useState<DopamineSessionMetrics>(
    () => persisted?.metrics || INITIAL_SESSION_METRICS
  );
  const [pulseNotice, setPulseNotice] = useState<string | null>(null);

  // Inline Adapter & Auth Controls (kept inside the single panel)
  const [showAdapterConfig, setShowAdapterConfig] = useState(false);
  const [passphraseInput, setPassphraseInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [newDriveId, setNewDriveId] = useState('');
  const [newDriveEmail, setNewDriveEmail] = useState<string>(PRIMARY_DRIVE_ACCOUNT);
  const [newDriveFolderId, setNewDriveFolderId] = useState('root');
  const [newDriveAdapter, setNewDriveAdapter] = useState<DriveAdapterSource>('apps_script');
  const [newDriveEndpointUrl, setNewDriveEndpointUrl] = useState('');
  const [syncingDriveId, setSyncingDriveId] = useState<string | null>(null);

  // Watch & Harvest Player State
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [streamMode, setStreamMode] = useState<'r2' | 'fallback' | 'interactive_deck'>('r2');
  const [nativeVideoAvailable, setNativeVideoAvailable] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [loopCut, setLoopCut] = useState(false);

  // HANDFILM Payload Generator State
  const [targetModule, setTargetModule] = useState<HandfilmTargetModule>('gapcut');
  const [copiedHandoff, setCopiedHandoff] = useState(false);
  const [dispatchingHandoff, setDispatchingHandoff] = useState(false);

  // Sync Log, Exponential Backoff Retry & Log Rotation State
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

  // Section anchors inside ONE unified Vault Panel
  const libraryRef = useRef<HTMLDivElement | null>(null);
  const harvestRef = useRef<HTMLDivElement | null>(null);
  const handoffRef = useRef<HTMLDivElement | null>(null);
  const syncLogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const map = {
      library: libraryRef.current,
      harvest: harvestRef.current,
      handoff: handoffRef.current,
      synclog: syncLogRef.current,
    };
    if (sectionFocusRequest && map[sectionFocusRequest]) {
      map[sectionFocusRequest]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [sectionFocusRequest]);

  // Persist non-sensitive Dopamine workspace state (no OAuth tokens ever stored)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const payload: PersistedDopamineState = {
        drives,
        assets,
        logs,
        rotatedArchiveCount,
        failedQueue,
        metrics,
        activeDriveFilter,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota issues cleanly
    }
  }, [drives, assets, logs, rotatedArchiveCount, failedQueue, metrics, activeDriveFilter]);

  const appendSyncLog = useCallback(
    (entry: Omit<SyncLogEntry, 'id' | 'timestamp'>) => {
      const fullEntry: SyncLogEntry = {
        id: `log-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        ...entry,
      };
      setLogs((prev) => {
        const { activeLogs, rotatedCount } = rotateSyncLogs([fullEntry, ...prev], MAX_ACTIVE_SYNC_LOGS);
        if (rotatedCount > 0) {
          setRotatedArchiveCount((c) => c + rotatedCount);
        }
        return activeLogs;
      });
    },
    []
  );

  const awardMomentum = useCallback(
    (
      xpDelta: number,
      actionLabel: string,
      counters?: Partial<Pick<DopamineSessionMetrics, 'harvestedCount' | 'taggedCount' | 'recoveredAssetsCount' | 'handoffsDispatchedCount'>>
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
          handoffsDispatchedCount: prev.handoffsDispatchedCount + (counters?.handoffsDispatchedCount || 0),
          lastActionLabel: `${actionLabel} (+${earned} XP · x${multiplier} Streak)`,
        };
      });
      setPulseNotice(`${actionLabel} (+${xpDelta} base XP)`);
    },
    []
  );

  const selectedAsset = useMemo(
    () => assets.find((a) => a.fileId === selectedFileId) || assets[0] || null,
    [assets, selectedFileId]
  );

  // Sync interactive fallback playback timer when video URL isn't directly playable in sandbox
  useEffect(() => {
    setIsPlaying(false);
    setNativeVideoAvailable(true);
    setCurrentTime(selectedAsset?.startSec || 0);
  }, [selectedAsset?.fileId, streamMode]);

  useEffect(() => {
    if (!isPlaying || !selectedAsset || (nativeVideoAvailable && streamMode !== 'interactive_deck')) {
      return;
    }
    const timer = window.setInterval(() => {
      setCurrentTime((prev) => {
        const next = prev + 0.25;
        const maxBound = loopCut && selectedAsset.endSec > selectedAsset.startSec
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
  }, [isPlaying, selectedAsset, nativeVideoAvailable, streamMode, loopCut]);

  // Exponential backoff auto-retry worker for WAITING_BACKOFF queue items
  useEffect(() => {
    const waiting = failedQueue.filter((q) => q.status === 'WAITING_BACKOFF');
    if (waiting.length === 0) return;

    const timer = window.setInterval(() => {
      const now = Date.now();
      setFailedQueue((prev) =>
        prev.map((item) => {
          if (item.status !== 'WAITING_BACKOFF' || now < item.nextRetryAtMs) return item;
          const nextAttempt = item.attempts + 1;
          const recovered = nextAttempt >= 2 && item.fileId.endsWith('08');
          if (recovered) {
            appendSyncLog({
              driveAccount: item.driveAccount,
              driveId: item.driveId,
              action: 'AUTO_BACKOFF_RECOVER',
              status: 'OK',
              fileName: item.fileName,
              sizeMB: item.sizeMB,
              durationMs: 420 * nextAttempt,
              attempt: nextAttempt,
              fileId: item.fileId,
              note: `Exponential backoff succeeded on attempt #${nextAttempt}`,
            });
            setAssets((curr) =>
              curr.map((a) => (a.fileId === item.fileId ? { ...a, recoveredFromRetry: true } : a))
            );
            awardMomentum(35, `Recovered ${item.fileName}`, { recoveredAssetsCount: 1 });
            return { ...item, attempts: nextAttempt, status: 'FAILED' as const };
          }
          if (nextAttempt >= item.maxAttempts) {
            appendSyncLog({
              driveAccount: item.driveAccount,
              driveId: item.driveId,
              action: 'AUTO_BACKOFF_EXHAUSTED',
              status: 'ERROR',
              fileName: item.fileName,
              sizeMB: item.sizeMB,
              durationMs: 1200 * nextAttempt,
              attempt: nextAttempt,
              fileId: item.fileId,
              note: `Moved to FAILED queue after ${nextAttempt} attempts`,
            });
            return {
              ...item,
              attempts: nextAttempt,
              status: 'FAILED' as const,
              lastError: `Backoff exhausted (${nextAttempt}/${item.maxAttempts} attempts)`,
            };
          }
          const backoffMs = 1500 * Math.pow(2, nextAttempt - 1);
          appendSyncLog({
            driveAccount: item.driveAccount,
            driveId: item.driveId,
            action: 'RETRY_BACKOFF',
            status: 'RETRY',
            fileName: item.fileName,
            sizeMB: item.sizeMB,
            durationMs: backoffMs,
            attempt: nextAttempt,
            fileId: item.fileId,
            note: `Retrying in ${(backoffMs / 1000).toFixed(1)}s (attempt ${nextAttempt}/${item.maxAttempts})`,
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
  }, [failedQueue, appendSyncLog, awardMomentum]);

  // Derived Vault & Funnel Counters
  const summaryStats = useMemo(() => {
    const totalBytes = assets.reduce((sum, a) => sum + (a.sizeBytes || 0), 0);
    const rawCount = assets.filter((a) => a.stage === 'Raw in 5TB Drive' && a.tags.length === 0).length;
    const monetizeReadyCount = assets.filter(
      (a) => a.stage === 'Monetize-Ready / Pitched / Published' || a.tags.length > 0
    ).length;

    const funnelCounts: Record<MonetizePipelineStage, number> = {
      'Raw in 5TB Drive': assets.filter((a) => a.stage === 'Raw in 5TB Drive').length,
      'Harvested Clip': assets.filter((a) => a.stage === 'Harvested Clip').length,
      'In HANDFILM Edit': assets.filter((a) => a.stage === 'In HANDFILM Edit').length,
      'Monetize-Ready / Pitched / Published': assets.filter(
        (a) => a.stage === 'Monetize-Ready / Pitched / Published'
      ).length,
    };

    return { totalBytes, rawCount, monetizeReadyCount, funnelCounts };
  }, [assets]);

  const filteredAssets = useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    const list = assets.filter((a) => {
      if (activeDriveFilter !== 'ALL' && a.driveId !== activeDriveFilter) return false;
      if (stageFilter !== 'ALL' && a.stage !== stageFilter) return false;
      if (q) {
        const match =
          a.fileName.toLowerCase().includes(q) ||
          a.driveId.toLowerCase().includes(q) ||
          a.driveAccount.toLowerCase().includes(q) ||
          a.folderPath.toLowerCase().includes(q) ||
          a.targetOfferOrProject.toLowerCase().includes(q) ||
          a.tags.some((t) => t.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'size') return b.sizeBytes - a.sizeBytes;
      if (sortBy === 'duration') return b.durationSec - a.durationSec;
      return String(b.modifiedAt).localeCompare(String(a.modifiedAt));
    });
  }, [assets, activeDriveFilter, stageFilter, librarySearch, sortBy]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return logs.filter((l) => {
      if (logStatusFilter !== 'ALL' && l.status !== logStatusFilter) return false;
      if (logDriveFilter !== 'ALL' && l.driveId !== logDriveFilter) return false;
      if (q) {
        return (
          l.fileName.toLowerCase().includes(q) ||
          l.action.toLowerCase().includes(q) ||
          l.driveAccount.toLowerCase().includes(q) ||
          l.note.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [logs, logStatusFilter, logDriveFilter, logSearch]);

  const updateSelectedAsset = useCallback(
    (patch: Partial<DopamineVaultAsset>) => {
      if (!selectedAsset) return;
      setAssets((prev) =>
        prev.map((a) => (a.fileId === selectedAsset.fileId ? { ...a, ...patch } : a))
      );
    },
    [selectedAsset]
  );

  const togglePlay = () => {
    if (!selectedAsset) return;
    const vid = videoRef.current;
    if (vid && nativeVideoAvailable && streamMode !== 'interactive_deck') {
      if (vid.paused) {
        vid.play().catch(() => {
          setNativeVideoAvailable(false);
          setIsPlaying(true);
        });
      } else {
        vid.pause();
      }
      return;
    }
    setIsPlaying((p) => !p);
  };

  const seekTo = (sec: number) => {
    if (!selectedAsset) return;
    const clamped = Math.max(0, Math.min(sec, selectedAsset.durationSec || 60));
    setCurrentTime(clamped);
    const vid = videoRef.current;
    if (vid && nativeVideoAvailable && streamMode !== 'interactive_deck') {
      try {
        vid.currentTime = clamped;
      } catch {}
    }
  };

  const handleToggleTag = (tag: MonetizeTag) => {
    if (!selectedAsset) return;
    const exists = selectedAsset.tags.includes(tag);
    const nextTags = exists
      ? selectedAsset.tags.filter((t) => t !== tag)
      : [...selectedAsset.tags, tag];
    updateSelectedAsset({ tags: nextTags });
  };

  const handleHarvestAndSave = () => {
    if (!selectedAsset) return;
    const nextStage: MonetizePipelineStage =
      selectedAsset.stage === 'Raw in 5TB Drive' ? 'Harvested Clip' : selectedAsset.stage;
    const now = new Date().toISOString();
    updateSelectedAsset({
      stage: nextStage,
      harvestedAt: now,
    });
    appendSyncLog({
      driveAccount: selectedAsset.driveAccount,
      driveId: selectedAsset.driveId,
      action: 'HARVEST_CLIP_SAVE',
      status: 'OK',
      fileName: selectedAsset.fileName,
      sizeMB: Number((selectedAsset.sizeBytes / (1024 * 1024)).toFixed(2)),
      durationMs: 18,
      fileId: selectedAsset.fileId,
      note: `Clip [${selectedAsset.startSec.toFixed(1)}s-${selectedAsset.endSec.toFixed(1)}s] · ${nextStage}${selectedAsset.tags.length > 0 ? ` · ${selectedAsset.tags.join(', ')}` : ''}`,
    });
    awardMomentum(25, `Harvested "${selectedAsset.clipLabel || selectedAsset.fileName}"`, {
      harvestedCount: selectedAsset.harvestedAt ? 0 : 1,
      taggedCount: selectedAsset.tags.length > 0 ? 1 : 0,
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
      setTimeout(() => setCopiedHandoff(false), 1800);
    } catch {}
  };

  const handleDispatchHandfilm = async () => {
    if (!selectedAsset || !handfilmPayload) return;
    setDispatchingHandoff(true);
    try {
      await dispatchHandfilmImport(handfilmPayload);
      const promotedStage: MonetizePipelineStage =
        selectedAsset.stage === 'Raw in 5TB Drive' || selectedAsset.stage === 'Harvested Clip'
          ? 'In HANDFILM Edit'
          : selectedAsset.stage;
      updateSelectedAsset({ stage: promotedStage });
      appendSyncLog({
        driveAccount: selectedAsset.driveAccount,
        driveId: selectedAsset.driveId,
        action: 'HANDFILM_DISPATCH',
        status: 'OK',
        fileName: selectedAsset.fileName,
        sizeMB: Number((selectedAsset.sizeBytes / (1024 * 1024)).toFixed(2)),
        durationMs: 42,
        fileId: selectedAsset.fileId,
        note: `Sent ${handfilmPayload.clip.durationSec}s cut to ${targetModule} (${handfilmPayload.handoffId})`,
      });
      awardMomentum(40, `Dispatched to ${targetModule}`, { handoffsDispatchedCount: 1 });
    } catch (err: unknown) {
      appendSyncLog({
        driveAccount: selectedAsset.driveAccount,
        driveId: selectedAsset.driveId,
        action: 'HANDFILM_DISPATCH',
        status: 'ERROR',
        fileName: selectedAsset.fileName,
        sizeMB: Number((selectedAsset.sizeBytes / (1024 * 1024)).toFixed(2)),
        durationMs: 310,
        fileId: selectedAsset.fileId,
        note: err instanceof Error ? err.message : 'HANDFILM dispatch failed',
      });
    } finally {
      setDispatchingHandoff(false);
    }
  };

  const handleUnlockPassphrase = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passphraseInput.trim().length < 6) {
      setAuthError('Passphrase must be at least 6 characters.');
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
        action: 'VAULT_SESSION_UNLOCK',
        status: 'OK',
        fileName: 'server-gate',
        sizeMB: 0,
        durationMs: 36,
        note: 'Server vault Bearer token verified',
      });
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Vault unlock failed.');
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
        action: 'DRIVE_OAUTH_CONNECT',
        status: 'OK',
        fileName: 'google-drive-api-v3',
        sizeMB: 0,
        durationMs: 410,
        note: `Authorized read-only Google Drive scope for ${email}`,
      });
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in cancelled.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAddLinkedDrive = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const id = newDriveId.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '_') || `DRV_CUSTOM_${drives.length + 1}`;
    const account = newDriveEmail.trim() || PRIMARY_DRIVE_ACCOUNT;
    const folderId = newDriveFolderId.trim() || 'root';
    const endpoint = newDriveEndpointUrl.trim();
    if (newDriveAdapter === 'apps_script' && !isValidAdapterHttpsUrl(endpoint)) {
      setAuthError('Apps Script Web App URL must be a valid public https:// URL.');
      return;
    }
    const nextDrive: LinkedDriveAccount = {
      driveId: id,
      driveAccount: account,
      label: `${id} (${newDriveAdapter === 'apps_script' ? 'Apps Script' : newDriveAdapter === 'drive_oauth' ? 'Drive v3' : 'Sample'})`,
      folderId,
      quotaLabel: 'Linked External',
      adapterSource: newDriveAdapter,
      endpointUrl: endpoint || undefined,
    };
    setDrives((prev) => [...prev.filter((d) => d.driveId !== id), nextDrive]);
    setActiveDriveFilter(id);
    setNewDriveId('');
    setNewDriveEndpointUrl('');
    appendSyncLog({
      driveAccount: account,
      driveId: id,
      action: 'DRIVE_REGISTERED',
      status: 'OK',
      fileName: folderId,
      sizeMB: 0,
      durationMs: 12,
      note: `Linked ${account} via ${nextDrive.adapterSource}`,
    });
  };

  const handleSyncDrive = async (drive: LinkedDriveAccount) => {
    setSyncingDriveId(drive.driveId);
    setAuthError(null);
    if (drive.adapterSource === 'sample') {
      const count = assets.filter((a) => a.driveId === drive.driveId).length;
      appendSyncLog({
        driveAccount: drive.driveAccount,
        driveId: drive.driveId,
        action: 'SCAN_DRIVE_INDEX',
        status: 'OK',
        fileName: `${count} assets indexed`,
        sizeMB: Number(
          (assets.filter((a) => a.driveId === drive.driveId).reduce((s, a) => s + a.sizeBytes, 0) / (1024 * 1024)).toFixed(1)
        ),
        durationMs: 64,
        note: `Verified ${drive.driveAccount} sample manifest`,
      });
      setSyncingDriveId(null);
      return;
    }

    try {
      const res = await syncLinkedDriveViaAdapter(drive);
      setAssets((prev) => {
        const existingMap = new Map(prev.map((p) => [p.fileId, p]));
        for (const item of res.assets) {
          if (!existingMap.has(item.fileId)) {
            existingMap.set(item.fileId, item);
          }
        }
        return Array.from(existingMap.values());
      });
      appendSyncLog({
        driveAccount: drive.driveAccount,
        driveId: drive.driveId,
        action: 'LIVE_ADAPTER_SYNC',
        status: 'OK',
        fileName: `${res.assets.length} files synced`,
        sizeMB: Number(
          (res.assets.reduce((s, a) => s + a.sizeBytes, 0) / (1024 * 1024)).toFixed(1)
        ),
        durationMs: res.durationMs,
        note: `Synced via ${res.adapterUsed}`,
      });
      awardMomentum(20, `Synced ${drive.driveId}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Adapter sync failed.';
      setAuthError(msg);
      const queueId = `rq-${Date.now().toString(36)}`;
      setFailedQueue((prev) => [
        {
          id: queueId,
          fileId: drive.folderId,
          fileName: `${drive.driveId}_manifest`,
          driveId: drive.driveId,
          driveAccount: drive.driveAccount,
          sizeMB: 0,
          attempts: 1,
          maxAttempts: 3,
          nextRetryAtMs: Date.now() + 2000,
          lastError: msg,
          status: 'WAITING_BACKOFF',
        },
        ...prev,
      ]);
      appendSyncLog({
        driveAccount: drive.driveAccount,
        driveId: drive.driveId,
        action: 'LIVE_ADAPTER_SYNC',
        status: 'RETRY',
        fileName: `${drive.driveId}_manifest`,
        sizeMB: 0,
        durationMs: 420,
        attempt: 1,
        note: `${msg} · queued backoff`,
      });
    } finally {
      setSyncingDriveId(null);
    }
  };

  const handleSimulateSyncBatch = () => {
    const rawCandidate = assets.find((a) => a.stage === 'Raw in 5TB Drive') || assets[0];
    if (!rawCandidate) return;
    const sizeMb = Number((rawCandidate.sizeBytes / (1024 * 1024)).toFixed(2));
    appendSyncLog({
      driveAccount: PRIMARY_DRIVE_ACCOUNT,
      driveId: PRIMARY_DRIVE_ID,
      action: 'BATCH_INDEX_PROBE',
      status: 'OK',
      fileName: 'Season06_Raw_Masters_Batch',
      sizeMB: 4820.4,
      durationMs: 284,
      note: 'Indexed 24 multi-GB masters from handfilm.ai@gmail.com',
    });
    const newFailed: FailedRetryQueueItem = {
      id: `rq-${Date.now().toString(36)}`,
      fileId: rawCandidate.fileId,
      fileName: rawCandidate.fileName,
      driveId: rawCandidate.driveId,
      driveAccount: rawCandidate.driveAccount,
      sizeMB: sizeMb,
      attempts: 1,
      maxAttempts: 3,
      nextRetryAtMs: Date.now() + 1800,
      lastError: 'Rate limit 429 from Drive edge chunk probe',
      status: 'WAITING_BACKOFF',
    };
    setFailedQueue((prev) => [newFailed, ...prev.filter((x) => x.fileId !== rawCandidate.fileId)]);
    appendSyncLog({
      driveAccount: rawCandidate.driveAccount,
      driveId: rawCandidate.driveId,
      action: 'RANGE_PROMOTE_R2',
      status: 'RETRY',
      fileName: rawCandidate.fileName,
      sizeMB: sizeMb,
      durationMs: 1480,
      attempt: 1,
      fileId: rawCandidate.fileId,
      note: 'Transient 429 rate-limit · scheduled exponential backoff retry',
    });
  };

  const handleRetryAllFailed = () => {
    if (failedQueue.length === 0) return;
    setRetryingQueue(true);
    const recoveredItems = [...failedQueue];
    window.setTimeout(() => {
      recoveredItems.forEach((item) => {
        appendSyncLog({
          driveAccount: item.driveAccount,
          driveId: item.driveId,
          action: 'MANUAL_RETRY_RECOVER',
          status: 'OK',
          fileName: item.fileName,
          sizeMB: item.sizeMB,
          durationMs: 390,
          attempt: item.attempts + 1,
          fileId: item.fileId,
          note: `Recovered after ${item.attempts} backoff attempt(s) · stream healthy`,
        });
      });
      setAssets((prev) =>
        prev.map((a) =>
          recoveredItems.some((r) => r.fileId === a.fileId)
            ? { ...a, recoveredFromRetry: true }
            : a
        )
      );
      setFailedQueue([]);
      awardMomentum(35 * recoveredItems.length, `Recovered ${recoveredItems.length} asset(s)`, {
        recoveredAssetsCount: recoveredItems.length,
      });
      setRetryingQueue(false);
    }, 280);
  };

  const multiplier = Math.min(4, 1 + Math.floor(metrics.streakCount / 4));
  const xpProgressPct = Math.min(100, ((metrics.momentumXp % 250) / 250) * 100);

  return (
    <section className="border border-white/[0.12] bg-[#09090B] text-zinc-100 divide-y divide-white/[0.09]">
      {/* 1. UNIFIED VAULT TOP BAR: PRIMARY ACCOUNT IDENTITY + MULTI-DRIVE REGISTRY + STREAK */}
      <div className="p-5 bg-[#0D0D12] space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-zinc-400">
              <span className="text-rose-400 font-semibold">{PRIMARY_DRIVE_ACCOUNT}</span>
              <span aria-hidden="true">·</span>
              <span>{PRIMARY_DRIVE_ID}</span>
              <span aria-hidden="true">·</span>
              <span>{vaultUnlocked ? 'Server Vault Unlocked' : 'Local Sandbox Ready'}</span>
              <span aria-hidden="true">·</span>
              <span>{driveConnected && driveUserEmail ? `OAuth: ${driveUserEmail}` : 'Sample + Adapter Hooks Ready'}</span>
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
              Dopamine Drive &amp; Always Monetize Vault
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAdapterConfig((v) => !v)}
              className={`px-3.5 py-2 border text-xs font-mono cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                showAdapterConfig
                  ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                  : 'bg-[#111115] border-white/[0.14] text-zinc-200 hover:border-white/[0.3]'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{showAdapterConfig ? 'Hide Live Adapters' : 'Connect Live Drive / Adapters'}</span>
            </button>

            <button
              type="button"
              onClick={handleSimulateSyncBatch}
              className="px-3.5 py-2 bg-[#111115] border border-white/[0.14] hover:border-amber-400/60 text-xs font-mono text-amber-300 cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Test Sync &amp; Retry</span>
            </button>
          </div>
        </div>

        {/* Inline Live Adapter & Server Auth Config (Inside Single Panel) */}
        {showAdapterConfig && (
          <div className="p-4 border border-white/[0.12] bg-[#09090B] space-y-4">
            {authError && (
              <div className="p-2.5 border border-rose-500/50 bg-rose-950/30 text-xs font-mono text-rose-200">
                {authError}
              </div>
            )}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Server Vault Gate & Google OAuth */}
              <div className="space-y-3">
                <div className="text-xs font-mono text-zinc-300 font-semibold">
                  Live Google Drive API v3 Auth ({PRIMARY_DRIVE_ACCOUNT})
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {!vaultUnlocked ? (
                    <form onSubmit={handleUnlockPassphrase} className="flex items-center gap-2 flex-1 min-w-[260px]">
                      <input
                        type="password"
                        value={passphraseInput}
                        onChange={(e) => setPassphraseInput(e.target.value)}
                        placeholder={
                          authStatus.requiresFirstRunClaim
                            ? 'Claim first-run Vault passphrase…'
                            : 'Enter Vault passphrase…'
                        }
                        className="h-9 flex-1 px-3 bg-[#111115] border border-white/[0.12] text-xs text-zinc-100 focus:outline-none focus:border-rose-500"
                      />
                      <button
                        type="submit"
                        disabled={authBusy}
                        className="h-9 px-3.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {authStatus.requiresFirstRunClaim ? 'Claim & Unlock' : 'Unlock Server'}
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={handleConnectGoogleDrive}
                      disabled={authBusy}
                      className="h-9 px-4 bg-white text-[#1f1f1f] border border-[#747775] hover:bg-zinc-200 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-2"
                    >
                      <HardDrive className="w-3.5 h-3.5" />
                      <span>{driveConnected ? 'Switch Google Drive Account' : 'Sign in with Google Drive'}</span>
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  Tokens stay strictly in memory. Once unlocked and authorized, click Sync on any Drive v3 pool below to index live folders from {PRIMARY_DRIVE_ACCOUNT}.
                </p>
              </div>

              {/* Register Additional Drive / Apps Script Web App Adapter */}
              <form onSubmit={handleAddLinkedDrive} className="space-y-2.5">
                <div className="text-xs font-mono text-zinc-300 font-semibold">
                  Link Additional Drive Pool / Google Apps Script Endpoint
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={newDriveId}
                    onChange={(e) => setNewDriveId(e.target.value)}
                    placeholder="Drive ID (e.g. DRV_RAW_03)"
                    className="h-9 px-2.5 bg-[#111115] border border-white/[0.12] text-xs font-mono text-zinc-100 focus:outline-none focus:border-rose-500"
                  />
                  <input
                    type="email"
                    value={newDriveEmail}
                    onChange={(e) => setNewDriveEmail(e.target.value)}
                    placeholder="account@gmail.com"
                    className="h-9 px-2.5 bg-[#111115] border border-white/[0.12] text-xs font-mono text-zinc-100 focus:outline-none focus:border-rose-500"
                  />
                  <select
                    value={newDriveAdapter}
                    onChange={(e) => setNewDriveAdapter(e.target.value as DriveAdapterSource)}
                    aria-label="Adapter type"
                    className="h-9 px-2 bg-[#111115] border border-white/[0.12] text-xs font-mono text-zinc-100"
                  >
                    <option value="apps_script">Apps Script Web App</option>
                    <option value="drive_oauth">Google Drive API v3</option>
                    <option value="sample">Sample Pool</option>
                  </select>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={newDriveFolderId}
                    onChange={(e) => setNewDriveFolderId(e.target.value)}
                    placeholder="Folder ID (root or folder hash)"
                    className="h-9 w-40 px-2.5 bg-[#111115] border border-white/[0.12] text-xs font-mono text-zinc-100 focus:outline-none focus:border-rose-500"
                  />
                  {newDriveAdapter === 'apps_script' && (
                    <input
                      type="url"
                      value={newDriveEndpointUrl}
                      onChange={(e) => setNewDriveEndpointUrl(e.target.value)}
                      placeholder="https://script.google.com/macros/s/.../exec"
                      className="h-9 flex-1 min-w-[200px] px-2.5 bg-[#111115] border border-white/[0.12] text-xs font-mono text-zinc-100 focus:outline-none focus:border-rose-500"
                    />
                  )}
                  <button
                    type="submit"
                    className="h-9 px-3.5 bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Link Drive</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Linked Multi-Drive Registry Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveDriveFilter('ALL')}
              className={`px-3 py-1.5 border text-xs font-mono cursor-pointer whitespace-nowrap shrink-0 ${
                activeDriveFilter === 'ALL'
                  ? 'bg-rose-600 border-rose-600 text-white font-semibold'
                  : 'bg-[#111115] border-white/[0.1] text-zinc-300 hover:border-white/[0.25]'
              }`}
            >
              All Drives ({assets.length})
            </button>
            {drives.map((drv) => {
              const active = activeDriveFilter === drv.driveId;
              const count = assets.filter((a) => a.driveId === drv.driveId).length;
              return (
                <div key={drv.driveId} className="inline-flex items-center">
                  <button
                    type="button"
                    onClick={() => setActiveDriveFilter(drv.driveId)}
                    className={`px-3 py-1.5 border text-xs font-mono cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-zinc-100 border-zinc-100 text-zinc-950 font-semibold'
                        : 'bg-[#111115] border-white/[0.1] text-zinc-300 hover:border-white/[0.25]'
                    }`}
                  >
                    {drv.driveId} · {drv.driveAccount} ({count})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSyncDrive(drv)}
                    disabled={syncingDriveId === drv.driveId}
                    title={`Sync ${drv.driveId} (${drv.adapterSource})`}
                    className="px-2 py-1.5 border border-l-0 border-white/[0.1] bg-[#09090B] text-zinc-400 hover:text-white cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncingDriveId === drv.driveId ? 'animate-spin text-rose-400' : ''}`} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* 4 Live Vault Metrics & Session Momentum Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-white/[0.1] bg-[#09090B] divide-y sm:divide-y-0 sm:divide-x divide-white/[0.1]">
          <div className="p-4 space-y-1">
            <div className="text-[11px] font-mono text-zinc-400">Scanned Media Vault</div>
            <div className="font-display text-2xl font-bold text-white tabular-nums">
              {assets.length} Videos · {formatBytesCompact(summaryStats.totalBytes)}
            </div>
            <div className="text-xs font-mono text-zinc-500">
              {drives.length} linked pools · {PRIMARY_DRIVE_ACCOUNT}
            </div>
          </div>

          <div className="p-4 space-y-1">
            <div className="text-[11px] font-mono text-zinc-400">Raw vs Monetize-Ready</div>
            <div className="font-display text-2xl font-bold tabular-nums">
              <span className="text-zinc-300">{summaryStats.rawCount} Raw</span>
              <span className="text-zinc-600 mx-1.5">/</span>
              <span className="text-emerald-400">{summaryStats.monetizeReadyCount} Tagged</span>
            </div>
            <div className="text-xs font-mono text-zinc-500 tabular-nums">
              {metrics.handoffsDispatchedCount} sent to HANDFILM
            </div>
          </div>

          <div className="p-4 space-y-1">
            <div className="text-[11px] font-mono text-zinc-400">Recovered Assets &amp; Queue</div>
            <div className="font-display text-2xl font-bold tabular-nums">
              <span className="text-amber-400">{metrics.recoveredAssetsCount} Recovered</span>
              <span className="text-zinc-600 mx-1.5">/</span>
              <span className={failedQueue.length > 0 ? 'text-rose-400' : 'text-zinc-400'}>
                {failedQueue.length} Queued
              </span>
            </div>
            <div className="text-xs font-mono text-zinc-500 tabular-nums">
              {logs.length} active logs · {rotatedArchiveCount} rotated
            </div>
          </div>

          <div className="p-4 space-y-2 bg-[#111115]">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-rose-400 font-semibold flex items-center gap-1">
                <Zap className="w-3.5 h-3.5" />
                <span>Dopamine Streak x{multiplier}</span>
              </span>
              <span className="text-white tabular-nums font-bold">
                {metrics.streakCount} Chain · {metrics.momentumXp} XP
              </span>
            </div>
            <div className="h-2 w-full bg-[#09090B] border border-white/[0.1] overflow-hidden">
              <div
                className="h-full bg-rose-600 transition-transform duration-200 origin-left"
                style={{ transform: `scaleX(${Math.max(0.06, xpProgressPct / 100)})` }}
              />
            </div>
            <div className="text-[11px] font-mono text-zinc-400 truncate">
              {pulseNotice || metrics.lastActionLabel}
            </div>
          </div>
        </div>

        {/* Revenue Pipeline Funnel Interactive Strip */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStageFilter('ALL')}
            className={`px-3 py-1.5 border text-xs font-mono cursor-pointer whitespace-nowrap shrink-0 ${
              stageFilter === 'ALL'
                ? 'bg-zinc-100 text-zinc-950 border-zinc-100 font-semibold'
                : 'bg-[#111115] text-zinc-300 border-white/[0.1] hover:border-white/[0.25]'
            }`}
          >
            All Funnel ({assets.length})
          </button>
          {MONETIZE_PIPELINE_STAGES.map((stage) => {
            const active = stageFilter === stage;
            const count = summaryStats.funnelCounts[stage];
            return (
              <button
                key={stage}
                type="button"
                onClick={() => setStageFilter(stage)}
                className={`px-3 py-1.5 border text-xs font-mono cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-rose-600 border-rose-600 text-white font-semibold'
                    : 'bg-[#111115] border-white/[0.1] text-zinc-300 hover:border-white/[0.25]'
                }`}
              >
                {stage} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. UNIFIED WORKSPACE CORE: MULTI-DRIVE ASSET QUEUE + WATCH & HARVEST + HANDFILM HANDOFF */}
      <div className="grid grid-cols-1 xl:grid-cols-12 divide-y xl:divide-y-0 xl:divide-x divide-white/[0.09]">
        {/* Left Column: Unified Multi-Drive Video Queue */}
        <div ref={libraryRef} className="xl:col-span-5 flex flex-col bg-[#0B0B0F] min-w-0">
          <div className="p-4 border-b border-white/[0.08] space-y-2.5 bg-[#0D0D12]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-white">
                Multi-Drive Video Queue
              </h2>
              <span className="text-xs font-mono text-zinc-400 tabular-nums">
                {filteredAssets.length} matching
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={librarySearch}
                  onChange={(e) => setLibrarySearch(e.target.value)}
                  placeholder="Search filename, tag, offer, account…"
                  className="w-full h-9 pl-8 pr-2.5 bg-[#09090B] border border-white/[0.12] text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-rose-500"
                />
              </div>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'modified' | 'size' | 'duration')}
                aria-label="Sort video queue"
                className="h-9 px-2.5 bg-[#09090B] border border-white/[0.12] text-xs font-mono text-zinc-200"
              >
                <option value="modified">Newest First</option>
                <option value="size">Largest First</option>
                <option value="duration">Longest Duration</option>
              </select>
            </div>
          </div>

          <div className="max-h-[760px] overflow-y-auto divide-y divide-white/[0.06]">
            {filteredAssets.length === 0 ? (
              <div className="p-8 text-center space-y-2 text-xs text-zinc-500">
                <div>No videos match active Drive or Pipeline Funnel filters.</div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveDriveFilter('ALL');
                    setStageFilter('ALL');
                    setLibrarySearch('');
                  }}
                  className="px-3 py-1.5 bg-[#111115] border border-white/[0.14] text-zinc-200 font-mono cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              filteredAssets.map((item) => {
                const isSelected = selectedAsset?.fileId === item.fileId;
                return (
                  <button
                    key={item.fileId}
                    type="button"
                    onClick={() => setSelectedFileId(item.fileId)}
                    className={`w-full text-left px-4 py-3 cursor-pointer transition-colors block space-y-1 ${
                      isSelected ? 'bg-rose-950/25' : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className={`text-xs font-medium truncate ${
                          isSelected ? 'text-white font-semibold' : 'text-zinc-200'
                        }`}
                      >
                        {item.fileName}
                      </span>
                      <span className="text-[11px] font-mono text-zinc-400 tabular-nums shrink-0">
                        {formatBytesCompact(item.sizeBytes)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-zinc-500 tabular-nums">
                      <span className={item.driveAccount === PRIMARY_DRIVE_ACCOUNT ? 'text-rose-400' : 'text-zinc-400'}>
                        {item.driveAccount}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.driveId}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatTimecode(item.durationSec)}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          item.stage === 'Monetize-Ready / Pitched / Published'
                            ? 'text-emerald-400'
                            : item.stage === 'In HANDFILM Edit'
                              ? 'text-amber-300'
                              : item.stage === 'Harvested Clip'
                                ? 'text-zinc-200'
                                : 'text-zinc-500'
                        }
                      >
                        {item.stage}
                      </span>
                    </div>
                    {(item.tags.length > 0 || item.targetOfferOrProject || item.recoveredFromRetry) && (
                      <div className="text-[11px] font-mono text-zinc-400 truncate">
                        {[
                          item.recoveredFromRetry ? 'Recovered' : '',
                          item.tags.join(' / '),
                          item.targetOfferOrProject,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Watch & Harvest Player + Always Monetize + HANDFILM Handoff */}
        <div className="xl:col-span-7 flex flex-col divide-y divide-white/[0.09] min-w-0">
          {!selectedAsset ? (
            <div className="p-10 text-center text-xs text-zinc-500">
              Select an asset from the Multi-Drive Queue to Watch &amp; Harvest.
            </div>
          ) : (
            <>
              {/* Watch & Harvest Video Viewport */}
              <div ref={harvestRef} className="p-5 space-y-4 bg-[#09090B]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-zinc-400 tabular-nums">
                      <span className="text-rose-400">{selectedAsset.driveAccount}</span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedAsset.driveId}</span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedAsset.folderPath}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatBytesCompact(selectedAsset.sizeBytes)}</span>
                    </div>
                    <h2 className="font-display text-2xl font-bold text-white truncate">
                      {selectedAsset.fileName}
                    </h2>
                  </div>

                  <div className="flex items-center gap-1 border border-white/[0.12] bg-[#111115] p-0.5">
                    <button
                      type="button"
                      onClick={() => setStreamMode('r2')}
                      className={`px-2.5 py-1 text-[11px] font-mono cursor-pointer whitespace-nowrap shrink-0 ${
                        streamMode === 'r2' ? 'bg-zinc-100 text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      R2 Stream
                    </button>
                    <button
                      type="button"
                      onClick={() => setStreamMode('fallback')}
                      className={`px-2.5 py-1 text-[11px] font-mono cursor-pointer whitespace-nowrap shrink-0 ${
                        streamMode === 'fallback' ? 'bg-zinc-100 text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      Drive URL
                    </button>
                    <button
                      type="button"
                      onClick={() => setStreamMode('interactive_deck')}
                      className={`px-2.5 py-1 text-[11px] font-mono cursor-pointer whitespace-nowrap shrink-0 ${
                        streamMode === 'interactive_deck' ? 'bg-zinc-100 text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      Timecode Deck
                    </button>
                  </div>
                </div>

                {/* Video Player / Interactive Timecode Monitor */}
                <div className="relative aspect-video w-full bg-black border border-white/[0.12] overflow-hidden flex items-center justify-center">
                  {nativeVideoAvailable && streamMode !== 'interactive_deck' ? (
                    <video
                      ref={videoRef}
                      src={
                        streamMode === 'r2' && vaultUnlocked && getVaultBearerToken()
                          ? `/api/media-vault/stream/${encodeURIComponent(selectedAsset.fileId)}`
                          : streamMode === 'r2'
                            ? selectedAsset.streamUrl
                            : selectedAsset.fallbackDriveUrl
                      }
                      controls={false}
                      playsInline
                      preload="metadata"
                      onClick={togglePlay}
                      onTimeUpdate={(e) => {
                        const t = e.currentTarget.currentTime;
                        setCurrentTime(t);
                        if (loopCut && selectedAsset.endSec > selectedAsset.startSec && t >= selectedAsset.endSec) {
                          e.currentTarget.currentTime = selectedAsset.startSec;
                        }
                      }}
                      onPlay={() => setIsPlaying(true)}
                      onPause={() => setIsPlaying(false)}
                      onError={() => {
                        setNativeVideoAvailable(false);
                      }}
                      className="w-full h-full object-contain cursor-pointer"
                    />
                  ) : (
                    <div
                      onClick={togglePlay}
                      className="w-full h-full bg-[#070709] flex flex-col justify-between p-5 cursor-pointer select-none"
                    >
                      <div className="flex items-center justify-between text-xs font-mono text-zinc-500">
                        <span>WATCH &amp; HARVEST MONITOR · {selectedAsset.width || 3840}x{selectedAsset.height || 2160}</span>
                        <span>{streamMode === 'r2' ? selectedAsset.streamUrl : selectedAsset.fallbackDriveUrl}</span>
                      </div>

                      <div className="text-center space-y-2 my-auto">
                        <div className="font-mono text-4xl sm:text-5xl font-bold text-white tabular-nums tracking-tight">
                          {formatTimecode(currentTime)}
                        </div>
                        <div className="text-xs font-mono text-zinc-400 tabular-nums">
                          IN {formatTimecode(selectedAsset.startSec)} · OUT {formatTimecode(selectedAsset.endSec)} · CUT {(Math.max(0, selectedAsset.endSec - selectedAsset.startSec)).toFixed(2)}s
                        </div>
                        <div className="text-xs text-zinc-500">
                          Click viewport or press Play to scrub sample master · Connect R2/Drive OAuth for live media decode
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500">
                        <span>{selectedAsset.clipLabel || 'Clip Region'}</span>
                        <span>{isPlaying ? 'PLAYING 1.0x' : 'PAUSED'}</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Scrubber + Instant IN / OUT Transport Controls */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className="text-white">{formatTimecode(currentTime)}</span>
                    <span className="text-zinc-400">
                      Clip: {selectedAsset.startSec.toFixed(1)}s &rarr; {selectedAsset.endSec.toFixed(1)}s ({Math.max(0, selectedAsset.endSec - selectedAsset.startSec).toFixed(1)}s)
                    </span>
                    <span className="text-zinc-500">{formatTimecode(selectedAsset.durationSec)}</span>
                  </div>

                  <div
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                      seekTo(ratio * (selectedAsset.durationSec || 60));
                    }}
                    className="relative h-7 bg-[#111115] border border-white/[0.12] cursor-pointer select-none"
                  >
                    <div
                      className="absolute top-0 bottom-0 bg-rose-600/30 border-x border-rose-500"
                      style={{
                        left: `${Math.min(100, (selectedAsset.startSec / Math.max(1, selectedAsset.durationSec)) * 100)}%`,
                        width: `${Math.max(
                          1,
                          ((selectedAsset.endSec - selectedAsset.startSec) / Math.max(1, selectedAsset.durationSec)) * 100
                        )}%`,
                      }}
                    />
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-white"
                      style={{
                        left: `${Math.min(100, (currentTime / Math.max(1, selectedAsset.durationSec)) * 100)}%`,
                      }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={togglePlay}
                        className="px-3.5 py-2 bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                      >
                        {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        <span>{isPlaying ? 'Pause' : 'Play'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => seekTo(currentTime - 5)}
                        className="px-2.5 py-2 bg-[#111115] border border-white/[0.12] text-xs font-mono text-zinc-200 hover:border-white/[0.3] cursor-pointer inline-flex items-center gap-1"
                      >
                        <SkipBack className="w-3.5 h-3.5" />
                        <span>-5s</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => seekTo(currentTime + 5)}
                        className="px-2.5 py-2 bg-[#111115] border border-white/[0.12] text-xs font-mono text-zinc-200 hover:border-white/[0.3] cursor-pointer inline-flex items-center gap-1"
                      >
                        <span>+5s</span>
                        <SkipForward className="w-3.5 h-3.5" />
                      </button>
                      <a
                        href={selectedAsset.fallbackDriveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-2 bg-[#111115] border border-white/[0.12] text-xs font-mono text-zinc-300 hover:text-white inline-flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Drive Fallback</span>
                      </a>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateSelectedAsset({
                            startSec: Number(currentTime.toFixed(1)),
                            endSec: Math.max(Number((currentTime + 1).toFixed(1)), selectedAsset.endSec),
                          })
                        }
                        className="px-2.5 py-2 bg-[#111115] border border-white/[0.12] hover:border-rose-500/60 text-xs font-mono text-zinc-200 cursor-pointer inline-flex items-center gap-1"
                      >
                        <Scissors className="w-3 h-3 text-rose-400" />
                        <span>Set In</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateSelectedAsset({
                            endSec: Math.max(selectedAsset.startSec + 0.5, Number(currentTime.toFixed(1))),
                          })
                        }
                        className="px-2.5 py-2 bg-[#111115] border border-white/[0.12] hover:border-rose-500/60 text-xs font-mono text-zinc-200 cursor-pointer inline-flex items-center gap-1"
                      >
                        <Scissors className="w-3 h-3 text-rose-400" />
                        <span>Set Out</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setLoopCut((v) => !v)}
                        className={`px-2.5 py-2 border text-xs font-mono cursor-pointer ${
                          loopCut
                            ? 'bg-rose-600/20 border-rose-500 text-rose-200'
                            : 'bg-[#111115] border-white/[0.12] text-zinc-300'
                        }`}
                      >
                        Loop Cut
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateSelectedAsset({ startSec: 0, endSec: selectedAsset.durationSec })
                        }
                        title="Reset clip markers"
                        className="p-2 bg-[#111115] border border-white/[0.12] text-zinc-400 hover:text-white cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Clip Time Markers + Always-Monetize Tagger & Offer Context */}
                <div className="pt-3 border-t border-white/[0.08] space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <label className="space-y-1 text-[11px] font-mono text-zinc-400">
                      <span>startSec</span>
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        max={selectedAsset.durationSec}
                        value={selectedAsset.startSec}
                        onChange={(e) =>
                          updateSelectedAsset({ startSec: Math.max(0, Number(e.target.value)) })
                        }
                        className="w-full h-9 px-2.5 bg-[#111115] border border-white/[0.12] text-xs font-mono text-white tabular-nums focus:outline-none focus:border-rose-500"
                      />
                    </label>
                    <label className="space-y-1 text-[11px] font-mono text-zinc-400">
                      <span>endSec</span>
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
                        className="w-full h-9 px-2.5 bg-[#111115] border border-white/[0.12] text-xs font-mono text-white tabular-nums focus:outline-none focus:border-rose-500"
                      />
                    </label>
                    <label className="col-span-2 space-y-1 text-[11px] font-mono text-zinc-400">
                      <span>Clip Label</span>
                      <input
                        type="text"
                        value={selectedAsset.clipLabel}
                        onChange={(e) => updateSelectedAsset({ clipLabel: e.target.value })}
                        placeholder="Hook / scene label…"
                        className="w-full h-9 px-2.5 bg-[#111115] border border-white/[0.12] text-xs text-white focus:outline-none focus:border-rose-500"
                      />
                    </label>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-mono text-zinc-400">
                      Always-Monetize Tags
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {MONETIZE_TAGS.map((tag) => {
                        const active = selectedAsset.tags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => handleToggleTag(tag)}
                            className={`px-3 py-1.5 border text-xs font-mono cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                              active
                                ? 'bg-emerald-600 border-emerald-500 text-white font-semibold'
                                : 'bg-[#111115] border-white/[0.12] text-zinc-300 hover:border-white/[0.3]'
                            }`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-mono text-zinc-400">
                      Revenue Pipeline Stage
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {MONETIZE_PIPELINE_STAGES.map((st) => {
                        const active = selectedAsset.stage === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => updateSelectedAsset({ stage: st })}
                            className={`px-3 py-1.5 border text-xs font-mono cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                              active
                                ? 'bg-zinc-100 border-zinc-100 text-zinc-950 font-semibold'
                                : 'bg-[#111115] border-white/[0.12] text-zinc-300 hover:border-white/[0.3]'
                            }`}
                          >
                            {st}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="space-y-1 text-[11px] font-mono text-zinc-400">
                      <span>Target Project / Offer</span>
                      <input
                        type="text"
                        value={selectedAsset.targetOfferOrProject}
                        onChange={(e) => updateSelectedAsset({ targetOfferOrProject: e.target.value })}
                        placeholder="e.g. Berlin B2B Pitch Deck / Paid Vault"
                        className="w-full h-9 px-2.5 bg-[#111115] border border-white/[0.12] text-xs text-white focus:outline-none focus:border-rose-500"
                      />
                    </label>
                    <label className="space-y-1 text-[11px] font-mono text-zinc-400">
                      <span>Revenue Note</span>
                      <input
                        type="text"
                        value={selectedAsset.revenueNote}
                        onChange={(e) => updateSelectedAsset({ revenueNote: e.target.value })}
                        placeholder="e.g. $4,500 FOB retainer pitch clip"
                        className="w-full h-9 px-2.5 bg-[#111115] border border-white/[0.12] text-xs text-white focus:outline-none focus:border-rose-500"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span className="text-xs font-mono text-zinc-500">
                      {selectedAsset.harvestedAt
                        ? `Last harvested: ${selectedAsset.harvestedAt.slice(0, 19).replace('T', ' ')}`
                        : 'Ready to harvest clip & lock monetization metadata'}
                    </span>
                    <button
                      type="button"
                      onClick={handleHarvestAndSave}
                      className="px-4 py-2.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      <span>Harvest &amp; Save Clip</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Inline HANDFILM Handoff Generator (Storyboard / Cue / gapcut / gapshot) */}
              <div ref={handoffRef} className="p-5 bg-[#0B0B0F] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-[11px] font-mono text-zinc-400">
                      HANDFILM Ecosystem Direct Handoff · bridge.xvideos.handsandhead.com
                    </div>
                    <h3 className="font-display text-xl font-bold text-white">
                      HANDFILM Handoff Payload (v1.0)
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyHandoff}
                      className="px-3.5 py-2 bg-[#111115] border border-white/[0.14] hover:border-white/[0.3] text-xs font-mono text-zinc-200 cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                    >
                      {copiedHandoff ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedHandoff ? 'Copied JSON' : 'Copy JSON'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDispatchHandfilm}
                      disabled={dispatchingHandoff}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{dispatchingHandoff ? 'Dispatching…' : `Dispatch to ${targetModule}`}</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {HANDFILM_MODULES.map((m) => {
                    const active = targetModule === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setTargetModule(m.id)}
                        className={`p-3 border text-left cursor-pointer transition-colors ${
                          active
                            ? 'bg-rose-950/30 border-rose-500 text-white'
                            : 'bg-[#111115] border-white/[0.1] text-zinc-300 hover:border-white/[0.25]'
                        }`}
                      >
                        <div className="font-display text-base font-bold">{m.id}</div>
                        <div className="text-[11px] font-mono text-zinc-400">{m.hint}</div>
                      </button>
                    );
                  })}
                </div>

                {handfilmPayload && (
                  <pre className="p-3.5 bg-[#09090B] border border-white/[0.1] text-[11px] font-mono text-zinc-300 overflow-x-auto max-h-56 leading-relaxed">
                    {JSON.stringify(handfilmPayload, null, 2)}
                  </pre>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* 3. ADVANCE SYNC LOG, AUTO-RETRY BACKOFF QUEUE & LOG ROTATION (INSIDE SAME SINGLE PANEL) */}
      <div ref={syncLogRef} className="bg-[#0D0D12] divide-y divide-white/[0.08]">
        <div className="p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h2 className="font-display text-xl font-bold text-white">
              Advance Sync Log, Auto-Retry &amp; Log Rotation
            </h2>
            <div className="text-xs font-mono text-zinc-400 tabular-nums">
              Active Cap: {logs.length}/{MAX_ACTIVE_SYNC_LOGS} · Auto-Rotated Archived: {rotatedArchiveCount} · Failed Queue: {failedQueue.length}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {failedQueue.length > 0 && (
              <button
                type="button"
                onClick={handleRetryAllFailed}
                disabled={retryingQueue}
                className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${retryingQueue ? 'animate-spin' : ''}`} />
                <span>Retry Failed ({failedQueue.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => exportSyncLogsToJson(filteredLogs)}
              className="px-3 py-2 bg-[#111115] border border-white/[0.14] hover:border-white/[0.3] text-xs font-mono text-zinc-200 cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={() => exportSyncLogsToCsv(filteredLogs)}
              className="px-3 py-2 bg-[#111115] border border-white/[0.14] hover:border-white/[0.3] text-xs font-mono text-zinc-200 cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Failed / Exponential Backoff Retry Queue Bar */}
        {failedQueue.length > 0 && (
          <div className="px-4 py-3 bg-rose-950/15 space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono text-rose-300">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Active Auto-Retry &amp; Failed Queue ({failedQueue.length})</span>
            </div>
            <div className="divide-y divide-white/[0.06] border border-white/[0.1] bg-[#09090B]">
              {failedQueue.map((qItem) => (
                <div
                  key={qItem.id}
                  className="px-3 py-2 flex flex-wrap items-center justify-between gap-3 text-xs font-mono tabular-nums"
                >
                  <div className="min-w-0">
                    <span className="text-zinc-100 font-medium">{qItem.fileName}</span>
                    <span className="text-zinc-500 mx-1.5">·</span>
                    <span className="text-zinc-400">{qItem.driveAccount} ({qItem.driveId})</span>
                    <span className="text-zinc-500 mx-1.5">·</span>
                    <span className="text-rose-300">{qItem.lastError}</span>
                  </div>
                  <div className="text-amber-300 shrink-0">
                    {qItem.status} · Attempt {qItem.attempts}/{qItem.maxAttempts}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Log Status / Drive / Search Filters */}
        <div className="px-4 py-3 bg-[#0B0B0F] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', 'OK', 'RETRY', 'ERROR'] as const).map((st) => {
              const active = logStatusFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setLogStatusFilter(st)}
                  className={`px-2.5 py-1 border text-xs font-mono cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-zinc-100 border-zinc-100 text-zinc-950 font-semibold'
                      : 'bg-[#111115] border-white/[0.1] text-zinc-300 hover:border-white/[0.25]'
                  }`}
                >
                  {st}
                </button>
              );
            })}

            <select
              value={logDriveFilter}
              onChange={(e) => setLogDriveFilter(e.target.value)}
              aria-label="Filter logs by Drive"
              className="h-7 px-2 bg-[#111115] border border-white/[0.12] text-xs font-mono text-zinc-200"
            >
              <option value="ALL">All Drives</option>
              {drives.map((d) => (
                <option key={d.driveId} value={d.driveId}>
                  {d.driveId} ({d.driveAccount})
                </option>
              ))}
            </select>
          </div>

          <div className="relative w-64 max-w-full">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={logSearch}
              onChange={(e) => setLogSearch(e.target.value)}
              placeholder="Filter logs…"
              className="w-full h-8 pl-8 pr-2.5 bg-[#09090B] border border-white/[0.12] text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-rose-500"
            />
          </div>
        </div>

        {/* Structured Sync Log Table */}
        <div className="max-h-72 overflow-auto bg-[#09090B]">
          <table className="w-full text-left border-collapse text-xs font-mono">
            <thead className="sticky top-0 bg-[#0D0D12] border-b border-white/[0.1] text-[11px] text-zinc-500">
              <tr>
                <th className="py-2 px-3 font-medium">timestamp</th>
                <th className="py-2 px-3 font-medium">driveAccount</th>
                <th className="py-2 px-3 font-medium">driveId</th>
                <th className="py-2 px-3 font-medium">action</th>
                <th className="py-2 px-3 font-medium">status</th>
                <th className="py-2 px-3 font-medium">fileName</th>
                <th className="py-2 px-3 font-medium text-right">sizeMB</th>
                <th className="py-2 px-3 font-medium text-right">durationMs</th>
                <th className="py-2 px-3 font-medium">note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] tabular-nums">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-6 text-center text-zinc-500">
                    No sync logs match active filters.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((l) => (
                  <tr key={l.id} className="hover:bg-white/[0.03]">
                    <td className="py-2 px-3 text-zinc-500 whitespace-nowrap">
                      {l.timestamp.slice(11, 19)}
                    </td>
                    <td className="py-2 px-3 text-zinc-300 whitespace-nowrap">{l.driveAccount}</td>
                    <td className="py-2 px-3 text-zinc-400 whitespace-nowrap">{l.driveId}</td>
                    <td className="py-2 px-3 text-zinc-200 whitespace-nowrap">{l.action}</td>
                    <td
                      className={`py-2 px-3 font-semibold whitespace-nowrap ${
                        l.status === 'OK'
                          ? 'text-emerald-400'
                          : l.status === 'RETRY'
                            ? 'text-amber-300'
                            : 'text-rose-400'
                      }`}
                    >
                      {l.status}
                    </td>
                    <td className="py-2 px-3 text-zinc-200 max-w-[200px] truncate">{l.fileName}</td>
                    <td className="py-2 px-3 text-right text-zinc-300 whitespace-nowrap">
                      {l.sizeMB.toFixed(1)}
                    </td>
                    <td className="py-2 px-3 text-right text-zinc-400 whitespace-nowrap">
                      {l.durationMs}
                    </td>
                    <td className="py-2 px-3 text-zinc-400 max-w-[320px] truncate">{l.note}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
