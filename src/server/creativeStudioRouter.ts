import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { assertTenantAccess, createCreativeAssetRecord } from '../db/commerceService.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { emitServerSyncDelta } from './syncEventBus.ts';

export const creativeStudioRouter = express.Router();

const GENERATED_CREATIVE_DIR = path.resolve(process.cwd(), 'public', 'generated-creative');
const SAFE_FILENAME_RE = /^[a-zA-Z0-9._-]+\.(svg|png|jpg|jpeg|webp|wav)$/;

const apiKey = process.env['GEMINI_API_KEY'];

const ai = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// Speech/TTS models require apiVersion: "v1beta"
const audioAi = apiKey
  ? new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const generateCreativeSchema = z.object({
  sku: z.string().max(120).optional(),
  skuTitle: z.string().max(240).optional(),
  skuSpecs: z.string().max(600).optional(),
  brandLine: z.enum(['HANDS & HEAD', 'RAWx', 'Arutemika']).default('HANDS & HEAD'),
  arutemikaIsolated: z.boolean().default(false),
  assetKind: z.enum(['packshot', 'cutout_png', 'lookbook', 'campaign_banner', 'audio_clip', 'video_clip']),
  prompt: z.string().min(2).max(2000),
  aspectRatio: z.enum(['1:1', '16:9', '9:16', '3:4', '4:3']).default('1:1'),
  transparentBg: z.boolean().optional(),
  referenceImageDataUrl: z.string().max(600000).optional(),
});

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function stripRawxFromArutemika(text: string): string {
  return text.replace(/rawx/gi, 'Arutemika Atelier').replace(/raw-x/gi, 'Arutemika Atelier');
}

function resolveDimensions(aspectRatio: string): { w: number; h: number } {
  switch (aspectRatio) {
    case '16:9':
      return { w: 1280, h: 720 };
    case '9:16':
      return { w: 720, h: 1280 };
    case '3:4':
      return { w: 900, h: 1200 };
    case '4:3':
      return { w: 1200, h: 900 };
    default:
      return { w: 1080, h: 1080 };
  }
}

