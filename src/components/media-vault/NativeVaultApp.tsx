import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  File as FileIcon,
  Folder,
  FolderOpen,
  HardDrive,
  Image as ImageIcon,
  KeyRound,
  LayoutGrid,
  Link2,
  List,
  Lock,
  Music,
  PanelLeft,
  Play,
  Plus,
  RefreshCw,
  Search,
  Video as VideoIcon,
  X,
} from 'lucide-react';
import {
  PRIMARY_DRIVE_ACCOUNT,
  SubdomainMode,
  VaultAuthStatus,
} from '../../types/mediaVault';
import {
  fetchVaultAuthStatus,
  getVaultBearerToken,
  lockMediaVault,
  unlockOrClaimVault,
} from '../../services/driveVaultAuth';
import { clearDriveFolderCache } from '../../services/mediaVaultApi';
import {
  AppsScriptDiagnosticError,
  DEFAULT_APPS_SCRIPT_URL,
  fetchAppsScriptDriveFiles,
  isValidAdapterHttpsUrl,
  isValidHandsAndHeadHost,
  pingSubdomainEngines,
} from '../../services/dopamineDriveAdapter';
import { formatBytesCompact, formatTimecode } from '../../utils/subdomainRouter';
import {
  RECOMMENDED_APPS_SCRIPT_CODE,
  VAULT_I18N,
  VaultLang,
} from './vaultI18n';
import { VlcPlayableItem, VlcPlayerDeck } from './VlcPlayerDeck';

type VaultDriveItem = VlcPlayableItem;
type ViewMode = 'grid' | 'details';
type SortField = 'name' | 'type' | 'modified' | 'size';
type SortDir = 'asc' | 'desc';

interface FolderCrumb {
  id: string;
  name: string;
}

interface TreeFolderNode {
  id: string;
  name: string;
}

const APPS_SCRIPT_STORAGE_KEY = 'hh_vault_apps_script_url_v1';
const APPS_SCRIPT_KEY_SESSION_KEY = 'hh_vault_apps_script_key_v1';
const APPS_SCRIPT_ROOT_FOLDER_KEY = 'hh_vault_apps_script_root_v1';
const CUSTOM_SUBDOMAINS_KEY = 'hh_vault_custom_hosts_v1';
const VAULT_LANG_STORAGE_KEY = 'hh_vault_lang_v1';
const VAULT_VIEW_STORAGE_KEY = 'hh_vault_explorer_view_v1';

const DEFAULT_SUBDOMAINS: ReadonlyArray<{ mode: SubdomainMode; host: string; shortLabel: string }> = [
  { mode: 'r2', host: 'xvideos-r2.handsandhead.com', shortLabel: 'xvideos-r2' },
  { mode: 'xvideos', host: 'xvideos.handsandhead.com', shortLabel: 'xvideos' },
  { mode: 'vault', host: 'vault.xvideos.handsandhead.com', shortLabel: 'vault' },
  { mode: 'stream', host: 'stream.xvideos.handsandhead.com', shortLabel: 'stream' },
  { mode: 'bridge', host: 'bridge.xvideos.handsandhead.com', shortLabel: 'bridge' },
  { mode: 'admin', host: 'admin.handsandhead.com', shortLabel: 'admin' },
];

export interface NativeVaultAppProps {
  embedded?: boolean;
}

