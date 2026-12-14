import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  File as FileIcon,
  Film,
  Folder,
  FolderOpen,
  Globe,
  HardDrive,
  Image as ImageIcon,
  KeyRound,
  Layers,
  LayoutGrid,
  List,
  Lock,
  Megaphone,
  Music,
  PanelLeft,
  Play,
  Plus,
  RefreshCw,
  Scissors,
  Search,
  Send,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Tag,
  Trash2,
  Users,
  Video as VideoIcon,
  X,
} from 'lucide-react';
import {
  DriveAccountConnectionMode,
  DriveAccountEntry,
  DriveAccountRuntimeStatus,
  EngineHealthStatus,
  MonetizeTag,
  PRIMARY_DRIVE_ACCOUNT,
  SubdomainMode,
  VaultAuthStatus,
  VaultClipMetaDelta,
} from '../../types/mediaVault';
import {
  fetchVaultAuthStatus,
  getVaultBearerToken,
  hasLocalVaultPin,
  lockMediaVault,
  resetVaultPin,
  unlockOrClaimVault,
} from '../../services/driveVaultAuth';
import { formatSafeError } from '../../utils/safeError';
import { clearDriveFolderCache } from '../../services/mediaVaultApi';
import {
  AppsScriptDiagnosticError,
  DEFAULT_APPS_SCRIPT_URL,
  isValidAdapterHttpsUrl,
  isValidHandsAndHeadHost,
  pingSubdomainEngines,
} from '../../services/dopamineDriveAdapter';
import {
  AccountSecrets,
  MONETIZE_TAG_LIST,
  MultiVaultItem,
  PRIMARY_ACCOUNT_ID,
  PlaybackSourceCandidate,
  authorizeCustomGoogleOAuthClient,
  fetchAccountFiles,
  fetchAllAccountsUnifiedFiles,
  getDefaultEngineHosts,
  loadAccountSecretsMap,
  loadClipMetaDeltas,
  loadDriveAccounts,
  resolvePlaybackSources,
  saveAccountSecretsMap,
  saveClipMetaDeltas,
  saveDriveAccounts,
} from '../../services/multiDriveRegistry';
import { formatBytesCompact, formatTimecode } from '../../utils/subdomainRouter';
import {
  RECOMMENDED_APPS_SCRIPT_CODE,
  VAULT_I18N,
  VaultLang,
} from './vaultI18n';
import { VlcPlayerDeck } from './VlcPlayerDeck';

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

const CUSTOM_SUBDOMAINS_KEY = 'hh_vault_custom_hosts_v1';
const VAULT_LANG_STORAGE_KEY = 'hh_vault_lang_v1';
const VAULT_VIEW_STORAGE_KEY = 'hh_vault_explorer_view_v1';
const ACTIVE_ACCOUNT_STORAGE_KEY = 'hh_vault_active_account_v1';
const ACTIVE_ENGINE_STORAGE_KEY = 'hh_vault_active_engine_v1';
const PAGE_SIZE_OPTIONS = [24, 48, 96] as const;

const TAG_ICON_MAP: Record<MonetizeTag, React.FC<{ className?: string }>> = {
  'B2B Showcase': Briefcase,
  'Promo/Ad Clip': Megaphone,
  'Client/Partner Asset': Users,
  'HANDFILM Edit': Film,
  'Paid/Exclusive Vault': Lock,
};

export interface NativeVaultAppProps {
  embedded?: boolean;
  initialSubdomain?: SubdomainMode;
  onSwitchSubdomain?: (mode: SubdomainMode) => void;
  onReturnToAdmin?: () => void;
}

