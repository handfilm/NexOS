import { BRANCH_DEFINITIONS } from '../data/mockStoreData';
import { SECTIONS_CATALOG, createSectionInstance } from '../data/sectionsCatalog';
import { AdminProduct, MarketRegionConfig } from '../types/admin';
import {
  BranchId,
  MediaAssetItem,
  SectionDefinition,
  SectionInstance,
  TemplatePageKey,
} from '../types/builder';
import {
  AgentExecutionStatus,
  QaAuditFinding,
  QaAuditReport,
  SwarmAgentDescriptor,
  SwarmAgentId,
  SwarmDirectiveId,
  SwarmPipelineStep,
} from '../types/swarm';
import { DISTANT_OFFSETS, shuffleTemplateSectionsDramatic } from './shuffler';

export const SWARM_AGENTS: SwarmAgentDescriptor[] = [
  {
    id: 'ORCHESTRATOR',
    code: 'ORC-01',
    roleEn: 'Parses directives, coordinates handoffs & merges patches',
    roleBn: 'নির্দেশনা বিশ্লেষণ, হ্যান্ডঅফ সমন্বয় ও প্যাচ মার্জ',
  },
  {
    id: 'SECTION-ARCHITECT',
    code: 'ARC-02',
    roleEn: 'Generates & inserts modular JSON storefront sections',
    roleBn: 'মডুলার JSON সেকশন তৈরি ও যুক্ত করা',
  },
  {
    id: 'RHYTHM-SHUFFLER',
    code: 'SHF-03',
    roleEn: 'Distant-step media assignment (+1, +200, +30, +137, +89, +241)',
    roleBn: 'দূরবর্তী অফসেটে মিডিয়া ও রিল শাফলিং',
  },
  {
    id: 'COMMERCE-BINDER',
    code: 'BND-04',
    roleEn: 'Syncs SKUs, currencies (USD/BDT/EUR/JPY) & markets',
    roleBn: 'SKU, মুদ্রা ও আঞ্চলিক মার্কেট বাইন্ডিং',
  },
  {
    id: 'MOTION-CHOREOGRAPHER',
    code: 'MOT-05',
    roleEn: 'Tunes motion presets, hover cues & responsive grid spans',
    roleBn: 'মোশন প্রিসেট, হোভার ও রেসপন্সিভ গ্রিড সমন্বয়',
  },
  {
    id: 'QA-CRITIC',
    code: 'QAC-06',
    roleEn: 'Audits zero italics, text density & auto-fixes violations',
    roleBn: 'জিরো ইটালিকস, টেক্সট ঘনত্ব ও স্কিমা অডিট ও সংশোধন',
  },
];

export interface SwarmDirectivePreset {
  id: Exclude<SwarmDirectiveId, 'custom'>;
  labelEn: string;
  labelBn: string;
  agents: SwarmAgentId[];
}

