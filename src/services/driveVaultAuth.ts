import { VaultAuthStatus } from '../types/mediaVault';

const VAULT_SESSION_STORAGE_KEY = 'hh_vault_session_v1';

interface StoredVaultSession {
  token: string;
  expiresAt: string | null;
}

let vaultBearerToken: string | null = null;
let vaultExpiresAt: string | null = null;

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
  const headers: Record<string, string> = {};
  if (vaultBearerToken) {
    headers['Authorization'] = `Bearer ${vaultBearerToken}`;
  }
  const res = await fetch('/api/media-vault/auth/status', { headers });
  if (!res.ok) {
    return {
      ok: false,
      configuredViaEnv: false,
      claimed: false,
      requiresFirstRunClaim: true,
      authenticated: false,
    };
  }
  const status = (await res.json()) as VaultAuthStatus;
  if (!status.authenticated && vaultBearerToken) {
    clearStoredVaultSession();
  }
  return status;
}

export async function unlockOrClaimVault(passphrase: string): Promise<{
  token: string;
  expiresAt: string;
  mode: string;
}> {
  const res = await fetch('/api/media-vault/auth/claim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passphrase }),
  });
  const data = await res.json();
  if (!res.ok || !data?.ok || !data?.token) {
    throw new Error(data?.error || 'Vault passphrase verification failed.');
  }
  const token = String(data.token);
  const expiresAt = data.expiresAt || null;
  persistVaultSession(token, expiresAt);
  return {
    token,
    expiresAt: expiresAt || '',
    mode: String(data.mode || 'verified'),
  };
}

export async function lockMediaVault(): Promise<void> {
  hydrateVaultSession();
  const current = vaultBearerToken;
  clearStoredVaultSession();
  if (current) {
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
    const cloned = await res.clone().json().catch(() => null);
    if (cloned?.error?.toLowerCase().includes('vault')) {
      clearStoredVaultSession();
    }
  }
  return res;
}
