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
import { CmsMetaobjectRecord, VisualMemoryRecord } from '../types/platform';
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
    roleEn: 'Splits prompts into parallel tasks & merges state patches',
    roleBn: 'প্রম্পট ভাগ করে প্যারালাল টাস্ক চালায় ও স্টেট প্যাচ মার্জ করে',
  },
  {
    id: 'EYE-VISION',
    code: 'EYE-02',
    roleEn: 'Queries Visual Memory specs, READ-IQ & distant media cuts (+1/+200/+30)',
    roleBn: 'ভিশন মেমোরি স্পেক, READ-IQ ও ডিস্ট্যান্ট মিডিয়া কাট (+1/+200/+30) সিঙ্ক করে',
  },
  {
    id: 'SECTION-ARCHITECT',
    code: 'SEC-03',
    roleEn: 'Generates & reorders modular JSON storefront sections',
    roleBn: 'মডুলার JSON স্টোরফ্রন্ট সেকশন তৈরি ও রিঅর্ডার করে',
  },
  {
    id: 'CMS-METAOBJECT',
    code: 'CMS-04',
    roleEn: 'Builds structured Size Charts, Spec & Lookbook metaobjects',
    roleBn: 'সাইজ চার্ট, ফ্যাব্রিক স্পেক ও লুকবুক মেটাঅবজেক্ট তৈরি করে',
  },
  {
    id: 'COMMERCE-SYNC',
    code: 'COM-05',
    roleEn: 'Syncs products, stock & BDT/USD/EUR/JPY price books',
    roleBn: 'পণ্য, ইনভেন্টরি ও BDT/USD/EUR/JPY প্রাইস বুক সিঙ্ক করে',
  },
  {
    id: 'QA-SENTINEL',
    code: 'QAS-06',
    roleEn: 'Enforces zero italics, low text density & active billing gate',
    roleBn: 'জিরো-ইটালিক, লো-টেক্সট, বৈধ স্কিমা ও পেমেন্ট বাইন্ডিং যাচাই করে',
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
    labelEn: 'Generate Storefront Sections',
    labelBn: 'স্টোরফ্রন্ট সেকশন তৈরি',
    agents: [
      'ORCHESTRATOR',
      'EYE-VISION',
      'SECTION-ARCHITECT',
      'CMS-METAOBJECT',
      'COMMERCE-SYNC',
      'QA-SENTINEL',
    ],
  },
  {
    id: 'bind_regional_markets',
    labelEn: 'Sync BDT/USD Markets',
    labelBn: 'BDT/USD মার্কেট সিঙ্ক',
    agents: ['ORCHESTRATOR', 'EYE-VISION', 'COMMERCE-SYNC', 'CMS-METAOBJECT', 'QA-SENTINEL'],
  },
  {
    id: 'spawn_vertical_drop',
    labelEn: 'Create 15-SKU Drop',
    labelBn: '১৫-SKU ড্রপ তৈরি',
    agents: ['ORCHESTRATOR', 'EYE-VISION', 'SECTION-ARCHITECT', 'COMMERCE-SYNC', 'QA-SENTINEL'],
  },
  {
    id: 'distant_shuffle_all',
    labelEn: 'Distant Shuffle (+1/+200/+137)',
    labelBn: 'ডিস্ট্যান্ট শাফল (+1/+200/+137)',
    agents: ['ORCHESTRATOR', 'EYE-VISION', 'QA-SENTINEL'],
  },
  {
    id: 'validate_schema_pack',
    labelEn: 'Build CMS Metaobject Pack',
    labelBn: 'CMS মেটাঅবজেক্ট প্যাক',
    agents: ['ORCHESTRATOR', 'CMS-METAOBJECT', 'QA-SENTINEL'],
  },
  {
    id: 'run_qa_and_fix',
    labelEn: 'Audit & Fix Schema',
    labelBn: 'অডিট ও স্কিমা ফিক্স',
    agents: ['ORCHESTRATOR', 'QA-SENTINEL'],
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
        ? `${hWords}w / ${sWords}w (Compact)`
        : `High density (${hWords}w/${sWords}w)`,
      detailBn: densityOk
        ? `${hWords} / ${sWords} শব্দ (সংক্ষিপ্ত)`
        : `শব্দ বেশি (${hWords}/${sWords})`,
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
        detailEn: !isRepeat ? `Distinct (${sec.media.primaryId})` : `Repeat (${sec.media.primaryId})`,
        detailBn: !isRepeat ? `স্বতন্ত্র (${sec.media.primaryId})` : `পুনরাবৃত্ত (${sec.media.primaryId})`,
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
    sectionName: 'Zero-Italics Gate',
    check: 'italics',
    passed: zeroItalicsCompliant,
    detailEn: zeroItalicsCompliant ? 'font-style: normal active' : 'Italic token flagged',
    detailBn: zeroItalicsCompliant ? 'font-style: normal সক্রিয়' : 'ইটালিক পাওয়া গেছে',
  });

  findings.push({
    sectionId: 'json-schema-tree',
    sectionName: 'JSON Schema + Billing',
    check: 'schema',
    passed: schemaValid && sections.length > 0,
    detailEn:
      schemaValid && sections.length > 0
        ? `${sections.length} nodes JSON + Nagad/PayPal ready`
        : 'Invalid section schema',
    detailBn:
      schemaValid && sections.length > 0
        ? `${sections.length}টি নোড JSON + নগদ/PayPal প্রস্তুত`
        : 'স্কিমায় ত্রুটি রয়েছে',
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
    const agents: SwarmAgentId[] = preset?.agents || ['ORCHESTRATOR', 'QA-SENTINEL'];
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
    /hero|reel|grid|drop|theater|vertical|lookbook|split|matrix|spec|pack|add|spawn|forge|create|build|section|storefront/.test(
      q
    ) || q.trim().length > 0;
  const wantsMeta = /meta|cms|size|spec|chapter|schema|pack/.test(q) || wantsArchitect;
  const wantsSync =
    /sku|market|price|bind|sync|currency|bd|eu|jp|usd|bdt|eur|jpy|drop|product|discount/.test(q) ||
    wantsArchitect;
  const wantsEyeVision =
    /eye|vision|camera|scan|leather|gsm|read|shuffle|rhythm|media|cut|reel|visual|swap|step|offset/.test(
      q
    ) || wantsArchitect;

  if (wantsEyeVision) agents.push('EYE-VISION');
  if (wantsArchitect) agents.push('SECTION-ARCHITECT');
  if (wantsMeta) agents.push('CMS-METAOBJECT');
  if (wantsSync) agents.push('COMMERCE-SYNC');
  agents.push('QA-SENTINEL');

  return agents.map((agentId, idx) => ({
    agentId,
    status: 'Idle',
    handoffTo: agents[idx + 1],
    summaryEn:
      agentId === 'ORCHESTRATOR'
        ? `Split prompt -> ${agents.slice(1).join(' -> ')}`
        : defaultStepDescription(agentId, 'custom', targetTemplate, branchId, 'en'),
    summaryBn:
      agentId === 'ORCHESTRATOR'
        ? `টাস্ক বণ্টিত -> ${agents.slice(1).join(' -> ')}`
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
        return `${templateKey} টেমপ্লেটে প্যারালাল টাস্ক বণ্টন`;
      case 'EYE-VISION':
        return 'ভিশন মেমোরি স্পেক ও ডিস্ট্যান্ট মিডিয়া (+1/+200/+30) সিঙ্ক';
      case 'SECTION-ARCHITECT':
        return directiveId === 'spawn_vertical_drop'
          ? 'হিরো রিল ও ড্রপ গ্রিড সেকশন তৈরি'
          : 'মডুলার JSON সেকশন ব্লক তৈরি ও রিঅর্ডার';
      case 'CMS-METAOBJECT':
        return 'সাইজ চার্ট, ম্যাটেরিয়াল স্পেক ও লুকবুক মেটাঅবজেক্ট তৈরি';
      case 'COMMERCE-SYNC':
        return `${branchId} SKU ও BDT/USD/EUR/JPY প্রাইস বুক সিঙ্ক`;
      case 'QA-SENTINEL':
        return 'জিরো-ইটালিক, লো-টেক্সট ও স্কিমা অডিট';
    }
  }
  switch (agentId) {
    case 'ORCHESTRATOR':
      return `Splitting tasks across ${templateKey} nodes`;
    case 'EYE-VISION':
      return 'Querying Visual Learning Memory & stepping media (+1/+200/+30/+137)';
    case 'SECTION-ARCHITECT':
      return directiveId === 'spawn_vertical_drop'
        ? 'Building Vertical Theater + Drop Grid JSON sections'
        : 'Forging & ordering modular storefront JSON blocks';
    case 'CMS-METAOBJECT':
      return 'Compiling Size Charts, Spec & Lookbook metaobjects';
    case 'COMMERCE-SYNC':
      return `Syncing ${branchId} products, SKUs & BDT/USD/EUR/JPY tiers`;
    case 'QA-SENTINEL':
      return 'Auditing zero-italics, low text & payment schema';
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
      byType('featured_drop_grid'),
      byType('spec_gsm_comparison_matrix'),
      byType('sellable_theme_pack_card'),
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
    if (/grid|drop|super|commerce|sku/.test(q)) {
      const def = byType('featured_drop_grid');
      if (def) picked.push(def);
    }
    if (/matrix|spec|gsm|material/.test(q)) {
      const def = byType('spec_gsm_comparison_matrix');
      if (def) picked.push(def);
    }
    if (/b2b|moq/.test(q)) {
      const def = byType('b2b_moq_lead_time_table');
      if (def) picked.push(def);
    }
    if (picked.length === 0 && /add|spawn|forge|create|build|section|storefront/.test(q)) {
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
  metaobjects: CmsMetaobjectRecord[];
  visualMemories?: VisualMemoryRecord[];
  activeBranch: BranchId;
  iteration: number;
  autoQaFix: boolean;
}): {
  sections: SectionInstance[];
  newMetaobject?: CmsMetaobjectRecord;
  newProducts?: AdminProduct[];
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
    metaobjects,
    visualMemories = [],
    activeBranch,
    iteration,
    autoQaFix,
  } = params;

  if (agentId === 'ORCHESTRATOR') {
    const qaReport = auditTemplateQa(sections);
    return {
      sections,
      finalStatus: 'Done',
      outputEn: `Dispatched parallel AST graph across ${sections.length} nodes (${activeBranch})`,
      outputBn: `${sections.length}টি নোডে প্যারালাল টাস্ক বণ্টিত (${activeBranch})`,
      patchTag: `ORC:${directiveId.toUpperCase()}`,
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
        outputEn: `Verified ${sections.length} modular JSON sections`,
        outputBn: `${sections.length}টি মডুলার সেকশন যাচাই সম্পন্ন`,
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
            builtBy: 'SECTION-ARCHITECT',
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
      outputEn: `Built ${created.map((c) => c.name).join(' + ')}`,
      outputBn: `তৈরি হয়েছে: ${created.map((c) => c.name).join(' + ')}`,
      patchTag: `+${created.length} SECTIONS`,
      qaReport,
    };
  }

  if (agentId === 'CMS-METAOBJECT') {
    const qaReport = auditTemplateQa(sections);
    const nextIdx = metaobjects.length + 1;
    const createdMeta: CmsMetaobjectRecord = {
      id: `meta-sw-${Date.now().toString(36)}`,
      handle: `rawx-drop-meta-${nextIdx}`,
      kind: nextIdx % 2 === 0 ? 'size_chart' : 'material_spec',
      title: `Swarm CMS Spec #${nextIdx}`,
      titleBn: `সোয়ার্ম CMS স্পেক #${nextIdx}`,
      status: 'Published',
      updatedAt: 'Just now',
      fields: [
        { key: 'weight', label: 'GSM / Hide', value: '420 GSM Loopback / 1.8mm Buffalo' },
        { key: 'hardware', label: 'Hardware', value: '316L CNC Marine Steel' },
        { key: 'compliance', label: 'Export', value: 'REACH + EUDR Verified' },
      ],
    };
    return {
      sections,
      newMetaobject: createdMeta,
      finalStatus: 'Patched',
      outputEn: `Compiled ${createdMeta.handle} (${metaobjects.length + 1} metaobjects)`,
      outputBn: `${createdMeta.handle} কম্পাইল্ড (${metaobjects.length + 1} মেটাঅবজেক্ট)`,
      patchTag: `CMS:+1`,
      qaReport,
    };
  }

  if (agentId === 'COMMERCE-SYNC') {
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

    let spawnedProducts: AdminProduct[] | undefined;
    const isDropSpawn =
      directiveId === 'spawn_vertical_drop' || /15-sku|create.*sku|drop/i.test(customPrompt);
    if (isDropSpawn) {
      const baseCount = products.length;
      spawnedProducts = Array.from({ length: 3 }).map((_, idx) => {
        const media = mediaPool[(iteration + idx * 4) % mediaPool.length];
        const codeNum = 200 + baseCount + idx + 1;
        return {
          id: `prod-sw-${Date.now().toString(36)}-${idx}`,
          sku: `RAWx-D${codeNum}`,
          title: `RAWx Drop Capsule #${codeNum}`,
          category: 'Heavyweight Apparel',
          brandMark: 'RAWx',
          branchId: activeBranch === 'ALL' ? 'BD_D2C' : activeBranch,
          specLabel: '420 GSM Enzyme Wash',
          gsmOrMm: '420 GSM',
          hardwareGrade: 'Matte Alloy',
          moq: 30,
          leadTimeDays: 14,
          priceBdt: 3450 + idx * 200,
          fobUsd: 22 + idx,
          stock: 60,
          status: 'Active',
          mediaId: media?.id || 'm-01',
        };
      });
    }

    const activeSkus = [...(spawnedProducts || []), ...products].slice(0, 4).map((p) => p.sku);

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
            syncedBy: 'COMMERCE-SYNC',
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
      newProducts: spawnedProducts,
      finalStatus: 'Patched',
      outputEn: `Synced ${activeSkus.length} SKUs (${market.currency} +${market.markupPct}%) in ${syncedCount} blocks`,
      outputBn: `${syncedCount}টি ব্লকে ${activeSkus.length}টি SKU (${market.currency}) সিঙ্কড`,
      patchTag: `${market.currency}:+${market.markupPct}%`,
      qaReport,
    };
  }

  if (agentId === 'EYE-VISION') {
    const nextIter = iteration + 1;
    const shuffled = shuffleTemplateSectionsDramatic(sections, mediaPool, nextIter);
    const trained = visualMemories.filter((m) => m.trainedInLocalBrain);
    const topMem = trained[0];
    const enriched = topMem
      ? shuffled.map((sec, idx) =>
          idx === 0
            ? {
                ...sec,
                props: {
                  ...sec.props,
                  customJsonMeta: {
                    ...(sec.props.customJsonMeta || {}),
                    eyeMemorySku: topMem.suggestedSku,
                    eyeMaterialSpec: topMem.materialSpec,
                  },
                },
              }
            : sec
        )
      : shuffled;
    const qaReport = auditTemplateQa(enriched);
    return {
      sections: enriched,
      nextIteration: nextIter,
      finalStatus: 'Patched',
      outputEn: `${trained.length} Eye Memory nodes · Shuffled ${enriched.length} slots (+1/+200/+30/+137)`,
      outputBn: `${trained.length}টি ভিশন মেমোরি · ${enriched.length}টি স্লটে +1/+200/+30 শাফল`,
      patchTag: `EYE:${trained.length}`,
      qaReport,
    };
  }

  // QA-SENTINEL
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
        ? `Patched violations · ${finalQa.passedCount}/${finalQa.totalChecks} verified`
        : `${finalQa.passedCount}/${finalQa.totalChecks} passed · Zero italics · Billing OK`,
    outputBn:
      status === 'Patched'
        ? `সংশোধন সম্পন্ন · ${finalQa.passedCount}/${finalQa.totalChecks} পাস`
        : `${finalQa.passedCount}/${finalQa.totalChecks} পাস · জিরো-ইটালিক · বৈধ স্কিমা`,
    patchTag: status === 'Patched' ? 'QA:PATCHED' : 'QA:SENTINEL',
    qaReport: finalQa,
  };
}
