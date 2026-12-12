import { SectionInstance, TemplatePageKey } from '../types/builder';

export type RawxStudioTab =
  | 'LIVE_CANVAS'
  | 'HEAVY_SECTIONS'
  | 'LIVING_AUTOPILOT'
  | 'THEME_PACKS_CODE';

export type RawxViewportPreset = 'desktop_1440' | 'mobile_390' | 'studio_4k_2560';

export type RawxCanvasSourceMode = 'editable_json' | 'live_domain';

export type RawxMoodId =
  | 'obsidian_brutalist'
  | 'crimson_atelier'
  | 'gold_monolith'
  | 'orthodox_trilingual'
  | 'raw_hide_316l';

export interface RawxDesignTokens {
  surfaceObsidian: string;
  crimsonAccent: string;
  goldAccent: string;
  gridGapPx: number;
  cardRadiusPx: number;
  videoOpacity: number;
  hoverZoomScale: number;
}

export interface RawxMoodPreset {
  id: RawxMoodId;
  name: string;
  tag: string;
  description: string;
  tokens: RawxDesignTokens;
}

export interface RawxStageDefinition {
  id: string;
  label: string;
  path: string;
  templateKey: TemplatePageKey;
  highlightSectionType: string;
  badge: string;
}

export const RAWX_LIVE_DOMAIN = 'https://rawx.handsandhead.com';
export const RAWX_ACTIVE_SCHEMA_STORAGE_KEY = 'rawx_active_schema_v1';
export const RAWX_LIVE_CHANNEL_NAME = 'hh_rawx_live_bridge_v1';

export const DEFAULT_RAWX_TOKENS: RawxDesignTokens = {
  surfaceObsidian: '#050507',
  crimsonAccent: '#e11d48',
  goldAccent: '#facc15',
  gridGapPx: 14,
  cardRadiusPx: 8,
  videoOpacity: 0.9,
  hoverZoomScale: 1.06,
};

export const RAWX_MOOD_PRESETS: RawxMoodPreset[] = [
  {
    id: 'obsidian_brutalist',
    name: 'RAWx Obsidian Brutalist',
    tag: '#050507 / #E11D48',
    description: 'Razor obsidian dark slate, crimson CTAs, compact industrial geometry',
    tokens: {
      surfaceObsidian: '#050507',
      crimsonAccent: '#e11d48',
      goldAccent: '#facc15',
      gridGapPx: 14,
      cardRadiusPx: 6,
      videoOpacity: 0.9,
      hoverZoomScale: 1.06,
    },
  },
  {
    id: 'crimson_atelier',
    name: 'Crimson Atelier',
    tag: '#080507 / #F43F5E',
    description: 'High-heat ruby cinema grading with tight macro zoom kinetic frames',
    tokens: {
      surfaceObsidian: '#090406',
      crimsonAccent: '#f43f5e',
      goldAccent: '#fbbf24',
      gridGapPx: 12,
      cardRadiusPx: 4,
      videoOpacity: 0.96,
      hoverZoomScale: 1.1,
    },
  },
  {
    id: 'gold_monolith',
    name: 'Gold Monolith',
    tag: '#060608 / #FACC15',
    description: '24K brass & export ledger accents with wide architectural spacing',
    tokens: {
      surfaceObsidian: '#060608',
      crimsonAccent: '#d97706',
      goldAccent: '#facc15',
      gridGapPx: 20,
      cardRadiusPx: 2,
      videoOpacity: 0.84,
      hoverZoomScale: 1.04,
    },
  },
  {
    id: 'orthodox_trilingual',
    name: 'Orthodox Trilingual',
    tag: 'EN · BN · HI',
    description: 'Balanced editorial stage tuned for English, Bangla & Hindi telemetry',
    tokens: {
      surfaceObsidian: '#07080d',
      crimsonAccent: '#e11d48',
      goldAccent: '#fde047',
      gridGapPx: 16,
      cardRadiusPx: 10,
      videoOpacity: 0.88,
      hoverZoomScale: 1.05,
    },
  },
  {
    id: 'raw_hide_316l',
    name: 'Raw Hide & 316L',
    tag: '2.4MM / 316L',
    description: 'Cold surgical steel contrast with deep hide vignette & sharp corners',
    tokens: {
      surfaceObsidian: '#040507',
      crimsonAccent: '#be123c',
      goldAccent: '#eab308',
      gridGapPx: 10,
      cardRadiusPx: 0,
      videoOpacity: 0.78,
      hoverZoomScale: 1.08,
    },
  },
];

