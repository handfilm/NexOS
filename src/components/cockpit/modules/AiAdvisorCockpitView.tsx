import React, { useEffect, useState } from 'react';
import { Sparkles, LayoutGrid, MessageSquare, ArrowUpRight } from 'lucide-react';
import { CockpitCommandStrip } from '../CockpitCommandStrip';
import { HoverDetailCard } from '../HoverDetailCard';
import { ProductAssistantChat } from '../../ai-product-assistant';
import { Product } from '../../../services/nexusApi';

export interface AiAdvisorCockpitViewProps {
  subTab?: string;
  activeProduct: Product | null;
  onClearActiveProduct: () => void;
}

interface PromptTile {
  id: string;
  title: string;
  badge: string;
  lastSummary: string;
  seedPrompt: string;
}

const PROMPT_MATRIX: PromptTile[] = [
  {
    id: 'margin-audit',
    title: 'MARGIN AUDIT',
    badge: 'FOB / BDT',
    lastSummary: 'Finds sub-25% FOB lines & recommends 50/200/500 volume tier floors.',
    seedPrompt: 'Run a full B2B FOB margin audit across HANDS & HEAD leather jackets and belts (50 / 200 / 500 tiers) in USD and BDT.',
  },
  {
    id: 'dead-stock',
    title: 'DEAD-STOCK CLEAR',
    badge: 'LIQUIDATION',
    lastSummary: 'Packages cutting overruns for 40% flash clearance RFQs.',
    seedPrompt: 'Analyze slow-moving SKUs and cutting overruns over 60 days and draft a corporate B2B clearance offer.',
  },
  {
    id: 'japan-rfq',
    title: 'JAPAN RFQ',
    badge: 'TOKYO DESK',
    lastSummary: 'Structures Arutemika Mold #14 real leather quotes in JPY/USD (7-10d sample).',
    seedPrompt: 'Draft a Japan boutique wholesale quotation for Arutemika full-grain leather goods (Independent Real Leather Exporter — Tech by HANDS & HEAD, Mold #14, 7-10 day sample lead time).',
  },
  {
    id: 'techpack-gen',
    title: 'TECHPACK GEN',
    badge: '280 GSM / HIDE',
    lastSummary: 'Generates factory cutting consumption, YKK BOM & stitching specs.',
    seedPrompt: 'Generate a complete factory Tech-Pack & BOM for our 280 GSM Heavyweight Combed Cotton RAWx Drop Tee and Vegetable-Tanned Cardholder.',
  },
];

export const AiAdvisorCockpitView: React.FC<AiAdvisorCockpitViewProps> = ({
  subTab = 'MATRIX',
  activeProduct,
  onClearActiveProduct,
}) => {
  const [viewMode, setViewMode] = useState<'matrix' | 'chat'>(subTab === 'CHAT' ? 'chat' : 'matrix');
  const [seededPrompt, setSeededPrompt] = useState<string>('');

  useEffect(() => {
    if (subTab === 'CHAT') setViewMode('chat');
    else if (subTab === 'MATRIX') setViewMode('matrix');
  }, [subTab]);

  const launchPrompt = (tile: PromptTile) => {
    setSeededPrompt(tile.seedPrompt);
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(tile.seedPrompt).catch(() => {});
    }
    setViewMode('chat');
  };

  return (
    <div className="flex flex-col min-h-full bg-[#0a0a0a] text-zinc-100">
      <CockpitCommandStrip
        icon={<Sparkles className="w-4 h-4 text-[#e11d48]" />}
        title="AI PRODUCT ADVISOR"
        countText="GEMINI SUPPLY ENGINE"
        accent="crimson"
        viewSwitchers={[
          { id: 'matrix', label: 'Prompt Matrix', icon: <LayoutGrid className="w-3.5 h-3.5" />, active: viewMode === 'matrix', onClick: () => setViewMode('matrix') },
          { id: 'chat', label: 'Live AI Terminal', icon: <MessageSquare className="w-3.5 h-3.5" />, active: viewMode === 'chat', onClick: () => setViewMode('chat') },
        ]}
        primaryAction={{
          label: viewMode === 'chat' ? 'PROMPT MATRIX' : 'OPEN TERMINAL',
          tone: 'crimson',
          onClick: () => setViewMode((m) => (m === 'chat' ? 'matrix' : 'chat')),
        }}
      />

      {viewMode === 'chat' ? (
        <div className="p-3 sm:p-5 pb-24 max-w-5xl w-full mx-auto space-y-2">
          {seededPrompt && (
            <div className="bg-[#121212] border border-[#e11d48] px-3 py-2 font-mono text-[11px] text-zinc-200 flex items-center justify-between gap-2">
              <span className="truncate">SEEDED WORKFLOW (COPIED): {seededPrompt}</span>
              <button type="button" onClick={() => setSeededPrompt('')} className="text-zinc-400 hover:text-white cursor-pointer">✕</button>
            </div>
          )}
          <ProductAssistantChat
            activeProduct={activeProduct}
            onClearActiveProduct={onClearActiveProduct}
            mode="embedded"
            className="h-[680px]"
          />
        </div>
      ) : (
        <div className="p-3 sm:p-5 pb-24 max-w-[1600px] w-full mx-auto">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {PROMPT_MATRIX.map((tile) => (
              <HoverDetailCard
                key={tile.id}
                aspect="square"
                accent="crimson"
                statusDot="lime"
                topRightBadge={
                  <span className="px-1.5 py-0.5 border border-[#242424] bg-[#0a0a0a] font-mono text-[9px] text-zinc-300">
                    {tile.badge}
                  </span>
                }
                emblem={<Sparkles className="w-11 h-11 text-[#e11d48]" strokeWidth={1.6} />}
                layer1Title={tile.title}
                layer1Metric="GEMINI"
                layer1MetricSub="Instant Workflow"
                overlayTitle={tile.title}
                overlaySubtitle={tile.badge}
                specs={[{ label: 'Scope', value: tile.lastSummary }]}
                actions={[
                  {
                    id: 'launch',
                    label: 'Launch Workflow',
                    icon: <ArrowUpRight className="w-3 h-3" />,
                    tone: 'crimson',
                    onClick: () => launchPrompt(tile),
                  },
                ]}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
