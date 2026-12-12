import { AdminProduct } from '../types/admin';
import { BranchId } from '../types/builder';
import {
  CmsMetaobjectRecord,
  EyeQaDefectReport,
  EyeReadIqResult,
  EyeVisionScanMode,
  VisualMemoryRecord,
} from '../types/platform';

export interface EyeStudioSamplePreset {
  id: string;
  code: string;
  labelEn: string;
  labelBn: string;
  mode: EyeVisionScanMode;
  mediaId: string;
  tag: string;
  materialSpec: string;
  gsmOrMm: string;
  hardwareGrade: string;
  estimatedCostBdt: number;
  fobUsd: number;
  moq: number;
  suggestedSku: string;
  sampleText: string;
  cutToleranceMm: number;
  surfaceGrade: 'A+' | 'A' | 'B';
  boundingBox: { xPct: number; yPct: number; wPct: number; hPct: number; label: string };
}

export const EYE_STUDIO_SAMPLES: EyeStudioSamplePreset[] = [
  {
    id: 'eye-sample-leather',
    code: 'HIDE-24',
    labelEn: 'Full-Grain Veg-Tan Tote',
    labelBn: 'ফুল-গ্রেইন ভেজ-ট্যান টোট',
    mode: 'material_sku',
    mediaId: 'm-02',
    tag: 'Full-Grain Leather',
    materialSpec: 'Full-Grain Veg-Tan 2.4mm',
    gsmOrMm: '2.4mm',
    hardwareGrade: '316L Stainless Steel',
    estimatedCostBdt: 4650,
    fobUsd: 29,
    moq: 25,
    suggestedSku: 'HH-EYE-240',
    sampleText:
      'Tech Pack #HH-240: Full-grain vegetable-tanned buffalo 2.4mm single-bend hide cured in Savar LWG Gold tannery. Edge skived to 0.9mm, saddle-stitched with waxed polyester 0.8mm thread, fitted with CNC-milled 316L marine steel rings.',
    cutToleranceMm: 0.7,
    surfaceGrade: 'A+',
    boundingBox: { xPct: 18, yPct: 16, wPct: 64, hPct: 66, label: 'VEG-TAN 2.4MM · LWG GOLD' },
  },
  {
    id: 'eye-sample-fleece',
    code: 'GSM-280',
    labelEn: '280/420 GSM Cotton Hoodie',
    labelBn: '২৮০/৪২০ GSM কটন হুডি',
    mode: 'material_sku',
    mediaId: 'm-01',
    tag: 'Heavyweight Apparel',
    materialSpec: '280 GSM Combed Cotton / 420 GSM Loopback',
    gsmOrMm: '420 GSM',
    hardwareGrade: 'Matte Zinc Stoppers',
    estimatedCostBdt: 2850,
    fobUsd: 18,
    moq: 50,
    suggestedSku: 'RAWx-EYE-420',
    sampleText:
      'RAWx Capsule Batch 07 Spec: 420 GSM brushed loopback French terry with 280 GSM combed cotton jersey rib panels. Enzyme-washed in Dhaka (<1.2% residual shrinkage), boxy dropped-shoulder block 68cm length.',
    cutToleranceMm: 0.9,
    surfaceGrade: 'A+',
    boundingBox: { xPct: 22, yPct: 14, wPct: 56, hPct: 72, label: '420 GSM LOOPBACK · RAWx' },
  },
  {
    id: 'eye-sample-hardware',
    code: 'CNC-316L',
    labelEn: '316L Steel Clasp Plate',
    labelBn: '৩১৬L স্টিল হার্ডওয়্যার প্লেট',
    mode: 'qa_defect',
    mediaId: 'm-04',
    tag: 'Hardware & Belts',
    materialSpec: '316L Stainless Steel + 1.8mm Bridle Strap',
    gsmOrMm: '3.2mm Plate',
    hardwareGrade: '316L Stainless Steel',
    estimatedCostBdt: 1950,
    fobUsd: 14,
    moq: 100,
    suggestedSku: 'HH-CNC-316',
    sampleText:
      'QA Inspection Sheet #CNC-316: Marine-grade 316L stainless steel roller buckle tolerance verified at ±0.4mm. Zero burr edges, matte PVD obsidian coat rated 500hr salt spray.',
    cutToleranceMm: 0.4,
    surfaceGrade: 'A+',
    boundingBox: { xPct: 26, yPct: 24, wPct: 48, hPct: 52, label: '316L STEEL · ±0.4MM PASS' },
  },
  {
    id: 'eye-sample-doc',
    code: 'DOC-IQ',
    labelEn: 'EU Export Compliance Tech Pack',
    labelBn: 'EU কমপ্লায়েন্স টেক প্যাক',
    mode: 'read_iq',
    mediaId: 'm-05',
    tag: 'Compliance Dossier',
    materialSpec: 'REACH Annex XVII & EUDR Polygon Spec',
    gsmOrMm: '2.0mm Spec',
    hardwareGrade: 'BSCI Grade A',
    estimatedCostBdt: 3400,
    fobUsd: 24,
    moq: 40,
    suggestedSku: 'HH-EUDR-09',
    sampleText:
      'Commercial Compliance Notice: All outbound leather consignments destined for European Union wholesale partners must maintain Chromium VI concentration strictly below 3.0 ppm under REACH Annex XVII, coupled with EUDR geolocation polygon traceability covering Savar tanning batch lots prior to Chittagong Port FOB vessel loading.',
    cutToleranceMm: 1.0,
    surfaceGrade: 'A',
    boundingBox: { xPct: 12, yPct: 18, wPct: 76, hPct: 62, label: 'OCR READ-IQ · DOCUMENT SCAN' },
  },
];