function buildCreativePosterSvg(params: {
  assetKind: string;
  aspectRatio: string;
  transparentBg: boolean;
  isArutemika: boolean;
  brandLabel: string;
  sku: string;
  titleEn: string;
  titleBn: string;
  copyEn: string;
  copyBn: string;
  accentHex: string;
  specBadge: string;
  referenceImageDataUrl?: string;
}): string {
  const { w, h } = resolveDimensions(params.aspectRatio);
  const bgLayer = params.transparentBg
    ? ''
    : `
  <defs>
    <linearGradient id="hhBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#06060b"/>
      <stop offset="55%" stop-color="#0c0d16"/>
      <stop offset="100%" stop-color="#14101a"/>
    </linearGradient>
    <linearGradient id="accentGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${escapeXml(params.accentHex)}"/>
      <stop offset="100%" stop-color="#facc15"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#hhBg)"/>
  <g opacity="0.14" stroke="#ffffff" stroke-width="1">
    <line x1="0" y1="${Math.round(h * 0.18)}" x2="${w}" y2="${Math.round(h * 0.18)}"/>
    <line x1="0" y1="${Math.round(h * 0.84)}" x2="${w}" y2="${Math.round(h * 0.84)}"/>
    <line x1="${Math.round(w * 0.08)}" y1="0" x2="${Math.round(w * 0.08)}" y2="${h}"/>
    <line x1="${Math.round(w * 0.92)}" y1="0" x2="${Math.round(w * 0.92)}" y2="${h}"/>
  </g>`;

  const safeRefImg =
    params.referenceImageDataUrl && /^data:image\/(png|jpeg|jpg|webp);base64,[a-zA-Z0-9+/=]+$/i.test(params.referenceImageDataUrl)
      ? `<image href="${params.referenceImageDataUrl}" x="${Math.round(w * 0.16)}" y="${Math.round(h * 0.23)}" width="${Math.round(w * 0.68)}" height="${Math.round(h * 0.48)}" preserveAspectRatio="xMidYMid meet"/>`
      : `
  <g transform="translate(${Math.round(w * 0.18)}, ${Math.round(h * 0.24)})">
    <rect x="0" y="0" width="${Math.round(w * 0.64)}" height="${Math.round(h * 0.44)}" rx="18" fill="${params.transparentBg ? 'rgba(12,12,18,0.88)' : '#09090f'}" stroke="${escapeXml(params.accentHex)}" stroke-width="2.5"/>
    <rect x="${Math.round(w * 0.06)}" y="${Math.round(h * 0.06)}" width="${Math.round(w * 0.52)}" height="${Math.round(h * 0.32)}" rx="12" fill="none" stroke="#ffffff" stroke-opacity="0.22" stroke-dasharray="10 8"/>
    <text x="${Math.round(w * 0.32)}" y="${Math.round(h * 0.2)}" text-anchor="middle" fill="#ffffff" font-family="ui-monospace, monospace" font-size="${Math.round(w * 0.032)}" font-weight="700" letter-spacing="4">${escapeXml(params.sku)}</text>
    <text x="${Math.round(w * 0.32)}" y="${Math.round(h * 0.27)}" text-anchor="middle" fill="#facc15" font-family="ui-monospace, monospace" font-size="${Math.round(w * 0.022)}" font-weight="600">${escapeXml(params.specBadge)}</text>
  </g>`;

  const footerText = params.isArutemika
    ? 'ARUTEMIKA.COM · INDEPENDENT REAL LEATHER EXPORTER · TECH BY HANDS & HEAD'
    : 'HANDS & HEAD × RAWx · DHAKA ATELIER · EXPORT & D2C STUDIO';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  ${bgLayer}
  <text x="${Math.round(w * 0.08)}" y="${Math.round(h * 0.1)}" fill="${escapeXml(params.accentHex)}" font-family="ui-monospace, monospace" font-size="${Math.round(w * 0.022)}" font-weight="700" letter-spacing="3">${escapeXml(params.brandLabel.toUpperCase())} · ${escapeXml(params.assetKind.toUpperCase())}</text>
  <text x="${Math.round(w * 0.92)}" y="${Math.round(h * 0.1)}" text-anchor="end" fill="#10b981" font-family="ui-monospace, monospace" font-size="${Math.round(w * 0.02)}">${escapeXml(params.sku)}</text>
  <text x="${Math.round(w * 0.08)}" y="${Math.round(h * 0.155)}" fill="${params.transparentBg ? '#111118' : '#ffffff'}" font-family="system-ui, -apple-system, sans-serif" font-size="${Math.round(w * 0.04)}" font-weight="800">${escapeXml(params.titleEn.slice(0, 44))}</text>
  ${safeRefImg}
  <text x="${Math.round(w * 0.08)}" y="${Math.round(h * 0.76)}" fill="${params.transparentBg ? '#111118' : '#f4f4f5'}" font-family="system-ui, -apple-system, sans-serif" font-size="${Math.round(w * 0.028)}" font-weight="700">${escapeXml(params.titleBn.slice(0, 56))}</text>
  <text x="${Math.round(w * 0.08)}" y="${Math.round(h * 0.81)}" fill="${params.transparentBg ? '#27272a' : '#a1a1aa'}" font-family="system-ui, -apple-system, sans-serif" font-size="${Math.round(w * 0.02)}">${escapeXml(params.copyEn.slice(0, 82))}</text>
  <text x="${Math.round(w * 0.08)}" y="${Math.round(h * 0.865)}" fill="${params.transparentBg ? '#18181b' : '#facc15'}" font-family="system-ui, -apple-system, sans-serif" font-size="${Math.round(w * 0.019)}">${escapeXml(params.copyBn.slice(0, 82))}</text>
  <text x="${Math.round(w * 0.08)}" y="${Math.round(h * 0.93)}" fill="#71717a" font-family="ui-monospace, monospace" font-size="${Math.round(w * 0.016)}" letter-spacing="2">${escapeXml(footerText)}</text>
</svg>`;
}

function saveGeneratedFile(filename: string, contents: Buffer | string): string {
  if (!SAFE_FILENAME_RE.test(filename)) {
    throw new Error('Invalid creative filename');
  }
  fs.mkdirSync(GENERATED_CREATIVE_DIR, { recursive: true });
  const target = path.resolve(GENERATED_CREATIVE_DIR, filename);
  if (!target.startsWith(GENERATED_CREATIVE_DIR + path.sep)) {
    throw new Error('Forbidden path');
  }
  fs.writeFileSync(target, contents);
  return `/generated-creative/${filename}`;
}

creativeStudioRouter.get('/media/:filename', (req, res) => {
  const filename = String(req.params.filename || '').trim();
  if (!SAFE_FILENAME_RE.test(filename)) {
    return res.status(400).json({ ok: false, error: 'Invalid filename' });
  }
  const target = path.resolve(GENERATED_CREATIVE_DIR, filename);
  if (!target.startsWith(GENERATED_CREATIVE_DIR + path.sep) || !fs.existsSync(target)) {
    return res.status(404).json({ ok: false, error: 'Asset file not found' });
  }
  return res.sendFile(target);
});

creativeStudioRouter.post('/generate', requireAuth, async (req: AuthRequest, res) => {
  try {
    const tenantId = req.tenantId || 'hh-flagship';
    await assertTenantAccess(tenantId, req.user!.uid, req.user!.email ?? '');

    const parsed = generateCreativeSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: 'Invalid creative prompt payload', details: parsed.error.flatten() });
    }

    const input = parsed.data;
    const isArutemika =
      input.arutemikaIsolated ||
      input.brandLine === 'Arutemika' ||
      String(input.sku || '').toUpperCase().startsWith('ARU');

    const effectiveBrand: 'HANDS & HEAD' | 'RAWx' | 'Arutemika' = isArutemika
      ? 'Arutemika'
      : input.brandLine;

    const cleanPrompt = isArutemika ? stripRawxFromArutemika(input.prompt) : input.prompt;
    const sku = (input.sku || (isArutemika ? 'ARU-MOLD-01' : 'HH-ATELIER-01')).trim();
    const skuTitle = input.skuTitle || (isArutemika ? 'Arutemika Real Leather Piece' : 'HANDS & HEAD Atelier Piece');

    if (!ai) {
      return res.status(503).json({ ok: false, error: 'GEMINI_API_KEY is not configured in server secrets.' });
    }

    // Generate structured bilingual creative brief & art direction via standard gemini-4-hydrogen
    const briefInteraction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: `Create a bilingual English + Bangla luxury merchandising creative spec for:
Brand: ${effectiveBrand}${isArutemika ? ' (STRICT ISOLATION: Never mention RAWx. Tagline must say Independent Real Leather Exporter — Tech by HANDS & HEAD)' : ''}
SKU: ${sku} — ${skuTitle}
Technical Specs: ${input.skuSpecs || 'Full-grain leather / 280-420 GSM architectural cut'}
Asset Type: ${input.assetKind}
Operator Prompt: ${cleanPrompt}
Return crisp JSON with keys: titleEn, titleBn, copyEn, copyBn, voiceScript, specBadge.`,
      system_instruction:
        'You are the Creative Director for HANDS & HEAD Dhaka Atelier. Produce crisp, zero-cliche English and natural Bangla commercial copy matching the schema.',
      response_format: {
        type: 'object',
        properties: {
          titleEn: { type: 'string' },
          titleBn: { type: 'string' },
          copyEn: { type: 'string' },
          copyBn: { type: 'string' },
          voiceScript: { type: 'string' },
          specBadge: { type: 'string' },
        },
        required: ['titleEn', 'titleBn', 'copyEn', 'copyBn', 'voiceScript', 'specBadge'],
      } as unknown as Record<string, unknown>,
    });

    let spec = {
      titleEn: `${skuTitle}`,
      titleBn: `${skuTitle} · ঢাকা অ্যাটিলিয়ার`,
      copyEn: `${effectiveBrand} crafted in Dhaka with REACH & LWG export-grade materials.`,
      copyBn: `${effectiveBrand} — ঢাকার কারখানায় তৈরি প্রিমিয়াম এক্সপোর্ট গ্রেড সংগ্রহ।`,
      voiceScript: `Introducing ${skuTitle} by ${effectiveBrand}. Handcrafted in Dhaka for global delivery.`,
      specBadge: input.skuSpecs || 'FULL-GRAIN · DHAKA ATELIER',
    };

    try {
      const rawJson = briefInteraction.output_text || '{}';
      const parsedSpec = JSON.parse(rawJson.replace(/^```json\s*|\s*```$/g, '').trim()) as Partial<typeof spec>;
      spec = {
        titleEn: parsedSpec.titleEn || spec.titleEn,
        titleBn: parsedSpec.titleBn || spec.titleBn,
        copyEn: parsedSpec.copyEn || spec.copyEn,
        copyBn: parsedSpec.copyBn || spec.copyBn,
        voiceScript: parsedSpec.voiceScript || spec.voiceScript,
        specBadge: parsedSpec.specBadge || spec.specBadge,
      };
    } catch {
      // keep safe structured fallback from brief
    }

    if (isArutemika) {
      spec.titleEn = stripRawxFromArutemika(spec.titleEn);
      spec.titleBn = stripRawxFromArutemika(spec.titleBn);
      spec.copyEn = stripRawxFromArutemika(spec.copyEn);
      spec.copyBn = stripRawxFromArutemika(spec.copyBn);
      spec.voiceScript = stripRawxFromArutemika(spec.voiceScript);
    }

    const fileBase = `crt_${Date.now().toString(36)}_${randomUUID().slice(0, 6)}`;
    let mediaUrl = '';
    let mimeType = 'image/svg+xml';
    let modelUsed = 'gemini-4-hydrogen';

    if ((input.assetKind === 'audio_clip' || input.assetKind === 'video_clip') && audioAi) {
      // Standard free-tier TTS synthesis via gemini-3.8-flash-lite-tts on v1beta -> outputs complete WAV file
      const ttsRes = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: spec.voiceScript,
            annotations: [
              {
                type: 'speech_metadata',
                style: 'Confident, luxury fashion and leather brand announcer',
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [{ language: 'en-US', voice: isArutemika ? 'Kore' : 'Zephyr' }],
        },
      });
      const audio = ttsRes.output_audio;
      if (!audio?.data) {
        return res.status(502).json({ ok: false, error: 'TTS model returned no audio data.' });
      }
      mediaUrl = saveGeneratedFile(`${fileBase}.wav`, Buffer.from(audio.data, 'base64'));
      mimeType = 'audio/wav';
      modelUsed = input.assetKind === 'video_clip' ? 'gemini-4-hydrogen + gemini-3.8-flash-lite-tts' : 'gemini-3.8-flash-lite-tts';
    } else {
      const svgContent = buildCreativePosterSvg({
        assetKind: input.assetKind,
        aspectRatio: input.aspectRatio,
        transparentBg: input.assetKind === 'cutout_png' || Boolean(input.transparentBg),
        isArutemika,
        brandLabel: effectiveBrand,
        sku,
        titleEn: spec.titleEn,
        titleBn: spec.titleBn,
        copyEn: spec.copyEn,
        copyBn: spec.copyBn,
        accentHex: isArutemika ? '#10b981' : effectiveBrand === 'RAWx' ? '#e11d48' : '#facc15',
        specBadge: spec.specBadge,
        referenceImageDataUrl: input.referenceImageDataUrl,
      });
      mediaUrl = saveGeneratedFile(`${fileBase}.svg`, svgContent);
      mimeType = 'image/svg+xml';
      modelUsed = 'gemini-4-hydrogen';
    }

    const asset = await createCreativeAssetRecord({
      tenantId,
      sku,
      brandLine: effectiveBrand,
      arutemikaIsolated: isArutemika,
      assetKind: input.assetKind,
      modelUsed,
      titleEn: spec.titleEn.slice(0, 200),
      titleBn: spec.titleBn.slice(0, 200),
      copyEn: spec.copyEn.slice(0, 500),
      copyBn: spec.copyBn.slice(0, 500),
      mediaUrl,
      mimeType,
      aspectRatio: input.aspectRatio,
    });

    emitServerSyncDelta({
      tenantId,
      entityType: 'creative',
      entityId: asset.id,
      operation: `creative:${input.assetKind}`,
      sourceTier: 'ai',
      actorEmail: req.user!.email || undefined,
      payload: { sku, brandLine: effectiveBrand, mediaUrl },
    });

    return res.status(201).json({ ok: true, asset });
  } catch (err) {
    console.error('[CreativeStudio] Error:', err);
    return res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Creative generation failed',
    });
  }
});
