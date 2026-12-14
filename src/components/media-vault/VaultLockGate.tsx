import React, { useState } from 'react';
import { HardDrive, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { SubdomainMode, VaultAuthStatus } from '../../types/mediaVault';
import { SUBDOMAIN_ROUTES } from '../../utils/subdomainRouter';
import { unlockOrClaimVault } from '../../services/driveVaultAuth';

interface VaultLockGateProps {
  subdomainMode: SubdomainMode;
  authStatus: VaultAuthStatus;
  vaultUnlocked: boolean;
  driveConnected: boolean;
  userEmail: string | null;
  onVaultUnlocked: () => void;
  onDriveConnected: (email: string) => void;
  onEnterOfflineBridge?: () => void;
  onReturnAdmin?: () => void;
}

export const VaultLockGate: React.FC<VaultLockGateProps> = ({
  subdomainMode,
  authStatus,
  vaultUnlocked,
  driveConnected,
  userEmail,
  onVaultUnlocked,
  onDriveConnected,
  onEnterOfflineBridge,
  onReturnAdmin,
}) => {
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [busy, setBusy] = useState(false);
  const [driveBusy, setDriveBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const routeMeta = SUBDOMAIN_ROUTES[subdomainMode];
  const isFirstRunClaim = authStatus.requiresFirstRunClaim && !vaultUnlocked;

  const handlePassphraseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (passphrase.trim().length < 6) {
      setError('Passphrase must be at least 6 characters.');
      return;
    }
    if (isFirstRunClaim && passphrase !== confirmPassphrase) {
      setError('Passphrases do not match.');
      return;
    }

    setBusy(true);
    try {
      await unlockOrClaimVault(passphrase.trim());
      setPassphrase('');
      setConfirmPassphrase('');
      onVaultUnlocked();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to unlock vault.');
    } finally {
      setBusy(false);
    }
  };

  const handleContinueVault = () => {
    setError(null);
    onDriveConnected('handfilm.ai@gmail.com');
  };

  return (
    <div className="min-h-[620px] w-full flex items-center justify-center bg-[#09090B] text-zinc-100 p-6">
      <div className="w-full max-w-xl bg-[#111115] border border-white/[0.1] p-8 space-y-6">
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-5">
          <div className="space-y-1.5">
            <div className="text-xs font-mono text-zinc-400 tabular-nums">
              {routeMeta.host} · {routeMeta.accessPolicy}
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
              {routeMeta.sectionTitle}
            </h1>
            <p className="text-sm text-zinc-400 leading-relaxed">
              {routeMeta.description}
            </p>
          </div>
          <div className="w-10 h-10 shrink-0 border border-white/[0.12] bg-[#09090B] flex items-center justify-center text-rose-500">
            <Lock className="w-5 h-5" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs font-mono">
          <div className={`p-3 border ${vaultUnlocked ? 'border-emerald-500/40 bg-emerald-950/20 text-emerald-300' : 'border-white/[0.09] bg-[#09090B] text-zinc-300'}`}>
            <div className="flex items-center justify-between gap-2">
              <span>Step 1 · Vault Passphrase</span>
              <span>{vaultUnlocked ? 'UNLOCKED' : 'LOCKED'}</span>
            </div>
          </div>
          <div className={`p-3 border ${driveConnected ? 'border-emerald-500/40 bg-emerald-950/20 text-emerald-300' : 'border-white/[0.09] bg-[#09090B] text-zinc-400'}`}>
            <div className="flex items-center justify-between gap-2">
              <span>Step 2 · Drive Read Access</span>
              <span>{driveConnected ? 'CONNECTED' : 'PENDING'}</span>
            </div>
          </div>
        </div>

        {error && (
          <div className="p-3 border border-rose-500/50 bg-rose-950/30 text-xs text-rose-200 font-mono">
            {error}
          </div>
        )}

        {!vaultUnlocked ? (
          <form onSubmit={handlePassphraseSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-300">
                {isFirstRunClaim
                  ? 'Claim First-Run Admin Vault Passphrase'
                  : authStatus.configuredViaEnv
                    ? 'Enter Server Vault Passcode'
                    : 'Enter Admin Vault Passphrase'}
              </label>
              <p className="text-xs text-zinc-500">
                {isFirstRunClaim
                  ? 'No VAULT_PASSCODE environment secret is set on this preview instance. Claim a passphrase (hashed via scrypt on the server) to lock the Vault.'
                  : 'Verified strictly on the server before issuing an in-memory Bearer session.'}
              </p>
              <div className="relative pt-1">
                <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 mt-0.5" />
                <input
                  type="password"
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  placeholder="Minimum 6 characters"
                  autoComplete="current-password"
                  className="w-full h-11 pl-10 pr-3 bg-[#09090B] border border-white/[0.12] text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-rose-500"
                />
              </div>
            </div>

            {isFirstRunClaim && (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-300">
                  Confirm Vault Passphrase
                </label>
                <input
                  type="password"
                  value={confirmPassphrase}
                  onChange={(e) => setConfirmPassphrase(e.target.value)}
                  placeholder="Re-enter passphrase"
                  autoComplete="new-password"
                  className="w-full h-11 px-3 bg-[#09090B] border border-white/[0.12] text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-rose-500"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              {onReturnAdmin ? (
                <button
                  type="button"
                  onClick={onReturnAdmin}
                  className="px-4 py-2.5 text-xs font-medium text-zinc-300 bg-[#09090B] border border-white/[0.1] hover:border-white/[0.22] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Back to Admin Cockpit
                </button>
              ) : (
                <span />
              )}
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{busy ? 'Verifying…' : isFirstRunClaim ? 'Claim & Unlock Vault' : 'Unlock Vault'}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-5 pt-1">
            <div className="p-4 border border-white/[0.09] bg-[#09090B] space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-zinc-200">
                <HardDrive className="w-4 h-4 text-rose-500" />
                <span>handfilm.ai@gmail.com Apps Script Vault Ready</span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Vault passphrase verified. Enter the workspace to load folders and media directly from your configured Google Apps Script endpoint.
              </p>
              {userEmail && (
                <div className="text-xs font-mono text-zinc-400 pt-1">
                  Account: {userEmail}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3">
              {onEnterOfflineBridge && (
                <button
                  type="button"
                  onClick={onEnterOfflineBridge}
                  className="px-4 py-2.5 text-xs font-medium text-zinc-300 bg-[#09090B] border border-white/[0.1] hover:border-white/[0.25] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Open R2 &amp; Bridge
                </button>
              )}
              <button
                type="button"
                onClick={handleContinueVault}
                disabled={driveBusy}
                className="h-11 px-5 bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs cursor-pointer whitespace-nowrap shrink-0"
              >
                Enter Drive Vault
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