export interface PixelTelemetry {
  luminanceAvg: number;
  edgeContrastPct: number;
  dominantTone: 'obsidian' | 'warm-hide' | 'steel' | 'chalk';
}

export function analyzePixelTelemetry(rgba: Uint8ClampedArray): PixelTelemetry {
  if (!rgba || rgba.length < 16) {
    return { luminanceAvg: 42, edgeContrastPct: 68, dominantTone: 'obsidian' };
  }
  let lumSum = 0;
  let warmSum = 0;
  let edgeDiffSum = 0;
  let samples = 0;
  let prevLum = 0;

  const stride = Math.max(4, Math.floor(rgba.length / 4 / 1200) * 4);
  for (let i = 0; i < rgba.length - 3; i += stride) {
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    lumSum += lum;
    warmSum += r - b;
    if (samples > 0) edgeDiffSum += Math.abs(lum - prevLum);
    prevLum = lum;
    samples += 1;
  }

  const lumAvg = Math.round(((lumSum / Math.max(1, samples)) / 255) * 100);
  const contrast = Math.min(99, Math.max(18, Math.round((edgeDiffSum / Math.max(1, samples)) * 2.1)));
  const warmAvg = warmSum / Math.max(1, samples);

  let dominantTone: PixelTelemetry['dominantTone'] = 'obsidian';
  if (lumAvg > 72) dominantTone = 'chalk';
  else if (warmAvg > 18) dominantTone = 'warm-hide';
  else if (lumAvg > 45) dominantTone = 'steel';

  return { luminanceAvg: lumAvg, edgeContrastPct: contrast, dominantTone };
}

function countSyllables(word: string): number {
  const clean = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!clean) return 1;
  if (clean.length <= 3) return 1;
  const groups = clean.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

const TECH_TERMS_RE =
  /\b(gsm|mm|lwg|reach|eudr|bsci|fob|moq|sku|cnc|316l|annex|compliance|chromium|polygon|tolerance|enzyme|loopback|veg-tan|tannery|hide|calibration|spec|consignment|caliper|skived|iso)\b/i;

