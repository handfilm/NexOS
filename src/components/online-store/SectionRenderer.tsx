import React, { useState } from 'react';
import {
  ArrowRight,
  Clock,
  Layers,
  Play,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { RawxDesignTokens } from '../../data/rawxHeavyTheme';
import { RAWX_HEAVY_SECTION_TYPES } from '../../data/sectionsCatalog';
import { useRealDataVault } from '../../engine/realDataVault';
import { resolveLocalizedSectionProps, tr, trSectionName } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { SectionInstance, ViewportMode } from '../../types/builder';
import { RawxHeavyRenderer } from './RawxHeavyRenderers';

interface SectionRendererProps {
  section: SectionInstance;
  viewport: ViewportMode;
  selected?: boolean;
  interactiveControls?: boolean;
  designTokens?: RawxDesignTokens;
  onSelect?: () => void;
  onShuffleSection?: () => void;
}

export const SectionRenderer: React.FC<SectionRendererProps> = ({
  section,
  viewport,
  selected = false,
  interactiveControls = false,
  designTokens,
  onSelect,
  onShuffleSection,
}) => {
  const { state, catalog, resolveMedia } = useBuilderStore();
  const vault = useRealDataVault();
  const catalogProducts = vault.products.length > 0 ? vault.products : state.products;
  const locale = state.locale;
  const [activeHotspot, setActiveHotspot] = useState<number>(0);
  const [lookbookOpen, setLookbookOpen] = useState(false);

  const isMobile = viewport === 'Mobile';
  const isTablet = viewport === 'Tablet';

  const primary = resolveMedia(section.media.primaryId);
  const secondary = resolveMedia(section.media.secondaryId);
  const gallery = section.media.galleryIds.map((id) => resolveMedia(id));

  const densityPad =
    section.density === 'Compact'
      ? 'py-6 px-4 sm:px-6'
      : section.density === 'Expansive'
        ? 'py-12 px-5 sm:px-10'
        : 'py-9 px-5 sm:px-8';

  const motionClass =
    section.motionPreset === 'Cinema Reel'
      ? 'transition-all duration-300'
      : section.motionPreset === 'Subtle Glide'
        ? 'transition-transform duration-200'
        : '';

  const accentBg =
    section.props.accentTone === 'crimson'
      ? 'bg-[#e11d48] text-white'
      : section.props.accentTone === 'gold'
        ? 'bg-[#facc15] text-[#050507]'
        : section.props.accentTone === 'chalk'
          ? 'bg-white text-[#050507]'
          : 'bg-[#14141B] text-white border border-white/20';

  const wrapperClass = `relative group/sec cursor-pointer ${motionClass} ${
    selected ? 'ring-2 ring-inset ring-[#e11d48]' : 'hover:ring-1 hover:ring-inset hover:ring-white/25'
  }`;

  const renderOverlayControls = () => {
    if (!interactiveControls) return null;
    return (
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1 opacity-0 group-hover/sec:opacity-100 transition-opacity"
      >
        <span className="px-2 py-1 rounded bg-black/85 border border-white/15 text-[10px] font-mono text-zinc-300">
          {trSectionName(locale, section.type, section.name)}
        </span>
        {onShuffleSection && (
          <button
            type="button"
            onClick={onShuffleSection}
            title={tr(locale, 'dramaticShuffleTitle')}
            aria-label={tr(locale, 'dramaticShuffleTitle')}
            className="w-7 h-7 rounded bg-black/85 border border-white/20 text-[#facc15] hover:bg-[#e11d48] hover:text-white flex items-center justify-center cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    );
  };

  if ((RAWX_HEAVY_SECTION_TYPES as readonly string[]).includes(section.type)) {
    return (
      <RawxHeavyRenderer
        section={section}
        viewport={viewport}
        wrapperClass={wrapperClass}
        densityPad={densityPad}
        accentBg={accentBg}
        primary={primary}
        secondary={secondary}
        gallery={gallery}
        designTokens={designTokens}
        onSelect={onSelect}
        renderOverlayControls={renderOverlayControls}
      />
    );
  }

  const defRef = catalog.find((c) => c.type === section.type)?.defaultProps;
  const p = resolveLocalizedSectionProps(section, locale, defRef);

  // 1. FULL-BLEED REEL HERO
  if (section.type === 'full_bleed_reel_hero') {
    return (
      <section onClick={onSelect} className={`${wrapperClass} relative min-h-[340px] bg-[#050507] text-white overflow-hidden flex items-end`}>
        {renderOverlayControls()}
        <img
          src={primary.url}
          alt={p.heading}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover/sec:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050507] via-[#050507]/55 to-black/20" />
        <div className={`relative z-10 w-full ${densityPad} flex flex-col gap-3 max-w-2xl`}>
          <div className="text-[11px] font-mono tracking-widest text-[#facc15]">
            {p.eyebrow} · {primary.specTag}
          </div>
          <h2 className={`${isMobile ? 'text-2xl' : 'text-4xl'} font-extrabold tracking-tight leading-tight text-balance`}>
            {p.heading}
          </h2>
          <p className="text-xs sm:text-sm text-zinc-300 max-w-lg">{p.subheading}</p>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <span className={`px-4 py-2 rounded text-xs font-bold inline-flex items-center gap-1.5 ${accentBg}`}>
              {p.ctaLabel} <ArrowRight className="w-3.5 h-3.5" />
            </span>
            {p.secondaryCtaLabel && (
              <span className="px-4 py-2 rounded border border-white/25 bg-black/40 text-white text-xs font-semibold">
                {p.secondaryCtaLabel}
              </span>
            )}
          </div>
        </div>
      </section>
    );
  }

  // 2. SPLIT ATELIER HERO
  if (section.type === 'split_atelier_hero') {
    return (
      <section onClick={onSelect} className={`${wrapperClass} bg-[#0C0C10] text-white border-b border-white/10`}>
        {renderOverlayControls()}
        <div className={`grid ${isMobile ? 'grid-cols-1' : 'grid-cols-12'} items-stretch`}>
          <div className={`${isMobile ? '' : 'col-span-6'} ${densityPad} flex flex-col justify-between gap-5`}>
            <div className="space-y-3">
              <div className="text-[11px] font-mono text-[#e11d48] tracking-widest">{p.eyebrow}</div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">{p.heading}</h2>
              <p className="text-xs text-zinc-400 leading-relaxed">{p.subheading}</p>
            </div>
            <div className="flex items-center gap-2.5">
              <span className={`px-4 py-2 rounded text-xs font-bold ${accentBg}`}>{p.ctaLabel}</span>
              {secondary && (
                <span className="text-[11px] font-mono text-zinc-400">{secondary.specTag}</span>
              )}
            </div>
          </div>
          <div className={`${isMobile ? 'h-56' : 'col-span-6 min-h-[280px]'} relative bg-black overflow-hidden`}>
            <img
              src={primary.url}
              alt={p.heading}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-500 group-hover/sec:scale-105"
            />
          </div>
        </div>
      </section>
    );
  }

  // 3. BRUTALIST TYPOGRAPHIC STAGE
  if (section.type === 'brutalist_typographic_stage') {
    return (
      <section onClick={onSelect} className={`${wrapperClass} bg-[#050507] text-white border-b border-white/10 ${densityPad}`}>
        {renderOverlayControls()}
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
            <span className="text-[#facc15] font-bold">{p.eyebrow}</span>
            <span>RAWx · {primary.specTag}</span>
          </div>
          <h2 className={`${isMobile ? 'text-3xl' : 'text-5xl'} font-black tracking-tighter leading-none uppercase`}>
            {p.heading}
          </h2>
          <div className={`grid ${isMobile ? 'grid-cols-1' : 'grid-cols-12'} gap-4 items-center pt-2`}>
            <div className={`${isMobile ? '' : 'col-span-7'} h-44 rounded overflow-hidden bg-black`}>
              <img src={primary.url} alt={primary.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
            </div>
            <div className={`${isMobile ? '' : 'col-span-5'} space-y-3`}>
              <p className="text-xs text-zinc-300">{p.subheading}</p>
              <span className={`inline-flex items-center gap-1.5 px-4 py-2 rounded text-xs font-bold ${accentBg}`}>
                {p.ctaLabel} <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // 4. DUAL-FRAME LOOKBOOK HERO
  if (section.type === 'dual_frame_lookbook_hero') {
    const f1 = gallery[0] || primary;
    const f2 = gallery[1] || secondary;
    return (
      <section onClick={onSelect} className={`${wrapperClass} bg-[#0C0C10] text-white border-b border-white/10 ${densityPad}`}>
        {renderOverlayControls()}
        <div className={`grid ${isMobile ? 'grid-cols-1' : 'grid-cols-12'} gap-4 items-stretch`}>
          <div className={`${isMobile ? '' : 'col-span-5'} flex flex-col justify-between gap-4 py-2`}>
            <div className="space-y-2.5">
              <div className="text-[11px] font-mono text-[#e11d48]">{p.eyebrow}</div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{p.heading}</h2>
              <p className="text-xs text-zinc-400">{p.subheading}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <span className={`px-4 py-2 rounded text-xs font-bold ${accentBg}`}>{p.ctaLabel}</span>
              {p.secondaryCtaLabel && (
                <span className="px-3.5 py-2 rounded border border-white/20 text-xs font-semibold">
                  {p.secondaryCtaLabel}
                </span>
              )}
            </div>
          </div>
          <div className={`${isMobile ? 'grid grid-cols-2 gap-3' : 'col-span-7 grid grid-cols-2 gap-3'}`}>
            {[f1, f2].map((frame, i) => (
              <div key={i} className="relative aspect-[3/4] rounded overflow-hidden bg-black">
                <img src={frame.url} alt={frame.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/85 to-transparent text-[10px] font-mono text-zinc-200">
                  {frame.brand} · {frame.specTag}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  // 5. VERTICAL SCROLL REEL STRIP
  if (section.type === 'vertical_scroll_reel_strip') {
    const frames = gallery.slice(0, isMobile ? 2 : 4);
    return (
      <section onClick={onSelect} className={`${wrapperClass} bg-[#050507] text-white border-b border-white/10 ${densityPad}`}>
        {renderOverlayControls()}
        <div className="flex items-end justify-between gap-3 mb-4">
          <div>
            <div className="text-[11px] font-mono text-[#e11d48]">{p.eyebrow}</div>
            <h3 className="text-xl font-bold tracking-tight mt-0.5">{p.heading}</h3>
          </div>
          <span className="text-[11px] font-mono text-zinc-400">
            {frames.length} {tr(locale, 'reelsSuffix')}
          </span>
        </div>

        <div className={`grid ${isMobile ? 'grid-cols-2' : isTablet ? 'grid-cols-2' : 'grid-cols-4'} gap-3`}>
          {frames.map((frame, idx) => (
            <div key={`${frame.id}-${idx}`} className="group/reel relative aspect-[9/16] rounded-md overflow-hidden bg-black border border-white/10">
              <img
                src={frame.url}
                alt={frame.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-300 group-hover/reel:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/20" />
              <div className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-black/75 border border-white/25 flex items-center justify-center text-white">
                <Play className="w-3 h-3" />
              </div>
              <div className="absolute bottom-2.5 left-2.5 right-2.5 space-y-0.5">
                <div className="text-[10px] font-mono text-[#facc15]">{frame.brand}</div>
                <div className="text-xs font-semibold truncate">{frame.title}</div>
                <div className="text-[10px] font-mono text-zinc-400">{frame.specTag}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  // 6. EDITORIAL CHAPTER SPLIT
  if (section.type === 'editorial_chapter_split') {
    return (
      <section onClick={onSelect} className={`${wrapperClass} bg-[#0C0C10] text-white border-b border-white/10 ${densityPad}`}>
        {renderOverlayControls()}
        <div className={`grid ${isMobile ? 'grid-cols-1' : 'grid-cols-12'} gap-6 items-center`}>
          <div className={`${isMobile ? '' : 'col-span-6'} aspect-[4/3] rounded overflow-hidden bg-black`}>
            <img src={primary.url} alt={p.heading} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
          </div>
          <div className={`${isMobile ? '' : 'col-span-6'} space-y-3`}>
            <div className="text-[11px] font-mono text-[#facc15]">{p.eyebrow}</div>
            <h3 className="text-2xl font-bold tracking-tight">{p.heading}</h3>
            <p className="text-xs text-zinc-300 leading-relaxed">{p.subheading}</p>
            <div className="pt-1">
              <span className={`inline-flex items-center gap-1.5 px-4 py-2 rounded text-xs font-bold ${accentBg}`}>
                {p.ctaLabel}
              </span>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // 7. ASYMMETRIC TENSION GRID
  if (section.type === 'asymmetric_tension_grid') {
    const items = gallery.slice(0, 4);
    return (
      <section onClick={onSelect} className={`${wrapperClass} bg-[#050507] text-white border-b border-white/10 ${densityPad}`}>
        {renderOverlayControls()}
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-[11px] font-mono text-[#e11d48]">{p.eyebrow}</div>
            <h3 className="text-xl font-bold tracking-tight">{p.heading}</h3>
          </div>
          <span className="text-[11px] font-mono text-zinc-400">
            4 {tr(locale, 'platesSuffix')}
          </span>
        </div>

        <div className={`grid ${isMobile ? 'grid-cols-1' : 'grid-cols-12'} gap-3`}>
          <div className={`${isMobile ? 'h-52' : 'col-span-7 h-72'} relative rounded overflow-hidden bg-black`}>
            <img src={(items[0] || primary).url} alt={primary.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
            <div className="absolute bottom-2.5 left-3 text-[11px] font-mono text-white bg-black/75 px-2 py-0.5 rounded">
              {(items[0] || primary).specTag}
            </div>
          </div>
          <div className={`${isMobile ? 'grid grid-cols-2 gap-3' : 'col-span-5 grid grid-cols-2 gap-3'}`}>
            {items.slice(1, 4).map((it, idx) => (
              <div
                key={`${it.id}-${idx}`}
                className={`${idx === 2 ? 'col-span-2 h-32' : 'h-36'} relative rounded overflow-hidden bg-black`}
              >
                <img src={it.url} alt={it.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  // 8. SILENT FRAME SHOWCASE
  if (section.type === 'silent_frame_showcase') {
    return (
      <section onClick={onSelect} className={`${wrapperClass} bg-[#0C0C10] text-white border-b border-white/10 ${densityPad}`}>
        {renderOverlayControls()}
        <div className="space-y-3">
          <div className="aspect-[21/9] rounded overflow-hidden bg-black">
            <img src={primary.url} alt={p.heading} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div>
              <div className="text-[11px] font-mono text-[#facc15]">{p.eyebrow}</div>
              <div className="text-base font-bold">{p.heading}</div>
            </div>
            <span className="text-xs font-mono text-zinc-400">{p.subheading}</span>
          </div>
        </div>
      </section>
    );
  }

  // 9. FEATURED DROP GRID
  if (section.type === 'featured_drop_grid') {
    const cols = isMobile ? 2 : isTablet ? 2 : p.columns || 4;
    const products = catalogProducts.slice(0, cols);
    const boundCurrency = String(p.customJsonMeta?.currency || 'BDT');
    const boundMarkup = Number(p.customJsonMeta?.markupPct || 0);
    const formatPrice = (bdt: number, usdFob: number | null) => {
      if (usdFob != null && boundCurrency === 'EUR') {
        const eur = Math.round(usdFob * 1.95 * (1 + boundMarkup / 100));
        return `€${eur}`;
      }
      if (usdFob != null && boundCurrency === 'JPY') {
        const jpy = Math.round(usdFob * 310 * (1 + boundMarkup / 100));
        return `¥${jpy.toLocaleString()}`;
      }
      if (usdFob != null && boundCurrency === 'USD') {
        return `$${Math.round(usdFob * 2.1 * (1 + boundMarkup / 100))}`;
      }
      return `৳${Math.round(bdt * (1 + boundMarkup / 100)).toLocaleString()}`;
    };
    return (
      <section onClick={onSelect} className={`${wrapperClass} bg-[#050507] text-white border-b border-white/10 ${densityPad}`}>
        {renderOverlayControls()}
        <div className="flex items-end justify-between gap-3 mb-4">
          <div>
            <div className="text-[11px] font-mono text-[#e11d48]">{p.eyebrow}</div>
            <h3 className="text-xl font-bold tracking-tight">{p.heading}</h3>
          </div>
          <span className="text-[11px] font-mono text-zinc-400">
            {p.badgeCode ? `${p.badgeCode} · ` : ''}
            {products.length} {tr(locale, 'skusBadgeSuffix')}
          </span>
        </div>

        {products.length === 0 ? (
          <div className="p-6 rounded-md border border-dashed border-white/15 bg-[#0C0C10] text-center text-xs font-mono text-zinc-400">
            0 SKUs in Real-Data Vault.
          </div>
        ) : (
          <div className={`grid gap-3`} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
            {products.map((prod) => {
              const mediaUrl =
                ('mediaUrl' in prod ? prod.mediaUrl : null) ||
                ('mediaId' in prod && prod.mediaId ? resolveMedia(prod.mediaId).url : null);
              return (
                <div key={prod.id} className="rounded-md border border-white/10 bg-[#0C0C10] overflow-hidden">
                  <div className="relative aspect-[4/3] bg-black flex items-center justify-center">
                    {mediaUrl ? (
                      <img src={mediaUrl} alt={prod.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-xs font-mono text-zinc-600">{prod.sku}</span>
                    )}
                    <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-mono text-[#facc15]">
                      {prod.gsmOrMm || prod.sku}
                    </div>
                  </div>
                  <div className="p-3 space-y-1.5">
                    <div className="text-xs font-bold truncate">{prod.title}</div>
                    {p.showPrices !== false && (
                      <div className="text-xs font-mono tabular-nums text-zinc-300">
                        {formatPrice(prod.priceBdt, prod.fobUsd ?? null)}
                      </div>
                    )}
                    <div className={`mt-1 text-center py-1.5 rounded text-[11px] font-bold ${accentBg}`}>
                      {p.ctaLabel}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  // 10. SPEC & GSM COMPARISON MATRIX
  if (section.type === 'spec_gsm_comparison_matrix') {
    const items = catalogProducts.slice(0, 4);
    return (
      <section onClick={onSelect} className={`${wrapperClass} bg-[#0C0C10] text-white border-b border-white/10 ${densityPad}`}>
        {renderOverlayControls()}
        <div className="mb-4">
          <div className="text-[11px] font-mono text-[#facc15]">{p.eyebrow}</div>
          <h3 className="text-lg font-bold">{p.heading}</h3>
        </div>
        <div className="overflow-x-auto border border-white/10 rounded-md">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-white/10 bg-[#050507] text-[11px] font-mono text-zinc-400">
                <th className="py-2.5 px-3">{tr(locale, 'itemCol')}</th>
                <th className="py-2.5 px-3">{tr(locale, 'weightCol')}</th>
                <th className="py-2.5 px-3">{tr(locale, 'hardwareCol')}</th>
                <th className="py-2.5 px-3 text-right">{tr(locale, 'leadTimeCol')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-mono">
              {items.map((it) => (
                <tr key={it.id}>
                  <td className="py-2.5 px-3 font-sans font-semibold text-white">{it.title}</td>
                  <td className="py-2.5 px-3 text-[#facc15] font-bold">{it.gsmOrMm || '—'}</td>
                  <td className="py-2.5 px-3 text-zinc-300">{it.hardwareGrade || '—'}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums text-zinc-300">
                    {it.leadTimeDays != null ? `${it.leadTimeDays}d` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  }

  // 11. SHOP-THE-LOOK HOTSPOT STRIP
  if (section.type === 'shop_the_look_hotspot_strip') {
    const hotspotItems = catalogProducts.slice(0, 3);
    const coords = [
      { top: '28%', left: '46%' },
      { top: '52%', left: '38%' },
      { top: '76%', left: '54%' },
    ];
    const activeProd = hotspotItems[activeHotspot] || hotspotItems[0];
    return (
      <section onClick={onSelect} className={`${wrapperClass} bg-[#050507] text-white border-b border-white/10 ${densityPad}`}>
        {renderOverlayControls()}
        <div className={`grid ${isMobile ? 'grid-cols-1' : 'grid-cols-12'} gap-5 items-center`}>
          <div className={`${isMobile ? 'h-64' : 'col-span-6 h-80'} relative rounded-md overflow-hidden bg-black`}>
            <img src={primary.url} alt={p.heading} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
            {coords.map((c, idx) => (
              <button
                key={idx}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveHotspot(idx);
                }}
                title={`Pin 0${idx + 1}`}
                aria-label={`Select hotspot ${idx + 1}`}
                style={{ top: c.top, left: c.left }}
                className={`absolute w-7 h-7 rounded-full font-mono text-[11px] font-bold flex items-center justify-center cursor-pointer transition-transform ${
                  activeHotspot === idx
                    ? 'bg-[#e11d48] text-white scale-110 ring-2 ring-white'
                    : 'bg-black/80 text-white border border-white/40'
                }`}
              >
                {idx + 1}
              </button>
            ))}
          </div>

          <div className={`${isMobile ? '' : 'col-span-6'} space-y-4`}>
            <div>
              <div className="text-[11px] font-mono text-[#e11d48]">{p.eyebrow}</div>
              <h3 className="text-xl font-bold mt-0.5">{p.heading}</h3>
            </div>

            {activeProd && (
              <div className="p-4 rounded-md border border-white/15 bg-[#0C0C10] space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono text-[#facc15]">
                  <span>{tr(locale, 'pinPrefix')} 0{activeHotspot + 1} · {activeProd.sku}</span>
                  <span>{activeProd.gsmOrMm || '—'}</span>
                </div>
                <div className="text-sm font-bold">{activeProd.title}</div>
                <div className="text-xs text-zinc-400">{activeProd.specLabel || activeProd.category}</div>
                <div className="flex items-center justify-between pt-2">
                  <span className="font-mono font-bold tabular-nums">৳{activeProd.priceBdt.toLocaleString()}</span>
                  <span className={`px-3 py-1.5 rounded text-xs font-bold ${accentBg}`}>{p.ctaLabel}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  // 12. B2B MOQ & LEAD-TIME TABLE
  if (section.type === 'b2b_moq_lead_time_table') {
    const tiers = [
      { tier: 'Proto / Capsule', moq: '50 – 99 pcs', fob: '$16.50 / unit', lead: '14 Days' },
      { tier: 'Boutique Wholesale', moq: '100 – 249 pcs', fob: '$13.80 / unit', lead: '18 Days' },
      { tier: 'EU / JP Flagship Run', moq: '250+ pcs', fob: '$11.40 / unit', lead: '24 Days' },
    ];
    return (
      <section onClick={onSelect} className={`${wrapperClass} bg-[#0C0C10] text-white border-b border-white/10 ${densityPad}`}>
        {renderOverlayControls()}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <div className="text-[11px] font-mono text-[#facc15]">{p.eyebrow}</div>
            <h3 className="text-lg font-bold">{p.heading}</h3>
          </div>
          <span className={`px-3.5 py-1.5 rounded text-xs font-bold ${accentBg}`}>{p.ctaLabel}</span>
        </div>
        <div className={`grid ${isMobile ? 'grid-cols-1' : 'grid-cols-3'} gap-3`}>
          {tiers.map((tr) => (
            <div key={tr.tier} className="p-3.5 rounded-md border border-white/10 bg-[#050507] space-y-1.5">
              <div className="text-xs font-bold">{tr.tier}</div>
              <div className="text-lg font-mono font-bold text-[#facc15] tabular-nums">{tr.fob}</div>
              <div className="text-[11px] font-mono text-zinc-400">
                MOQ {tr.moq} · {tr.lead}
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  // 13. PRECISION TELEMETRY STRIP
  if (section.type === 'precision_telemetry_strip') {
    const metrics =
      locale === 'bn'
        ? [
            { label: 'AQL মান যাচাই', val: '১.৫ পাস' },
            { label: 'ট্যানারি গ্রেড', val: 'LWG গোল্ড' },
            { label: 'হেভি জার্সি', val: '৪২০ GSM' },
            { label: 'এক্সপোর্ট ডিসপ্যাচ', val: '৪৮ ঘণ্টা এয়ার' },
          ]
        : [
            { label: 'AQL Inspection', val: '1.5 Pass' },
            { label: 'Tannery Grade', val: 'LWG Gold' },
            { label: 'Heavy Jersey', val: '420 GSM' },
            { label: 'Export Dispatch', val: '48h Air' },
          ];
    return (
      <section onClick={onSelect} className={`${wrapperClass} bg-[#050507] text-white border-b border-white/10 py-5 px-5 sm:px-8`}>
        {renderOverlayControls()}
        <div className={`grid ${isMobile ? 'grid-cols-2' : 'grid-cols-4'} gap-4`}>
          {metrics.map((m) => (
            <div key={m.label} className="border-l border-white/15 pl-3">
              <div className="text-[10px] font-mono text-zinc-400 uppercase">{m.label}</div>
              <div className="text-sm font-mono font-bold text-[#facc15] mt-0.5 tabular-nums">{m.val}</div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  // 14. PARTNER & CRAFT MARQUEE
  if (section.type === 'partner_craft_marquee') {
    const items = p.tickerItems || [
      'ATELIER NOORD AMSTERDAM',
      'SHIBUYA MONOCHROME TOKYO',
      'LWG GOLD TANNERY',
      'EU REACH COMPLIANT',
    ];
    return (
      <section onClick={onSelect} className={`${wrapperClass} bg-[#14141B] text-white border-y border-white/10 py-3.5 px-4 overflow-hidden`}>
        {renderOverlayControls()}
        <div className="flex items-center gap-6 overflow-x-auto scrollbar-none text-[11px] font-mono tracking-wider whitespace-nowrap">
          {items.map((item, i) => (
            <span key={i} className="flex items-center gap-2 shrink-0 text-zinc-200">
              <ShieldCheck className="w-3.5 h-3.5 text-[#e11d48]" />
              {item}
            </span>
          ))}
        </div>
      </section>
    );
  }

  // 15. CURATED PRESS / BUYER STRIP
  if (section.type === 'curated_press_buyer_strip') {
    const quotes = [
      {
        quote: 'Consistent 1.8 mm buffalo grain and zero defect returns across three Amsterdam drops.',
        author: 'Hendrik Van Dijk · Atelier Noord BV',
      },
      {
        quote: 'The 420 GSM loopback hoodie holds boxy silhouette tolerances better than Osaka mills.',
        author: 'Kenji Takahashi · Shibuya Monochrome',
      },
      {
        quote: 'Complete EUDR and REACH dossiers delivered alongside every Chattogram shipment.',
        author: 'Lukas Weber · Körperwerk Berlin',
      },
    ];
    return (
      <section onClick={onSelect} className={`${wrapperClass} bg-[#0C0C10] text-white border-b border-white/10 ${densityPad}`}>
        {renderOverlayControls()}
        <div className="mb-4">
          <div className="text-[11px] font-mono text-[#e11d48]">{p.eyebrow}</div>
          <h3 className="text-lg font-bold">{p.heading}</h3>
        </div>
        <div className={`grid ${isMobile ? 'grid-cols-1' : 'grid-cols-3'} gap-4`}>
          {quotes.map((q, i) => (
            <div key={i} className="p-4 rounded-md border border-white/10 bg-[#050507] space-y-2">
              <p className="text-xs text-zinc-200 leading-relaxed">{q.quote}</p>
              <div className="text-[11px] font-mono text-[#facc15]">{q.author}</div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  // 16. MINIMAL DROP COUNTDOWN
  if (section.type === 'minimal_drop_countdown') {
    return (
      <section onClick={onSelect} className={`${wrapperClass} bg-[#050507] text-white border-b border-white/10 ${densityPad}`}>
        {renderOverlayControls()}
        <div className="flex flex-wrap items-center justify-between gap-4 p-5 rounded-md border border-white/15 bg-[#0C0C10]">
          <div className="space-y-1">
            <div className="text-[11px] font-mono text-[#e11d48] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" /> {p.eyebrow}
            </div>
            <h3 className="text-lg font-bold">{p.heading}</h3>
            <p className="text-xs text-zinc-400">{p.subheading}</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 font-mono text-xl font-bold tabular-nums text-[#facc15]">
              <span>00d</span>
              <span>:</span>
              <span>{String(p.countdownTargetHours || 14).padStart(2, '0')}h</span>
              <span>:</span>
              <span>42m</span>
            </div>
            <span className={`px-4 py-2 rounded text-xs font-bold ${accentBg}`}>{p.ctaLabel}</span>
          </div>
        </div>
      </section>
    );
  }

  // 17. COMPACT LOOKBOOK DRAWER TRIGGER
  if (section.type === 'compact_lookbook_drawer_trigger') {
    return (
      <section onClick={onSelect} className={`${wrapperClass} bg-[#0C0C10] text-white border-b border-white/10 ${densityPad}`}>
        {renderOverlayControls()}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex -space-x-2">
              {gallery.slice(0, 3).map((img, i) => (
                <img
                  key={i}
                  src={img.url}
                  alt={img.title}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded object-cover border border-white/20"
                />
              ))}
            </div>
            <div>
              <div className="text-[11px] font-mono text-[#facc15]">{p.eyebrow}</div>
              <div className="text-sm font-bold">{p.heading}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLookbookOpen(true);
            }}
            className={`px-4 py-2 rounded text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${accentBg}`}
          >
            <Layers className="w-3.5 h-3.5" />
            {p.ctaLabel}
          </button>
        </div>

        {lookbookOpen && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              setLookbookOpen(false);
            }}
            className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-w-3xl w-full bg-[#0C0C10] border border-white/15 rounded-xl p-5 space-y-4 text-white"
            >
              <div className="flex items-center justify-between">
                <div className="text-sm font-bold">{p.heading}</div>
                <button
                  type="button"
                  onClick={() => setLookbookOpen(false)}
                  title="Close"
                  aria-label="Close lookbook drawer"
                  className="w-7 h-7 rounded bg-white/10 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {gallery.map((g, i) => (
                  <div key={i} className="rounded overflow-hidden border border-white/10 bg-black">
                    <img src={g.url} alt={g.title} referrerPolicy="no-referrer" className="w-full h-36 object-cover" />
                    <div className="p-2 text-[11px] font-mono text-zinc-300 truncate">{g.title}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>
    );
  }

  // 17B. SELLABLE THEME PACK CARD
  if (section.type === 'sellable_theme_pack_card') {
    return (
      <section onClick={onSelect} className={`${wrapperClass} bg-[#09090e] text-white border-b border-white/10 ${densityPad}`}>
        {renderOverlayControls()}
        <div className="p-5 rounded-lg border border-white/15 bg-[#050507] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <img
              src={primary.url}
              alt={p.heading}
              referrerPolicy="no-referrer"
              className="w-20 h-16 rounded object-cover border border-white/15 shrink-0"
            />
            <div className="space-y-1 min-w-0">
              <div className="text-[11px] font-mono text-[#facc15]">
                {p.eyebrow} · {p.badgeCode || 'PACK $149'}
              </div>
              <h3 className="text-base font-extrabold tracking-tight truncate">{p.heading}</h3>
              <p className="text-xs text-zinc-400 truncate">{p.subheading}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className={`px-4 py-2 rounded text-xs font-bold ${accentBg}`}>{p.ctaLabel}</span>
            {p.secondaryCtaLabel && (
              <span className="px-3 py-2 rounded border border-white/20 text-xs font-mono text-zinc-300">
                {p.secondaryCtaLabel}
              </span>
            )}
          </div>
        </div>
      </section>
    );
  }

  // 18. CLEAN FOOTER MATRIX
  return (
    <footer onClick={onSelect} className={`${wrapperClass} bg-[#050507] text-white ${densityPad}`}>
      {renderOverlayControls()}
      <div className={`grid ${isMobile ? 'grid-cols-1' : 'grid-cols-4'} gap-6 pb-6 border-b border-white/10 text-xs`}>
        <div className="space-y-2">
          <div className="font-extrabold tracking-tight text-sm">HANDS &amp; HEAD</div>
          <div className="text-zinc-400 text-[11px]">{p.subheading}</div>
        </div>
        <div className="space-y-1.5 text-zinc-400">
          <div className="font-mono text-[11px] text-white">{tr(locale, 'collectionsTitle')}</div>
          <div>RAWx 420 GSM</div>
          <div>Full-Grain Carry</div>
          <div>316L Hardware</div>
        </div>
        <div className="space-y-1.5 text-zinc-400">
          <div className="font-mono text-[11px] text-white">{tr(locale, 'exportDeskTitle')}</div>
          <div>EU REACH / EUDR</div>
          <div>Japan JIS Spec</div>
          <div>Dhaka B2B Portal</div>
        </div>
        <div className="space-y-2">
          <div className="font-mono text-[11px] text-white">{tr(locale, 'vaultDispatchTitle')}</div>
          <div className="flex gap-1.5">
            <span className="flex-1 h-8 px-2.5 rounded bg-[#0C0C10] border border-white/15 flex items-center text-[11px] text-zinc-500">
              buyer@domain.com
            </span>
            <span className={`px-3 h-8 rounded flex items-center text-[11px] font-bold ${accentBg}`}>
              {p.ctaLabel}
            </span>
          </div>
        </div>
      </div>
      <div className="pt-4 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-zinc-500">
        <span>{tr(locale, 'footerAtelier')}</span>
        <span>ARCH // RAKIB HIMON</span>
      </div>
    </footer>
  );
};