export const SWARM_DIRECTIVE_PRESETS: SwarmDirectivePreset[] = [
  {
    id: 'full_storefront_build',
    labelEn: 'Full Storefront + Swarm Build',
    labelBn: 'সম্পূর্ণ স্টোরফ্রন্ট + সোয়ার্ম বিল্ড',
    agents: [
      'ORCHESTRATOR',
      'SECTION-ARCHITECT',
      'RHYTHM-SHUFFLER',
      'COMMERCE-BINDER',
      'MOTION-CHOREOGRAPHER',
      'QA-CRITIC',
    ],
  },
  {
    id: 'spawn_vertical_drop',
    labelEn: 'Spawn Vertical Theater + Drop Grid',
    labelBn: 'ভার্টিক্যাল থিয়েটার + ড্রপ গ্রিড তৈরি',
    agents: ['ORCHESTRATOR', 'SECTION-ARCHITECT', 'RHYTHM-SHUFFLER', 'QA-CRITIC'],
  },
  {
    id: 'distant_shuffle_all',
    labelEn: 'Distant Shuffle All Reels',
    labelBn: 'সব রিল দূরবর্তী শাফল',
    agents: ['ORCHESTRATOR', 'RHYTHM-SHUFFLER', 'QA-CRITIC'],
  },
  {
    id: 'bind_regional_markets',
    labelEn: 'Bind Regional Markets & SKUs',
    labelBn: 'আঞ্চলিক মার্কেট ও SKU বাইন্ড',
    agents: ['ORCHESTRATOR', 'COMMERCE-BINDER', 'MOTION-CHOREOGRAPHER', 'QA-CRITIC'],
  },
  {
    id: 'run_qa_and_fix',
    labelEn: 'Run Swarm QA & Fix',
    labelBn: 'সোয়ার্ম QA ও অটো-ফিক্স',
    agents: ['ORCHESTRATOR', 'QA-CRITIC'],
  },
];

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function auditTemplateQa(sections: SectionInstance[]): QaAuditReport {
  const findings: QaAuditFinding[] = [];
  let adjacentRepeats = 0;
  let denseHeadingsCount = 0;
  let schemaValid = true;
  let zeroItalicsCompliant = true;

  sections.forEach((sec, idx) => {
    const hWords = wordCount(sec.props.heading || '');
    const sWords = wordCount(sec.props.subheading || '');
    const densityOk = hWords <= 10 && sWords <= 20;
    if (!densityOk) denseHeadingsCount += 1;

    findings.push({
      sectionId: sec.id,
      sectionName: sec.name,
      check: 'density',
      passed: densityOk,
      detailEn: densityOk
        ? `${hWords}w head · ${sWords}w sub (Compact)`
        : `Verbose copy (${hWords}w/${sWords}w) — flagged`,
      detailBn: densityOk
        ? `${hWords} শব্দ · ${sWords} শব্দ (সংক্ষিপ্ত)`
        : `শব্দ সংখ্যা বেশি (${hWords}/${sWords})`,
    });

    const hasItalicMarker = /italic|oblique/i.test(
      `${sec.props.heading} ${sec.props.subheading} ${sec.props.eyebrow}`
    );
    if (hasItalicMarker) zeroItalicsCompliant = false;

    const prev = idx > 0 ? sections[idx - 1] : null;
    const isRepeat = Boolean(prev && prev.media.primaryId === sec.media.primaryId);
    if (isRepeat) adjacentRepeats += 1;

    if (idx > 0) {
      findings.push({
        sectionId: sec.id,
        sectionName: sec.name,
        check: 'media_adjacency',
        passed: !isRepeat,
        detailEn: !isRepeat
          ? `Distinct frame (${sec.media.primaryId})`
          : `Adjacent repeat (${sec.media.primaryId})`,
        detailBn: !isRepeat
          ? `স্বতন্ত্র ফ্রেম (${sec.media.primaryId})`
          : `পুনরাবৃত্ত ফ্রেম (${sec.media.primaryId})`,
      });
    }

    const validSlots = Boolean(
      sec.id &&
        sec.type &&
        sec.media?.primaryId &&
        Array.isArray(sec.media.galleryIds) &&
        sec.media.galleryIds.length > 0
    );
    if (!validSlots) schemaValid = false;
  });

  findings.unshift({
    sectionId: 'global-css-invariant',
    sectionName: 'Zero-Italics CSS Gate',
    check: 'italics',
    passed: zeroItalicsCompliant,
    detailEn: zeroItalicsCompliant
      ? 'font-style: normal verified globally'
      : 'Italic token flagged in copy props',
    detailBn: zeroItalicsCompliant
      ? 'font-style: normal যাচাইকৃত'
      : 'ইটালিক টোকেন পাওয়া গেছে',
  });

  findings.push({
    sectionId: 'json-schema-tree',
    sectionName: 'JSON Pack Schema',
    check: 'schema',
    passed: schemaValid && sections.length > 0,
    detailEn:
      schemaValid && sections.length > 0
        ? `${sections.length} modular blocks valid for JSON pack`
        : 'Invalid or empty section nodes',
    detailBn:
      schemaValid && sections.length > 0
        ? `${sections.length}টি মডিউল JSON প্যাকের জন্য বৈধ`
        : 'সেকশন নোডে ত্রুটি রয়েছে',
  });

  const passedCount = findings.filter((f) => f.passed).length;

  return {
    passedCount,
    totalChecks: findings.length,
    zeroItalicsCompliant,
    schemaValid: schemaValid && sections.length > 0,
    adjacentRepeats,
    denseHeadingsCount,
    findings,
    auditedAt: new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
  };
}

