import { VaultAuthStatus } from '../types/mediaVault';
import { formatSafeError, parseJsonSafely } from '../utils/safeError';

const VAULT_SESSION_STORAGE_KEY = 'hh_vault_session_v1';
const VAULT_LOCAL_PIN_KEY = 'hh_vault_local_pin_v1';
const LOCAL_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

interface StoredVaultSession {
  token: string;
  expiresAt: string | null;
}

interface StoredLocalPin {
  salt: string;
  hashHex: string;
  updatedAt: string;
}

let vaultBearerToken: string | null = null;
let vaultExpiresAt: string | null = null;

async function hashPassphraseWithSalt(passphrase: string, salt: string): Promise<string> {
  const input = `${salt}:${passphrase}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    try {
      const encoded = new TextEncoder().encode(input);
      const digest = await window.crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      // Fall back to deterministic hash below if SubtleCrypto is restricted
    }
  }
  let h1 = 2166136261;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 16777619);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 16777619);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

function generateSalt(): string {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const bytes = new Uint8Array(12);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return Math.random().toString(36).slice(2, 14);
}

function readLocalPinRecord(): StoredLocalPin | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(VAULT_LOCAL_PIN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredLocalPin>;
    if (parsed.salt && parsed.hashHex) {
      return {
        salt: String(parsed.salt),
        hashHex: String(parsed.hashHex),
        updatedAt: String(parsed.updatedAt || new Date().toISOString()),
      };
    }
    return null;
  } catch {
    return null;
  }
}

async function persistLocalPin(passphrase: string): Promise<void> {
  if (typeof window === 'undefined') return;
  const salt = generateSalt();
  const hashHex = await hashPassphraseWithSalt(passphrase, salt);
  const record: StoredLocalPin = {
    salt,
    hashHex,
    updatedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(VAULT_LOCAL_PIN_KEY, JSON.stringify(record));
  } catch {}
}

async function verifyLocalPin(passphrase: string): Promise<boolean> {
  const existing = readLocalPinRecord();
  if (!existing) return false;
  const candidate = await hashPassphraseWithSalt(passphrase, existing.salt);
  return candidate === existing.hashHex;
}

export function hasLocalVaultPin(): boolean {
  return Boolean(readLocalPinRecord());
}

function hydrateVaultSession(): void {
  if (vaultBearerToken || typeof window === 'undefined') return;
  try {
    const raw =
      window.sessionStorage.getItem(VAULT_SESSION_STORAGE_KEY) ||
      window.localStorage.getItem(VAULT_SESSION_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<StoredVaultSession>;
    if (!parsed.token || typeof parsed.token !== 'string') return;
    if (parsed.expiresAt) {
      const expMs = Date.parse(parsed.expiresAt);
      if (Number.isFinite(expMs) && Date.now() >= expMs) {
        clearStoredVaultSession();
        return;
      }
    }
    vaultBearerToken = parsed.token;
    vaultExpiresAt = parsed.expiresAt || null;
  } catch {
    // Ignore storage parse failure
  }
}

function persistVaultSession(token: string, expiresAt: string | null): void {
  vaultBearerToken = token;
  vaultExpiresAt = expiresAt;
  if (typeof window === 'undefined') return;
  const serialized = JSON.stringify({ token, expiresAt });
  try {
    window.sessionStorage.setItem(VAULT_SESSION_STORAGE_KEY, serialized);
  } catch {}
  try {
    window.localStorage.setItem(VAULT_SESSION_STORAGE_KEY, serialized);
  } catch {}
}

function clearStoredVaultSession(): void {
  vaultBearerToken = null;
  vaultExpiresAt = null;
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(VAULT_SESSION_STORAGE_KEY);
  } catch {}
  try {
    window.localStorage.removeItem(VAULT_SESSION_STORAGE_KEY);
  } catch {}
}

export function getVaultBearerToken(): string | null {
  hydrateVaultSession();
  return vaultBearerToken;
}

export function getVaultExpiresAt(): string | null {
  hydrateVaultSession();
  return vaultExpiresAt;
}

export async function fetchVaultAuthStatus(): Promise<VaultAuthStatus> {
  hydrateVaultSession();
  const localPinSet = hasLocalVaultPin();
  const isLocalSession = Boolean(vaultBearerToken?.startsWith('local_'));

  try {
    const headers: Record<string, string> = {};
    if (vaultBearerToken && !isLocalSession) {
      headers['Authorization'] = `Bearer ${vaultBearerToken}`;
    }
    const res = await fetch('/api/media-vault/auth/status', { headers });
    const raw = await res.text().catch(() => '');
    const status = parseJsonSafely<VaultAuthStatus>(raw);
    if (!res.ok || !status) {
      return {
        ok: true,
        configuredViaEnv: false,
        claimed: localPinSet,
        requiresFirstRunClaim: !localPinSet,
        authenticated: Boolean(vaultBearerToken),
        expiresAt: vaultExpiresAt,
      };
    }

    const combinedClaimed = Boolean(status.claimed || localPinSet);
    if (!status.authenticated && vaultBearerToken && !isLocalSession) {
      clearStoredVaultSession();
    }

    return {
      ...status,
      claimed: combinedClaimed,
      requiresFirstRunClaim: !combinedClaimed,
      authenticated: Boolean(status.authenticated || (isLocalSession && vaultBearerToken)),
    };
  } catch {
    return {
      ok: true,
      configuredViaEnv: false,
      claimed: localPinSet,
      requiresFirstRunClaim: !localPinSet,
      authenticated: Boolean(vaultBearerToken),
      expiresAt: vaultExpiresAt,
    };
  }
}

export async function unlockOrClaimVault(
  passphrase: string,
  mode: 'auto' | 'claim' | 'unlock' = 'auto'
): Promise<{
  token: string;
  expiresAt: string;
  mode: string;
}> {
  const clean = String(passphrase || '').trim();
  if (clean.length < 6) {
    throw new Error('Passphrase must be at least 6 characters.');
  }

  let backendError: string | null = null;
  let backendHttpStatus = 0;

  try {
    const res = await fetch('/api/media-vault/auth/claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passphrase: clean, mode }),
    });
    backendHttpStatus = res.status;
    const rawText = await res.text().catch(() => '');
    const data = parseJsonSafely<Record<string, unknown>>(rawText);

    if (res.ok && data?.ok && typeof data.token === 'string') {
      const token = data.token;
      const expiresAt = typeof data.expiresAt === 'string' ? data.expiresAt : null;
      await persistLocalPin(clean);
      persistVaultSession(token, expiresAt);
      return {
        token,
        expiresAt: expiresAt || '',
        mode: String(data.mode || 'verified'),
      };
    }

    backendError = formatSafeError(
      data?.error ?? data?.message ?? (rawText && !rawText.trim().startsWith('<') ? rawText : null),
      `Vault verification failed (HTTP ${res.status})`
    );
  } catch (err: unknown) {
    backendError = formatSafeError(err, 'Backend vault endpoint unreachable.');
  }

  // If user is explicitly setting/claiming a new PIN, or backend was unreachable/404, handle cleanly with local PIN storage
  const localExists = hasLocalVaultPin();
  if (backendHttpStatus === 401 && localExists) {
    const matchesLocal = await verifyLocalPin(clean);
    if (!matchesLocal) {
      throw new Error(backendError || 'Incorrect Vault Passphrase.');
    }
  } else if (backendHttpStatus === 401 && mode === 'unlock') {
    throw new Error(backendError || 'Incorrect Vault Passphrase.');
  }

  // Try syncing via reset endpoint if claiming while backend already held a stale env/old hash
  if (mode === 'claim') {
    return resetVaultPin(clean);
  }

  if (localExists) {
    const validLocal = await verifyLocalPin(clean);
    if (!validLocal) {
      throw new Error(backendError || 'Incorrect Vault Passphrase.');
    }
  } else {
    await persistLocalPin(clean);
  }

  const localToken = `local_${generateSalt()}`;
  const localExpires = new Date(Date.now() + LOCAL_SESSION_TTL_MS).toISOString();
  persistVaultSession(localToken, localExpires);
  return {
    token: localToken,
    expiresAt: localExpires,
    mode: localExists ? 'local-verified' : 'local-claimed',
  };
}

export async function resetVaultPin(newPassphrase: string): Promise<{
  token: string;
  expiresAt: string;
  mode: string;
}> {
  const clean = String(newPassphrase || '').trim();
  if (clean.length < 6) {
    throw new Error('New passphrase must be at least 6 characters.');
  }

  await persistLocalPin(clean);

  try {
    const res = await fetch('/api/media-vault/auth/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passphrase: clean }),
    });
    const rawText = await res.text().catch(() => '');
    const data = parseJsonSafely<Record<string, unknown>>(rawText);

    if (res.ok && data?.ok && typeof data.token === 'string') {
      const token = data.token;
      const expiresAt = typeof data.expiresAt === 'string' ? data.expiresAt : null;
      persistVaultSession(token, expiresAt);
      return {
        token,
        expiresAt: expiresAt || '',
        mode: String(data.mode || 'reset'),
      };
    }

    if (res.status === 400 && data?.error) {
      throw new Error(formatSafeError(data.error, 'Invalid vault passphrase.'));
    }
  } catch (err: unknown) {
    // If backend endpoint validation specifically rejected (400), rethrow cleanly
    if (err instanceof Error && err.message.includes('6')) {
      throw err;
    }
  }

  // Offline / backend-unavailable fallback: local PIN is already saved & unlocked cleanly
  const localToken = `local_${generateSalt()}`;
  const localExpires = new Date(Date.now() + LOCAL_SESSION_TTL_MS).toISOString();
  persistVaultSession(localToken, localExpires);
  return {
    token: localToken,
    expiresAt: localExpires,
    mode: 'local-reset',
  };
}

export async function lockMediaVault(): Promise<void> {
  hydrateVaultSession();
  const current = vaultBearerToken;
  clearStoredVaultSession();
  if (current && !current.startsWith('local_')) {
    try {
      await fetch('/api/media-vault/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${current}` },
      });
    } catch {
      // Ignore network failure while locking locally
    }
  }
}

export async function vaultFetch(input: string, init: RequestInit = {}): Promise<Response> {
  hydrateVaultSession();
  if (!vaultBearerToken) {
    throw new Error('Vault is locked. Enter your Vault Passphrase first.');
  }
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${vaultBearerToken}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(input, { ...init, headers });
  if (res.status === 401) {
    const raw = await res.clone().text().catch(() => '');
    const parsed = parseJsonSafely<Record<string, unknown>>(raw);
    const msg = formatSafeError(parsed?.error ?? parsed?.message, '');
    if (msg.toLowerCase().includes('vault')) {
      clearStoredVaultSession();
    }
  }
  return res;
}
