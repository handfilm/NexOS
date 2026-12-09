import React from 'react';
import { Bot, Play, CheckCircle2, AlertTriangle, Layers } from 'lucide-react';
import { SWARM_AGENTS, SwarmAgentId, SwarmRunResult } from './swarmAgentConfig';

export interface AgenticSwarmHubProps {
  runningAgent: SwarmAgentId | null;
  lastRun: SwarmRunResult | null;
  errorMsg: string | null;
  applying: boolean;
  onRunAgent: (agentId: SwarmAgentId) => void;
  onApplyChanges: () => void;
  onOpenDriveStudio?: () => void;
}

const CHIP_LABELS: Record<string, string> = {
  catalog_cleaner: 'AGT-01 CATALOG',
  channel_router: 'AGT-02 ROUTER',
  promo_launcher: 'AGT-03 PROMO',
  b2b_quoter: 'AGT-04 QUOTER',
  sla_watchdog: 'AGT-05 SLA',
  cod_reconciler: 'AGT-06 COD',
};

export const AgenticSwarmHub: React.FC<AgenticSwarmHubProps> = ({
  runningAgent,
  lastRun,
  errorMsg,
  applying,
  onRunAgent,
  onApplyChanges,
  onOpenDriveStudio,
}) => {
  const isBusy = runningAgent !== null;

  return (
    <div className="space-y-4 font-mono">
      <div className="border border-[#242424] bg-[#111316] p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-[#10b981]" />
          <span className="text-xs font-bold uppercase tracking-wider text-white">6-AGENT SWARM</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {lastRun && !lastRun.applied && (
            <button
              type="button"
              disabled={applying}
              onClick={onApplyChanges}
              className="px-3 py-1.5 bg-[#e11d48] hover:bg-[#be123c] text-white text-[10px] font-bold uppercase flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{applying ? 'APPLYING' : 'APPLY'}</span>
            </button>
          )}
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onRunAgent('all')}
            className="px-3.5 py-1.5 bg-[#10b981] hover:bg-[#059669] disabled:opacity-50 text-black text-[10px] font-bold uppercase flex items-center gap-1.5 cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{runningAgent === 'all' ? 'RUNNING...' : 'RUN ALL'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="border border-[#e11d48] bg-[#e11d48]/10 px-3 py-2 text-xs text-[#e11d48] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span className="truncate">{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {SWARM_AGENTS.map((agt) => {
          const isThisRunning = runningAgent === agt.id || runningAgent === 'all';
          const matchedStep = lastRun?.steps?.find(
            (s) => s.agentId === agt.id || s.agentName?.toLowerCase().includes(agt.name.split(' ')[0].toLowerCase())
          );
          const dotColor = isThisRunning
            ? 'bg-[#eab308] animate-pulse'
            : matchedStep
              ? 'bg-[#10b981]'
              : agt.accent === 'crimson'
                ? 'bg-[#e11d48]'
                : 'bg-zinc-500';

          return (
            <div
              key={agt.id}
              className={`border bg-[#111316] px-3 py-2.5 flex items-center justify-between gap-3 ${
                matchedStep ? 'border-[#10b981]/40' : 'border-[#242424]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} />
                <span className="text-[11px] font-bold uppercase text-white truncate">
                  {CHIP_LABELS[agt.id] || agt.code}
                </span>
              </div>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => onRunAgent(agt.id)}
                className="px-2.5 py-1 border border-[#242424] bg-[#0a0a0a] hover:border-[#10b981] disabled:opacity-50 text-[10px] font-bold uppercase text-zinc-200 inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Play className="w-3 h-3 text-[#10b981]" />
                <span>{isThisRunning ? '...' : 'RUN'}</span>
              </button>
            </div>
          );
        })}
      </div>

      {lastRun && (
        <div className="border border-[#242424] bg-[#111316] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2 border-b border-[#242424] pb-2">
            <span className="text-[10px] text-[#10b981] font-bold uppercase">
              SWARM LOG · {lastRun.runId}
            </span>
            <span className="text-[10px] text-zinc-400 tabular-nums">
              {lastRun.modelUsed || 'gemini-flash'} · {new Date(lastRun.executedAt).toLocaleTimeString()}
            </span>
          </div>

          <div className="space-y-1 max-h-48 overflow-y-auto">
            {(lastRun.steps || []).map((st, idx) => (
              <div key={`${st.agentId}-${idx}`} className="bg-[#0a0a0a] border border-[#242424] px-2.5 py-1.5 flex items-center justify-between gap-2 text-[10px]">
                <span className="text-[#10b981] font-bold uppercase shrink-0">{st.agentName}</span>
                <span className="text-zinc-300 truncate flex-1">{st.finding}</span>
                {typeof st.impactCount === 'number' && (
                  <span className="px-1.5 py-0.5 bg-[#111316] border border-[#242424] text-[9px] text-zinc-300 shrink-0 tabular-nums">
                    {st.impactCount}
                  </span>
                )}
              </div>
            ))}
          </div>

          {onOpenDriveStudio && (
            <div className="flex justify-end">
              <button type="button" onClick={onOpenDriveStudio} className="px-3 py-1 border border-[#242424] bg-[#0a0a0a] hover:border-[#10b981] text-[10px] uppercase text-zinc-200 cursor-pointer">
                DRIVE STUDIO &rarr;
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
