import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ExternalLink,
  GripHorizontal,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  ShoppingBag,
  Shuffle,
  X,
} from 'lucide-react';
import { addVaultOrderFromStorefront, useRealDataVault } from '../../engine/realDataVault';
import { playOrderDopamineRing } from '../../services/dopamineAudio';
import { useBuilderStore } from '../../store/builderStore';

export const FloatingRawxDeck: React.FC = () => {
  const { state, dispatch, resolveMedia } = useBuilderStore();
  const vault = useRealDataVault();
  const bn = state.locale === 'bn';

  const [minimized, setMinimized] = useState(false);
  const [slotOffset, setSlotOffset] = useState(0);
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragOrigin = useRef<{ px: number; py: number; ox: number; oy: number } | null>(null);

  // Subtle living frame glide inside the floating deck
  useEffect(() => {
    if (minimized || !state.floatingDeckOpen) return;
    const id = window.setInterval(() => {
      setSlotOffset((prev) => (prev + 1) % 6);
    }, 5500);
    return () => window.clearInterval(id);
  }, [minimized, state.floatingDeckOpen]);

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => {
      if (!dragOrigin.current) return;
      const dx = e.clientX - dragOrigin.current.px;
      const dy = e.clientY - dragOrigin.current.py;
      const clampedX = Math.max(-560, Math.min(80, dragOrigin.current.ox + dx));
      const clampedY = Math.max(-360, Math.min(80, dragOrigin.current.oy + dy));
      setPos({ x: clampedX, y: clampedY });
    };
    const onUp = () => {
      setDragging(false);
      dragOrigin.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [dragging]);

  const deckAssets = useMemo(() => {
    const pool = state.mediaPool;
    if (pool.length === 0) return [];
    const stride = [1, 3, 5, 2, 4, 0];
    return [0, 1, 2].map((i) => {
      const idx = (slotOffset + stride[i] + state.shuffleIteration) % pool.length;
      return pool[idx];
    });
  }, [state.mediaPool, slotOffset, state.shuffleIteration]);

  const featuredSku = useMemo(() => {
    if (vault.products.length === 0) return null;
    const idx = (slotOffset + state.shuffleIteration) % vault.products.length;
    return vault.products[idx];
  }, [vault.products, slotOffset, state.shuffleIteration]);

  const handleQuickOrder = async () => {
    if (!featuredSku) return;
    await addVaultOrderFromStorefront({
      product: featuredSku,
      qty: 1,
      channel: 'RAWx Floating Stage',
      destination: 'Dhaka, Bangladesh',
    });
    if (state.soundAlertEnabled) {
      playOrderDopamineRing('order');
    }
    dispatch({
      type: 'SET_TOAST',
      payload: `Added live order for ${featuredSku.sku} (৳${featuredSku.priceBdt.toLocaleString()})`,
    });
  };

  if (!state.floatingDeckOpen) {
    return (
      <div className="fixed bottom-4 right-4 z-30 hidden md:block">
        <button
          type="button"
          onClick={() => dispatch({ type: 'SET_FLOATING_DECK_OPEN', payload: true })}
          title={bn ? 'লাইভ RAWx ডেক খুলুন' : 'Open Floating RAWx Deck'}
          aria-label="Open Floating RAWx Deck"
          className="w-9 h-9 rounded-xl bg-[#0c0c11]/95 hover:bg-[#14141d] border border-white/[0.10] text-zinc-300 hover:text-zinc-100 shadow-xl inline-flex items-center justify-center cursor-pointer transition-colors"
        >
          <Play className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div
      style={{ transform: `translate3d(${pos.x}px, ${pos.y}px, 0)` }}
      className="fixed bottom-5 right-5 z-30 hidden lg:block w-[336px] rounded-xl bg-[#0c0c11]/95 backdrop-blur-md border border-white/[0.12] shadow-2xl overflow-hidden text-zinc-100"
    >
      {/* Draggable Handle Header */}
      <div
        onPointerDown={(e) => {
          setDragging(true);
          dragOrigin.current = { px: e.clientX, py: e.clientY, ox: pos.x, oy: pos.y };
        }}
        className="h-9 px-3 bg-[#08080c] border-b border-white/[0.08] flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing select-none"
      >
        <div className="flex items-center gap-2 min-w-0">
          <GripHorizontal className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
          <span className="text-[11px] font-mono font-medium text-zinc-300 truncate">
            RAWx LIVING DECK
          </span>
        </div>

        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="flex items-center gap-1 shrink-0"
        >
          <button
            type="button"
            onClick={() => {
              setSlotOffset((s) => s + 1);
              dispatch({ type: 'SHUFFLE_TEMPLATE_DRAMATIC' });
            }}
            title={bn ? 'রিল শাফল' : 'Distant-step shuffle'}
            aria-label="Shuffle live deck reels"
            className="w-6 h-6 rounded hover:bg-white/10 text-zinc-300 hover:text-[#facc15] flex items-center justify-center cursor-pointer"
          >
            <Shuffle className="w-3 h-3" />
          </button>
          {(pos.x !== 0 || pos.y !== 0) && (
            <button
              type="button"
              onClick={() => setPos({ x: 0, y: 0 })}
              title="Reset dock position"
              aria-label="Reset dock position"
              className="w-6 h-6 rounded hover:bg-white/10 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setMinimized((v) => !v)}
            title={minimized ? 'Expand' : 'Minimize'}
            aria-label={minimized ? 'Expand' : 'Minimize'}
            className="w-6 h-6 rounded hover:bg-white/10 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
          >
            {minimized ? <Maximize2 className="w-3 h-3" /> : <Minimize2 className="w-3 h-3" />}
          </button>
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_FLOATING_DECK_OPEN', payload: false })}
            title="Hide floating deck"
            aria-label="Hide floating deck"
            className="w-6 h-6 rounded hover:bg-white/10 text-zinc-400 hover:text-[#e11d48] flex items-center justify-center cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      {!minimized && (
        <div className="p-3 space-y-2.5">
          {/* 3-Reel Mini Live Stage */}
          <div className="grid grid-cols-3 gap-1.5">
            {deckAssets.map((item, idx) => {
              const resolved = resolveMedia(item?.id);
              return (
                <button
                  key={`${resolved.id}-${idx}`}
                  type="button"
                  onClick={() =>
                    dispatch({
                      type: 'OPEN_LIVE_BROWSER',
                      payload: { open: true, siteId: 'rawx_storefront' },
                    })
                  }
                  className="group relative aspect-[3/4] rounded-md overflow-hidden bg-black border border-white/10 cursor-pointer"
                >
                  <img
                    src={resolved.url}
                    alt={resolved.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover opacity-85 group-hover:scale-105 group-hover:opacity-100 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                  <div className="absolute bottom-1 left-1.5 right-1 text-[9px] font-mono text-zinc-200 truncate text-left">
                    {resolved.specTag}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Live Bound Locked SKU Strip */}
          {featuredSku && (
            <div className="p-2.5 rounded-lg bg-[#050507] border border-white/10 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-white truncate">
                  {featuredSku.title}
                </div>
                <div className="text-[10px] font-mono text-zinc-400 tabular-nums truncate">
                  {featuredSku.sku} · ৳{featuredSku.priceBdt.toLocaleString()} · {featuredSku.stock} stk
                </div>
              </div>
              <button
                type="button"
                onClick={handleQuickOrder}
                className="h-7 px-2.5 rounded bg-[#e11d48] hover:bg-[#be123c] text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <ShoppingBag className="w-3 h-3" />
                <span>{bn ? 'অর্ডার' : 'Order'}</span>
              </button>
            </div>
          )}

          {/* Action Footer */}
          <div className="flex items-center gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() =>
                dispatch({
                  type: 'SET_NAV',
                  payload: { nav: 'Online Store', subView: 'Live Customizer' },
                })
              }
              className="flex-1 h-8 px-2.5 rounded bg-[#101018] hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-white inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>{bn ? 'হেভি বিল্ডার' : 'Heavy Builder'}</span>
              <ArrowUpRight className="w-3 h-3 text-[#facc15]" />
            </button>
            <button
              type="button"
              onClick={() =>
                dispatch({
                  type: 'OPEN_LIVE_BROWSER',
                  payload: { open: true, siteId: 'rawx_storefront' },
                })
              }
              className="flex-1 h-8 px-2.5 rounded bg-[#101018] hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-zinc-200 inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <ExternalLink className="w-3 h-3 text-[#10b981]" />
              <span>{bn ? 'লাইভ সাইট' : 'Live Stage'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
