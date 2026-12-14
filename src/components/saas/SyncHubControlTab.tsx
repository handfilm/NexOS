import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  Lock,
  Radio,
  RefreshCw,
  RotateCcw,
  Users,
} from 'lucide-react';
import {
  type SyncStatusSummaryResponse,
  fetchSyncStatus,
  flushPosOutboxSales,
  isFirebaseUserSignedIn,
  listPosOutboxSales,
  logSyncOutboxEventClient,
  reconcileSyncEventClient,
} from '../../engine/commerceApiClient';
import { useRealtimeSyncHub } from '../../engine/liveVoiceClient';
import { useRealDataVault } from '../../engine/realDataVault';
import { useBuilderStore } from '../../store/builderStore';

interface SyncHubControlTabProps {
  tenantId: string;
  signedIn: boolean;
}

export const SyncHubControlTab: React.FC<SyncHubControlTabProps> = ({ tenantId, signedIn }) => {
  const { state, dispatch } = useBuilderStore();
  const vault = useRealDataVault();
  const bn = state.locale === 'bn';

  const wsHub = useRealtimeSyncHub(tenantId, 'sync-hub', signedIn);
  const [statusData, setStatusData] = useState<SyncStatusSummaryResponse | null>(null);
  const [posOutboxCount, setPosOutboxCount] = useState(0);
  const [busy, setBusy] = useState(false);

  const refreshAll = async () => {
    const outbox = await listPosOutboxSales().catch(() => []);
    setPosOutboxCount(outbox.length);
    if (!isFirebaseUserSignedIn()) return;
    setBusy(true);
    try {
      const res = await fetchSyncStatus(tenantId);
      setStatusData(res);
    } catch (err) {
      dispatch({
        type: 'SET_TOAST',
        payload: err instanceof Error ? err.message : 'Unable to fetch sync status',
      });
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void refreshAll();
  }, [tenantId, signedIn, wsHub.deltas.length]);

  const handleLogVaultHeartbeat = async () => {
    if (!signedIn) return;
    setBusy(true);
    try {
      await logSyncOutboxEventClient(tenantId, {
        entityType: 'vault_snapshot',
        entityId: `vault-${Date.now().toString(36)}`,
        sourceTier: 'vault',
        operation: 'snapshot:checksum',
        status: 'synced',
        payloadJson: {
          productsCount: vault.stats.productsCount,
          ordersCount: vault.stats.ordersCount,
          customersCount: vault.stats.customersCount,
          suppliersCount: vault.stats.suppliersCount,
        },
      });
      await refreshAll();
      dispatch({
        type: 'SET_TOAST',
        payload: bn ? '৩-স্তর সিঙ্ক চেকসাম লগ হয়েছে' : '3-Tier Sync snapshot recorded to Cloud SQL',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleReplayPosOutbox = async () => {
    if (!signedIn) return;
    setBusy(true);
    try {
      const res = await flushPosOutboxSales(tenantId);
      await refreshAll();
      dispatch({
        type: 'SET_TOAST',
        payload: bn
          ? `${res.syncedKeys.length}টি আউটবক্স এন্ট্রি রিপ্লে সম্পন্ন`
          : `Replayed ${res.syncedKeys.length} offline outbox entries`,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleResolve = async (
    eventId: string,
    resolution: 'keep_sql' | 'keep_vault' | 'replay_outbox'
  ) => {
    setBusy(true);
    try {
      await reconcileSyncEventClient(tenantId, eventId, resolution);
      await refreshAll();
      dispatch({
        type: 'SET_TOAST',
        payload: `Conflict resolved: ${resolution.toUpperCase()}`,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* 3-Tier Telemetry Strip */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-lg bg-[#06060b] border border-white/[0.09] space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
            <span>TIER 1 · LOCAL VAULT</span>
            <Database className="w-3.5 h-3.5 text-[#facc15]" />
          </div>
          <div className="text-base font-bold font-mono text-white tabular-nums">
            {vault.stats.productsCount} SKUs · {vault.stats.suppliersCount.toLocaleString()} Sup
          </div>
          <div className="text-[11px] font-mono text-zinc-500">
            {vault.stats.customersCount.toLocaleString()} customers · {posOutboxCount} POS outbox
          </div>
        </div>

        <div className="p-3.5 rounded-lg bg-[#06060b] border border-white/[0.09] space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
            <span>TIER 2 · WS PRESENCE</span>
            <Radio className={`w-3.5 h-3.5 ${wsHub.connected ? 'text-[#10b981]' : 'text-zinc-500'}`} />
          </div>
          <div className="text-base font-bold font-mono text-white tabular-nums">
            {wsHub.connected ? (bn ? 'লাইভ সংযুক্ত' : 'WS LIVE') : (bn ? 'অপেক্ষমাণ' : 'STANDBY')} · {wsHub.operators.length} Ops
          </div>
          <div className="text-[11px] font-mono text-zinc-500">
            {wsHub.locks.length} {bn ? 'সক্রিয় লক' : 'active locks'} · {wsHub.deltas.length} deltas
          </div>
        </div>

        <div className="p-3.5 rounded-lg bg-[#06060b] border border-white/[0.09] space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
            <span>TIER 3 · CLOUD SQL ACID</span>
            <CheckCircle2 className={`w-3.5 h-3.5 ${statusData?.sqlConnected ? 'text-[#10b981]' : 'text-zinc-500'}`} />
          </div>
          <div className="text-base font-bold font-mono text-[#10b981] tabular-nums">
            {statusData ? `${statusData.counts.orders} Orders · ${statusData.counts.rfqs} RFQs` : '—'}
          </div>
          <div className="text-[11px] font-mono text-zinc-500">
            {statusData ? `${statusData.counts.products} SQL SKUs · ${statusData.counts.creativeAssets} Assets` : 'PostgreSQL europe-west2'}
          </div>
        </div>

        <div className="p-3.5 rounded-lg bg-[#06060b] border border-white/[0.09] space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
            <span>CONFLICTS &amp; OUTBOX</span>
            <AlertTriangle className={`w-3.5 h-3.5 ${(statusData?.conflictCount || 0) > 0 ? 'text-[#e11d48]' : 'text-zinc-500'}`} />
          </div>
          <div className="text-base font-bold font-mono text-white tabular-nums">
            {statusData?.conflictCount || 0} Conflicts · {statusData?.pendingCount || 0} Pending
          </div>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              disabled={!signedIn || busy}
              onClick={() => void handleLogVaultHeartbeat()}
              className="px-2 py-1 rounded bg-[#0d0d16] border border-white/15 text-[10px] font-mono text-zinc-200 cursor-pointer disabled:opacity-40"
            >
              {bn ? 'চেকপয়েন্ট' : 'Checkpoint'}
            </button>
            {posOutboxCount > 0 && (
              <button
                type="button"
                disabled={!signedIn || busy}
                onClick={() => void handleReplayPosOutbox()}
                className="px-2 py-1 rounded bg-[#10b981] text-[#050507] text-[10px] font-bold cursor-pointer"
              >
                {bn ? 'রিপ্লে আউটবক্স' : 'Replay Outbox'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Live WebSocket Presence + Conflict & Outbox Diff Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 p-4 rounded-lg bg-[#06060b] border border-white/[0.09] space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <Users className="w-4 h-4 text-[#10b981]" />
              <span>{bn ? 'লাইভ অপারেটর ও ডেল্টা স্ট্রিম' : 'Live Operators & WebSocket Deltas'}</span>
            </div>
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="text-[11px] font-mono text-zinc-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${busy ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          <div className="space-y-1.5">
            {wsHub.operators.map((op) => (
              <div
                key={op.uid}
                className="p-2 rounded bg-[#0d0d16] border border-white/[0.07] flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-semibold text-white">{op.displayName}</div>
                  <div className="text-[10px] font-mono text-zinc-400">{op.email}</div>
                </div>
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-mono text-[10px]">
                  {op.activeSurface}
                </span>
              </div>
            ))}
            {wsHub.operators.length === 0 && (
              <div className="text-xs text-zinc-500 py-2">
                {signedIn
                  ? bn
                    ? 'সিঙ্ক হাব সক্রিয় হচ্ছে...'
                    : 'Connecting operator presence...'
                  : bn
                    ? 'লাইভ সিঙ্কের জন্য অপারেটর সেশন চালু করুন'
                    : 'Connect operator session for live WebSocket presence.'}
              </div>
            )}
          </div>

          {wsHub.locks.length > 0 && (
            <div className="pt-2 border-t border-white/[0.07] space-y-1 text-[11px] font-mono">
              <div className="text-zinc-400 flex items-center gap-1">
                <Lock className="w-3 h-3 text-[#facc15]" />
                <span>ACTIVE WORKSPACE LOCKS</span>
              </div>
              {wsHub.locks.map((lk) => (
                <div key={lk.resourceKey} className="flex justify-between text-zinc-300">
                  <span>{lk.resourceKey}</span>
                  <span className="text-zinc-500">{lk.holderEmail}</span>
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-white/[0.07] space-y-1.5">
            <div className="text-[11px] font-mono text-zinc-400 flex items-center gap-1.5">
              <Activity className="w-3 h-3 text-[#facc15]" />
              <span>REAL-TIME DELTA STREAM</span>
            </div>
            <div className="max-h-44 overflow-y-auto space-y-1 text-[11px] font-mono">
              {wsHub.deltas.map((d) => (
                <div key={d.id} className="p-2 rounded bg-[#090912] border border-white/[0.05] flex items-center justify-between gap-2">
                  <span className="truncate text-zinc-200">
                    <span className="text-[#facc15] uppercase">{d.sourceTier}</span> · {d.operation} ({d.entityId})
                  </span>
                  <span className="text-zinc-500 shrink-0">{d.timestamp.slice(11, 19)}</span>
                </div>
              ))}
              {wsHub.deltas.length === 0 && (
                <div className="text-zinc-500 py-2">No delta events streamed in this session yet.</div>
              )}
            </div>
          </div>
        </div>

        {/* Outbox Queue & Conflict Diff Inspector */}
        <div className="lg:col-span-7 p-4 rounded-lg bg-[#06060b] border border-white/[0.09] space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold text-white">
              {bn ? 'আউটবক্স কিউ ও কনফ্লিক্ট ইন্সপেক্টর' : 'Cloud SQL Outbox & Conflict Diff Inspector'}
            </div>
            <span className="text-[11px] font-mono text-zinc-400">
              {statusData?.events.length || 0} events
            </span>
          </div>

          <div className="divide-y divide-white/[0.06] border border-white/[0.07] rounded max-h-96 overflow-y-auto">
            {(statusData?.events || []).map((ev) => (
              <div key={ev.id} className="p-3 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-mono">
                    <span className="text-[#facc15] font-bold">{ev.operation}</span> ·{' '}
                    <span className="text-white">{ev.entityType}</span> ({ev.entityId})
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase ${
                      ev.status === 'conflict'
                        ? 'bg-rose-500/20 text-rose-300'
                        : ev.status === 'pending'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {ev.status}
                  </span>
                </div>

                {ev.conflictDiffJson && (
                  <pre className="p-2 rounded bg-[#0a0a12] text-[10px] font-mono text-zinc-300 overflow-x-auto">
                    {JSON.stringify(ev.conflictDiffJson, null, 2)}
                  </pre>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono text-zinc-500">
                    {ev.sourceTier} · {ev.createdAt.slice(0, 19).replace('T', ' ')}
                    {ev.resolution ? ` · resolved: ${ev.resolution}` : ''}
                  </span>
                  {(ev.status === 'conflict' || ev.status === 'pending') && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleResolve(ev.id, 'keep_sql')}
                        className="px-2 py-1 rounded bg-[#10b981] text-[#050507] font-bold text-[10px] cursor-pointer"
                      >
                        Keep SQL
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleResolve(ev.id, 'keep_vault')}
                        className="px-2 py-1 rounded bg-[#facc15] text-[#050507] font-bold text-[10px] cursor-pointer"
                      >
                        Keep Vault
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleResolve(ev.id, 'replay_outbox')}
                        className="px-2 py-1 rounded bg-[#0d0d16] border border-white/15 text-zinc-200 text-[10px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-2.5 h-2.5" />
                        Replay
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {(!statusData || statusData.events.length === 0) && (
              <div className="p-6 text-center text-xs text-zinc-500">
                {bn
                  ? 'সব স্তর সিঙ্ক অবস্থায় আছে। উপরের Checkpoint ক্লিক করে নমুনা সিঙ্ক ইভেন্ট দেখুন।'
                  : 'All 3 tiers aligned cleanly. Click Checkpoint above to log a live 3-tier audit event.'}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
