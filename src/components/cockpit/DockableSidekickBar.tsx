import React, { useState } from 'react';
import { Sparkles, History, Plus, Mic, AudioWaveform, ArrowUp, X } from 'lucide-react';
import { AdminPersistedState } from './adminStateStore';
import { OrderRecord } from '../../lib/persistence';
import { runSidekickPrompt, SidekickActionSuggestion, SidekickMessage } from './sidekickEngine';

export interface DockableSidekickBarProps {
  orders: OrderRecord[];
  customersCount: number;
  adminState: AdminPersistedState;
  recents: string[];
  onPushRecent: (prompt: string) => void;
  onExecuteAction: (action: SidekickActionSuggestion) => void;
  onOpenVoice: () => void;
}

export const DockableSidekickBar: React.FC<DockableSidekickBarProps> = ({
  orders,
  customersCount,
  adminState,
  recents,
  onPushRecent,
  onExecuteAction,
  onOpenVoice,
}) => {
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [showRecents, setShowRecents] = useState(false);
  const [reply, setReply] = useState<SidekickMessage | null>(null);

  const submit = async (custom?: string) => {
    const text = (custom ?? prompt).trim();
    if (!text || busy) return;
    setPrompt('');
    setShowRecents(false);
    onPushRecent(text);
    setBusy(true);
    try {
      const res = await runSidekickPrompt(text, { orders, adminState, customersCount });
      setReply(res);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sticky bottom-3 z-30 mt-6 pointer-events-none">
      <div className="max-w-[680px] mx-auto pointer-events-auto relative">
        {reply && (
          <div className="mb-2 bg-white border border-[#D4D4D4] rounded-xl shadow-xl p-3.5 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#303030] inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#008060]" />
                Sidekick
              </span>
              <button
                type="button"
                onClick={() => setReply(null)}
                className="text-[#616161] hover:text-[#303030] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[#303030] leading-relaxed">{reply.text}</p>
            {reply.actions && reply.actions.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {reply.actions.map((a, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      onExecuteAction(a);
                      setReply(null);
                    }}
                    className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                      i === 0 ? 'bg-[#303030] text-white' : 'bg-[#E3E3E3] text-[#303030]'
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {showRecents && (
          <div className="mb-2 bg-white border border-[#D4D4D4] rounded-xl shadow-lg p-2 space-y-1">
            <div className="px-2 py-1 text-[11px] font-semibold text-[#616161]">Recent Sidekick commands</div>
            {recents.map((r, i) => (
              <button
                key={i}
                type="button"
                onClick={() => void submit(r)}
                className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#F5F5F5] text-xs text-[#303030] truncate cursor-pointer"
              >
                {r}
              </button>
            ))}
          </div>
        )}

        <div className="bg-white border border-[#D4D4D4] rounded-full shadow-lg px-3 py-1.5 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#008060] shrink-0 ml-1" />
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void submit();
              }
            }}
            placeholder={busy ? 'Sidekick is thinking...' : 'Work with Sidekick across this view...'}
            className="flex-1 border-0 bg-transparent text-xs text-[#303030] placeholder-[#8A8A8A] focus:outline-none py-1"
          />
          <button
            type="button"
            title="Recent prompts"
            onClick={() => setShowRecents((v) => !v)}
            className="w-7 h-7 rounded-full hover:bg-[#F1F1F1] text-[#616161] inline-flex items-center justify-center cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Insert context"
            onClick={() => setPrompt('Summarize active view & suggest next action')}
            className="w-7 h-7 rounded-full hover:bg-[#F1F1F1] text-[#616161] inline-flex items-center justify-center cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Voice input"
            onClick={onOpenVoice}
            className="w-7 h-7 rounded-full hover:bg-[#F1F1F1] text-[#616161] inline-flex items-center justify-center cursor-pointer"
          >
            <Mic className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Audio stream"
            onClick={onOpenVoice}
            className="w-7 h-7 rounded-full hover:bg-[#F1F1F1] text-[#616161] inline-flex items-center justify-center cursor-pointer"
          >
            <AudioWaveform className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!prompt.trim() || busy}
            onClick={() => void submit()}
            aria-label="Run Sidekick prompt"
            className="w-7 h-7 rounded-full bg-[#303030] hover:bg-[#1A1A1A] disabled:opacity-40 text-white inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
