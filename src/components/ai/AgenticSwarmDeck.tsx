import React from 'react';
import {
  ArrowRight,
  Brain,
  Check,
  Cloud,
  Code2,
  Cpu,
  Maximize2,
  Play,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { SWARM_AGENTS, SWARM_DIRECTIVE_PRESETS } from '../../engine/swarmEngine';
import { tr, trTemplateKey } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { TemplatePageKey } from '../../types/builder';
import { AgentExecutionStatus, SwarmAgentId } from '../../types/swarm';
import { RawxLiveActivityWidget } from '../rawx/RawxLiveActivityWidget';
import { AgenticFlowWorkspace } from './AgenticFlowWorkspace';
import { SwarmLiveStreamPanel } from './SwarmLiveStreamPanel';

interface AgenticSwarmDeckProps {
  variant?: 'panel' | 'dock';
  onCloseDock?: () => void;
}

const TARGET_TEMPLATES: TemplatePageKey[] = ['Home', 'Collection', 'Product', 'Story'];

function statusBadgeStyle(status: AgentExecutionStatus): string {
  switch (status) {
    case 'Running':
      return 'bg-[#e11d48] text-white border-[#e11d48]';
    case 'Patched':
      return 'bg-[#facc15]/15 text-[#facc15] border-[#facc15]/45';
    case 'Done':
      return 'bg-[#10b981]/15 text-[#10b981] border-[#10b981]/40';
    default:
      return 'bg-[#101018] text-zinc-400 border-white/10';
  }
}

function agentShortGlyph(id: SwarmAgentId): string {
  switch (id) {
    case 'ORCHESTRATOR':
      return '⚡';
    case 'EYE-VISION':
      return '👁';
    case 'SECTION-ARCHITECT':
      return '+';
    case 'CMS-METAOBJECT':
      return '⧉';
    case 'COMMERCE-SYNC':
      return '◈';
    case 'QA-SENTINEL':
      return '▶';
  }
}

export const AgenticSwarmDeck: React.FC<AgenticSwarmDeckProps> = ({
  variant = 'panel',
  onCloseDock,
}) => {
  const { state, dispatch, executeSwarmDirective } = useBuilderStore();
  const locale = state.locale;
  const isDock = variant === 'dock';
  const brainMode = state.swarm.brainMode;
  const isLocal = brainMode === 'local';
  const qa = state.swarm.lastQaReport;
  const activeSections = state.templates[state.activeTemplateKey] || [];
  const [showStudioSwarm, setShowStudioSwarm] = React.useState(false);

  const statusLabel = (s: AgentExecutionStatus): string => {
    if (s === 'Running') return tr(locale, 'swarmStatusRunning');
    if (s === 'Done') return tr(locale, 'swarmStatusDone');
    if (s === 'Patched') return tr(locale, 'swarmStatusPatched');
    return tr(locale, 'swarmStatusIdle');
  };

  const handleRunCustom = (e: React.FormEvent) => {
    e.preventDefault();
    executeSwarmDirective('custom', state.swarm.customPrompt);
  };

  return (
    <div
      className={`bg-[#050507] text-[#F4F4F5] ${
        isDock
          ? 'h-full flex flex-col overflow-hidden'
          : 'rounded-xl hh-card-box p-4 sm:p-5 space-y-5'
      }`}
    >
      {/* Header with Hybrid Auto / Local Brain / Cloud Gemini Toggle */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 ${
          isDock
            ? 'px-4 py-3 border-b border-white/10 bg-[#09090e] shrink-0'
            : 'pb-4 border-b border-white/10'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-7 h-7 rounded bg-[#e11d48] text-white flex items-center justify-center shrink-0">
            <Zap className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold tracking-tight text-white truncate">
                {locale === 'bn' ? 'হাইব্রিড এজেন্টিক সোয়ার্ম' : 'Hybrid Agentic Swarm'}
              </span>
              <span className="text-xs font-black tracking-tight text-[#facc15] shrink-0">
                RAWx
              </span>
            </div>
            <div className="text-[11px] font-mono text-zinc-400 tabular-nums truncate">
              {trTemplateKey(locale, state.activeTemplateKey)} · {activeSections.length} ·{' '}
              {isLocal
                ? `LOCAL ${state.swarm.lastExecutionMs}ms`
                : brainMode === 'hybrid'
                  ? `HYBRID AUTO`
                  : 'GEMINI STREAM'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {/* 3-Way Brain Toggle */}
          <div className="inline-flex p-0.5 rounded bg-[#09090e] border border-white/10">
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_SWARM_BRAIN_MODE', payload: 'hybrid' })}
              className={`px-2 py-1 rounded text-[11px] font-mono font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                brainMode === 'hybrid' ? 'bg-zinc-100 text-[#050507]' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              <span>HYBRID</span>
            </button>
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_SWARM_BRAIN_MODE', payload: 'local' })}
              className={`px-2 py-1 rounded text-[11px] font-mono font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                isLocal ? 'bg-[#facc15] text-[#050507]' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Brain className="w-3 h-3" />
              <span>LOCAL</span>
            </button>
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_SWARM_BRAIN_MODE', payload: 'cloud' })}
              className={`px-2 py-1 rounded text-[11px] font-mono font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                brainMode === 'cloud' ? 'bg-[#e11d48] text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Cloud className="w-3 h-3" />
              <span>GEMINI</span>
            </button>
          </div>

          <div className="inline-flex p-0.5 rounded bg-[#09090e] border border-white/10">
            {TARGET_TEMPLATES.map((tpl) => (
              <button
                key={tpl}
                type="button"
                onClick={() => dispatch({ type: 'SET_TEMPLATE_KEY', payload: tpl })}
                className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                  state.activeTemplateKey === tpl
                    ? 'bg-[#e11d48] text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {trTemplateKey(locale, tpl)}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => dispatch({ type: 'SHUFFLE_TEMPLATE_DRAMATIC' })}
            title={tr(locale, 'dramaticShuffleTitle')}
            aria-label={tr(locale, 'dramaticShuffleTitle')}
            className="w-8 h-8 rounded bg-[#09090e] border border-white/10 text-zinc-300 hover:text-[#facc15] flex items-center justify-center cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_JSON_DRAWER_OPEN', payload: true })}
            title={tr(locale, 'swarmExportPackTitle')}
            aria-label={tr(locale, 'swarmExportPackTitle')}
            className="w-8 h-8 rounded bg-[#09090e] border border-white/10 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'Builder Studio' });
              if (onCloseDock) onCloseDock();
            }}
            title={tr(locale, 'swarmInspectCanvasTitle')}
            aria-label={tr(locale, 'swarmInspectCanvasTitle')}
            className="w-8 h-8 rounded bg-[#09090e] border border-white/10 text-zinc-300 hover:text-[#e11d48] flex items-center justify-center cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>

          {isDock && onCloseDock && (
            <button
              type="button"
              onClick={onCloseDock}
              title="Close"
              aria-label="Close Swarm Dock"
              className="w-8 h-8 rounded bg-[#09090e] border border-white/10 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className={isDock ? 'flex-1 min-h-0 overflow-y-auto p-4 space-y-4' : 'space-y-5'}>
        {/* Live Streaming Swarm Output, Tool Trace & Before/After Field Diffs */}
        <SwarmLiveStreamPanel compact={isDock} />

        {/* 4 Specialized Vault Agents + Simple Agentic Flow (Command -> Agent -> Result) */}
        <AgenticFlowWorkspace compact={isDock} />

        {/* Live RAWx Activity Feed directly synced with Agentic Flow */}
        <RawxLiveActivityWidget compact={isDock} maxRows={isDock ? 4 : 8} />

        {/* Toggle for Deep Storefront 6-Agent Schema Orchestrator & QA Audit */}
        <div className="pt-2 border-t border-white/[0.08]">
          <button
            type="button"
            onClick={() => setShowStudioSwarm((v) => !v)}
            className="w-full px-4 py-3 rounded-xl hh-card-box flex items-center justify-between gap-3 cursor-pointer"
          >
            <div className="flex items-center gap-2.5 text-left min-w-0">
              <Cpu className="w-4 h-4 text-[#facc15] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">
                  {locale === 'bn'
                    ? 'স্টোরফ্রন্ট থিম ও QA সোয়ার্ম (৬ এজেন্ট)'
                    : 'Storefront Theme & QA Swarm (6 Agents)'}
                </div>
                <div className="text-[11px] font-mono text-zinc-400 truncate">
                  {trTemplateKey(locale, state.activeTemplateKey)} · {activeSections.length} sections ·{' '}
                  {qa ? `${qa.passedCount}/${qa.totalChecks} QA OK` : 'Local Brain + Gemini'}
                </div>
              </div>
            </div>
            <span className="text-[11px] font-mono text-[#facc15] shrink-0">
              {showStudioSwarm ? 'Hide' : 'Expand'}
            </span>
          </button>
        </div>

        {showStudioSwarm && (
          <div className="space-y-4">
            {/* Prompt Router Bar + Instant Directives */}
            <div className="rounded-lg bg-[#09090e] border border-white/10 p-3.5 space-y-3">
              <form onSubmit={handleRunCustom} className="flex items-center gap-2">
                <div className="flex-1 relative min-w-0">
                  <Cpu className="w-3.5 h-3.5 text-[#facc15] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={state.swarm.customPrompt}
                    onChange={(e) => dispatch({ type: 'SET_SWARM_PROMPT', payload: e.target.value })}
                    placeholder={tr(locale, 'swarmPromptPlaceholder')}
                    className="w-full h-9 pl-9 pr-3 rounded bg-[#050507] border border-white/15 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-[#e11d48]"
                  />
                </div>
                <button
                  type="submit"
                  className="h-9 px-3.5 rounded bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{state.swarm.running ? tr(locale, 'swarmRunningLabel') : tr(locale, 'swarmRunBtn')}</span>
                </button>
              </form>

              {state.swarm.cloudError && (
                <div className="rounded bg-[#101018] border border-[#e11d48]/50 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-zinc-300">{state.swarm.cloudError}</span>
                  <button
                    type="button"
                    onClick={() => {
                      dispatch({ type: 'SET_SWARM_BRAIN_MODE', payload: 'local' });
                      executeSwarmDirective(state.swarm.activeDirective || 'custom', state.swarm.customPrompt);
                    }}
                    className="px-2.5 py-1 rounded bg-[#facc15] text-[#050507] font-bold cursor-pointer"
                  >
                    Use Local Brain
                  </button>
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {SWARM_DIRECTIVE_PRESETS.map((preset) => {
                  const isRunningThis = state.swarm.running && state.swarm.activeDirective === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => executeSwarmDirective(preset.id)}
                      className={`px-2.5 py-1.5 rounded text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-all ${
                        isRunningThis
                          ? 'bg-[#e11d48] text-white border-[#e11d48]'
                          : 'bg-[#050507] text-zinc-200 border-white/10 hover:border-[#facc15]/60 hover:text-[#facc15]'
                      }`}
                    >
                      <Zap className="w-3 h-3 text-[#facc15] shrink-0" />
                      <span>{locale === 'bn' ? preset.labelBn : preset.labelEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 6 Specialized Swarm Agent Cards */}
            <div
              className={`grid gap-2.5 ${
                isDock ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6'
              }`}
            >
              {SWARM_AGENTS.map((agent) => {
                const status = state.swarm.agentStatuses[agent.id];
                const output = state.swarm.agentOutputs[agent.id];
                const isRunning = status === 'Running';
                const isPatched = status === 'Patched';
                const isDone = status === 'Done';
                return (
                  <div
                    key={agent.id}
                    className={`rounded-lg border p-3 transition-transform duration-150 hover:-translate-y-0.5 flex flex-col justify-between gap-2 ${
                      isRunning
                        ? 'bg-[#120910] border-[#e11d48]'
                        : isPatched
                          ? 'bg-[#101018] border-[#facc15]/45'
                          : isDone
                            ? 'bg-[#09090e] border-[#10b981]/35'
                            : 'bg-[#09090e] border-white/10'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-mono text-zinc-500 flex items-center gap-1.5">
                          <span>{agent.code}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#facc15]">{agentShortGlyph(agent.id)}</span>
                        </div>
                        <div className="text-xs font-extrabold tracking-tight text-white truncate mt-0.5">
                          {agent.id}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold border whitespace-nowrap shrink-0 ${statusBadgeStyle(
                          status
                        )}`}
                      >
                        {statusLabel(status)}
                      </span>
                    </div>

                    <div className="text-[11px] text-zinc-400 leading-snug">
                      {locale === 'bn' ? agent.roleBn : agent.roleEn}
                    </div>

                    <div className="pt-2 border-t border-white/10 text-[11px] font-mono text-zinc-300 truncate">
                      {output}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Live Handoff Pipeline Visualizer */}
            <div className="rounded-lg bg-[#09090e] border border-white/10 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-[#e11d48]" />
                  {tr(locale, 'swarmPipelineLabel')}
                </span>
                <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
                  {
                    state.swarm.pipelineSteps.filter(
                      (s) => s.status === 'Done' || s.status === 'Patched'
                    ).length
                  }{' '}
                  / {state.swarm.pipelineSteps.length || 0}
                </span>
              </div>

              {state.swarm.pipelineSteps.length === 0 ? (
                <div className="py-4 px-3 rounded bg-[#050507] border border-white/5 text-xs text-zinc-500">
                  {tr(locale, 'swarmNoRunsYet')}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5 pb-1">
                    {state.swarm.pipelineSteps.map((step, idx) => (
                      <React.Fragment key={`${step.agentId}-${idx}`}>
                        <div
                          className={`px-2 py-1 rounded border text-[10px] font-mono inline-flex items-center gap-1.5 ${statusBadgeStyle(
                            step.status
                          )}`}
                        >
                          <span>{step.agentId}</span>
                          <span aria-hidden="true">·</span>
                          <span>{statusLabel(step.status)}</span>
                        </div>
                        {idx < state.swarm.pipelineSteps.length - 1 && (
                          <ArrowRight className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* QA-SENTINEL Audit + Trace Log */}
            <div className={`grid gap-4 ${isDock ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'}`}>
              <div
                className={`${
                  isDock ? '' : 'lg:col-span-6'
                } rounded-lg bg-[#09090e] border border-white/10 p-3.5 space-y-3`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#10b981]" />
                    <span className="text-xs font-bold text-white">{tr(locale, 'swarmQaAuditTitle')}</span>
                    {qa && (
                      <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
                        {qa.passedCount}/{qa.totalChecks}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => executeSwarmDirective('run_qa_and_fix')}
                      title={tr(locale, 'swarmQaAuditTitle')}
                      aria-label="Run QA audit"
                      className="w-7 h-7 rounded bg-[#050507] border border-white/10 text-zinc-300 hover:text-white flex items-center justify-center cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'RUN_QA_AUTO_FIX' })}
                      title={tr(locale, 'swarmAutoFixTitle')}
                      aria-label={tr(locale, 'swarmAutoFixTitle')}
                      className="w-7 h-7 rounded bg-[#e11d48] text-white flex items-center justify-center cursor-pointer"
                    >
                      <Zap className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {qa && (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                    {qa.findings.map((f, idx) => (
                      <div
                        key={`${f.sectionId}-${f.check}-${idx}`}
                        className="px-2.5 py-1.5 rounded bg-[#050507] border border-white/5 flex items-center justify-between gap-2 text-[11px]"
                      >
                        <div className="min-w-0 truncate">
                          <span className="font-semibold text-zinc-200">{f.sectionName}</span>
                          <span className="text-zinc-600 mx-1.5">·</span>
                          <span className="text-zinc-400">
                            {locale === 'bn' ? f.detailBn : f.detailEn}
                          </span>
                        </div>
                        <span
                          className={`font-mono text-[10px] shrink-0 inline-flex items-center gap-1 ${
                            f.passed ? 'text-[#10b981]' : 'text-[#facc15]'
                          }`}
                        >
                          {f.passed && <Check className="w-3 h-3" />}
                          {f.passed ? 'OK' : 'FIX'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div
                className={`${
                  isDock ? '' : 'lg:col-span-6'
                } rounded-lg bg-[#09090e] border border-white/10 p-3.5 flex flex-col justify-between gap-3`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">{tr(locale, 'swarmTraceLogTitle')}</span>
                    <div className="flex items-center gap-1.5">
                      {state.swarm.executionLog.length > 0 && (
                        <button
                          type="button"
                          onClick={() => dispatch({ type: 'CLEAR_SWARM_LOG' })}
                          title={tr(locale, 'swarmClearLogTitle')}
                          aria-label={tr(locale, 'swarmClearLogTitle')}
                          className="w-6 h-6 rounded bg-[#050507] border border-white/10 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'SET_JSON_DRAWER_OPEN', payload: true })}
                        className="px-2 py-1 rounded bg-[#050507] border border-white/15 text-[10px] font-mono text-[#facc15] hover:border-[#facc15] cursor-pointer"
                      >
                        JSON ⧉
                      </button>
                    </div>
                  </div>

                  {state.swarm.executionLog.length === 0 ? (
                    <div className="py-8 text-center text-[11px] font-mono text-zinc-500">
                      0 trace events
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-52 overflow-y-auto">
                      {state.swarm.executionLog.map((evt) => (
                        <div
                          key={evt.id}
                          className="px-2.5 py-2 rounded bg-[#050507] border border-white/5 text-[11px] space-y-0.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-bold text-zinc-200 truncate">
                              {evt.agentId}
                              {evt.patchTag ? ` · ${evt.patchTag}` : ''}
                            </span>
                            <span className="font-mono text-[10px] text-zinc-500 tabular-nums shrink-0">
                              {evt.timestamp}
                            </span>
                          </div>
                          <div className="text-zinc-400 truncate">
                            {locale === 'bn' ? evt.messageBn : evt.messageEn}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