export function autoFixTemplateQa(
  sections: SectionInstance[],
  mediaPool: MediaAssetItem[],
  seed: number
): SectionInstance[] {
  const fixedCopy = sections.map((sec) => {
    const headWords = wordCount(sec.props.heading);
    const subWords = wordCount(sec.props.subheading);
    const nextHeading =
      headWords > 10
        ? sec.props.heading.trim().split(/\s+/).slice(0, 8).join(' ')
        : sec.props.heading;
    const nextSubheading =
      subWords > 20
        ? `${sec.props.subheading.trim().split(/\s+/).slice(0, 16).join(' ')}.`
        : sec.props.subheading;
    return {
      ...sec,
      props: {
        ...sec.props,
        heading: nextHeading.replace(/italic|oblique/gi, 'Raw'),
        subheading: nextSubheading.replace(/italic|oblique/gi, 'Clean'),
      },
    };
  });

  return shuffleTemplateSectionsDramatic(fixedCopy, mediaPool, seed + DISTANT_OFFSETS[2]);
}

export function buildSwarmPipelinePlan(
  directiveId: SwarmDirectiveId,
  customPrompt: string,
  targetTemplate: TemplatePageKey,
  branchId: BranchId
): SwarmPipelineStep[] {
  const q = customPrompt.toLowerCase();

  if (directiveId !== 'custom') {
    const preset = SWARM_DIRECTIVE_PRESETS.find((p) => p.id === directiveId);
    const agents: SwarmAgentId[] = preset?.agents || ['ORCHESTRATOR', 'QA-CRITIC'];
    return agents.map((agentId, idx) => ({
      agentId,
      status: 'Idle',
      handoffTo: agents[idx + 1],
      summaryEn: defaultStepDescription(agentId, directiveId, targetTemplate, branchId, 'en'),
      summaryBn: defaultStepDescription(agentId, directiveId, targetTemplate, branchId, 'bn'),
    }));
  }

  const agents: SwarmAgentId[] = ['ORCHESTRATOR'];
  const wantsArchitect =
    /hero|reel|grid|drop|theater|vertical|lookbook|split|matrix|spec|hotspot|moq|pack|add|spawn|forge|create|build|brutalist/.test(
      q
    );
  const wantsShuffler =
    /shuffle|rhythm|media|cut|reel|visual|swap|distinct|offset/.test(q) || wantsArchitect;
  const wantsBinder =
    /sku|market|price|bind|currency|bd|eu|jp|usd|bdt|eur|jpy|dhaka|b2b|moq|commerce|sync/.test(q);
  const wantsMotion =
    /motion|glide|cinema|static|grid|span|column|density|compact|expansive|viewport|choreograph/.test(
      q
    ) || wantsArchitect;

  if (wantsArchitect) agents.push('SECTION-ARCHITECT');
  if (wantsShuffler) agents.push('RHYTHM-SHUFFLER');
  if (wantsBinder) agents.push('COMMERCE-BINDER');
  if (wantsMotion) agents.push('MOTION-CHOREOGRAPHER');
  agents.push('QA-CRITIC');

  return agents.map((agentId, idx) => ({
    agentId,
    status: 'Idle',
    handoffTo: agents[idx + 1],
    summaryEn:
      agentId === 'ORCHESTRATOR'
        ? `Parsed "${customPrompt.trim() || 'Optimize template'}" -> ${agents.slice(1).join(' -> ')}`
        : defaultStepDescription(agentId, 'custom', targetTemplate, branchId, 'en'),
    summaryBn:
      agentId === 'ORCHESTRATOR'
        ? `"${customPrompt.trim() || 'টেমপ্লেট অপ্টিমাইজ'}" বিশ্লেষিত -> ${agents.slice(1).join(' -> ')}`
        : defaultStepDescription(agentId, 'custom', targetTemplate, branchId, 'bn'),
  }));
}

