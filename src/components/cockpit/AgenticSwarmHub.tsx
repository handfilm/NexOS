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
      <div className="border border-[#242424] bg-[#121212] p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Bot className="w-4 h-4 text-[#10b981]" />
            <span className="text-xs font-bold uppercase tracking-wider text-white">
              AUTONOMOUS 6-AGENT OPERATIONS SWARM
            </span>
          </div>
          <p className="text-[11px] text-zinc-400">
            Executes real catalog classification, Arutemika/B2B/Shop Vault routing, promo drafting, 3-tier FOB pricing, SLA escalation &amp; COD auditing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {lastRun && !lastRun.applied && (
            <button
              type="button"
              disabled={applying}
              onClick={onApplyChanges}
              className="px-3 py-1.5 bg-[#e11d48] hover:bg-[#be123c] text-white text-[11px] font-bold uppercase flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{applying ? 'Applying...' : 'Apply Agent Changes'}</span>
            </button>
          )}
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onRunAgent('all')}
            className="px-3.5 py-1.5 bg-[#10b981] hover:bg-[#059669] disabled:opacity-50 text-black text-[11px] font-bold uppercase flex items-center gap-1.5 cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{runningAgent === 'all' ? 'Chaining 6 Agents...' : 'Run Full 6-Agent Swarm'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="border border-[#e11d48] bg-[#e11d48]/10 px-3 py-2 text-xs text-[#e11d48] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {SWARM_AGENTS.map((agt) => {
          const isThisRunning = runningAgent === agt.id || runningAgent === 'all';
          const matchedStep = lastRun?.steps?.find(
            (s) => s.agentId === agt.id || s.agentName?.toLowerCase().includes(agt.name.split(' ')[0].toLowerCase())
          );
          const borderAccent = agt.accent === 'crimson' ? 'border-[#e11d48]/40' : 'border-[#10b981]/40';

          return (
            <div key={agt.id} className={`border bg-[#121212] p-3 flex flex-col justify-between gap-3 ${matchedStep ? borderAccent : 'border-[#242424]'}`}>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-1.5 py-0.5 border border-[#242424] bg-[#0a0a0a] text-[9px] text-zinc-400">
                    {agt.code} · {agt.scope}
                  </span>
                  {matchedStep && (
                    <span className="text-[9px] font-bold uppercase text-[#10b981]">
                      {matchedStep.status || 'COMPLETED'}
                    </span>
                  )}
                </div>
                <div className="text-xs font-bold uppercase text-white">{agt.name}</div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">{agt.summary}</p>
                {matchedStep && (
                  <div className="mt-2 p-2 bg-[#0a0a0a] border border-[#242424] text-[10px] text-zinc-200 leading-relaxed">
                    {matchedStep.finding}
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => onRunAgent(agt.id)}
                className="w-full py-1.5 border border-[#242424] bg-[#0a0a0a] hover:border-[#10b981] disabled:opacity-50 text-[10px] font-bold uppercase text-zinc-200 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3 h-3 text-[#10b981]" />
                <span>{isThisRunning ? 'Executing...' : `Run ${agt.code}`}</span>
              </button>
            </div>
          );
        })}
      </div>

      {lastRun && (
        <div className="border border-[#242424] bg-[#121212] p-3 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242424] pb-2">
            <div>
              <div className="text-[10px] text-[#10b981] font-bold uppercase">
                LIVE SWARM EXECUTION LOG · {lastRun.runId}
              </div>
              <div className="text-xs text-white mt-0.5">{lastRun.summary}</div>
            </div>
            <div className="text-[10px] text-zinc-400 tabular-nums">
              {lastRun.modelUsed || 'gemini-flash'} · {new Date(lastRun.executedAt).toLocaleTimeString()}
            </div>
          </div>

          <div className="space-y-1.5 max-h-60 overflow-y-auto">
            {(lastRun.steps || []).map((st, idx) => (
              <div key={`${st.agentId}-${idx}`} className="bg-[#0a0a0a] border border-[#242424] px-2.5 py-2 flex items-start justify-between gap-2 text-[11px]">
                <div>
                  <span className="text-[#10b981] font-bold uppercase mr-2">[{st.agentName}]</span>
                  <span className="text-zinc-200">{st.finding}</span>
                </div>
                {typeof st.impactCount === 'number' && (
                  <span className="px-1.5 py-0.5 bg-[#121212] border border-[#242424] text-[9px] text-zinc-300 shrink-0 tabular-nums">
                    {st.impactCount} items
                  </span>
                )}
              </div>
            ))}
          </div>

          {(lastRun.promoDraft || lastRun.slaEscalationDraft || lastRun.codAuditSummary) && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-1">
              {lastRun.promoDraft && (
                <div className="bg-[#0a0a0a] border border-[#242424] p-2.5 space-y-1">
                  <div className="text-[9px] text-[#10b981] uppercase font-bold">Promo Broadcast Draft</div>
                  <div className="text-[10px] text-zinc-300 leading-relaxed">{lastRun.promoDraft}</div>
                </div>
              )}
              {lastRun.slaEscalationDraft && (
                <div className="bg-[#0a0a0a] border border-[#242424] p-2.5 space-y-1">
                  <div className="text-[9px] text-[#e11d48] uppercase font-bold">SLA Watchdog Escalation</div>
                  <div className="text-[10px] text-zinc-300 leading-relaxed">{lastRun.slaEscalationDraft}</div>
                </div>
              )}
              {lastRun.codAuditSummary && (
                <div className="bg-[#0a0a0a] border border-[#242424] p-2.5 space-y-1">
                  <div className="text-[9px] text-amber-400 uppercase font-bold">COD Reconciliation Audit</div>
                  <div className="text-[10px] text-zinc-300 leading-relaxed">{lastRun.codAuditSummary}</div>
                </div>
              )}
            </div>
          )}

          {onOpenDriveStudio && (
            <div className="flex justify-end pt-1">
              <button type="button" onClick={onOpenDriveStudio} className="px-3 py-1.5 border border-[#242424] bg-[#0a0a0a] hover:border-[#10b981] text-[10px] uppercase text-zinc-200 cursor-pointer">
                Inspect Staged Products in Drive Studio &rarr;
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
