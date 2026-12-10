import React, { useEffect, useMemo, useState } from 'react';
import {
  Zap,
  Plus,
  Copy,
  Check,
  Sparkles,
  Activity,
  Globe,
  ShieldCheck,
  AlertCircle,
  X,
  RotateCcw,
} from 'lucide-react';
import { GrowthSubTab } from '../shopifyCockpitConfig';
import { AdminPersistedState, AutopilotConfig, GrowthCampaign } from '../adminStateStore';

export interface ShopifyGrowthWorkspaceProps {
  subTab: GrowthSubTab;
  onChangeSubTab: (t: GrowthSubTab) => void;
  adminState: AdminPersistedState;
  onUpdateAdminState: (updater: (prev: AdminPersistedState) => AdminPersistedState) => void;
}

const REGION_OPTIONS = [
  'Bangladesh (Dhaka · Chattogram)',
  'Netherlands',
  'Germany',
  'United Kingdom',
  'United States',
  'Japan',
  'United Arab Emirates',
];

const LANGUAGE_OPTIONS = ['English', 'Bengali', 'Dutch', 'German', 'French', 'Japanese'];

export const ShopifyGrowthWorkspace: React.FC<ShopifyGrowthWorkspaceProps> = ({
  subTab,
  onChangeSubTab,
  adminState,
  onUpdateAdminState,
}) => {
  // Autopilot activity feed
  const [autopilotFeed, setAutopilotFeed] = useState([
    { id: 'ap-1', time: '2 mins ago', title: 'Bid capped on Dhaka Metro Leather', detail: 'Kept CPA at ৳385 (under ৳420 target).' },
    { id: 'ap-2', time: '18 mins ago', title: 'Creative rotated on EU Export Carousel', detail: 'Promoted Cognac Passport Folio studio render (+18% CTR).' },
    { id: 'ap-3', time: '1 hour ago', title: 'WhatsApp recovery trigger dispatched', detail: 'Sent 4 automated cart reminders with 10% Dhaka Express hook.' },
  ]);

  // Campaign editor state
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>(adminState.campaigns[0]?.id || '');
  const activeCampaign = useMemo(
    () => adminState.campaigns.find((c) => c.id === selectedCampaignId) || adminState.campaigns[0],
    [adminState.campaigns, selectedCampaignId]
  );

  const [draftCampaign, setDraftCampaign] = useState<GrowthCampaign | null>(activeCampaign || null);
  const [dirty, setDirty] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [newActivityNote, setNewActivityNote] = useState('');
  const [createCampaignOpen, setCreateCampaignOpen] = useState(false);
  const [newCampaignName, setNewCampaignName] = useState('');
  const [newCampaignChannel, setNewCampaignChannel] = useState<GrowthCampaign['channel']>('Meta Ads');
  const [newCampaignBudget, setNewCampaignBudget] = useState('45000');

  useEffect(() => {
    if (activeCampaign) {
      setDraftCampaign(activeCampaign);
      setDirty(false);
    }
  }, [activeCampaign?.id]);

  const updateAutopilot = (patch: Partial<AutopilotConfig>) => {
    onUpdateAdminState((prev) => ({
      ...prev,
      autopilot: { ...prev.autopilot, ...patch },
    }));
  };

  const toggleRegion = (region: string) => {
    const exists = adminState.autopilot.regions.includes(region);
    updateAutopilot({
      regions: exists
        ? adminState.autopilot.regions.filter((r) => r !== region)
        : [...adminState.autopilot.regions, region],
    });
  };

  const toggleLanguage = (lang: string) => {
    const exists = adminState.autopilot.languages.includes(lang);
    updateAutopilot({
      languages: exists
        ? adminState.autopilot.languages.filter((l) => l !== lang)
        : [...adminState.autopilot.languages, lang],
    });
  };

  const handleSimulateAutopilot = () => {
    const events = [
      { title: 'Reallocated ৳3,500 to RAWx 280 GSM Reels', detail: 'Detected 5.4x ROAS lift among buyers aged 22–34 in Dhaka.' },
      { title: 'Paused underperforming keyword variant', detail: 'Paused broad match "cheap belt" after ROAS dipped below guardrail.' },
      { title: 'Synced NL/DE B2B retargeting audience', detail: 'Added 42 recent Arutemika lookbook viewers to Meta Advantage+.' },
    ];
    const pick = events[Math.floor(Math.random() * events.length)];
    setAutopilotFeed((prev) => [{ id: `ap-${Date.now()}`, time: 'Just now', ...pick }, ...prev]);
  };

  const editDraft = (patch: Partial<GrowthCampaign>) => {
    if (!draftCampaign) return;
    setDraftCampaign({ ...draftCampaign, ...patch });
    setDirty(true);
  };

  const handleSaveCampaign = async () => {
    if (!draftCampaign) return;
    onUpdateAdminState((prev) => ({
      ...prev,
      campaigns: prev.campaigns.map((c) => (c.id === draftCampaign.id ? draftCampaign : c)),
    }));
    setDirty(false);
    try {
      await fetch('/api/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draftCampaign),
      });
    } catch {}
  };

  const handleDiscardCampaign = () => {
    if (activeCampaign) {
      setDraftCampaign(activeCampaign);
      setDirty(false);
    }
  };

  const handleCreateCampaign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCampaignName.trim()) return;
    const slug = newCampaignName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    const created: GrowthCampaign = {
      id: `cmp-${Date.now()}`,
      trackingId: `HH-CMP-${Math.floor(1000 + Math.random() * 9000)}`,
      name: newCampaignName.trim(),
      status: 'Draft',
      channel: newCampaignChannel,
      utmSource: newCampaignChannel.toLowerCase().split(' ')[0],
      utmMedium: newCampaignChannel.includes('Email') ? 'email' : 'paid_social',
      utmCampaign: slug || 'campaign_2026',
      budgetBdt: Number(newCampaignBudget) || 40000,
      spentBdt: 0,
      revenueBdt: 0,
      sessions: 0,
      orders: 0,
      dateRange: 'Last 30 days',
      attributionModel: 'Last click',
      autoMatchRule: `utm_campaign EQUALS "${slug || 'campaign_2026'}"`,
      activities: [
        { id: `act-${Date.now()}`, timestamp: 'Just now', label: 'Draft created', detail: 'Initialized via Growth Campaigns studio.' },
      ],
    };
    onUpdateAdminState((prev) => ({ ...prev, campaigns: [created, ...prev.campaigns] }));
    setSelectedCampaignId(created.id);
    setDraftCampaign(created);
    setDirty(false);
    setCreateCampaignOpen(false);
    setNewCampaignName('');
  };

  const shareableUrl = draftCampaign
    ? `https://shop.handsandhead.com/?utm_source=${encodeURIComponent(
        draftCampaign.utmSource
      )}&utm_medium=${encodeURIComponent(draftCampaign.utmMedium)}&utm_campaign=${encodeURIComponent(
        draftCampaign.utmCampaign
      )}&hh_id=${draftCampaign.trackingId}`
    : '';

  const scaledMetrics = useMemo(() => {
    if (!draftCampaign) return { sessions: 0, orders: 0, revenue: 0, spent: 0, roas: '0.00' };
    const dateMult = draftCampaign.dateRange === 'Last 7 days' ? 0.28 : draftCampaign.dateRange === 'Last 90 days' ? 2.4 : 1;
    const attrMult = draftCampaign.attributionModel === 'Linear' ? 1.08 : draftCampaign.attributionModel === 'First click' ? 0.94 : 1;
    const sessions = Math.round(draftCampaign.sessions * dateMult);
    const orders = Math.round(draftCampaign.orders * dateMult * attrMult);
    const revenue = Math.round(draftCampaign.revenueBdt * dateMult * attrMult);
    const spent = Math.round(draftCampaign.spentBdt * dateMult);
    const roas = spent > 0 ? (revenue / spent).toFixed(2) : '0.00';
    return { sessions, orders, revenue, spent, roas };
  }, [draftCampaign]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-[#303030] tracking-tight">
            {subTab === 'autopilot' ? 'Growth Autopilot' : 'Campaigns'}
          </h1>
          <p className="text-xs text-[#616161]">
            Automated ROAS guardrails, multi-region acquisition &amp; UTM campaign attribution
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex bg-[#E3E3E3] p-0.5 rounded-lg">
            <button
              type="button"
              onClick={() => onChangeSubTab('autopilot')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                subTab === 'autopilot' ? 'bg-white text-[#303030] shadow-xs' : 'text-[#616161] hover:text-[#303030]'
              }`}
            >
              Autopilot
            </button>
            <button
              type="button"
              onClick={() => onChangeSubTab('campaigns')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                subTab === 'campaigns' ? 'bg-white text-[#303030] shadow-xs' : 'text-[#616161] hover:text-[#303030]'
              }`}
            >
              Campaigns ({adminState.campaigns.length})
            </button>
          </div>
          {subTab === 'campaigns' && (
            <button type="button" onClick={() => setCreateCampaignOpen(true)} className="shopify-btn-primary">
              <Plus className="w-3.5 h-3.5" />
              Create campaign
            </button>
          )}
        </div>
      </div>

      {/* AUTOPILOT TAB */}
      {subTab === 'autopilot' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Live Activity Feed & Metrics */}
          <div className="lg:col-span-7 space-y-4">
            <div className="shopify-card p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                    adminState.autopilot.enabled ? 'bg-[#D1F7C4] text-[#0C5132]' : 'bg-[#EBEBEB] text-[#616161]'
                  }`}
                >
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-[#303030] flex items-center gap-2">
                    Growth Autopilot
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        adminState.autopilot.enabled ? 'bg-[#D1F7C4] text-[#0C5132]' : 'bg-[#EBEBEB] text-[#616161]'
                      }`}
                    >
                      {adminState.autopilot.enabled ? 'Active' : 'Paused'}
                    </span>
                  </div>
                  <div className="text-xs text-[#616161]">
                    Target CAC ৳{adminState.autopilot.targetCacBdt} · Cap ৳{adminState.autopilot.monthlyCapBdt.toLocaleString()}/mo
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={handleSimulateAutopilot} className="shopify-btn-outline">
                  <Sparkles className="w-3.5 h-3.5 text-[#008060]" />
                  Run optimization
                </button>
                <button
                  type="button"
                  onClick={() => updateAutopilot({ enabled: !adminState.autopilot.enabled })}
                  className={adminState.autopilot.enabled ? 'shopify-btn-secondary' : 'shopify-btn-primary'}
                >
                  {adminState.autopilot.enabled ? 'Pause Autopilot' : 'Resume Autopilot'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="shopify-card p-3.5">
                <div className="text-[11px] text-[#616161]">30d Attributed Sales</div>
                <div className="text-lg font-bold text-[#303030] tabular-nums mt-0.5">৳318,600</div>
                <div className="text-[11px] text-[#008060] font-semibold mt-0.5">6.08x Blended ROAS</div>
              </div>
              <div className="shopify-card p-3.5">
                <div className="text-[11px] text-[#616161]">Current CPA</div>
                <div className="text-lg font-bold text-[#303030] tabular-nums mt-0.5">৳388</div>
                <div className="text-[11px] text-[#008060] font-semibold mt-0.5">
                  Under ৳{adminState.autopilot.targetCacBdt} target
                </div>
              </div>
              <div className="shopify-card p-3.5">
                <div className="text-[11px] text-[#616161]">Monthly Budget Used</div>
                <div className="text-lg font-bold text-[#303030] tabular-nums mt-0.5">
                  {Math.min(100, Math.round((52400 / Math.max(1, adminState.autopilot.monthlyCapBdt)) * 100))}%
                </div>
                <div className="text-[11px] text-[#616161] mt-0.5">৳52,400 spent</div>
              </div>
            </div>

            <div className="shopify-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#303030] flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-[#008060]" />
                  Live Autopilot Activity Feed
                </span>
                <span className="text-[11px] text-[#616161]">Real-time telemetry</span>
              </div>
              <div className="space-y-2">
                {autopilotFeed.map((ev) => (
                  <div key={ev.id} className="p-3 rounded-lg bg-[#F9F9F9] border border-[#EBEBEB] flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-[#303030]">{ev.title}</div>
                      <div className="text-[11px] text-[#616161] mt-0.5">{ev.detail}</div>
                    </div>
                    <span className="text-[11px] text-[#8A8A8A] whitespace-nowrap">{ev.time}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Configuration Controls */}
          <div className="lg:col-span-5 space-y-4">
            <div className="shopify-card p-4 space-y-4">
              <div className="text-xs font-bold text-[#303030]">Configuration &amp; Guardrails</div>

              {/* Regions */}
              <div>
                <div className="text-[11px] font-semibold text-[#616161] mb-1.5 flex items-center gap-1">
                  <Globe className="w-3.5 h-3.5" /> Target Regions
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {REGION_OPTIONS.map((reg) => {
                    const active = adminState.autopilot.regions.includes(reg);
                    return (
                      <button
                        key={reg}
                        type="button"
                        onClick={() => toggleRegion(reg)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer ${
                          active ? 'bg-[#303030] text-white' : 'bg-[#F1F1F1] text-[#616161] hover:text-[#303030]'
                        }`}
                      >
                        {reg}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Languages */}
              <div>
                <div className="text-[11px] font-semibold text-[#616161] mb-1.5">Ad Copy Languages</div>
                <div className="flex flex-wrap gap-1.5">
                  {LANGUAGE_OPTIONS.map((lang) => {
                    const active = adminState.autopilot.languages.includes(lang);
                    return (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => toggleLanguage(lang)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer ${
                          active ? 'bg-[#E3F1EA] text-[#008060] border border-[#B5DEC8]' : 'bg-[#F1F1F1] text-[#616161]'
                        }`}
                      >
                        {lang}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* CAC & Cap */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-[#303030] mb-1">Target CAC (৳)</label>
                  <input
                    type="number"
                    value={adminState.autopilot.targetCacBdt}
                    onChange={(e) => updateAutopilot({ targetCacBdt: Math.max(50, Number(e.target.value) || 0) })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#303030] mb-1">Monthly cap (৳)</label>
                  <input
                    type="number"
                    value={adminState.autopilot.monthlyCapBdt}
                    onChange={(e) => updateAutopilot({ monthlyCapBdt: Math.max(5000, Number(e.target.value) || 0) })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg tabular-nums"
                  />
                </div>
              </div>

              {/* Permissions */}
              <div className="space-y-2 pt-2 border-t border-[#EBEBEB] text-xs">
                <div className="font-semibold text-[#303030] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#008060]" /> Automation Permissions
                </div>
                <label className="flex items-center justify-between cursor-pointer py-1">
                  <span className="text-[#303030]">Auto-approve Sidekick generated creatives</span>
                  <input
                    type="checkbox"
                    checked={adminState.autopilot.autoApproveCreative}
                    onChange={(e) => updateAutopilot({ autoApproveCreative: e.target.checked })}
                    className="accent-[#008060]"
                  />
                </label>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#303030]">Auto-pause ad sets if ROAS drops below</span>
                  <input
                    type="number"
                    step="0.1"
                    value={adminState.autopilot.autoPauseUnderRoas}
                    onChange={(e) => updateAutopilot({ autoPauseUnderRoas: Number(e.target.value) || 1 })}
                    className="w-20 h-8 px-2 border border-[#D4D4D4] rounded-lg text-right tabular-nums"
                  />
                </div>
              </div>

              {/* Channels */}
              <div className="space-y-2 pt-2 border-t border-[#EBEBEB]">
                <div className="text-xs font-semibold text-[#303030]">Connected Acquisition Channels</div>
                {adminState.autopilot.channels.map((ch) => (
                  <div key={ch.id} className="flex items-center justify-between gap-2 text-xs p-2 rounded-lg bg-[#F9F9F9]">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ch.connected}
                        onChange={() =>
                          updateAutopilot({
                            channels: adminState.autopilot.channels.map((x) =>
                              x.id === ch.id ? { ...x, connected: !x.connected } : x
                            ),
                          })
                        }
                        className="accent-[#008060]"
                      />
                      <span className="font-medium text-[#303030]">{ch.name}</span>
                    </label>
                    <span className="text-[11px] font-semibold text-[#616161] tabular-nums">{ch.spendSharePct}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CAMPAIGNS TAB */}
      {subTab === 'campaigns' && draftCampaign && (
        <div className="space-y-4">
          {/* Campaign Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            {adminState.campaigns.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCampaignId(c.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer flex items-center gap-2 ${
                  draftCampaign.id === c.id
                    ? 'bg-[#303030] text-white border-[#303030]'
                    : 'bg-white text-[#303030] border-[#D4D4D4]'
                }`}
              >
                <span>{c.name}</span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] ${
                    c.status === 'Active'
                      ? 'bg-[#D1F7C4] text-[#0C5132]'
                      : c.status === 'Draft'
                      ? 'bg-[#FFF3CD] text-[#7A4F01]'
                      : 'bg-[#EBEBEB] text-[#616161]'
                  }`}
                >
                  {c.status}
                </span>
              </button>
            ))}
          </div>

          {/* Unsaved Changes Contextual Bar */}
          {dirty && (
            <div className="bg-[#1A1A1A] text-white rounded-xl px-4 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-medium">
                <AlertCircle className="w-4 h-4 text-[#FBBF24]" />
                Unsaved changes in "{draftCampaign.name}"
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDiscardCampaign}
                  className="px-3 py-1.5 rounded-lg bg-[#303030] hover:bg-[#404040] text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  Discard
                </button>
                <button
                  type="button"
                  onClick={handleSaveCampaign}
                  className="px-3.5 py-1.5 rounded-lg bg-[#008060] hover:bg-[#006E52] text-white text-xs font-bold cursor-pointer"
                >
                  Save
                </button>
              </div>
            </div>
          )}

          {/* Campaign Toolbar */}
          <div className="shopify-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                value={draftCampaign.name}
                onChange={(e) => editDraft({ name: e.target.value })}
                className="h-9 px-3 border border-[#D4D4D4] rounded-lg text-sm font-bold text-[#303030] min-w-[260px]"
              />
              <select
                value={draftCampaign.status}
                onChange={(e) => editDraft({ status: e.target.value as GrowthCampaign['status'] })}
                className={`h-8 px-2.5 rounded-full text-xs font-semibold border cursor-pointer ${
                  draftCampaign.status === 'Active'
                    ? 'bg-[#D1F7C4] text-[#0C5132] border-[#A7E894]'
                    : draftCampaign.status === 'Draft'
                    ? 'bg-[#FFF3CD] text-[#7A4F01] border-[#F0D483]'
                    : 'bg-[#EBEBEB] text-[#616161] border-[#D4D4D4]'
                }`}
              >
                <option value="Draft">Draft</option>
                <option value="Active">Active</option>
                <option value="Paused">Paused</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={draftCampaign.dateRange}
                onChange={(e) => editDraft({ dateRange: e.target.value as GrowthCampaign['dateRange'] })}
                className="h-8 px-2.5 text-xs border border-[#D4D4D4] rounded-lg font-medium"
              >
                <option value="Last 7 days">Last 7 days</option>
                <option value="Last 30 days">Last 30 days</option>
                <option value="Last 90 days">Last 90 days</option>
              </select>
              <select
                value={draftCampaign.attributionModel}
                onChange={(e) => editDraft({ attributionModel: e.target.value as GrowthCampaign['attributionModel'] })}
                className="h-8 px-2.5 text-xs border border-[#D4D4D4] rounded-lg font-medium"
              >
                <option value="Last click">Attribution: Last click</option>
                <option value="First click">Attribution: First click</option>
                <option value="Linear">Attribution: Linear</option>
              </select>
            </div>
          </div>

          {/* Metrics Row */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="shopify-card p-3.5">
              <div className="text-[11px] text-[#616161]">Sessions</div>
              <div className="text-lg font-bold text-[#303030] tabular-nums">{scaledMetrics.sessions.toLocaleString()}</div>
            </div>
            <div className="shopify-card p-3.5">
              <div className="text-[11px] text-[#616161]">Orders</div>
              <div className="text-lg font-bold text-[#303030] tabular-nums">{scaledMetrics.orders}</div>
            </div>
            <div className="shopify-card p-3.5">
              <div className="text-[11px] text-[#616161]">Sales</div>
              <div className="text-lg font-bold text-[#303030] tabular-nums">৳{scaledMetrics.revenue.toLocaleString()}</div>
            </div>
            <div className="shopify-card p-3.5">
              <div className="text-[11px] text-[#616161]">Ad Spend</div>
              <div className="text-lg font-bold text-[#303030] tabular-nums">৳{scaledMetrics.spent.toLocaleString()}</div>
            </div>
            <div className="shopify-card p-3.5">
              <div className="text-[11px] text-[#616161]">ROAS</div>
              <div className="text-lg font-bold text-[#008060] tabular-nums">{scaledMetrics.roas}x</div>
            </div>
          </div>

          {/* Charts + Tracking / Rules Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 space-y-4">
              {/* Channel & UTM Performance Charts */}
              <div className="shopify-card p-4 space-y-4">
                <div className="text-xs font-bold text-[#303030]">Channel, UTM &amp; Customer Cohort Breakdown</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-3 rounded-lg bg-[#F9F9F9] border border-[#EBEBEB] space-y-2.5">
                    <div className="text-[11px] font-semibold text-[#616161]">Revenue by Channel Split</div>
                    {[
                      { label: draftCampaign.channel, pct: 64, color: 'bg-[#008060]' },
                      { label: 'WhatsApp Retargeting', pct: 24, color: 'bg-[#303030]' },
                      { label: 'Direct Search Lift', pct: 12, color: 'bg-[#8A8A8A]' },
                    ].map((row) => (
                      <div key={row.label} className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="font-medium text-[#303030]">{row.label}</span>
                          <span className="tabular-nums text-[#616161]">{row.pct}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-[#E3E3E3] overflow-hidden">
                          <div className={`h-full ${row.color}`} style={{ width: `${row.pct}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="p-3 rounded-lg bg-[#F9F9F9] border border-[#EBEBEB] space-y-2.5">
                    <div className="text-[11px] font-semibold text-[#616161]">Customer Mix &amp; UTM Attribution</div>
                    {[
                      { label: 'First-time Buyers', pct: 68, val: `${Math.round(scaledMetrics.orders * 0.68)} orders` },
                      { label: 'Returning Patrons', pct: 32, val: `${Math.round(scaledMetrics.orders * 0.32)} orders` },
                    ].map((row) => (
                      <div key={row.label} className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="font-medium text-[#303030]">{row.label}</span>
                          <span className="tabular-nums text-[#616161]">{row.val}</span>
                        </div>
                        <div className="h-2 rounded-full bg-[#E3E3E3] overflow-hidden">
                          <div className="h-full bg-[#2563EB]" style={{ width: `${row.pct}%` }} />
                        </div>
                      </div>
                    ))}
                    <div className="pt-1 text-[11px] text-[#616161]">
                      UTM Medium: <span className="font-mono font-semibold text-[#303030]">{draftCampaign.utmMedium}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Campaign Activities */}
              <div className="shopify-card p-4 space-y-3">
                <div className="text-xs font-bold text-[#303030]">Campaign Activities</div>
                <div className="flex gap-2">
                  <input
                    value={newActivityNote}
                    onChange={(e) => setNewActivityNote(e.target.value)}
                    placeholder="Log a creative change, bid update, or promo launch..."
                    className="flex-1 h-8 px-3 text-xs border border-[#D4D4D4] rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newActivityNote.trim()) return;
                      editDraft({
                        activities: [
                          {
                            id: `act-${Date.now()}`,
                            timestamp: 'Just now',
                            label: 'Operator log',
                            detail: newActivityNote.trim(),
                          },
                          ...draftCampaign.activities,
                        ],
                      });
                      setNewActivityNote('');
                    }}
                    className="shopify-btn-secondary py-1 text-xs"
                  >
                    Add log
                  </button>
                </div>
                <div className="space-y-2">
                  {draftCampaign.activities.map((a) => (
                    <div key={a.id} className="p-2.5 rounded-lg bg-[#F9F9F9] border border-[#EBEBEB] flex justify-between gap-2 text-xs">
                      <div>
                        <div className="font-semibold text-[#303030]">{a.label}</div>
                        <div className="text-[11px] text-[#616161]">{a.detail}</div>
                      </div>
                      <span className="text-[11px] text-[#8A8A8A] shrink-0">{a.timestamp}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Tracking ID, Shareable Links & Auto-Match Rules */}
            <div className="lg:col-span-5 space-y-4">
              <div className="shopify-card p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#303030]">Tracking ID &amp; Shareable Link</span>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#F1F1F1] font-bold text-[#303030]">
                    {draftCampaign.trackingId}
                  </span>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#616161] mb-1">Shareable UTM URL</label>
                  <div className="flex gap-1.5">
                    <input
                      readOnly
                      value={shareableUrl}
                      className="flex-1 h-8 px-2.5 text-[11px] font-mono bg-[#F7F7F7] border border-[#D4D4D4] rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(shareableUrl).catch(() => {});
                        setCopiedLink(true);
                        setTimeout(() => setCopiedLink(false), 1800);
                      }}
                      className="shopify-btn-secondary py-1 text-xs shrink-0"
                    >
                      {copiedLink ? <Check className="w-3.5 h-3.5 text-[#008060]" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedLink ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] text-[#616161] mb-1">utm_source</label>
                    <input
                      value={draftCampaign.utmSource}
                      onChange={(e) => editDraft({ utmSource: e.target.value })}
                      className="w-full h-8 px-2 font-mono text-[11px] border border-[#D4D4D4] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#616161] mb-1">utm_medium</label>
                    <input
                      value={draftCampaign.utmMedium}
                      onChange={(e) => editDraft({ utmMedium: e.target.value })}
                      className="w-full h-8 px-2 font-mono text-[11px] border border-[#D4D4D4] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#616161] mb-1">utm_campaign</label>
                    <input
                      value={draftCampaign.utmCampaign}
                      onChange={(e) => editDraft({ utmCampaign: e.target.value })}
                      className="w-full h-8 px-2 font-mono text-[11px] border border-[#D4D4D4] rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#616161] mb-1">Auto-match traffic rule</label>
                  <input
                    value={draftCampaign.autoMatchRule}
                    onChange={(e) => editDraft({ autoMatchRule: e.target.value })}
                    className="w-full h-8 px-2.5 font-mono text-[11px] border border-[#D4D4D4] rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#616161] mb-1">Total Budget (BDT ৳)</label>
                  <input
                    type="number"
                    value={draftCampaign.budgetBdt}
                    onChange={(e) => editDraft({ budgetBdt: Number(e.target.value) || 0 })}
                    className="w-full h-8 px-2.5 text-xs border border-[#D4D4D4] rounded-lg tabular-nums"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Campaign Modal */}
      {createCampaignOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setCreateCampaignOpen(false)}>
          <form
            onSubmit={handleCreateCampaign}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-xl border border-[#D4D4D4] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#EBEBEB] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#303030]">Create campaign</h3>
              <button type="button" onClick={() => setCreateCampaignOpen(false)} className="p-1 hover:bg-[#F1F1F1] rounded cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[#303030] mb-1">Campaign name *</label>
                <input
                  required
                  value={newCampaignName}
                  onChange={(e) => setNewCampaignName(e.target.value)}
                  placeholder="e.g. Eid Leather Gift Vault"
                  className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#303030] mb-1">Primary channel</label>
                <select
                  value={newCampaignChannel}
                  onChange={(e) => setNewCampaignChannel(e.target.value as GrowthCampaign['channel'])}
                  className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                >
                  <option value="Meta Ads">Meta Ads</option>
                  <option value="Instagram Reels">Instagram Reels</option>
                  <option value="Google Search">Google Search</option>
                  <option value="WhatsApp Flow">WhatsApp Flow</option>
                  <option value="Email Newsletter">Email Newsletter</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#303030] mb-1">Budget (BDT ৳)</label>
                <input
                  type="number"
                  value={newCampaignBudget}
                  onChange={(e) => setNewCampaignBudget(e.target.value)}
                  className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                />
              </div>
            </div>
            <div className="px-5 py-3 bg-[#F9F9F9] border-t border-[#EBEBEB] flex justify-end gap-2">
              <button type="button" onClick={() => setCreateCampaignOpen(false)} className="shopify-btn-secondary">
                Cancel
              </button>
              <button type="submit" className="shopify-btn-primary">
                Create draft
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