export const NativeVaultApp: React.FC<NativeVaultAppProps> = ({ embedded = false }) => {
  // ── 0. Easy Short Bengali (bn) + Instant EN Toggle ──
  const [vaultLang, setVaultLang] = useState<VaultLang>(() => {
    if (typeof window === 'undefined') return 'bn';
    try {
      const saved = window.localStorage.getItem(VAULT_LANG_STORAGE_KEY);
      return saved === 'en' ? 'en' : 'bn';
    } catch {
      return 'bn';
    }
  });
  const t = VAULT_I18N[vaultLang];

  const toggleLanguage = () => {
    setVaultLang((prev) => {
      const next: VaultLang = prev === 'bn' ? 'en' : 'bn';
      try {
        window.localStorage.setItem(VAULT_LANG_STORAGE_KEY, next);
      } catch {}
      return next;
    });
  };

  // ── 1. Permanent Password Auth Gate ──
  const [authStatus, setAuthStatus] = useState<VaultAuthStatus>({
    ok: true,
    configuredViaEnv: false,
    claimed: false,
    requiresFirstRunClaim: true,
    authenticated: Boolean(getVaultBearerToken()),
  });
  const [vaultUnlocked, setVaultUnlocked] = useState<boolean>(() => Boolean(getVaultBearerToken()));
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // ── 2. Apps Script & Local Disk Source State ──
  const [appsScriptUrl, setAppsScriptUrl] = useState<string>(() => {
    if (typeof window === 'undefined') return DEFAULT_APPS_SCRIPT_URL;
    try {
      return window.localStorage.getItem(APPS_SCRIPT_STORAGE_KEY) || DEFAULT_APPS_SCRIPT_URL;
    } catch {
      return DEFAULT_APPS_SCRIPT_URL;
    }
  });
  const [appsScriptKey, setAppsScriptKey] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      return window.sessionStorage.getItem(APPS_SCRIPT_KEY_SESSION_KEY) || '';
    } catch {
      return '';
    }
  });
  const [appsScriptRootId, setAppsScriptRootId] = useState<string>(() => {
    if (typeof window === 'undefined') return 'root';
    try {
      return window.localStorage.getItem(APPS_SCRIPT_ROOT_FOLDER_KEY) || 'root';
    } catch {
      return 'root';
    }
  });
  const [appsScriptDraft, setAppsScriptDraft] = useState<string>(appsScriptUrl);
  const [appsScriptKeyDraft, setAppsScriptKeyDraft] = useState<string>(appsScriptKey);
  const [appsScriptRootDraft, setAppsScriptRootDraft] = useState<string>(appsScriptRootId);
  const [dataSource, setDataSource] = useState<'apps_script' | 'local'>('apps_script');
  const [showEndpointStudio, setShowEndpointStudio] = useState(false);
  const [appsScriptAuthRequired, setAppsScriptAuthRequired] = useState(false);
  const [copiedCodeGs, setCopiedCodeGs] = useState(false);
  const [brokenThumbs, setBrokenThumbs] = useState<Record<string, boolean>>({});

  // Local folder items loaded strictly from user disk selection (zero mock data)
  const [localItems, setLocalItems] = useState<VaultDriveItem[]>([]);
  const localObjectUrlsRef = useRef<string[]>([]);
  const localFolderInputRef = useRef<HTMLInputElement | null>(null);

  // ── 3. Unified View Mode ('drive' OR specific *.handsandhead.com host) ──
  const [activeView, setActiveView] = useState<'drive' | string>(() => {
    if (typeof window === 'undefined') return 'drive';
    try {
      const params = new URLSearchParams(window.location.search);
      const qHost = (params.get('vault_host') || params.get('subdomain') || '').toLowerCase().trim();
      const mapped =
        qHost === 'r2'
          ? 'xvideos-r2.handsandhead.com'
          : qHost === 'xvideos'
            ? 'xvideos.handsandhead.com'
            : qHost === 'vault'
              ? 'vault.xvideos.handsandhead.com'
              : qHost === 'stream'
                ? 'stream.xvideos.handsandhead.com'
                : qHost === 'bridge'
                  ? 'bridge.xvideos.handsandhead.com'
                  : qHost === 'admin'
                    ? 'admin.handsandhead.com'
                    : qHost;
      if (mapped && isValidHandsAndHeadHost(mapped) && mapped !== window.location.hostname.toLowerCase()) {
        return mapped;
      }
    } catch {}
    return 'drive';
  });
  const [customHosts, setCustomHosts] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(CUSTOM_SUBDOMAINS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((h) => isValidHandsAndHeadHost(String(h))) : [];
    } catch {
      return [];
    }
  });
  const [customHostInput, setCustomHostInput] = useState('');
  const [showAddHost, setShowAddHost] = useState(false);
  const [frameBlockedMap, setFrameBlockedMap] = useState<Record<string, boolean>>({});
  const [frameProbeStatus, setFrameProbeStatus] = useState<
    Record<string, { ok: boolean; latencyMs: number | null }>
  >({});
  const [forceIframeMap, setForceIframeMap] = useState<Record<string, boolean>>({});
  const [iframeReloadSeq, setIframeReloadSeq] = useState(0);

  // ── 4. Windows Explorer Multi-Pane Browser & Navigation State ──
  const initialTrail = useMemo<FolderCrumb[]>(
    () => [
      {
        id: appsScriptRootId || 'root',
        name: !appsScriptRootId || appsScriptRootId === 'root' ? 'My Drive' : 'Root Folder',
      },
    ],
    [appsScriptRootId]
  );
  const [folderHistory, setFolderHistory] = useState<FolderCrumb[][]>(() => [initialTrail]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const folderTrail = folderHistory[historyIndex] || initialTrail;
  const currentFolder = folderTrail[folderTrail.length - 1] || { id: 'root', name: 'My Drive' };

  const [showNavPane, setShowNavPane] = useState(true);
  const [expandedTreeIds, setExpandedTreeIds] = useState<Record<string, boolean>>({ root: true });
  const [folderTreeMap, setFolderTreeMap] = useState<Record<string, TreeFolderNode[]>>({});

  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    if (typeof window === 'undefined') return 'grid';
    try {
      return window.localStorage.getItem(VAULT_VIEW_STORAGE_KEY) === 'details' ? 'details' : 'grid';
    } catch {
      return 'grid';
    }
  });
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [focusedItemId, setFocusedItemId] = useState<string | null>(null);

  const [items, setItems] = useState<VaultDriveItem[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [mimeFilter, setMimeFilter] = useState<'all' | 'video' | 'image' | 'folder'>('all');

  // ── 5. Selected VLC Player Item ──
  const [selectedItem, setSelectedItem] = useState<VaultDriveItem | null>(null);

  const navigateToTrail = useCallback(
    (nextTrail: FolderCrumb[]) => {
      if (nextTrail.length === 0) return;
      setFolderHistory((prev) => {
        const truncated = prev.slice(0, historyIndex + 1);
        const top = truncated[truncated.length - 1];
        if (top && top[top.length - 1]?.id === nextTrail[nextTrail.length - 1]?.id) {
          return prev;
        }
        return [...truncated, nextTrail];
      });
      setHistoryIndex((prev) => prev + 1);
    },
    [historyIndex]
  );

  const openChildFolder = useCallback(
    (folder: { id: string; name: string }) => {
      setExpandedTreeIds((prev) => ({ ...prev, [currentFolder.id]: true, [folder.id]: true }));
      navigateToTrail([...folderTrail, { id: folder.id, name: folder.name }]);
    },
    [currentFolder.id, folderTrail, navigateToTrail]
  );

  const goBack = useCallback(() => {
    setHistoryIndex((idx) => Math.max(0, idx - 1));
  }, []);

  const goForward = useCallback(() => {
    setHistoryIndex((idx) => Math.min(folderHistory.length - 1, idx + 1));
  }, [folderHistory.length]);

  const goUp = useCallback(() => {
    if (folderTrail.length <= 1) return;
    navigateToTrail(folderTrail.slice(0, folderTrail.length - 1));
  }, [folderTrail, navigateToTrail]);

  const allSubdomainHosts = useMemo(() => {
    const base = DEFAULT_SUBDOMAINS.map((s) => s.host);
    const merged = [...base];
    for (const h of customHosts) {
      if (!merged.includes(h)) merged.push(h);
    }
    return merged;
  }, [customHosts]);

  // Cleanup local Blob URLs cleanly on unmount
  useEffect(() => {
    return () => {
      for (const u of localObjectUrlsRef.current) {
        URL.revokeObjectURL(u);
      }
      localObjectUrlsRef.current = [];
    };
  }, []);

  // Check server Vault Pass auth status
  useEffect(() => {
    fetchVaultAuthStatus()
      .then((status) => {
        setAuthStatus(status);
        setVaultUnlocked(status.authenticated);
      })
      .catch(() => {});
  }, []);

  // Populate tree cache whenever folder contents load
  const cacheTreeFolders = useCallback((parentId: string, loaded: VaultDriveItem[]) => {
    const childFolders = loaded
      .filter((i) => i.isFolder)
      .map((i) => ({ id: i.id, name: i.name }));
    setFolderTreeMap((prev) => ({ ...prev, [parentId]: childFolders }));
  }, []);

  // Load folder directly from Apps Script Drive endpoint or Local Picker
  const loadFolder = useCallback(
    async (opts?: { pageToken?: string | null; append?: boolean; bypassCache?: boolean }) => {
      if (!vaultUnlocked) return;

      if (dataSource === 'local') {
        const q = searchQuery.trim().toLowerCase();
        const filtered = localItems.filter((f) => {
          if (q && !f.name.toLowerCase().includes(q)) return false;
          if (mimeFilter === 'video') return f.isVideo || f.isFolder;
          if (mimeFilter === 'image') return f.isImage || f.isFolder;
          if (mimeFilter === 'folder') return f.isFolder;
          return true;
        });
        setItems(filtered);
        setNextPageToken(null);
        setDriveError(null);
        return;
      }

      if (!isValidAdapterHttpsUrl(appsScriptUrl)) {
        setItems([]);
        setNextPageToken(null);
        setDriveError(null);
        return;
      }

      setLoadingFiles(true);
      setDriveError(null);
      setAppsScriptAuthRequired(false);
      if (!opts?.append) setBrokenThumbs({});
      try {
        const listing = await fetchAppsScriptDriveFiles({
          endpointUrl: appsScriptUrl,
          folderId: currentFolder.id,
          key: appsScriptKey || undefined,
          pageToken: opts?.pageToken || null,
          q: searchQuery.trim() || undefined,
        });
        if (!searchQuery.trim()) {
          cacheTreeFolders(currentFolder.id, listing.files);
        }
        const filtered = listing.files.filter((f) => {
          if (mimeFilter === 'video') return f.isVideo || f.isFolder;
          if (mimeFilter === 'image') return f.isImage || f.isFolder;
          if (mimeFilter === 'folder') return f.isFolder;
          return true;
        });
        setItems((prev) => (opts?.append ? [...prev, ...filtered] : filtered));
        setNextPageToken(listing.nextPageToken);
      } catch (err: unknown) {
        if (err instanceof AppsScriptDiagnosticError && err.authRequired) {
          setAppsScriptAuthRequired(true);
          setShowEndpointStudio(true);
        }
        setDriveError(err instanceof Error ? err.message : 'Unable to load Drive files.');
        if (!opts?.append) setItems([]);
      } finally {
        setLoadingFiles(false);
      }
    },
    [
      vaultUnlocked,
      dataSource,
      localItems,
      appsScriptUrl,
      appsScriptKey,
      currentFolder.id,
      searchQuery,
      mimeFilter,
      cacheTreeFolders,
    ]
  );

  useEffect(() => {
    if (vaultUnlocked && activeView === 'drive') {
      loadFolder();
    }
  }, [vaultUnlocked, activeView, loadFolder]);

  // Lazy-fetch children into Left Explorer Tree when expanding an unloaded tree caret
  const handleToggleTreeNode = async (folder: TreeFolderNode) => {
    const nextOpen = !expandedTreeIds[folder.id];
    setExpandedTreeIds((prev) => ({ ...prev, [folder.id]: nextOpen }));
    if (nextOpen && !folderTreeMap[folder.id] && isValidAdapterHttpsUrl(appsScriptUrl)) {
      try {
        const listing = await fetchAppsScriptDriveFiles({
          endpointUrl: appsScriptUrl,
          folderId: folder.id,
          key: appsScriptKey || undefined,
        });
        cacheTreeFolders(folder.id, listing.files);
      } catch {
        // Non-fatal on tree caret prefetch
      }
    }
  };

  // Probe subdomain framing & reachability when switching to any *.handsandhead.com web view
  const probeSubdomain = useCallback(async (host: string) => {
    const matched = DEFAULT_SUBDOMAINS.find((s) => s.host === host);
    const results = await pingSubdomainEngines(
      matched ? [matched.mode] : undefined,
      matched ? undefined : [host]
    );
    const hit = results.find((r) => r.host === host) || results[0];
    if (hit) {
      setFrameProbeStatus((prev) => ({
        ...prev,
        [host]: { ok: hit.status === 'online', latencyMs: hit.latencyMs },
      }));
      if (hit.frameBlocked) {
        setFrameBlockedMap((prev) => ({ ...prev, [host]: true }));
      }
    }
  }, []);

  useEffect(() => {
    if (vaultUnlocked && activeView !== 'drive') {
      probeSubdomain(activeView).catch(() => {});
    }
  }, [vaultUnlocked, activeView, probeSubdomain]);

  // Sorted & partitioned Explorer items (folders first like Windows Explorer)
  const sortedItems = useMemo(() => {
    const copy = [...items];
    copy.sort((a, b) => {
      if (a.isFolder !== b.isFolder) return a.isFolder ? -1 : 1;
      let cmp = 0;
      if (sortField === 'name') {
        cmp = a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
      } else if (sortField === 'type') {
        cmp = a.mimeType.localeCompare(b.mimeType);
      } else if (sortField === 'modified') {
        cmp = (a.modifiedTime || '').localeCompare(b.modifiedTime || '');
      } else if (sortField === 'size') {
        cmp = (a.size || 0) - (b.size || 0);
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [items, sortField, sortDir]);

  const folderItems = useMemo(() => sortedItems.filter((i) => i.isFolder), [sortedItems]);
  const mediaItems = useMemo(() => sortedItems.filter((i) => !i.isFolder), [sortedItems]);
  const playlistItems = useMemo(
    () => sortedItems.filter((i) => !i.isFolder && (i.isVideo || i.isAudio || i.isImage)),
    [sortedItems]
  );

  // Explorer Keyboard Navigation (ArrowUp / ArrowDown / Enter / Backspace)
  useEffect(() => {
    if (!vaultUnlocked || activeView !== 'drive') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }

      if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        goBack();
        return;
      }
      if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        goForward();
        return;
      }
      if (e.key === 'Backspace' && !selectedItem) {
        e.preventDefault();
        goUp();
        return;
      }

      if (sortedItems.length === 0) return;
      const currentIdx = focusedItemId
        ? sortedItems.findIndex((x) => x.id === focusedItemId)
        : -1;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const nextIdx = currentIdx < 0 ? 0 : Math.min(sortedItems.length - 1, currentIdx + 1);
        setFocusedItemId(sortedItems[nextIdx].id);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const nextIdx = currentIdx <= 0 ? 0 : currentIdx - 1;
        setFocusedItemId(sortedItems[nextIdx].id);
      } else if (e.key === 'Enter' && currentIdx >= 0) {
        e.preventDefault();
        const item = sortedItems[currentIdx];
        if (item.isFolder) {
          openChildFolder({ id: item.id, name: item.name });
        } else {
          setSelectedItem(item);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    vaultUnlocked,
    activeView,
    sortedItems,
    focusedItemId,
    selectedItem,
    goBack,
    goForward,
    goUp,
    openChildFolder,
  ]);

  // Auth Handlers
  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passphrase.trim().length < 6) {
      setAuthError(t.minCharsError);
      return;
    }
    if (authStatus.requiresFirstRunClaim && passphrase !== confirmPassphrase) {
      setAuthError(t.mismatchError);
      return;
    }
    setAuthBusy(true);
    try {
      await unlockOrClaimVault(passphrase.trim());
      setPassphrase('');
      setConfirmPassphrase('');
      setVaultUnlocked(true);
      const nextStatus = await fetchVaultAuthStatus().catch(() => null);
      if (nextStatus) setAuthStatus(nextStatus);
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Invalid vault password.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLock = async () => {
    await lockMediaVault();
    clearDriveFolderCache();
    for (const u of localObjectUrlsRef.current) URL.revokeObjectURL(u);
    localObjectUrlsRef.current = [];
    setLocalItems([]);
    setVaultUnlocked(false);
    setSelectedItem(null);
    setItems([]);
    const nextStatus = await fetchVaultAuthStatus().catch(() => null);
    if (nextStatus) setAuthStatus(nextStatus);
  };

  const handleSaveAppsScript = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = appsScriptDraft.trim() || DEFAULT_APPS_SCRIPT_URL;
    const cleanedKey = appsScriptKeyDraft.trim();
    const cleanedRoot = appsScriptRootDraft.trim() || 'root';
    if (!isValidAdapterHttpsUrl(cleaned)) {
      setDriveError('Apps Script URL must be a valid public https:// URL.');
      return;
    }
    setDriveError(null);
    setAppsScriptAuthRequired(false);
    setAppsScriptUrl(cleaned);
    setAppsScriptDraft(cleaned);
    setAppsScriptKey(cleanedKey);
    setAppsScriptRootId(cleanedRoot);
    setAppsScriptRootDraft(cleanedRoot);
    const rootCrumb: FolderCrumb = {
      id: cleanedRoot,
      name: cleanedRoot === 'root' ? 'My Drive' : 'Root Folder',
    };
    setFolderHistory([[rootCrumb]]);
    setHistoryIndex(0);
    setDataSource('apps_script');
    try {
      window.localStorage.setItem(APPS_SCRIPT_STORAGE_KEY, cleaned);
      window.localStorage.setItem(APPS_SCRIPT_ROOT_FOLDER_KEY, cleanedRoot);
      if (cleanedKey) window.sessionStorage.setItem(APPS_SCRIPT_KEY_SESSION_KEY, cleanedKey);
      else window.sessionStorage.removeItem(APPS_SCRIPT_KEY_SESSION_KEY);
    } catch {}
    setShowEndpointStudio(false);
  };

  const handleResetAppsScriptDefault = () => {
    setAppsScriptDraft(DEFAULT_APPS_SCRIPT_URL);
    setAppsScriptKeyDraft('');
    setAppsScriptRootDraft('root');
    setAppsScriptUrl(DEFAULT_APPS_SCRIPT_URL);
    setAppsScriptKey('');
    setAppsScriptRootId('root');
    setFolderHistory([[{ id: 'root', name: 'My Drive' }]]);
    setHistoryIndex(0);
    setDataSource('apps_script');
    setDriveError(null);
    setAppsScriptAuthRequired(false);
    try {
      window.localStorage.setItem(APPS_SCRIPT_STORAGE_KEY, DEFAULT_APPS_SCRIPT_URL);
      window.localStorage.removeItem(APPS_SCRIPT_ROOT_FOLDER_KEY);
      window.sessionStorage.removeItem(APPS_SCRIPT_KEY_SESSION_KEY);
    } catch {}
  };

  const handleLocalFolderPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    for (const u of localObjectUrlsRef.current) URL.revokeObjectURL(u);
    localObjectUrlsRef.current = [];

    const mapped: VaultDriveItem[] = [];
    for (let i = 0; i < fileList.length; i++) {
      const f = fileList[i];
      const lower = f.name.toLowerCase();
      const isVideo =
        f.type.startsWith('video/') || /\.(mp4|m4v|mkv|mov|webm|avi|ts|3gp)$/.test(lower);
      const isImage =
        f.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif|bmp|avif|svg)$/.test(lower);
      const isAudio = f.type.startsWith('audio/') || /\.(mp3|wav|aac|m4a|flac|ogg)$/.test(lower);
      if (!isVideo && !isImage && !isAudio) continue;

      const blobUrl = URL.createObjectURL(f);
      localObjectUrlsRef.current.push(blobUrl);
      mapped.push({
        id: `local_${i}_${f.name}`,
        name: f.webkitRelativePath || f.name,
        mimeType: f.type || (isVideo ? 'video/mp4' : isImage ? 'image/jpeg' : 'audio/mpeg'),
        size: f.size,
        modifiedTime: new Date(f.lastModified).toISOString(),
        parents: ['local'],
        thumbnailLink: isImage ? blobUrl : undefined,
        directStreamUrl: blobUrl,
        isFolder: false,
        isVideo,
        isImage,
        isAudio,
      });
    }

    setLocalItems(mapped);
    setDataSource('local');
    setDriveError(null);
    setFolderHistory([[{ id: 'local', name: t.localFolder }]]);
    setHistoryIndex(0);
    setSelectedItem(null);
  };

  const handleCopyCodeGs = async () => {
    try {
      await navigator.clipboard.writeText(RECOMMENDED_APPS_SCRIPT_CODE);
      setCopiedCodeGs(true);
      window.setTimeout(() => setCopiedCodeGs(false), 2200);
    } catch {}
  };

  const handleAddCustomSubdomain = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = customHostInput
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .split('/')[0];
    if (!isValidHandsAndHeadHost(clean)) return;
    const next = customHosts.includes(clean) ? customHosts : [...customHosts, clean];
    setCustomHosts(next);
    try {
      window.localStorage.setItem(CUSTOM_SUBDOMAINS_KEY, JSON.stringify(next));
    } catch {}
    setCustomHostInput('');
    setShowAddHost(false);
    setActiveView(clean);
  };

  const handleSortHeader = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const switchViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    try {
      window.localStorage.setItem(VAULT_VIEW_STORAGE_KEY, mode);
    } catch {}
  };

  // Resolve real thumbnail/stream URLs
  const getItemThumbUrl = (item: VaultDriveItem): string | null => {
    if (item.thumbnailLink) return item.thumbnailLink;
    return null;
  };

  const getItemStreamUrl = (item: VaultDriveItem): string => {
    if (dataSource === 'local' && item.directStreamUrl) return item.directStreamUrl;
    if (item.directStreamUrl) return item.directStreamUrl;
    if (item.thumbnailLink && item.isImage) return item.thumbnailLink;
    return item.webViewLink || '';
  };

  // ── LOCKED VIEW: PERMANENT PASSWORD GATE (INLINE INSIDE ADMIN PANEL) ──
  if (!vaultUnlocked) {
    const isFirstRun = authStatus.requiresFirstRunClaim;
    return (
      <div
        className={
          embedded
            ? 'min-h-[540px] border border-white/[0.1] bg-[#0B0B0F] text-zinc-100 flex items-center justify-center p-6'
            : 'min-h-screen bg-[#09090B] text-zinc-100 flex items-center justify-center p-6'
        }
      >
        <div className="w-full max-w-md bg-[#111115] border border-white/[0.12] p-7 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-mono text-rose-400">{PRIMARY_DRIVE_ACCOUNT}</div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-white">
                {isFirstRun ? t.setPasswordTitle : t.unlockTitle}
              </h1>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleLanguage}
                className="h-9 px-2.5 border border-white/[0.12] bg-[#09090B] text-xs font-mono text-zinc-300 hover:text-white cursor-pointer"
              >
                {t.langToggle}
              </button>
              <div className="w-9 h-9 border border-white/[0.12] bg-[#09090B] flex items-center justify-center text-rose-500">
                <Lock className="w-4 h-4" />
              </div>
            </div>
          </div>

          {authError && (
            <div className="p-2.5 border border-rose-500/50 bg-rose-950/30 text-xs font-mono text-rose-200">
              {authError}
            </div>
          )}

          <form onSubmit={handleUnlock} className="space-y-3.5">
            <div className="relative">
              <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder={isFirstRun ? t.createPasswordPlaceholder : t.passwordPlaceholder}
                autoComplete="current-password"
                autoFocus
                className="w-full h-11 pl-10 pr-3 bg-[#09090B] border border-white/[0.14] text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500"
              />
            </div>

            {isFirstRun && (
              <input
                type="password"
                value={confirmPassphrase}
                onChange={(e) => setConfirmPassphrase(e.target.value)}
                placeholder={t.confirmPasswordPlaceholder}
                autoComplete="new-password"
                className="w-full h-11 px-3 bg-[#09090B] border border-white/[0.14] text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500"
              />
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full h-11 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              {authBusy ? t.verifying : isFirstRun ? t.setAndUnlockAction : t.unlockAction}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Recursive Explorer Folder Tree Renderer
  const renderTreeNodes = (parentId: string, depth: number) => {
    const children = folderTreeMap[parentId];
    if (!children || children.length === 0) return null;
    return children.map((node) => {
      const isExpanded = Boolean(expandedTreeIds[node.id]);
      const isActive = currentFolder.id === node.id && dataSource !== 'local';
      return (
        <div key={node.id}>
          <div
            className={`flex items-center gap-1 pr-2 py-1 text-xs cursor-pointer transition-colors ${
              isActive
                ? 'bg-rose-600/20 text-white font-semibold'
                : 'text-zinc-300 hover:bg-white/[0.05] hover:text-white'
            }`}
            style={{ paddingLeft: `${8 + depth * 12}px` }}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleToggleTreeNode(node);
              }}
              aria-label="Expand folder"
              className="w-4 h-4 flex items-center justify-center text-zinc-500 hover:text-white shrink-0"
            >
              {isExpanded ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronRight className="w-3 h-3" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setDataSource('apps_script');
                setExpandedTreeIds((prev) => ({ ...prev, [node.id]: true }));
                navigateToTrail([{ id: appsScriptRootId || 'root', name: t.myDrive }, node]);
              }}
              className="flex-1 min-w-0 flex items-center gap-1.5 text-left truncate cursor-pointer"
            >
              {isActive ? (
                <FolderOpen className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              ) : (
                <Folder className="w-3.5 h-3.5 text-amber-400/90 shrink-0" />
              )}
              <span className="truncate">{node.name}</span>
            </button>
          </div>
          {isExpanded && renderTreeNodes(node.id, depth + 1)}
        </div>
      );
    });
  };

  // ── UNLOCKED VIEW: WINDOWS EXPLORER + VLC DECK + SUBDOMAIN WEB VIEW ──
  const isSubdomainWebView = activeView !== 'drive';
  const isSelfHost =
    typeof window !== 'undefined' &&
    window.location.hostname.toLowerCase() === activeView.toLowerCase();
  const isFrameBlocked =
    isSelfHost || (Boolean(frameBlockedMap[activeView]) && !forceIframeMap[activeView]);
  const probeMeta = frameProbeStatus[activeView];

  const rootTreeId = appsScriptRootId || 'root';

  return (
    <div
      className={
        embedded
          ? 'min-h-[720px] border border-white/[0.1] bg-[#09090B] text-zinc-100 flex flex-col'
          : 'min-h-screen bg-[#09090B] text-zinc-100 flex flex-col'
      }
    >
      {/* Hidden PC Directory Picker Input */}
      <input
        ref={localFolderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        onChange={handleLocalFolderPick}
        className="hidden"
      />

      {/* Row 1: 3-Zone Top Bar (Account — Drive + Subdomain Select + Language — Pinned Lock) */}
      <header className="h-12 px-4 sm:px-5 border-b border-white/[0.08] bg-[#0B0B0F] flex items-center justify-between gap-3 shrink-0">
        <span className="text-xs font-mono font-semibold text-white whitespace-nowrap shrink-0">
          {PRIMARY_DRIVE_ACCOUNT}
        </span>

        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => setActiveView('drive')}
            className={`h-8 px-3 text-xs font-mono cursor-pointer whitespace-nowrap shrink-0 border transition-colors ${
              activeView === 'drive'
                ? 'bg-zinc-100 border-zinc-100 text-zinc-950 font-semibold'
                : 'bg-[#111115] border-white/[0.1] text-zinc-300 hover:text-white'
            }`}
          >
            {t.driveBtn}
          </button>

          <select
            aria-label="Select *.handsandhead.com subdomain"
            value={activeView === 'drive' ? '' : activeView}
            onChange={(e) => {
              const val = e.target.value;
              setActiveView(val || 'drive');
            }}
            className="h-8 max-w-[200px] px-2.5 bg-[#111115] border border-white/[0.12] text-xs font-mono text-zinc-200 focus:outline-none focus:border-rose-500 cursor-pointer"
          >
            <option value="">{t.subdomainsPlaceholder}</option>
            {allSubdomainHosts.map((host) => (
              <option key={host} value={host}>
                {host}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowAddHost((v) => !v)}
            title={t.addSubdomainTitle}
            aria-label={t.addSubdomainTitle}
            className="h-8 w-8 border border-white/[0.12] bg-[#111115] text-zinc-400 hover:text-white cursor-pointer inline-flex items-center justify-center shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={toggleLanguage}
            title="Switch বাংলা / English"
            className="h-8 px-2.5 border border-white/[0.12] bg-[#111115] text-xs font-mono text-zinc-200 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            {t.langToggle}
          </button>
        </div>

        <button
          type="button"
          onClick={handleLock}
          title={t.lockBtn}
          className="h-8 px-3 bg-[#111115] border border-white/[0.14] hover:border-rose-500 text-xs font-mono text-zinc-200 cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
        >
          <Lock className="w-3.5 h-3.5 text-rose-400" />
          <span>{t.lockBtn}</span>
        </button>
      </header>

      {/* Row 2: Non-Clipping Subdomain Quick-Switch Strip */}
      <nav
        aria-label="Subdomain quick switcher"
        className="px-4 sm:px-5 py-1.5 border-b border-white/[0.08] bg-[#0D0D12] flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0"
      >
        {allSubdomainHosts.map((host) => {
          const preset = DEFAULT_SUBDOMAINS.find((s) => s.host === host);
          const shortLabel = preset ? preset.shortLabel : host.replace(/\.handsandhead\.com$/i, '');
          return (
            <button
              key={host}
              type="button"
              title={host}
              onClick={() => setActiveView(host)}
              className={`px-2.5 py-1 text-[11px] font-mono cursor-pointer whitespace-nowrap shrink-0 border transition-colors ${
                activeView === host
                  ? 'bg-rose-600 border-rose-600 text-white font-semibold'
                  : 'bg-[#111115] border-white/[0.09] text-zinc-400 hover:text-white'
              }`}
            >
              {shortLabel}
            </button>
          );
        })}
      </nav>

      {/* Inline Custom *.handsandhead.com Subdomain Input */}
      {showAddHost && (
        <form
          onSubmit={handleAddCustomSubdomain}
          className="px-4 sm:px-5 py-2 bg-[#0D0D12] border-b border-white/[0.08] flex items-center gap-2"
        >
          <input
            type="text"
            value={customHostInput}
            onChange={(e) => setCustomHostInput(e.target.value)}
            placeholder="sub.handsandhead.com"
            className="h-8 w-64 px-2.5 bg-[#09090B] border border-white/[0.14] text-xs font-mono text-white focus:outline-none focus:border-rose-500"
          />
          <button
            type="submit"
            className="h-8 px-3 bg-zinc-100 text-zinc-950 text-xs font-semibold cursor-pointer"
          >
            Add
          </button>
        </form>
      )}

      {/* ── VIEW 1: SUBDOMAIN WEB VIEW ── */}
      {isSubdomainWebView ? (
        <main className="flex-1 flex flex-col bg-[#09090B] min-h-0">
          <div className="px-4 sm:px-6 py-2 bg-[#0D0D12] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-mono text-zinc-300">
              <span>https://{activeView}</span>
              {probeMeta && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className={probeMeta.ok ? 'text-emerald-400' : 'text-zinc-500'}>
                    {probeMeta.ok ? `${probeMeta.latencyMs ?? 0}ms` : 'Unreachable'}
                  </span>
                </>
              )}
              {isFrameBlocked && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300">Framing blocked</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setForceIframeMap((prev) => ({ ...prev, [activeView]: true }));
                  setIframeReloadSeq((s) => s + 1);
                  probeSubdomain(activeView).catch(() => {});
                }}
                className="h-8 px-2.5 bg-[#111115] border border-white/[0.12] text-xs font-mono text-zinc-200 hover:text-white cursor-pointer inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Reload</span>
              </button>
              <a
                href={`https://${activeView}`}
                target="_blank"
                rel="noopener noreferrer"
                className="h-8 px-3 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <span>Open</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {isFrameBlocked ? (
            <div className="flex-1 flex items-center justify-center p-6">
              <div className="max-w-md w-full bg-[#111115] border border-white/[0.12] p-6 space-y-4 text-center">
                <div className="text-sm font-display font-bold text-white">{activeView}</div>
                <p className="text-xs text-zinc-400">
                  This subdomain restricts embedded framing or is unreachable from the preview frame.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <a
                    href={`https://${activeView}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-9 px-4 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <span>Open {activeView}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      setForceIframeMap((prev) => ({ ...prev, [activeView]: true }))
                    }
                    className="h-9 px-3 bg-[#09090B] border border-white/[0.14] text-xs font-mono text-zinc-300 hover:text-white cursor-pointer"
                  >
                    Try Embed
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveView('drive')}
                    className="h-9 px-3 bg-[#09090B] border border-white/[0.14] text-xs font-mono text-zinc-300 hover:text-white cursor-pointer"
                  >
                    {t.driveBtn}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <iframe
              key={`${activeView}-${iframeReloadSeq}`}
              src={`https://${activeView}`}
              title={activeView}
              allow="autoplay; fullscreen; picture-in-picture"
              onError={() =>
                setFrameBlockedMap((prev) => ({ ...prev, [activeView]: true }))
              }
              className="flex-1 w-full min-h-[72vh] bg-black border-0"
            />
          )}
        </main>
      ) : (
        /* ── VIEW 2: WINDOWS EXPLORER + VLC PLAYER ── */
        <div className="flex-1 flex flex-col min-h-0">
          {/* Windows Explorer Navigation & Address Toolbar */}
          <div className="px-3.5 py-2 border-b border-white/[0.08] bg-[#0D0D12] flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setShowNavPane((v) => !v)}
                title={t.navTreeTitle}
                aria-label={t.navTreeTitle}
                className={`h-8 w-8 border cursor-pointer inline-flex items-center justify-center ${
                  showNavPane
                    ? 'border-zinc-200 bg-zinc-100 text-zinc-950'
                    : 'border-white/[0.12] bg-[#111115] text-zinc-300 hover:text-white'
                }`}
              >
                <PanelLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={historyIndex <= 0}
                onClick={goBack}
                title={t.backTitle}
                className="h-8 w-8 border border-white/[0.12] bg-[#111115] disabled:opacity-35 text-zinc-300 hover:text-white cursor-pointer inline-flex items-center justify-center"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={historyIndex >= folderHistory.length - 1}
                onClick={goForward}
                title={t.forwardTitle}
                className="h-8 w-8 border border-white/[0.12] bg-[#111115] disabled:opacity-35 text-zinc-300 hover:text-white cursor-pointer inline-flex items-center justify-center"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={folderTrail.length <= 1}
                onClick={goUp}
                title={t.upTitle}
                className="h-8 w-8 border border-white/[0.12] bg-[#111115] disabled:opacity-35 text-zinc-300 hover:text-white cursor-pointer inline-flex items-center justify-center"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Address Bar Breadcrumbs */}
            <div className="flex-1 min-w-[200px] h-8 px-2.5 bg-[#09090B] border border-white/[0.12] flex items-center gap-1 overflow-x-auto scrollbar-none text-xs font-mono">
              <HardDrive className="w-3.5 h-3.5 text-rose-400 shrink-0 mr-1" />
              {folderTrail.map((crumb, idx) => (
                <React.Fragment key={`${crumb.id}-${idx}`}>
                  {idx > 0 && <ChevronRight className="w-3 h-3 text-zinc-600 shrink-0" />}
                  <button
                    type="button"
                    onClick={() => navigateToTrail(folderTrail.slice(0, idx + 1))}
                    className={`px-1.5 py-0.5 cursor-pointer whitespace-nowrap shrink-0 ${
                      idx === folderTrail.length - 1
                        ? 'text-white font-semibold'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {idx === 0 && crumb.id === 'root' ? t.myDrive : crumb.name}
                  </button>
                </React.Fragment>
              ))}
            </div>

            {/* Search, Type Filter, View Mode, Sync & OAuth */}
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="h-8 w-36 sm:w-44 pl-8 pr-2 bg-[#111115] border border-white/[0.12] text-xs text-white focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="flex items-center border border-white/[0.12] bg-[#111115] p-0.5">
                {(
                  [
                    { id: 'all' as const, label: t.filterAll },
                    { id: 'video' as const, label: t.filterVideos },
                    { id: 'image' as const, label: t.filterImages },
                    { id: 'folder' as const, label: t.filterFolders },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setMimeFilter(f.id)}
                    className={`px-2 py-1 text-[11px] font-mono cursor-pointer whitespace-nowrap ${
                      mimeFilter === f.id
                        ? 'bg-zinc-100 text-zinc-950 font-semibold'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Grid / Details View Switcher */}
              <div className="flex items-center border border-white/[0.12] bg-[#111115] p-0.5">
                <button
                  type="button"
                  onClick={() => switchViewMode('grid')}
                  title={t.viewGrid}
                  className={`h-7 px-2 inline-flex items-center gap-1 text-[11px] font-mono cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-zinc-100 text-zinc-950 font-semibold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t.viewGrid}</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchViewMode('details')}
                  title={t.viewDetails}
                  className={`h-7 px-2 inline-flex items-center gap-1 text-[11px] font-mono cursor-pointer ${
                    viewMode === 'details'
                      ? 'bg-zinc-100 text-zinc-950 font-semibold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t.viewDetails}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => loadFolder({ bypassCache: true })}
                title={t.refreshTitle}
                aria-label={t.refreshTitle}
                className="h-8 w-8 border border-white/[0.12] bg-[#111115] text-zinc-300 hover:text-white cursor-pointer inline-flex items-center justify-center"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingFiles ? 'animate-spin' : ''}`} />
              </button>

              <button
                type="button"
                onClick={() => setShowEndpointStudio((v) => !v)}
                className={`h-8 px-2.5 border text-xs font-mono cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                  showEndpointStudio || appsScriptAuthRequired
                    ? 'border-rose-500 bg-rose-600/20 text-white'
                    : 'border-white/[0.12] bg-[#111115] text-zinc-200 hover:text-white'
                }`}
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>{t.endpointBtn}</span>
              </button>
            </div>
          </div>

          {/* Apps Script Sync & Code.gs Configuration Drawer */}
          {showEndpointStudio && (
            <section className="border-b border-white/[0.1] bg-[#111115] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-white">{t.setupGuideTitle}</span>
                  <span className="px-2 py-0.5 text-[11px] font-mono bg-zinc-100 text-zinc-950 font-semibold">
                    {t.tabAppsScript}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEndpointStudio(false)}
                  className="text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <form onSubmit={handleSaveAppsScript} className="flex flex-wrap items-center gap-2">
                  <input
                    type="url"
                    value={appsScriptDraft}
                    onChange={(e) => setAppsScriptDraft(e.target.value)}
                    placeholder={DEFAULT_APPS_SCRIPT_URL}
                    aria-label="Apps Script Web App URL"
                    className="h-9 flex-1 min-w-[240px] px-3 bg-[#09090B] border border-white/[0.14] text-xs font-mono text-white focus:outline-none focus:border-rose-500"
                  />
                  <input
                    type="text"
                    value={appsScriptRootDraft}
                    onChange={(e) => setAppsScriptRootDraft(e.target.value)}
                    placeholder="Folder ID / root"
                    aria-label="Root folderId"
                    className="h-9 w-40 px-3 bg-[#09090B] border border-white/[0.14] text-xs font-mono text-white focus:outline-none focus:border-rose-500"
                  />
                  <input
                    type="password"
                    value={appsScriptKeyDraft}
                    onChange={(e) => setAppsScriptKeyDraft(e.target.value)}
                    placeholder="?key="
                    aria-label="Optional key parameter"
                    autoComplete="off"
                    className="h-9 w-36 px-3 bg-[#09090B] border border-white/[0.14] text-xs font-mono text-white focus:outline-none focus:border-rose-500"
                  />
                  <button
                    type="submit"
                    className="h-9 px-4 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {t.applyBtn}
                  </button>
                  <button
                    type="button"
                    onClick={handleResetAppsScriptDefault}
                    className="h-9 px-3 bg-[#09090B] border border-white/[0.14] text-xs font-mono text-zinc-300 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {t.resetBtn}
                  </button>
                </form>

                <div className="border border-white/[0.08] bg-[#09090B] p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1 text-xs text-zinc-300">
                    <div className="text-amber-300 font-medium">{t.appsScriptHintShort}</div>
                    {t.appsScriptSteps.map((step) => (
                      <div key={step} className="text-zinc-400">
                        {step}
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleCopyCodeGs}
                      className="h-8 px-3 bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      {copiedCodeGs ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedCodeGs ? t.copiedCodeGs : t.copyCodeGs}</span>
                    </button>
                    <a
                      href="https://script.google.com/home"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-8 px-3 bg-[#111115] border border-white/[0.14] text-xs font-mono text-zinc-200 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <span>script.google.com</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Explorer Split Pane (Left Tree + Right Workspace & VLC Stage) */}
          <div className="flex-1 flex min-h-0">
            {/* Left Collapsible Windows Explorer Folder Tree */}
            {showNavPane && (
              <aside className="w-56 xl:w-64 border-r border-white/[0.08] bg-[#0B0B0F] flex flex-col shrink-0 overflow-y-auto">
                <div className="px-3 py-2 border-b border-white/[0.06] text-[11px] font-mono text-zinc-400">
                  {t.quickAccess}
                </div>

                <div className="py-1 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDataSource('apps_script');
                      navigateToTrail([{ id: rootTreeId, name: t.myDrive }]);
                    }}
                    className={`w-full px-3 py-1.5 text-left text-xs flex items-center gap-2 cursor-pointer ${
                      dataSource !== 'local' && currentFolder.id === rootTreeId
                        ? 'bg-rose-600/20 text-white font-semibold'
                        : 'text-zinc-300 hover:bg-white/[0.05]'
                    }`}
                  >
                    <HardDrive className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    <span className="truncate">{t.myDrive}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => localFolderInputRef.current?.click()}
                    className={`w-full px-3 py-1.5 text-left text-xs flex items-center gap-2 cursor-pointer ${
                      dataSource === 'local'
                        ? 'bg-rose-600/20 text-white font-semibold'
                        : 'text-zinc-300 hover:bg-white/[0.05]'
                    }`}
                  >
                    <Folder className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <span className="truncate">{t.localFolder}</span>
                  </button>
                </div>

                <div className="px-3 py-2 border-t border-b border-white/[0.06] text-[11px] font-mono text-zinc-400">
                  {t.folderTree}
                </div>
                <div className="flex-1 overflow-y-auto py-1">{renderTreeNodes(rootTreeId, 0)}</div>
              </aside>
            )}

            {/* Right Main Explorer Viewport & VLC Stage */}
            <main className="flex-1 min-w-0 p-4 space-y-4 overflow-y-auto">
              {/* Inline Error Banner */}
              {driveError && (
                <div className="p-3 border border-rose-500/50 bg-rose-950/30 text-xs font-mono text-rose-200 flex flex-wrap items-center justify-between gap-2">
                  <span>{driveError}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowEndpointStudio(true)}
                      className="h-7 px-2.5 bg-rose-600 hover:bg-rose-500 text-[11px] text-white font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {t.setupGuideTitle}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDriveError(null)}
                      aria-label="Dismiss error"
                      className="text-rose-300 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* VLC Media Player Deck (Single Active Video Element) */}
              {selectedItem && (
                <VlcPlayerDeck
                  item={selectedItem}
                  playlist={playlistItems}
                  t={t}
                  streamUrl={getItemStreamUrl(selectedItem)}
                  thumbUrl={getItemThumbUrl(selectedItem)}
                  onSelectItem={(item) => {
                    setSelectedItem(item);
                    setFocusedItemId(item.id);
                  }}
                  onClose={() => setSelectedItem(null)}
                />
              )}

              {/* File Browser Content States */}
              {!appsScriptUrl && dataSource !== 'local' ? (
                <div className="min-h-[380px] border border-white/[0.1] bg-[#0D0D12] flex flex-col items-center justify-center p-6 text-center space-y-4">
                  <div className="text-sm font-mono text-zinc-200">{PRIMARY_DRIVE_ACCOUNT}</div>
                  <p className="text-xs text-zinc-400 max-w-md">{t.noSetupYet}</p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowEndpointStudio(true)}
                      className="h-9 px-4 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      {t.useAppsScriptBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => localFolderInputRef.current?.click()}
                      className="h-9 px-4 bg-[#111115] border border-white/[0.14] text-xs font-mono text-zinc-200 hover:text-white cursor-pointer"
                    >
                      {t.localFolder}
                    </button>
                  </div>
                </div>
              ) : loadingFiles && sortedItems.length === 0 ? (
                <div className="min-h-[320px] border border-white/[0.08] bg-[#0D0D12] flex items-center justify-center text-xs font-mono text-zinc-400">
                  {t.loadingFolder} ({currentFolder.name})
                </div>
              ) : sortedItems.length === 0 ? (
                <div className="min-h-[320px] border border-white/[0.08] bg-[#0D0D12] flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <div className="text-xs font-mono text-zinc-400">
                    {driveError ? t.endpointEmptyHint : t.emptyFolder}
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => loadFolder({ bypassCache: true })}
                      className="h-8 px-3 bg-[#111115] border border-white/[0.14] text-xs font-mono text-zinc-200 hover:text-white cursor-pointer"
                    >
                      {t.refreshTitle}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowEndpointStudio(true)}
                      className="h-8 px-3 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      {t.useAppsScriptBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => localFolderInputRef.current?.click()}
                      className="h-8 px-3 bg-[#111115] border border-white/[0.14] text-xs font-mono text-zinc-200 hover:text-white cursor-pointer"
                    >
                      {t.localFolder}
                    </button>
                  </div>
                </div>
              ) : viewMode === 'details' ? (
                /* ── WINDOWS EXPLORER DETAILS TABLE VIEW ── */
                <div className="border border-white/[0.1] bg-[#0B0B0F] overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/[0.08] bg-[#111115] text-[11px] font-mono text-zinc-400">
                        <th className="py-2 px-3 font-medium">
                          <button
                            type="button"
                            onClick={() => handleSortHeader('name')}
                            className="cursor-pointer hover:text-white"
                          >
                            {t.colName} {sortField === 'name' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                          </button>
                        </th>
                        <th className="py-2 px-3 font-medium w-24">
                          <button
                            type="button"
                            onClick={() => handleSortHeader('type')}
                            className="cursor-pointer hover:text-white"
                          >
                            {t.colType} {sortField === 'type' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                          </button>
                        </th>
                        <th className="py-2 px-3 font-medium w-40">
                          <button
                            type="button"
                            onClick={() => handleSortHeader('modified')}
                            className="cursor-pointer hover:text-white"
                          >
                            {t.colModified}{' '}
                            {sortField === 'modified' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                          </button>
                        </th>
                        <th className="py-2 px-3 font-medium w-24 text-right">
                          <button
                            type="button"
                            onClick={() => handleSortHeader('size')}
                            className="cursor-pointer hover:text-white"
                          >
                            {t.colSize} {sortField === 'size' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                          </button>
                        </th>
                        <th className="py-2 px-3 font-medium w-24 text-right">{t.colDuration}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05] text-xs">
                      {sortedItems.map((entry) => {
                        const isSelected =
                          selectedItem?.id === entry.id || focusedItemId === entry.id;
                        const durMs = Number(entry.videoMediaMetadata?.durationMillis || 0);
                        const typeLabel = entry.isFolder
                          ? t.typeFolder
                          : entry.isVideo
                            ? t.typeVideo
                            : entry.isImage
                              ? t.typeImage
                              : entry.isAudio
                                ? t.typeAudio
                                : t.typeFile;
                        return (
                          <tr
                            key={entry.id}
                            onClick={() => {
                              setFocusedItemId(entry.id);
                              if (!entry.isFolder) setSelectedItem(entry);
                            }}
                            onDoubleClick={() => {
                              if (entry.isFolder) openChildFolder({ id: entry.id, name: entry.name });
                              else setSelectedItem(entry);
                            }}
                            className={`h-9 cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-rose-600/20 text-white'
                                : 'text-zinc-200 hover:bg-white/[0.04]'
                            }`}
                          >
                            <td className="px-3 py-1.5">
                              <div className="flex items-center gap-2 min-w-0">
                                {entry.isFolder ? (
                                  <Folder className="w-4 h-4 text-amber-400 shrink-0" />
                                ) : entry.isVideo ? (
                                  <VideoIcon className="w-4 h-4 text-rose-400 shrink-0" />
                                ) : entry.isImage ? (
                                  <ImageIcon className="w-4 h-4 text-sky-400 shrink-0" />
                                ) : entry.isAudio ? (
                                  <Music className="w-4 h-4 text-emerald-400 shrink-0" />
                                ) : (
                                  <FileIcon className="w-4 h-4 text-zinc-400 shrink-0" />
                                )}
                                <span className="truncate">{entry.name}</span>
                                {!entry.isFolder && (
                                  <Play className="w-3 h-3 text-zinc-500 ml-auto shrink-0" />
                                )}
                              </div>
                            </td>
                            <td className="px-3 py-1.5 font-mono text-[11px] text-zinc-400">
                              {typeLabel}
                            </td>
                            <td className="px-3 py-1.5 font-mono text-[11px] text-zinc-400 tabular-nums">
                              {entry.modifiedTime
                                ? new Date(entry.modifiedTime).toLocaleDateString()
                                : '—'}
                            </td>
                            <td className="px-3 py-1.5 font-mono text-[11px] text-zinc-300 text-right tabular-nums">
                              {entry.isFolder ? '—' : formatBytesCompact(entry.size)}
                            </td>
                            <td className="px-3 py-1.5 font-mono text-[11px] text-zinc-400 text-right tabular-nums">
                              {durMs > 0 ? formatTimecode(durMs / 1000) : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                /* ── BIG OBJECT-FIT: CONTAIN EXPLORER GRID VIEW ── */
                <div className="space-y-4">
                  {folderItems.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
                      {folderItems.map((folder) => (
                        <button
                          key={folder.id}
                          type="button"
                          onClick={() => openChildFolder({ id: folder.id, name: folder.name })}
                          className={`px-3.5 py-2.5 border bg-[#111115] text-left cursor-pointer flex items-center gap-2.5 transition-colors ${
                            focusedItemId === folder.id
                              ? 'border-rose-500'
                              : 'border-white/[0.1] hover:border-white/[0.28]'
                          }`}
                        >
                          <Folder className="w-4 h-4 text-amber-400 shrink-0" />
                          <span className="text-xs font-medium text-zinc-100 truncate">
                            {folder.name}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {mediaItems.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                      {mediaItems.map((file) => {
                        const thumb = getItemThumbUrl(file);
                        const active = selectedItem?.id === file.id;
                        const durMs = Number(file.videoMediaMetadata?.durationMillis || 0);
                        const durSec = durMs > 0 ? durMs / 1000 : 0;
                        return (
                          <button
                            key={file.id}
                            type="button"
                            onClick={() => {
                              setFocusedItemId(file.id);
                              setSelectedItem(file);
                            }}
                            className={`border text-left cursor-pointer flex flex-col bg-[#0D0D12] transition-colors ${
                              active
                                ? 'border-rose-500'
                                : 'border-white/[0.1] hover:border-white/[0.28]'
                            }`}
                          >
                            <div className="relative aspect-video w-full bg-black flex items-center justify-center overflow-hidden">
                              {thumb && !brokenThumbs[file.id] ? (
                                <img
                                  src={thumb}
                                  alt={file.name}
                                  referrerPolicy="no-referrer"
                                  loading="lazy"
                                  onError={() =>
                                    setBrokenThumbs((prev) => ({ ...prev, [file.id]: true }))
                                  }
                                  className="w-full h-full object-contain bg-black"
                                />
                              ) : file.isImage ? (
                                <ImageIcon className="w-8 h-8 text-zinc-700" />
                              ) : file.isAudio ? (
                                <Music className="w-8 h-8 text-zinc-700" />
                              ) : (
                                <VideoIcon className="w-8 h-8 text-zinc-700" />
                              )}
                            </div>

                            <div className="p-3 border-t border-white/[0.08] space-y-1">
                              <div className="text-xs font-medium text-white truncate">
                                {file.name}
                              </div>
                              <div className="text-[11px] font-mono text-zinc-400 tabular-nums">
                                {file.isVideo
                                  ? t.typeVideo
                                  : file.isImage
                                    ? t.typeImage
                                    : file.isAudio
                                      ? t.typeAudio
                                      : t.typeFile}
                                {file.size > 0 ? ` · ${formatBytesCompact(file.size)}` : ''}
                                {durSec > 0 ? ` · ${formatTimecode(durSec)}` : ''}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {nextPageToken && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    disabled={loadingFiles}
                    onClick={() => loadFolder({ pageToken: nextPageToken, append: true })}
                    className="h-9 px-5 bg-[#111115] border border-white/[0.14] hover:border-white text-xs font-mono text-white cursor-pointer"
                  >
                    {loadingFiles ? t.loadingFolder : t.loadMoreBtn}
                  </button>
                </div>
              )}
            </main>
          </div>

          {/* Windows Explorer Footer Status Line (Unboxed Text, Zero Decorative Dots) */}
          <footer className="px-4 py-1.5 border-t border-white/[0.08] bg-[#0B0B0F] text-[11px] font-mono text-zinc-400 flex flex-wrap items-center justify-between gap-2 tabular-nums shrink-0">
            <div className="flex items-center gap-2">
              <span>{t.itemsCount(mediaItems.length)}</span>
              <span aria-hidden="true">·</span>
              <span>{t.foldersCount(folderItems.length)}</span>
              {selectedItem && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-zinc-200 truncate max-w-[260px]">{selectedItem.name}</span>
                  {selectedItem.size > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{formatBytesCompact(selectedItem.size)}</span>
                    </>
                  )}
                </>
              )}
            </div>

            <span>
              {dataSource === 'local' ? t.syncStatusLocal : t.syncStatusAppsScript}
            </span>
          </footer>
        </div>
      )}
    </div>
  );
};
