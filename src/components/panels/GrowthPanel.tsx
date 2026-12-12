import React from 'react';
import { ArrowUpRight, Megaphone, Pause, Play, TrendingUp, Zap } from 'lucide-react';
import { useBuilderStore } from '../../store/builderStore';

export const GrowthPanel: React.FC = () => {
  const { state, dispatch, executeSwarmDirective } = useBuilderStore();
  const bn = state.locale === 'bn';

  const totalAttributed = state.growthMetrics.reduce((acc, g) => acc + g.attributedBdt, 0);
  const totalReach = state.growthMetrics.reduce((acc, g) => acc + g.reach, 0);
  const activeCount = state.growthMetrics.filter((g) => g.status === 'Active').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black tracking-tight text-white">
            {bn ? 'গ্রোথ ও ডিস্ট্রিবিউশন ইঞ্জিন' : 'Growth & Omnichannel Feeds'}
          </h1>
          <div className="text-xs font-mono text-zinc-400 mt-0.5">
            {activeCount}/{state.growthMetrics.length} {bn ? 'চ্যানেল সক্রিয়' : 'active channels'} ·{' '}
            {totalReach.toLocaleString()} {bn ? 'রিচ' : 'total reach'} · ৳
            {totalAttributed.toLocaleString()} BDT
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            executeSwarmDirective(
              'bind_regional_markets',
              'Optimize B2B & D2C growth funnel SKUs across active channels'
            );
          }}
          className="h-9 px-3.5 rounded-md bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Zap className="w-3.5 h-3.5" />
          <span>{bn ? 'AI দিয়ে SKU সিঙ্ক' : 'Sync SKUs to Feeds'}</span>
        </button>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-lg bg-[#09090e] border border-white/10 p-4">
          <div className="text-[11px] font-mono text-zinc-400">
            {bn ? 'অ্যাট্রিবিউটেড আয়' : 'ATTRIBUTED REVENUE'}
          </div>
          <div className="text-2xl font-black text-white tabular-nums mt-1">
            ৳{totalAttributed.toLocaleString()}
          </div>
          <div className="text-[11px] font-mono text-[#10b981] mt-1 flex items-center gap-1">
            <TrendingUp className="w-3 h-3" /> +18.4% 30d
          </div>
        </div>

        <div className="rounded-lg bg-[#09090e] border border-white/10 p-4">
          <div className="text-[11px] font-mono text-zinc-400">
            {bn ? 'মোট ক্রেতা রিচ' : 'CAMPAIGN REACH'}
          </div>
          <div className="text-2xl font-black text-white tabular-nums mt-1">
            {totalReach.toLocaleString()}
          </div>
          <div className="text-[11px] font-mono text-[#facc15] mt-1">
            D2C Dhaka + B2B EU / JP
          </div>
        </div>

        <div className="rounded-lg bg-[#09090e] border border-white/10 p-4">
          <div className="text-[11px] font-mono text-zinc-400">
            {bn ? 'হোয়াটসঅ্যাপ ও লুকবুক ROAS' : 'PEAK CHANNEL ROAS'}
          </div>
          <div className="text-2xl font-black text-[#facc15] tabular-nums mt-1">14.2x</div>
          <div className="text-[11px] font-mono text-zinc-400 mt-1">B2B Buyer Lookbook</div>
        </div>
      </div>

      {/* Channel Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {state.growthMetrics.map((camp) => {
          const isActive = camp.status === 'Active';
          return (
            <div
              key={camp.id}
              className={`rounded-lg border p-4 bg-[#09090e] space-y-3 ${
                isActive ? 'border-white/15' : 'border-white/5 opacity-75'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-md bg-[#101018] border border-white/10 flex items-center justify-center text-[#facc15]">
                    <Megaphone className="w-4 h-4" />
                  </span>
                  <div>
                    <div className="text-sm font-bold text-white">{camp.channel}</div>
                    <div
                      className={`text-[10px] font-mono ${
                        isActive ? 'text-[#10b981]' : 'text-zinc-500'
                      }`}
                    >
                      {camp.status.toUpperCase()} · ROAS {camp.roas}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => dispatch({ type: 'TOGGLE_GROWTH_CAMPAIGN', payload: camp.id })}
                  className={`h-8 px-3 rounded text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    isActive
                      ? 'bg-[#101018] border border-white/15 text-zinc-200 hover:text-white'
                      : 'bg-[#e11d48] text-white'
                  }`}
                >
                  {isActive ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  <span>{isActive ? (bn ? 'বিরতি' : 'Pause') : bn ? 'চালু' : 'Activate'}</span>
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-xs font-mono">
                <div>
                  <div className="text-[10px] text-zinc-500">{bn ? 'রিচ' : 'REACH'}</div>
                  <div className="text-white font-bold tabular-nums mt-0.5">
                    {camp.reach.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-500">CTR</div>
                  <div className="text-[#facc15] font-bold tabular-nums mt-0.5">
                    {camp.ctrPct}%
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-500">{bn ? 'বিক্রয়' : 'REVENUE'}</div>
                  <div className="text-[#10b981] font-bold tabular-nums mt-0.5 flex items-center gap-0.5">
                    ৳{camp.attributedBdt.toLocaleString()}
                    <ArrowUpRight className="w-3 h-3" />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
