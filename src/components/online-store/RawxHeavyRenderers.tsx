import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Pause,
  Play,
  ShoppingBag,
  SlidersHorizontal,
} from 'lucide-react';
import { DEFAULT_RAWX_TOKENS, RawxDesignTokens } from '../../data/rawxHeavyTheme';
import { addVaultOrderFromStorefront, useRealDataVault } from '../../engine/realDataVault';
import { useBuilderStore } from '../../store/builderStore';
import { MediaAssetItem, RawxSliderMode, SectionInstance, ViewportMode } from '../../types/builder';
import { ScaleProduct } from '../../types/scaleEnterprise';

interface HeavyRendererProps {
  section: SectionInstance;
  viewport: ViewportMode;
  wrapperClass: string;
  densityPad: string;
  accentBg: string;
  primary: MediaAssetItem;
  secondary: MediaAssetItem;
  gallery: MediaAssetItem[];
  designTokens?: RawxDesignTokens;
  onSelect?: () => void;
  renderOverlayControls: () => React.ReactNode;
}

const SLIDER_MODE_LABELS: { id: RawxSliderMode; label: string }[] = [
  { id: 'snap_filmstrip', label: 'Snap Filmstrip' },
  { id: 'coverflow_3d', label: '3D Coverflow' },
  { id: 'dual_counter_glide', label: 'Dual Counter-Glide' },
  { id: 'split_wipe_curtain', label: 'Split-Wipe Curtain' },
  { id: 'stacked_z_deck', label: 'Stacked Z-Deck' },
];

