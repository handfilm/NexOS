import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Loader2,
  RotateCcw,
  Sparkles,
  Square,
  Terminal,
  X,
} from 'lucide-react';
import { useBuilderStore } from '../../store/builderStore';
import { formatSafeError } from '../../utils/safeError';

interface SwarmLiveStreamPanelProps {
  compact?: boolean;
}

export const SwarmLiveStreamPanel: React.FC<SwarmLiveStreamPanelProps> = ({
  compact = false,
}) => {
  const {
    state,
    dispatch,
    abortSwarmStream,
    revertSwarmRun,
    escalateToGemini,
    executeSwarmDirective,
  } = useBuilderStore();

  const run = state.swarm.streamRun;
  const [expandedTools, setExpandedTools] = useState<Record<string, boolean>>({});

  if (!run) return null;

  const bn = state.locale === 'bn' || run.detectedLang === 'bn';
  const isStreaming =
    run.status === 'preflight' || run.status === 'streaming' || run.status === 'awaiting_tools';
  const snapshot = (state.swarm.rollbackSnapshots || []).find(
    (s) => s.runId === run.snapshotId
  );
  const canRevert = Boolean(snapshot && !snapshot.reverted && run.diffs.length > 0 && !isStreaming);
  const isReverted = Boolean(snapshot?.reverted);

  const toggleToolExpand = (id: string) => {
    setExpandedTools((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const phaseText = bn ? run.phaseLabelBn : run.phaseLabelEn;
  const engineLabel =
    run.brainUsed === 'hybrid'
      ? 'HYBRID AUTO'
      : run.brainUsed === 'cloud'
        ? 'CLOUD GEMINI'
        : 'LOCAL BRAIN';

  const contextTokens = [
    engineLabel,
    `${run.totalElapsedMs}ms`,
    `Vault ${run.localLatencyMs}ms`,
    run.detectedLang.toUpperCase(),
    run.hasVisionAttachment ? 'Vision Frame' : null,
    run.hasVoiceInput ? 'Voice Input' : null,
  ].filter(Boolean);

  return (
    <section
      aria-label={bn ? 'লাইভ সোয়ার্ম এক্সিকিউশন স্ট্রিম' : 'Live Swarm Execution Stream'}
      className={`rounded-xl bg-[#08080e] border border-white/[0.11] overflow-hidden ${
        compact ? 'text-xs' : ''
      }`}
    >
      {/* Header Bar */}
      <div className="px-4 py-3 bg-[#0d0d16] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0 flex items-center gap-2.5">
          {isStreaming ? (
            <Loader2 className="w-4 h-4 text-[#facc15] animate-spin shrink-0" />
          ) : run.status === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-[#e11d48] shrink-0" />
          ) : isReverted ? (
            <RotateCcw className="w-4 h-4 text-zinc-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[#10b981] shrink-0" />
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-zinc-100 truncate">
                {run.activeAgent || 'ORCHESTRATOR'}
              </span>
              <span className="text-[11px] font-mono text-zinc-400 tabular-nums truncate">
                {contextTokens.join(' · ')}
              </span>
            </div>
            <div className="text-[11px] text-zinc-400 truncate mt-0.5">{phaseText}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {isStreaming && (
            <button
              type="button"
              onClick={abortSwarmStream}
              className="h-7 px-2.5 rounded-lg bg-[#181822] hover:bg-[#e11d48] border border-white/[0.12] text-zinc-200 hover:text-white text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <Square className="w-3 h-3" />
              <span>{bn ? 'থামান' : 'Stop'}</span>
            </button>
          )}

          {canRevert && run.snapshotId && (
            <button
              type="button"
              onClick={() => revertSwarmRun(run.snapshotId!)}
              className="h-7 px-2.5 rounded-lg bg-[#14141d] hover:bg-white/[0.08] border border-white/[0.14] text-[#facc15] text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{bn ? 'রান রিভার্ট' : 'Revert Run'}</span>
            </button>
          )}

          {isReverted && (
            <span className="text-[11px] font-mono text-emerald-400 px-1.5 whitespace-nowrap">
              {bn ? 'রিভার্ট সম্পন্ন' : 'Reverted'}
            </span>
          )}

          {run.canEscalateToGemini && !isStreaming && (
            <button
              type="button"
              onClick={() => escalateToGemini(run.prompt)}
              className="h-7 px-2.5 rounded-lg bg-[#e11d48] hover:bg-[#be123c] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <Sparkles className="w-3 h-3" />
              <span>{bn ? 'জেমিনিতে পাঠান' : 'Escalate to Gemini'}</span>
            </button>
          )}

          {!isStreaming && (
            <button
              type="button"
              onClick={() => dispatch({ type: 'SWARM_SET_STREAM_RUN', payload: null })}
              aria-label={bn ? 'বন্ধ করুন' : 'Dismiss stream output'}
              className="w-7 h-7 rounded-lg bg-[#14141d] border border-white/[0.08] text-zinc-400 hover:text-zinc-100 flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="p-4 space-y-3.5">
        {/* Error & Deterministic Local Brain Recovery */}
        {run.errorMessage && (
          <div className="rounded-lg bg-[#130b10] border border-[#e11d48]/40 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-zinc-200">{formatSafeError(run.errorMessage, 'Gemini stream unavailable')}</span>
            <button
              type="button"
              onClick={() =>
                executeSwarmDirective('custom', run.prompt, { forceBrainMode: 'local' })
              }
              className="h-7 px-2.5 rounded-lg bg-[#facc15] hover:bg-[#eab308] text-[#050507] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Brain className="w-3 h-3" />
              <span>{bn ? 'লোকাল ব্রেন চালান' : 'Use Local Brain (<15ms)'}</span>
            </button>
          </div>
        )}

        {/* Streaming Narrative */}
        {run.narrativeText && (
          <div className="text-xs sm:text-[13px] leading-relaxed text-zinc-200 whitespace-pre-wrap">
            {run.narrativeText}
          </div>
        )}

        {/* Live Tool Calls */}
        {run.toolCalls.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-zinc-500" />
                <span>{bn ? 'লাইভ টুল এক্সিকিউশন' : 'LIVE TOOL TRACE'}</span>
              </span>
              <span className="tabular-nums">
                {run.toolCalls.filter((t) => t.status === 'Applied').length}/
                {run.toolCalls.length} {bn ? 'প্রয়োগকৃত' : 'applied'}
              </span>
            </div>

            <div className="divide-y divide-white/[0.06] rounded-lg bg-[#050508] border border-white/[0.08]">
              {run.toolCalls.map((tc) => {
                const open = Boolean(expandedTools[tc.id]);
                const summary = bn
                  ? tc.resultSummaryBn || tc.resultSummaryEn || tc.status
                  : tc.resultSummaryEn || tc.status;
                return (
                  <div key={tc.id} className="px-3 py-2 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => toggleToolExpand(tc.id)}
                        className="min-w-0 flex items-center gap-2 text-left cursor-pointer"
                      >
                        {tc.status === 'Running' ? (
                          <Loader2 className="w-3.5 h-3.5 text-[#facc15] animate-spin shrink-0" />
                        ) : tc.status === 'Error' ? (
                          <AlertTriangle className="w-3.5 h-3.5 text-[#e11d48] shrink-0" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#10b981] shrink-0" />
                        )}
                        <span className="font-mono font-semibold text-zinc-100 truncate">
                          {tc.name}
                        </span>
                        <span className="text-[11px] font-mono text-zinc-500 truncate hidden sm:inline">
                          {tc.agentId}
                        </span>
                        {open ? (
                          <ChevronDown className="w-3 h-3 text-zinc-500 shrink-0" />
                        ) : (
                          <ChevronRight className="w-3 h-3 text-zinc-500 shrink-0" />
                        )}
                      </button>

                      <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums shrink-0">
                        <span className="text-zinc-300 truncate max-w-[200px]">{summary}</span>
                        {tc.durationMs !== undefined && (
                          <span className="text-zinc-500">{tc.durationMs}ms</span>
                        )}
                      </div>
                    </div>

                    {open && Object.keys(tc.args || {}).length > 0 && (
                      <pre className="p-2 rounded bg-[#0a0a11] border border-white/[0.06] text-[10px] font-mono text-zinc-400 overflow-x-auto">
                        {JSON.stringify(tc.args, null, 2)}
                      </pre>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Live Before -> After Field Diffs */}
        {run.diffs.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
              <span>{bn ? 'লাইভ ডিফ (আগে → পরে)' : 'LIVE FIELD DIFFS (BEFORE → AFTER)'}</span>
              <span className="tabular-nums">
                {run.diffs.length} {bn ? 'পরিবর্তন' : 'changes'}
              </span>
            </div>

            <div className="divide-y divide-white/[0.06] rounded-lg bg-[#050508] border border-white/[0.08]">
              {run.diffs.map((diff) => (
                <div key={diff.id} className="px-3 py-2 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-zinc-100 truncate">
                      {diff.label}
                    </span>
                    <span className="font-mono text-[10px] text-zinc-400 uppercase shrink-0">
                      {diff.entityType} · {diff.action}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono">
                    {diff.fields.map((f, idx) => (
                      <span key={`${diff.id}-${f.field}-${idx}`} className="inline-flex items-center gap-1.5">
                        <span className="text-zinc-500">{f.field}:</span>
                        <span className="text-zinc-500 line-through">{f.before}</span>
                        <ArrowRight className="w-2.5 h-2.5 text-zinc-600" />
                        <span className="text-emerald-400 font-semibold">{f.after}</span>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