export const NativeVaultApp: React.FC<NativeVaultAppProps> = ({
  embedded = false,
  initialSubdomain,
  onSwitchSubdomain,
  onReturnToAdmin,
}) => {
  // ── 0. Bilingual Toggle (Icon-First Minimal UI) ──
  const [vaultLang, setVaultLang] = useState<VaultLang>(() => {
    if (typeof window === 'undefined') return 'en';
    try {
      const saved = window.localStorage.getItem(VAULT_LANG_STORAGE_KEY);
      return saved === 'bn' ? 'bn' : 'en';
    } catch {
      return 'en';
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

  // ── 1. In-Panel Vault Lock / Claim State ──
  const [authStatus, setAuthStatus] = useState<VaultAuthStatus>(() => {
    const localSet = hasLocalVaultPin();
    return {
      ok: true,
      configuredViaEnv: false,
      claimed: localSet,
      requiresFirstRunClaim: !localSet,
      authenticated: Boolean(getVaultBearerToken()),
    };
  });
  const [vaultUnlocked, setVaultUnlocked] = useState<boolean>(() => Boolean(getVaultBearerToken()));
  const [resetPinMode, setResetPinMode] = useState(false);
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // ── 2. Multi-Google Drive Account Registry ──
  const [accounts, setAccounts] = useState<DriveAccountEntry[]>(() => loadDriveAccounts());
  const [secretsMap, setSecretsMap] = useState<Record<string, AccountSecrets>>(() =>
    loadAccountSecretsMap()
  );
  const [activeAccountId, setActiveAccountId] = useState<string>(() => {
    if (typeof window === 'undefined') return PRIMARY_ACCOUNT_ID;
    try {
      return window.localStorage.getItem(ACTIVE_ACCOUNT_STORAGE_KEY) || PRIMARY_ACCOUNT_ID;
    } catch {
      return PRIMARY_ACCOUNT_ID;
    }
  });
  const [unifiedSearch, setUnifiedSearch] = useState(false);
  const [accountStatuses, setAccountStatuses] = useState<
    Record<string, DriveAccountRuntimeStatus>
  >({});

  // Account Registry Add/Edit Drawer
  const [showAccountDrawer, setShowAccountDrawer] = useState(false);
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [draftEmail, setDraftEmail] = useState('');
  const [draftLabel, setDraftLabel] = useState('');
  const [draftMode, setDraftMode] = useState<DriveAccountConnectionMode>('apps_script');
  const [draftEndpointUrl, setDraftEndpointUrl] = useState('');
  const [draftAppsScriptKey, setDraftAppsScriptKey] = useState('');
  const [draftOAuthClientId, setDraftOAuthClientId] = useState('');
  const [draftRootFolderId, setDraftRootFolderId] = useState('root');
  const [oauthBusyId, setOauthBusyId] = useState<string | null>(null);
  const [copiedCodeGs, setCopiedCodeGs] = useState(false);

  // Local PC folder items (zero fake data)
  const [dataSource, setDataSource] = useState<'drive' | 'local'>('drive');
  const [localItems, setLocalItems] = useState<MultiVaultItem[]>([]);
  const localObjectUrlsRef = useRef<string[]>([]);
  const localFolderInputRef = useRef<HTMLInputElement | null>(null);

  // ── 3. Stable Subdomain Video Engines (*.handsandhead.com) ──
  const defaultEngines = useMemo(() => getDefaultEngineHosts(), []);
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
  const [selectedEngineHost, setSelectedEngineHost] = useState<string>(() => {
    if (initialSubdomain) {
      const match = getDefaultEngineHosts().find((e) => e.mode === initialSubdomain);
      if (match) return match.host;
    }
    if (typeof window !== 'undefined') {
      try {
        const saved = window.localStorage.getItem(ACTIVE_ENGINE_STORAGE_KEY);
        if (saved && isValidHandsAndHeadHost(saved)) return saved;
      } catch {}
    }
    return 'xvideos-r2.handsandhead.com';
  });
  const [workspaceMode, setWorkspaceMode] = useState<'explorer' | 'subdomain_web'>('explorer');
  const [engineHealth, setEngineHealth] = useState<Record<string, EngineHealthStatus>>({});
  const [probingEngines, setProbingEngines] = useState(false);
  const [showAddHost, setShowAddHost] = useState(false);
  const [customHostInput, setCustomHostInput] = useState('');
  const [frameBlockedMap, setFrameBlockedMap] = useState<Record<string, boolean>>({});
  const [forceIframeMap, setForceIframeMap] = useState<Record<string, boolean>>({});
  const [iframeReloadSeq, setIframeReloadSeq] = useState(0);

  // ── 4. Explorer Navigation, Pagination & Card Controls ──
  const activeAccount = useMemo(
    () => accounts.find((a) => a.id === activeAccountId) || accounts[0],
    [accounts, activeAccountId]
  );

  const [folderHistory, setFolderHistory] = useState<FolderCrumb[][]>([
    [{ id: activeAccount?.rootFolderId || 'root', name: 'My Drive' }],
  ]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const folderTrail = folderHistory[historyIndex] || [
    { id: activeAccount?.rootFolderId || 'root', name: 'My Drive' },
  ];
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
  const [brokenThumbs, setBrokenThumbs] = useState<Record<string, boolean>>({});

  const [items, setItems] = useState<MultiVaultItem[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [mimeFilter, setMimeFilter] = useState<'all' | 'video' | 'image' | 'folder'>('all');

  // Client-side pagination slice for thousands of files
  const [pageSize, setPageSize] = useState<number>(24);
  const [pageIndex, setPageIndex] = useState<number>(0);

  // Clip & Monetize tag persistence + card popover
  const [clipDeltas, setClipDeltas] = useState<Record<string, VaultClipMetaDelta>>(() =>
    loadClipMetaDeltas()
  );
  const [tagPopoverFileId, setTagPopoverFileId] = useState<string | null>(null);

  // ── 5. Single Active 1080p Stage Player ──
  const [selectedItem, setSelectedItem] = useState<MultiVaultItem | null>(null);
  const [playerActionMode, setPlayerActionMode] = useState<'play' | 'clip' | 'tag' | 'handfilm'>(
    'play'
  );
  const [resolvedCandidates, setResolvedCandidates] = useState<PlaybackSourceCandidate[]>([]);

  const allEngineHosts = useMemo(() => {
    const base = defaultEngines.map((e) => e.host);
    const merged = [...base];
    for (const h of customHosts) {
      if (!merged.includes(h)) merged.push(h);
    }
    return merged;
  }, [defaultEngines, customHosts]);

  // Sync URL query host if provided
  useEffect(() => {
    if (initialSubdomain) {
      const match = defaultEngines.find((e) => e.mode === initialSubdomain);
      if (match) setSelectedEngineHost(match.host);
    }
  }, [initialSubdomain, defaultEngines]);

  // Cleanup local Blob URLs
  useEffect(() => {
    return () => {
      for (const u of localObjectUrlsRef.current) URL.revokeObjectURL(u);
      localObjectUrlsRef.current = [];
    };
  }, []);

  // Verify persisted Vault Pass session on mount
  useEffect(() => {
    fetchVaultAuthStatus()
      .then((status) => {
        setAuthStatus(status);
        setVaultUnlocked(status.authenticated);
      })
      .catch(() => {});
  }, []);

  // Probe all *.handsandhead.com video engines on unlock
  const refreshEngineHealth = useCallback(async () => {
    setProbingEngines(true);
    try {
      const modes = defaultEngines.map((e) => e.mode);
      const res = await pingSubdomainEngines(modes, customHosts);
      const nextMap: Record<string, EngineHealthStatus> = {};
      const nextBlocked: Record<string, boolean> = {};
      for (const item of res) {
        nextMap[item.host] = item;
        if (item.frameBlocked) nextBlocked[item.host] = true;
      }
      setEngineHealth(nextMap);
      setFrameBlockedMap((prev) => ({ ...prev, ...nextBlocked }));
    } catch {
      // Non-fatal
    } finally {
      setProbingEngines(false);
    }
  }, [defaultEngines, customHosts]);

  useEffect(() => {
    if (vaultUnlocked) {
      refreshEngineHealth().catch(() => {});
    }
  }, [vaultUnlocked, refreshEngineHealth]);

  // Resolve playback source candidates for the single active stage item
  useEffect(() => {
    let active = true;
    if (!selectedItem) {
      setResolvedCandidates([]);
      return;
    }
    const acctSecrets = secretsMap[selectedItem.accountId];
    resolvePlaybackSources({
      item: selectedItem,
      preferredEngineHost: selectedEngineHost,
      allEngineHosts,
      engineHealth,
      secrets: acctSecrets,
    })
      .then((list) => {
        if (active) setResolvedCandidates(list);
      })
      .catch(() => {
        if (active) setResolvedCandidates([]);
      });
    return () => {
      active = false;
    };
  }, [selectedItem, selectedEngineHost, allEngineHosts, engineHealth, secretsMap]);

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
      setPageIndex(0);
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
    setPageIndex(0);
  }, []);

  const goForward = useCallback(() => {
    setHistoryIndex((idx) => Math.min(folderHistory.length - 1, idx + 1));
    setPageIndex(0);
  }, [folderHistory.length]);

  const goUp = useCallback(() => {
    if (folderTrail.length <= 1) return;
    navigateToTrail(folderTrail.slice(0, folderTrail.length - 1));
  }, [folderTrail, navigateToTrail]);

  const cacheTreeFolders = useCallback((parentId: string, loaded: MultiVaultItem[]) => {
    const childFolders = loaded
      .filter((i) => i.isFolder)
      .map((i) => ({ id: i.id, name: i.name }));
    setFolderTreeMap((prev) => ({ ...prev, [parentId]: childFolders }));
  }, []);

  const filterByMime = useCallback(
    (list: MultiVaultItem[]) => {
      return list.filter((f) => {
        if (mimeFilter === 'video') return f.isVideo || f.isFolder;
        if (mimeFilter === 'image') return f.isImage || f.isFolder;
        if (mimeFilter === 'folder') return f.isFolder;
        return true;
      });
    },
    [mimeFilter]
  );

  // Load Drive Folder or All Accounts Unified Search
  const loadFolder = useCallback(
    async (opts?: { pageToken?: string | null; append?: boolean }) => {
      if (!vaultUnlocked) return;

      if (dataSource === 'local') {
        const q = searchQuery.trim().toLowerCase();
        const filtered = filterByMime(
          localItems.filter((f) => (!q ? true : f.name.toLowerCase().includes(q)))
        );
        setItems(filtered);
        setNextPageToken(null);
        setDriveError(null);
        return;
      }

      if (unifiedSearch) {
        setLoadingFiles(true);
        setDriveError(null);
        if (!opts?.append) {
          setBrokenThumbs({});
          setPageIndex(0);
        }
        setAccountStatuses((prev) => {
          const next = { ...prev };
          for (const a of accounts) {
            next[a.id] = { ...next[a.id], status: 'syncing' };
          }
          return next;
        });
        try {
          const unified = await fetchAllAccountsUnifiedFiles({
            accounts,
            secretsMap,
            q: searchQuery.trim() || undefined,
          });
          setAccountStatuses((prev) => ({ ...prev, ...unified.statuses }));
          setItems(filterByMime(unified.files));
          setNextPageToken(null);
        } catch (err: unknown) {
          setDriveError(formatSafeError(err, 'Unified account sync failed.'));
        } finally {
          setLoadingFiles(false);
        }
        return;
      }

      if (!activeAccount) return;
      setLoadingFiles(true);
      setDriveError(null);
      if (!opts?.append) {
        setBrokenThumbs({});
        setPageIndex(0);
      }
      setAccountStatuses((prev) => ({
        ...prev,
        [activeAccount.id]: { ...prev[activeAccount.id], status: 'syncing' },
      }));

      try {
        const listing = await fetchAccountFiles({
          account: activeAccount,
          secrets: secretsMap[activeAccount.id],
          folderId: currentFolder.id,
          pageToken: opts?.pageToken || null,
          q: searchQuery.trim() || undefined,
        });
        if (!searchQuery.trim()) {
          cacheTreeFolders(currentFolder.id, listing.files);
        }
        const filtered = filterByMime(listing.files);
        setItems((prev) => (opts?.append ? [...prev, ...filtered] : filtered));
        setNextPageToken(listing.nextPageToken);
        setAccountStatuses((prev) => ({
          ...prev,
          [activeAccount.id]: {
            status: 'connected',
            itemCount: listing.files.length,
            latencyMs: listing.latencyMs,
            lastSyncAt: new Date().toISOString(),
          },
        }));
      } catch (err: unknown) {
        const authRequired = err instanceof AppsScriptDiagnosticError && err.authRequired;
        const msg = formatSafeError(err, 'Unable to load Drive files.');
        setAccountStatuses((prev) => ({
          ...prev,
          [activeAccount.id]: {
            status: authRequired ? 'auth_needed' : 'error',
            error: msg,
            lastSyncAt: new Date().toISOString(),
          },
        }));
        setDriveError(msg);
        if (!opts?.append) setItems([]);
      } finally {
        setLoadingFiles(false);
      }
    },
    [
      vaultUnlocked,
      dataSource,
      localItems,
      unifiedSearch,
      accounts,
      secretsMap,
      activeAccount,
      currentFolder.id,
      searchQuery,
      filterByMime,
      cacheTreeFolders,
    ]
  );

  useEffect(() => {
    if (vaultUnlocked && workspaceMode === 'explorer') {
      loadFolder();
    }
  }, [vaultUnlocked, workspaceMode, loadFolder]);

  // Lazy tree expand
  const handleToggleTreeNode = async (folder: TreeFolderNode) => {
    const nextOpen = !expandedTreeIds[folder.id];
    setExpandedTreeIds((prev) => ({ ...prev, [folder.id]: nextOpen }));
    if (nextOpen && !folderTreeMap[folder.id] && activeAccount && !unifiedSearch) {
      try {
        const listing = await fetchAccountFiles({
          account: activeAccount,
          secrets: secretsMap[activeAccount.id],
          folderId: folder.id,
        });
        cacheTreeFolders(folder.id, listing.files);
      } catch {}
    }
  };

  // Switch active single account
  const selectAccount = (acct: DriveAccountEntry) => {
    setDataSource('drive');
    setUnifiedSearch(false);
    setActiveAccountId(acct.id);
    try {
      window.localStorage.setItem(ACTIVE_ACCOUNT_STORAGE_KEY, acct.id);
    } catch {}
    const rootId = acct.rootFolderId || 'root';
    setFolderHistory([[{ id: rootId, name: rootId === 'root' ? 'My Drive' : acct.label }]]);
    setHistoryIndex(0);
    setExpandedTreeIds({ [rootId]: true });
    setFolderTreeMap({});
    setPageIndex(0);
  };

  // Open Account Drawer for add or edit
  const openAccountEditor = (acct?: DriveAccountEntry) => {
    if (acct) {
      setEditingAccountId(acct.id);
      setDraftEmail(acct.email);
      setDraftLabel(acct.label);
      setDraftMode(acct.mode);
      setDraftEndpointUrl(acct.endpointUrl || '');
      setDraftAppsScriptKey(secretsMap[acct.id]?.appsScriptKey || '');
      setDraftOAuthClientId(acct.oauthClientId || '');
      setDraftRootFolderId(acct.rootFolderId || 'root');
    } else {
      setEditingAccountId(null);
      setDraftEmail('');
      setDraftLabel('');
      setDraftMode('apps_script');
      setDraftEndpointUrl('');
      setDraftAppsScriptKey('');
      setDraftOAuthClientId('');
      setDraftRootFolderId('root');
    }
    setShowAccountDrawer(true);
  };

  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = draftEmail.trim();
    if (!cleanEmail) {
      setDriveError('Enter a Google Drive email or identifier.');
      return;
    }
    if (draftMode === 'apps_script' && !isValidAdapterHttpsUrl(draftEndpointUrl)) {
      setDriveError('Apps Script URL must be a valid public https:// URL.');
      return;
    }
    if (
      draftMode === 'oauth_client' &&
      !draftOAuthClientId.trim().includes('.apps.googleusercontent.com')
    ) {
      setDriveError('Enter a valid Google OAuth Client ID (*.apps.googleusercontent.com).');
      return;
    }

    const id = editingAccountId || `acct_${Date.now().toString(36)}`;
    const existing = accounts.find((a) => a.id === id);
    const nextEntry: DriveAccountEntry = {
      id,
      email: cleanEmail,
      label: draftLabel.trim() || cleanEmail.split('@')[0],
      mode: draftMode,
      endpointUrl: draftMode === 'apps_script' ? draftEndpointUrl.trim() : existing?.endpointUrl,
      oauthClientId:
        draftMode === 'oauth_client' ? draftOAuthClientId.trim() : existing?.oauthClientId,
      rootFolderId: draftRootFolderId.trim() || 'root',
      isPrimary: existing?.isPrimary || id === PRIMARY_ACCOUNT_ID,
      createdAt: existing?.createdAt || new Date().toISOString(),
    };

    const nextAccounts = existing
      ? accounts.map((a) => (a.id === id ? nextEntry : a))
      : [...accounts, nextEntry];
    setAccounts(nextAccounts);
    saveDriveAccounts(nextAccounts);

    const nextSecrets: Record<string, AccountSecrets> = {
      ...secretsMap,
      [id]: {
        ...(secretsMap[id] || {}),
        appsScriptKey: draftAppsScriptKey.trim() || undefined,
      },
    };
    setSecretsMap(nextSecrets);
    saveAccountSecretsMap(nextSecrets);

    setDriveError(null);
    setShowAccountDrawer(false);
    selectAccount(nextEntry);
  };

  const handleRemoveAccount = (id: string) => {
    if (id === PRIMARY_ACCOUNT_ID) return;
    const next = accounts.filter((a) => a.id !== id);
    setAccounts(next);
    saveDriveAccounts(next);
    const nextSecrets = { ...secretsMap };
    delete nextSecrets[id];
    setSecretsMap(nextSecrets);
    saveAccountSecretsMap(nextSecrets);
    if (activeAccountId === id) {
      selectAccount(next[0]);
    }
  };

  const handleAuthorizeOAuthAccount = async (acct: DriveAccountEntry) => {
    const clientId = acct.oauthClientId || draftOAuthClientId;
    if (!clientId) {
      openAccountEditor(acct);
      return;
    }
    setOauthBusyId(acct.id);
    setDriveError(null);
    try {
      const tokenRes = await authorizeCustomGoogleOAuthClient({
        clientId,
        loginHint: acct.email,
      });
      const nextSecrets: Record<string, AccountSecrets> = {
        ...secretsMap,
        [acct.id]: {
          ...(secretsMap[acct.id] || {}),
          oauthAccessToken: tokenRes.accessToken,
          oauthExpiresAtMs: Date.now() + Math.max(60, tokenRes.expiresInSec - 60) * 1000,
        },
      };
      setSecretsMap(nextSecrets);
      saveAccountSecretsMap(nextSecrets);
      setAccountStatuses((prev) => ({
        ...prev,
        [acct.id]: { ...prev[acct.id], status: 'connected', error: undefined },
      }));
      if (activeAccountId === acct.id && workspaceMode === 'explorer') {
        loadFolder();
      }
    } catch (err: unknown) {
      setDriveError(formatSafeError(err, 'Google OAuth consent failed.'));
    } finally {
      setOauthBusyId(null);
    }
  };

  const handleResetPrimary = () => {
    const next = accounts.map((a) =>
      a.id === PRIMARY_ACCOUNT_ID
        ? {
            ...a,
            email: PRIMARY_DRIVE_ACCOUNT,
            mode: 'apps_script' as const,
            endpointUrl: DEFAULT_APPS_SCRIPT_URL,
            rootFolderId: 'root',
          }
        : a
    );
    setAccounts(next);
    saveDriveAccounts(next);
    setDraftEndpointUrl(DEFAULT_APPS_SCRIPT_URL);
    setDraftAppsScriptKey('');
    setDraftRootFolderId('root');
    setDriveError(null);
  };

  // Clip markers & Monetize tags update
  const updateClipMeta = useCallback(
    (fileId: string, patch: Partial<Omit<VaultClipMetaDelta, 'fileId' | 'updatedAt'>>) => {
      setClipDeltas((prev) => {
        const cur = prev[fileId] || {
          fileId,
          startSec: 0,
          endSec: 30,
          tags: [],
          updatedAt: new Date().toISOString(),
        };
        const updated: VaultClipMetaDelta = {
          ...cur,
          ...patch,
          fileId,
          updatedAt: new Date().toISOString(),
        };
        const next = { ...prev, [fileId]: updated };
        saveClipMetaDeltas(next);
        return next;
      });
    },
    []
  );

  const toggleCardTag = useCallback(
    (file: MultiVaultItem, tag: MonetizeTag) => {
      const existing = clipDeltas[file.id]?.tags || [];
      const nextTags = existing.includes(tag)
        ? existing.filter((x) => x !== tag)
        : [...existing, tag];
      updateClipMeta(file.id, { tags: nextTags });
    },
    [clipDeltas, updateClipMeta]
  );

  // Sorted & Paginated Explorer Items (Folders Always First)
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

  const totalPages = Math.max(1, Math.ceil(sortedItems.length / pageSize));
  const safePageIndex = Math.min(pageIndex, totalPages - 1);
  const pagedItems = useMemo(() => {
    const start = safePageIndex * pageSize;
    return sortedItems.slice(start, start + pageSize);
  }, [sortedItems, safePageIndex, pageSize]);

  const folderItems = useMemo(() => pagedItems.filter((i) => i.isFolder), [pagedItems]);
  const mediaItems = useMemo(() => pagedItems.filter((i) => !i.isFolder), [pagedItems]);
  const playlistItems = useMemo(
    () => sortedItems.filter((i) => !i.isFolder && (i.isVideo || i.isAudio || i.isImage)),
    [sortedItems]
  );

  // Keyboard Explorer navigation
  useEffect(() => {
    if (!vaultUnlocked || workspaceMode !== 'explorer') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        goBack();
      } else if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        goForward();
      } else if (e.key === 'Backspace' && !selectedItem) {
        e.preventDefault();
        goUp();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [vaultUnlocked, workspaceMode, selectedItem, goBack, goForward, goUp]);

  // Auth Handlers
  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const clean = passphrase.trim();
    if (clean.length < 6) {
      setAuthError(t.minCharsError);
      return;
    }
    const isSettingPin = authStatus.requiresFirstRunClaim || resetPinMode;
    if (isSettingPin && passphrase !== confirmPassphrase) {
      setAuthError(t.mismatchError);
      return;
    }
    setAuthBusy(true);
    try {
      if (resetPinMode) {
        await resetVaultPin(clean);
      } else {
        await unlockOrClaimVault(clean, authStatus.requiresFirstRunClaim ? 'claim' : 'unlock');
      }
      setPassphrase('');
      setConfirmPassphrase('');
      setResetPinMode(false);
      setVaultUnlocked(true);
      const nextStatus = await fetchVaultAuthStatus().catch(() => null);
      if (nextStatus) {
        setAuthStatus(nextStatus);
      } else {
        setAuthStatus((prev) => ({
          ...prev,
          claimed: true,
          requiresFirstRunClaim: false,
          authenticated: true,
        }));
      }
    } catch (err: unknown) {
      setAuthError(formatSafeError(err, 'Invalid vault password.'));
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

  const handleLocalFolderPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    for (const u of localObjectUrlsRef.current) URL.revokeObjectURL(u);
    localObjectUrlsRef.current = [];

    const mapped: MultiVaultItem[] = [];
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
        accountId: 'local_disk',
        accountEmail: 'Local Disk',
        accountLabel: 'Local Disk',
        adapterMode: 'local',
      });
    }

    setLocalItems(mapped);
    setDataSource('local');
    setUnifiedSearch(false);
    setDriveError(null);
    setFolderHistory([[{ id: 'local', name: t.localFolder }]]);
    setHistoryIndex(0);
    setPageIndex(0);
    setSelectedItem(null);
  };

  const handleCopyCodeGs = async () => {
    try {
      await navigator.clipboard.writeText(RECOMMENDED_APPS_SCRIPT_CODE);
      setCopiedCodeGs(true);
      window.setTimeout(() => setCopiedCodeGs(false), 2200);
    } catch {}
  };

  const handleSelectEngineHost = (host: string) => {
    setSelectedEngineHost(host);
    try {
      window.localStorage.setItem(ACTIVE_ENGINE_STORAGE_KEY, host);
    } catch {}
    const preset = defaultEngines.find((e) => e.host === host);
    if (preset && onSwitchSubdomain && preset.mode !== 'admin') {
      onSwitchSubdomain(preset.mode);
    }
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
    handleSelectEngineHost(clean);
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

  const getCardThumbUrl = (item: MultiVaultItem): string | null => {
    if (item.thumbnailLink) return item.thumbnailLink;
    if (!item.isFolder && (item.isVideo || item.isImage) && item.id && !item.id.startsWith('gas_')) {
      return `https://drive.google.com/thumbnail?id=${encodeURIComponent(item.id)}&sz=w1200`;
    }
    return null;
  };

  const openStagePlayer = (
    item: MultiVaultItem,
    mode: 'play' | 'clip' | 'tag' | 'handfilm' = 'play'
  ) => {
    setFocusedItemId(item.id);
    setPlayerActionMode(mode);
    setSelectedItem(item);
    setTagPopoverFileId(null);
  };

  // ── 1. IN-PANEL VAULT LOCK / CLAIM / RESET GATE (NEVER HIDES ADMIN DASHBOARD) ──
  if (!vaultUnlocked) {
    const hasExistingPin = !authStatus.requiresFirstRunClaim;
    const isSettingPin = !hasExistingPin || resetPinMode;
    return (
      <div
        className={
          embedded
            ? 'min-h-[540px] border border-white/[0.1] bg-[#0B0B0F] text-zinc-100 flex items-center justify-center p-6'
            : 'min-h-screen bg-[#09090B] text-zinc-100 flex items-center justify-center p-6'
        }
      >
        <div className="w-full max-w-md bg-[#111115] border border-white/[0.14] p-7 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-mono text-rose-400">{PRIMARY_DRIVE_ACCOUNT}</div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-white">
                {resetPinMode
                  ? t.resetPinTitle
                  : isSettingPin
                    ? t.setPasswordTitle
                    : t.unlockTitle}
              </h1>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {onReturnToAdmin && (
                <button
                  type="button"
                  onClick={onReturnToAdmin}
                  title="Admin Dashboard"
                  className="h-9 px-2.5 border border-white/[0.12] bg-[#09090B] text-xs font-mono text-zinc-300 hover:text-white cursor-pointer"
                >
                  Admin
                </button>
              )}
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
            <div
              role="alert"
              className="p-2.5 border border-rose-500/50 bg-rose-950/30 text-xs font-mono text-rose-200 break-words"
            >
              {formatSafeError(authError, 'Unable to unlock Vault.')}
            </div>
          )}

          <form onSubmit={handleUnlock} className="space-y-3.5">
            <div className="relative">
              <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder={isSettingPin ? t.createPasswordPlaceholder : t.passwordPlaceholder}
                autoComplete={isSettingPin ? 'new-password' : 'current-password'}
                autoFocus
                className="w-full h-11 pl-10 pr-3 bg-[#09090B] border border-white/[0.14] text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500"
              />
            </div>

            {isSettingPin && (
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
              {authBusy ? t.verifying : isSettingPin ? t.setAndUnlockAction : t.unlockAction}
            </button>
          </form>

          {hasExistingPin && (
            <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setResetPinMode((v) => !v);
                  setAuthError(null);
                  setPassphrase('');
                  setConfirmPassphrase('');
                }}
                className="text-xs font-mono text-zinc-400 hover:text-white underline-offset-4 hover:underline cursor-pointer"
              >
                {resetPinMode ? t.switchToUnlockAction : t.resetPinAction}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Recursive Left Explorer Folder Tree
  const renderTreeNodes = (parentId: string, depth: number) => {
    const children = folderTreeMap[parentId];
    if (!children || children.length === 0) return null;
    return children.map((node) => {
      const isExpanded = Boolean(expandedTreeIds[node.id]);
      const isActive = currentFolder.id === node.id && dataSource !== 'local' && !unifiedSearch;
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
              {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setDataSource('drive');
                setUnifiedSearch(false);
                setExpandedTreeIds((prev) => ({ ...prev, [node.id]: true }));
                navigateToTrail([
                  { id: activeAccount?.rootFolderId || 'root', name: t.myDrive },
                  node,
                ]);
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

  const rootTreeId = activeAccount?.rootFolderId || 'root';
  const isSelfHost =
    typeof window !== 'undefined' &&
    window.location.hostname.toLowerCase() === selectedEngineHost.toLowerCase();
  const isFrameBlocked =
    isSelfHost ||
    (Boolean(frameBlockedMap[selectedEngineHost]) && !forceIframeMap[selectedEngineHost]);
  const selectedEngineHealth = engineHealth[selectedEngineHost];

  return (
    <div
      className={
        embedded
          ? 'min-h-[720px] border border-white/[0.1] bg-[#09090B] text-zinc-100 flex flex-col'
          : 'min-h-screen bg-[#09090B] text-zinc-100 flex flex-col'
      }
    >
      {/* Hidden Local PC Directory Picker */}
      <input
        ref={localFolderInputRef}
        type="file"
        multiple
        {...({ webkitdirectory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
        onChange={handleLocalFolderPick}
        className="hidden"
      />

      {/* ── ROW 1: MULTI-GOOGLE DRIVE ACCOUNT BAR (UNIFIED TOGGLE + ACCOUNT PILLS + ADD/LOCK) ── */}
      <header className="px-3.5 py-2 border-b border-white/[0.08] bg-[#0B0B0F] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {onReturnToAdmin && (
            <button
              type="button"
              onClick={onReturnToAdmin}
              title="Back to Admin Dashboard"
              className="h-8 px-2.5 border border-white/[0.12] bg-[#111115] text-xs font-mono text-zinc-300 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              Admin
            </button>
          )}

          {/* All Accounts Unified Search Toggle */}
          <button
            type="button"
            onClick={() => {
              setDataSource('drive');
              setUnifiedSearch((v) => !v);
              setPageIndex(0);
            }}
            title="Search & merge across all registered Google Drive accounts"
            className={`h-8 px-2.5 border text-xs font-mono cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              unifiedSearch
                ? 'bg-rose-600 border-rose-600 text-white font-semibold'
                : 'bg-[#111115] border-white/[0.12] text-zinc-300 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>All Accounts</span>
            <span className="tabular-nums opacity-75">({accounts.length})</span>
          </button>

          {/* Per-Account Filter Pills with Real Connection Status */}
          {accounts.map((acct) => {
            const st = accountStatuses[acct.id];
            const isActive = !unifiedSearch && dataSource === 'drive' && activeAccountId === acct.id;
            const secrets = secretsMap[acct.id];
            const needsOAuthToken =
              acct.mode === 'oauth_client' &&
              (!secrets?.oauthAccessToken ||
                (secrets.oauthExpiresAtMs ? Date.now() > secrets.oauthExpiresAtMs : false));
            return (
              <div key={acct.id} className="inline-flex items-center shrink-0">
                <button
                  type="button"
                  onClick={() => selectAccount(acct)}
                  title={`${acct.email} (${acct.mode === 'oauth_client' ? 'OAuth' : 'Apps Script'})`}
                  className={`h-8 px-2.5 border text-xs font-mono cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-zinc-100 border-zinc-100 text-zinc-950 font-semibold'
                      : 'bg-[#111115] border-white/[0.1] text-zinc-300 hover:text-white'
                  }`}
                >
                  {st?.status === 'syncing' ? (
                    <RefreshCw className="w-3 h-3 animate-spin" />
                  ) : st?.status === 'error' || st?.status === 'auth_needed' || needsOAuthToken ? (
                    <AlertTriangle
                      className={`w-3 h-3 ${isActive ? 'text-amber-700' : 'text-amber-400'}`}
                    />
                  ) : st?.status === 'connected' ? (
                    <CheckCircle2
                      className={`w-3 h-3 ${isActive ? 'text-emerald-700' : 'text-emerald-400'}`}
                    />
                  ) : (
                    <HardDrive className="w-3 h-3 opacity-70" />
                  )}
                  <span className="max-w-[160px] truncate">{acct.email}</span>
                  {st?.latencyMs !== undefined && st.status === 'connected' && (
                    <span
                      className={`text-[10px] tabular-nums ${
                        isActive ? 'text-zinc-700' : 'text-zinc-500'
                      }`}
                    >
                      {st.latencyMs}ms
                    </span>
                  )}
                </button>
                {acct.mode === 'oauth_client' && needsOAuthToken && (
                  <button
                    type="button"
                    disabled={oauthBusyId === acct.id}
                    onClick={() => handleAuthorizeOAuthAccount(acct)}
                    title={`Connect Google OAuth for ${acct.email}`}
                    className="h-8 px-2 border-y border-r border-amber-500/40 bg-amber-950/40 text-[11px] font-mono text-amber-200 hover:bg-amber-900/50 cursor-pointer whitespace-nowrap"
                  >
                    {oauthBusyId === acct.id ? '...' : 'Auth'}
                  </button>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => openAccountEditor(activeAccount || accounts[0])}
            title="Configure Account (/exec URL & optional ?key=)"
            className="h-8 px-2.5 border border-white/[0.12] bg-[#111115] text-xs font-mono text-zinc-300 hover:text-white cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-rose-400" />
            <span>Configure Account</span>
          </button>

          <button
            type="button"
            onClick={() => openAccountEditor()}
            title="Register Google Drive Account (Apps Script or OAuth Client ID)"
            className="h-8 px-2.5 border border-white/[0.12] bg-[#111115] text-xs font-mono text-zinc-300 hover:text-white cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Account</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={toggleLanguage}
            title="Switch বাংলা / English"
            className="h-8 px-2.5 border border-white/[0.12] bg-[#111115] text-xs font-mono text-zinc-300 hover:text-white cursor-pointer whitespace-nowrap"
          >
            {t.langToggle}
          </button>
          <button
            type="button"
            onClick={handleLock}
            title={t.lockBtn}
            className="h-8 px-2.5 bg-[#111115] border border-white/[0.14] hover:border-rose-500 text-xs font-mono text-zinc-200 cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Lock className="w-3.5 h-3.5 text-rose-400" />
            <span>{t.lockBtn}</span>
          </button>
        </div>
      </header>

      {/* ── ROW 2: SUBDOMAIN VIDEO ENGINES BAR (handsandhead.com + STREAM MAPPING + NATIVE VIEW) ── */}
      <nav
        aria-label="Subdomain video engines"
        className="px-3.5 py-1.5 border-b border-white/[0.08] bg-[#0D0D12] flex flex-wrap items-center justify-between gap-2 shrink-0"
      >
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none min-w-0">
          <span className="text-[11px] font-mono text-zinc-500 inline-flex items-center gap-1 mr-1 shrink-0">
            <Server className="w-3 h-3 text-rose-400" />
            <span className="hidden sm:inline">Engine:</span>
          </span>

          {allEngineHosts.map((host) => {
            const preset = defaultEngines.find((e) => e.host === host);
            const shortLabel = preset ? preset.shortLabel : host.replace(/\.handsandhead\.com$/i, '');
            const health = engineHealth[host];
            const isSelected = selectedEngineHost === host;
            const isOnline = health?.status === 'online';
            return (
              <button
                key={host}
                type="button"
                title={`${host}${health?.latencyMs ? ` (${health.latencyMs}ms)` : ''}`}
                onClick={() => handleSelectEngineHost(host)}
                className={`h-7 px-2.5 text-[11px] font-mono cursor-pointer whitespace-nowrap shrink-0 border inline-flex items-center gap-1.5 transition-colors ${
                  isSelected
                    ? 'bg-rose-600 border-rose-600 text-white font-semibold'
                    : 'bg-[#111115] border-white/[0.09] text-zinc-300 hover:text-white'
                }`}
              >
                <span>{shortLabel}</span>
                {health && (
                  <span
                    className={`text-[10px] tabular-nums ${
                      isSelected
                        ? 'text-white/85'
                        : isOnline
                          ? 'text-emerald-400'
                          : 'text-zinc-500'
                    }`}
                  >
                    {isOnline ? `${health.latencyMs ?? 0}ms` : 'fb'}
                  </span>
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setShowAddHost((v) => !v)}
            title={t.addSubdomainTitle}
            aria-label={t.addSubdomainTitle}
            className="h-7 w-7 border border-white/[0.1] bg-[#111115] text-zinc-400 hover:text-white cursor-pointer inline-flex items-center justify-center shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => refreshEngineHealth()}
            title="Re-probe subdomain engines"
            aria-label="Re-probe subdomain engines"
            className="h-7 w-7 border border-white/[0.1] bg-[#111115] text-zinc-400 hover:text-white cursor-pointer inline-flex items-center justify-center shrink-0"
          >
            <RefreshCw className={`w-3 h-3 ${probingEngines ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Explorer vs Native Subdomain View Mode Toggle */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center border border-white/[0.12] bg-[#111115] p-0.5">
            <button
              type="button"
              onClick={() => setWorkspaceMode('explorer')}
              className={`h-6 px-2.5 text-[11px] font-mono cursor-pointer inline-flex items-center gap-1 whitespace-nowrap ${
                workspaceMode === 'explorer'
                  ? 'bg-zinc-100 text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <HardDrive className="w-3 h-3" />
              <span>Explorer</span>
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceMode('subdomain_web')}
              className={`h-6 px-2.5 text-[11px] font-mono cursor-pointer inline-flex items-center gap-1 whitespace-nowrap ${
                workspaceMode === 'subdomain_web'
                  ? 'bg-zinc-100 text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Globe className="w-3 h-3" />
              <span>Web View</span>
            </button>
          </div>
        </div>
      </nav>

      {/* Inline Custom *.handsandhead.com Add Bar */}
      {showAddHost && (
        <form
          onSubmit={handleAddCustomSubdomain}
          className="px-3.5 py-2 bg-[#0D0D12] border-b border-white/[0.08] flex items-center gap-2"
        >
          <input
            type="text"
            value={customHostInput}
            onChange={(e) => setCustomHostInput(e.target.value)}
            placeholder="cdn2.xvideos.handsandhead.com"
            className="h-8 w-72 px-2.5 bg-[#09090B] border border-white/[0.14] text-xs font-mono text-white focus:outline-none focus:border-rose-500"
          />
          <button
            type="submit"
            className="h-8 px-3 bg-zinc-100 text-zinc-950 text-xs font-semibold cursor-pointer"
          >
            Add Host
          </button>
          <button
            type="button"
            onClick={() => setShowAddHost(false)}
            className="h-8 px-2 text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </form>
      )}

      {/* ── MULTI-GOOGLE DRIVE ACCOUNT REGISTRY DRAWER (APPS SCRIPT / CUSTOM OAUTH CLIENT ID) ── */}
      {showAccountDrawer && (
        <section className="border-b border-white/[0.1] bg-[#111115] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-rose-400" />
              <span className="text-xs font-semibold text-white">
                {editingAccountId ? 'Edit Google Drive Account' : 'Register Google Drive Account'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowAccountDrawer(false)}
              className="text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Registered Account List */}
          <div className="flex flex-wrap gap-2">
            {accounts.map((acct) => (
              <div
                key={acct.id}
                className="px-2.5 py-1.5 border border-white/[0.1] bg-[#09090B] flex items-center gap-2 text-[11px] font-mono"
              >
                <button
                  type="button"
                  onClick={() => openAccountEditor(acct)}
                  className="text-zinc-200 hover:text-white cursor-pointer"
                >
                  {acct.email} ({acct.mode === 'oauth_client' ? 'OAuth' : 'Apps Script'})
                </button>
                {acct.id !== PRIMARY_ACCOUNT_ID && (
                  <button
                    type="button"
                    onClick={() => handleRemoveAccount(acct.id)}
                    title={`Remove ${acct.email}`}
                    className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={handleSaveAccount} className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="email"
                value={draftEmail}
                onChange={(e) => setDraftEmail(e.target.value)}
                placeholder="account@gmail.com"
                aria-label="Google Drive Email"
                className="h-9 w-56 px-2.5 bg-[#09090B] border border-white/[0.14] text-xs font-mono text-white focus:outline-none focus:border-rose-500"
              />
              <input
                type="text"
                value={draftLabel}
                onChange={(e) => setDraftLabel(e.target.value)}
                placeholder="Label (e.g. Archive 5TB)"
                aria-label="Account Label"
                className="h-9 w-40 px-2.5 bg-[#09090B] border border-white/[0.14] text-xs font-mono text-white focus:outline-none focus:border-rose-500"
              />
              <div className="flex items-center border border-white/[0.14] bg-[#09090B] p-0.5">
                <button
                  type="button"
                  onClick={() => setDraftMode('apps_script')}
                  className={`h-7 px-2.5 text-[11px] font-mono cursor-pointer ${
                    draftMode === 'apps_script'
                      ? 'bg-zinc-100 text-zinc-950 font-semibold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Apps Script /exec
                </button>
                <button
                  type="button"
                  onClick={() => setDraftMode('oauth_client')}
                  className={`h-7 px-2.5 text-[11px] font-mono cursor-pointer ${
                    draftMode === 'oauth_client'
                      ? 'bg-zinc-100 text-zinc-950 font-semibold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Google OAuth Client ID
                </button>
              </div>
              <input
                type="text"
                value={draftRootFolderId}
                onChange={(e) => setDraftRootFolderId(e.target.value)}
                placeholder="root or Folder ID"
                aria-label="Root Folder ID"
                className="h-9 w-36 px-2.5 bg-[#09090B] border border-white/[0.14] text-xs font-mono text-white focus:outline-none focus:border-rose-500"
              />
            </div>

            {draftMode === 'apps_script' ? (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="url"
                  value={draftEndpointUrl}
                  onChange={(e) => setDraftEndpointUrl(e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  aria-label="Apps Script Web App URL"
                  className="h-9 flex-1 min-w-[260px] px-2.5 bg-[#09090B] border border-white/[0.14] text-xs font-mono text-white focus:outline-none focus:border-rose-500"
                />
                <input
                  type="password"
                  value={draftAppsScriptKey}
                  onChange={(e) => setDraftAppsScriptKey(e.target.value)}
                  placeholder="?key= (optional)"
                  aria-label="Optional secret key"
                  autoComplete="off"
                  className="h-9 w-36 px-2.5 bg-[#09090B] border border-white/[0.14] text-xs font-mono text-white focus:outline-none focus:border-rose-500"
                />
                <button
                  type="submit"
                  className="h-9 px-4 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Save Account
                </button>
                {editingAccountId === PRIMARY_ACCOUNT_ID && (
                  <button
                    type="button"
                    onClick={handleResetPrimary}
                    className="h-9 px-3 bg-[#09090B] border border-white/[0.14] text-xs font-mono text-zinc-300 hover:text-white cursor-pointer"
                  >
                    {t.resetBtn}
                  </button>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={draftOAuthClientId}
                  onChange={(e) => setDraftOAuthClientId(e.target.value)}
                  placeholder="1234567890-xxx.apps.googleusercontent.com"
                  aria-label="Google OAuth Client ID"
                  className="h-9 flex-1 min-w-[280px] px-2.5 bg-[#09090B] border border-white/[0.14] text-xs font-mono text-white focus:outline-none focus:border-rose-500"
                />
                <button
                  type="submit"
                  className="h-9 px-4 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Save Client ID
                </button>
              </div>
            )}
          </form>

          {draftMode === 'apps_script' && (
            <div className="border border-white/[0.08] bg-[#09090B] p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-zinc-400">
                Deploy Code.gs as Web App (<span className="text-zinc-200">Execute as: Me · Access: Anyone</span>)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyCodeGs}
                  className="h-7 px-2.5 bg-zinc-100 hover:bg-white text-zinc-950 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                >
                  {copiedCodeGs ? (
                    <Check className="w-3 h-3 text-emerald-600" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copiedCodeGs ? t.copiedCodeGs : t.copyCodeGs}</span>
                </button>
                <a
                  href="https://script.google.com/home"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-7 px-2.5 bg-[#111115] border border-white/[0.12] text-[11px] font-mono text-zinc-200 hover:text-white inline-flex items-center gap-1"
                >
                  <span>script.google.com</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          )}
        </section>
      )}

      {/* ── MAIN WORKSPACE: SUBDOMAIN NATIVE VIEW vs MASSIVE GDRIVE EXPLORER ── */}
      {workspaceMode === 'subdomain_web' ? (
        <main className="flex-1 flex flex-col bg-[#09090B] min-h-0">
          <div className="px-4 py-2 bg-[#0D0D12] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-mono text-zinc-300">
              <span>https://{selectedEngineHost}</span>
              {selectedEngineHealth && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      selectedEngineHealth.status === 'online'
                        ? 'text-emerald-400'
                        : 'text-amber-300'
                    }
                  >
                    {selectedEngineHealth.status === 'online'
                      ? `${selectedEngineHealth.latencyMs ?? 0}ms`
                      : 'Fallback to Drive Streams'}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setForceIframeMap((prev) => ({ ...prev, [selectedEngineHost]: true }));
                  setIframeReloadSeq((s) => s + 1);
                  refreshEngineHealth().catch(() => {});
                }}
                className="h-8 px-2.5 bg-[#111115] border border-white/[0.12] text-xs font-mono text-zinc-200 hover:text-white cursor-pointer inline-flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Reload</span>
              </button>
              <a
                href={`https://${selectedEngineHost}`}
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
                <div className="text-sm font-display font-bold text-white">
                  {selectedEngineHost}
                </div>
                <p className="text-xs text-zinc-400">
                  Subdomain embedding blocked or unreachable in preview frame. Playback automatically falls back to Drive stream URLs inside Explorer.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <a
                    href={`https://${selectedEngineHost}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-9 px-4 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <span>Open {selectedEngineHost}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      setForceIframeMap((prev) => ({ ...prev, [selectedEngineHost]: true }))
                    }
                    className="h-9 px-3 bg-[#09090B] border border-white/[0.14] text-xs font-mono text-zinc-300 hover:text-white cursor-pointer"
                  >
                    Try Embed
                  </button>
                  <button
                    type="button"
                    onClick={() => setWorkspaceMode('explorer')}
                    className="h-9 px-3 bg-[#09090B] border border-white/[0.14] text-xs font-mono text-zinc-300 hover:text-white cursor-pointer"
                  >
                    Back to Explorer
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <iframe
              key={`${selectedEngineHost}-${iframeReloadSeq}`}
              src={`https://${selectedEngineHost}`}
              title={selectedEngineHost}
              allow="autoplay; fullscreen; picture-in-picture"
              onError={() =>
                setFrameBlockedMap((prev) => ({ ...prev, [selectedEngineHost]: true }))
              }
              className="flex-1 w-full min-h-[72vh] bg-black border-0"
            />
          )}
        </main>
      ) : (
        <div className="flex-1 flex flex-col min-h-0">
          {/* Explorer Breadcrumb & Filter Toolbar */}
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
                disabled={historyIndex <= 0 || unifiedSearch}
                onClick={goBack}
                title={t.backTitle}
                className="h-8 w-8 border border-white/[0.12] bg-[#111115] disabled:opacity-35 text-zinc-300 hover:text-white cursor-pointer inline-flex items-center justify-center"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={historyIndex >= folderHistory.length - 1 || unifiedSearch}
                onClick={goForward}
                title={t.forwardTitle}
                className="h-8 w-8 border border-white/[0.12] bg-[#111115] disabled:opacity-35 text-zinc-300 hover:text-white cursor-pointer inline-flex items-center justify-center"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={folderTrail.length <= 1 || unifiedSearch}
                onClick={goUp}
                title={t.upTitle}
                className="h-8 w-8 border border-white/[0.12] bg-[#111115] disabled:opacity-35 text-zinc-300 hover:text-white cursor-pointer inline-flex items-center justify-center"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Breadcrumbs */}
            <div className="flex-1 min-w-[180px] h-8 px-2.5 bg-[#09090B] border border-white/[0.12] flex items-center gap-1 overflow-x-auto scrollbar-none text-xs font-mono">
              {unifiedSearch ? (
                <>
                  <Layers className="w-3.5 h-3.5 text-rose-400 shrink-0 mr-1" />
                  <span className="text-white font-semibold truncate">
                    All Accounts ({accounts.length})
                  </span>
                </>
              ) : (
                <>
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
                </>
              )}
            </div>

            {/* Search, Filter, Grid/Details, Refresh */}
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={unifiedSearch ? 'Search all accounts…' : t.searchPlaceholder}
                  className="h-8 w-36 sm:w-48 pl-8 pr-2 bg-[#111115] border border-white/[0.12] text-xs text-white focus:outline-none focus:border-rose-500"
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
                    onClick={() => {
                      setMimeFilter(f.id);
                      setPageIndex(0);
                    }}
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

              <div className="flex items-center border border-white/[0.12] bg-[#111115] p-0.5">
                <button
                  type="button"
                  onClick={() => switchViewMode('grid')}
                  title={t.viewGrid}
                  aria-label={t.viewGrid}
                  className={`h-7 w-7 inline-flex items-center justify-center cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-zinc-100 text-zinc-950'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => switchViewMode('details')}
                  title={t.viewDetails}
                  aria-label={t.viewDetails}
                  className={`h-7 w-7 inline-flex items-center justify-center cursor-pointer ${
                    viewMode === 'details'
                      ? 'bg-zinc-100 text-zinc-950'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => loadFolder()}
                title={t.refreshTitle}
                aria-label={t.refreshTitle}
                className="h-8 w-8 border border-white/[0.12] bg-[#111115] text-zinc-300 hover:text-white cursor-pointer inline-flex items-center justify-center"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingFiles ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Explorer Split Pane */}
          <div className="flex-1 flex min-h-0">
            {showNavPane && (
              <aside className="w-52 xl:w-60 border-r border-white/[0.08] bg-[#0B0B0F] flex flex-col shrink-0 overflow-y-auto">
                <div className="px-3 py-2 border-b border-white/[0.06] text-[11px] font-mono text-zinc-400">
                  {t.quickAccess}
                </div>

                <div className="py-1 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (activeAccount) selectAccount(activeAccount);
                    }}
                    className={`w-full px-3 py-1.5 text-left text-xs flex items-center gap-2 cursor-pointer ${
                      dataSource !== 'local' && !unifiedSearch && currentFolder.id === rootTreeId
                        ? 'bg-rose-600/20 text-white font-semibold'
                        : 'text-zinc-300 hover:bg-white/[0.05]'
                    }`}
                  >
                    <HardDrive className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    <span className="truncate">{activeAccount?.label || t.myDrive}</span>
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
                <div className="flex-1 overflow-y-auto py-1">
                  {!unifiedSearch && renderTreeNodes(rootTreeId, 0)}
                </div>
              </aside>
            )}

            {/* Main Viewport + Single Active Stage Player */}
            <main className="flex-1 min-w-0 p-4 space-y-4 overflow-y-auto">
              {driveError && (
                <div className="p-3 border border-rose-500/50 bg-rose-950/30 text-xs font-mono text-rose-200 flex flex-wrap items-center justify-between gap-2">
                  <span>{formatSafeError(driveError, 'Unable to load Drive files.')}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    {activeAccount && (
                      <button
                        type="button"
                        onClick={() => openAccountEditor(activeAccount)}
                        className="h-7 px-2.5 bg-rose-600 hover:bg-rose-500 text-[11px] text-white font-semibold cursor-pointer"
                      >
                        Configure Account
                      </button>
                    )}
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

              {/* SINGLE ACTIVE 1080P STAGE PLAYER */}
              {selectedItem && (
                <VlcPlayerDeck
                  item={selectedItem}
                  playlist={playlistItems}
                  t={t}
                  streamUrl={resolvedCandidates[0]?.url || selectedItem.directStreamUrl || ''}
                  streamCandidates={resolvedCandidates}
                  thumbUrl={getCardThumbUrl(selectedItem)}
                  clipMeta={clipDeltas[selectedItem.id]}
                  initialActionMode={playerActionMode}
                  onUpdateClipMeta={updateClipMeta}
                  onSelectItem={(nextItem) => openStagePlayer(nextItem as MultiVaultItem, 'play')}
                  onClose={() => setSelectedItem(null)}
                />
              )}

              {/* Explorer Grid / Details / Empty */}
              {loadingFiles && sortedItems.length === 0 ? (
                <div className="min-h-[320px] border border-white/[0.08] bg-[#0D0D12] flex items-center justify-center text-xs font-mono text-zinc-400">
                  {t.loadingFolder} ({unifiedSearch ? 'All Accounts' : currentFolder.name})
                </div>
              ) : sortedItems.length === 0 ? (
                <div className="min-h-[320px] border border-white/[0.08] bg-[#0D0D12] flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <div className="text-xs font-mono text-zinc-400">
                    {driveError ? t.endpointEmptyHint : t.emptyFolder}
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => loadFolder()}
                      className="h-8 px-3 bg-[#111115] border border-white/[0.14] text-xs font-mono text-zinc-200 hover:text-white cursor-pointer"
                    >
                      {t.refreshTitle}
                    </button>
                    {activeAccount && (
                      <button
                        type="button"
                        onClick={() => openAccountEditor(activeAccount)}
                        className="h-8 px-3 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                      >
                        Configure Drive
                      </button>
                    )}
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
                        {unifiedSearch && <th className="py-2 px-3 font-medium w-44">Account</th>}
                        <th className="py-2 px-3 font-medium w-24">
                          <button
                            type="button"
                            onClick={() => handleSortHeader('type')}
                            className="cursor-pointer hover:text-white"
                          >
                            {t.colType} {sortField === 'type' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                          </button>
                        </th>
                        <th className="py-2 px-3 font-medium w-32">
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
                        <th className="py-2 px-3 font-medium w-28 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05] text-xs">
                      {pagedItems.map((entry) => {
                        const isSelected =
                          selectedItem?.id === entry.id || focusedItemId === entry.id;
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
                            key={`${entry.accountId}-${entry.id}`}
                            onClick={() => {
                              setFocusedItemId(entry.id);
                              if (!entry.isFolder) openStagePlayer(entry, 'play');
                            }}
                            onDoubleClick={() => {
                              if (entry.isFolder) openChildFolder({ id: entry.id, name: entry.name });
                              else openStagePlayer(entry, 'play');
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
                              </div>
                            </td>
                            {unifiedSearch && (
                              <td className="px-3 py-1.5 font-mono text-[11px] text-zinc-400 truncate max-w-[160px]">
                                {entry.accountEmail}
                              </td>
                            )}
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
                            <td
                              className="px-3 py-1.5 text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {!entry.isFolder && (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openStagePlayer(entry, 'play')}
                                    title="Play"
                                    className="w-6 h-6 inline-flex items-center justify-center text-zinc-300 hover:text-white cursor-pointer"
                                  >
                                    <Play className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openStagePlayer(entry, 'clip')}
                                    title="Clip In/Out"
                                    className="w-6 h-6 inline-flex items-center justify-center text-zinc-400 hover:text-amber-300 cursor-pointer"
                                  >
                                    <Scissors className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openStagePlayer(entry, 'handfilm')}
                                    title="Send to HANDFILM"
                                    className="w-6 h-6 inline-flex items-center justify-center text-zinc-400 hover:text-rose-400 cursor-pointer"
                                  >
                                    <Send className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                /* ── MASSIVE PAGINATED EXPLORER GRID (#07070b object-contain + Icon Action Strip) ── */
                <div className="space-y-4">
                  {folderItems.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
                      {folderItems.map((folder) => (
                        <button
                          key={`${folder.accountId}-${folder.id}`}
                          type="button"
                          onClick={() => {
                            if (unifiedSearch && folder.accountId !== activeAccountId) {
                              const owner = accounts.find((a) => a.id === folder.accountId);
                              if (owner) selectAccount(owner);
                            }
                            openChildFolder({ id: folder.id, name: folder.name });
                          }}
                          className={`px-3 py-2.5 border bg-[#111115] text-left cursor-pointer flex items-center gap-2.5 transition-colors ${
                            focusedItemId === folder.id
                              ? 'border-rose-500'
                              : 'border-white/[0.1] hover:border-white/[0.28]'
                          }`}
                        >
                          <div className="w-10 h-10 bg-[#07070b] border border-white/[0.08] flex items-center justify-center overflow-hidden shrink-0">
                            {folder.thumbnailLink && !brokenThumbs[folder.id] ? (
                              <img
                                src={folder.thumbnailLink}
                                alt={folder.name}
                                referrerPolicy="no-referrer"
                                loading="lazy"
                                onError={() =>
                                  setBrokenThumbs((prev) => ({ ...prev, [folder.id]: true }))
                                }
                                className="w-full h-full object-contain bg-[#07070b]"
                              />
                            ) : (
                              <Folder className="w-4 h-4 text-amber-400 shrink-0" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-medium text-zinc-100 truncate">
                              {folder.name}
                            </div>
                            {unifiedSearch && (
                              <div className="text-[10px] font-mono text-zinc-500 truncate">
                                {folder.accountEmail}
                              </div>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {mediaItems.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                      {mediaItems.map((file) => {
                        const thumb = getCardThumbUrl(file);
                        const active = selectedItem?.id === file.id;
                        const durMs = Number(file.videoMediaMetadata?.durationMillis || 0);
                        const durSec = durMs > 0 ? durMs / 1000 : 0;
                        const metaDelta = clipDeltas[file.id];
                        const tagCount = metaDelta?.tags?.length || 0;
                        const tagMenuOpen = tagPopoverFileId === file.id;

                        return (
                          <article
                            key={`${file.accountId}-${file.id}`}
                            className={`relative border flex flex-col bg-[#0D0D12] transition-colors ${
                              active
                                ? 'border-rose-500'
                                : 'border-white/[0.1] hover:border-white/[0.28]'
                            }`}
                          >
                            {/* 100% Uncropped Dark #07070b Object-Contain Thumbnail */}
                            <button
                              type="button"
                              onClick={() => openStagePlayer(file, 'play')}
                              className="relative aspect-video w-full bg-[#07070b] flex items-center justify-center overflow-hidden cursor-pointer"
                            >
                              {thumb && !brokenThumbs[file.id] ? (
                                <img
                                  src={thumb}
                                  alt={file.name}
                                  referrerPolicy="no-referrer"
                                  loading="lazy"
                                  onError={() =>
                                    setBrokenThumbs((prev) => ({ ...prev, [file.id]: true }))
                                  }
                                  className="w-full h-full object-contain bg-[#07070b]"
                                />
                              ) : file.isVideo && file.directStreamUrl ? (
                                <video
                                  src={file.directStreamUrl}
                                  preload="metadata"
                                  muted
                                  playsInline
                                  className="w-full h-full object-contain bg-[#07070b] pointer-events-none"
                                />
                              ) : file.isImage ? (
                                <ImageIcon className="w-8 h-8 text-zinc-700" />
                              ) : file.isAudio ? (
                                <Music className="w-8 h-8 text-zinc-700" />
                              ) : (
                                <VideoIcon className="w-8 h-8 text-zinc-700" />
                              )}
                            </button>

                            {/* Unboxed Metadata + Clean Icon-Only Action Buttons */}
                            <div className="p-3 border-t border-white/[0.08] space-y-2">
                              <div>
                                <div className="text-xs font-medium text-white truncate">
                                  {file.name}
                                </div>
                                <div className="text-[11px] font-mono text-zinc-400 tabular-nums truncate">
                                  {file.isVideo
                                    ? t.typeVideo
                                    : file.isImage
                                      ? t.typeImage
                                      : file.isAudio
                                        ? t.typeAudio
                                        : t.typeFile}
                                  {file.size > 0 ? ` · ${formatBytesCompact(file.size)}` : ''}
                                  {durSec > 0 ? ` · ${formatTimecode(durSec)}` : ''}
                                  {unifiedSearch ? ` · ${file.accountLabel}` : ''}
                                </div>
                              </div>

                              {/* Icon-Only Action Buttons (Play, Clip I/O, Monetize Tag, Open, HANDFILM) */}
                              <div className="flex items-center justify-between pt-1 border-t border-white/[0.06]">
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openStagePlayer(file, 'play')}
                                    title="Play in Stage"
                                    aria-label="Play in Stage"
                                    className="h-7 w-7 border border-white/[0.1] bg-[#09090B] hover:border-rose-500 text-zinc-200 hover:text-white cursor-pointer inline-flex items-center justify-center"
                                  >
                                    <Play className="w-3.5 h-3.5" />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => openStagePlayer(file, 'clip')}
                                    title="Clip In/Out"
                                    aria-label="Clip In/Out"
                                    className={`h-7 w-7 border cursor-pointer inline-flex items-center justify-center ${
                                      metaDelta && metaDelta.endSec > metaDelta.startSec
                                        ? 'border-amber-500/50 bg-amber-950/30 text-amber-300'
                                        : 'border-white/[0.1] bg-[#09090B] text-zinc-400 hover:text-white'
                                    }`}
                                  >
                                    <Scissors className="w-3.5 h-3.5" />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setTagPopoverFileId((cur) =>
                                        cur === file.id ? null : file.id
                                      )
                                    }
                                    title="Monetize Tags"
                                    aria-label="Monetize Tags"
                                    className={`h-7 px-1.5 border cursor-pointer inline-flex items-center gap-1 ${
                                      tagCount > 0
                                        ? 'border-emerald-500/50 bg-emerald-950/30 text-emerald-300'
                                        : 'border-white/[0.1] bg-[#09090B] text-zinc-400 hover:text-white'
                                    }`}
                                  >
                                    <Tag className="w-3.5 h-3.5" />
                                    {tagCount > 0 && (
                                      <span className="text-[10px] font-mono tabular-nums">
                                        {tagCount}
                                      </span>
                                    )}
                                  </button>
                                </div>

                                <div className="flex items-center gap-1">
                                  {file.webViewLink && (
                                    <a
                                      href={file.webViewLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      title={t.openInDrive}
                                      aria-label={t.openInDrive}
                                      className="h-7 w-7 border border-white/[0.1] bg-[#09090B] text-zinc-400 hover:text-white inline-flex items-center justify-center"
                                    >
                                      <ExternalLink className="w-3.5 h-3.5" />
                                    </a>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => openStagePlayer(file, 'handfilm')}
                                    title="Send to HANDFILM"
                                    aria-label="Send to HANDFILM"
                                    className="h-7 w-7 border border-rose-500/40 bg-rose-600/15 hover:bg-rose-600 text-rose-300 hover:text-white cursor-pointer inline-flex items-center justify-center transition-colors"
                                  >
                                    <Send className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            </div>

                            {/* Inline Quick Monetize Tag Popover */}
                            {tagMenuOpen && (
                              <div className="absolute inset-x-2 bottom-12 z-20 border border-white/[0.18] bg-[#111115] p-2 space-y-1 shadow-xl">
                                <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400 pb-1 border-b border-white/[0.08]">
                                  <span>Monetize Tags</span>
                                  <button
                                    type="button"
                                    onClick={() => setTagPopoverFileId(null)}
                                    className="text-zinc-400 hover:text-white cursor-pointer"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                                {MONETIZE_TAG_LIST.map((tag) => {
                                  const activeTag = (metaDelta?.tags || []).includes(tag);
                                  const TagIcon = TAG_ICON_MAP[tag];
                                  return (
                                    <button
                                      key={tag}
                                      type="button"
                                      onClick={() => toggleCardTag(file, tag)}
                                      className={`w-full px-2 py-1 text-[11px] font-mono text-left cursor-pointer flex items-center justify-between ${
                                        activeTag
                                          ? 'bg-emerald-600/25 text-emerald-200'
                                          : 'text-zinc-300 hover:bg-white/[0.05]'
                                      }`}
                                    >
                                      <span className="inline-flex items-center gap-1.5">
                                        <TagIcon className="w-3 h-3" />
                                        <span>{tag}</span>
                                      </span>
                                      {activeTag && <Check className="w-3 h-3" />}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Pagination + Drive NextPageToken Bar */}
              {(sortedItems.length > PAGE_SIZE_OPTIONS[0] || nextPageToken) && (
                <div className="pt-2 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                  <div className="flex items-center gap-2 text-zinc-400 tabular-nums">
                    <span>
                      Page {safePageIndex + 1} / {totalPages} · {sortedItems.length} total
                    </span>
                    <select
                      aria-label="Items per page"
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setPageIndex(0);
                      }}
                      className="h-7 px-1.5 bg-[#111115] border border-white/[0.12] text-[11px] text-zinc-200 cursor-pointer"
                    >
                      {PAGE_SIZE_OPTIONS.map((sz) => (
                        <option key={sz} value={sz}>
                          {sz}/page
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safePageIndex <= 0}
                      onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
                      className="h-8 px-2.5 bg-[#111115] border border-white/[0.12] disabled:opacity-35 text-zinc-200 hover:text-white cursor-pointer inline-flex items-center gap-1"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Prev</span>
                    </button>
                    <button
                      type="button"
                      disabled={safePageIndex >= totalPages - 1}
                      onClick={() => setPageIndex((p) => Math.min(totalPages - 1, p + 1))}
                      className="h-8 px-2.5 bg-[#111115] border border-white/[0.12] disabled:opacity-35 text-zinc-200 hover:text-white cursor-pointer inline-flex items-center gap-1"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                    {nextPageToken && !unifiedSearch && (
                      <button
                        type="button"
                        disabled={loadingFiles}
                        onClick={() => loadFolder({ pageToken: nextPageToken, append: true })}
                        className="h-8 px-3 bg-rose-600 hover:bg-rose-500 text-white font-semibold cursor-pointer"
                      >
                        {loadingFiles ? t.loadingFolder : t.loadMoreBtn}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </main>
          </div>

          {/* Unboxed Footer Status Line */}
          <footer className="px-4 py-1.5 border-t border-white/[0.08] bg-[#0B0B0F] text-[11px] font-mono text-zinc-400 flex flex-wrap items-center justify-between gap-2 tabular-nums shrink-0">
            <div className="flex items-center gap-2">
              <span>{t.itemsCount(sortedItems.filter((i) => !i.isFolder).length)}</span>
              <span aria-hidden="true">·</span>
              <span>{t.foldersCount(sortedItems.filter((i) => i.isFolder).length)}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedEngineHost}</span>
              {selectedItem && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-zinc-200 truncate max-w-[240px]">{selectedItem.name}</span>
                </>
              )}
            </div>

            <span>
              {dataSource === 'local'
                ? t.syncStatusLocal
                : unifiedSearch
                  ? `Unified (${accounts.length})`
                  : activeAccount?.email || PRIMARY_DRIVE_ACCOUNT}
            </span>
          </footer>
        </div>
      )}
    </div>
  );
};
