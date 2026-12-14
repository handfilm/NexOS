import { VaultAuthStatus } from '../types/mediaVault';

// In-memory only token storage (never localStorage or sessionStorage)
let vaultBearerToken: string | null = null;
let vaultExpiresAt: string | null = null;

export function getVaultBearerToken(): string | null {
  return vaultBearerToken;
}

export function getVaultExpiresAt(): string | null {
  return vaultExpiresAt;
}

export async function fetchVaultAuthStatus(): Promise<VaultAuthStatus> {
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
  return (await res.json()) as VaultAuthStatus;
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
  vaultBearerToken = String(data.token);
  vaultExpiresAt = data.expiresAt || null;
  return {
    token: vaultBearerToken,
    expiresAt: vaultExpiresAt || '',
    mode: String(data.mode || 'verified'),
  };
}

export async function lockMediaVault(): Promise<void> {
  const current = vaultBearerToken;
  vaultBearerToken = null;
  vaultExpiresAt = null;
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
      vaultBearerToken = null;
      vaultExpiresAt = null;
    }
  }
  return res;
}
