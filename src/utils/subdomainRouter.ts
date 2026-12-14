import { SubdomainMode, SubdomainRouteMeta } from '../types/mediaVault';

export const SUBDOMAIN_ROUTES: Record<SubdomainMode, SubdomainRouteMeta> = {
  admin: {
    mode: 'admin',
    host: 'admin.handsandhead.com',
    label: 'Admin Cockpit',
    sectionTitle: 'Hands & Head Command Center',
    description: 'Unified commerce, supply chain, and integrated Media Vault inside the main operator console.',
    accessPolicy: 'Operator RBAC + Vault Gate',
  },
  xvideos: {
    mode: 'xvideos',
    host: 'xvideos.handsandhead.com',
    label: 'Vault Command',
    sectionTitle: 'Media Vault Command Deck',
    description: 'Password-locked full-screen master media console combining 5 TB Drive browsing, range playback, and HANDFILM dispatch.',
    accessPolicy: 'Server Passphrase + Google OAuth',
  },
  vault: {
    mode: 'vault',
    host: 'vault.xvideos.handsandhead.com',
    label: '5 TB Explorer',
    sectionTitle: '5 TB Google Drive Vault Explorer',
    description: 'Paginated nested folder traversal, MIME and multi-GB size filtering, and metadata index cache.',
    accessPolicy: 'Server Passphrase + Google OAuth',
  },
  stream: {
    mode: 'stream',
    host: 'stream.xvideos.handsandhead.com',
    label: 'Screening Deck',
    sectionTitle: 'Real-Time Range Screening Deck',
    description: 'HTTP 206 byte-range video streaming with frame/timecode scrubbing, IN/OUT trim handles, and Cue markers.',
    accessPolicy: 'Server Passphrase + Scoped Stream Ticket',
  },
  r2: {
    mode: 'r2',
    host: 'xvideos-r2.handsandhead.com',
    label: 'R2 Edge Cache',
    sectionTitle: 'Cloudflare R2 Edge Streaming Origin',
    description: 'Zero-egress hot cache for promoted clips, manifest registry, and edge byte-range verification.',
    accessPolicy: 'Signed Edge Token + Strict Origin CORS',
  },
  bridge: {
    mode: 'bridge',
    host: 'bridge.xvideos.handsandhead.com',
    label: 'HANDFILM Bridge',
    sectionTitle: 'HANDFILM Ecosystem Import Bridge',
    description: 'Structured clip and marker handoff into Storyboard, Cue, gapcut, and gapshot via Bridge, postMessage, and deep-links.',
    accessPolicy: 'Allowlisted *.handsandhead.com Origins',
  },
  deeper: {
    mode: 'deeper',
    host: 'deeper.handsandhead.com',
    label: 'Deeper Engine',
    sectionTitle: 'Deeper Media Engine',
    description: 'Dedicated deeper.handsandhead.com video engine and archive routing node.',
    accessPolicy: 'Vault Passphrase + Apps Script Drive Sync',
  },
  lab: {
    mode: 'lab',
    host: 'lab.handsandhead.com',
    label: 'Lab Engine',
    sectionTitle: 'Hands & Head Media Lab',
    description: 'Experimental lab.handsandhead.com playback, clipping, and pipeline sandbox.',
    accessPolicy: 'Vault Passphrase + Apps Script Drive Sync',
  },
};

export function detectSubdomainMode(explicitHost?: string): SubdomainMode {
  if (typeof window === 'undefined' && !explicitHost) return 'admin';

  try {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const override = (params.get('vault_host') || params.get('subdomain') || '').toLowerCase().trim();
      if (override) {
        if (override === 'xvideos' || override.startsWith('xvideos.handsandhead')) return 'xvideos';
        if (override === 'vault' || override.startsWith('vault.xvideos')) return 'vault';
        if (override === 'stream' || override.startsWith('stream.xvideos')) return 'stream';
        if (override === 'r2' || override.startsWith('xvideos-r2')) return 'r2';
        if (override === 'bridge' || override.startsWith('bridge.xvideos')) return 'bridge';
        if (override === 'deeper' || override.startsWith('deeper.handsandhead')) return 'deeper';
        if (override === 'lab' || override.startsWith('lab.handsandhead')) return 'lab';
        if (override === 'admin') return 'admin';
      }
      if (params.has('handfilm_import')) return 'bridge';
    }

    const host = (explicitHost || (typeof window !== 'undefined' ? window.location.hostname : '')).toLowerCase().trim();
    if (!host) return 'admin';
    if (host.startsWith('vault.xvideos.')) return 'vault';
    if (host.startsWith('stream.xvideos.')) return 'stream';
    if (host.startsWith('bridge.xvideos.')) return 'bridge';
    if (host.startsWith('xvideos-r2.')) return 'r2';
    if (host.startsWith('xvideos.')) return 'xvideos';
    if (host.startsWith('deeper.')) return 'deeper';
    if (host.startsWith('lab.')) return 'lab';
    return 'admin';
  } catch {
    return 'admin';
  }
}

export function isDedicatedVaultSubdomain(mode: SubdomainMode): boolean {
  return mode !== 'admin';
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val >= 100 || idx === 0 ? val.toFixed(0) : val.toFixed(2)} ${units[idx]}`;
}

export function formatTimecode(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00:00.00';
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const secs = Math.floor(sec % 60);
  const cs = Math.floor((sec - Math.floor(sec)) * 100);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}.${pad(cs)}`;
}
