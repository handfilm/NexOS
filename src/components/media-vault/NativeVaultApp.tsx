import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronRight,
  ExternalLink,
  Folder,
  Image as ImageIcon,
  KeyRound,
  Link2,
  Lock,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Video as VideoIcon,
  X,
} from 'lucide-react';
import {
  DriveVaultItem,
  PRIMARY_DRIVE_ACCOUNT,
  SharedDriveEntry,
  SubdomainMode,
  VaultAuthStatus,
} from '../../types/mediaVault';
import {
  disconnectGoogleDrive,
  fetchVaultAuthStatus,
  getDriveAccessToken,
  getVaultBearerToken,
  lockMediaVault,
  signInGoogleDrive,
  subscribeDriveAuth,
  unlockOrClaimVault,
} from '../../services/driveVaultAuth';
import {
  clearDriveFolderCache,
  createBrowseSessionTicket,
  fetchDriveFiles,
  fetchSharedDrives,
} from '../../services/mediaVaultApi';
import {
  AppsScriptDiagnosticError,
  DEFAULT_APPS_SCRIPT_URL,
  fetchAppsScriptDriveFiles,
  isValidAdapterHttpsUrl,
  isValidHandsAndHeadHost,
  pingSubdomainEngines,
} from '../../services/dopamineDriveAdapter';
import { formatBytesCompact, formatTimecode } from '../../utils/subdomainRouter';

type VaultDriveItem = DriveVaultItem & { directStreamUrl?: string };

const APPS_SCRIPT_STORAGE_KEY = 'hh_vault_apps_script_url_v1';
const APPS_SCRIPT_KEY_SESSION_KEY = 'hh_vault_apps_script_key_v1';
const APPS_SCRIPT_ROOT_FOLDER_KEY = 'hh_vault_apps_script_root_v1';
const CUSTOM_SUBDOMAINS_KEY = 'hh_vault_custom_hosts_v1';

const DEFAULT_SUBDOMAINS: ReadonlyArray<{ mode: SubdomainMode; host: string; shortLabel: string }> = [
  { mode: 'r2', host: 'xvideos-r2.handsandhead.com', shortLabel: 'xvideos-r2' },
  { mode: 'xvideos', host: 'xvideos.handsandhead.com', shortLabel: 'xvideos' },
  { mode: 'vault', host: 'vault.xvideos.handsandhead.com', shortLabel: 'vault' },
  { mode: 'stream', host: 'stream.xvideos.handsandhead.com', shortLabel: 'stream' },
  { mode: 'bridge', host: 'bridge.xvideos.handsandhead.com', shortLabel: 'bridge' },
  { mode: 'admin', host: 'admin.handsandhead.com', shortLabel: 'admin' },
];

const SPEED_OPTIONS = [1, 1.25, 1.5, 2] as const;

export interface NativeVaultAppProps {
  embedded?: boolean;
}

