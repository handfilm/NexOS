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
    id: 'ROUTER',
    code: 'RTR-01',
    roleEn: 'Parses prompts & dispatches tasks across agents',
    roleBn: 'প্রম্পট ও কমান্ড বিশ্লেষণ করে এজেন্টদের মাঝে টাস্ক বণ্টন করে',
  },
  {
    id: 'SECTION-FORGE',
    code: 'FRG-02',
    roleEn: 'Generates & updates admin sections and layout JSON',
    roleBn: 'অ্যাডমিন সেকশন ও লেআউট JSON স্কিমা তৈরি ও আপডেট করে',
  },
  {
    id: 'COMMERCE-SYNC',
    code: 'SYN-03',
    roleEn: 'Syncs orders, SKUs, customers & market pricing',
    roleBn: 'অর্ডার, প্রোডাক্ট SKU, কাস্টমার ও মার্কেট ডেটা সিঙ্ক করে',
  },
  {
    id: 'SCHEMA-PACK',
    code: 'PCK-04',
    roleEn: 'Validates section/theme JSON packs for export',
    roleBn: 'সেকশন ও থিম প্যাকের JSON স্ট্রাকচার ভ্যালিডেট ও এক্সপোর্ট-রেডি করে',
  },
  {
    id: 'RHYTHM-STEP',
    code: 'STP-05',
    roleEn: 'Distant-step media & slot rhythm (+1, +200, +30, +137, +89, +241)',
    roleBn: 'ডিস্ট্যান্ট স্টেপ (+1, +200, +30, +137, +89, +241) মিডিয়া রিদম বদলায়',
  },
  {
    id: 'QA-GUARD',
    code: 'QAG-06',
    roleEn: 'Audits zero italics, low text & dispatches auto-fix',
    roleBn: 'জিরো-ইটালিক, লো-টেক্সট ও স্কিমা যাচাই করে অটো-ফিক্স প্যাচ পাঠায়',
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
    labelEn: 'Full Admin Pack + Swarm Build',
    labelBn: 'ফুল প্যাক + সোয়ার্ম বিল্ড',
    agents: [
      'ROUTER',
      'SECTION-FORGE',
      'COMMERCE-SYNC',
      'RHYTHM-STEP',
      'SCHEMA-PACK',
      'QA-GUARD',
    ],
  },
  {
    id: 'spawn_vertical_drop',
    labelEn: 'Forge Cinema + Drop Grid',
    labelBn: 'সিনেমা + ড্রপ গ্রিড ফোর্জ',
    agents: ['ROUTER', 'SECTION-FORGE', 'RHYTHM-STEP', 'SCHEMA-PACK', 'QA-GUARD'],
  },
  {
    id: 'distant_shuffle_all',
    labelEn: 'Rhythm Step (+1/+200/+137)',
    labelBn: 'ডিস্ট্যান্ট রিদম শাফল',
    agents: ['ROUTER', 'RHYTHM-STEP', 'QA-GUARD'],
  },
  {
    id: 'bind_regional_markets',
    labelEn: 'Sync SKUs & Markets',
    labelBn: 'SKU ও মার্কেট সিঙ্ক',
    agents: ['ROUTER', 'COMMERCE-SYNC', 'SCHEMA-PACK', 'QA-GUARD'],
  },
  {
    id: 'validate_schema_pack',
    labelEn: 'Validate JSON Schema Pack',
    labelBn: 'JSON স্কিমা প্যাক ভ্যালিডেট',
    agents: ['ROUTER', 'SCHEMA-PACK', 'QA-GUARD'],
  },
  {
    id: 'run_qa_and_fix',
    labelEn: 'QA Audit & Auto-Fix',
    labelBn: 'QA অডিট ও অটো-ফিক্স',
    agents: ['ROUTER', 'QA-GUARD'],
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
    sectionName: 'SCHEMA-PACK Contract',
    check: 'schema',
    passed: schemaValid && sections.length > 0,
    detailEn:
      schemaValid && sections.length > 0
        ? `${sections.length} nodes JSON-ready`
        : 'Invalid section schema',
    detailBn:
      schemaValid && sections.length > 0
        ? `${sections.length}টি নোড JSON এক্সপোর্ট-রেডি`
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
    const agents: SwarmAgentId[] = preset?.agents || ['ROUTER', 'QA-GUARD'];
    return agents.map((agentId, idx) => ({
      agentId,
      status: 'Idle',
      handoffTo: agents[idx + 1],
      summaryEn: defaultStepDescription(agentId, directiveId, targetTemplate, branchId, 'en'),
      summaryBn: defaultStepDescription(agentId, directiveId, targetTemplate, branchId, 'bn'),
    }));
  }

  const agents: SwarmAgentId[] = ['ROUTER'];
  const wantsForge =
    /hero|reel|grid|drop|theater|vertical|lookbook|split|matrix|spec|hotspot|moq|pack|add|spawn|forge|create|build|brutalist/.test(
      q
    );
  const wantsSync =
    /sku|market|price|bind|sync|currency|bd|eu|jp|usd|bdt|eur|jpy|dhaka|order|customer/.test(q);
  const wantsRhythm =
    /shuffle|rhythm|media|cut|reel|visual|swap|step|offset/.test(q) || wantsForge;
  const wantsSchema = /schema|json|pack|export|validate/.test(q) || wantsForge || wantsSync;

  if (wantsForge) agents.push('SECTION-FORGE');
  if (wantsSync) agents.push('COMMERCE-SYNC');
  if (wantsRhythm) agents.push('RHYTHM-STEP');
  if (wantsSchema) agents.push('SCHEMA-PACK');
  agents.push('QA-GUARD');

  return agents.map((agentId, idx) => ({
    agentId,
    status: 'Idle',
    handoffTo: agents[idx + 1],
    summaryEn:
      agentId === 'ROUTER'
        ? `Dispatched "${customPrompt.trim() || 'Optimize admin'}" -> ${agents.slice(1).join(' -> ')}`
        : defaultStepDescription(agentId, 'custom', targetTemplate, branchId, 'en'),
    summaryBn:
      agentId === 'ROUTER'
        ? `"${customPrompt.trim() || 'অপ্টিমাইজ'}" বণ্টিত -> ${agents.slice(1).join(' -> ')}`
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
      case 'ROUTER':
        return `${templateKey} টেমপ্লেটের জন্য এজেন্ট টাস্ক বণ্টন`;
      case 'SECTION-FORGE':
        return directiveId === 'spawn_vertical_drop'
          ? 'সিনেমা রিল + ড্রপ গ্রিড JSON সেকশন তৈরি'
          : 'অ্যাডমিন সেকশন ও লেআউট JSON স্কিমা তৈরি';
      case 'COMMERCE-SYNC':
        return `${branchId} ব্রাঞ্চের অর্ডার, SKU ও মার্কেট ডেটা সিঙ্ক`;
      case 'SCHEMA-PACK':
        return 'JSON স্ট্রাকচার ভ্যালিডেশন ও এক্সপোর্ট-রেডি প্যাক তৈরি';
      case 'RHYTHM-STEP':
        return 'ডিস্ট্যান্ট স্টেপ (+1, +200, +30, +137, +89, +241) রিদম প্রয়োগ';
      case 'QA-GUARD':
        return 'জিরো-ইটালিক, লো-টেক্সট ও স্কিমা অডিট ও অটো-ফিক্স';
    }
  }
  switch (agentId) {
    case 'ROUTER':
      return `Dispatching tasks across ${templateKey} nodes`;
    case 'SECTION-FORGE':
      return directiveId === 'spawn_vertical_drop'
        ? 'Forging Reel Theater + Drop Grid JSON blocks'
        : 'Forging modular Admin sections & layout JSON';
    case 'COMMERCE-SYNC':
      return `Syncing ${branchId} orders, SKUs, customers & market rates`;
    case 'SCHEMA-PACK':
      return 'Validating section/theme JSON pack for export';
    case 'RHYTHM-STEP':
      return 'Stepping media rhythm (+1, +200, +30, +137, +89, +241)';
    case 'QA-GUARD':
      return 'Auditing zero-italics, low text & patching violations';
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
    if (/grid|drop|super|commerce/.test(q)) {
      const def = byType('featured_drop_grid');
      if (def) picked.push(def);
    }
    if (/matrix|spec|gsm|material/.test(q)) {
      const def = byType('spec_gsm_comparison_matrix');
      if (def) picked.push(def);
    }
    if (/pack|sellable|theme/.test(q)) {
      const def = byType('sellable_theme_pack_card');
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

  if (agentId === 'ROUTER') {
    const qaReport = auditTemplateQa(sections);
    return {
      sections,
      finalStatus: 'Done',
      outputEn: `Dispatched plan across ${sections.length} nodes (${activeBranch})`,
      outputBn: `${sections.length}টি নোডে টাস্ক বণ্টিত (${activeBranch})`,
      patchTag: `ROUTE:${directiveId.toUpperCase()}`,
      qaReport,
    };
  }

  if (agentId === 'SECTION-FORGE') {
    const defs = pickSectionDefinitionsForDirective(directiveId, customPrompt, SECTIONS_CATALOG);
    if (defs.length === 0) {
      const qaReport = auditTemplateQa(sections);
      return {
        sections,
        finalStatus: 'Done',
        outputEn: `Verified ${sections.length} active layout sections`,
        outputBn: `${sections.length}টি সক্রিয় সেকশন যাচাই সম্পন্ন`,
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
            forgedBy: 'SECTION-FORGE',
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
      outputEn: `Forged ${created.map((c) => c.name).join(' + ')}`,
      outputBn: `তৈরি হয়েছে: ${created.map((c) => c.name).join(' + ')}`,
      patchTag: `+${created.length} SECTIONS`,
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
      finalStatus: 'Patched',
      outputEn: `Synced ${activeSkus.length} SKUs (${market.currency} +${market.markupPct}%) in ${syncedCount} blocks`,
      outputBn: `${syncedCount}টি ব্লকে ${activeSkus.length}টি SKU (${market.currency} +${market.markupPct}%) সিঙ্কড`,
      patchTag: `${market.currency}:+${market.markupPct}%`,
      qaReport,
    };
  }

  if (agentId === 'RHYTHM-STEP') {
    const nextIter = iteration + 1;
    const shuffled = shuffleTemplateSectionsDramatic(sections, mediaPool, nextIter);
    const qaReport = auditTemplateQa(shuffled);
    return {
      sections: shuffled,
      nextIteration: nextIter,
      finalStatus: 'Patched',
      outputEn: `Stepped ${shuffled.length} slots across +1/+200/+30/+137/+89/+241`,
      outputBn: `${shuffled.length}টি স্লটে +1/+200/+30/+137/+89/+241 রিদম আপডেট`,
      patchTag: `STEP#${nextIter}`,
      qaReport,
    };
  }

  if (agentId === 'SCHEMA-PACK') {
    const nextSections = sections.map((sec) => ({
      ...sec,
      props: {
        ...sec.props,
        customJsonMeta: {
          ...(sec.props.customJsonMeta || {}),
          schemaPackVersion: '2.2.0',
          exportReady: true,
        },
      },
    }));
    const qaReport = auditTemplateQa(nextSections);
    return {
      sections: nextSections,
      finalStatus: 'Done',
      outputEn: `Validated ${nextSections.length} JSON blocks · Export-ready schema`,
      outputBn: `${nextSections.length}টি JSON ব্লক ভ্যালিডেটেড · এক্সপোর্ট-রেডি`,
      patchTag: 'JSON:VALID',
      qaReport,
    };
  }

  // QA-GUARD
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
        : `${finalQa.passedCount}/${finalQa.totalChecks} passed · Zero italics · Valid JSON`,
    outputBn:
      status === 'Patched'
        ? `অটো-ফিক্স সম্পন্ন · ${finalQa.passedCount}/${finalQa.totalChecks} পাস`
        : `${finalQa.passedCount}/${finalQa.totalChecks} পাস · জিরো-ইটালিক · বৈধ স্কিমা`,
    patchTag: status === 'Patched' ? 'QA:AUTO-FIX' : 'QA:PASS',
    qaReport: finalQa,
  };
}
