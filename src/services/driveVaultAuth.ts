import { GoogleAuthProvider, User, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { VaultAuthStatus } from '../types/mediaVault';

export const DRIVE_READONLY_SCOPE = 'https://www.googleapis.com/auth/drive.readonly';

// In-memory only token storage (never localStorage or sessionStorage)
let vaultBearerToken: string | null = null;
let vaultExpiresAt: string | null = null;
let cachedDriveAccessToken: string | null = null;
let isSigningInDrive = false;

const driveProvider = new GoogleAuthProvider();
driveProvider.addScope(DRIVE_READONLY_SCOPE);
driveProvider.setCustomParameters({ prompt: 'select_account' });

export function getVaultBearerToken(): string | null {
  return vaultBearerToken;
}

export function getVaultExpiresAt(): string | null {
  return vaultExpiresAt;
}

export function getDriveAccessToken(): string | null {
  return cachedDriveAccessToken;
}

export function subscribeDriveAuth(
  onDriveReady: (user: User, driveToken: string) => void,
  onDriveCleared: (user: User | null) => void
): () => void {
  return onAuthStateChanged(auth, (user) => {
    if (user && cachedDriveAccessToken) {
      onDriveReady(user, cachedDriveAccessToken);
    } else if (!isSigningInDrive) {
      if (!user) {
        cachedDriveAccessToken = null;
      }
      onDriveCleared(user);
    }
  });
}

export async function signInGoogleDrive(): Promise<{ user: User; accessToken: string }> {
  isSigningInDrive = true;
  try {
    const result = await signInWithPopup(auth, driveProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google Drive access token was not returned. Please grant Drive read access.');
    }
    cachedDriveAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedDriveAccessToken };
  } catch (err: unknown) {
    const code =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    if (
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/popup-blocked' ||
      code === 'auth/cancelled-popup-request'
    ) {
      throw new Error(
        'Google popup sign-in was blocked or closed inside the preview frame. Use the Apps Script Endpoint directly, or open the app in its own browser tab to sign in.'
      );
    }
    throw err;
  } finally {
    isSigningInDrive = false;
  }
}

export async function disconnectGoogleDrive(): Promise<void> {
  cachedDriveAccessToken = null;
  await signOut(auth);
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
  cachedDriveAccessToken = null;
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
  if (cachedDriveAccessToken) {
    headers.set('X-Drive-Access-Token', cachedDriveAccessToken);
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(input, { ...init, headers });
  if (res.status === 401) {
    const cloned = await res.clone().json().catch(() => null);
    if (cloned?.error?.toLowerCase().includes('vault')) {
      vaultBearerToken = null;
      vaultExpiresAt = null;
    } else if (cloned?.error?.toLowerCase().includes('drive')) {
      cachedDriveAccessToken = null;
    }
  }
  return res;
}
