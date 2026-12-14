import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Languages,
  Mic,
  MicOff,
  Plus,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useLiveVoiceSession } from '../../engine/liveVoiceClient';
import { ScaleProduct } from '../../types/scaleEnterprise';

interface StorefrontAiCopilotProps {
  bn: boolean;
  accentHex?: string;
  products: ScaleProduct[];
  onAddSkuToBag: (sku: string, qty?: number) => void;
}

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

export const StorefrontAiCopilot: React.FC<StorefrontAiCopilotProps> = ({
  bn,
  accentHex = '#e11d48',
  products,
  onAddSkuToBag,
}) => {
  const [open, setOpen] = useState(false);
  const [voiceMode, setVoiceMode] = useState<'copilot' | 'translate'>('copilot');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      text: bn
        ? 'স্বাগতম! লেদার বা RAWx পণ্য, ডেলিভারি চার্জ বা সাইজ সম্পর্কে জিজ্ঞাসা করুন — অথবা সরাসরি ভয়েস চাপুন।'
        : 'Welcome to HANDS & HEAD × RAWx. Ask in English or বাংলা about leather goods, RAWx 280–420 GSM drops, courier fees, or tap Voice Concierge.',
    },
  ]);

  const camVideoRef = useRef<HTMLVideoElement | null>(null);

  const catalogPayload = useMemo(
    () =>
      products.slice(0, 30).map((p) => ({
        sku: p.sku,
        title: p.title,
        category: p.category,
        brand: p.brandMark,
        priceBdt: p.priceBdt,
        fobUsd: p.fobUsd,
        stock: p.stock,
      })),
    [products]
  );

  const voice = useLiveVoiceSession({
    mode: voiceMode,
    targetLang: bn ? 'bn' : 'en',
    surface: 'storefront',
    catalogItems: catalogPayload,
    onToolAction: (action) => {
      if (action.name === 'add_to_bag_voice' && typeof action.result?.['sku'] === 'string') {
        const qty = Number(action.result['quantity'] || 1);
        onAddSkuToBag(String(action.result['sku']), qty);
      }
    },
  });

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    setInput('');
    setMessages((prev) => [...prev, { id: `u_${Date.now()}`, role: 'user', text }]);
    setSending(true);

    try {
      const res = await fetch('/api/gemini/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          context: {
            app: 'HANDS & HEAD Storefront Concierge',
            productsCount: products.length,
            catalogSummary: catalogPayload.slice(0, 10),
          },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { text?: string };
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text:
            data.text ||
            (bn
              ? 'উত্তর পাওয়া যায়নি; আবার চেষ্টা করুন।'
              : 'Concierge temporarily unavailable; please try again.'),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: bn ? 'সংযোগ বিচ্ছিন্ন হয়েছে।' : 'Network connection interrupted.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={{ backgroundColor: accentHex }}
        className="fixed bottom-5 right-5 z-[9990] h-11 px-4 rounded-full text-white text-xs font-bold shadow-2xl border border-white/20 inline-flex items-center gap-2 cursor-pointer hover:scale-[1.02] transition-transform"
      >
        <Sparkles className="w-4 h-4 text-[#facc15]" />
        <span>{bn ? 'AI কনসিয়ার্জ · বাংলা/EN' : 'AI Concierge · EN / বাংলা'}</span>
      </button>
    );
  }

  return (
    <div className="fixed bottom-5 right-5 z-[9993] w-[360px] max-w-[calc(100vw-24px)] rounded-xl bg-[#08080e] border border-white/15 text-zinc-100 shadow-2xl overflow-hidden flex flex-col max-h-[540px]">
      {/* Header */}
      <div className="px-3.5 py-2.5 bg-[#0c0c15] border-b border-white/[0.09] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold">
          <Sparkles className="w-4 h-4 text-[#facc15]" />
          <span>{bn ? 'স্টোরফ্রন্ট AI কনসিয়ার্জ' : 'Storefront AI Copilot'}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setVoiceMode((m) => (m === 'copilot' ? 'translate' : 'copilot'))}
            title={bn ? 'ভাষা ও অনুবাদ মোড' : 'Switch Copilot / Live Translate'}
            className={`px-2 py-1 rounded text-[10px] font-mono border cursor-pointer inline-flex items-center gap-1 ${
              voiceMode === 'translate'
                ? 'bg-[#10b981]/20 border-[#10b981]/50 text-emerald-300'
                : 'bg-[#06060b] border-white/10 text-zinc-300'
            }`}
          >
            <Languages className="w-3 h-3" />
            <span>{voiceMode === 'translate' ? 'TRANSLATE' : 'COPILOT'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              voice.stop();
              setOpen(false);
            }}
            className="p-1 text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Voice Controls Bar */}
      <div className="px-3.5 py-2 bg-[#06060b] border-b border-white/[0.07] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => (voice.status === 'live' ? voice.stop() : void voice.start())}
          className={`flex-1 h-8 px-2.5 rounded text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
            voice.status === 'live'
              ? 'bg-[#e11d48] text-white'
              : 'bg-[#10b981] text-[#050507]'
          }`}
        >
          {voice.status === 'live' ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
          <span>
            {voice.status === 'live'
              ? bn
                ? 'ভয়েস বন্ধ করুন (লাইভ)'
                : 'End Live Voice'
              : voice.status === 'connecting'
                ? bn
                  ? 'সংযোগ হচ্ছে...'
                  : 'Connecting...'
                : bn
                  ? 'লাইভ ভয়েস চালু করুন'
                  : 'Start Live Voice'}
          </span>
        </button>

        <button
          type="button"
          disabled={voice.status !== 'live' || voiceMode !== 'copilot'}
          onClick={() => void voice.startCameraFrames(camVideoRef.current)}
          className="h-8 px-2.5 rounded bg-[#0d0d16] border border-white/10 text-zinc-300 disabled:opacity-40 text-[11px] inline-flex items-center gap-1 cursor-pointer"
        >
          {voice.cameraStreaming ? <CameraOff className="w-3.5 h-3.5 text-[#e11d48]" /> : <Camera className="w-3.5 h-3.5" />}
          <span>{bn ? 'ক্যাম' : 'Cam'}</span>
        </button>
      </div>

      {voice.cameraStreaming && (
        <div className="bg-black border-b border-white/10 p-1.5 flex justify-center">
          <video ref={camVideoRef} muted playsInline className="h-24 rounded object-cover" />
        </div>
      )}

      {voice.error && (
        <div className="px-3 py-1.5 bg-rose-500/15 text-[11px] text-rose-300 border-b border-rose-500/30">
          {voice.error}
        </div>
      )}

      {/* Messages + Live Voice Transcripts */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`p-2.5 rounded-lg leading-relaxed ${
              m.role === 'user'
                ? 'ml-6 bg-[#e11d48]/20 border border-[#e11d48]/35 text-white'
                : 'mr-4 bg-[#0e0e18] border border-white/[0.08] text-zinc-200'
            }`}
          >
            {m.text}
          </div>
        ))}

        {voice.transcripts.map((vt) => (
          <div
            key={vt.id}
            className={`p-2 rounded text-[11px] font-mono ${
              vt.speaker === 'user'
                ? 'ml-6 bg-sky-500/15 border border-sky-500/30 text-sky-100'
                : vt.speaker === 'tool'
                  ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-200'
                  : 'mr-4 bg-amber-500/10 border border-amber-500/25 text-amber-100'
            }`}
          >
            <span className="uppercase opacity-60 mr-1.5">{vt.speaker}:</span>
            {vt.text}
          </div>
        ))}

        {/* Quick-Add Featured SKUs */}
        <div className="pt-1 border-t border-white/[0.07]">
          <div className="text-[10px] font-mono text-zinc-500 mb-1.5">
            {bn ? 'দ্রুত ব্যাগে যুক্ত করুন:' : 'QUICK ADD TO BAG:'}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {products.slice(0, 3).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onAddSkuToBag(p.sku, 1)}
                className="px-2 py-1 rounded bg-[#10101b] hover:bg-white/10 border border-white/[0.08] text-[10px] font-mono text-zinc-200 inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-2.5 h-2.5 text-[#10b981]" />
                <span>{p.sku}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Text Prompt Bar */}
      <form onSubmit={handleSendText} className="p-2.5 border-t border-white/[0.09] bg-[#0c0c15] flex gap-1.5">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={bn ? 'বাংলা বা ইংরেজিতে লিখুন...' : 'Ask in EN or বাংলা...'}
          className="flex-1 h-8 px-2.5 rounded bg-[#06060b] border border-white/15 text-xs text-white outline-none"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          style={{ backgroundColor: accentHex }}
          className="h-8 px-3 rounded text-white disabled:opacity-40 cursor-pointer inline-flex items-center justify-center"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
};
