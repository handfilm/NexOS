import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  History,
  Plus,
  Mic,
  AudioWaveform,
  ArrowUp,
  ArrowRight,
  PackageCheck,
  CreditCard,
  TrendingUp,
  Store,
  AlertCircle,
  CheckCircle2,
  X,
} from 'lucide-react';
import { ShopifyModuleId } from './shopifyCockpitConfig';
import { AdminPersistedState, STUDIO_IMAGES } from './adminStateStore';
import { OrderRecord } from '../../lib/persistence';
import { runSidekickPrompt, SidekickActionSuggestion, SidekickMessage } from './sidekickEngine';

export interface ShopifyHomeViewProps {
  orders: OrderRecord[];
  customersCount: number;
  adminState: AdminPersistedState;
  recents: string[];
  onPushRecent: (prompt: string) => void;
  onNavigate: (mod: ShopifyModuleId, subTab?: string) => void;
  onExecuteSidekickAction: (action: SidekickActionSuggestion) => void;
  onOpenVoice: () => void;
}

export const ShopifyHomeView: React.FC<ShopifyHomeViewProps> = ({
  orders,
  customersCount,
  adminState,
  recents,
  onPushRecent,
  onNavigate,
  onExecuteSidekickAction,
  onOpenVoice,
}) => {
  const [dateWindow, setDateWindow] = useState<'Last 30 days' | 'Last 7 days' | 'Today'>('Last 30 days');
  const [channelScope, setChannelScope] = useState<'All channels' | 'Online Store' | 'B2B Wholesale' | 'Shop Vault'>('All channels');
  const [prompt, setPrompt] = useState('');
  const [showRecents, setShowRecents] = useState(false);
  const [showPlusMenu, setShowPlusMenu] = useState(false);
  const [waveformActive, setWaveformActive] = useState(false);
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [thread, setThread] = useState<SidekickMessage[]>([]);

  const kpis = useMemo(() => {
    const activeOrders = orders.filter((o) => String(o.status || '').toLowerCase() !== 'cancelled');
    const scopedOrders =
      channelScope === 'All channels'
        ? activeOrders
        : activeOrders.filter((o) => {
            const ch = String((o as any).channel || 'Online Store').toLowerCase();
            if (channelScope === 'Online Store') return ch.includes('online') || ch.includes('d2c') || !ch.includes('b2b');
            if (channelScope === 'B2B Wholesale') return ch.includes('b2b');
            return ch.includes('vault') || ch.includes('arutemika') || ch.includes('pos') || ch.includes('whatsapp');
          });
    const netOrderRevenue = scopedOrders.reduce(
      (s, o: any) => s + Math.max(0, (Number(o.total || o.amount) || 0) - (Number(o.refundedBdt) || 0)),
      0
    );
    const activeCatalogSales = adminState.products
      .filter((p) => p.status !== 'Archived')
      .reduce((s, p) => s + (Number(p.sales30d) || 0), 0);
    const mult = dateWindow === 'Today' ? 0.08 : dateWindow === 'Last 7 days' ? 0.31 : 1;
    const chMult =
      channelScope === 'All channels'
        ? 1
        : channelScope === 'Online Store'
          ? 0.48
          : channelScope === 'B2B Wholesale'
            ? 0.34
            : 0.18;
    const sessions = Math.round(28420 * mult * chMult);
    const sales = Math.round(activeCatalogSales * mult * chMult + netOrderRevenue);
    const orderCount = scopedOrders.length;
    const baselineOrders = Math.round(318 * mult * chMult) + scopedOrders.length;
    const convRate = sessions > 0 ? ((baselineOrders / sessions) * 100).toFixed(2) : '2.84';
    const liveVisitors = channelScope === 'All channels' ? 42 : 17;
    return { sessions, sales, orderCount, convRate, liveVisitors };
  }, [orders, adminState.products, dateWindow, channelScope]);

  const activeOrders = orders.filter((o) => String(o.status || '').toLowerCase() !== 'cancelled');
  const unfulfilledCount = activeOrders.filter(
    (o) => String(o.fulfillmentStatus || 'unfulfilled').toLowerCase() !== 'fulfilled'
  ).length;
  const unpaidCount = activeOrders.filter((o) => {
    const pay = String(o.paymentStatus || 'unpaid').toLowerCase();
    return pay !== 'paid' && pay !== 'refunded';
  }).length;
  const lowStockItems = adminState.products.filter((p) => p.status !== 'Archived' && p.available <= 20);

  const handleSubmit = async (customText?: string) => {
    const text = (customText ?? prompt).trim();
    if (!text || busy) return;
    setPrompt('');
    setShowRecents(false);
    setShowPlusMenu(false);
    onPushRecent(text);

    const userMsg: SidekickMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setThread((prev) => [...prev, userMsg]);
    setBusy(true);
    try {
      const reply = await runSidekickPrompt(text, { orders, adminState, customersCount });
      setThread((prev) => [...prev, reply]);
    } finally {
      setBusy(false);
    }
  };

  const toggleMic = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRec) {
      if (listening) {
        setListening(false);
        return;
      }
      try {
        const rec = new SpeechRec();
        rec.lang = 'en-US';
        rec.interimResults = false;
        setListening(true);
        rec.onresult = (evt: any) => {
          const transcript = evt?.results?.[0]?.[0]?.transcript || '';
          if (transcript) setPrompt((p) => (p ? `${p} ${transcript}` : transcript));
          setListening(false);
        };
        rec.onerror = () => setListening(false);
        rec.onend = () => setListening(false);
        rec.start();
        return;
      } catch {}
    }
    onOpenVoice();
  };

  return (
    <div className="space-y-6 max-w-[1220px] mx-auto">
      {/* Top KPI Bar */}
      <div className="shopify-card p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-[#EFEFEF]">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={dateWindow}
              onChange={(e) => setDateWindow(e.target.value as any)}
              aria-label="Date range"
              className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] text-xs font-semibold text-[#303030] bg-white cursor-pointer"
            >
              <option value="Last 30 days">Last 30 days</option>
              <option value="Last 7 days">Last 7 days</option>
              <option value="Today">Today</option>
            </select>
            <span className="text-[#8A8A8A] text-xs">·</span>
            <select
              value={channelScope}
              onChange={(e) => setChannelScope(e.target.value as any)}
              aria-label="Channel filter"
              className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] text-xs font-semibold text-[#303030] bg-white cursor-pointer"
            >
              <option value="All channels">All channels</option>
              <option value="Online Store">Online Store</option>
              <option value="B2B Wholesale">B2B Wholesale</option>
              <option value="Shop Vault">Shop Vault</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('ANALYTICS', 'live_view')}
            className="text-xs font-semibold text-[#303030] hover:underline flex items-center gap-1.5 cursor-pointer"
          >
            <span>Open Live View</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <button
            type="button"
            onClick={() => onNavigate('ANALYTICS', 'analytics')}
            className="text-left p-2.5 rounded-lg hover:bg-[#F7F7F7] transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-medium text-[#616161]">Sessions</div>
            <div className="text-xl font-bold text-[#303030] tabular-nums mt-1">{kpis.sessions.toLocaleString()}</div>
            <div className="text-[11px] font-semibold text-[#0C5132] mt-0.5 tabular-nums">+14.2%</div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('ANALYTICS', 'analytics')}
            className="text-left p-2.5 rounded-lg hover:bg-[#F7F7F7] transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-medium text-[#616161]">Total sales</div>
            <div className="text-xl font-bold text-[#303030] tabular-nums mt-1">৳{kpis.sales.toLocaleString()}</div>
            <div className="text-[11px] font-semibold text-[#0C5132] mt-0.5 tabular-nums">+18.6%</div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('ORDERS', 'orders')}
            className="text-left p-2.5 rounded-lg hover:bg-[#F7F7F7] transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-medium text-[#616161]">Orders</div>
            <div className="text-xl font-bold text-[#303030] tabular-nums mt-1">{kpis.orderCount.toLocaleString()}</div>
            <div className="text-[11px] font-semibold text-[#0C5132] mt-0.5 tabular-nums">+9.4%</div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('ANALYTICS', 'reports')}
            className="text-left p-2.5 rounded-lg hover:bg-[#F7F7F7] transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-medium text-[#616161]">Conversion rate</div>
            <div className="text-xl font-bold text-[#303030] tabular-nums mt-1">{kpis.convRate}%</div>
            <div className="text-[11px] font-semibold text-[#0C5132] mt-0.5 tabular-nums">+0.41%</div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('ANALYTICS', 'live_view')}
            className="text-left p-2.5 rounded-lg hover:bg-[#F7F7F7] transition-colors cursor-pointer"
          >
            <div className="text-[11px] font-medium text-[#616161]">Live visitors</div>
            <div className="text-xl font-bold text-[#303030] tabular-nums mt-1 flex items-center gap-2">
              <span>{kpis.liveVisitors}</span>
              <span className="inline-block w-2 h-2 rounded-full bg-[#10B981]" />
            </div>
            <div className="text-[11px] text-[#616161] mt-0.5">Dhaka · Amsterdam · Berlin</div>
          </button>
        </div>
      </div>

      {/* Agent-First Greeting & Sidekick Hero Input */}
      <div className="max-w-[780px] mx-auto pt-2 space-y-4">
        <div className="text-center space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#616161]">
            <Sparkles className="w-4 h-4 text-[#008060]" />
            <span>Sidekick Operations Assistant</span>
          </div>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#1A1A1A]">
            Hey there! Let&apos;s continue growing your business.
          </h1>
        </div>

        {/* Work with Sidekick Prompt Card */}
        <div className="shopify-card p-3 sm:p-4 shadow-sm relative">
          <div className="flex flex-col gap-2.5">
            <textarea
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSubmit();
                }
              }}
              placeholder="Ask Sidekick to fulfill orders, inspect low stock, draft a campaign, or customize your theme..."
              className="w-full resize-none border-0 focus:outline-none text-sm text-[#303030] placeholder-[#8A8A8A] bg-transparent p-1"
            />

            {waveformActive && (
              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#F7F7F7] border border-[#E3E3E3]">
                <div className="flex items-center gap-2">
                  <AudioWaveform className="w-4 h-4 text-[#008060]" />
                  <span className="text-xs font-medium text-[#303030]">
                    Voice &amp; Audio PO Stream ready — speak or open Voice POS
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onOpenVoice}
                  className="px-3 py-1 rounded-full bg-[#303030] text-white text-xs font-semibold cursor-pointer"
                >
                  Open Voice PO
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F1F1F1]">
              <div className="flex items-center gap-1.5 relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowRecents((v) => !v);
                    setShowPlusMenu(false);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#F4F4F4] hover:bg-[#E3E3E3] text-xs font-medium text-[#303030] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <History className="w-3.5 h-3.5" />
                  <span>Recents</span>
                </button>
                <button
                  type="button"
                  title="Attach context or quick command"
                  onClick={() => {
                    setShowPlusMenu((v) => !v);
                    setShowRecents(false);
                  }}
                  className="w-8 h-8 rounded-lg bg-[#F4F4F4] hover:bg-[#E3E3E3] text-[#303030] inline-flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>

                {showRecents && (
                  <div className="absolute left-0 top-10 z-30 w-72 bg-white border border-[#E3E3E3] rounded-xl shadow-lg p-2 space-y-1">
                    <div className="px-2 py-1 text-[11px] font-semibold text-[#616161]">Recent Sidekick prompts</div>
                    {recents.map((item, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => void handleSubmit(item)}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#F5F5F5] text-xs text-[#303030] truncate cursor-pointer"
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                )}

                {showPlusMenu && (
                  <div className="absolute left-20 top-10 z-30 w-64 bg-white border border-[#E3E3E3] rounded-xl shadow-lg p-2 space-y-1">
                    <div className="px-2 py-1 text-[11px] font-semibold text-[#616161]">Attach live context</div>
                    <button
                      type="button"
                      onClick={() => {
                        setPrompt('Check low stock items and draft a purchase order');
                        setShowPlusMenu(false);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#F5F5F5] text-xs text-[#303030] cursor-pointer"
                    >
                      Inventory &amp; low stock context
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPrompt('Open theme customizer and review Dawn Atelier Pro');
                        setShowPlusMenu(false);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#F5F5F5] text-xs text-[#303030] cursor-pointer"
                    >
                      Online Store theme context
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPrompt('Run 6-agent operations swarm across channels');
                        setShowPlusMenu(false);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#F5F5F5] text-xs text-[#303030] cursor-pointer"
                    >
                      6-Agent Swarm telemetry
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  title="Voice dictation"
                  onClick={toggleMic}
                  className={`w-8 h-8 rounded-lg inline-flex items-center justify-center cursor-pointer ${
                    listening ? 'bg-[#FEE8E8] text-[#8E1F0B]' : 'bg-[#F4F4F4] hover:bg-[#E3E3E3] text-[#303030]'
                  }`}
                >
                  <Mic className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title="Voice waveform mode"
                  onClick={() => setWaveformActive((v) => !v)}
                  className={`w-8 h-8 rounded-lg inline-flex items-center justify-center cursor-pointer ${
                    waveformActive ? 'bg-[#CDFEE1] text-[#0C5132]' : 'bg-[#F4F4F4] hover:bg-[#E3E3E3] text-[#303030]'
                  }`}
                >
                  <AudioWaveform className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={!prompt.trim() || busy}
                  onClick={() => void handleSubmit()}
                  aria-label="Send to Sidekick"
                  className="w-8 h-8 rounded-full bg-[#303030] hover:bg-[#1A1A1A] disabled:opacity-40 text-white inline-flex items-center justify-center cursor-pointer"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Action Chips */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => void handleSubmit('Fulfill orders')}
            className="px-3.5 py-1.5 rounded-full bg-white border border-[#DCDCDC] hover:border-[#303030] text-xs font-semibold text-[#303030] inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <PackageCheck className="w-3.5 h-3.5 text-[#008060]" />
            <span>Fulfill orders ({unfulfilledCount})</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSubmit('Capture payments')}
            className="px-3.5 py-1.5 rounded-full bg-white border border-[#DCDCDC] hover:border-[#303030] text-xs font-semibold text-[#303030] inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <CreditCard className="w-3.5 h-3.5 text-[#303030]" />
            <span>Capture payments ({unpaidCount})</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSubmit('Check low stock inventory')}
            className="px-3.5 py-1.5 rounded-full bg-white border border-[#DCDCDC] hover:border-[#303030] text-xs font-semibold text-[#303030] inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <AlertCircle className="w-3.5 h-3.5 text-[#B45309]" />
            <span>Low stock ({lowStockItems.length})</span>
          </button>
          <button
            type="button"
            onClick={() => onExecuteSidekickAction({ label: 'Open Theme Customizer', actionType: 'open_theme_customizer' })}
            className="px-3.5 py-1.5 rounded-full bg-white border border-[#DCDCDC] hover:border-[#303030] text-xs font-semibold text-[#303030] inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <Store className="w-3.5 h-3.5 text-[#303030]" />
            <span>Customize Theme</span>
          </button>
        </div>

        {/* Live Sidekick Conversation Thread */}
        {thread.length > 0 && (
          <div className="shopify-card p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#EFEFEF] pb-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#303030]">
                <Sparkles className="w-3.5 h-3.5 text-[#008060]" />
                <span>Sidekick Session</span>
              </div>
              <button
                type="button"
                onClick={() => setThread([])}
                className="text-xs text-[#616161] hover:text-[#303030] inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            </div>
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {thread.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-3 rounded-xl text-xs leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#F4F4F4] text-[#303030] ml-8'
                      : 'bg-[#FAFAFA] border border-[#E3E3E3] text-[#303030] mr-4'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-[#616161] mb-1">
                    <span className="font-semibold text-[#303030]">
                      {msg.role === 'user' ? 'Rakib Himon' : 'Sidekick'}
                    </span>
                    <span>{msg.timestamp}</span>
                  </div>
                  <p className="whitespace-pre-line">{msg.text}</p>
                  {msg.actions && msg.actions.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2.5">
                      {msg.actions.map((act, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => onExecuteSidekickAction(act)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                            idx === 0
                              ? 'bg-[#303030] text-white hover:bg-[#1A1A1A]'
                              : 'bg-[#E3E3E3] text-[#303030] hover:bg-[#D4D4D4]'
                          }`}
                        >
                          {act.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {busy && (
                <div className="text-xs text-[#616161] px-2">Sidekick is analyzing live store telemetry...</div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 3-Column Recommendation Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
        <div className="shopify-card p-4 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#616161]">Fulfillment &amp; Courier</span>
              <span className="px-2 py-0.5 rounded-full bg-[#FFF1E3] text-[#5E4200] text-[11px] font-semibold">
                {unfulfilledCount} pending
              </span>
            </div>
            <h3 className="text-sm font-bold text-[#1A1A1A]">Dispatch ready orders via Steadfast &amp; DHL</h3>
            <p className="text-xs text-[#616161] leading-relaxed">
              Review buyer addresses, print packing slips, and capture pending COD authorizations in one workflow.
            </p>
          </div>
          <div className="flex items-center gap-2 pt-2 border-t border-[#F1F1F1]">
            <button
              type="button"
              onClick={() => onNavigate('ORDERS', 'orders')}
              className="shopify-btn-primary px-3.5 py-1.5 text-xs cursor-pointer"
            >
              Review orders
            </button>
            <button
              type="button"
              onClick={() => onExecuteSidekickAction({ label: 'Quick Sale POS', actionType: 'open_quick_sale' })}
              className="shopify-btn-secondary px-3.5 py-1.5 text-xs cursor-pointer"
            >
              + Create order
            </button>
          </div>
        </div>

        <div className="shopify-card p-4 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#616161]">Inventory Replenishment</span>
              <span className="px-2 py-0.5 rounded-full bg-[#CDFEE1] text-[#0C5132] text-[11px] font-semibold">
                {lowStockItems.length} low stock
              </span>
            </div>
            <h3 className="text-sm font-bold text-[#1A1A1A]">
              {lowStockItems.length > 0 ? 'Restock Low-Threshold SKUs' : 'Warehouse Inventory Healthy'}
            </h3>
            <p className="text-xs text-[#616161] leading-relaxed">
              {lowStockItems.length > 0
                ? `${lowStockItems[0].title} has ${lowStockItems[0].available} units available. Issue a supplier PO before the EU reorder window.`
                : 'All active catalog SKUs sit comfortably above the 20-unit reorder threshold across Dhaka & Gazipur.'}
            </p>
          </div>
          <div className="flex items-center gap-2 pt-2 border-t border-[#F1F1F1]">
            <button
              type="button"
              onClick={() => onNavigate('PRODUCTS', 'purchase_orders')}
              className="shopify-btn-primary px-3.5 py-1.5 text-xs cursor-pointer"
            >
              Create PO
            </button>
            <button
              type="button"
              onClick={() => onNavigate('PRODUCTS', 'inventory')}
              className="shopify-btn-secondary px-3.5 py-1.5 text-xs cursor-pointer"
            >
              Inventory
            </button>
          </div>
        </div>

        <div className="shopify-card p-4 flex flex-col justify-between gap-4 overflow-hidden">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#616161]">Online Store Studio</span>
              <span className="px-2 py-0.5 rounded-full bg-[#E0F0FF] text-[#00527C] text-[11px] font-semibold inline-flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Live
              </span>
            </div>
            <div className="flex items-center gap-3">
              <img
                src={STUDIO_IMAGES.heroBanner}
                alt="Hands and Head Showroom"
                referrerPolicy="no-referrer"
                className="w-16 h-12 rounded-lg object-cover border border-[#E3E3E3] shrink-0"
              />
              <div>
                <h3 className="text-sm font-bold text-[#1A1A1A]">Dawn Atelier Pro</h3>
                <p className="text-xs text-[#616161]">LCP 1.4s · INP 84ms · 3 active pages</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 pt-2 border-t border-[#F1F1F1]">
            <button
              type="button"
              onClick={() => onExecuteSidekickAction({ label: 'Customize Theme', actionType: 'open_theme_customizer' })}
              className="shopify-btn-primary px-3.5 py-1.5 text-xs cursor-pointer"
            >
              Customize theme
            </button>
            <button
              type="button"
              onClick={() => onNavigate('GROWTH', 'autopilot')}
              className="shopify-btn-secondary px-3.5 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <TrendingUp className="w-3 h-3" />
              <span>Growth</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