export const RAWX_18_STAGES: RawxStageDefinition[] = [
  { id: 'main_hub', label: 'Main Hub', path: '/', templateKey: 'Home', highlightSectionType: 'HERO_CINEMA_STAGE', badge: '01' },
  { id: 'slider_cinema', label: 'Slider Cinema', path: '/slider-cinema', templateKey: 'Home', highlightSectionType: '5_RAIL_SLIDER_CINEMA', badge: '02' },
  { id: 'thongs_garter', label: 'Thongs & Garter', path: '/collections/thongs-garter', templateKey: 'Collection', highlightSectionType: 'ASYMMETRIC_MAGAZINE_GRID', badge: '03' },
  { id: 'orthodox_raw', label: 'Orthodox Raw', path: '/orthodox-raw', templateKey: 'Story', highlightSectionType: 'ASYMMETRIC_MAGAZINE_GRID', badge: '04' },
  { id: 'curves_cracks', label: 'Curves & Cracks', path: '/curves-cracks', templateKey: 'Story', highlightSectionType: '3D_TILT_STORY_GRID', badge: '05' },
  { id: 'micro_glutes_eyes', label: 'Micro Glutes & Eyes', path: '/micro-glutes-eyes', templateKey: 'Collection', highlightSectionType: '3_REEL_SYNC_THEATER', badge: '06' },
  { id: 'leather_bags', label: 'Leather Bags', path: '/collections/leather-bags', templateKey: 'Collection', highlightSectionType: 'LIVE_SKU_DROP_GRID', badge: '07' },
  { id: 'hide_316l_vault', label: 'Hide & 316L Vault', path: '/collections/hide-316l-vault', templateKey: 'Product', highlightSectionType: 'ATELIER_SPEC_MATRIX', badge: '08' },
  { id: 'stories_hub', label: 'Stories Hub', path: '/stories', templateKey: 'Story', highlightSectionType: '3D_TILT_STORY_GRID', badge: '09' },
  { id: 'single_story', label: 'Single Story', path: '/stories/dhaka-bench-01', templateKey: 'Story', highlightSectionType: 'editorial_chapter_split', badge: '10' },
  { id: 'reel_strip', label: 'Reel Strip', path: '/reels', templateKey: 'Home', highlightSectionType: '3_REEL_SYNC_THEATER', badge: '11' },
  { id: 'lookbook_split', label: 'Lookbook Split', path: '/lookbook-split', templateKey: 'Story', highlightSectionType: 'dual_frame_lookbook_hero', badge: '12' },
  { id: 'bento_matrix', label: 'Bento Matrix', path: '/bento-matrix', templateKey: 'Home', highlightSectionType: 'asymmetric_tension_grid', badge: '13' },
  { id: 'gsm_420_capsule', label: '420 GSM Capsule', path: '/collections/420-gsm', templateKey: 'Collection', highlightSectionType: 'LIVE_SKU_DROP_GRID', badge: '14' },
  { id: 'hide_spec_dossier', label: 'Hide Spec Dossier', path: '/dossier/hide-316l', templateKey: 'Product', highlightSectionType: 'ATELIER_SPEC_MATRIX', badge: '15' },
  { id: 'export_wholesale', label: 'Export Wholesale', path: '/wholesale-b2b', templateKey: 'Product', highlightSectionType: 'b2b_moq_lead_time_table', badge: '16' },
  { id: 'lookbook_drawer', label: 'Season 06 Archive', path: '/archive/season-06', templateKey: 'Collection', highlightSectionType: 'compact_lookbook_drawer_trigger', badge: '17' },
  { id: 'drop_allocation', label: 'Drop Allocation', path: '/drop-allocation', templateKey: 'Home', highlightSectionType: 'minimal_drop_countdown', badge: '18' },
];

export interface RawxLiveSchemaPayload {
  schemaVersion: string;
  brand: 'HANDS & HEAD // RAWx';
  domain: string;
  publishedAt: string;
  activeStageId: string;
  activeTemplateKey: TemplatePageKey;
  moodId: RawxMoodId;
  designTokens: RawxDesignTokens;
  shuffleIteration: number;
  reelStepOffsets: number[];
  templates: Record<TemplatePageKey, SectionInstance[]>;
  boundProductSkus: string[];
}

export function buildRawxHeavyPackPayload(params: {
  activeStageId: string;
  activeTemplateKey: TemplatePageKey;
  moodId: RawxMoodId;
  designTokens: RawxDesignTokens;
  shuffleIteration: number;
  templates: Record<TemplatePageKey, SectionInstance[]>;
}): RawxLiveSchemaPayload {
  const skuSet = new Set<string>();
  Object.values(params.templates)
    .flat()
    .forEach((sec) => {
      (sec.props.boundSkuCodes || []).forEach((s) => skuSet.add(s));
    });
  return {
    schemaVersion: 'RAWX_HEAVY_THEME_OS_v4.0',
    brand: 'HANDS & HEAD // RAWx',
    domain: RAWX_LIVE_DOMAIN,
    publishedAt: new Date().toISOString(),
    activeStageId: params.activeStageId,
    activeTemplateKey: params.activeTemplateKey,
    moodId: params.moodId,
    designTokens: params.designTokens,
    shuffleIteration: params.shuffleIteration,
    reelStepOffsets: [1, 200, 30, 137, 89, 241],
    templates: params.templates,
    boundProductSkus: Array.from(skuSet),
  };
}

