import { AuditLogEntry, BrandId } from './types';

export const GENESIS_AUDIT_HASH = 'nx-genesis-00000000';

/**
 * Deterministic 32-bit FNV-1a checksum used for client-side append-only
 * audit log chaining. Isolated inside the browser IndexedDB layer;
 * server-side Cloudflare D1 will replace this with cryptographic HMAC-SHA256.
 */
export function computeAuditHash(payload: string): string {
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i += 1) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `nx-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export function createAuditEntry(params: {
  prevEntry: AuditLogEntry | undefined;
  brandId: BrandId;
  actor: string;
  entityType: AuditLogEntry['entityType'];
  entityId: string;
  action: string;
  summary: string;
  prevVersion?: number;
  nextVersion?: number;
  timestamp?: string;
}): AuditLogEntry {
  const seq = (params.prevEntry?.seq ?? 0) + 1;
  const prevHash = params.prevEntry?.hash ?? GENESIS_AUDIT_HASH;
  const timestamp = params.timestamp ?? new Date().toISOString();
  const id = `aud-${seq}-${timestamp.slice(11, 19).replace(/:/g, '')}`;
  const material = `${seq}|${prevHash}|${timestamp}|${params.brandId}|${params.actor}|${params.entityType}|${params.entityId}|${params.action}|${params.summary}|${params.prevVersion ?? ''}|${params.nextVersion ?? ''}`;
  return {
    id,
    seq,
    timestamp,
    brandId: params.brandId,
    actor: params.actor,
    entityType: params.entityType,
    entityId: params.entityId,
    action: params.action,
    summary: params.summary,
    prevVersion: params.prevVersion,
    nextVersion: params.nextVersion,
    prevHash,
    hash: computeAuditHash(material),
    boundary: 'CLIENT_INDEXEDDB_LOCAL',
  };
}

export function verifyAuditChain(entries: AuditLogEntry[]): {
  valid: boolean;
  checked: number;
  brokenAtSeq?: number;
} {
  if (entries.length === 0) return { valid: true, checked: 0 };
  const asc = [...entries].sort((a, b) => a.seq - b.seq);
  let expectedPrev = asc[0].prevHash;
  for (const e of asc) {
    if (e.prevHash !== expectedPrev) {
      return { valid: false, checked: asc.length, brokenAtSeq: e.seq };
    }
    const material = `${e.seq}|${e.prevHash}|${e.timestamp}|${e.brandId}|${e.actor}|${e.entityType}|${e.entityId}|${e.action}|${e.summary}|${e.prevVersion ?? ''}|${e.nextVersion ?? ''}`;
    const expectedHash = computeAuditHash(material);
    if (e.hash !== expectedHash) {
      return { valid: false, checked: asc.length, brokenAtSeq: e.seq };
    }
    expectedPrev = e.hash;
  }
  return { valid: true, checked: asc.length };
}
