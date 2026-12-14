import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { HardDrive, Lock } from 'lucide-react';
import {
  DriveQuotaSummary,
  DriveVaultItem,
  HandfilmImportPayload,
  HandfilmMarker,
  HandfilmTargetModule,
  R2ManifestRecord,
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
} from '../../services/driveVaultAuth';
import {
  clearDriveFolderCache,
  evictR2Manifest,
  fetchDriveAbout,
  fetchDriveFiles,
  fetchHandfilmHandoffById,
  fetchHandfilmHandoffs,
  fetchR2Manifests,
  fetchSharedDrives,
  promoteDriveAssetToR2,
} from '../../services/mediaVaultApi';
import { SUBDOMAIN_ROUTES, formatBytesCompact } from '../../utils/subdomainRouter';
import { VaultLockGate } from './VaultLockGate';
import { BreadcrumbNode, DriveVaultExplorer } from './DriveVaultExplorer';
import { ScreeningDeck } from './ScreeningDeck';
import { R2EdgeManifestPanel } from './R2EdgeManifestPanel';
import { HandfilmBridgePanel } from './HandfilmBridgePanel';

type VaultViewTab = 'command' | 'explorer' | 'deck' | 'r2' | 'bridge';

interface MediaVaultCommandCenterProps {
  mode?: 'embedded' | 'subdomain';
  initialSubdomain?: SubdomainMode;
  onSwitchSubdomain?: (mode: SubdomainMode) => void;
  onReturnToAdmin?: () => void;
}

function defaultTabForSubdomain(sub: SubdomainMode): VaultViewTab {
  if (sub === 'vault') return 'explorer';
  if (sub === 'stream') return 'deck';
  if (sub === 'r2') return 'r2';
  if (sub === 'bridge') return 'bridge';
  return 'command';
}