export function publishRawxLiveSchema(payload: RawxLiveSchemaPayload): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(RAWX_ACTIVE_SCHEMA_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota failure
  }
  try {
    if ('BroadcastChannel' in window) {
      const bc = new BroadcastChannel(RAWX_LIVE_CHANNEL_NAME);
      bc.postMessage({ type: 'RAWX_SCHEMA_PUBLISHED', payload });
      bc.close();
    }
  } catch {
    // Ignore broadcast failure
  }
}

export function buildLiquidThemePreview(params: {
  templateKey: TemplatePageKey;
  sections: SectionInstance[];
  tokens: RawxDesignTokens;
  moodId: RawxMoodId;
}): string {
  const { templateKey, sections, tokens, moodId } = params;
  const cssVars = [
    `:root {`,
    `  --rawx-obsidian: ${tokens.surfaceObsidian};`,
    `  --rawx-crimson: ${tokens.crimsonAccent};`,
    `  --rawx-gold: ${tokens.goldAccent};`,
    `  --rawx-gap: ${tokens.gridGapPx}px;`,
    `  --rawx-radius: ${tokens.cardRadiusPx}px;`,
    `  --rawx-video-opacity: ${tokens.videoOpacity};`,
    `  --rawx-hover-scale: ${tokens.hoverZoomScale};`,
    `}`,
  ].join('\n');

  const blocks = sections
    .filter((s) => s.visible)
    .map(
      (s, i) => `{% comment %} Section ${i + 1}: ${s.name} {% endcomment %}
{% section '${s.type.toLowerCase()}' %}
<section id="rawx-${s.id}" data-mood="${moodId}" style="font-style: normal;">
  <span class="rawx-eyebrow">{{ section.settings.eyebrow | default: "${s.props.eyebrow.replace(/"/g, "'")}" }}</span>
  <h2>{{ section.settings.heading | default: "${s.props.heading.replace(/"/g, "'")}" }}</h2>
  <p>{{ section.settings.subheading | default: "${s.props.subheading.replace(/"/g, "'")}" }}</p>
</section>`
    )
    .join('\n\n');

  return `{% comment %}
  HANDS & HEAD // RAWx HEAVY THEME OS (${templateKey}.liquid)
  Mood: ${moodId} | Zero Italics Enforced | ARCH // RAKIB HIMON
{% endcomment %}
<style>
${cssVars}
</style>

{{ content_for_header }}
<main class="rawx-stage" data-template="${templateKey}">
${blocks || '{% comment %} No visible sections {% endcomment %}'}
</main>`;
}

export interface SnapshotDiffEntry {
  key: string;
  status: 'added' | 'removed' | 'modified' | 'unchanged';
  detail: string;
}

export function computeSnapshotDiff(
  snapshotTemplates: Record<TemplatePageKey, SectionInstance[]>,
  currentTemplates: Record<TemplatePageKey, SectionInstance[]>,
  activeKey: TemplatePageKey
): { entries: SnapshotDiffEntry[]; snapshotJson: string; currentJson: string } {
  const snapList = snapshotTemplates[activeKey] || [];
  const currList = currentTemplates[activeKey] || [];

  const entries: SnapshotDiffEntry[] = [];
  const snapMap = new Map(snapList.map((s) => [s.id, s]));
  const currMap = new Map(currList.map((s) => [s.id, s]));

  currList.forEach((curr, idx) => {
    const prev = snapMap.get(curr.id);
    if (!prev) {
      entries.push({
        key: `${curr.name} (#${idx + 1})`,
        status: 'added',
        detail: `Added ${curr.type} (${curr.props.heading.slice(0, 32)})`,
      });
    } else if (JSON.stringify(prev) !== JSON.stringify(curr)) {
      const diffs: string[] = [];
      if (prev.props.heading !== curr.props.heading) diffs.push('heading');
      if (prev.media.primaryId !== curr.media.primaryId) diffs.push('media');
      if (prev.visible !== curr.visible) diffs.push(curr.visible ? 'shown' : 'hidden');
      if (prev.props.sliderMode !== curr.props.sliderMode) diffs.push('sliderMode');
      if (JSON.stringify(prev.props.boundSkuCodes) !== JSON.stringify(curr.props.boundSkuCodes)) diffs.push('SKUs');
      entries.push({
        key: `${curr.name} (#${idx + 1})`,
        status: 'modified',
        detail: diffs.length > 0 ? `Changed: ${diffs.join(', ')}` : 'Props or position updated',
      });
    } else {
      entries.push({
        key: `${curr.name} (#${idx + 1})`,
        status: 'unchanged',
        detail: `${curr.type} intact`,
      });
    }
  });

  snapList.forEach((prev) => {
    if (!currMap.has(prev.id)) {
      entries.push({
        key: prev.name,
        status: 'removed',
        detail: `Removed ${prev.type} since snapshot`,
      });
    }
  });

  return {
    entries,
    snapshotJson: JSON.stringify(snapList, null, 2),
    currentJson: JSON.stringify(currList, null, 2),
  };
}
