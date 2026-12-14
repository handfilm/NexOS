import { EventEmitter } from 'node:events';

export interface ServerSyncDeltaEvent {
  id: string;
  tenantId: string;
  entityType: 'order' | 'product' | 'stock' | 'rfq' | 'creative' | 'barcode' | 'sync' | 'lock';
  entityId: string;
  operation: string;
  sourceTier: 'vault' | 'firestore' | 'sql' | 'pos' | 'ai';
  payload?: Record<string, unknown>;
  actorEmail?: string;
  timestamp: string;
}

const bus = new EventEmitter();
bus.setMaxListeners(100);

const RECENT_DELTAS: ServerSyncDeltaEvent[] = [];

export function emitServerSyncDelta(
  input: Omit<ServerSyncDeltaEvent, 'id' | 'timestamp'>
): ServerSyncDeltaEvent {
  const ev: ServerSyncDeltaEvent = {
    id: `delta_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    ...input,
  };
  RECENT_DELTAS.unshift(ev);
  if (RECENT_DELTAS.length > 100) {
    RECENT_DELTAS.length = 100;
  }
  bus.emit('delta', ev);
  return ev;
}

export function onServerSyncDelta(
  handler: (event: ServerSyncDeltaEvent) => void
): () => void {
  bus.on('delta', handler);
  return () => bus.off('delta', handler);
}

export function getRecentServerSyncDeltas(limitCount = 30): ServerSyncDeltaEvent[] {
  return RECENT_DELTAS.slice(0, limitCount);
}
