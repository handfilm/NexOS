import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import {
  createHash,
  createHmac,
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto';
import { z } from 'zod';

export const mediaVaultRouter = express.Router();

const DATA_ROOT = path.resolve(process.cwd(), 'data', 'media-vault');
const AUTH_STORE_FILE = path.resolve(DATA_ROOT, 'vault-auth.json');
const MANIFESTS_FILE = path.resolve(DATA_ROOT, 'r2-manifests.json');
const HANDOFFS_FILE = path.resolve(DATA_ROOT, 'handfilm-handoffs.json');
const R2_MIRROR_VIDEO_DIR = path.resolve(process.cwd(), 'data', 'r2-mirror', 'xvideos-r2');

const DRIVE_ID_RE = /^(?:root|sharedWithMe|[a-zA-Z0-9_-]{8,128})$/;
const STRICT_FILE_ID_RE = /^[a-zA-Z0-9_-]{8,128}$/;
const SAFE_R2_KEY_RE = /^[a-zA-Z0-9._/-]{3,220}$/;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const TICKET_TTL_MS = 15 * 60 * 1000;
const MAX_R2_MIRROR_PROMOTE_BYTES = 120 * 1024 * 1024; // 120 MB direct edge mirror cap per single-request promotion

const SESSION_SECRET_FILE = path.resolve(DATA_ROOT, 'session-secret.key');

function loadOrCreateSessionSigningSecret(): string {
  const fromEnv = (process.env['VAULT_SESSION_SECRET'] || '').trim();
  if (fromEnv) return fromEnv;
  try {
    fs.mkdirSync(DATA_ROOT, { recursive: true });
    if (fs.existsSync(SESSION_SECRET_FILE)) {
      const existing = fs.readFileSync(SESSION_SECRET_FILE, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = randomBytes(32).toString('hex');
    fs.writeFileSync(SESSION_SECRET_FILE, generated, { encoding: 'utf8', mode: 0o600 });
    return generated;
  } catch {
    return randomBytes(32).toString('hex');
  }
}

const SESSION_SIGNING_SECRET = loadOrCreateSessionSigningSecret();

interface ClaimedAuthRecord {
  salt: string;
  hashHex: string;
  claimedAt: string;
}

interface StreamTicketEntry {
  ticketId: string;
  sessionId: string;
  fileId: string;
  r2Key?: string;
  driveAccessToken?: string;
  expiresAtMs: number;
}

interface VaultSessionInfo {
  sessionId: string;
  expiresAtMs: number;
}

interface VaultReq {
  headers: Record<string, string | string[] | undefined>;
  query: Record<string, unknown>;
  params: Record<string, string>;
  body?: Record<string, unknown>;
  vaultSession?: VaultSessionInfo;
  on?: (event: string, listener: () => void) => void;
}

interface VaultRes {
  status: (code: number) => VaultRes;
  json: (data: unknown) => VaultRes;
  send: (data: unknown) => VaultRes;
  setHeader: (name: string, value: string | number) => void;
  end: () => void;
  destroyed?: boolean;
  headersSent?: boolean;
}

type VaultNext = () => void;

interface R2ManifestEntry {
  fileId: string;
  fileName: string;
  mimeType: string;
  bytes: number;
  cachedBytes: number;
  r2Key: string;
  r2Url: string;
  localMirrorPath?: string;
  status: 'drive_only' | 'staging' | 'r2_hot';
  sha256: string;
  durationSec?: number;
  width?: number;
  height?: number;
  inPointSec?: number;
  outPointSec?: number;
  updatedAt: string;
}

const revokedSessionIds = new Set<string>();
const streamTickets = new Map<string, StreamTicketEntry>();

function ensureVaultDirs() {
  fs.mkdirSync(DATA_ROOT, { recursive: true });
  fs.mkdirSync(R2_MIRROR_VIDEO_DIR, { recursive: true });
}

function readJsonSafe<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonSafe(filePath: string, payload: unknown, mode?: number) {
  ensureVaultDirs();
  const tempPath = `${filePath}.${randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(payload, null, 2), { encoding: 'utf8', mode: mode ?? 0o644 });
  fs.renameSync(tempPath, filePath);
}

function constantTimeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function getConfiguredEnvPasscode(): string {
  return (
    (process.env['VAULT_PASSCODE'] || '').trim() ||
    (process.env['NEXOS_BACKUP_TOKEN'] || '').trim()
  );
}

function readClaimedAuth(): ClaimedAuthRecord | null {
  const parsed = readJsonSafe<ClaimedAuthRecord | null>(AUTH_STORE_FILE, null);
  if (parsed && typeof parsed.salt === 'string' && typeof parsed.hashHex === 'string') {
    return parsed;
  }
  return null;
}

function issueVaultBearerToken(): { token: string; sessionId: string; expiresAt: string } {
  const sessionId = randomUUID();
  const expiresAtMs = Date.now() + SESSION_TTL_MS;
  const payloadB64 = Buffer.from(
    JSON.stringify({ sid: sessionId, exp: expiresAtMs }),
    'utf8'
  ).toString('base64url');
  const sig = createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(payloadB64)
    .digest('hex');
  return {
    token: `${payloadB64}.${sig}`,
    sessionId,
    expiresAt: new Date(expiresAtMs).toISOString(),
  };
}

function verifyVaultBearerToken(req: VaultReq): {
  ok: boolean;
  session?: VaultSessionInfo;
  status?: number;
  error?: string;
} {
  const authHeader = String(req.headers.authorization || '');
  if (!authHeader.startsWith('Bearer ')) {
    return { ok: false, status: 401, error: 'Missing Authorization: Bearer vault session token.' };
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) {
    return { ok: false, status: 401, error: 'Malformed vault session token.' };
  }
  const payloadB64 = token.slice(0, dotIdx);
  const sigHex = token.slice(dotIdx + 1);
  const expectedSig = createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(payloadB64)
    .digest('hex');

  if (!constantTimeEqualStr(sigHex, expectedSig)) {
    return { ok: false, status: 401, error: 'Invalid vault session signature.' };
  }

  try {
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      sid?: string;
      exp?: number;
    };
    if (!decoded.sid || !decoded.exp || Date.now() > decoded.exp) {
      return { ok: false, status: 401, error: 'Vault session expired. Re-enter passphrase.' };
    }
    if (revokedSessionIds.has(decoded.sid)) {
      return { ok: false, status: 401, error: 'Vault session locked.' };
    }
    return {
      ok: true,
      session: {
        sessionId: decoded.sid,
        expiresAtMs: decoded.exp,
      },
    };
  } catch {
    return { ok: false, status: 401, error: 'Unable to parse vault session.' };
  }
}

function pruneExpiredTickets() {
  const now = Date.now();
  for (const [k, entry] of streamTickets.entries()) {
    if (entry.expiresAtMs <= now || revokedSessionIds.has(entry.sessionId)) {
      streamTickets.delete(k);
    }
  }
}

function requireVaultSession(req: VaultReq, res: VaultRes, next: VaultNext) {
  const verified = verifyVaultBearerToken(req);
  if (!verified.ok || !verified.session) {
    return res.status(verified.status || 401).json({ ok: false, error: verified.error || 'Unauthorized.' });
  }
  req.vaultSession = verified.session;
  next();
}

function getDriveAccessTokenFromReq(req: VaultReq): string {
  const raw = String(req.headers['x-drive-access-token'] || '').trim();
  return raw;
}

function resolveR2MirrorFile(r2Key: string): string | null {
  const cleanKey = String(r2Key || '').replace(/^\/+/, '');
  if (!SAFE_R2_KEY_RE.test(cleanKey) || cleanKey.includes('..')) {
    return null;
  }
  const resolved = path.resolve(R2_MIRROR_VIDEO_DIR, cleanKey);
  if (!resolved.startsWith(R2_MIRROR_VIDEO_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

function buildCanonicalR2Url(r2Key: string): string {
  const configuredBase = (process.env['CLOUDFLARE_R2_PUBLIC_BASE'] || '').trim().replace(/\/+$/, '');
  const cleanKey = r2Key.replace(/^\/+/, '');
  if (configuredBase) {
    return `${configuredBase}/${cleanKey}`;
  }
  return `https://xvideos-r2.handsandhead.com/${cleanKey}`;
}

function readManifestsMap(): Record<string, R2ManifestEntry> {
  return readJsonSafe<Record<string, R2ManifestEntry>>(MANIFESTS_FILE, {});
}

function writeManifestsMap(map: Record<string, R2ManifestEntry>) {
  writeJsonSafe(MANIFESTS_FILE, map);
}

// ── 1. SERVER-VERIFIED VAULT PASSPHRASE GATE ──

mediaVaultRouter.get('/auth/status', (req: VaultReq, res: VaultRes) => {
  const envPass = getConfiguredEnvPasscode();
  const claimed = readClaimedAuth();
  const verified = verifyVaultBearerToken(req);

  res.json({
    ok: true,
    configuredViaEnv: Boolean(envPass),
    claimed: Boolean(claimed || envPass),
    requiresFirstRunClaim: !claimed && !envPass,
    authenticated: verified.ok,
    expiresAt: verified.ok ? new Date(verified.session.expiresAtMs).toISOString() : null,
  });
});

mediaVaultRouter.post('/auth/claim', (req: VaultReq, res: VaultRes) => {
  const passphrase = String(req.body?.passphrase || '').trim();
  const requestedMode = String(req.body?.mode || 'auto').trim();
  if (passphrase.length < 6 || passphrase.length > 128) {
    return res.status(400).json({ ok: false, error: 'Passphrase must be 6–128 characters.' });
  }

  const envPass = getConfiguredEnvPasscode();
  const existingClaim = readClaimedAuth();

  if (existingClaim && requestedMode !== 'reset') {
    const candidateHex = scryptSync(passphrase, existingClaim.salt, 32).toString('hex');
    const matchesClaim = constantTimeEqualStr(candidateHex, existingClaim.hashHex);
    const matchesEnvMaster = Boolean(envPass && constantTimeEqualStr(passphrase, envPass));
    if (!matchesClaim && !matchesEnvMaster) {
      return res.status(401).json({ ok: false, error: 'Incorrect Vault Passphrase.' });
    }
    const issued = issueVaultBearerToken();
    return res.json({ ok: true, mode: 'verified', token: issued.token, expiresAt: issued.expiresAt });
  }

  if (!existingClaim && (!envPass || requestedMode === 'claim' || requestedMode === 'set')) {
    const salt = randomBytes(16).toString('hex');
    const hashHex = scryptSync(passphrase, salt, 32).toString('hex');
    writeJsonSafe(
      AUTH_STORE_FILE,
      { salt, hashHex, claimedAt: new Date().toISOString() },
      0o600
    );
    const issued = issueVaultBearerToken();
    return res.json({ ok: true, mode: 'claimed', token: issued.token, expiresAt: issued.expiresAt });
  }

  if (envPass && constantTimeEqualStr(passphrase, envPass)) {
    const issued = issueVaultBearerToken();
    return res.json({ ok: true, mode: 'env-passcode', token: issued.token, expiresAt: issued.expiresAt });
  }

  return res.status(401).json({ ok: false, error: 'Incorrect Vault Passphrase.' });
});

mediaVaultRouter.post('/auth/reset', (req: VaultReq, res: VaultRes) => {
  const passphrase = String(req.body?.passphrase || '').trim();
  if (passphrase.length < 6 || passphrase.length > 128) {
    return res.status(400).json({ ok: false, error: 'New passphrase must be 6–128 characters.' });
  }

  const salt = randomBytes(16).toString('hex');
  const hashHex = scryptSync(passphrase, salt, 32).toString('hex');
  writeJsonSafe(
    AUTH_STORE_FILE,
    { salt, hashHex, claimedAt: new Date().toISOString() },
    0o600
  );
  const issued = issueVaultBearerToken();
  return res.json({ ok: true, mode: 'reset', token: issued.token, expiresAt: issued.expiresAt });
});

mediaVaultRouter.post('/auth/logout', (req: VaultReq, res: VaultRes) => {
  const verified = verifyVaultBearerToken(req);
  if (verified.ok) {
    revokedSessionIds.add(verified.session.sessionId);
    for (const [ticketId, entry] of streamTickets.entries()) {
      if (entry.sessionId === verified.session.sessionId) {
        streamTickets.delete(ticketId);
      }
    }
  }
  res.json({ ok: true, locked: true });
});

mediaVaultRouter.post('/auth/stream-ticket', requireVaultSession, (req: VaultReq, res: VaultRes) => {
  pruneExpiredTickets();
  const fileId = String(req.body?.fileId || '').trim();
  const r2Key = req.body?.r2Key ? String(req.body.r2Key).trim() : undefined;
  if (!STRICT_FILE_ID_RE.test(fileId)) {
    return res.status(400).json({ ok: false, error: 'Invalid Google Drive file ID.' });
  }
  if (r2Key && (!SAFE_R2_KEY_RE.test(r2Key) || r2Key.includes('..'))) {
    return res.status(400).json({ ok: false, error: 'Invalid R2 object key.' });
  }

  const driveAccessToken = getDriveAccessTokenFromReq(req);
  const ticketId = randomBytes(24).toString('base64url');
  const expiresAtMs = Date.now() + TICKET_TTL_MS;

  streamTickets.set(ticketId, {
    ticketId,
    sessionId: req.vaultSession!.sessionId,
    fileId,
    r2Key,
    driveAccessToken: driveAccessToken || undefined,
    expiresAtMs,
  });

  res.json({
    ok: true,
    ticket: ticketId,
    expiresAt: new Date(expiresAtMs).toISOString(),
    streamUrl: `/api/media-vault/stream/${encodeURIComponent(fileId)}?ticket=${encodeURIComponent(ticketId)}`,
    thumbnailUrl: `/api/media-vault/drive/thumbnail/${encodeURIComponent(fileId)}?ticket=${encodeURIComponent(ticketId)}`,
  });
});

mediaVaultRouter.post('/auth/browse-ticket', requireVaultSession, (req: VaultReq, res: VaultRes) => {
  pruneExpiredTickets();
  const driveAccessToken = getDriveAccessTokenFromReq(req);
  const ticketId = randomBytes(24).toString('base64url');
  const expiresAtMs = Date.now() + TICKET_TTL_MS;

  streamTickets.set(ticketId, {
    ticketId,
    sessionId: req.vaultSession!.sessionId,
    fileId: '*',
    driveAccessToken: driveAccessToken || undefined,
    expiresAtMs,
  });

  res.json({
    ok: true,
    ticket: ticketId,
    expiresAt: new Date(expiresAtMs).toISOString(),
  });
});

// ── 2. GOOGLE DRIVE API v3 PAGINATED EXPLORER PROXY ──

mediaVaultRouter.get('/drive/about', requireVaultSession, async (req: VaultReq, res: VaultRes) => {
  const driveToken = getDriveAccessTokenFromReq(req);
  if (!driveToken) {
    return res.status(401).json({ ok: false, error: 'Google Drive sign-in required.' });
  }
  try {
    const driveRes = await fetch(
      'https://www.googleapis.com/drive/v3/about?fields=storageQuota,user',
      {
        headers: { Authorization: `Bearer ${driveToken}` },
        signal: AbortSignal.timeout(10000),
      }
    );
    const data = await driveRes.json();
    if (!driveRes.ok) {
      return res.status(driveRes.status).json({ ok: false, error: data?.error?.message || 'Drive quota lookup failed.' });
    }
    const q = data.storageQuota || {};
    const u = data.user || {};
    res.json({
      ok: true,
      quota: {
        limitBytes: Number(q.limit || 0),
        usageBytes: Number(q.usage || 0),
        usageInDriveBytes: Number(q.usageInDrive || 0),
        usageInDriveTrashBytes: Number(q.usageInDriveTrash || 0),
        userEmail: String(u.emailAddress || ''),
        displayName: String(u.displayName || ''),
        photoLink: u.photoLink || undefined,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Drive about request failed.';
    res.status(502).json({ ok: false, error: msg });
  }
});

mediaVaultRouter.get('/drive/drives', requireVaultSession, async (req: VaultReq, res: VaultRes) => {
  const driveToken = getDriveAccessTokenFromReq(req);
  if (!driveToken) {
    return res.status(401).json({ ok: false, error: 'Google Drive sign-in required.' });
  }
  try {
    const driveRes = await fetch(
      'https://www.googleapis.com/drive/v3/drives?pageSize=50&fields=drives(id,name)',
      {
        headers: { Authorization: `Bearer ${driveToken}` },
        signal: AbortSignal.timeout(10000),
      }
    );
    const data = await driveRes.json();
    if (!driveRes.ok) {
      return res.status(driveRes.status).json({ ok: false, error: data?.error?.message || 'Failed to list Shared Drives.' });
    }
    res.json({ ok: true, drives: Array.isArray(data.drives) ? data.drives : [] });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Shared Drives lookup failed.';
    res.status(502).json({ ok: false, error: msg });
  }
});

mediaVaultRouter.get('/drive/files', requireVaultSession, async (req: VaultReq, res: VaultRes) => {
  const driveToken = getDriveAccessTokenFromReq(req);
  if (!driveToken) {
    return res.status(401).json({ ok: false, error: 'Google Drive sign-in required.' });
  }

  const folderId = String(req.query['folderId'] || 'root').trim();
  const pageToken = String(req.query['pageToken'] || '').trim();
  const search = String(req.query['q'] || '').trim().slice(0, 120);
  const mimeFilter = String(req.query['mimeFilter'] || 'all').trim();
  const orderBy = String(req.query['orderBy'] || 'folder,modifiedTime desc').trim();
  const pageSizeRaw = Number(req.query['pageSize'] || 100);
  const pageSize = Math.min(Math.max(Number.isFinite(pageSizeRaw) ? Math.floor(pageSizeRaw) : 100, 10), 100);

  if (!DRIVE_ID_RE.test(folderId)) {
    return res.status(400).json({ ok: false, error: 'Invalid folderId parameter.' });
  }

  const clauses: string[] = ['trashed = false'];
  if (search) {
    const escaped = search.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    clauses.push(`name contains '${escaped}'`);
  } else if (folderId === 'sharedWithMe') {
    clauses.push('sharedWithMe = true');
  } else {
    clauses.push(`'${folderId}' in parents`);
  }

  if (mimeFilter === 'video') {
    clauses.push(`(mimeType contains 'video/' or mimeType = 'application/vnd.google-apps.folder')`);
  } else if (mimeFilter === 'video_only') {
    clauses.push(`mimeType contains 'video/'`);
  } else if (mimeFilter === 'folder') {
    clauses.push(`mimeType = 'application/vnd.google-apps.folder'`);
  } else if (mimeFilter === 'image') {
    clauses.push(`(mimeType contains 'image/' or mimeType = 'application/vnd.google-apps.folder')`);
  } else if (mimeFilter === 'audio') {
    clauses.push(`(mimeType contains 'audio/' or mimeType = 'application/vnd.google-apps.folder')`);
  }

  const allowedOrders = new Set([
    'folder,modifiedTime desc',
    'folder,name',
    'modifiedTime desc',
    'quotaBytesUsed desc',
    'name',
  ]);
  const safeOrderBy = allowedOrders.has(orderBy) ? orderBy : 'folder,modifiedTime desc';

  const params = new URLSearchParams({
    q: clauses.join(' and '),
    pageSize: String(pageSize),
    orderBy: safeOrderBy,
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
    fields:
      'nextPageToken,files(id,name,mimeType,size,modifiedTime,parents,thumbnailLink,iconLink,webViewLink,videoMediaMetadata,shortcutDetails)',
  });
  if (pageToken) {
    params.set('pageToken', pageToken);
  }

  try {
    const driveRes = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
      headers: { Authorization: `Bearer ${driveToken}` },
      signal: AbortSignal.timeout(15000),
    });
    const data = await driveRes.json();
    if (!driveRes.ok) {
      return res.status(driveRes.status).json({
        ok: false,
        error: data?.error?.message || 'Google Drive file listing failed.',
      });
    }

    const rawFiles = Array.isArray(data.files) ? data.files : [];
    const files = rawFiles.map((f: Record<string, unknown>) => {
      const mime = String(f['mimeType'] || 'application/octet-stream');
      return {
        id: String(f['id'] || ''),
        name: String(f['name'] || 'Untitled'),
        mimeType: mime,
        size: Number(f['size'] || 0),
        modifiedTime: String(f['modifiedTime'] || ''),
        parents: Array.isArray(f['parents']) ? f['parents'] : [],
        thumbnailLink: typeof f['thumbnailLink'] === 'string' ? f['thumbnailLink'] : undefined,
        iconLink: typeof f['iconLink'] === 'string' ? f['iconLink'] : undefined,
        webViewLink: typeof f['webViewLink'] === 'string' ? f['webViewLink'] : undefined,
        isFolder: mime === 'application/vnd.google-apps.folder',
        isVideo: mime.startsWith('video/'),
        isImage: mime.startsWith('image/'),
        isAudio: mime.startsWith('audio/'),
        videoMediaMetadata: f['videoMediaMetadata'] || undefined,
        shortcutDetails: f['shortcutDetails'] || undefined,
      };
    });

    res.json({
      ok: true,
      folderId,
      nextPageToken: typeof data.nextPageToken === 'string' ? data.nextPageToken : null,
      files,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Google Drive query failed.';
    res.status(502).json({ ok: false, error: msg });
  }
});

mediaVaultRouter.get('/drive/thumbnail/:fileId', async (req: VaultReq, res: VaultRes) => {
  pruneExpiredTickets();
  const fileId = String(req.params['fileId'] || '').trim();
  const ticketId = String(req.query['ticket'] || '').trim();
  if (!STRICT_FILE_ID_RE.test(fileId)) {
    return res.status(400).end();
  }
  const ticket = streamTickets.get(ticketId);
  if (
    !ticket ||
    (ticket.fileId !== fileId && ticket.fileId !== '*') ||
    Date.now() > ticket.expiresAtMs ||
    !ticket.driveAccessToken
  ) {
    return res.status(401).end();
  }

  try {
    const metaRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=thumbnailLink,mimeType&supportsAllDrives=true`,
      {
        headers: { Authorization: `Bearer ${ticket.driveAccessToken}` },
        signal: AbortSignal.timeout(8000),
      }
    );
    if (!metaRes.ok) return res.status(404).end();
    const meta = (await metaRes.json()) as { thumbnailLink?: string; mimeType?: string };

    if (meta.thumbnailLink) {
      const highResThumb = meta.thumbnailLink.replace(/=s\d+(-[a-z]+)?$/i, '=s1200');
      const thumbParsed = new URL(highResThumb);
      if (
        thumbParsed.protocol === 'https:' &&
        (thumbParsed.hostname.endsWith('.googleusercontent.com') ||
          thumbParsed.hostname === 'drive.google.com')
      ) {
        const imgRes = await fetch(thumbParsed.toString(), {
          headers: { Authorization: `Bearer ${ticket.driveAccessToken}` },
          signal: AbortSignal.timeout(8000),
        });
        if (imgRes.ok && imgRes.body) {
          res.setHeader('Content-Type', imgRes.headers.get('content-type') || 'image/jpeg');
          res.setHeader('Cache-Control', 'private, max-age=300');
          Readable.fromWeb(imgRes.body as unknown as import('node:stream/web').ReadableStream).pipe(
            res as unknown as NodeJS.WritableStream
          );
          return;
        }
      }
    }

    if (meta.mimeType && meta.mimeType.startsWith('image/')) {
      const rawImgRes = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
        {
          headers: { Authorization: `Bearer ${ticket.driveAccessToken}` },
          signal: AbortSignal.timeout(12000),
        }
      );
      if (rawImgRes.ok && rawImgRes.body) {
        res.setHeader('Content-Type', rawImgRes.headers.get('content-type') || meta.mimeType);
        res.setHeader('Cache-Control', 'private, max-age=300');
        Readable.fromWeb(rawImgRes.body as unknown as import('node:stream/web').ReadableStream).pipe(
          res as unknown as NodeJS.WritableStream
        );
        return;
      }
    }

    return res.status(404).end();
  } catch {
    res.status(404).end();
  }
});

// ── 2B. GOOGLE APPS SCRIPT SERVER PROXY (FOLLOWS 302 + CLEAR DIAGNOSTICS) ──

const APPS_SCRIPT_ALLOWED_HOSTS = new Set([
  'script.google.com',
  'script.googleusercontent.com',
]);

const appsScriptProxySchema = z.object({
  endpointUrl: z.string().min(12).max(1200),
  folderId: z.string().max(160).optional(),
  key: z.string().max(256).optional(),
  pageToken: z.string().max(512).optional(),
  q: z.string().max(120).optional(),
});

function pickArrayProp(obj: Record<string, unknown>, keys: string[]): unknown[] {
  const collected: unknown[] = [];
  for (const k of keys) {
    if (Array.isArray(obj[k])) {
      collected.push(...(obj[k] as unknown[]));
    }
  }
  return collected;
}

function inferMimeFromName(name: string): string {
  const lower = String(name || '').toLowerCase();
  if (/\.(mp4|m4v|mkv|mov|webm|avi|wmv|flv|ts|3gp)$/.test(lower)) return 'video/mp4';
  if (/\.(jpg|jpeg|png|webp|gif|bmp|avif|heic|svg)$/.test(lower)) return 'image/jpeg';
  if (/\.(mp3|wav|aac|m4a|flac|ogg|opus)$/.test(lower)) return 'audio/mpeg';
  return 'application/octet-stream';
}

function normalizeAppsScriptEntry(
  raw: Record<string, unknown>,
  idx: number,
  forceFolder = false
) {
  const id = String(raw.fileId || raw.id || `gas_${idx}`);
  const name = String(raw.fileName || raw.name || raw.title || `Item_${idx + 1}`);
  const rawMime = raw.mimeType || raw.mime || raw.type;
  const mimeType = forceFolder
    ? 'application/vnd.google-apps.folder'
    : typeof rawMime === 'string' && rawMime.includes('/')
      ? rawMime
      : inferMimeFromName(name);
  const isFolder =
    forceFolder ||
    Boolean(raw.isFolder) ||
    raw.type === 'folder' ||
    raw.kind === 'folder' ||
    mimeType === 'application/vnd.google-apps.folder';
  const isVideo =
    !isFolder && (Boolean(raw.isVideo) || raw.kind === 'video' || mimeType.startsWith('video/'));
  const isImage =
    !isFolder && (Boolean(raw.isImage) || raw.kind === 'image' || mimeType.startsWith('image/'));
  const isAudio =
    !isFolder && (Boolean(raw.isAudio) || raw.kind === 'audio' || mimeType.startsWith('audio/'));

  const explicitThumb =
    typeof raw.thumbnailLink === 'string' && raw.thumbnailLink
      ? raw.thumbnailLink
      : typeof raw.thumbnailUrl === 'string' && raw.thumbnailUrl
        ? raw.thumbnailUrl
        : typeof raw.thumbnail === 'string' && raw.thumbnail
          ? raw.thumbnail
          : undefined;

  const fallbackDriveThumb =
    !isFolder && (isVideo || isImage) && id && !id.startsWith('gas_')
      ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w1200`
      : undefined;

  const explicitStream =
    typeof raw.streamUrl === 'string' && raw.streamUrl
      ? raw.streamUrl
      : typeof raw.directUrl === 'string' && raw.directUrl
        ? raw.directUrl
        : typeof raw.downloadUrl === 'string' && raw.downloadUrl
          ? raw.downloadUrl
          : typeof raw.webContentLink === 'string' && raw.webContentLink
            ? raw.webContentLink
            : typeof raw.contentUrl === 'string' && raw.contentUrl
              ? raw.contentUrl
              : undefined;

  const webViewLink =
    typeof raw.webViewLink === 'string' && raw.webViewLink
      ? raw.webViewLink
      : typeof raw.fallbackDriveUrl === 'string' && raw.fallbackDriveUrl
        ? raw.fallbackDriveUrl
        : typeof raw.url === 'string' && raw.url
          ? raw.url
          : typeof raw.viewUrl === 'string' && raw.viewUrl
            ? raw.viewUrl
            : !isFolder && id && !id.startsWith('gas_')
              ? `https://drive.google.com/file/d/${encodeURIComponent(id)}/view`
              : undefined;

  const durationMillis =
    raw.durationMillis !== undefined
      ? Number(raw.durationMillis)
      : raw.durationSec !== undefined
        ? Number(raw.durationSec) * 1000
        : undefined;

  return {
    id,
    name,
    mimeType,
    size: Number(raw.sizeBytes ?? raw.size ?? raw.bytes ?? 0),
    modifiedTime: String(raw.modifiedTime || raw.modifiedAt || raw.updatedAt || ''),
    parents: Array.isArray(raw.parents) ? raw.parents.map(String) : [],
    thumbnailLink: explicitThumb || fallbackDriveThumb,
    webViewLink,
    directStreamUrl:
      explicitStream ||
      (isImage && !id.startsWith('gas_')
        ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w1600`
        : isVideo && !id.startsWith('gas_')
          ? `https://drive.google.com/uc?export=download&id=${encodeURIComponent(id)}`
          : undefined),
    videoMediaMetadata:
      durationMillis || raw.width || raw.height
        ? {
            durationMillis: durationMillis ? String(Math.round(durationMillis)) : undefined,
            width: raw.width ? Number(raw.width) : undefined,
            height: raw.height ? Number(raw.height) : undefined,
          }
        : undefined,
    isFolder,
    isVideo,
    isImage,
    isAudio,
  };
}

mediaVaultRouter.post(
  '/apps-script/files',
  requireVaultSession,
  async (req: VaultReq, res: VaultRes) => {
    const parsed = appsScriptProxySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: 'Invalid Apps Script request parameters.' });
    }

    let targetUrl: URL;
    try {
      targetUrl = new URL(parsed.data.endpointUrl.trim());
    } catch {
      return res.status(400).json({ ok: false, error: 'Malformed Apps Script URL.' });
    }

    if (
      targetUrl.protocol !== 'https:' ||
      !APPS_SCRIPT_ALLOWED_HOSTS.has(targetUrl.hostname.toLowerCase()) ||
      targetUrl.username ||
      targetUrl.password
    ) {
      return res.status(400).json({
        ok: false,
        error: 'Apps Script endpoint must be an https://script.google.com URL.',
      });
    }

    const folderId = (parsed.data.folderId || '').trim();
    if (folderId && folderId !== 'root') {
      targetUrl.searchParams.set('folderId', folderId);
    }
    const keyParam = (parsed.data.key || '').trim();
    if (keyParam) {
      targetUrl.searchParams.set('key', keyParam);
    }
    if (parsed.data.pageToken?.trim()) {
      targetUrl.searchParams.set('pageToken', parsed.data.pageToken.trim());
    }
    if (parsed.data.q?.trim()) {
      targetUrl.searchParams.set('q', parsed.data.q.trim());
    }

    try {
      const upstream = await fetch(targetUrl.toString(), {
        method: 'GET',
        redirect: 'follow',
        headers: {
          Accept: 'application/json, text/plain, */*',
        },
        signal: AbortSignal.timeout(15000),
      });

      const finalHost = (() => {
        try {
          return new URL(upstream.url).hostname.toLowerCase();
        } catch {
          return '';
        }
      })();
      const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
      const rawText = await upstream.text();
      const trimmed = rawText.trim();

      if (finalHost === 'accounts.google.com' || trimmed.startsWith('<')) {
        const isLoginRedirect =
          finalHost === 'accounts.google.com' ||
          rawText.includes('accounts.google.com') ||
          rawText.includes('ServiceLogin');
        return res.status(isLoginRedirect ? 403 : 502).json({
          ok: false,
          authRequired: isLoginRedirect,
          error: isLoginRedirect
            ? 'Apps Script requires Google sign-in or Web App access ("Anyone"). Enter your ?key= parameter, set deployment access to Anyone, or authorize the script in a new tab.'
            : `Apps Script returned an HTML page (HTTP ${upstream.status}) instead of JSON.`,
          diagnostics: {
            httpStatus: upstream.status,
            finalHost,
            contentType,
          },
        });
      }

      if (!upstream.ok) {
        return res.status(upstream.status).json({
          ok: false,
          error: `Apps Script returned HTTP ${upstream.status}.`,
        });
      }

      if (!trimmed) {
        return res.json({
          ok: true,
          folderId: folderId || 'root',
          nextPageToken: null,
          files: [],
          diagnostics: { httpStatus: upstream.status, finalHost, contentType, rawKeys: [] },
        });
      }

      let payload: unknown;
      try {
        payload = JSON.parse(trimmed);
      } catch {
        return res.status(502).json({
          ok: false,
          error: 'Apps Script response is not valid JSON.',
          diagnostics: { httpStatus: upstream.status, finalHost, contentType },
        });
      }

      const obj =
        payload && typeof payload === 'object' && !Array.isArray(payload)
          ? (payload as Record<string, unknown>)
          : null;

      if (
        obj &&
        (obj.ok === false ||
          (obj.error !== undefined &&
            obj.error !== null &&
            !Array.isArray(obj.items) &&
            !Array.isArray(obj.files)))
      ) {
        const rawErr = obj.error ?? obj.message;
        const errMessage =
          typeof rawErr === 'string' && rawErr.trim()
            ? rawErr.trim()
            : rawErr && typeof rawErr === 'object'
              ? String(
                  (rawErr as Record<string, unknown>).message ||
                    (rawErr as Record<string, unknown>).error ||
                    JSON.stringify(rawErr)
                )
              : 'Apps Script returned an error.';
        return res.status(400).json({
          ok: false,
          error: errMessage,
          diagnostics: { httpStatus: upstream.status, finalHost, rawKeys: Object.keys(obj) },
        });
      }

      const nested =
        obj && obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)
          ? (obj.data as Record<string, unknown>)
          : obj && obj.result && typeof obj.result === 'object' && !Array.isArray(obj.result)
            ? (obj.result as Record<string, unknown>)
            : null;

      const rawFolders = obj
        ? [
            ...pickArrayProp(obj, ['folders', 'directories', 'subfolders']),
            ...(nested ? pickArrayProp(nested, ['folders', 'directories', 'subfolders']) : []),
          ]
        : [];

      const rawFiles = Array.isArray(payload)
        ? payload
        : obj
          ? [
              ...pickArrayProp(obj, ['files', 'items', 'data', 'result', 'entries', 'children', 'records', 'rows']),
              ...(nested
                ? pickArrayProp(nested, ['files', 'items', 'entries', 'children', 'records', 'rows'])
                : []),
            ]
          : [];

      const mappedFolders = rawFolders
        .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
        .map((raw, idx) => normalizeAppsScriptEntry(raw, idx, true));

      const mappedFiles = rawFiles
        .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
        .map((raw, idx) => normalizeAppsScriptEntry(raw, idx + mappedFolders.length, false));

      const combined = [...mappedFolders];
      const seen = new Set(mappedFolders.map((f) => f.id));
      for (const f of mappedFiles) {
        if (!seen.has(f.id)) {
          seen.add(f.id);
          combined.push(f);
        }
      }

      const query = (parsed.data.q || '').trim().toLowerCase();
      const filtered = query
        ? combined.filter((item) => item.name.toLowerCase().includes(query))
        : combined;

      const nextPageToken =
        obj && typeof obj.nextPageToken === 'string'
          ? obj.nextPageToken
          : nested && typeof nested.nextPageToken === 'string'
            ? nested.nextPageToken
            : null;

      return res.json({
        ok: true,
        folderId: folderId || 'root',
        nextPageToken,
        files: filtered,
        items: filtered,
        diagnostics: {
          httpStatus: upstream.status,
          finalHost,
          rawKeys: obj ? Object.keys(obj) : ['array'],
          itemCount: filtered.length,
        },
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : err && typeof err === 'object'
            ? String((err as Record<string, unknown>).message || JSON.stringify(err))
            : String(err || 'Apps Script proxy request failed.');
      return res.status(502).json({ ok: false, error: msg });
    }
  }
);

// ── 3. HYBRID 206 PARTIAL CONTENT STREAMING PROXY (R2 HOT CACHE -> DRIVE RANGE) ──

function serveLocalFileWithRange(
  req: VaultReq,
  res: VaultRes,
  filePath: string,
  mimeType: string,
  originHeader: string
) {
  const stat = fs.statSync(filePath);
  const totalSize = stat.size;
  const rangeHeader = String(req.headers.range || '').trim();

  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Content-Type', mimeType || 'video/mp4');
  res.setHeader('X-Vault-Origin', originHeader);

  if (!rangeHeader) {
    res.status(200);
    res.setHeader('Content-Length', String(totalSize));
    fs.createReadStream(filePath).pipe(res as unknown as NodeJS.WritableStream);
    return;
  }

  const match = rangeHeader.match(/^bytes=(\d+)-(\d*)$/);
  if (!match) {
    res.status(416);
    res.setHeader('Content-Range', `bytes */${totalSize}`);
    res.end();
    return;
  }

  const start = Number(match[1]);
  const end = match[2] ? Math.min(Number(match[2]), totalSize - 1) : Math.min(start + 4 * 1024 * 1024 - 1, totalSize - 1);

  if (Number.isNaN(start) || Number.isNaN(end) || start >= totalSize || start > end) {
    res.status(416);
    res.setHeader('Content-Range', `bytes */${totalSize}`);
    res.end();
    return;
  }

  const chunkSize = end - start + 1;
  res.status(206);
  res.setHeader('Content-Range', `bytes ${start}-${end}/${totalSize}`);
  res.setHeader('Content-Length', String(chunkSize));
  fs.createReadStream(filePath, { start, end }).pipe(res as unknown as NodeJS.WritableStream);
}

mediaVaultRouter.get('/stream/:fileId', async (req: VaultReq, res: VaultRes) => {
  pruneExpiredTickets();
  const fileId = String(req.params['fileId'] || '').trim();
  if (!STRICT_FILE_ID_RE.test(fileId)) {
    return res.status(400).json({ ok: false, error: 'Invalid file ID.' });
  }

  const ticketParam = String(req.query['ticket'] || '').trim();
  let driveToken = getDriveAccessTokenFromReq(req);
  let r2KeyHint: string | undefined;

  if (ticketParam) {
    const ticket = streamTickets.get(ticketParam);
    if (
      !ticket ||
      (ticket.fileId !== fileId && ticket.fileId !== '*') ||
      Date.now() > ticket.expiresAtMs
    ) {
      return res.status(401).json({ ok: false, error: 'Stream ticket invalid or expired.' });
    }
    if (!driveToken && ticket.driveAccessToken) {
      driveToken = ticket.driveAccessToken;
    }
    r2KeyHint = ticket.r2Key;
  } else {
    const verified = verifyVaultBearerToken(req);
    if (!verified.ok) {
      return res.status(verified.status || 401).json({ ok: false, error: verified.error || 'Unauthorized.' });
    }
  }

  // 1. Check R2 hot-cache manifest & local edge mirror first
  const manifests = readManifestsMap();
  const manifest = manifests[fileId];
  const candidateR2Key = r2KeyHint || manifest?.r2Key;
  if (candidateR2Key) {
    const localMirror = resolveR2MirrorFile(candidateR2Key);
    if (localMirror && fs.existsSync(localMirror)) {
      return serveLocalFileWithRange(
        req,
        res,
        localMirror,
        manifest?.mimeType || 'video/mp4',
        'xvideos-r2-hot'
      );
    }
  }

  // 2. Transparent fallback to Google Drive HTTP Range stream (zero full-file buffering)
  if (!driveToken) {
    return res.status(401).json({ ok: false, error: 'Google Drive OAuth token required for uncached master stream.' });
  }

  try {
    const upstreamHeaders: Record<string, string> = {
      Authorization: `Bearer ${driveToken}`,
    };
    const rangeHeader = String(req.headers.range || '').trim();
    if (rangeHeader) {
      upstreamHeaders['Range'] = rangeHeader;
    }

    const driveUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`;
    const upstreamRes = await fetch(driveUrl, {
      headers: upstreamHeaders,
    });

    if (!upstreamRes.ok && upstreamRes.status !== 206) {
      const errTxt = await upstreamRes.text().catch(() => 'Drive stream error');
      return res.status(upstreamRes.status).json({ ok: false, error: errTxt.slice(0, 300) });
    }

    res.status(upstreamRes.status);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('X-Vault-Origin', 'drive-range-proxy');

    const copyHeaders = ['content-type', 'content-length', 'content-range', 'etag'];
    for (const h of copyHeaders) {
      const val = upstreamRes.headers.get(h);
      if (val) res.setHeader(h, val);
    }

    if (!upstreamRes.body) {
      return res.end();
    }

    const nodeStream = Readable.fromWeb(
      upstreamRes.body as unknown as import('node:stream/web').ReadableStream
    );
    req.on?.('close', () => {
      nodeStream.destroy();
    });
    nodeStream.pipe(res as unknown as NodeJS.WritableStream);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Streaming proxy error.';
    if (!res.headersSent) {
      res.status(502).json({ ok: false, error: msg });
    }
  }
});

// ── 4. CLOUDFLARE R2 (xvideos-r2) HOT-CACHE MANIFEST & PROMOTION ──

mediaVaultRouter.get('/r2/manifests', requireVaultSession, (_req: VaultReq, res: VaultRes) => {
  const map = readManifestsMap();
  const items = Object.values(map).sort((a, b) =>
    String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))
  );
  res.json({
    ok: true,
    r2PublicBase: (process.env['CLOUDFLARE_R2_PUBLIC_BASE'] || '').trim() || 'https://xvideos-r2.handsandhead.com',
    r2Configured: Boolean(
      (process.env['CLOUDFLARE_R2_ACCOUNT_ID'] || '').trim() &&
        (process.env['CLOUDFLARE_R2_BUCKET'] || '').trim()
    ),
    items,
  });
});

mediaVaultRouter.get('/r2/stream/:r2Key(*)', (req: VaultReq, res: VaultRes) => {
  const verified = verifyVaultBearerToken(req);
  const ticketParam = String(req.query['ticket'] || '').trim();
  const r2Key = String(req.params['r2Key'] || '').trim();

  if (!verified.ok) {
    pruneExpiredTickets();
    const ticket = streamTickets.get(ticketParam);
    if (!ticket || ticket.r2Key !== r2Key || Date.now() > ticket.expiresAtMs) {
      return res.status(401).json({ ok: false, error: 'Unauthorized R2 stream request.' });
    }
  }

  const localPath = resolveR2MirrorFile(r2Key);
  if (!localPath || !fs.existsSync(localPath)) {
    return res.status(404).json({ ok: false, error: 'R2 object not found in hot cache.' });
  }

  return serveLocalFileWithRange(req, res, localPath, 'video/mp4', 'xvideos-r2-edge');
});

const promoteSchema = z.object({
  fileId: z.string().regex(STRICT_FILE_ID_RE),
  fileName: z.string().min(1).max(240),
  mimeType: z.string().min(1).max(120),
  bytes: z.number().nonnegative(),
  durationSec: z.number().nonnegative().optional(),
  width: z.number().int().nonnegative().optional(),
  height: z.number().int().nonnegative().optional(),
  inPointSec: z.number().nonnegative().optional(),
  outPointSec: z.number().nonnegative().optional(),
});

mediaVaultRouter.post('/r2/promote', requireVaultSession, async (req: VaultReq, res: VaultRes) => {
  const parsed = promoteSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ ok: false, error: 'Invalid R2 promotion payload.' });
  }

  const driveToken = getDriveAccessTokenFromReq(req);
  if (!driveToken) {
    return res.status(401).json({ ok: false, error: 'Google Drive OAuth token required to promote asset to R2.' });
  }

  const { fileId, fileName, mimeType, bytes, durationSec, width, height, inPointSec, outPointSec } = parsed.data;
  const slugName = fileName
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96) || 'master-clip.mp4';
  const r2Key = `clips/${fileId.slice(0, 12)}-${slugName}`;
  const targetPath = resolveR2MirrorFile(r2Key);
  if (!targetPath) {
    return res.status(400).json({ ok: false, error: 'Invalid R2 key path.' });
  }

  try {
    ensureVaultDirs();
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });

    const fetchBytes = bytes > MAX_R2_MIRROR_PROMOTE_BYTES ? MAX_R2_MIRROR_PROMOTE_BYTES : bytes;
    const headers: Record<string, string> = {
      Authorization: `Bearer ${driveToken}`,
    };
    if (bytes > MAX_R2_MIRROR_PROMOTE_BYTES) {
      headers['Range'] = `bytes=0-${MAX_R2_MIRROR_PROMOTE_BYTES - 1}`;
    }

    const driveRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`,
      {
        headers,
        signal: AbortSignal.timeout(120000),
      }
    );

    if (!driveRes.ok && driveRes.status !== 206) {
      return res.status(driveRes.status).json({
        ok: false,
        error: `Google Drive download failed (${driveRes.status}).`,
      });
    }

    const arrayBuf = await driveRes.arrayBuffer();
    const buf = Buffer.from(arrayBuf);
    fs.writeFileSync(targetPath, buf);
    const sha256 = createHash('sha256').update(buf).digest('hex');

    const entry: R2ManifestEntry = {
      fileId,
      fileName,
      mimeType,
      bytes: bytes || buf.byteLength,
      cachedBytes: buf.byteLength,
      r2Key,
      r2Url: buildCanonicalR2Url(r2Key),
      localMirrorPath: `/api/media-vault/r2/stream/${r2Key}`,
      status: 'r2_hot',
      sha256,
      durationSec,
      width,
      height,
      inPointSec,
      outPointSec,
      updatedAt: new Date().toISOString(),
    };

    const map = readManifestsMap();
    map[fileId] = entry;
    writeManifestsMap(map);

    res.json({
      ok: true,
      truncatedToEdgeCap: bytes > MAX_R2_MIRROR_PROMOTE_BYTES,
      fetchedLimitBytes: fetchBytes,
      manifest: entry,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'R2 promotion failed.';
    res.status(502).json({ ok: false, error: msg });
  }
});

mediaVaultRouter.delete('/r2/manifests/:fileId', requireVaultSession, (req: VaultReq, res: VaultRes) => {
  const fileId = String(req.params['fileId'] || '').trim();
  if (!STRICT_FILE_ID_RE.test(fileId)) {
    return res.status(400).json({ ok: false, error: 'Invalid fileId.' });
  }
  const map = readManifestsMap();
  const existing = map[fileId];
  if (existing?.r2Key) {
    const resolved = resolveR2MirrorFile(existing.r2Key);
    if (resolved && fs.existsSync(resolved)) {
      try {
        fs.unlinkSync(resolved);
      } catch {}
    }
  }
  delete map[fileId];
  writeManifestsMap(map);
  res.json({ ok: true, fileId });
});

// ── 5. HANDFILM IMPORT BRIDGE LEDGER ──

const handfilmMarkerSchema = z.object({
  id: z.string().min(1).max(80),
  timeSec: z.number().nonnegative(),
  label: z.string().min(1).max(160),
  note: z.string().max(400).optional(),
});

const dopamineHandfilmDispatchSchema = z.object({
  handoffVersion: z.literal('1.0'),
  handoffId: z.string().min(4).max(120),
  createdAt: z.string().min(4).max(64),
  targetModule: z.enum(['Storyboard', 'Cue', 'gapcut', 'gapshot']),
  source: z.object({
    driveAccount: z.string().min(3).max(200),
    driveId: z.string().min(2).max(120),
    fileId: z.string().min(4).max(128),
    fileName: z.string().min(1).max(300),
    streamUrl: z.string().min(1).max(1500),
    fallbackDriveUrl: z.string().min(1).max(1500),
    sizeBytes: z.number().nonnegative(),
  }),
  clip: z.object({
    startSec: z.number().nonnegative(),
    endSec: z.number().nonnegative(),
    durationSec: z.number().nonnegative(),
    label: z.string().min(1).max(240),
  }),
  monetize: z.object({
    stage: z.string().min(1).max(120),
    tags: z.array(z.string().min(1).max(80)).max(12),
    targetOfferOrProject: z.string().max(240),
    revenueNote: z.string().max(600),
  }),
});

const legacyHandfilmDispatchSchema = z.object({
  protocol: z.literal('HANDFILM_IMPORT_V1'),
  handoffId: z.string().min(4).max(120),
  targetModule: z.enum(['Storyboard', 'Cue', 'gapcut', 'gapshot']),
  source: z.object({
    origin: z.enum(['drive_range', 'r2_hot']),
    driveFileId: z.string().regex(STRICT_FILE_ID_RE),
    r2Key: z.string().max(240).optional(),
    r2Url: z.string().max(1000).optional(),
    streamUrl: z.string().min(1).max(1500),
  }),
  media: z.object({
    title: z.string().min(1).max(300),
    mimeType: z.string().min(1).max(120),
    bytes: z.number().nonnegative(),
    width: z.number().int().nonnegative().optional(),
    height: z.number().int().nonnegative().optional(),
    durationSec: z.number().nonnegative().optional(),
  }),
  clipRange: z.object({
    inSec: z.number().nonnegative(),
    outSec: z.number().nonnegative(),
    durationSec: z.number().nonnegative(),
    markers: z.array(handfilmMarkerSchema).max(100),
  }),
  issuedAt: z.string().min(4).max(64),
});

const handfilmDispatchSchema = z.union([dopamineHandfilmDispatchSchema, legacyHandfilmDispatchSchema]);

mediaVaultRouter.get('/handfilm/handoffs', requireVaultSession, (_req: VaultReq, res: VaultRes) => {
  const list = readJsonSafe<unknown[]>(HANDOFFS_FILE, []);
  res.json({ ok: true, items: Array.isArray(list) ? list.slice(0, 50) : [] });
});

mediaVaultRouter.get('/handfilm/handoffs/:handoffId', requireVaultSession, (req: VaultReq, res: VaultRes) => {
  const handoffId = String(req.params['handoffId'] || '').trim();
  const list = readJsonSafe<Array<Record<string, unknown>>>(HANDOFFS_FILE, []);
  const found = list.find((item) => item['handoffId'] === handoffId);
  if (!found) {
    return res.status(404).json({ ok: false, error: 'Handoff payload not found.' });
  }
  res.json({ ok: true, item: found });
});

mediaVaultRouter.post('/handfilm/dispatch', requireVaultSession, (req: VaultReq, res: VaultRes) => {
  const parsed = handfilmDispatchSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ ok: false, error: 'Invalid HANDFILM payload.' });
  }

  const payload = parsed.data;
  const deepLinkUrl = `https://bridge.xvideos.handsandhead.com/?handfilm_import=${encodeURIComponent(payload.handoffId)}&target=${encodeURIComponent(payload.targetModule)}`;
  const record = {
    ...payload,
    deepLinkUrl,
  };

  const existing = readJsonSafe<Array<Record<string, unknown>>>(HANDOFFS_FILE, []);
  const next = [record, ...existing.filter((x) => x['handoffId'] !== payload.handoffId)].slice(0, 100);
  writeJsonSafe(HANDOFFS_FILE, next);

  res.json({
    ok: true,
    handoff: record,
    deepLinkUrl,
  });
});

// ── 6. SUBDOMAIN ENGINE HEALTH PROBE (STATIC ALLOWLIST + VALIDATED *.handsandhead.com) ──

const HANDS_AND_HEAD_HOST_RE = /^(?:[a-z0-9-]{1,63}\.)+handsandhead\.com$/i;

const STATIC_ENGINE_ALLOWLIST: ReadonlyArray<{ mode: string; host: string; probeUrl: string }> = [
  { mode: 'r2', host: 'xvideos-r2.handsandhead.com', probeUrl: 'https://xvideos-r2.handsandhead.com/' },
  { mode: 'stream', host: 'stream.xvideos.handsandhead.com', probeUrl: 'https://stream.xvideos.handsandhead.com/' },
  { mode: 'xvideos', host: 'xvideos.handsandhead.com', probeUrl: 'https://xvideos.handsandhead.com/' },
  { mode: 'vault', host: 'vault.xvideos.handsandhead.com', probeUrl: 'https://vault.xvideos.handsandhead.com/' },
  { mode: 'bridge', host: 'bridge.xvideos.handsandhead.com', probeUrl: 'https://bridge.xvideos.handsandhead.com/' },
  { mode: 'admin', host: 'admin.handsandhead.com', probeUrl: 'https://admin.handsandhead.com/' },
  { mode: 'deeper', host: 'deeper.handsandhead.com', probeUrl: 'https://deeper.handsandhead.com/' },
  { mode: 'lab', host: 'lab.handsandhead.com', probeUrl: 'https://lab.handsandhead.com/' },
];

function isFrameBlockedByHeaders(headers: Headers): boolean {
  const xfo = (headers.get('x-frame-options') || '').toLowerCase();
  if (xfo.includes('deny') || xfo.includes('sameorigin')) return true;
  const csp = (headers.get('content-security-policy') || '').toLowerCase();
  const match = csp.match(/frame-ancestors\s+([^;]+)/);
  if (match) {
    const rule = match[1].trim();
    if (rule.includes("'none'") || rule.includes("'self'")) return true;
  }
  return false;
}

async function probeAllowlistedEngines(requestedModes?: string[], customHosts?: string[]) {
  const targets =
    Array.isArray(requestedModes) && requestedModes.length > 0
      ? STATIC_ENGINE_ALLOWLIST.filter((e) => requestedModes.includes(e.mode))
      : [...STATIC_ENGINE_ALLOWLIST];

  if (Array.isArray(customHosts)) {
    for (const rawHost of customHosts.slice(0, 12)) {
      const clean = String(rawHost || '').trim().toLowerCase();
      if (HANDS_AND_HEAD_HOST_RE.test(clean) && !targets.some((t) => t.host === clean)) {
        targets.push({ mode: clean, host: clean, probeUrl: `https://${clean}/` });
      }
    }
  }

  const checks = await Promise.all(
    targets.map(async (entry) => {
      const started = performance.now();
      try {
        const upstream = await fetch(entry.probeUrl, {
          method: 'HEAD',
          signal: AbortSignal.timeout(2400),
          redirect: 'manual',
        });
        const latencyMs = Math.max(1, Math.round(performance.now() - started));
        const acceptRanges = (upstream.headers.get('accept-ranges') || '').toLowerCase() === 'bytes';
        const frameBlocked = isFrameBlockedByHeaders(upstream.headers);
        const reachable = upstream.status > 0 && upstream.status < 500;
        return {
          mode: entry.mode,
          host: entry.host,
          status: reachable ? 'online' : 'fallback',
          httpStatus: upstream.status,
          latencyMs,
          acceptRanges,
          frameBlocked,
          checkedAt: new Date().toISOString(),
        };
      } catch {
        const latencyMs = Math.max(1, Math.round(performance.now() - started));
        return {
          mode: entry.mode,
          host: entry.host,
          status: 'fallback',
          httpStatus: 0,
          latencyMs,
          acceptRanges: false,
          frameBlocked: true,
          checkedAt: new Date().toISOString(),
        };
      }
    })
  );
  return checks;
}

mediaVaultRouter.get('/engines/ping', async (_req: VaultReq, res: VaultRes) => {
  const results = await probeAllowlistedEngines();
  res.json({ ok: true, engines: results });
});

mediaVaultRouter.post('/engines/ping', async (req: VaultReq, res: VaultRes) => {
  const modesRaw = Array.isArray(req.body?.modes)
    ? req.body.modes.map((m: unknown) => String(m || '').trim()).slice(0, 12)
    : undefined;
  const hostsRaw = Array.isArray(req.body?.hosts)
    ? req.body.hosts.map((h: unknown) => String(h || '').trim()).slice(0, 12)
    : undefined;
  const results = await probeAllowlistedEngines(modesRaw, hostsRaw);
  res.json({ ok: true, engines: results });
});