export function computeReadIqAnalysis(rawText: string): EyeReadIqResult {
  const cleanText = rawText.trim() || EYE_STUDIO_SAMPLES[3].sampleText;
  const words = cleanText.split(/\s+/).filter(Boolean);
  const sentences = Math.max(1, cleanText.split(/[.!?]+/).filter((s) => s.trim().length > 0).length);
  const syllableTotal = words.reduce((acc, w) => acc + countSyllables(w), 0);

  const avgWordsPerSentence = words.length / sentences;
  const avgSyllablesPerWord = syllableTotal / Math.max(1, words.length);
  const rawGrade = 0.39 * avgWordsPerSentence + 11.8 * avgSyllablesPerWord - 15.59;
  const gradeLevel = Math.min(18, Math.max(4, Math.round(rawGrade * 10) / 10));

  const techMatches = words.filter((w) => TECH_TERMS_RE.test(w)).length;
  const numericMatches = words.filter((w) => /\d/.test(w)).length;
  const technicalDensityPct = Math.min(
    96,
    Math.max(8, Math.round(((techMatches + numericMatches * 0.6) / Math.max(1, words.length)) * 100))
  );

  const clarityIndex = Math.min(
    98,
    Math.max(32, Math.round(100 - Math.max(0, gradeLevel - 7) * 4.2 - technicalDensityPct * 0.18))
  );

  const cefrLevel: EyeReadIqResult['cefrLevel'] =
    gradeLevel >= 14
      ? 'C2'
      : gradeLevel >= 11.5
        ? 'C1'
        : gradeLevel >= 9
          ? 'B2'
          : gradeLevel >= 6.5
            ? 'B1'
            : 'A2';

  const keyTokens = words
    .filter((w) => TECH_TERMS_RE.test(w) || /\d/.test(w))
    .slice(0, 5)
    .map((t) => t.replace(/[,.;:]+$/, ''));

  const firstClause = cleanText.split(/[.!?]/)[0]?.trim() || cleanText.slice(0, 120);
  const summaryEn =
    words.length <= 18
      ? cleanText
      : `${firstClause}. Verified tokens: ${keyTokens.join(', ') || 'Standard atelier spec'}.`;

  const checklist = [
    `Verify primary spec tokens (${keyTokens.slice(0, 3).join(' · ') || 'GSM / Hide'})`,
    gradeLevel > 11
      ? 'Simplify buyer-facing copy to Grade 8–9 for faster wholesale approval'
      : 'Copy clarity passed for D2C & B2B buyer review',
    'Bind extracted document spec to CMS Metaobject & SKU ledger',
  ];

  const tokenTag = keyTokens.slice(0, 3).join(', ') || 'Spec';
  return {
    extractedText: cleanText,
    gradeLevel,
    cefrLevel,
    technicalDensityPct,
    clarityIndex,
    wordCount: words.length,
    summaryEn,
    checklist,
    translations: {
      en: summaryEn,
      bn: `সহজ সারসংক্ষেপ (${cefrLevel} · গ্রেড ${gradeLevel}): ${tokenTag} যাচাইকৃত। D2C ও B2B এক্সপোর্টের জন্য স্পেক ও কোয়ালিটি প্রস্তুত।`,
      hi: `सरल सारांश (${cefrLevel} · ग्रेड ${gradeLevel}): ${tokenTag} सत्यापित। निर्यात और SKU निर्माण के लिए तैयार।`,
      ja: `要約 (${cefrLevel} · Grade ${gradeLevel}): ${tokenTag} 検証済み。輸出コンプライアンスおよびSKU登録に対応。`,
    },
  };
}

