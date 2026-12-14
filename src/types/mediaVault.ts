export type SubdomainMode =
  | 'admin'
  | 'xvideos'
  | 'vault'
  | 'stream'
  | 'r2'
  | 'bridge'
  | 'deeper'
  | 'lab';

export type HandfilmTargetModule = 'Storyboard' | 'Cue' | 'gapcut' | 'gapshot';

export interface SubdomainRouteMeta {
  mode: SubdomainMode;
  host: string;
  label: string;
  sectionTitle: string;
  description: string;
  accessPolicy: string;
}

export interface VaultAuthStatus {
  ok: boolean;
  configuredViaEnv: boolean;
  claimed: boolean;
  requiresFirstRunClaim: boolean;
  authenticated: boolean;
  expiresAt?: string | null;
}

export interface DriveVideoMetadata {
  width?: number;
  height?: number;
  durationMillis?: string | number;
}

export interface DriveVaultItem {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  modifiedTime: string;
  parents: string[];
  thumbnailLink?: string;
  iconLink?: string;
  webViewLink?: string;
  isFolder: boolean;
  isVideo: boolean;
  isImage: boolean;
  isAudio: boolean;
  videoMediaMetadata?: DriveVideoMetadata;
  shortcutDetails?: {
    targetId?: string;
    targetMimeType?: string;
  };
}

export interface DriveQuotaSummary {
  limitBytes: number;
  usageBytes: number;
  usageInDriveBytes: number;
  usageInDriveTrashBytes: number;
  userEmail: string;
  displayName: string;
  photoLink?: string;
}

export interface SharedDriveEntry {
  id: string;
  name: string;
}

export type R2CacheStatus = 'drive_only' | 'staging' | 'r2_hot';

export interface R2ManifestRecord {
  fileId: string;
  fileName: string;
  mimeType: string;
  bytes: number;
  cachedBytes: number;
  r2Key: string;
  r2Url: string;
  localMirrorPath?: string;
  status: R2CacheStatus;
  sha256: string;
  durationSec?: number;
  width?: number;
  height?: number;
  inPointSec?: number;
  outPointSec?: number;
  updatedAt: string;
}

export interface HandfilmMarker {
  id: string;
  timeSec: number;
  label: string;
  note?: string;
}

export interface HandfilmImportPayload {
  protocol: 'HANDFILM_IMPORT_V1';
  handoffId: string;
  targetModule: HandfilmTargetModule;
  source: {
    origin: 'drive_range' | 'r2_hot';
    driveFileId: string;
    r2Key?: string;
    r2Url?: string;
    streamUrl: string;
  };
  media: {
    title: string;
    mimeType: string;
    bytes: number;
    width?: number;
    height?: number;
    durationSec?: number;
  };
  clipRange: {
    inSec: number;
    outSec: number;
    durationSec: number;
    markers: HandfilmMarker[];
  };
  deepLinkUrl?: string;
  issuedAt: string;
}

export const PRIMARY_DRIVE_ACCOUNT = 'handfilm.ai@gmail.com' as const;
export const PRIMARY_DRIVE_ID = 'DRV_HANDFILM_AI_MAIN' as const;

export type MonetizePipelineStage =
  | 'Raw in 5TB Drive'
  | 'Harvested Clip'
  | 'In HANDFILM Edit'
  | 'Monetize-Ready / Pitched / Published';

export type MonetizeTag =
  | 'B2B Showcase'
  | 'Promo/Ad Clip'
  | 'Client/Partner Asset'
  | 'HANDFILM Edit'
  | 'Paid/Exclusive Vault';

export type DriveAdapterSource = 'sample' | 'drive_oauth' | 'apps_script';

export interface LinkedDriveAccount {
  driveId: string;
  driveAccount: string;
  label: string;
  folderId: string;
  quotaLabel: string;
  isPrimary?: boolean;
  adapterSource: DriveAdapterSource;
  endpointUrl?: string;
}

export interface DopamineVaultAsset {
  fileId: string;
  fileName: string;
  mimeType: string;
  mediaKind?: 'video' | 'image';
  thumbnailUrl?: string;
  sizeBytes: number;
  durationSec: number;
  width?: number;
  height?: number;
  driveId: string;
  driveAccount: string;
  folderPath: string;
  streamUrl: string;
  fallbackDriveUrl: string;
  modifiedAt: string;
  stage: MonetizePipelineStage;
  tags: MonetizeTag[];
  targetOfferOrProject: string;
  revenueNote: string;
  startSec: number;
  endSec: number;
  clipLabel: string;
  harvestedAt?: string;
  recoveredFromRetry?: boolean;
}

export interface EngineHealthStatus {
  mode: SubdomainMode;
  host: string;
  status: 'online' | 'fallback' | 'degraded' | 'checking';
  httpStatus?: number;
  latencyMs: number | null;
  acceptRanges?: boolean;
  frameBlocked?: boolean;
  checkedAt?: string;
}

export type SyncLogStatus = 'OK' | 'ERROR' | 'RETRY';

export interface SyncLogEntry {
  id: string;
  timestamp: string;
  driveAccount: string;
  driveId: string;
  action: string;
  status: SyncLogStatus;
  fileName: string;
  sizeMB: number;
  durationMs: number;
  note: string;
  attempt?: number;
  fileId?: string;
}

export interface FailedRetryQueueItem {
  id: string;
  fileId: string;
  fileName: string;
  driveId: string;
  driveAccount: string;
  sizeMB: number;
  attempts: number;
  maxAttempts: number;
  nextRetryAtMs: number;
  lastError: string;
  status: 'WAITING_BACKOFF' | 'FAILED';
}

export interface DopamineSessionMetrics {
  streakCount: number;
  momentumXp: number;
  harvestedCount: number;
  taggedCount: number;
  recoveredAssetsCount: number;
  handoffsDispatchedCount: number;
  lastActionLabel: string;
}

export interface DopamineHandfilmPayload {
  handoffVersion: '1.0';
  handoffId: string;
  createdAt: string;
  targetModule: HandfilmTargetModule;
  source: {
    driveAccount: string;
    driveId: string;
    fileId: string;
    fileName: string;
    streamUrl: string;
    fallbackDriveUrl: string;
    sizeBytes: number;
  };
  clip: {
    startSec: number;
    endSec: number;
    durationSec: number;
    label: string;
  };
  monetize: {
    stage: MonetizePipelineStage;
    tags: MonetizeTag[];
    targetOfferOrProject: string;
    revenueNote: string;
  };
}

export type DriveAccountConnectionMode = 'apps_script' | 'oauth_client';

export interface DriveAccountEntry {
  id: string;
  email: string;
  label: string;
  mode: DriveAccountConnectionMode;
  endpointUrl?: string;
  rootFolderId: string;
  oauthClientId?: string;
  isPrimary?: boolean;
  createdAt: string;
}

export interface DriveAccountRuntimeStatus {
  status: 'idle' | 'syncing' | 'connected' | 'auth_needed' | 'error';
  itemCount?: number;
  latencyMs?: number;
  lastSyncAt?: string;
  error?: string;
}

export interface VaultClipMetaDelta {
  fileId: string;
  startSec: number;
  endSec: number;
  tags: MonetizeTag[];
  targetOfferOrProject?: string;
  clipLabel?: string;
  updatedAt: string;
}

