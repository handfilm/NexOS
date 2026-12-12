import { SECTIONS_CATALOG, createSectionInstance } from '../data/sectionsCatalog';
import { AdminProduct, MarketRegionConfig } from '../types/admin';
import { BranchId, MediaAssetItem, SectionInstance } from '../types/builder';
import { CmsMetaobjectRecord, VisualMemoryRecord } from '../types/platform';
import { DISTANT_OFFSETS, shuffleTemplateSectionsDramatic } from './shuffler';

/**
 * Deterministic Zero-Latency Local Brain Engine (🧠 LOCAL)
 * Queries Visual Learning Memory (Eye of AI), executes AST/JSON graph mutations,
 * SKU & market pricing math, Metaobject synthesis, and distant-step media offsets in <15ms.
 */

export interface LocalBrainResult {
  executionMs: number;
  summaryEn: string;
  summaryBn: string;
  nextSections: SectionInstance[];
  newMetaobject?: CmsMetaobjectRecord;
  newProducts?: AdminProduct[];
  selectedSectionId?: string;
  nextIterationDelta: number;
  tags: string[];
  usedMemoryCount: number;
}

export function runLocalBrainSynthesis(params: {
  prompt: string;
  sections: SectionInstance[];
  mediaPool: MediaAssetItem[];
  products: AdminProduct[];
  markets: MarketRegionConfig[];
  metaobjects: CmsMetaobjectRecord[];
  visualMemories: VisualMemoryRecord[];
  activeBranch: BranchId;
  iteration: number;
}): LocalBrainResult {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const q = params.prompt.toLowerCase();

  let workingSections = [...params.sections];
  let selectedSectionId: string | undefined;
  let newMetaobject: CmsMetaobjectRecord | undefined;
  let newProducts: AdminProduct[] | undefined;
  let nextIterationDelta = 0;
  const tags: string[] = ['LOCAL-BRAIN'];

  // Query Visual Learning Memory trained nodes
  const trainedMemories = params.visualMemories.filter((m) => m.trainedInLocalBrain);
  const matchedMemory =
    trainedMemories.find(
      (m) =>
        q.includes(m.tag.toLowerCase()) ||
        q.includes(m.gsmOrMm.toLowerCase()) ||
        q.includes(m.suggestedSku.toLowerCase()) ||
        (q.includes('leather') && m.tag.toLowerCase().includes('leather')) ||
        (q.includes('gsm') && m.gsmOrMm.toLowerCase().includes('gsm')) ||
        (q.includes('steel') && m.hardwareGrade.toLowerCase().includes('steel'))
    ) || trainedMemories[0];

  if (trainedMemories.length > 0) {
    tags.push(`EYE-MEM:${trainedMemories.length}`);
  }

  // 1. Layout / Section AST Synthesis
  const wantsSections =
    /section|hero|reel|grid|drop|storefront|build|generate|create|spawn|layout|theme|pack|eye|vision|memory/.test(
      q
    ) || q.trim().length === 0;

  if (wantsSections) {
    const byType = (t: string) => SECTIONS_CATALOG.find((c) => c.type === t);
    const candidates = [
      /hero|reel|cinema/.test(q) ? byType('full_bleed_reel_hero') : byType('brutalist_typographic_stage'),
      byType('featured_drop_grid'),
      /matrix|spec|gsm/.test(q) ? byType('spec_gsm_comparison_matrix') : byType('vertical_scroll_reel_strip'),
    ].filter((d): d is NonNullable<typeof d> => Boolean(d));

    const forbidden = new Set(workingSections.slice(-2).map((s) => s.media.primaryId));
    const additions: SectionInstance[] = candidates.slice(0, 2).map((def, idx) => {
      const inst = createSectionInstance(def, params.iteration * 7 + idx * 5, forbidden);
      forbidden.add(inst.media.primaryId);
      return {
        ...inst,
        props: {
          ...inst.props,
          eyebrow: matchedMemory ? `EYE-TRAINED · ${matchedMemory.tag.toUpperCase()}` : inst.props.eyebrow,
          customJsonMeta: {
            ...(inst.props.customJsonMeta || {}),
            synthesizedBy: 'LOCAL-BRAIN',
            trainedMemorySku: matchedMemory?.suggestedSku || 'NONE',
            zeroLatency: true,
          },
        },
      };
    });

    if (additions.length > 0) {
      workingSections = [...workingSections, ...additions];
      selectedSectionId = additions[additions.length - 1].id;
      tags.push(`+${additions.length} SECTIONS`);
    }
  }

  // 2. Drop SKU Generation (trained directly from Eye of AI Visual Memory!)
  if (/15-sku|sku|drop|product|catalog|eye|scan|vision|memory/.test(q)) {
    const countMatch = q.match(/(\d+)\s*-?\s*sku/);
    const spawnCount = countMatch ? Math.min(15, Math.max(1, parseInt(countMatch[1], 10))) : 3;
    const pool = params.mediaPool;
    const memPool = trainedMemories.length > 0 ? trainedMemories : [];
    const created: AdminProduct[] = Array.from({ length: spawnCount }).map((_, idx) => {
      const mem = memPool.length > 0 ? memPool[idx % memPool.length] : matchedMemory;
      const media = pool[(params.iteration + idx * 3) % pool.length];
      const codeNum = 100 + params.products.length + idx + 1;
      const isLeather = mem ? mem.tag.toLowerCase().includes('leather') : idx % 2 === 0;
      return {
        id: `prod-lb-${Date.now().toString(36)}-${idx}`,
        sku: isLeather ? `HH-EYE-${codeNum}` : `RAWx-EYE-${codeNum}`,
        title: mem
          ? `${mem.title} · Drop #${codeNum}`
          : isLeather
            ? `Full-Grain Atelier Piece #${codeNum}`
            : `RAWx 420 GSM Drop #${codeNum}`,
        category: isLeather ? 'Full-Grain Leather' : 'Heavyweight Apparel',
        brandMark: isLeather ? 'HANDS & HEAD' : 'RAWx',
        branchId: params.activeBranch === 'ALL' ? 'BD_D2C' : params.activeBranch,
        specLabel: mem?.materialSpec || (isLeather ? '2.4mm Veg-Tan' : '420 GSM Fleece'),
        gsmOrMm: mem?.gsmOrMm || (isLeather ? '2.4mm' : '420 GSM'),
        hardwareGrade: mem?.hardwareGrade || '316L Stainless Steel',
        moq: mem?.moq || (isLeather ? 25 : 40),
        leadTimeDays: 14,
        priceBdt: mem ? mem.estimatedCostBdt + idx * 120 : isLeather ? 3800 + idx * 150 : 2950 + idx * 120,
        fobUsd: mem ? mem.fobUsd + idx : isLeather ? 24 + idx : 19 + idx,
        stock: 45 + (idx % 4) * 15,
        status: 'Active',
        mediaId: media?.id || 'm-01',
      };
    });
    newProducts = created;
    tags.push(`+${created.length} SKUs`);
  }

  // 3. CMS Metaobject Generation
  if (/metaobject|cms|size|spec|chapter|schema|eye|read|compliance/.test(q)) {
    newMetaobject = {
      id: `meta-lb-${Date.now().toString(36)}`,
      handle: `eye-trained-spec-${params.metaobjects.length + 1}`,
      kind: 'material_spec',
      title: matchedMemory
        ? `Eye Trained: ${matchedMemory.title}`
        : `Local Brain Spec #${params.metaobjects.length + 1}`,
      titleBn: matchedMemory
        ? `ভিশন ট্রেইনড: ${matchedMemory.titleBn}`
        : `লোকাল ব্রেন স্পেক #${params.metaobjects.length + 1}`,
      status: 'Published',
      updatedAt: 'Just now',
      fields: [
        {
          key: 'material',
          label: 'Material',
          value: matchedMemory?.materialSpec || '420 GSM Loopback / 2.4mm Veg-Tan',
        },
        { key: 'hardware', label: 'Hardware', value: matchedMemory?.hardwareGrade || '316L Stainless Steel' },
        { key: 'engine', label: 'Trained By', value: `Local Brain (${trainedMemories.length} Eye nodes)` },
      ],
    };
    tags.push('METAOBJECT');
  }

  // 4. Multi-Currency Market & Pricing Sync
  if (/market|bdt|usd|eur|jpy|price|sync|commerce/.test(q)) {
    const market =
      params.markets.find((m) =>
        params.activeBranch === 'EU_WHOLESALE'
          ? m.id === 'eu'
          : params.activeBranch === 'JP_EXPORT'
            ? m.id === 'jp'
            : m.id === 'bd'
      ) || params.markets[0];

    workingSections = workingSections.map((sec) => {
      if (sec.category !== 'commerce_merch' && sec.category !== 'cinema_hero') return sec;
      return {
        ...sec,
        props: {
          ...sec.props,
          showPrices: true,
          showSpecs: true,
          badgeCode: `${market.currency} · +${market.markupPct}%`,
          customJsonMeta: {
            ...(sec.props.customJsonMeta || {}),
            currency: market.currency,
            markupPct: market.markupPct,
            localSync: true,
          },
        },
      };
    });
    tags.push(`${market.currency}:SYNCED`);
  }

  // 5. Distant-Step Rhythm Shuffler + QA Zero-Italics Enforcement
  if (/shuffle|rhythm|media|audit|fix|schema/.test(q) || wantsSections) {
    workingSections = shuffleTemplateSectionsDramatic(
      workingSections,
      params.mediaPool,
      params.iteration + DISTANT_OFFSETS[1]
    ).map((sec) => ({
      ...sec,
      props: {
        ...sec.props,
        heading: sec.props.heading.replace(/italic|oblique/gi, 'Raw'),
        subheading: sec.props.subheading.replace(/italic|oblique/gi, 'Clean'),
      },
    }));
    nextIterationDelta = 1;
    tags.push('QA:NORMAL');
  }

  const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const executionMs = Math.max(2, Math.round(end - start));

  return {
    executionMs,
    summaryEn: `Local Brain (${trainedMemories.length} Eye nodes) executed in ${executionMs}ms · ${tags.join(' · ')}`,
    summaryBn: `লোকাল ব্রেন (${trainedMemories.length} ভিশন মেমোরি) ${executionMs}ms-এ সম্পন্ন · ${tags.join(' · ')}`,
    nextSections: workingSections,
    newMetaobject,
    newProducts,
    selectedSectionId,
    nextIterationDelta,
    tags,
    usedMemoryCount: trainedMemories.length,
  };
}