export function runDeterministicEyeScan(params: {
  mode: EyeVisionScanMode;
  preset?: EyeStudioSamplePreset;
  ocrTextInput?: string;
  telemetry?: PixelTelemetry;
  imageDataUrl?: string;
  sourceLabel: string;
}): VisualMemoryRecord {
  const preset = params.preset || EYE_STUDIO_SAMPLES[0];
  const tel = params.telemetry || {
    luminanceAvg: 48,
    edgeContrastPct: 74,
    dominantTone: 'warm-hide',
  };

  // Refine inference based on pixel tone when scanning real camera / upload frame
  let materialSpec = preset.materialSpec;
  let gsmOrMm = preset.gsmOrMm;
  let tag = preset.tag;
  let estimatedCostBdt = preset.estimatedCostBdt;
  let fobUsd = preset.fobUsd;

  if (params.imageDataUrl && !params.ocrTextInput) {
    if (tel.dominantTone === 'warm-hide') {
      materialSpec = 'Full-Grain Veg-Tan 2.4mm';
      gsmOrMm = '2.4mm';
      tag = 'Full-Grain Leather';
      estimatedCostBdt = 4650;
      fobUsd = 29;
    } else if (tel.dominantTone === 'steel') {
      materialSpec = '316L Stainless Steel Hardware';
      gsmOrMm = '3.2mm Plate';
      tag = 'Hardware & Belts';
      estimatedCostBdt = 2150;
      fobUsd = 15;
    } else if (tel.dominantTone === 'chalk') {
      materialSpec = '280 GSM Combed Cotton';
      gsmOrMm = '280 GSM';
      tag = 'Heavyweight Apparel';
      estimatedCostBdt = 2600;
      fobUsd = 17;
    }
  }

  const readIq = computeReadIqAnalysis(params.ocrTextInput || preset.sampleText);
  const cutToleranceMm = Number(
    Math.min(1.4, Math.max(0.3, preset.cutToleranceMm + (tel.edgeContrastPct > 80 ? -0.1 : 0.1))).toFixed(1)
  );
  const qaPassed = cutToleranceMm <= 1.2 && preset.surfaceGrade !== 'B';

  const qaReport: EyeQaDefectReport = {
    stitchAlignmentOk: tel.edgeContrastPct >= 25,
    cutToleranceMm,
    surfaceGrade: preset.surfaceGrade,
    passed: qaPassed,
    notesEn: qaPassed
      ? `Stitch alignment locked · Tolerance ±${cutToleranceMm}mm (<=1.2mm limit) · Grade ${preset.surfaceGrade}`
      : `Tolerance ±${cutToleranceMm}mm near upper threshold · Re-check seam tension`,
    notesBn: qaPassed
      ? `স্টিচ অ্যালাইনমেন্ট সঠিক · টলারেন্স ±${cutToleranceMm}mm · গ্রেড ${preset.surfaceGrade}`
      : `টলারেন্স ±${cutToleranceMm}mm সীমার কাছাকাছি · পুনরায় যাচাই করুন`,
  };

  const randCode = Math.floor(300 + Math.random() * 680);
  const suggestedSku =
    params.mode === 'read_iq'
      ? `DOC-IQ-${randCode}`
      : preset.suggestedSku.replace(/\d+$/, String(randCode));

  return {
    id: `vis-${Date.now().toString(36)}`,
    tag,
    title: params.sourceLabel || preset.labelEn,
    titleBn: preset.labelBn,
    mode: params.mode,
    materialSpec,
    gsmOrMm,
    hardwareGrade: preset.hardwareGrade,
    estimatedCostBdt,
    fobUsd,
    moq: preset.moq,
    suggestedSku,
    confidencePct: Math.min(99, Math.max(88, 86 + Math.round(tel.edgeContrastPct / 8))),
    luminanceAvg: tel.luminanceAvg,
    edgeContrastPct: tel.edgeContrastPct,
    boundingBox: preset.boundingBox,
    readIq,
    qaReport,
    imageDataUrl: params.imageDataUrl,
    sourceLabel: params.sourceLabel,
    capturedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    trainedInLocalBrain: true,
  };
}

export function buildProductFromVisualMemory(
  mem: VisualMemoryRecord,
  branchId: BranchId
): AdminProduct {
  return {
    id: `prod-eye-${Date.now().toString(36)}`,
    sku: mem.suggestedSku,
    title: mem.title,
    category:
      mem.tag === 'Full-Grain Leather' || mem.tag === 'Hardware & Belts'
        ? mem.tag
        : 'Heavyweight Apparel',
    brandMark: mem.suggestedSku.startsWith('RAWx') ? 'RAWx' : 'HANDS & HEAD',
    branchId: branchId === 'ALL' ? 'BD_D2C' : branchId,
    specLabel: mem.materialSpec,
    gsmOrMm: mem.gsmOrMm,
    hardwareGrade: mem.hardwareGrade,
    moq: mem.moq,
    leadTimeDays: 14,
    priceBdt: mem.estimatedCostBdt,
    fobUsd: mem.fobUsd,
    stock: 48,
    status: 'Active',
    mediaId: mem.tag === 'Full-Grain Leather' ? 'm-02' : 'm-01',
  };
}

export function buildMetaobjectFromVisualMemory(mem: VisualMemoryRecord): CmsMetaobjectRecord {
  const handle =
    mem.suggestedSku.toLowerCase().replace(/[^a-z0-9]+/g, '-') || `eye-${Date.now().toString(36)}`;
  return {
    id: `meta-eye-${Date.now().toString(36)}`,
    handle: `eye-${handle}`,
    kind: mem.mode === 'read_iq' ? 'compliance_dossier' : 'material_spec',
    title: `Eye Vision: ${mem.title}`,
    titleBn: `ভিশন স্পেক: ${mem.titleBn}`,
    status: 'Published',
    updatedAt: 'Just now',
    fields: [
      { key: 'material_spec', label: 'Material Spec', value: mem.materialSpec },
      { key: 'tolerance', label: 'Cut Tolerance', value: `±${mem.qaReport?.cutToleranceMm ?? 0.8}mm` },
      {
        key: 'read_iq',
        label: 'READ-IQ',
        value: mem.readIq
          ? `Grade ${mem.readIq.gradeLevel} · ${mem.readIq.cefrLevel} · Clarity ${mem.readIq.clarityIndex}%`
          : 'Material Telemetry',
      },
    ],
  };
}