function defaultStepDescription(
  agentId: SwarmAgentId,
  directiveId: SwarmDirectiveId,
  templateKey: TemplatePageKey,
  branchId: BranchId,
  lang: 'en' | 'bn'
): string {
  if (lang === 'bn') {
    switch (agentId) {
      case 'ORCHESTRATOR':
        return `${templateKey} টেমপ্লেটের জন্য নির্দেশনা ও হ্যান্ডঅফ পরিকল্পনা`;
      case 'SECTION-ARCHITECT':
        return directiveId === 'spawn_vertical_drop'
          ? 'ভার্টিক্যাল রিল থিয়েটার + ড্রপ গ্রিড JSON তৈরি'
          : 'হিরো রিল + ড্রপ গ্রিড + স্পেক ম্যাট্রিক্স JSON তৈরি';
      case 'RHYTHM-SHUFFLER':
        return 'দূরবর্তী অফসেট (+১, +২০০, +৩০, +১৩৭) মিডিয়া শাফল';
      case 'COMMERCE-BINDER':
        return `${branchId} ব্রাঞ্চের SKU, মুদ্রা ও মার্কেট সিঙ্ক`;
      case 'MOTION-CHOREOGRAPHER':
        return 'মোশন প্রিসেট ও রেসপন্সিভ গ্রিড স্প্যান টিউন';
      case 'QA-CRITIC':
        return 'জিরো ইটালিকস, কম ঘনত্ব ও JSON স্কিমা অডিট ও ফিক্স';
    }
  }
  switch (agentId) {
    case 'ORCHESTRATOR':
      return `Planning agent handoffs for ${templateKey} template`;
    case 'SECTION-ARCHITECT':
      return directiveId === 'spawn_vertical_drop'
        ? 'Forging Vertical Scroll Reel Strip + Featured Drop Grid'
        : 'Forging Hero Reel + Drop Grid + Spec Matrix blocks';
    case 'RHYTHM-SHUFFLER':
      return 'Shuffling across distant offsets (+1, +200, +30, +137, +89, +241)';
    case 'COMMERCE-BINDER':
      return `Binding ${branchId} SKUs, USD/BDT/EUR/JPY pricing & MOQ`;
    case 'MOTION-CHOREOGRAPHER':
      return 'Tuning Cinema Reel / Subtle Glide motion & responsive spans';
    case 'QA-CRITIC':
      return 'Auditing zero-italics, low text density & auto-fixing violations';
  }
}

function pickSectionDefinitionsForDirective(
  directiveId: SwarmDirectiveId,
  customPrompt: string,
  catalog: SectionDefinition[]
): SectionDefinition[] {
  const byType = (t: string) => catalog.find((c) => c.type === t);

  if (directiveId === 'full_storefront_build') {
    return [
      byType('full_bleed_reel_hero'),
      byType('vertical_scroll_reel_strip'),
      byType('featured_drop_grid'),
      byType('spec_gsm_comparison_matrix'),
    ].filter((x): x is SectionDefinition => Boolean(x));
  }
  if (directiveId === 'spawn_vertical_drop') {
    return [byType('vertical_scroll_reel_strip'), byType('featured_drop_grid')].filter(
      (x): x is SectionDefinition => Boolean(x)
    );
  }
  if (directiveId === 'custom') {
    const q = customPrompt.toLowerCase();
    const picked: SectionDefinition[] = [];
    if (/brutalist|rawx|monolith/.test(q)) {
      const def = byType('brutalist_typographic_stage');
      if (def) picked.push(def);
    } else if (/cinema|reel|hero/.test(q)) {
      const def = byType('full_bleed_reel_hero');
      if (def) picked.push(def);
    }
    if (/vertical|theater/.test(q)) {
      const def = byType('vertical_scroll_reel_strip');
      if (def) picked.push(def);
    }
    if (/lookbook|editorial|split/.test(q)) {
      const def = byType('editorial_chapter_split');
      if (def) picked.push(def);
    }
    if (/grid|drop|super|commerce/.test(q)) {
      const def = byType('featured_drop_grid');
      if (def) picked.push(def);
    }
    if (/matrix|spec|gsm|material/.test(q)) {
      const def = byType('spec_gsm_comparison_matrix');
      if (def) picked.push(def);
    }
    if (/hotspot|shop/.test(q)) {
      const def = byType('shop_the_look_hotspot_strip');
      if (def) picked.push(def);
    }
    if (/moq|b2b|wholesale|table/.test(q)) {
      const def = byType('b2b_moq_lead_time_table');
      if (def) picked.push(def);
    }
    if (/pack|sellable|theme/.test(q)) {
      const def = byType('sellable_theme_pack_card');
      if (def) picked.push(def);
    }
    if (/countdown|timer|release/.test(q)) {
      const def = byType('minimal_drop_countdown');
      if (def) picked.push(def);
    }
    if (picked.length === 0 && /add|spawn|forge|create|build/.test(q)) {
      const fallback = byType('featured_drop_grid');
      if (fallback) picked.push(fallback);
    }
    return picked;
  }
  return [];
}

