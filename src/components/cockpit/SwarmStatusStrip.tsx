import React from 'react';
import { Bot, Play, Command, CheckCircle2 } from 'lucide-react';
import { SwarmRunResult } from './swarmAgentConfig';

export interface SwarmStatusStripProps {
  running: boolean;
  lastRun: SwarmRunResult | null;
  onRunFullSwarm: () => void;
  onOpenSwarmHub: () => void;
  onOpenCommandPalette: () => void;
}

export const SwarmStatusStrip: React.FC<SwarmStatusStripProps> = ({
  running,
  lastRun,
  onRunFullSwarm,
  onOpenSwarmHub,
  onOpenCommandPalette,
}) => {
  const stepCount = lastRun?.steps?.length || 0;

  return (
    <div className="border-b border-[#242424] bg-[#0f0f0f] px-3 py-1.5 flex items-center justify-between gap-2 font-mono text-[10px]">
      <div className="flex items-center gap-2 min-w-0">
        <Bot className={`w-3.5 h-3.5 shrink-0 ${running ? 'text-[#eab308]' : lastRun ? 'text-[#10b981]' : 'text-zinc-400'}`} />
        <span className="font-bold uppercase tracking-wider text-zinc-200">AI SWARM</span>
        <span className="px-1.5 py-0.5 border border-[#242424] bg-[#0a0a0a] text-zinc-300 tabular-nums">
          {running ? 'RUNNING' : lastRun ? `${stepCount} LOGGED` : '6 STANDBY'}
        </span>
        {lastRun?.applied && <CheckCircle2 className="w-3.5 h-3.5 text-[#10b981]" />}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="px-2 py-1 border border-[#242424] bg-[#111316] hover:border-zinc-400 text-zinc-300 flex items-center gap-1 cursor-pointer"
          title="Command Palette (Ctrl+K)"
        >
          <Command className="w-3 h-3" />
          <span>Ctrl+K</span>
        </button>
        <button
          type="button"
          onClick={onOpenSwarmHub}
          className="px-2 py-1 border border-[#242424] bg-[#111316] hover:border-[#10b981] text-zinc-200 uppercase cursor-pointer"
        >
          LOG
        </button>
        <button
          type="button"
          disabled={running}
          onClick={onRunFullSwarm}
          className="px-2.5 py-1 bg-[#10b981] hover:bg-[#059669] disabled:opacity-50 text-black font-bold uppercase flex items-center gap-1 cursor-pointer"
        >
          <Play className="w-3 h-3" />
          <span>{running ? 'BUSY' : 'RUN'}</span>
        </button>
      </div>
    </div>
  );
};
