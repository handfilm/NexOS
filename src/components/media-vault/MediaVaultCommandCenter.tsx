import React, { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import {
  SubdomainMode,
  VaultAuthStatus,
} from '../../types/mediaVault';
import {
  disconnectGoogleDrive,
  fetchVaultAuthStatus,
  getDriveAccessToken,
  getVaultBearerToken,
  lockMediaVault,
  subscribeDriveAuth,
} from '../../services/driveVaultAuth';
import { clearDriveFolderCache } from '../../services/mediaVaultApi';
import { VaultLockGate } from './VaultLockGate';
import { DopamineDrivePanel } from './DopamineDrivePanel';

interface MediaVaultCommandCenterProps {
  mode?: 'embedded' | 'subdomain';
  initialSubdomain?: SubdomainMode;
  onSwitchSubdomain?: (mode: SubdomainMode) => void;
  onReturnToAdmin?: () => void;
}

export const MediaVaultCommandCenter: React.FC<MediaVaultCommandCenterProps> = ({
  mode = 'embedded',
  initialSubdomain = 'xvideos',
  onSwitchSubdomain,
  onReturnToAdmin,
}) => {
  const [subdomainMode, setSubdomainMode] = useState<SubdomainMode>(initialSubdomain);
  const [utilityTabRequest, setUtilityTabRequest] = useState<{
    tab: 'filters' | 'logs' | 'retries' | 'json' | 'adapters' | null;
    seq: number;
  } | null>(null);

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
  const [allowSubdomainSandbox, setAllowSubdomainSandbox] = useState(false);

  useEffect(() => {
    setSubdomainMode(initialSubdomain);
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

  const handleLockVault = async () => {
    await lockMediaVault();
    await disconnectGoogleDrive().catch(() => {});
    clearDriveFolderCache();
    setVaultUnlocked(false);
    setDriveConnected(false);
    setAllowSubdomainSandbox(false);
    const nextStatus = await fetchVaultAuthStatus().catch(() => null);
    if (nextStatus) setAuthStatus(nextStatus);
  };

  const handleSubdomainSwitch = (next: SubdomainMode) => {
    if (next === 'admin' && onReturnToAdmin) {
      onReturnToAdmin();
      return;
    }
    setSubdomainMode(next);
    if (onSwitchSubdomain) {
      onSwitchSubdomain(next);
    }
  };

  const showSubdomainGate = mode === 'subdomain' && !vaultUnlocked && !allowSubdomainSandbox;

  return (
    <div className={`${mode === 'subdomain' ? 'hh-platform-shell min-h-screen' : ''} bg-[#09090B] text-zinc-100 flex flex-col`}>
      {/* 3-Zone Top Bar Contract (Wordmark — 4 concise 1-2 word links — 1 primary action) */}
      <header className="h-14 px-6 border-b border-white/[0.09] bg-[#0B0B0F] flex items-center justify-between gap-8 shrink-0">
        <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
          Dopamine Vault
        </span>

        <nav className="hidden md:flex items-center gap-6 text-xs font-medium">
          {[
            { id: null, label: 'Player' },
            { id: 'filters' as const, label: 'Filters' },
            { id: 'logs' as const, label: 'Logs' },
            { id: 'retries' as const, label: 'Retries' },
            { id: 'json' as const, label: 'Raw JSON' },
          ].map((link) => (
            <button
              key={link.label}
              type="button"
              onClick={() => setUtilityTabRequest((prev) => ({ tab: link.id, seq: (prev?.seq || 0) + 1 }))}
              className="py-1 text-zinc-400 hover:text-white cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              {link.label}
            </button>
          ))}
        </nav>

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
              Admin
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setUtilityTabRequest((prev) => ({ tab: 'adapters', seq: (prev?.seq || 0) + 1 }))}
              className="px-4 py-2 text-xs font-semibold text-zinc-950 bg-zinc-100 hover:bg-white cursor-pointer whitespace-nowrap shrink-0"
            >
              Drive Auth
            </button>
          )}
        </div>
      </header>

      <div className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
        {showSubdomainGate ? (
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
            onEnterOfflineBridge={() => setAllowSubdomainSandbox(true)}
            onReturnAdmin={onReturnToAdmin}
          />
        ) : (
          <DopamineDrivePanel
            vaultUnlocked={vaultUnlocked}
            authStatus={authStatus}
            driveConnected={driveConnected}
            driveUserEmail={userEmail}
            activeSubdomain={subdomainMode}
            onSwitchSubdomain={handleSubdomainSwitch}
            onVaultUnlocked={() => {
              setVaultUnlocked(true);
              fetchVaultAuthStatus().then(setAuthStatus).catch(() => {});
            }}
            onDriveConnected={(email) => {
              setUserEmail(email || null);
              setDriveConnected(true);
            }}
            utilityTabRequest={utilityTabRequest}
          />
        )}
      </div>
    </div>
  );
};
