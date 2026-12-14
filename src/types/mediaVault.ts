export type SubdomainMode =
  | 'admin'
  | 'xvideos'
  | 'vault'
  | 'stream'
  | 'r2'
  | 'bridge';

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