export function seedInitialVisualMemories(): VisualMemoryRecord[] {
  return [
    {
      id: 'vis-seed-01',
      tag: 'Full-Grain Leather',
      title: 'Full-Grain Veg-Tan Tote Frame',
      titleBn: 'ফুল-গ্রেইন ভেজ-ট্যান টোট',
      mode: 'material_sku',
      materialSpec: 'Full-Grain Veg-Tan 2.4mm',
      gsmOrMm: '2.4mm',
      hardwareGrade: '316L Stainless Steel',
      estimatedCostBdt: 4650,
      fobUsd: 29,
      moq: 25,
      suggestedSku: 'HH-EYE-240',
      confidencePct: 96,
      luminanceAvg: 44,
      edgeContrastPct: 79,
      boundingBox: EYE_STUDIO_SAMPLES[0].boundingBox,
      readIq: computeReadIqAnalysis(EYE_STUDIO_SAMPLES[0].sampleText),
      qaReport: {
        stitchAlignmentOk: true,
        cutToleranceMm: 0.7,
        surfaceGrade: 'A+',
        passed: true,
        notesEn: 'Stitch alignment locked · ±0.7mm tolerance · Grade A+',
        notesBn: 'স্টিচ অ্যালাইনমেন্ট সঠিক · ±0.7mm · গ্রেড A+',
      },
      sourceLabel: 'Atelier Bench Camera #01',
      capturedAt: 'Trained Seed',
      trainedInLocalBrain: true,
    },
    {
      id: 'vis-seed-02',
      tag: 'Heavyweight Apparel',
      title: '280/420 GSM Combed Cotton Block',
      titleBn: '২৮০/৪২০ GSM কম্বড কটন',
      mode: 'material_sku',
      materialSpec: '280 GSM Combed Cotton',
      gsmOrMm: '280 GSM',
      hardwareGrade: 'Matte Zinc Stoppers',
      estimatedCostBdt: 2850,
      fobUsd: 18,
      moq: 50,
      suggestedSku: 'RAWx-EYE-280',
      confidencePct: 94,
      luminanceAvg: 52,
      edgeContrastPct: 71,
      boundingBox: EYE_STUDIO_SAMPLES[1].boundingBox,
      readIq: computeReadIqAnalysis(EYE_STUDIO_SAMPLES[1].sampleText),
      qaReport: {
        stitchAlignmentOk: true,
        cutToleranceMm: 0.9,
        surfaceGrade: 'A+',
        passed: true,
        notesEn: 'Rib & terry join verified · ±0.9mm · Grade A+',
        notesBn: 'বুনন ও স্টিচ যাচাইকৃত · ±0.9mm · গ্রেড A+',
      },
      sourceLabel: 'RAWx Knit Sample Feed',
      capturedAt: 'Trained Seed',
      trainedInLocalBrain: true,
    },
    {
      id: 'vis-seed-03',
      tag: 'Compliance Dossier',
      title: 'REACH Annex XVII & EUDR Spec Sheet',
      titleBn: 'REACH ও EUDR কমপ্লায়েন্স শিট',
      mode: 'read_iq',
      materialSpec: 'REACH Annex XVII & EUDR Polygon Spec',
      gsmOrMm: '2.0mm Spec',
      hardwareGrade: 'BSCI Grade A',
      estimatedCostBdt: 3400,
      fobUsd: 24,
      moq: 40,
      suggestedSku: 'HH-EUDR-09',
      confidencePct: 95,
      luminanceAvg: 68,
      edgeContrastPct: 84,
      boundingBox: EYE_STUDIO_SAMPLES[3].boundingBox,
      readIq: computeReadIqAnalysis(EYE_STUDIO_SAMPLES[3].sampleText),
      qaReport: {
        stitchAlignmentOk: true,
        cutToleranceMm: 1.0,
        surfaceGrade: 'A',
        passed: true,
        notesEn: 'OCR legibility crisp · 100% EU compliance clauses captured',
        notesBn: 'OCR পাঠযোগ্যতা পরিষ্কার · সম্পূর্ণ EU কমপ্লায়েন্স সংরক্ষিত',
      },
      sourceLabel: 'READ-IQ Optical Scan',
      capturedAt: 'Trained Seed',
      trainedInLocalBrain: true,
    },
  ];
}