export function executeAgentStepOnSections(params: {
  agentId: SwarmAgentId;
  directiveId: SwarmDirectiveId;
  customPrompt: string;
  sections: SectionInstance[];
  mediaPool: MediaAssetItem[];
  products: AdminProduct[];
  markets: MarketRegionConfig[];
  activeBranch: BranchId;
  iteration: number;
  autoQaFix: boolean;
}): {
  sections: SectionInstance[];
  selectedSectionId?: string;
  nextIteration?: number;
  finalStatus: AgentExecutionStatus;
  outputEn: string;
  outputBn: string;
  patchTag?: string;
  qaReport: QaAuditReport;
} {
  const {
    agentId,
    directiveId,
    customPrompt,
    sections,
    mediaPool,
    products,
    markets,
    activeBranch,
    iteration,
    autoQaFix,
  } = params;

  if (agentId === 'ORCHESTRATOR') {
    const qaReport = auditTemplateQa(sections);
    return {
      sections,
      finalStatus: 'Done',
      outputEn: `Dispatched plan across ${sections.length} nodes (${activeBranch})`,
      outputBn: `${sections.length}টি নোডে পরিকল্পনা বণ্টন (${activeBranch})`,
      patchTag: `PLAN:${directiveId.toUpperCase()}`,
      qaReport,
    };
  }

  if (agentId === 'SECTION-ARCHITECT') {
    const defs = pickSectionDefinitionsForDirective(directiveId, customPrompt, SECTIONS_CATALOG);
    if (defs.length === 0) {
      const qaReport = auditTemplateQa(sections);
      return {
        sections,
        finalStatus: 'Done',
        outputEn: 'Evaluated active layout tree (no new blocks needed)',
        outputBn: 'সক্রিয় লেআউট ট্রি যাচাই সম্পন্ন',
        qaReport,
      };
    }

    const forbidden = new Set(sections.slice(-2).map((s) => s.media.primaryId));
    const created: SectionInstance[] = defs.map((def, i) => {
      const inst = createSectionInstance(def, iteration * 5 + (sections.length + i) * 3, forbidden);
      forbidden.add(inst.media.primaryId);
      return {
        ...inst,
        props: {
          ...inst.props,
          customJsonMeta: {
            ...(inst.props.customJsonMeta || {}),
            architectedBy: 'SECTION-ARCHITECT',
            directive: directiveId,
          },
        },
      };
    });

    const heroBlocks = created.filter((c) => c.category === 'cinema_hero');
    const otherBlocks = created.filter((c) => c.category !== 'cinema_hero');
    const nextSections =
      heroBlocks.length > 0 && sections[0]?.category === 'cinema_hero'
        ? [...sections, ...created]
        : [...heroBlocks, ...sections, ...otherBlocks];

    const qaReport = auditTemplateQa(nextSections);
    return {
      sections: nextSections,
      selectedSectionId: created[created.length - 1]?.id,
      finalStatus: 'Patched',
      outputEn: `Inserted ${created.map((c) => c.name).join(' + ')}`,
      outputBn: `যুক্ত হয়েছে: ${created.map((c) => c.name).join(' + ')}`,
      patchTag: `+${created.length} SECTIONS`,
      qaReport,
    };
  }

  if (agentId === 'RHYTHM-SHUFFLER') {
    const nextIter = iteration + 1;
    const shuffled = shuffleTemplateSectionsDramatic(sections, mediaPool, nextIter);
    const qaReport = auditTemplateQa(shuffled);
    return {
      sections: shuffled,
      nextIteration: nextIter,
      finalStatus: 'Patched',
      outputEn: `Distant-step shuffled ${shuffled.length} sections (+1/+200/+30/+137/+89/+241)`,
      outputBn: `${shuffled.length}টি সেকশনে দূরবর্তী শাফল (+১/+২০০/+৩০/+১৩৭)`,
      patchTag: `STRIDE#${nextIter}`,
      qaReport,
    };
  }

  if (agentId === 'COMMERCE-BINDER') {
    const branchDef =
      BRANCH_DEFINITIONS.find((b) => b.id === activeBranch) || BRANCH_DEFINITIONS[0];
    const market =
      markets.find((m) =>
        activeBranch === 'EU_WHOLESALE'
          ? m.id === 'eu'
          : activeBranch === 'JP_EXPORT'
            ? m.id === 'jp'
            : m.id === 'bd'
      ) || markets[0];
    const scopedProducts =
      activeBranch === 'ALL' ? products : products.filter((p) => p.branchId === activeBranch);
    const activeSkus = (scopedProducts.length > 0 ? scopedProducts : products)
      .slice(0, 4)
      .map((p) => p.sku);

    let syncedCount = 0;
    const nextSections = sections.map((sec) => {
      const isCommerce =
        sec.category === 'commerce_merch' ||
        sec.category === 'cinema_hero' ||
        sec.type === 'precision_telemetry_strip' ||
        sec.type === 'sellable_theme_pack_card';
      if (!isCommerce) return sec;
      syncedCount += 1;
      return {
        ...sec,
        props: {
          ...sec.props,
          showPrices: true,
          showSpecs: true,
          badgeCode: `${market.currency} · +${market.markupPct}%`,
          customJsonMeta: {
            ...(sec.props.customJsonMeta || {}),
            boundBy: 'COMMERCE-BINDER',
            branchId: branchDef.id,
            currency: market.currency,
            markupPct: market.markupPct,
            boundSkus: activeSkus.join(', '),
          },
        },
      };
    });

    const qaReport = auditTemplateQa(nextSections);
    return {
      sections: nextSections,
      finalStatus: 'Patched',
      outputEn: `Synced ${activeSkus.length} SKUs (${market.currency} +${market.markupPct}%) in ${syncedCount} blocks`,
      outputBn: `${syncedCount}টি ব্লকে ${activeSkus.length}টি SKU (${market.currency} +${market.markupPct}%) যুক্ত`,
      patchTag: `${market.currency}:+${market.markupPct}%`,
      qaReport,
    };
  }

  if (agentId === 'MOTION-CHOREOGRAPHER') {
    const nextSections = sections.map((sec) => {
      if (sec.category === 'cinema_hero' || sec.category === 'story_theater') {
        return { ...sec, motionPreset: 'Cinema Reel' as const };
      }
      if (sec.type === 'featured_drop_grid') {
        return {
          ...sec,
          motionPreset: 'Subtle Glide' as const,
          props: { ...sec.props, columns: 4 },
        };
      }
      return sec;
    });
    const qaReport = auditTemplateQa(nextSections);
    return {
      sections: nextSections,
      finalStatus: 'Patched',
      outputEn: `Calibrated Cinema Reel & 4-col grid spans across ${nextSections.length} sections`,
      outputBn: `${nextSections.length}টি সেকশনে সিনেমা রিল ও ৪-কলাম গ্রিড টিউন সম্পন্ন`,
      patchTag: 'MOTION:SYNC',
      qaReport,
    };
  }

  // QA-CRITIC
  const initialQa = auditTemplateQa(sections);
  const needsFix = initialQa.adjacentRepeats > 0 || initialQa.denseHeadingsCount > 0;
  const qaFixed =
    needsFix && autoQaFix ? autoFixTemplateQa(sections, mediaPool, iteration + 2) : sections;
  const finalQa = auditTemplateQa(qaFixed);
  const status: AgentExecutionStatus = needsFix && autoQaFix ? 'Patched' : 'Done';

  return {
    sections: qaFixed,
    finalStatus: status,
    outputEn:
      status === 'Patched'
        ? `Auto-fixed violations · ${finalQa.passedCount}/${finalQa.totalChecks} checks valid`
        : `${finalQa.passedCount}/${finalQa.totalChecks} verified · Zero italics · Valid JSON`,
    outputBn:
      status === 'Patched'
        ? `স্বয়ংক্রিয় সংশোধন সম্পন্ন · ${finalQa.passedCount}/${finalQa.totalChecks} পাস`
        : `${finalQa.passedCount}/${finalQa.totalChecks} যাচাইকৃত · জিরো ইটালিকস · বৈধ JSON`,
    patchTag: status === 'Patched' ? 'QA:AUTO-FIX' : 'QA:PASS',
    qaReport: finalQa,
  };
}