export const NativeVaultApp: React.FC<NativeVaultAppProps> = ({ embedded = false }) => {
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

  // ── 2. Google Drive & Apps Script Real Connection State ──
  const [driveConnected, setDriveConnected] = useState<boolean>(() => Boolean(getDriveAccessToken()));
  const [driveUserEmail, setDriveUserEmail] = useState<string | null>(null);
  const [browseTicket, setBrowseTicket] = useState<string | null>(null);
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
  const [dataSource, setDataSource] = useState<'apps_script' | 'oauth'>(() =>
    getDriveAccessToken() ? 'oauth' : 'apps_script'
  );
  const [showEndpointInput, setShowEndpointInput] = useState(false);
  const [appsScriptAuthRequired, setAppsScriptAuthRequired] = useState(false);
  const [brokenThumbs, setBrokenThumbs] = useState<Record<string, boolean>>({});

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
  const [frameProbeStatus, setFrameProbeStatus] = useState<Record<string, { ok: boolean; latencyMs: number | null }>>({});
  const [forceIframeMap, setForceIframeMap] = useState<Record<string, boolean>>({});
  const [iframeReloadSeq, setIframeReloadSeq] = useState(0);

  // ── 4. Real Google Drive Folder & File Browser State ──
  const [sharedDrives, setSharedDrives] = useState<SharedDriveEntry[]>([]);
  const [folderTrail, setFolderTrail] = useState<Array<{ id: string; name: string }>>(() => [
    {
      id: appsScriptRootId || 'root',
      name: !appsScriptRootId || appsScriptRootId === 'root' ? 'My Drive' : 'Root Folder',
    },
  ]);
  const [items, setItems] = useState<VaultDriveItem[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [mimeFilter, setMimeFilter] = useState<'all' | 'video' | 'image' | 'folder'>('all');

  // ── 5. Selected Media Player State (Active-Only Streaming) ──
  const [selectedItem, setSelectedItem] = useState<VaultDriveItem | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [durationSec, setDurationSec] = useState(0);

  const currentFolder = folderTrail[folderTrail.length - 1] || { id: 'root', name: 'My Drive' };

  const allSubdomainHosts = useMemo(() => {
    const base = DEFAULT_SUBDOMAINS.map((s) => s.host);
    const merged = [...base];
    for (const h of customHosts) {
      if (!merged.includes(h)) merged.push(h);
    }
    return merged;
  }, [customHosts]);

  // Check server auth status & subscribe to Firebase Google Drive auth
  useEffect(() => {
    fetchVaultAuthStatus()
      .then((status) => {
        setAuthStatus(status);
        setVaultUnlocked(status.authenticated);
      })
      .catch(() => {});

    const unsub = subscribeDriveAuth(
      (user) => {
        setDriveUserEmail(user.email || null);
        setDriveConnected(Boolean(getDriveAccessToken()));
      },
      (user) => {
        setDriveUserEmail(user?.email || null);
        setDriveConnected(false);
        setBrowseTicket(null);
      }
    );
    return () => unsub();
  }, []);

  // Issue short-lived session browse ticket whenever Vault + Drive OAuth are both active
  useEffect(() => {
    if (!vaultUnlocked || !driveConnected || !getVaultBearerToken()) {
      setBrowseTicket(null);
      return;
    }
    createBrowseSessionTicket()
      .then((res) => setBrowseTicket(res.ticket))
      .catch(() => setBrowseTicket(null));
  }, [vaultUnlocked, driveConnected]);

  // Load Shared Drives when Drive OAuth is connected
  useEffect(() => {
    if (!vaultUnlocked || !driveConnected) {
      setSharedDrives([]);
      return;
    }
    fetchSharedDrives()
      .then(setSharedDrives)
      .catch(() => setSharedDrives([]));
  }, [vaultUnlocked, driveConnected]);

  // Real file loader (Google Apps Script endpoint OR Google Drive API v3 — ZERO mock items)
  const loadFolder = useCallback(
    async (opts?: { pageToken?: string | null; append?: boolean; bypassCache?: boolean }) => {
      if (!vaultUnlocked) return;
      const hasOAuth = driveConnected && Boolean(getDriveAccessToken());
      const hasScript = isValidAdapterHttpsUrl(appsScriptUrl);
      const useOAuth = dataSource === 'oauth' && hasOAuth;

      if (!useOAuth && !hasScript) {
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
        if (useOAuth) {
          const listing = await fetchDriveFiles({
            folderId: currentFolder.id,
            pageToken: opts?.pageToken || null,
            q: searchQuery.trim() || undefined,
            mimeFilter,
            bypassCache: opts?.bypassCache,
          });
          setItems((prev) => (opts?.append ? [...prev, ...listing.files] : listing.files));
          setNextPageToken(listing.nextPageToken);
        } else {
          const listing = await fetchAppsScriptDriveFiles({
            endpointUrl: appsScriptUrl,
            folderId: currentFolder.id,
            key: appsScriptKey || undefined,
            pageToken: opts?.pageToken || null,
            q: searchQuery.trim() || undefined,
          });
          const filtered = listing.files.filter((f) => {
            if (mimeFilter === 'video') return f.isVideo || f.isFolder;
            if (mimeFilter === 'image') return f.isImage || f.isFolder;
            if (mimeFilter === 'folder') return f.isFolder;
            return true;
          });
          setItems((prev) => (opts?.append ? [...prev, ...filtered] : filtered));
          setNextPageToken(listing.nextPageToken);
        }
      } catch (err: unknown) {
        if (err instanceof AppsScriptDiagnosticError && err.authRequired) {
          setAppsScriptAuthRequired(true);
        }
        setDriveError(err instanceof Error ? err.message : 'Unable to load Drive files.');
        if (!opts?.append) setItems([]);
      } finally {
        setLoadingFiles(false);
      }
    },
    [
      vaultUnlocked,
      driveConnected,
      dataSource,
      appsScriptUrl,
      appsScriptKey,
      currentFolder.id,
      searchQuery,
      mimeFilter,
    ]
  );

  useEffect(() => {
    if (vaultUnlocked && activeView === 'drive') {
      loadFolder();
    }
  }, [vaultUnlocked, activeView, loadFolder]);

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

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, selectedItem?.id]);

  // Auth Handlers
  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passphrase.trim().length < 6) {
      setAuthError('Minimum 6 characters required.');
      return;
    }
    if (authStatus.requiresFirstRunClaim && passphrase !== confirmPassphrase) {
      setAuthError('Passwords do not match.');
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
    await disconnectGoogleDrive().catch(() => {});
    clearDriveFolderCache();
    setVaultUnlocked(false);
    setDriveConnected(false);
    setBrowseTicket(null);
    setSelectedItem(null);
    setItems([]);
    const nextStatus = await fetchVaultAuthStatus().catch(() => null);
    if (nextStatus) setAuthStatus(nextStatus);
  };

  const handleGoogleSignIn = async () => {
    setDriveError(null);
    try {
      const res = await signInGoogleDrive();
      setDriveUserEmail(res.user.email || null);
      setDriveConnected(true);
      setDataSource('oauth');
      const ticketRes = await createBrowseSessionTicket().catch(() => null);
      if (ticketRes) setBrowseTicket(ticketRes.ticket);
    } catch (err: unknown) {
      setDriveError(err instanceof Error ? err.message : 'Google sign-in failed or cancelled.');
    }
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
    setFolderTrail([
      {
        id: cleanedRoot,
        name: cleanedRoot === 'root' ? 'My Drive' : 'Root Folder',
      },
    ]);
    setDataSource('apps_script');
    try {
      window.localStorage.setItem(APPS_SCRIPT_STORAGE_KEY, cleaned);
      window.localStorage.setItem(APPS_SCRIPT_ROOT_FOLDER_KEY, cleanedRoot);
      if (cleanedKey) window.sessionStorage.setItem(APPS_SCRIPT_KEY_SESSION_KEY, cleanedKey);
      else window.sessionStorage.removeItem(APPS_SCRIPT_KEY_SESSION_KEY);
    } catch {}
    setShowEndpointInput(false);
  };

  const handleResetAppsScriptDefault = () => {
    setAppsScriptDraft(DEFAULT_APPS_SCRIPT_URL);
    setAppsScriptKeyDraft('');
    setAppsScriptRootDraft('root');
    setAppsScriptUrl(DEFAULT_APPS_SCRIPT_URL);
    setAppsScriptKey('');
    setAppsScriptRootId('root');
    setFolderTrail([{ id: 'root', name: 'My Drive' }]);
    setDataSource('apps_script');
    setDriveError(null);
    setAppsScriptAuthRequired(false);
    try {
      window.localStorage.setItem(APPS_SCRIPT_STORAGE_KEY, DEFAULT_APPS_SCRIPT_URL);
      window.localStorage.removeItem(APPS_SCRIPT_ROOT_FOLDER_KEY);
      window.sessionStorage.removeItem(APPS_SCRIPT_KEY_SESSION_KEY);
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

  // Player Seek & Toggle
  const togglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) vid.play().catch(() => {});
    else vid.pause();
  };

  const seekBy = (delta: number) => {
    const vid = videoRef.current;
    if (!vid) return;
    const maxD = Number.isFinite(vid.duration) ? vid.duration : durationSec || 0;
    const target = Math.max(0, Math.min(vid.currentTime + delta, maxD || vid.currentTime + delta));
    vid.currentTime = target;
    setCurrentTime(target);
  };

  // Resolve real thumbnail/stream URLs for a DriveVaultItem
  const getItemThumbUrl = (item: VaultDriveItem): string | null => {
    if (dataSource === 'oauth' && browseTicket && driveConnected) {
      return `/api/media-vault/drive/thumbnail/${encodeURIComponent(item.id)}?ticket=${encodeURIComponent(browseTicket)}`;
    }
    if (item.thumbnailLink) return item.thumbnailLink;
    return null;
  };

  const getItemStreamUrl = (item: VaultDriveItem): string => {
    if (dataSource === 'oauth' && browseTicket && driveConnected) {
      return `/api/media-vault/stream/${encodeURIComponent(item.id)}?ticket=${encodeURIComponent(browseTicket)}`;
    }
    if (item.directStreamUrl) return item.directStreamUrl;
    if (item.thumbnailLink && item.isImage) return item.thumbnailLink;
    return item.webViewLink || '';
  };

  // ── LOCKED VIEW: PERMANENT PASSWORD GATE (EMBEDDED INSIDE PANEL OR FULLSCREEN) ──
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
                {isFirstRun ? 'Set Vault Password' : 'Unlock Media Vault'}
              </h1>
            </div>
            <div className="w-9 h-9 border border-white/[0.12] bg-[#09090B] flex items-center justify-center text-rose-500 shrink-0">
              <Lock className="w-4 h-4" />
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
                placeholder={isFirstRun ? 'Create password (min 6 chars)' : 'Enter vault password'}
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
                placeholder="Confirm vault password"
                autoComplete="new-password"
                className="w-full h-11 px-3 bg-[#09090B] border border-white/[0.14] text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500"
              />
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full h-11 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              {authBusy ? 'Verifying…' : isFirstRun ? 'Set Password & Unlock' : 'Unlock'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ── UNLOCKED VIEW: UNIFIED NATIVE MEDIA VIEW (ZERO DASHBOARD, ZERO FAKE DATA) ──
  const isSubdomainWebView = activeView !== 'drive';
  const isSelfHost =
    typeof window !== 'undefined' &&
    window.location.hostname.toLowerCase() === activeView.toLowerCase();
  const isFrameBlocked =
    isSelfHost || (Boolean(frameBlockedMap[activeView]) && !forceIframeMap[activeView]);
  const probeMeta = frameProbeStatus[activeView];

  return (
    <div
      className={
        embedded
          ? 'min-h-[680px] border border-white/[0.1] bg-[#09090B] text-zinc-100 flex flex-col'
          : 'min-h-screen bg-[#09090B] text-zinc-100 flex flex-col'
      }
    >
      {/* Row 1: 3-Zone Top Bar (Account — Drive + Subdomain Dropdown — Pinned Lock) */}
      <header className="h-12 px-4 sm:px-6 border-b border-white/[0.08] bg-[#0B0B0F] flex items-center justify-between gap-4 shrink-0">
        <span className="text-xs font-mono font-semibold text-white whitespace-nowrap shrink-0">
          {driveUserEmail || PRIMARY_DRIVE_ACCOUNT}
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
            Drive
          </button>

          <select
            aria-label="Select *.handsandhead.com subdomain"
            value={activeView === 'drive' ? '' : activeView}
            onChange={(e) => {
              const val = e.target.value;
              setActiveView(val || 'drive');
            }}
            className="h-8 max-w-[220px] px-2.5 bg-[#111115] border border-white/[0.12] text-xs font-mono text-zinc-200 focus:outline-none focus:border-rose-500 cursor-pointer"
          >
            <option value="">Subdomains…</option>
            {allSubdomainHosts.map((host) => (
              <option key={host} value={host}>
                {host}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowAddHost((v) => !v)}
            title="Add *.handsandhead.com subdomain"
            aria-label="Add *.handsandhead.com subdomain"
            className="h-8 w-8 border border-white/[0.12] bg-[#111115] text-zinc-400 hover:text-white cursor-pointer inline-flex items-center justify-center shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleLock}
          title="Lock Vault"
          className="h-8 px-3.5 bg-[#111115] border border-white/[0.14] hover:border-rose-500 text-xs font-mono text-zinc-200 cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
        >
          <Lock className="w-3.5 h-3.5 text-rose-400" />
          <span>Lock</span>
        </button>
      </header>

      {/* Row 2: Non-Clipping Compact Subdomain Quick-Switch Strip */}
      <nav
        aria-label="Subdomain quick switcher"
        className="px-4 sm:px-6 py-1.5 border-b border-white/[0.08] bg-[#0D0D12] flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0"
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
          className="px-4 sm:px-6 py-2 bg-[#0D0D12] border-b border-white/[0.08] flex items-center gap-2"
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

      {/* ── VIEW 1: UNIFIED WEB VIEW FOR *.handsandhead.com SUBDOMAINS ── */}
      {isSubdomainWebView ? (
        <main className="flex-1 flex flex-col bg-[#09090B] min-h-0">
          <div className="px-4 sm:px-6 py-2 bg-[#0D0D12] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-mono text-zinc-300">
              <span>https://{activeView}</span>
              {probeMeta && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className={probeMeta.ok ? 'text-emerald-400' : 'text-zinc-500'}>
                    {probeMeta.ok
                      ? `${probeMeta.latencyMs ?? 0}ms`
                      : 'Unreachable'}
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
                    Back to Drive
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
              className="flex-1 w-full min-h-[75vh] bg-black border-0"
            />
          )}
        </main>
      ) : (
        /* ── VIEW 2: GOOGLE DRIVE BROWSER + ACTIVE VIDEO/IMAGE PLAYER ── */
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-5">
          {/* Active Media Player Stage (Visible only when a file is selected) */}
          {selectedItem && (
            <div className="border border-white/[0.14] bg-[#0B0B0F]">
              <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-white truncate">
                    {selectedItem.name}
                  </div>
                  <div className="text-[11px] font-mono text-zinc-400 tabular-nums">
                    {formatBytesCompact(selectedItem.size)}
                    {selectedItem.isVideo && durationSec > 0
                      ? ` · ${formatTimecode(currentTime)} / ${formatTimecode(durationSec)}`
                      : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {selectedItem.webViewLink && (
                    <a
                      href={selectedItem.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open in Drive"
                      className="h-8 px-2.5 border border-white/[0.12] bg-[#111115] text-xs font-mono text-zinc-300 hover:text-white inline-flex items-center gap-1"
                    >
                      <span>Drive</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedItem(null)}
                    title="Close player"
                    aria-label="Close player"
                    className="h-8 w-8 border border-white/[0.12] bg-[#111115] text-zinc-300 hover:text-white cursor-pointer inline-flex items-center justify-center shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="relative aspect-video max-h-[65vh] w-full bg-black flex items-center justify-center overflow-hidden">
                {selectedItem.isImage ? (
                  <img
                    src={getItemStreamUrl(selectedItem)}
                    alt={selectedItem.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain bg-black"
                  />
                ) : (
                  <video
                    ref={videoRef}
                    key={selectedItem.id}
                    src={getItemStreamUrl(selectedItem)}
                    poster={getItemThumbUrl(selectedItem) || undefined}
                    preload="metadata"
                    controls
                    playsInline
                    onClick={togglePlay}
                    onLoadedMetadata={(e) => {
                      setDurationSec(e.currentTarget.duration || 0);
                      e.currentTarget.playbackRate = playbackRate;
                    }}
                    onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                    className="w-full h-full object-contain bg-black"
                  />
                )}
              </div>

              {selectedItem.isVideo && (
                <div className="px-4 py-2.5 border-t border-white/[0.08] bg-[#0D0D12] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => seekBy(-60)}
                      className="h-8 px-2.5 bg-[#111115] border border-white/[0.12] text-xs font-mono text-zinc-200 hover:text-white cursor-pointer"
                    >
                      -60s
                    </button>
                    <button
                      type="button"
                      onClick={() => seekBy(-10)}
                      className="h-8 px-2.5 bg-[#111115] border border-white/[0.12] text-xs font-mono text-zinc-200 hover:text-white cursor-pointer"
                    >
                      -10s
                    </button>
                    <button
                      type="button"
                      onClick={togglePlay}
                      title={isPlaying ? 'Pause' : 'Play'}
                      aria-label={isPlaying ? 'Pause' : 'Play'}
                      className="h-8 w-9 bg-zinc-100 text-zinc-950 cursor-pointer inline-flex items-center justify-center"
                    >
                      {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => seekBy(10)}
                      className="h-8 px-2.5 bg-[#111115] border border-white/[0.12] text-xs font-mono text-zinc-200 hover:text-white cursor-pointer"
                    >
                      +10s
                    </button>
                    <button
                      type="button"
                      onClick={() => seekBy(60)}
                      className="h-8 px-2.5 bg-[#111115] border border-white/[0.12] text-xs font-mono text-zinc-200 hover:text-white cursor-pointer"
                    >
                      +60s
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    {SPEED_OPTIONS.map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => setPlaybackRate(spd)}
                        className={`h-8 px-2 border text-xs font-mono cursor-pointer ${
                          playbackRate === spd
                            ? 'bg-zinc-100 border-zinc-100 text-zinc-950 font-semibold'
                            : 'bg-[#111115] border-white/[0.12] text-zinc-400 hover:text-white'
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Drive Connection & Browser Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Folder Breadcrumbs */}
            <div className="flex flex-wrap items-center gap-1 text-xs font-mono">
              {folderTrail.map((crumb, idx) => (
                <React.Fragment key={crumb.id}>
                  {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />}
                  <button
                    type="button"
                    onClick={() => setFolderTrail((prev) => prev.slice(0, idx + 1))}
                    className={`px-2 py-1 cursor-pointer ${
                      idx === folderTrail.length - 1
                        ? 'text-white font-semibold'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {crumb.name}
                  </button>
                </React.Fragment>
              ))}

              {driveConnected && (
                <button
                  type="button"
                  onClick={() => setFolderTrail([{ id: 'sharedWithMe', name: 'Shared with me' }])}
                  className="ml-2 px-2 py-1 border border-white/[0.1] bg-[#111115] text-[11px] text-zinc-400 hover:text-white cursor-pointer"
                >
                  Shared
                </button>
              )}

              {sharedDrives.map((sd) => (
                <button
                  key={sd.id}
                  type="button"
                  onClick={() => setFolderTrail([{ id: sd.id, name: sd.name }])}
                  className="px-2 py-1 border border-white/[0.1] bg-[#111115] text-[11px] text-zinc-400 hover:text-white cursor-pointer"
                >
                  {sd.name}
                </button>
              ))}
            </div>

            {/* Search, Filter & Real Drive Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Drive"
                  className="h-8 w-44 sm:w-56 pl-8 pr-2.5 bg-[#111115] border border-white/[0.12] text-xs text-white focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="flex items-center border border-white/[0.12] bg-[#111115] p-0.5">
                {(
                  [
                    { id: 'all' as const, label: 'All' },
                    { id: 'video' as const, label: 'Videos' },
                    { id: 'image' as const, label: 'Images' },
                    { id: 'folder' as const, label: 'Folders' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setMimeFilter(f.id)}
                    className={`px-2 py-1 text-[11px] font-mono cursor-pointer ${
                      mimeFilter === f.id
                        ? 'bg-zinc-100 text-zinc-950 font-semibold'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => loadFolder({ bypassCache: true })}
                title="Refresh Drive"
                aria-label="Refresh Drive"
                className="h-8 w-8 border border-white/[0.12] bg-[#111115] text-zinc-300 hover:text-white cursor-pointer inline-flex items-center justify-center"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingFiles ? 'animate-spin' : ''}`} />
              </button>

              <button
                type="button"
                onClick={() => setShowEndpointInput((v) => !v)}
                title="Apps Script Endpoint"
                aria-label="Apps Script Endpoint"
                className={`h-8 px-2.5 border text-xs font-mono cursor-pointer inline-flex items-center gap-1.5 ${
                  appsScriptUrl
                    ? 'border-emerald-500/40 bg-emerald-950/20 text-emerald-300'
                    : 'border-white/[0.12] bg-[#111115] text-zinc-300 hover:text-white'
                }`}
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>Endpoint</span>
              </button>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="h-8 px-3 bg-white text-[#1f1f1f] hover:bg-zinc-200 text-xs font-medium cursor-pointer inline-flex items-center gap-2 shrink-0"
              >
                <svg viewBox="0 0 48 48" className="w-4 h-4 shrink-0">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                <span>{driveConnected ? 'Switch Account' : 'Sign in with Google'}</span>
              </button>
            </div>
          </div>

          {/* Inline Apps Script Endpoint, Root folderId & Optional ?key= Configuration */}
          {showEndpointInput && (
            <form
              onSubmit={handleSaveAppsScript}
              className="p-3 bg-[#111115] border border-white/[0.12] flex flex-wrap items-center gap-2"
            >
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
                placeholder="Root folderId (or root)"
                aria-label="Root folderId"
                className="h-9 w-44 px-3 bg-[#09090B] border border-white/[0.14] text-xs font-mono text-white focus:outline-none focus:border-rose-500"
              />
              <input
                type="password"
                value={appsScriptKeyDraft}
                onChange={(e) => setAppsScriptKeyDraft(e.target.value)}
                placeholder="Optional key param"
                aria-label="Optional key parameter"
                autoComplete="off"
                className="h-9 w-40 px-3 bg-[#09090B] border border-white/[0.14] text-xs font-mono text-white focus:outline-none focus:border-rose-500"
              />
              <button
                type="submit"
                className="h-9 px-4 bg-zinc-100 text-zinc-950 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
              >
                Apply
              </button>
              <button
                type="button"
                onClick={handleResetAppsScriptDefault}
                className="h-9 px-3 bg-[#09090B] border border-white/[0.14] text-xs font-mono text-zinc-300 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
              >
                Reset
              </button>
            </form>
          )}

          {driveError && (
            <div className="p-3 border border-rose-500/50 bg-rose-950/30 text-xs font-mono text-rose-200 flex flex-wrap items-center justify-between gap-3">
              <span>{driveError}</span>
              <div className="flex items-center gap-2 shrink-0">
                {appsScriptAuthRequired && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowEndpointInput(true)}
                      className="h-7 px-2.5 bg-[#09090B] border border-white/[0.16] text-[11px] font-mono text-white hover:border-rose-400 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Set Key / Folder
                    </button>
                    <a
                      href={appsScriptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-7 px-2.5 bg-rose-600 hover:bg-rose-500 text-[11px] font-mono text-white inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <span>Open Script</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setDriveError(null);
                    setAppsScriptAuthRequired(false);
                  }}
                  aria-label="Dismiss error"
                  className="text-rose-300 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Unconfigured Empty State (Zero Fake/Mock Items) */}
          {!driveConnected && !appsScriptUrl ? (
            <div className="min-h-[420px] border border-white/[0.1] bg-[#0D0D12] flex flex-col items-center justify-center p-8 text-center space-y-4">
              <div className="text-sm font-mono text-zinc-300">{PRIMARY_DRIVE_ACCOUNT}</div>
              <p className="text-xs text-zinc-500 max-w-sm">
                Sign in with Google or set an Apps Script endpoint to browse your real folders, videos, and images.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  className="h-10 px-5 bg-white text-[#1f1f1f] hover:bg-zinc-200 text-xs font-medium cursor-pointer inline-flex items-center gap-2.5"
                >
                  <svg viewBox="0 0 48 48" className="w-4 h-4 shrink-0">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  </svg>
                  <span>Sign in with Google</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowEndpointInput(true)}
                  className="h-10 px-4 bg-[#111115] border border-white/[0.14] text-xs font-mono text-zinc-200 hover:text-white cursor-pointer"
                >
                  Use Apps Script URL
                </button>
              </div>
            </div>
          ) : loadingFiles && items.length === 0 ? (
            <div className="min-h-[320px] border border-white/[0.08] bg-[#0D0D12] flex items-center justify-center text-xs font-mono text-zinc-400">
              Loading {currentFolder.name}…
            </div>
          ) : items.length === 0 ? (
            <div className="min-h-[320px] border border-white/[0.08] bg-[#0D0D12] flex flex-col items-center justify-center gap-3 p-6 text-center">
              <div className="text-xs font-mono text-zinc-400">
                {driveError
                  ? 'Unable to load items from this endpoint.'
                  : 'Folder is empty'}
              </div>
              {driveError && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => loadFolder({ bypassCache: true })}
                    className="h-8 px-3 bg-[#111115] border border-white/[0.14] text-xs font-mono text-zinc-200 hover:text-white cursor-pointer"
                  >
                    Retry
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowEndpointInput(true)}
                    className="h-8 px-3 bg-zinc-100 text-zinc-950 text-xs font-semibold cursor-pointer"
                  >
                    Configure Endpoint
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Folders Row */}
              {items.some((f) => f.isFolder) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
                  {items
                    .filter((f) => f.isFolder)
                    .map((folder) => (
                      <button
                        key={folder.id}
                        type="button"
                        onClick={() =>
                          setFolderTrail((prev) => [...prev, { id: folder.id, name: folder.name }])
                        }
                        className="px-3.5 py-2.5 border border-white/[0.1] bg-[#111115] hover:border-white/[0.28] text-left cursor-pointer flex items-center gap-2.5"
                      >
                        <Folder className="w-4 h-4 text-rose-400 shrink-0" />
                        <span className="text-xs font-medium text-zinc-100 truncate">
                          {folder.name}
                        </span>
                      </button>
                    ))}
                </div>
              )}

              {/* Big object-fit: contain Media Grid (Videos & Still Images) */}
              {items.some((f) => !f.isFolder) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {items
                    .filter((f) => !f.isFolder)
                    .map((file) => {
                      const thumb = getItemThumbUrl(file);
                      const active = selectedItem?.id === file.id;
                      const durMs = Number(file.videoMediaMetadata?.durationMillis || 0);
                      const durSec = durMs > 0 ? durMs / 1000 : 0;
                      return (
                        <button
                          key={file.id}
                          type="button"
                          onClick={() => {
                            setSelectedItem(file);
                            setCurrentTime(0);
                            setDurationSec(durSec);
                            setIsPlaying(false);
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
                            ) : (
                              <VideoIcon className="w-8 h-8 text-zinc-700" />
                            )}
                          </div>

                          <div className="p-3 border-t border-white/[0.08] space-y-1">
                            <div className="text-xs font-medium text-white truncate">
                              {file.name}
                            </div>
                            <div className="text-[11px] font-mono text-zinc-400 tabular-nums">
                              {file.isVideo ? 'VIDEO' : file.isImage ? 'IMAGE' : 'FILE'}
                              {file.size > 0 ? ` · ${formatBytesCompact(file.size)}` : ''}
                              {durSec > 0 ? ` · ${formatTimecode(durSec)}` : ''}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                </div>
              )}

              {nextPageToken && (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    disabled={loadingFiles}
                    onClick={() => loadFolder({ pageToken: nextPageToken, append: true })}
                    className="h-9 px-5 bg-[#111115] border border-white/[0.14] hover:border-white text-xs font-mono text-white cursor-pointer"
                  >
                    {loadingFiles ? 'Loading…' : 'Load More'}
                  </button>
                </div>
              )}
            </div>
          )}
        </main>
      )}
    </div>
  );
};