export const RawxHeavyRenderer: React.FC<HeavyRendererProps> = ({
  section,
  viewport,
  wrapperClass,
  densityPad,
  accentBg,
  primary,
  secondary,
  gallery,
  designTokens = DEFAULT_RAWX_TOKENS,
  onSelect,
  renderOverlayControls,
}) => {
  const { state, dispatch, resolveMedia } = useBuilderStore();
  const vault = useRealDataVault();
  const isMobile = viewport === 'Mobile';
  const p = section.props;

  // Interactive local controls for live preview interactivity
  const [activeLang, setActiveLang] = useState<'en' | 'bn' | 'hi'>(state.locale === 'bn' ? 'bn' : 'en');
  const [directorPlaying, setDirectorPlaying] = useState<boolean>(p.autoDirector ?? true);
  const [speed, setSpeed] = useState<0.5 | 1 | 1.5>(p.playbackSpeed || 1);
  const [reelFrameTick, setReelFrameTick] = useState(0);

  const [sliderMode, setSliderMode] = useState<RawxSliderMode>(p.sliderMode || 'coverflow_3d');
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [curtainPct, setCurtainPct] = useState(54);

  const [tiltCard, setTiltCard] = useState<{ idx: number; rx: number; ry: number } | null>(null);
  const [openBladeId, setOpenBladeId] = useState<string>(p.specBlades?.[0]?.id || 'blade-hide');
  const [addedSkuToast, setAddedSkuToast] = useState<string | null>(null);

  useEffect(() => {
    if (p.sliderMode) setSliderMode(p.sliderMode);
  }, [p.sliderMode]);

  useEffect(() => {
    if (p.playbackSpeed) setSpeed(p.playbackSpeed);
  }, [p.playbackSpeed]);

  useEffect(() => {
    if (typeof p.autoDirector === 'boolean') setDirectorPlaying(p.autoDirector);
  }, [p.autoDirector]);

  useEffect(() => {
    if (section.type !== '3_REEL_SYNC_THEATER' || !directorPlaying) return;
    const ms = Math.round(1800 / speed);
    const id = window.setInterval(() => {
      setReelFrameTick((v) => (v + 1) % 3);
    }, ms);
    return () => window.clearInterval(id);
  }, [section.type, directorPlaying, speed]);

  // ============================================================================
  // 1. HERO_CINEMA_STAGE
  // ============================================================================
  if (section.type === 'HERO_CINEMA_STAGE') {
    const subCopy =
      activeLang === 'bn'
        ? p.subtitleBn || p.subheading
        : activeLang === 'hi'
          ? p.subtitleHi || p.subheading
          : p.subtitleEn || p.subheading;

    return (
      <section
        onClick={onSelect}
        style={{ backgroundColor: designTokens.surfaceObsidian }}
        className={`${wrapperClass} relative min-h-[390px] text-white overflow-hidden flex items-end border-b border-white/10`}
      >
        {renderOverlayControls()}
        <img
          src={primary.url}
          alt={p.heading}
          referrerPolicy="no-referrer"
          style={{
            opacity: designTokens.videoOpacity,
            transform: `scale(1)`,
          }}
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover/sec:scale-105"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `linear-gradient(180deg, rgba(5,5,7,0.22) 0%, rgba(5,5,7,0.68) 55%, ${designTokens.surfaceObsidian} 100%)`,
          }}
        />

        {/* Hover-reveal telemetry bar */}
        <div className="absolute top-3 left-4 right-14 z-10 flex flex-wrap items-center justify-between gap-2">
          <div className="px-2.5 py-1 rounded bg-black/80 border border-white/15 text-[10px] font-mono tracking-wider text-zinc-200 inline-flex items-center gap-2">
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: designTokens.crimsonAccent }}
            />
            <span>{p.eyebrow}</span>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="inline-flex p-0.5 rounded bg-black/80 border border-white/15 text-[10px] font-mono"
          >
            {(['en', 'bn', 'hi'] as const).map((lng) => (
              <button
                key={lng}
                type="button"
                onClick={() => setActiveLang(lng)}
                className={`px-2 py-0.5 rounded uppercase cursor-pointer ${
                  activeLang === lng ? 'text-[#050507] font-bold' : 'text-zinc-400 hover:text-white'
                }`}
                style={activeLang === lng ? { backgroundColor: designTokens.goldAccent } : undefined}
              >
                {lng}
              </button>
            ))}
          </div>
        </div>

        <div className={`relative z-10 w-full ${densityPad} space-y-3`}>
          <div className="opacity-75 group-hover/sec:opacity-100 transition-opacity text-[10px] font-mono tracking-widest uppercase text-[#facc15]">
            {p.telemetryLine || `${primary.brand} · ${primary.specTag} · 4K CINEMA`}
          </div>

          <h2
            className={`${
              isMobile ? 'text-2xl' : 'text-4xl sm:text-5xl'
            } font-black tracking-tight leading-none uppercase max-w-3xl`}
          >
            {p.heading}
          </h2>

          <p className="text-xs sm:text-sm text-zinc-200 max-w-2xl leading-relaxed">{subCopy}</p>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <span
              className="px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 text-white"
              style={{
                backgroundColor: designTokens.crimsonAccent,
                borderRadius: `${designTokens.cardRadiusPx}px`,
              }}
            >
              <span>{p.ctaLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
            {p.secondaryCtaLabel && (
              <span
                className="px-4 py-2 border border-white/25 bg-black/50 text-xs font-mono text-zinc-100"
                style={{ borderRadius: `${designTokens.cardRadiusPx}px` }}
              >
                {p.secondaryCtaLabel}
              </span>
            )}
            {p.linkUrl && (
              <span className="text-[10px] font-mono text-zinc-400 truncate max-w-[260px]">
                {p.linkUrl}
              </span>
            )}
          </div>
        </div>
      </section>
    );
  }

  // ============================================================================
  // 2. 3_REEL_SYNC_THEATER
  // ============================================================================
  if (section.type === '3_REEL_SYNC_THEATER') {
    const panes = [
      { label: 'PRIMARY', media: gallery[0] || primary, code: 'CAM-A · 16:9' },
      { label: 'MACRO CUT', media: gallery[1] || secondary, code: 'MACRO · 2.4MM' },
      { label: 'MOTION ALT', media: gallery[2] || gallery[0] || primary, code: 'ALT · 9:16' },
    ];

    return (
      <section
        onClick={onSelect}
        style={{ backgroundColor: designTokens.surfaceObsidian }}
        className={`${wrapperClass} text-white border-b border-white/10 ${densityPad}`}
      >
        {renderOverlayControls()}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <div
              className="text-[11px] font-mono tracking-wider"
              style={{ color: designTokens.goldAccent }}
            >
              {p.eyebrow}
            </div>
            <h3 className="text-xl font-extrabold tracking-tight mt-0.5">{p.heading}</h3>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-1.5 bg-[#09090e] border border-white/15 rounded p-1 text-[10px] font-mono"
          >
            <button
              type="button"
              onClick={() => {
                const nextAuto = !directorPlaying;
                setDirectorPlaying(nextAuto);
                dispatch({
                  type: 'UPDATE_SECTION_PROPS',
                  payload: { id: section.id, patch: { autoDirector: nextAuto } },
                });
              }}
              className="px-2.5 py-1 rounded font-bold inline-flex items-center gap-1 cursor-pointer"
              style={{
                backgroundColor: directorPlaying ? designTokens.crimsonAccent : '#14141B',
                color: '#FFFFFF',
              }}
            >
              {directorPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              <span>{directorPlaying ? 'AUTO ON' : '▶ AUTO'}</span>
            </button>

            {([0.5, 1, 1.5] as const).map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => {
                  setSpeed(sp);
                  dispatch({
                    type: 'UPDATE_SECTION_PROPS',
                    payload: { id: section.id, patch: { playbackSpeed: sp } },
                  });
                }}
                className={`px-2 py-1 rounded cursor-pointer ${
                  speed === sp ? 'text-[#050507] font-bold' : 'text-zinc-400 hover:text-white'
                }`}
                style={speed === sp ? { backgroundColor: designTokens.goldAccent } : undefined}
              >
                {sp.toFixed(1)}×
              </button>
            ))}
          </div>
        </div>

        <div
          className={`grid ${isMobile ? 'grid-cols-1' : 'grid-cols-3'}`}
          style={{ gap: `${designTokens.gridGapPx}px` }}
        >
          {panes.map((pane, idx) => {
            const focused = directorPlaying && reelFrameTick === idx;
            return (
              <div
                key={pane.label}
                style={{
                  borderRadius: `${designTokens.cardRadiusPx}px`,
                  borderColor: focused ? designTokens.goldAccent : 'rgba(255,255,255,0.12)',
                }}
                className="relative aspect-[4/3] border bg-black overflow-hidden group/pane"
              >
                <img
                  src={pane.media.url}
                  alt={pane.media.title}
                  referrerPolicy="no-referrer"
                  style={{
                    opacity: designTokens.videoOpacity,
                    transform: focused ? `scale(${designTokens.hoverZoomScale})` : 'scale(1)',
                  }}
                  className="w-full h-full object-cover transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/35" />
                <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between text-[10px] font-mono">
                  <span
                    className="px-2 py-0.5 rounded font-bold text-[#050507]"
                    style={{
                      backgroundColor: focused ? designTokens.goldAccent : 'rgba(255,255,255,0.85)',
                    }}
                  >
                    {pane.label}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-black/80 text-zinc-300 border border-white/10">
                    {speed.toFixed(1)}× · {pane.code}
                  </span>
                </div>
                <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px]">
                  <span className="font-semibold truncate">{pane.media.title}</span>
                  <span className="font-mono text-[10px] text-zinc-400 shrink-0 ml-2">
                    {pane.media.specTag}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  // ============================================================================
  // 3. 5_RAIL_SLIDER_CINEMA
  // ============================================================================
  if (section.type === '5_RAIL_SLIDER_CINEMA') {
    const slides = gallery.length >= 3 ? gallery.slice(0, 5) : [primary, secondary, ...gallery].slice(0, 5);
    const activeSlide = slides[activeSlideIdx % slides.length] || primary;
    const compareSlide = slides[(activeSlideIdx + 1) % slides.length] || secondary;

    return (
      <section
        onClick={onSelect}
        style={{ backgroundColor: designTokens.surfaceObsidian }}
        className={`${wrapperClass} text-white border-b border-white/10 ${densityPad}`}
      >
        {renderOverlayControls()}
        <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
          <div>
            <div className="text-[11px] font-mono" style={{ color: designTokens.crimsonAccent }}>
              {p.eyebrow}
            </div>
            <h3 className="text-xl font-extrabold tracking-tight mt-0.5">{p.heading}</h3>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="flex flex-wrap gap-1 bg-[#09090e] p-1 rounded border border-white/10 text-[10px] font-mono"
          >
            {SLIDER_MODE_LABELS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSliderMode(m.id);
                  dispatch({
                    type: 'UPDATE_SECTION_PROPS',
                    payload: { id: section.id, patch: { sliderMode: m.id } },
                  });
                }}
                className={`px-2 py-1 rounded cursor-pointer whitespace-nowrap ${
                  sliderMode === m.id ? 'text-white font-bold' : 'text-zinc-400 hover:text-white'
                }`}
                style={
                  sliderMode === m.id
                    ? { backgroundColor: designTokens.crimsonAccent }
                    : undefined
                }
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Mode 1: Snap Filmstrip */}
        {sliderMode === 'snap_filmstrip' && (
          <div
            className="flex overflow-x-auto pb-2 snap-x"
            style={{ gap: `${designTokens.gridGapPx}px` }}
          >
            {slides.map((sl, idx) => (
              <div
                key={`${sl.id}-${idx}`}
                style={{ borderRadius: `${designTokens.cardRadiusPx}px` }}
                className="min-w-[220px] sm:min-w-[250px] aspect-[16/10] relative bg-black border border-white/15 overflow-hidden snap-start shrink-0"
              >
                <img
                  src={sl.url}
                  alt={sl.title}
                  referrerPolicy="no-referrer"
                  style={{ opacity: designTokens.videoOpacity }}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/90 to-transparent text-[11px]">
                  <div className="font-mono text-[10px]" style={{ color: designTokens.goldAccent }}>
                    FRAME 0{idx + 1} · {sl.brand}
                  </div>
                  <div className="font-bold truncate">{sl.title}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Mode 2: 3D Perspective Coverflow */}
        {sliderMode === 'coverflow_3d' && (
          <div className="space-y-3">
            <div className="flex items-center justify-center gap-2 py-3 overflow-hidden" style={{ perspective: '1000px' }}>
              {slides.slice(0, isMobile ? 3 : 5).map((sl, idx) => {
                const offset = idx - (activeSlideIdx % slides.length);
                const isCenter = offset === 0;
                return (
                  <button
                    key={`${sl.id}-${idx}`}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveSlideIdx(idx);
                    }}
                    style={{
                      borderRadius: `${designTokens.cardRadiusPx}px`,
                      transform: `rotateY(${offset * -14}deg) scale(${isCenter ? 1.04 : 0.88})`,
                      borderColor: isCenter ? designTokens.crimsonAccent : 'rgba(255,255,255,0.14)',
                    }}
                    className="relative w-44 sm:w-56 aspect-[3/4] border bg-black overflow-hidden transition-transform duration-300 cursor-pointer shrink-0"
                  >
                    <img
                      src={sl.url}
                      alt={sl.title}
                      referrerPolicy="no-referrer"
                      style={{ opacity: isCenter ? 1 : 0.65 }}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/90 to-transparent text-left">
                      <div className="text-[10px] font-mono text-[#facc15]">{sl.specTag}</div>
                      <div className="text-xs font-bold truncate">{sl.title}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Mode 3: Dual Counter-Glide Rails */}
        {sliderMode === 'dual_counter_glide' && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-3" style={{ gap: `${designTokens.gridGapPx}px` }}>
              {slides.slice(0, 3).map((sl, idx) => (
                <div
                  key={`top-${idx}`}
                  style={{ borderRadius: `${designTokens.cardRadiusPx}px` }}
                  className="h-28 relative overflow-hidden border border-white/10 bg-black"
                >
                  <img src={sl.url} alt={sl.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  <div className="absolute bottom-1.5 left-2 text-[10px] font-mono bg-black/75 px-1.5 py-0.5 rounded">
                    RAIL-A ← {sl.brand}
                  </div>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-3" style={{ gap: `${designTokens.gridGapPx}px` }}>
              {[...slides].reverse().slice(0, 3).map((sl, idx) => (
                <div
                  key={`bot-${idx}`}
                  style={{ borderRadius: `${designTokens.cardRadiusPx}px` }}
                  className="h-28 relative overflow-hidden border border-white/10 bg-black"
                >
                  <img src={sl.url} alt={sl.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  <div className="absolute bottom-1.5 right-2 text-[10px] font-mono bg-black/75 px-1.5 py-0.5 rounded text-[#facc15]">
                    {sl.specTag} → RAIL-B
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Mode 4: Split-Wipe Curtain Comparison */}
        {sliderMode === 'split_wipe_curtain' && (
          <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
            <div
              style={{ borderRadius: `${designTokens.cardRadiusPx}px` }}
              className="relative h-64 w-full overflow-hidden border border-white/15 bg-black select-none"
            >
              <img
                src={compareSlide.url}
                alt={compareSlide.title}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div
                className="absolute inset-y-0 left-0 overflow-hidden"
                style={{ width: `${curtainPct}%` }}
              >
                <img
                  src={activeSlide.url}
                  alt={activeSlide.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover max-w-none"
                  style={{ width: '100%' }}
                />
              </div>
              <div
                className="absolute inset-y-0 w-0.5 bg-[#facc15]"
                style={{ left: `${curtainPct}%` }}
              />
              <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-black/80 text-[10px] font-mono text-white">
                BEFORE // {activeSlide.brand} ({curtainPct}%)
              </div>
              <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-black/80 text-[10px] font-mono text-[#facc15]">
                AFTER // {compareSlide.specTag}
              </div>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono text-zinc-400">
              <span>Wipe Curtain</span>
              <input
                type="range"
                min={10}
                max={90}
                value={curtainPct}
                onChange={(e) => setCurtainPct(Number(e.target.value))}
                className="flex-1 accent-[#e11d48]"
              />
              <span className="tabular-nums text-[#facc15]">{curtainPct}%</span>
            </div>
          </div>
        )}

        {/* Mode 5: Stacked Z-Deck */}
        {sliderMode === 'stacked_z_deck' && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              setActiveSlideIdx((v) => (v + 1) % slides.length);
            }}
            className="flex flex-col sm:flex-row items-center justify-between gap-5 p-4 rounded bg-[#09090e] border border-white/10 cursor-pointer"
          >
            <div className="relative w-full sm:w-80 h-52 shrink-0">
              {slides.slice(0, 3).map((sl, i) => {
                const idx = (activeSlideIdx + i) % slides.length;
                const item = slides[idx];
                return (
                  <div
                    key={`z-${i}`}
                    style={{
                      borderRadius: `${designTokens.cardRadiusPx}px`,
                      transform: `translate(${i * 12}px, ${i * 6}px)`,
                      zIndex: 3 - i,
                    }}
                    className="absolute inset-0 border border-white/20 bg-black overflow-hidden shadow-xl"
                  >
                    <img src={item.url} alt={item.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  </div>
                );
              })}
            </div>
            <div className="flex-1 space-y-2">
              <div className="text-[10px] font-mono text-[#facc15]">
                Z-DECK CARD {(activeSlideIdx % slides.length) + 1} / {slides.length} · CLICK TO CYCLE
              </div>
              <div className="text-lg font-bold">{activeSlide.title}</div>
              <div className="text-xs font-mono text-zinc-400">
                {activeSlide.brand} · {activeSlide.specTag}
              </div>
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white"
                style={{
                  backgroundColor: designTokens.crimsonAccent,
                  borderRadius: `${designTokens.cardRadiusPx}px`,
                }}
              >
                Next Z-Layer <ChevronRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>
        )}
      </section>
    );
  }

  // ============================================================================
  // 4. 3D_TILT_STORY_GRID
  // ============================================================================
  if (section.type === '3D_TILT_STORY_GRID') {
    const cards = gallery.slice(0, isMobile ? 2 : 4);
    const whispers = [
      '01 // CURVES & CRACKS · 2.4MM PULL-UP',
      '02 // MICRO GLUTES & EYES · CINEMA FRAME',
      '03 // DHAKA TANNERY · RAW BEESWAX EDGE',
      '04 // TOKYO EXPORT · 316L LOCK HARDWARE',
    ];

    return (
      <section
        onClick={onSelect}
        style={{ backgroundColor: designTokens.surfaceObsidian }}
        className={`${wrapperClass} text-white border-b border-white/10 ${densityPad}`}
      >
        {renderOverlayControls()}
        <div className="flex items-end justify-between gap-3 mb-4">
          <div>
            <div className="text-[11px] font-mono" style={{ color: designTokens.goldAccent }}>
              {p.eyebrow}
            </div>
            <h3 className="text-xl font-extrabold tracking-tight mt-0.5">{p.heading}</h3>
          </div>
          <span className="text-[10px] font-mono text-zinc-400">CURSOR 3D TILT ACTIVE</span>
        </div>

        <div
          className={`grid ${isMobile ? 'grid-cols-1' : 'grid-cols-4'}`}
          style={{ gap: `${designTokens.gridGapPx}px`, perspective: '1000px' }}
        >
          {cards.map((card, idx) => {
            const activeTilt = tiltCard?.idx === idx ? tiltCard : null;
            return (
              <div
                key={`${card.id}-${idx}`}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = (e.clientX - rect.left) / rect.width - 0.5;
                  const y = (e.clientY - rect.top) / rect.height - 0.5;
                  setTiltCard({ idx, rx: -y * 16, ry: x * 16 });
                }}
                onMouseLeave={() => setTiltCard(null)}
                style={{
                  borderRadius: `${designTokens.cardRadiusPx}px`,
                  transform: activeTilt
                    ? `rotateX(${activeTilt.rx}deg) rotateY(${activeTilt.ry}deg) scale(${designTokens.hoverZoomScale})`
                    : 'rotateX(0deg) rotateY(0deg) scale(1)',
                  borderColor: activeTilt ? designTokens.crimsonAccent : 'rgba(255,255,255,0.12)',
                }}
                className="relative aspect-[3/4] border bg-black overflow-hidden transition-transform duration-150"
              >
                <img
                  src={card.url}
                  alt={card.title}
                  referrerPolicy="no-referrer"
                  style={{ opacity: designTokens.videoOpacity }}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
                {activeTilt && (
                  <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-black/80 border border-[#e11d48] text-[9px] font-mono text-[#facc15]">
                    REEL IGNITED
                  </div>
                )}
                <div className="absolute bottom-3 left-3 right-3 space-y-1">
                  <div className="text-[9px] font-mono text-zinc-400 tracking-wider">
                    {whispers[idx % whispers.length]}
                  </div>
                  <div className="text-xs font-bold truncate">{card.title}</div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  // ============================================================================
  // 5. ASYMMETRIC_MAGAZINE_GRID
  // ============================================================================
  if (section.type === 'ASYMMETRIC_MAGAZINE_GRID') {
    const chapters = p.chapterTags && p.chapterTags.length >= 3
      ? p.chapterTags
      : ['Orthodox Raw', 'Curves & Thongs', 'Thongs & Garter'];
    const layoutMode = p.magazineLayout || 'asymmetric_split';

    return (
      <section
        onClick={onSelect}
        style={{ backgroundColor: designTokens.surfaceObsidian }}
        className={`${wrapperClass} text-white border-b border-white/10 ${densityPad}`}
      >
        {renderOverlayControls()}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <div className="text-[11px] font-mono" style={{ color: designTokens.crimsonAccent }}>
              {p.eyebrow}
            </div>
            <h3 className="text-xl font-extrabold tracking-tight">{p.heading}</h3>
          </div>
          <div onClick={(e) => e.stopPropagation()} className="inline-flex gap-1 text-[10px] font-mono">
            <button
              type="button"
              onClick={() =>
                dispatch({
                  type: 'UPDATE_SECTION_PROPS',
                  payload: { id: section.id, patch: { magazineLayout: 'asymmetric_split' } },
                })
              }
              className={`px-2 py-1 rounded border cursor-pointer ${
                layoutMode === 'asymmetric_split'
                  ? 'border-[#facc15] text-[#facc15] bg-[#101018]'
                  : 'border-white/15 text-zinc-400'
              }`}
            >
              1.55fr / 0.85fr
            </button>
            <button
              type="button"
              onClick={() =>
                dispatch({
                  type: 'UPDATE_SECTION_PROPS',
                  payload: { id: section.id, patch: { magazineLayout: 'three_col_chapters' } },
                })
              }
              className={`px-2 py-1 rounded border cursor-pointer ${
                layoutMode === 'three_col_chapters'
                  ? 'border-[#facc15] text-[#facc15] bg-[#101018]'
                  : 'border-white/15 text-zinc-400'
              }`}
            >
              3-Col Chapters
            </button>
          </div>
        </div>

        {layoutMode === 'asymmetric_split' && !isMobile ? (
          <div
            className="grid items-stretch"
            style={{
              gridTemplateColumns: '1.55fr 0.85fr',
              gap: `${designTokens.gridGapPx}px`,
            }}
          >
            <div
              style={{ borderRadius: `${designTokens.cardRadiusPx}px` }}
              className="relative min-h-[260px] bg-black border border-white/10 overflow-hidden"
            >
              <img
                src={(gallery[0] || primary).url}
                alt={chapters[0]}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent" />
              <div className="absolute bottom-4 left-4 space-y-1">
                <div className="text-[10px] font-mono text-[#facc15]">CHAPTER 01 · 1.55FR LEAD</div>
                <div className="text-lg font-extrabold">{chapters[0]}</div>
              </div>
            </div>

            <div className="grid grid-rows-2" style={{ gap: `${designTokens.gridGapPx}px` }}>
              {[1, 2].map((cIdx) => {
                const media = gallery[cIdx] || secondary;
                return (
                  <div
                    key={cIdx}
                    style={{ borderRadius: `${designTokens.cardRadiusPx}px` }}
                    className="relative bg-black border border-white/10 overflow-hidden"
                  >
                    <img
                      src={media.url}
                      alt={chapters[cIdx]}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent" />
                    <div className="absolute bottom-3 left-3">
                      <div className="text-[10px] font-mono text-[#e11d48]">CHAPTER 0{cIdx + 1}</div>
                      <div className="text-sm font-bold">{chapters[cIdx]}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div
            className={`grid ${isMobile ? 'grid-cols-1' : 'grid-cols-3'}`}
            style={{ gap: `${designTokens.gridGapPx}px` }}
          >
            {chapters.slice(0, 3).map((ch, idx) => {
              const media = gallery[idx] || primary;
              return (
                <div
                  key={ch + idx}
                  style={{ borderRadius: `${designTokens.cardRadiusPx}px` }}
                  className="relative aspect-[4/5] bg-black border border-white/10 overflow-hidden"
                >
                  <img src={media.url} alt={ch} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3">
                    <div className="text-[10px] font-mono text-[#facc15]">CHAPTER 0{idx + 1}</div>
                    <div className="text-sm font-bold">{ch}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  // ============================================================================
  // 6. ATELIER_SPEC_MATRIX
  // ============================================================================
  if (section.type === 'ATELIER_SPEC_MATRIX') {
    const blades =
      p.specBlades && p.specBlades.length > 0
        ? p.specBlades
        : [
            {
              id: 'blade-hide',
              title: '2.4mm Vegetable-Tanned Hide',
              badge: 'LWG GOLD',
              spec: '2.4 mm ± 0.1 mm',
              detail: 'Full-grain buffalo hide drum-cured with mimosa tannins and sealed with organic beeswax.',
            },
            {
              id: 'blade-steel',
              title: '316L Surgical Steel',
              badge: 'MARINE CNC',
              spec: '316L / PVD Black',
              detail: 'Milled shackles and roller buckles corrosion-tested for EU/JP coastal export standards.',
            },
            {
              id: 'blade-stitch',
              title: '7 SPI Saddle Stitch',
              badge: 'HAND SEWN',
              spec: '0.8mm Waxed Linen',
              detail: 'Two-needle braided linen stitch locked at 7 stitches per inch.',
            },
            {
              id: 'blade-gsm',
              title: '280–450 GSM Combed Cotton',
              badge: 'RAWx KNIT',
              spec: '280–450 GSM',
              detail: 'Loopback French terry & dry-hand jersey milled cleanly in Gazipur.',
            },
          ];

    return (
      <section
        onClick={onSelect}
        style={{ backgroundColor: designTokens.surfaceObsidian }}
        className={`${wrapperClass} text-white border-b border-white/10 ${densityPad}`}
      >
        {renderOverlayControls()}
        <div className="mb-4">
          <div className="text-[11px] font-mono" style={{ color: designTokens.goldAccent }}>
            {p.eyebrow}
          </div>
          <h3 className="text-xl font-extrabold tracking-tight mt-0.5">{p.heading}</h3>
        </div>

        <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
          {blades.map((blade) => {
            const expanded = openBladeId === blade.id;
            return (
              <div
                key={blade.id}
                style={{
                  borderRadius: `${designTokens.cardRadiusPx}px`,
                  borderColor: expanded ? designTokens.goldAccent : 'rgba(255,255,255,0.12)',
                }}
                className="border bg-[#09090e] overflow-hidden transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setOpenBladeId(expanded ? '' : blade.id)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-white/5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
                    <span className="text-xs sm:text-sm font-bold truncate">{blade.title}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2 py-0.5 rounded bg-black border border-white/10 text-[10px] font-mono text-[#facc15]">
                      {blade.spec}
                    </span>
                    <span className="hidden sm:inline px-2 py-0.5 rounded bg-[#14141B] text-[10px] font-mono text-zinc-300">
                      {blade.badge}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-zinc-400 transition-transform ${
                        expanded ? 'rotate-180 text-[#facc15]' : ''
                      }`}
                    />
                  </div>
                </button>
                {expanded && (
                  <div className="px-4 pb-3.5 pt-1 text-xs text-zinc-300 border-t border-white/5 leading-relaxed">
                    {blade.detail}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  // ============================================================================
  // 7. LIVE_SKU_DROP_GRID (BOUND TO LOCKED PRODUCTS + ADD TO ORDER)
  // ============================================================================
  if (section.type === 'LIVE_SKU_DROP_GRID') {
    const boundCodes = p.boundSkuCodes || [];
    const matchedProducts: ScaleProduct[] = [];
    boundCodes.forEach((sku) => {
      const hit = vault.products.find((pr) => pr.sku === sku);
      if (hit && !matchedProducts.some((m) => m.id === hit.id)) matchedProducts.push(hit);
    });
    const fallbackPool = vault.products.slice(0, 8);
    const displayProducts = (matchedProducts.length > 0 ? matchedProducts : fallbackPool).slice(
      0,
      isMobile ? 2 : p.columns || 4
    );

    const handleQuickOrder = async (e: React.MouseEvent, prod: ScaleProduct) => {
      e.stopPropagation();
      const created = await addVaultOrderFromStorefront({ product: prod, qty: 1 });
      setAddedSkuToast(prod.sku);
      dispatch({
        type: 'SET_TOAST',
        payload: `Order ${created.orderNumber} added (${prod.sku}) · Vault Total: ${vault.stats.ordersCount + 1}`,
      });
      window.setTimeout(() => setAddedSkuToast(null), 1800);
    };

    return (
      <section
        onClick={onSelect}
        style={{ backgroundColor: designTokens.surfaceObsidian }}
        className={`${wrapperClass} text-white border-b border-white/10 ${densityPad}`}
      >
        {renderOverlayControls()}
        <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
          <div>
            <div className="text-[11px] font-mono" style={{ color: designTokens.crimsonAccent }}>
              {p.eyebrow}
            </div>
            <h3 className="text-xl font-extrabold tracking-tight mt-0.5">{p.heading}</h3>
          </div>
          <div className="text-[10px] font-mono text-[#10b981] bg-[#09090e] border border-[#10b981]/35 px-2.5 py-1 rounded">
            LOCKED VAULT BOUND · {vault.stats.productsCount} SKUs ACTIVE
          </div>
        </div>

        <div
          className={`grid ${isMobile ? 'grid-cols-1' : 'grid-cols-4'}`}
          style={{ gap: `${designTokens.gridGapPx}px` }}
        >
          {displayProducts.map((prod) => {
            const imgUrl = prod.mediaUrl;
            const justAdded = addedSkuToast === prod.sku;
            return (
              <div
                key={prod.id}
                style={{ borderRadius: `${designTokens.cardRadiusPx}px` }}
                className="border border-white/10 bg-[#09090e] overflow-hidden flex flex-col justify-between group/sku"
              >
                <div>
                  <div className="relative aspect-[4/3] bg-black overflow-hidden flex items-center justify-center">
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={prod.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover/sku:scale-105"
                      />
                    ) : (
                      <span className="text-xs font-mono text-zinc-600">{prod.sku}</span>
                    )}
                    <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/85 text-[10px] font-mono text-[#facc15]">
                      {prod.gsmOrMm || prod.sku}
                    </div>
                    <div className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-black/85 text-[10px] font-mono text-[#10b981] tabular-nums">
                      {prod.stock} in stock
                    </div>
                  </div>

                  <div className="p-3 space-y-1">
                    <div className="text-[10px] font-mono text-zinc-400">
                      {prod.sku} · {prod.collection}
                    </div>
                    <div className="text-xs font-bold line-clamp-1">{prod.title}</div>
                    <div className="flex items-center justify-between pt-1 font-mono text-xs tabular-nums">
                      <span className="font-bold text-white">৳{prod.priceBdt.toLocaleString()}</span>
                      <span className="text-zinc-400">
                        {prod.fobUsd != null ? `FOB $${prod.fobUsd.toFixed(2)}` : prod.category}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="px-3 pb-3">
                  <button
                    type="button"
                    onClick={(e) => void handleQuickOrder(e, prod)}
                    style={{
                      backgroundColor: justAdded ? '#10b981' : designTokens.crimsonAccent,
                      borderRadius: `${Math.max(2, designTokens.cardRadiusPx - 2)}px`,
                    }}
                    className="w-full py-1.5 text-[11px] font-bold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
                  >
                    {justAdded ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Order Logged</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>{p.ctaLabel || 'Add to Order'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  return null;
};
