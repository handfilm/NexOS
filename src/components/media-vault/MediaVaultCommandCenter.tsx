import React from 'react';
import { SubdomainMode } from '../../types/mediaVault';
import { NativeVaultApp } from './NativeVaultApp';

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
  return (
    <div className={mode === 'subdomain' ? 'hh-platform-shell min-h-screen bg-[#09090B]' : 'bg-[#09090B]'}>
      <NativeVaultApp
        embedded={mode === 'embedded'}
        initialSubdomain={initialSubdomain}
        onSwitchSubdomain={onSwitchSubdomain}
        onReturnToAdmin={onReturnToAdmin}
      />
    </div>
  );
};
