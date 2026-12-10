import React, { useState } from 'react';
import {
  Sparkles,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Plus,
  CheckCircle2,
  X,
  Bot,
  ShieldCheck,
  Mic,
  TrendingUp,
} from 'lucide-react';
import { AdminPersistedState, STUDIO_IMAGES } from '../adminStateStore';
import { AgenticSwarmHub } from '../AgenticSwarmHub';
import { SwarmAgentId, SwarmRunResult } from '../swarmAgentConfig';

export interface ShopifyAgenticWorkspaceProps {
  adminState: AdminPersistedState;
  onUpdateAdminState: (updater: (prev: AdminPersistedState) => AdminPersistedState) => void;
  runningAgent: SwarmAgentId | null;
  lastSwarmRun: SwarmRunResult | null;
  swarmError: string | null;
  swarmApplying: boolean;
  onRunAgent: (agentId: SwarmAgentId) => void;
  onApplySwarmChanges: () => void;
  onOpenDriveStudio: () => void;
  onOpenAssistant: () => void;
  onOpenVoice: () => void;
  onOpenVault: (tab: 'vault' | 'endpoints' | 'roas') => void;
}

const SPOTLIGHT_SLIDES = [
  {
    title: 'Shop App & AI Assistant Discoverability: 94% Ready',
    body: 'Full-grain wallet and RAWx 280 GSM structured attributes are verified across JSON feeds and ChatGPT commerce manifests.',
    metric: '48 Indexed SKUs',
    image: STUDIO_IMAGES.wallet,
  },
  {
    title: 'B2B Export & EUDR Compliance Fact Grounding',
    body: 'Sidekick accurately answers Chromium VI, REACH Annex XVII, and 7-day Arutemika mold sample turnaround prompts automatically.',
    metric: '0 Policy Gaps',
    image: STUDIO_IMAGES.folio,
  },
  {
    title: 'Dhaka Same-Day Express & COD Knowledge Verified',
    body: 'WhatsApp concierge quotes ৳80 inside Dhaka, ৳100 express, and ৳150 nationwide automatically with zero manual edits.',
    metric: '112 Active Intents',
    image: STUDIO_IMAGES.heroBanner,
  },
];