export const MediaVaultCommandCenter: React.FC<MediaVaultCommandCenterProps> = ({
  mode = 'embedded',
  initialSubdomain = 'xvideos',
  onSwitchSubdomain,
  onReturnToAdmin,
}) => {
  const [subdomainMode, setSubdomainMode] = useState<SubdomainMode>(initialSubdomain);
  const [activeTab, setActiveTab] = useState<VaultViewTab>(() => defaultTabForSubdomain(initialSubdomain));

  // Dual-Layer Auth State
  const [authStatus, setAuthStatus] = useState<VaultAuthStatus>({
    ok: true,
    configuredViaEnv: false,
    claimed: false,
    requiresFirstRunClaim: true,
    authenticated: Boolean(getVaultBearerToken()),
  });
  const [vaultUnlocked, setVaultUnlocked] = useState<boolean>(() => Boolean(getVaultBearerToken()));
  const [driveConnected, setDriveConnected] = useState<boolean>(() => Boolean(getDriveAccessToken()));
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [allowOfflineBridge, setAllowOfflineBridge] = useState(false);

  // 5 TB Drive Explorer State
  const [quota, setQuota] = useState<DriveQuotaSummary | null>(null);
  const [sharedDrives, setSharedDrives] = useState<SharedDriveEntry[]>([]);
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbNode[]>([{ id: 'root', name: 'My Drive' }]);
  const [items, setItems] = useState<DriveVaultItem[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [loadingDrive, setLoadingDrive] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [driveFromCache, setDriveFromCache] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSearchQuery, setActiveSearchQuery] = useState('');
  const [mimeFilter, setMimeFilter] = useState('all');
  const [minSizeMb, setMinSizeMb] = useState(0);
  const [orderBy, setOrderBy] = useState('folder,modifiedTime desc');

  // Screening Deck & Marker State
  const [selectedItem, setSelectedItem] = useState<DriveVaultItem | null>(null);
  const [inPointSec, setInPointSec] = useState(0);
  const [outPointSec, setOutPointSec] = useState(0);
  const [markers, setMarkers] = useState<HandfilmMarker[]>([]);
  const [activeStreamUrl, setActiveStreamUrl] = useState('');

  // R2 Edge Manifest State
  const [r2PublicBase, setR2PublicBase] = useState('https://xvideos-r2.handsandhead.com');
  const [r2Configured, setR2Configured] = useState(false);
  const [r2Manifests, setR2Manifests] = useState<R2ManifestRecord[]>([]);
  const [promotingFileId, setPromotingFileId] = useState<string | null>(null);

  // HANDFILM Bridge Ledger State
  const [handoffs, setHandoffs] = useState<HandfilmImportPayload[]>([]);
  const [hydratedTargetModule, setHydratedTargetModule] = useState<HandfilmTargetModule | undefined>(
    undefined
  );
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);

  useEffect(() => {
    setSubdomainMode(initialSubdomain);
    setActiveTab(defaultTabForSubdomain(initialSubdomain));
  }, [initialSubdomain]);

  useEffect(() => {
    fetchVaultAuthStatus()
      .then((status) => {
        setAuthStatus(status);
        setVaultUnlocked(status.authenticated);
      })
      .catch(() => {});

    const unsub = subscribeDriveAuth(
      (user) => {
        setUserEmail(user.email || null);
        setDriveConnected(Boolean(getDriveAccessToken()));
      },
      (user) => {
        setUserEmail(user?.email || null);
        setDriveConnected(false);
      }
    );
    return () => unsub();
  }, []);

  const loadVaultLedgerData = useCallback(async () => {
    if (!vaultUnlocked) return;
    try {
      const [r2Res, handoffList] = await Promise.all([
        fetchR2Manifests(),
        fetchHandfilmHandoffs(),
      ]);
      setR2PublicBase(r2Res.r2PublicBase);
      setR2Configured(r2Res.r2Configured);
      setR2Manifests(r2Res.items);
      setHandoffs(handoffList);
    } catch {
      // Surface errors on explicit actions
    }
  }, [vaultUnlocked]);

  useEffect(() => {
    loadVaultLedgerData();
  }, [loadVaultLedgerData]);

  useEffect(() => {
    if (!vaultUnlocked || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const handoffId = params.get('handfilm_import');
    if (!handoffId) return;

    const targetParam = params.get('target');
    if (
      targetParam === 'Storyboard' ||
      targetParam === 'Cue' ||
      targetParam === 'gapcut' ||
      targetParam === 'gapshot'
    ) {
      setHydratedTargetModule(targetParam);
    }

    fetchHandfilmHandoffById(handoffId)
      .then((handoff) => {
        setAllowOfflineBridge(true);
        setSelectedItem({
          id: handoff.source.driveFileId,
          name: handoff.media.title,
          mimeType: handoff.media.mimeType,
          size: handoff.media.bytes,
          modifiedTime: handoff.issuedAt,
          parents: [],
          isFolder: false,
          isVideo: true,
          isImage: false,
          isAudio: false,
          videoMediaMetadata: {
            width: handoff.media.width,
            height: handoff.media.height,
            durationMillis: handoff.media.durationSec
              ? String(Math.round(handoff.media.durationSec * 1000))
              : undefined,
          },
        });
        setInPointSec(handoff.clipRange.inSec || 0);
        setOutPointSec(handoff.clipRange.outSec || handoff.media.durationSec || 0);
        setMarkers(handoff.clipRange.markers || []);
        setActiveStreamUrl(handoff.source.streamUrl || handoff.source.r2Url || '');
        setHydratedTargetModule(handoff.targetModule);
        setActiveTab('bridge');
        setBannerNotice(`Hydrated HANDFILM_IMPORT_V1 payload ${handoff.handoffId} for ${handoff.targetModule}.`);
      })
      .catch(() => {});
  }, [vaultUnlocked]);

  const currentFolderId = breadcrumbs[breadcrumbs.length - 1]?.id || 'root';

  const loadDriveDirectory = useCallback(
    async (opts?: { pageToken?: string | null; append?: boolean; bypassCache?: boolean }) => {
      if (!vaultUnlocked || !driveConnected) return;
      if (opts?.append) setLoadingMore(true);
      else setLoadingDrive(true);
      setDriveError(null);

      try {
        const res = await fetchDriveFiles({
          folderId: currentFolderId,
          pageToken: opts?.pageToken,
          q: activeSearchQuery || undefined,
          mimeFilter,
          orderBy,
          bypassCache: opts?.bypassCache,
        });
        setItems((prev) => (opts?.append ? [...prev, ...res.files] : res.files));
        setNextPageToken(res.nextPageToken);
        setDriveFromCache(Boolean(res.fromCache));
      } catch (err: unknown) {
        setDriveError(err instanceof Error ? err.message : 'Unable to query Google Drive.');
      } finally {
        setLoadingDrive(false);
        setLoadingMore(false);
      }
    },
    [vaultUnlocked, driveConnected, currentFolderId, activeSearchQuery, mimeFilter, orderBy]
  );

  useEffect(() => {
    if (vaultUnlocked && driveConnected) {
      loadDriveDirectory();
    }
  }, [vaultUnlocked, driveConnected, loadDriveDirectory]);

  useEffect(() => {
    if (!vaultUnlocked || !driveConnected) return;
    fetchDriveAbout()
      .then((q) => setQuota(q))
      .catch(() => {});
    fetchSharedDrives()
      .then((d) => setSharedDrives(d))
      .catch(() => {});
  }, [vaultUnlocked, driveConnected]);

  const r2ManifestsByFileId = useMemo(() => {
    const map: Record<string, R2ManifestRecord> = {};
    for (const m of r2Manifests) {
      map[m.fileId] = m;
    }
    return map;
  }, [r2Manifests]);

  const handleSelectFolder = (folderId: string, folderName: string, resetTrail?: boolean) => {
    setActiveSearchQuery('');
    setSearchQuery('');
    if (resetTrail) {
      setBreadcrumbs([{ id: folderId, name: folderName }]);
    } else {
      setBreadcrumbs((prev) => [...prev, { id: folderId, name: folderName }]);
    }
  };

  const handleNavigateBreadcrumb = (idx: number) => {
    setActiveSearchQuery('');
    setSearchQuery('');
    setBreadcrumbs((prev) => prev.slice(0, idx + 1));
  };

  const handleSelectMedia = (item: DriveVaultItem) => {
    setSelectedItem(item);
    const metaSec = item.videoMediaMetadata?.durationMillis
      ? Number(item.videoMediaMetadata.durationMillis) / 1000
      : 0;
    setInPointSec(0);
    setOutPointSec(metaSec);
    setMarkers([]);
    if (activeTab === 'explorer') {
      setActiveTab('deck');
    }
  };

  const handlePromoteToR2 = async (item: DriveVaultItem) => {
    setPromotingFileId(item.id);
    setBannerNotice(null);
    try {
      const res = await promoteDriveAssetToR2({
        item,
        inPointSec: selectedItem?.id === item.id ? inPointSec : undefined,
        outPointSec: selectedItem?.id === item.id ? outPointSec : undefined,
      });
      setR2Manifests((prev) => [
        res.manifest,
        ...prev.filter((x) => x.fileId !== res.manifest.fileId),
      ]);
      setBannerNotice(
        res.truncatedToEdgeCap
          ? `Promoted first 120 MB edge preview of ${item.name} to xvideos-r2 (${res.manifest.r2Url}).`
          : `Promoted ${item.name} to xvideos-r2 hot cache (${res.manifest.r2Url}).`
      );
    } catch (err: unknown) {
      setBannerNotice(err instanceof Error ? err.message : 'R2 promotion failed.');
    } finally {
      setPromotingFileId(null);
    }
  };

  const handleEvictR2 = async (fileId: string) => {
    try {
      await evictR2Manifest(fileId);
      setR2Manifests((prev) => prev.filter((x) => x.fileId !== fileId));
      setBannerNotice('Removed asset from R2 hot cache. Google Drive master untouched.');
    } catch (err: unknown) {
      setBannerNotice(err instanceof Error ? err.message : 'Unable to evict R2 entry.');
    }
  };

  const handlePlayManifest = (manifest: R2ManifestRecord) => {
    const stubItem: DriveVaultItem = {
      id: manifest.fileId,
      name: manifest.fileName,
      mimeType: manifest.mimeType,
      size: manifest.bytes,
      modifiedTime: manifest.updatedAt,
      parents: [],
      isFolder: false,
      isVideo: true,
      isImage: false,
      isAudio: false,
      videoMediaMetadata: {
        width: manifest.width,
        height: manifest.height,
        durationMillis: manifest.durationSec ? String(Math.round(manifest.durationSec * 1000)) : undefined,
      },
    };
    setSelectedItem(stubItem);
    setInPointSec(manifest.inPointSec || 0);
    setOutPointSec(manifest.outPointSec || manifest.durationSec || 0);
    setActiveTab('deck');
  };

  const handleSubdomainChange = (next: SubdomainMode) => {
    if (next === 'admin' && onReturnToAdmin) {
      onReturnToAdmin();
      return;
    }
    setSubdomainMode(next);
    setActiveTab(defaultTabForSubdomain(next));
    if (onSwitchSubdomain) {
      onSwitchSubdomain(next);
    }
  };

  const handleLockVault = async () => {
    await lockMediaVault();
    await disconnectGoogleDrive().catch(() => {});
    clearDriveFolderCache();
    setVaultUnlocked(false);
    setDriveConnected(false);
    setAllowOfflineBridge(false);
    setItems([]);
    setSelectedItem(null);
    const nextStatus = await fetchVaultAuthStatus().catch(() => null);
    if (nextStatus) setAuthStatus(nextStatus);
  };

  const handleConnectDriveNow = async () => {
    try {
      const res = await signInGoogleDrive();
      setUserEmail(res.user.email || null);
      setDriveConnected(true);
    } catch (err: unknown) {
      setDriveError(err instanceof Error ? err.message : 'Google Drive sign-in cancelled.');
    }
  };

  const showGate = !vaultUnlocked || (!driveConnected && !allowOfflineBridge);

  return (
    <div className={`${mode === 'subdomain' ? 'hh-platform-shell min-h-screen' : ''} bg-[#09090B] text-zinc-100 flex flex-col`}>
      {/* 3-Zone Top Bar Contract */}
      <header className="h-14 px-6 border-b border-white/[0.09] bg-[#0B0B0F] flex items-center justify-between gap-8 shrink-0">
        {/* Zone 1: Single-line Brand Wordmark */}
        <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
          Hands &amp; Head Vault
        </span>

        {/* Zone 2: 4-5 Concise Nav Links */}
        <nav className="hidden md:flex items-center gap-6 text-xs font-medium">
          {[
            { id: 'command' as VaultViewTab, label: 'Command' },
            { id: 'explorer' as VaultViewTab, label: 'Vault Explorer' },
            { id: 'deck' as VaultViewTab, label: 'Screening Deck' },
            { id: 'r2' as VaultViewTab, label: 'R2 Edge' },
            { id: 'bridge' as VaultViewTab, label: 'HANDFILM Bridge' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`py-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                activeTab === tab.id
                  ? 'text-white border-b border-rose-500'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="shrink-0">
          {vaultUnlocked ? (
            <button
              type="button"
              onClick={handleLockVault}
              className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Lock Vault</span>
            </button>
          ) : onReturnToAdmin ? (
            <button
              type="button"
              onClick={onReturnToAdmin}
              className="px-4 py-2 text-xs font-semibold text-zinc-950 bg-zinc-100 hover:bg-white cursor-pointer whitespace-nowrap shrink-0"
            >
              Admin Cockpit
            </button>
          ) : (
            <span className="text-xs font-mono text-zinc-500 whitespace-nowrap shrink-0">
              Locked
            </span>
          )}
        </div>
      </header>

      {/* Functional Subdomain & Quota Toolbar */}
      <div className="px-6 py-2.5 border-b border-white/[0.08] bg-[#0D0D12] flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(SUBDOMAIN_ROUTES) as SubdomainMode[]).map((subKey) => {
            const meta = SUBDOMAIN_ROUTES[subKey];
            const active = subdomainMode === subKey;
            return (
              <button
                key={subKey}
                type="button"
                onClick={() => handleSubdomainChange(subKey)}
                className={`px-2.5 py-1 text-[11px] font-mono cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-white/[0.1] text-white border border-white/[0.2]'
                    : 'text-zinc-400 hover:text-zinc-100 border border-transparent hover:border-white/[0.1]'
                }`}
              >
                {meta.host}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-4 text-xs font-mono text-zinc-400 tabular-nums">
          {quota ? (
            <div className="flex items-center gap-2">
              <HardDrive className="w-3.5 h-3.5 text-rose-400" />
              <span>
                {formatBytesCompact(quota.usageBytes)} / {quota.limitBytes > 0 ? formatBytesCompact(quota.limitBytes) : 'Unlimited'}
              </span>
              {quota.userEmail && (
                <>
                  <span>·</span>
                  <span className="text-zinc-300">{quota.userEmail}</span>
                </>
              )}
            </div>
          ) : (
            <span>{SUBDOMAIN_ROUTES[subdomainMode].accessPolicy}</span>
          )}
        </div>
      </div>

      {bannerNotice && (
        <div className="mx-6 mt-4 p-3 border border-emerald-500/40 bg-emerald-950/20 flex items-center justify-between gap-4 text-xs font-mono text-emerald-200">
          <span>{bannerNotice}</span>
          <button
            type="button"
            onClick={() => setBannerNotice(null)}
            className="text-emerald-300 hover:text-white cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 p-6 max-w-[1440px] w-full mx-auto space-y-6">
        {showGate ? (
          <VaultLockGate
            subdomainMode={subdomainMode}
            authStatus={authStatus}
            vaultUnlocked={vaultUnlocked}
            driveConnected={driveConnected}
            userEmail={userEmail}
            onVaultUnlocked={() => {
              setVaultUnlocked(true);
              fetchVaultAuthStatus().then(setAuthStatus).catch(() => {});
            }}
            onDriveConnected={(email) => {
              setUserEmail(email || null);
              setDriveConnected(true);
            }}
            onEnterOfflineBridge={() => {
              setAllowOfflineBridge(true);
              if (activeTab === 'explorer' || activeTab === 'command') {
                setActiveTab('r2');
              }
            }}
            onReturnAdmin={onReturnToAdmin}
          />
        ) : (
          <>
            {activeTab === 'command' && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <div className="xl:col-span-7 min-w-0">
                  <DriveVaultExplorer
                    items={items}
                    sharedDrives={sharedDrives}
                    breadcrumbs={breadcrumbs}
                    nextPageToken={nextPageToken}
                    loading={loadingDrive}
                    loadingMore={loadingMore}
                    error={driveError}
                    fromCache={driveFromCache}
                    driveConnected={driveConnected}
                    selectedFileId={selectedItem?.id}
                    r2ManifestsByFileId={r2ManifestsByFileId}
                    promotingFileId={promotingFileId}
                    searchQuery={searchQuery}
                    mimeFilter={mimeFilter}
                    minSizeMb={minSizeMb}
                    orderBy={orderBy}
                    onConnectDrive={handleConnectDriveNow}
                    onSelectFolder={handleSelectFolder}
                    onNavigateBreadcrumb={handleNavigateBreadcrumb}
                    onSearchChange={setSearchQuery}
                    onSearchSubmit={() => setActiveSearchQuery(searchQuery.trim())}
                    onMimeFilterChange={setMimeFilter}
                    onMinSizeChange={setMinSizeMb}
                    onOrderByChange={setOrderBy}
                    onRefresh={() => {
                      clearDriveFolderCache();
                      loadDriveDirectory({ bypassCache: true });
                    }}
                    onLoadMore={() => {
                      if (nextPageToken) {
                        loadDriveDirectory({ pageToken: nextPageToken, append: true });
                      }
                    }}
                    onSelectMedia={handleSelectMedia}
                    onPromoteToR2={handlePromoteToR2}
                    onSendToBridge={(item) => {
                      handleSelectMedia(item);
                      setActiveTab('bridge');
                    }}
                  />
                </div>
                <div className="xl:col-span-5 min-w-0">
                  <ScreeningDeck
                    selectedItem={selectedItem}
                    r2Manifest={selectedItem ? r2ManifestsByFileId[selectedItem.id] : null}
                    promoting={Boolean(selectedItem && promotingFileId === selectedItem.id)}
                    inPointSec={inPointSec}
                    outPointSec={outPointSec}
                    markers={markers}
                    onChangeRange={(inS, outS) => {
                      setInPointSec(inS);
                      setOutPointSec(outS);
                    }}
                    onAddMarker={(mk) => setMarkers((prev) => [...prev, mk])}
                    onRemoveMarker={(id) => setMarkers((prev) => prev.filter((m) => m.id !== id))}
                    onPromoteToR2={handlePromoteToR2}
                    onOpenBridge={(_dur, url) => {
                      setActiveStreamUrl(url);
                      setActiveTab('bridge');
                    }}
                  />
                </div>
              </div>
            )}

            {activeTab === 'explorer' && (
              <DriveVaultExplorer
                items={items}
                sharedDrives={sharedDrives}
                breadcrumbs={breadcrumbs}
                nextPageToken={nextPageToken}
                loading={loadingDrive}
                loadingMore={loadingMore}
                error={driveError}
                fromCache={driveFromCache}
                driveConnected={driveConnected}
                selectedFileId={selectedItem?.id}
                r2ManifestsByFileId={r2ManifestsByFileId}
                promotingFileId={promotingFileId}
                searchQuery={searchQuery}
                mimeFilter={mimeFilter}
                minSizeMb={minSizeMb}
                orderBy={orderBy}
                onConnectDrive={handleConnectDriveNow}
                onSelectFolder={handleSelectFolder}
                onNavigateBreadcrumb={handleNavigateBreadcrumb}
                onSearchChange={setSearchQuery}
                onSearchSubmit={() => setActiveSearchQuery(searchQuery.trim())}
                onMimeFilterChange={setMimeFilter}
                onMinSizeChange={setMinSizeMb}
                onOrderByChange={setOrderBy}
                onRefresh={() => {
                  clearDriveFolderCache();
                  loadDriveDirectory({ bypassCache: true });
                }}
                onLoadMore={() => {
                  if (nextPageToken) {
                    loadDriveDirectory({ pageToken: nextPageToken, append: true });
                  }
                }}
                onSelectMedia={handleSelectMedia}
                onPromoteToR2={handlePromoteToR2}
                onSendToBridge={(item) => {
                  handleSelectMedia(item);
                  setActiveTab('bridge');
                }}
              />
            )}

            {activeTab === 'deck' && (
              <ScreeningDeck
                selectedItem={selectedItem}
                r2Manifest={selectedItem ? r2ManifestsByFileId[selectedItem.id] : null}
                promoting={Boolean(selectedItem && promotingFileId === selectedItem.id)}
                inPointSec={inPointSec}
                outPointSec={outPointSec}
                markers={markers}
                onChangeRange={(inS, outS) => {
                  setInPointSec(inS);
                  setOutPointSec(outS);
                }}
                onAddMarker={(mk) => setMarkers((prev) => [...prev, mk])}
                onRemoveMarker={(id) => setMarkers((prev) => prev.filter((m) => m.id !== id))}
                onPromoteToR2={handlePromoteToR2}
                onOpenBridge={(_dur, url) => {
                  setActiveStreamUrl(url);
                  setActiveTab('bridge');
                }}
                onBrowseVault={() => setActiveTab('explorer')}
              />
            )}

            {activeTab === 'r2' && (
              <R2EdgeManifestPanel
                r2PublicBase={r2PublicBase}
                r2Configured={r2Configured}
                manifests={r2Manifests}
                activeSubdomain={subdomainMode}
                onSwitchSubdomain={handleSubdomainChange}
                onPlayManifest={handlePlayManifest}
                onEvictManifest={handleEvictR2}
              />
            )}

            {activeTab === 'bridge' && (
              <HandfilmBridgePanel
                selectedItem={selectedItem}
                r2Manifest={selectedItem ? r2ManifestsByFileId[selectedItem.id] : null}
                streamUrl={activeStreamUrl}
                inPointSec={inPointSec}
                outPointSec={outPointSec}
                durationSec={
                  selectedItem?.videoMediaMetadata?.durationMillis
                    ? Number(selectedItem.videoMediaMetadata.durationMillis) / 1000
                    : outPointSec
                }
                markers={markers}
                handoffs={handoffs}
                initialTargetModule={hydratedTargetModule}
                onHandoffDispatched={(handoff) =>
                  setHandoffs((prev) => [
                    handoff,
                    ...prev.filter((x) => x.handoffId !== handoff.handoffId),
                  ])
                }
              />
            )}
          </>
        )}
      </div>
    </div>
  );
};
