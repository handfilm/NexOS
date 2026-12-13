import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Bell,
  Camera,
  Check,
  ChevronRight,
  CreditCard,
  Layers,
  PackageCheck,
  RefreshCw,
  ShoppingBag,
  Smartphone,
  Terminal,
  Truck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  addVaultOrderFromStorefront,
  updateVaultOrdersStatus,
  useRealDataVault,
} from '../../engine/realDataVault';
import { playOrderDopamineRing } from '../../services/dopamineAudio';
import { useBuilderStore } from '../../store/builderStore';
import { ScaleOrder } from '../../types/scaleEnterprise';
import { SaasSalesLandingPage } from '../saas/SaasSalesLandingPage';

type AndroidTabId = 'pulse' | 'orders' | 'live_rawx' | 'eye_ai' | 'saas';

interface SwipeOrderCardProps {
  order: ScaleOrder;
  bn: boolean;
  onDispatch: (order: ScaleOrder) => void;
}

const SwipeDispatchOrderCard: React.FC<SwipeOrderCardProps> = ({ order, bn, onDispatch }) => {
  const [dragX, setDragX] = useState(0);
  const [swiping, setSwiping] = useState(false);
  const startXRef = useRef<number | null>(null);
  const alreadyDispatched = ['shipped', 'delivered', 'completed', 'fulfilled'].includes(
    order.status.toLowerCase()
  );

  const handlePointerDown = (e: React.PointerEvent) => {
    if (alreadyDispatched) return;
    startXRef.current = e.clientX;
    setSwiping(true);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!swiping || startXRef.current === null || alreadyDispatched) return;
    const dx = Math.max(0, Math.min(130, e.clientX - startXRef.current));
    setDragX(dx);
  };

  const handlePointerUp = () => {
    if (!swiping) return;
    setSwiping(false);
    if (dragX >= 82 && !alreadyDispatched) {
      onDispatch(order);
    }
    setDragX(0);
    startXRef.current = null;
  };

  return (
    <div className="relative rounded-xl overflow-hidden bg-[#050507] border border-white/10 select-none">
      {/* Reveal Dispatch Layer Behind Swipe */}
      <div className="absolute inset-0 bg-[#10b981]/20 flex items-center justify-start px-4 text-xs font-mono font-bold text-[#10b981]">
        <Truck className="w-4 h-4 mr-2" />
        <span>{bn ? 'ছেড়ে দিন -> ডিসপ্যাচ' : 'RELEASE TO DISPATCH'}</span>
      </div>

      {/* Foreground Draggable Order Surface */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{
          transform: `translate3d(${dragX}px, 0, 0)`,
          transition: swiping ? 'none' : 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
          touchAction: 'pan-y',
        }}
        className="relative bg-[#09090e] p-3.5 flex items-center justify-between gap-3 cursor-grab active:cursor-grabbing"
      >
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-black text-white">{order.orderNumber}</span>
            <span className="text-[10px] font-mono text-[#facc15]">{order.channel}</span>
          </div>
          <div className="text-xs text-zinc-200 font-medium truncate">
            {order.customerName} · {order.destination}
          </div>
          <div className="text-[11px] font-mono text-zinc-400 tabular-nums truncate">
            {order.skuSummary} · ৳{order.totalBdt.toLocaleString()}
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (!alreadyDispatched) onDispatch(order);
          }}
          disabled={alreadyDispatched}
          className={`min-h-[44px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
            alreadyDispatched
              ? 'bg-[#10b981]/15 text-[#10b981] border border-[#10b981]/30 cursor-default'
              : 'bg-[#e11d48] hover:bg-[#be123c] text-white'
          }`}
        >
          {alreadyDispatched ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>{order.status}</span>
            </>
          ) : (
            <>
              <span>{bn ? 'সোয়াইপ →' : 'Swipe Dispatch'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export const AndroidMobileStage: React.FC<{ onSwitchToClassic?: () => void }> = ({
  onSwitchToClassic,
}) => {
  const { state, dispatch, resolveMedia } = useBuilderStore();
  const vault = useRealDataVault();
  const bn = state.locale === 'bn';

  const [activeTab, setActiveTab] = useState<AndroidTabId>('pulse');
  const [phoneShellPreview, setPhoneShellPreview] = useState(false);
  const [dispatchedCount, setDispatchedCount] = useState(0);

  const pendingOrders = useMemo(
    () =>
      vault.orders
        .filter((o) => !['delivered', 'completed', 'fulfilled'].includes(o.status.toLowerCase()))
        .slice(0, 14),
    [vault.orders]
  );

  const totalPipelineBdt = useMemo(
    () => vault.orders.reduce((sum, o) => sum + o.totalBdt, 0),
    [vault.orders]
  );

  const handleSwipeDispatch = (order: ScaleOrder) => {
    updateVaultOrdersStatus([order.id], 'Shipped');
    setDispatchedCount((c) => c + 1);
    if (state.soundAlertEnabled) {
      playOrderDopamineRing('dispatch');
    }
    dispatch({
      type: 'SET_TOAST',
      payload: `Dispatched ${order.orderNumber} (${order.customerName})`,
    });
  };

  const handleTestRing = () => {
    if (!state.soundAlertEnabled) {
      dispatch({ type: 'SET_SOUND_ALERT', payload: true });
    }
    playOrderDopamineRing('order');
    dispatch({
      type: 'SET_TOAST',
      payload: bn
        ? 'নতুন অর্ডার ডোপামিন রিং 🔔 ৳৬,৪৫০ বাজানো হয়েছে'
        : 'Dopamine Order Ring 🔔 ৳6,450 fired',
    });
  };

  const tabs: { id: AndroidTabId; label: string; labelBn: string; icon: React.ReactNode }[] = [
    { id: 'pulse', label: 'Pulse', labelBn: 'পালস', icon: <Activity className="w-5 h-5" /> },
    { id: 'orders', label: 'Orders', labelBn: 'অর্ডার', icon: <ShoppingBag className="w-5 h-5" /> },
    { id: 'live_rawx', label: 'Live RAWx', labelBn: 'লাইভ RAWx', icon: <Layers className="w-5 h-5" /> },
    { id: 'eye_ai', label: 'Eye of AI', labelBn: 'Eye of AI', icon: <Camera className="w-5 h-5" /> },
    { id: 'saas', label: 'SaaS', labelBn: 'SaaS', icon: <CreditCard className="w-5 h-5" /> },
  ];

  return (
    <div className="space-y-4">
      {/* Top Android OS Controls Strip */}
      <div className="rounded-xl bg-[#09090e] border border-white/10 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_ANDROID_MODE', payload: false })}
            className="min-h-[40px] px-3 rounded-lg bg-[#050507] hover:bg-white/10 border border-white/15 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#facc15]" />
            <span>{bn ? 'ডেস্কটপ OS' : 'Desktop OS'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (onSwitchToClassic) {
                onSwitchToClassic();
              } else {
                const w = window as unknown as { setOsVersion?: (v: string) => void };
                w.setOsVersion?.('classic');
              }
            }}
            className="min-h-[40px] px-3 rounded-lg bg-[#050507] hover:bg-white/10 border border-[#facc15]/40 text-xs font-mono font-bold text-[#facc15] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>{bn ? 'ক্লাসিক মোড' : 'Classic Mode'}</span>
          </button>

          <div className="text-xs font-mono">
            <span className="font-bold text-white">HANDS &amp; HEAD ANDROID OS</span>
            <span aria-hidden="true" className="mx-1.5 text-zinc-600">·</span>
            <span className="text-[#10b981]">{vault.stats.ordersCount} Live Orders</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleTestRing}
            className="min-h-[40px] px-3 rounded-lg bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>{bn ? 'অর্ডার রিং 🔔' : 'Test Ring 🔔'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              dispatch({ type: 'SET_SOUND_ALERT', payload: !state.soundAlertEnabled })
            }
            className="min-h-[40px] px-3 rounded-lg bg-[#050507] border border-white/15 text-xs font-mono text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {state.soundAlertEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-[#10b981]" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-zinc-500" />
            )}
            <span>{state.soundAlertEnabled ? 'CHIME ON' : 'MUTED'}</span>
          </button>

          <button
            type="button"
            onClick={() => setPhoneShellPreview((v) => !v)}
            className={`min-h-[40px] px-3 rounded-lg border text-xs font-mono font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              phoneShellPreview
                ? 'bg-[#facc15] text-[#050507] border-[#facc15]'
                : 'bg-[#050507] text-zinc-300 border-white/15'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>{phoneShellPreview ? '390PX SHELL' : 'FULL STAGE'}</span>
          </button>
        </div>
      </div>

      {/* Responsive Full Stage OR 390px Handheld Emulator Frame */}
      <div className={phoneShellPreview ? 'flex justify-center py-2' : ''}>
        <div
          className={`flex flex-col rounded-2xl bg-[#050507] border border-white/15 overflow-hidden ${
            phoneShellPreview
              ? 'w-[390px] max-w-full h-[760px] shadow-2xl'
              : 'w-full min-h-[640px]'
          }`}
        >
          {/* Compact Mobile Status Header */}
          <div className="h-12 px-4 bg-[#09090e] border-b border-white/10 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="font-black text-white">RAWx</span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span className="text-[#facc15] truncate">
                {tabs.find((t) => t.id === activeTab)?.[bn ? 'labelBn' : 'label']}
              </span>
            </div>
            <div className="text-[11px] font-mono text-[#10b981] tabular-nums">
              ৳{totalPipelineBdt.toLocaleString()}
            </div>
          </div>

          {/* Scrollable Thumb-Friendly Content */}
          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {activeTab === 'pulse' && (
              <>
                {/* Android 4x2 Home Screen Widget Preview */}
                <div className="rounded-2xl bg-[#09090e] border border-white/15 p-4 space-y-3">
                  <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                    <span>ANDROID 4×2 HOME SCREEN WIDGET</span>
                    <span className="text-[#10b981]">LIVE · SYNCED</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-xl bg-[#050507] border border-white/10">
                      <div className="text-[10px] font-mono text-zinc-500">PIPELINE</div>
                      <div className="text-base font-black text-white font-mono tabular-nums mt-0.5">
                        ৳{(totalPipelineBdt / 100000).toFixed(2)}L
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#050507] border border-white/10">
                      <div className="text-[10px] font-mono text-zinc-500">OPEN ORDERS</div>
                      <div className="text-base font-black text-[#facc15] font-mono tabular-nums mt-0.5">
                        {pendingOrders.length}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#050507] border border-white/10">
                      <div className="text-[10px] font-mono text-zinc-500">CUSTOMERS</div>
                      <div className="text-base font-black text-white font-mono tabular-nums mt-0.5">
                        {vault.stats.customersCount.toLocaleString()}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#050507] border border-white/10">
                      <div className="text-[10px] font-mono text-zinc-500">SWIPED</div>
                      <div className="text-base font-black text-[#10b981] font-mono tabular-nums mt-0.5">
                        +{dispatchedCount}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleTestRing}
                      className="min-h-[44px] rounded-xl bg-[#050507] hover:bg-[#101018] border border-white/10 text-[11px] font-bold text-[#facc15] flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                    >
                      <Bell className="w-4 h-4" />
                      <span>Ring</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('orders')}
                      className="min-h-[44px] rounded-xl bg-[#050507] hover:bg-[#101018] border border-white/10 text-[11px] font-bold text-white flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                    >
                      <PackageCheck className="w-4 h-4 text-[#10b981]" />
                      <span>Dispatch</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('eye_ai')}
                      className="min-h-[44px] rounded-xl bg-[#050507] hover:bg-[#101018] border border-white/10 text-[11px] font-bold text-white flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                    >
                      <Camera className="w-4 h-4 text-[#e11d48]" />
                      <span>Eye Scan</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('live_rawx')}
                      className="min-h-[44px] rounded-xl bg-[#050507] hover:bg-[#101018] border border-white/10 text-[11px] font-bold text-white flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                    >
                      <Layers className="w-4 h-4 text-zinc-300" />
                      <span>RAWx</span>
                    </button>
                  </div>
                </div>

                {/* Quick Swipe Queue Preview */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white">
                      {bn ? 'সোয়াইপ-টু-ডিসপ্যাচ অর্ডার কিউ' : 'Swipe-to-Dispatch Queue'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('orders')}
                      className="text-xs font-mono text-[#facc15] hover:underline cursor-pointer"
                    >
                      {bn ? 'সব দেখুন' : 'All Orders'}
                    </button>
                  </div>
                  <div className="space-y-2">
                    {pendingOrders.slice(0, 4).map((ord) => (
                      <SwipeDispatchOrderCard
                        key={ord.id}
                        order={ord}
                        bn={bn}
                        onDispatch={handleSwipeDispatch}
                      />
                    ))}
                  </div>
                </div>
              </>
            )}

            {activeTab === 'orders' && (
              <div className="space-y-2.5">
                <div className="text-xs font-mono text-zinc-400">
                  {bn
                    ? 'ডানদিকে সোয়াইপ করে সরাসরি কুরিয়ারে পাঠান'
                    : 'Drag right across any card (or tap Swipe Dispatch) to ship real orders'}
                </div>
                {pendingOrders.map((ord) => (
                  <SwipeDispatchOrderCard
                    key={ord.id}
                    order={ord}
                    bn={bn}
                    onDispatch={handleSwipeDispatch}
                  />
                ))}
              </div>
            )}

            {activeTab === 'live_rawx' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">
                    {bn ? 'লাইভ RAWx ড্রপ ও রিল স্ট্রিপ' : 'Live RAWx Drop & Motion Reels'}
                  </span>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'SHUFFLE_TEMPLATE_DRAMATIC' })}
                    className="min-h-[36px] px-3 rounded-lg bg-[#09090e] border border-white/15 text-xs font-mono text-[#facc15] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Shuffle Reels</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {state.mediaPool.slice(0, 6).map((asset) => {
                    const m = resolveMedia(asset.id);
                    return (
                      <div
                        key={m.id}
                        className="relative aspect-[3/4] rounded-xl overflow-hidden bg-black border border-white/10"
                      >
                        <img
                          src={m.url}
                          alt={m.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                        <div className="absolute bottom-2 left-2.5 right-2 text-[10px] font-mono text-white truncate">
                          {m.specTag}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-2">
                  {vault.products.slice(0, 6).map((sku) => (
                    <div
                      key={sku.id}
                      className="p-3 rounded-xl bg-[#09090e] border border-white/10 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{sku.title}</div>
                        <div className="text-[11px] font-mono text-zinc-400 tabular-nums">
                          {sku.sku} · ৳{sku.priceBdt.toLocaleString()} · {sku.stock} pcs
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await addVaultOrderFromStorefront({
                            product: sku,
                            qty: 1,
                            channel: 'Android Live RAWx',
                          });
                          if (state.soundAlertEnabled) playOrderDopamineRing('order');
                          dispatch({
                            type: 'SET_TOAST',
                            payload: `Added order for ${sku.sku}`,
                          });
                        }}
                        className="min-h-[40px] px-3 rounded-lg bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold cursor-pointer shrink-0"
                      >
                        {bn ? '+ অর্ডার' : '+ Order'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'eye_ai' && (
              <div className="rounded-xl bg-[#09090e] border border-white/15 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-bold text-white">EYE OF AI · Mobile HUD</div>
                  <span className="text-xs font-mono text-[#10b981]">
                    {state.visualMemories.length} Trained Nodes
                  </span>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  {bn
                    ? 'পূর্ণ ক্যামেরা স্ক্যানার ও QA ক্যালিপার খুলতে নিচের বাটনে ট্যাপ করুন।'
                    : 'Launch the full Eye of AI camera viewfinder, READ-IQ OCR extractor, and cut-tolerance QA scanner.'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {state.visualMemories.slice(0, 4).map((mem) => (
                    <div
                      key={mem.id}
                      className="p-3 rounded-lg bg-[#050507] border border-white/10 space-y-1"
                    >
                      <div className="text-xs font-bold text-white truncate">{mem.title}</div>
                      <div className="text-[11px] font-mono text-[#facc15]">
                        {mem.suggestedSku}{mem.gsmOrMm ? ` · ${mem.gsmOrMm}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    dispatch({ type: 'SET_ANDROID_MODE', payload: false });
                    dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'Eye of AI' });
                  }}
                  className="w-full min-h-[48px] rounded-xl bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold cursor-pointer"
                >
                  {bn ? 'পূর্ণ EYE OF AI ক্যামেরা খুলুন 👁' : 'Open Full Eye of AI Studio 👁'}
                </button>
              </div>
            )}

            {activeTab === 'saas' && <SaasSalesLandingPage />}
          </div>

          {/* Fixed Mobile Thumb-Zone Bottom Navigation Bar (<15% height, >=48px targets) */}
          <nav
            aria-label="Android bottom navigation"
            className="h-16 shrink-0 bg-[#09090e]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-5 items-center px-1"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-lg cursor-pointer transition-colors ${
                    active ? 'text-[#e11d48] font-bold' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {tab.icon}
                  <span className="text-[10px] font-medium whitespace-nowrap truncate max-w-[70px]">
                    {bn ? tab.labelBn : tab.label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );
};