export const ShopifyAgenticWorkspace: React.FC<ShopifyAgenticWorkspaceProps> = ({
  adminState,
  onUpdateAdminState,
  runningAgent,
  lastSwarmRun,
  swarmError,
  swarmApplying,
  onRunAgent,
  onApplySwarmChanges,
  onOpenDriveStudio,
  onOpenAssistant,
  onOpenVoice,
  onOpenVault,
}) => {
  const [subMode, setSubMode] = useState<'knowledge' | 'swarm'>('knowledge');
  const [slideIdx, setSlideIdx] = useState(0);
  const [newTag, setNewTag] = useState('');
  const [newFactLabel, setNewFactLabel] = useState('');
  const [newFactValue, setNewFactValue] = useState('');
  const [rescanning, setRescanning] = useState(false);

  const slide = SPOTLIGHT_SLIDES[slideIdx % SPOTLIGHT_SLIDES.length];
  const unpublishedCount = adminState.agentic.customFacts.filter((f) => !f.published).length;

  const updateKnowledge = (patch: Partial<AdminPersistedState['agentic']>) => {
    onUpdateAdminState((prev) => ({
      ...prev,
      agentic: { ...prev.agentic, ...patch },
    }));
  };

  const handlePublishAll = () => {
    updateKnowledge({
      customFacts: adminState.agentic.customFacts.map((f) => ({ ...f, published: true })),
    });
  };

  const handleRequestRescan = () => {
    setRescanning(true);
    setTimeout(() => {
      updateKnowledge({ lastScannedAt: new Date().toISOString() });
      setRescanning(false);
    }, 650);
  };

  const handleAddFact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFactLabel.trim() || !newFactValue.trim()) return;
    updateKnowledge({
      customFacts: [
        { id: `fact-${Date.now()}`, label: newFactLabel.trim(), value: newFactValue.trim(), published: false },
        ...adminState.agentic.customFacts,
      ],
    });
    setNewFactLabel('');
    setNewFactValue('');
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-[#303030] tracking-tight">Agentic &amp; Knowledge Base</h1>
          <p className="text-xs text-[#616161]">
            Storefront AI grounding, verified brand facts, policies &amp; 6-Agent Commerce Swarm
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-[#E3E3E3] p-0.5 rounded-lg">
            <button
              type="button"
              onClick={() => setSubMode('knowledge')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                subMode === 'knowledge' ? 'bg-white text-[#303030] shadow-xs' : 'text-[#616161]'
              }`}
            >
              Knowledge Base
            </button>
            <button
              type="button"
              onClick={() => setSubMode('swarm')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                subMode === 'swarm' ? 'bg-white text-[#303030] shadow-xs' : 'text-[#616161]'
              }`}
            >
              6-Agent Swarm
            </button>
          </div>
          <button type="button" onClick={handleRequestRescan} className="shopify-btn-secondary">
            <RefreshCw className={`w-3.5 h-3.5 ${rescanning ? 'animate-spin' : ''}`} />
            {rescanning ? 'Scanning...' : 'Request rescan'}
          </button>
          {unpublishedCount > 0 && (
            <button type="button" onClick={handlePublishAll} className="shopify-btn-primary">
              Publish all ({unpublishedCount})
            </button>
          )}
        </div>
      </div>

      {subMode === 'swarm' ? (
        <div className="space-y-4">
          <div className="shopify-card p-4 bg-[#111316] text-zinc-100 rounded-xl">
            <AgenticSwarmHub
              runningAgent={runningAgent}
              lastRun={lastSwarmRun}
              errorMsg={swarmError}
              applying={swarmApplying}
              onRunAgent={onRunAgent}
              onApplyChanges={onApplySwarmChanges}
              onOpenDriveStudio={onOpenDriveStudio}
            />
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <button type="button" onClick={onOpenAssistant} className="shopify-card p-3.5 flex items-center justify-between hover:border-[#303030] cursor-pointer">
              <span className="text-xs font-bold text-[#303030] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#008060]" /> Gemini Product AI
              </span>
              <span className="text-xs font-bold text-[#616161]">↗</span>
            </button>
            <button type="button" onClick={onOpenVoice} className="shopify-card p-3.5 flex items-center justify-between hover:border-[#303030] cursor-pointer">
              <span className="text-xs font-bold text-[#303030] flex items-center gap-2">
                <Mic className="w-4 h-4 text-[#008060]" /> Voice POS Ingest
              </span>
              <span className="text-xs font-bold text-[#616161]">↗</span>
            </button>
            <button type="button" onClick={() => onOpenVault('roas')} className="shopify-card p-3.5 flex items-center justify-between hover:border-[#303030] cursor-pointer">
              <span className="text-xs font-bold text-[#303030] flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#008060]" /> 10-Clip Ad ROAS
              </span>
              <span className="text-xs font-bold text-[#616161]">↗</span>
            </button>
            <button type="button" onClick={() => onOpenVault('vault')} className="shopify-card p-3.5 flex items-center justify-between hover:border-[#303030] cursor-pointer">
              <span className="text-xs font-bold text-[#303030] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#008060]" /> Cloud R2 Vault
              </span>
              <span className="text-xs font-bold text-[#616161]">↗</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Spotlight Carousel */}
          <div className="shopify-card p-4 flex flex-col sm:flex-row items-center justify-between gap-4 bg-gradient-to-r from-[#FFFFFF] to-[#F5F9F7]">
            <div className="flex items-center gap-4">
              <img
                src={slide.image}
                alt={slide.title}
                referrerPolicy="no-referrer"
                className="w-20 h-16 rounded-xl object-cover border border-[#E3E3E3] shrink-0"
              />
              <div>
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#D1F7C4] text-[#0C5132] text-[11px] font-semibold mb-1">
                  <Bot className="w-3 h-3" /> {slide.metric}
                </div>
                <h2 className="text-sm font-bold text-[#303030]">{slide.title}</h2>
                <p className="text-xs text-[#616161] mt-0.5 max-w-2xl">{slide.body}</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setSlideIdx((i) => (i - 1 + SPOTLIGHT_SLIDES.length) % SPOTLIGHT_SLIDES.length)}
                className="w-8 h-8 rounded-lg border border-[#D4D4D4] bg-white flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSlideIdx((i) => (i + 1) % SPOTLIGHT_SLIDES.length)}
                className="w-8 h-8 rounded-lg border border-[#D4D4D4] bg-white flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Channel & Source Status */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {adminState.agentic.channels.map((ch) => (
              <div key={ch.id} className="shopify-card p-3.5 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-[#303030]">{ch.name}</div>
                  <div className="text-[11px] text-[#616161] mt-0.5">{ch.indexedItems} grounded facts synced</div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateKnowledge({
                      channels: adminState.agentic.channels.map((c) =>
                        c.id === ch.id
                          ? { ...c, status: c.status === 'Connected' ? 'Paused' : 'Connected' }
                          : c
                      ),
                    })
                  }
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer ${
                    ch.status === 'Connected' ? 'bg-[#D1F7C4] text-[#0C5132]' : 'bg-[#EBEBEB] text-[#616161]'
                  }`}
                >
                  {ch.status}
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left: Editable Brand Grounding Fields + Custom Quick-Add Facts */}
            <div className="lg:col-span-7 space-y-4">
              <div className="shopify-card p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#303030]">Storefront Brand Knowledge</span>
                  <span className="text-[11px] text-[#616161]">
                    Last scanned: {new Date(adminState.agentic.lastScannedAt).toLocaleTimeString()}
                  </span>
                </div>
                <div>
                  <label className="block font-semibold text-[#616161] mb-1">About the business</label>
                  <textarea
                    rows={2}
                    value={adminState.agentic.about}
                    onChange={(e) => updateKnowledge({ about: e.target.value })}
                    className="w-full p-2.5 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#616161] mb-1">Craftsmanship &amp; Material Description</label>
                  <textarea
                    rows={2}
                    value={adminState.agentic.brandDescription}
                    onChange={(e) => updateKnowledge({ brandDescription: e.target.value })}
                    className="w-full p-2.5 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#616161] mb-1">Target audience</label>
                  <textarea
                    rows={2}
                    value={adminState.agentic.targetAudience}
                    onChange={(e) => updateKnowledge({ targetAudience: e.target.value })}
                    className="w-full p-2.5 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
              </div>

              {/* Quick-add custom knowledge fields */}
              <div className="shopify-card p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#303030]">Custom Knowledge &amp; Unpublished Queue</span>
                  {unpublishedCount > 0 && (
                    <button type="button" onClick={handlePublishAll} className="text-[#008060] font-bold hover:underline cursor-pointer">
                      Publish all ({unpublishedCount})
                    </button>
                  )}
                </div>
                <form onSubmit={handleAddFact} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    value={newFactLabel}
                    onChange={(e) => setNewFactLabel(e.target.value)}
                    placeholder="Fact title (e.g. Custom Mold MOQ)"
                    className="sm:col-span-4 h-8 px-2.5 border border-[#D4D4D4] rounded-lg"
                  />
                  <input
                    value={newFactValue}
                    onChange={(e) => setNewFactValue(e.target.value)}
                    placeholder="Answer text for AI assistants..."
                    className="sm:col-span-6 h-8 px-2.5 border border-[#D4D4D4] rounded-lg"
                  />
                  <button type="submit" className="sm:col-span-2 shopify-btn-secondary justify-center py-1">
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </form>

                <div className="space-y-2">
                  {adminState.agentic.customFacts.map((fact) => (
                    <div key={fact.id} className="p-3 rounded-lg bg-[#F9F9F9] border border-[#EBEBEB] flex items-start justify-between gap-3">
                      <div>
                        <div className="font-semibold text-[#303030]">{fact.label}</div>
                        <div className="text-[#616161] mt-0.5">{fact.value}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateKnowledge({
                            customFacts: adminState.agentic.customFacts.map((f) =>
                              f.id === fact.id ? { ...f, published: !f.published } : f
                            ),
                          })
                        }
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer ${
                          fact.published ? 'bg-[#D1F7C4] text-[#0C5132]' : 'bg-[#FFF3CD] text-[#7A4F01]'
                        }`}
                      >
                        {fact.published ? 'Published' : 'Unpublished'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Brands/Products Tags & Policies Status */}
            <div className="lg:col-span-5 space-y-4">
              <div className="shopify-card p-4 space-y-3 text-xs">
                <div className="font-bold text-[#303030]">Brands &amp; Hero Product Tags</div>
                <div className="flex flex-wrap gap-1.5">
                  {adminState.agentic.brandsAndProducts.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F1F1F1] text-xs font-medium text-[#303030]"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() =>
                          updateKnowledge({
                            brandsAndProducts: adminState.agentic.brandsAndProducts.filter((t) => t !== tag),
                          })
                        }
                        className="text-[#8A8A8A] hover:text-[#303030] cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    value={newTag}
                    onChange={(e) => setNewTag(e.target.value)}
                    placeholder="Add brand or product tag..."
                    className="flex-1 h-8 px-2.5 border border-[#D4D4D4] rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newTag.trim()) return;
                      updateKnowledge({
                        brandsAndProducts: [...adminState.agentic.brandsAndProducts, newTag.trim()],
                      });
                      setNewTag('');
                    }}
                    className="shopify-btn-secondary py-1"
                  >
                    Add
                  </button>
                </div>
              </div>

              <div className="shopify-card p-4 space-y-3 text-xs">
                <div className="font-bold text-[#303030]">Policies &amp; Compliance Status</div>
                <div className="space-y-2">
                  {adminState.agentic.policies.map((p) => (
                    <div key={p.id} className="p-2.5 rounded-lg bg-[#F9F9F9] border border-[#EBEBEB] flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-[#303030]">{p.title}</div>
                        <div className="text-[11px] text-[#8A8A8A]">Updated {p.updatedAt}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateKnowledge({
                            policies: adminState.agentic.policies.map((x) =>
                              x.id === p.id
                                ? { ...x, status: x.status === 'Verified' ? 'Needs review' : 'Verified' }
                                : x
                            ),
                          })
                        }
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 ${
                          p.status === 'Verified' ? 'bg-[#D1F7C4] text-[#0C5132]' : 'bg-[#FFF3CD] text-[#7A4F01]'
                        }`}
                      >
                        {p.status === 'Verified' && <CheckCircle2 className="w-3 h-3" />}
                        {p.status}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
