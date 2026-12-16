import express from 'express';
import { randomUUID } from 'node:crypto';
import { GoogleGenAI, Type, type Content, type FunctionDeclaration, type Part } from '@google/genai';
import {
  dispatchCourierBooking,
  quoteCourierRates,
  type CourierProviderId,
} from './paymentCourierAdapters.ts';

export const hybridSwarmRouter = express.Router();

const SWARM_MODEL = 'gemini-4-hydrogen';
const MAX_AGENT_TURNS = 4;
const SESSION_TTL_MS = 10 * 60 * 1000;

interface PendingToolMeta {
  id: string;
  name: string;
  args: Record<string, unknown>;
}

interface SwarmTurnSession {
  id: string;
  createdAt: number;
  turn: number;
  contents: Content[];
  systemInstruction: string;
  pendingTools: PendingToolMeta[];
  pendingServerResponses?: Part[];
}

const activeSessions = new Map<string, SwarmTurnSession>();

function pruneExpiredSessions() {
  const now = Date.now();
  for (const [key, sess] of activeSessions.entries()) {
    if (now - sess.createdAt > SESSION_TTL_MS) {
      activeSessions.delete(key);
    }
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function writeSseEvent(res: express.Response, event: string, data: unknown) {
  if (res.writableEnded) return;
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

function extractReadableSwarmError(err: unknown, fallback: string): string {
  if (err === null || err === undefined) return fallback;
  if (typeof err === 'string') {
    const trimmed = err.trim();
    if (!trimmed || trimmed === '[object Object]') return fallback;
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        const parsed = JSON.parse(trimmed) as Record<string, unknown>;
        return extractReadableSwarmError(parsed, fallback);
      } catch {
        return trimmed;
      }
    }
    return trimmed;
  }
  if (err instanceof Error) {
    return extractReadableSwarmError(err.message, fallback);
  }
  if (typeof err === 'object') {
    const rec = err as Record<string, unknown>;
    for (const key of ['message', 'error', 'detail', 'details', 'statusText']) {
      if (rec[key] !== undefined && rec[key] !== null) {
        const inner = extractReadableSwarmError(rec[key], '');
        if (inner) return inner;
      }
    }
    try {
      const s = JSON.stringify(err);
      if (s && s !== '{}') return s.slice(0, 240);
    } catch {
      return fallback;
    }
  }
  return fallback;
}

function mapToolToAgent(toolName: string): string {
  switch (toolName) {
    case 'search_vault_catalog':
    case 'create_or_update_product':
    case 'adjust_branch_stock':
    case 'query_orders':
    case 'create_draft_order':
    case 'update_order_status':
    case 'quote_courier_rates':
    case 'dispatch_courier_shipment':
      return 'COMMERCE-SYNC';
    case 'search_suppliers':
    case 'create_supplier_rfq':
      return 'ORCHESTRATOR';
    case 'upsert_theme_section':
      return 'SECTION-ARCHITECT';
    case 'upsert_cms_metaobject_or_discount':
      return 'CMS-METAOBJECT';
    default:
      return 'ORCHESTRATOR';
  }
}

const SWARM_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'search_vault_catalog',
    description: 'Search live Hands & Head and RAWx products by SKU, title, material, GSM, or branch.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'SKU, title, fabric GSM, or material keyword' },
        branchId: { type: Type.STRING, description: 'ALL, BD_D2C, EU_WHOLESALE, or JP_EXPORT' },
        lowStockOnly: { type: Type.BOOLEAN, description: 'Set true to filter products with stock <= 20' },
      },
    },
  },
  {
    name: 'create_or_update_product',
    description:
      'Create a new catalog product or update an existing SKU with dual EN/BN positioning, GSM/hide spec, BDT/USD pricing, and initial stock.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        sku: { type: Type.STRING, description: 'Unique SKU code such as RAWx-EID-401 or HH-LTH-88' },
        title: { type: Type.STRING, description: 'Product title in concise English' },
        titleBn: { type: Type.STRING, description: 'Optional Bangla product subtitle/title' },
        category: { type: Type.STRING, description: 'Category such as Heavyweight Apparel or Full-Grain Leather' },
        brandMark: { type: Type.STRING, description: 'HANDS & HEAD, RAWx, or HANDFILM' },
        branchId: { type: Type.STRING, description: 'BD_D2C, EU_WHOLESALE, or JP_EXPORT' },
        specLabel: { type: Type.STRING, description: 'Technical material spec e.g. 420 GSM Loopback or 2.2mm Veg-Tan' },
        gsmOrMm: { type: Type.STRING, description: 'Compact GSM or thickness e.g. 420 GSM or 2.2mm' },
        hardwareGrade: { type: Type.STRING, description: 'e.g. 316L Stainless Steel or Solid Brushed Brass' },
        moq: { type: Type.NUMBER, description: 'Minimum order quantity' },
        priceBdt: { type: Type.NUMBER, description: 'Retail price in BDT' },
        fobUsd: { type: Type.NUMBER, description: 'Wholesale FOB price in USD' },
        stock: { type: Type.NUMBER, description: 'Total stock quantity' },
      },
      required: ['sku', 'title', 'priceBdt'],
    },
  },
  {
    name: 'adjust_branch_stock',
    description: 'Adjust stock quantity for a specific product SKU in a branch warehouse (BD_D2C, EU_WHOLESALE, JP_EXPORT).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        skuOrId: { type: Type.STRING, description: 'Product SKU or product ID' },
        branchId: { type: Type.STRING, description: 'BD_D2C, EU_WHOLESALE, or JP_EXPORT' },
        delta: { type: Type.NUMBER, description: 'Positive or negative integer stock change' },
        reason: { type: Type.STRING, description: 'Audit reason for stock movement' },
      },
      required: ['skuOrId', 'branchId', 'delta'],
    },
  },
  {
    name: 'query_orders',
    description: 'Query live orders in the vault by status, payment status, customer, or destination.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'Order number, customer name, SKU, or destination city' },
        status: { type: Type.STRING, description: 'Filter status e.g. open, Paid, Pending, fulfilled, unfulfilled' },
        limit: { type: Type.NUMBER, description: 'Maximum rows to return (default 8)' },
      },
    },
  },
  {
    name: 'create_draft_order',
    description: 'Create a real order in the store vault and cascade stock and customer LTV updates.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customerName: { type: Type.STRING, description: 'Customer or buyer full name' },
        customerPhone: { type: Type.STRING, description: 'Phone number if provided' },
        sku: { type: Type.STRING, description: 'Product SKU code' },
        productTitle: { type: Type.STRING, description: 'Product title' },
        qty: { type: Type.NUMBER, description: 'Order quantity' },
        unitPriceBdt: { type: Type.NUMBER, description: 'Unit price in BDT' },
        branchId: { type: Type.STRING, description: 'BD_D2C, EU_WHOLESALE, or JP_EXPORT' },
        destination: { type: Type.STRING, description: 'Delivery city/address' },
        paymentMethod: { type: Type.STRING, description: 'bKash, Nagad, SSLCommerz, COD, or Bank Wire' },
        status: { type: Type.STRING, description: 'Pending or Paid' },
      },
      required: ['customerName', 'sku', 'qty'],
    },
  },
  {
    name: 'update_order_status',
    description: 'Update order status or fulfillment status for an existing order ID or order number.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        orderIdOrNumber: { type: Type.STRING, description: 'Order ID or orderNumber like HH-1045' },
        status: { type: Type.STRING, description: 'e.g. open, Paid, cutting_authorized, completed' },
        fulfillmentStatus: { type: Type.STRING, description: 'e.g. unfulfilled, In Production, In Transit, Fulfilled' },
      },
      required: ['orderIdOrNumber'],
    },
  },
  {
    name: 'quote_courier_rates',
    description: 'Quote real courier delivery charges and ETA across Steadfast, Pathao, RedX (Bangladesh) or DHL, FedEx (International).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        destinationCountry: { type: Type.STRING, description: 'Country code or name e.g. BD, DE, JP, UK, US' },
        city: { type: Type.STRING, description: 'Destination city e.g. Dhaka, Chittagong, Gazipur, Berlin, Tokyo' },
        weightKg: { type: Type.NUMBER, description: 'Parcel weight in kilograms' },
      },
      required: ['city'],
    },
  },
  {
    name: 'dispatch_courier_shipment',
    description: 'Book a courier consignment and tracking code via Steadfast, Pathao, RedX, DHL, or FedEx for an order.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        provider: { type: Type.STRING, description: 'steadfast, pathao, redx, dhl, or fedex' },
        orderNumber: { type: Type.STRING, description: 'Order number e.g. HH-1046' },
        recipientName: { type: Type.STRING, description: 'Recipient full name' },
        recipientPhone: { type: Type.STRING, description: 'Recipient phone number' },
        recipientAddress: { type: Type.STRING, description: 'Delivery address' },
        city: { type: Type.STRING, description: 'Destination city' },
        destinationCountry: { type: Type.STRING, description: 'Country code e.g. BD or DE' },
        codAmountBdt: { type: Type.NUMBER, description: 'COD amount in BDT' },
        weightKg: { type: Type.NUMBER, description: 'Parcel weight in kg' },
      },
      required: ['provider', 'orderNumber', 'recipientName', 'recipientAddress', 'city'],
    },
  },
  {
    name: 'search_suppliers',
    description: 'Search the verified RMG and leather supplier directory by district, division, MOQ ceiling, or compliance.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'Factory keyword, material, or product type' },
        district: { type: Type.STRING, description: 'e.g. Gazipur, Savar, Dhaka, Narayanganj, Chattogram, All' },
        maxMoq: { type: Type.NUMBER, description: 'Maximum MOQ limit' },
        only72hSample: { type: Type.BOOLEAN, description: 'True to filter suppliers offering 72h fast sampling' },
      },
    },
  },
  {
    name: 'create_supplier_rfq',
    description: 'Create a wholesale B2B Request for Quotation (RFQ) assigned to a matched supplier.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        supplierIdOrName: { type: Type.STRING, description: 'Supplier ID or factory name from search_suppliers' },
        sku: { type: Type.STRING, description: 'Target SKU or product reference' },
        quantity: { type: Type.NUMBER, description: 'Production quantity in units' },
        targetFobUsd: { type: Type.NUMBER, description: 'Target FOB unit price in USD' },
        sample72hRequested: { type: Type.BOOLEAN, description: 'Request 72-hour express sample' },
        notes: { type: Type.STRING, description: 'Technical fabric, GSM, stitch, or packaging notes' },
      },
      required: ['supplierIdOrName', 'sku', 'quantity'],
    },
  },
  {
    name: 'upsert_theme_section',
    description:
      'Create or update a storefront Theme Studio JSON section with dual EN and BN copy, zero italics, and bound SKUs.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        sectionType: {
          type: Type.STRING,
          description:
            'full_bleed_reel_hero, brutalist_typographic_stage, vertical_scroll_reel_strip, featured_drop_grid, spec_gsm_comparison_matrix, editorial_chapter_split, b2b_moq_lead_time_table, or sellable_theme_pack_card',
        },
        templateKey: { type: Type.STRING, description: 'Home, Collection, Product, or Story' },
        eyebrow: { type: Type.STRING, description: 'Short uppercase eyebrow tag (no italics)' },
        heading: { type: Type.STRING, description: 'Crisp headline (<= 10 words, zero italics)' },
        subheading: { type: Type.STRING, description: 'Concise subheading (<= 20 words, zero italics)' },
        subtitleEn: { type: Type.STRING, description: 'English storefront caption' },
        subtitleBn: { type: Type.STRING, description: 'Bangla storefront caption (বাংলা)' },
        ctaLabel: { type: Type.STRING, description: 'Primary CTA button text' },
        accentTone: { type: Type.STRING, description: 'crimson, gold, obsidian, or chalk' },
        boundSkuCodes: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Array of SKU codes bound to this storefront block',
        },
      },
      required: ['sectionType', 'heading', 'subheading'],
    },
  },
  {
    name: 'upsert_cms_metaobject_or_discount',
    description:
      'Create a structured CMS Metaobject (size chart, material spec, lookbook chapter, compliance dossier) or a promotional Discount rule.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        kind: {
          type: Type.STRING,
          description: 'metaobject_size_chart, metaobject_material_spec, metaobject_lookbook, metaobject_compliance, or discount_rule',
        },
        title: { type: Type.STRING, description: 'Title in English' },
        titleBn: { type: Type.STRING, description: 'Title in Bangla (বাংলা)' },
        code: { type: Type.STRING, description: 'Promo code (if discount_rule) or handle (if metaobject)' },
        discountPct: { type: Type.NUMBER, description: 'Discount percentage if discount_rule' },
        specSummary: { type: Type.STRING, description: 'Key material/sizing/compliance values' },
        branchScope: { type: Type.STRING, description: 'ALL, BD_D2C, EU_WHOLESALE, or JP_EXPORT' },
      },
      required: ['kind', 'title'],
    },
  },
];

function isServerNativeTool(name: string): boolean {
  return name === 'quote_courier_rates' || name === 'dispatch_courier_shipment';
}

async function executeServerNativeTool(name: string, args: Record<string, unknown>) {
  if (name === 'quote_courier_rates') {
    const destinationCountry = String(args['destinationCountry'] || 'BD');
    const city = String(args['city'] || 'Dhaka');
    const weightKg = Number(args['weightKg'] || 1) || 1;
    const rates = quoteCourierRates({ destinationCountry, city, weightKg });
    return {
      ok: true,
      destinationCountry,
      city,
      weightKg,
      quotes: rates.map((r) => ({
        provider: r.provider,
        label: r.label,
        eta: r.eta,
        chargeDisplay: r.currency === 'BDT' ? `৳${Math.round(r.chargeMinor / 100)}` : `$${(r.chargeMinor / 100).toFixed(2)}`,
        chargeMinor: r.chargeMinor,
        currency: r.currency,
      })),
    };
  }

  if (name === 'dispatch_courier_shipment') {
    const rawProv = String(args['provider'] || 'steadfast').toLowerCase();
    const provider: CourierProviderId = (
      ['steadfast', 'pathao', 'redx', 'dhl', 'fedex'].includes(rawProv) ? rawProv : 'steadfast'
    ) as CourierProviderId;
    const orderNumber = String(args['orderNumber'] || `HH-${Date.now().toString().slice(-4)}`);
    const recipientName = String(args['recipientName'] || 'Customer');
    const recipientPhone = String(args['recipientPhone'] || '01700000000');
    const recipientAddress = String(args['recipientAddress'] || 'Dhaka, Bangladesh');
    const city = String(args['city'] || 'Dhaka');
    const destinationCountry = String(args['destinationCountry'] || (provider === 'dhl' || provider === 'fedex' ? 'DE' : 'BD'));
    const codAmountBdt = Number(args['codAmountBdt'] || 0) || 0;
    const weightKg = Number(args['weightKg'] || 1) || 1;

    const booked = await dispatchCourierBooking({
      provider,
      orderNumber,
      recipientName,
      recipientPhone,
      recipientAddress,
      city,
      destinationCountry,
      codAmountMinor: Math.round(codAmountBdt * 100),
      weightKg,
    });
    return {
      ok: true,
      provider,
      orderNumber,
      ...booked,
      chargeDisplay:
        booked.currency === 'BDT'
          ? `৳${Math.round(booked.chargeMinor / 100)}`
          : `$${(booked.chargeMinor / 100).toFixed(2)}`,
    };
  }

  return { ok: false, error: `Unknown server tool ${name}` };
}

async function runGeminiStreamTurn(params: {
  ai: GoogleGenAI;
  res: express.Response;
  session: SwarmTurnSession;
  signal: AbortSignal;
}) {
  const { ai, res, session, signal } = params;

  if (session.turn > MAX_AGENT_TURNS) {
    writeSseEvent(res, 'done', {
      sessionId: session.id,
      turn: session.turn,
      reason: 'max_turns_reached',
    });
    activeSessions.delete(session.id);
    return;
  }

  writeSseEvent(res, 'phase', {
    agentId: session.turn === 1 ? 'ORCHESTRATOR' : 'COMMERCE-SYNC',
    labelEn: session.turn === 1 ? 'Gemini analyzing vault context & dispatching tools...' : 'Synthesizing tool results & next actions...',
    labelBn: session.turn === 1 ? 'জেমিনি ভল্ট কনটেক্সট বিশ্লেষণ ও টুল চালাচ্ছে...' : 'টুল ফলাফল সমন্বয় ও পরবর্তী ধাপ চলছে...',
    turn: session.turn,
  });

  const stream = await ai.models.generateContentStream({
    model: SWARM_MODEL,
    contents: session.contents,
    config: {
      systemInstruction: session.systemInstruction,
      tools: [{ functionDeclarations: SWARM_TOOL_DECLARATIONS }],
    },
  });

  const collectedParts: Part[] = [];
  let accumulatedText = '';

  for await (const chunk of stream) {
    if (signal.aborted) {
      activeSessions.delete(session.id);
      return;
    }

    const candParts = chunk.candidates?.[0]?.content?.parts || [];
    for (const part of candParts) {
      collectedParts.push(part);
      if (part.text) {
        accumulatedText += part.text;
        writeSseEvent(res, 'narrative_delta', { delta: part.text });
      }
    }
  }

  // Extract function calls from collected parts (preserving exact ids & thoughtSignatures in collectedParts)
  const functionCalls = collectedParts
    .filter((p) => Boolean(p.functionCall))
    .map((p) => p.functionCall!);

  if (functionCalls.length === 0) {
    activeSessions.delete(session.id);
    writeSseEvent(res, 'done', {
      sessionId: session.id,
      turn: session.turn,
      text: accumulatedText,
    });
    return;
  }

  // Preserve exact model turn (including thoughtSignature parts) in conversation history
  const modelContent: Content = {
    role: 'model',
    parts: collectedParts,
  };
  session.contents.push(modelContent);

  const serverResponses: Part[] = [];
  const clientDispatches: PendingToolMeta[] = [];

  for (const fc of functionCalls) {
    const callId = fc.id || `call-${randomUUID().slice(0, 8)}`;
    const name = fc.name || 'unknown_tool';
    const args = (fc.args || {}) as Record<string, unknown>;
    const agentId = mapToolToAgent(name);

    writeSseEvent(res, 'tool_call', {
      id: callId,
      name,
      agentId,
      args,
      serverExecuted: isServerNativeTool(name),
    });

    if (isServerNativeTool(name)) {
      const t0 = Date.now();
      const serverOut = await executeServerNativeTool(name, args);
      const durationMs = Date.now() - t0;
      writeSseEvent(res, 'tool_result', {
        id: callId,
        name,
        agentId,
        status: serverOut.ok ? 'Applied' : 'Error',
        result: serverOut,
        durationMs,
        serverExecuted: true,
      });
      serverResponses.push({
        functionResponse: {
          id: callId,
          name,
          response: serverOut as Record<string, unknown>,
        },
      });
    } else {
      clientDispatches.push({ id: callId, name, args });
    }
  }

  // If only server tools were called, immediately continue to the next Gemini turn on the same SSE stream
  if (clientDispatches.length === 0 && serverResponses.length > 0) {
    session.contents.push({
      role: 'user',
      parts: serverResponses,
    });
    session.turn += 1;
    await runGeminiStreamTurn({ ai, res, session, signal });
    return;
  }

  // Otherwise hand off client-side workspace tools while storing any already-resolved server responses
  session.pendingTools = clientDispatches;
  session.pendingServerResponses = serverResponses;
  activeSessions.set(session.id, session);

  writeSseEvent(res, 'awaiting_tools', {
    sessionId: session.id,
    turn: session.turn,
    clientTools: clientDispatches.map((t) => ({
      ...t,
      agentId: mapToolToAgent(t.name),
    })),
    serverResponses,
  });
}

function buildSwarmSystemInstruction(ctx: {
  activeTemplateKey?: string;
  activeBranch?: string;
  locale?: string;
  detectedLang?: string;
  hasVision?: boolean;
}) {
  const langRule =
    ctx.detectedLang === 'bn'
      ? 'The operator wrote in Bangla. Stream your final narrative and explanations in crisp, natural Bangla (বাংলা), while populating BOTH English and Bangla fields (`title`/`titleBn`, `subtitleEn`/`subtitleBn`) on any created products, metaobjects, or storefront sections.'
      : 'The operator wrote in English. Stream your narrative in crisp, authoritative English, while also populating Bangla storefront tokens (`titleBn`, `subtitleBn`) whenever creating products, metaobjects, or storefront sections so both EN and BN storefronts stay synchronized.';

  return `You are the Hybrid Multi-Agent Swarm Orchestrator for HANDS & HEAD × RAWx (Dhaka, Bangladesh · D2C & Global B2B Leathercraft & Heavyweight Apparel).
Active Template: ${ctx.activeTemplateKey || 'Home'} · Active Branch: ${ctx.activeBranch || 'ALL'} · UI Locale: ${ctx.locale || 'bn'}.
${langRule}
${ctx.hasVision ? 'A garment/leather/spec image frame is attached. Inspect material texture, weave/GSM, leather grain, hardware finish, and any visible text directly from the image before calling tools.' : ''}

OPERATING RULES:
1. You have real tools to search and mutate Products, Branch Stock, Orders, Couriers (Steadfast, Pathao, RedX, DHL, FedEx), Suppliers & RFQs, Theme Sections, and CMS Metaobjects/Discounts.
2. Always invoke real tools instead of describing hypothetical actions. Chain multiple tools when the request spans domains (e.g. inspect image -> create_or_update_product -> upsert_theme_section -> upsert_cms_metaobject_or_discount).
3. Enforce ZERO ITALICS in all storefront copy. Keep hero headings <= 8 words and subheadings <= 18 words.
4. Never fabricate customer PII or overwrite protected customer baselines.
5. After tools succeed, conclude with a concise, factual summary using exact SKUs, order numbers, BDT/USD figures, and courier tracking/quotes returned by the tools.`;
}

hybridSwarmRouter.post('/stream', async (req, res) => {
  pruneExpiredSessions();
  const ai = getGeminiClient();
  if (!ai) {
    return res.status(503).json({
      ok: false,
      code: 'API_KEY_MISSING',
      error: 'GEMINI_API_KEY is not configured in server secrets. Switch to Local Brain or configure Settings > Secrets.',
    });
  }

  const {
    prompt = '',
    voiceTranscript = '',
    imageDataUrl = '',
    detectedLang = 'en',
    locale = 'bn',
    activeTemplateKey = 'Home',
    activeBranch = 'ALL',
    vaultContext = {},
  } = req.body || {};

  const controller = new AbortController();
  req.on('close', () => controller.abort());

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const parts: Part[] = [];
  let hasVision = false;

  if (typeof imageDataUrl === 'string' && imageDataUrl.startsWith('data:image/')) {
    const commaIdx = imageDataUrl.indexOf(',');
    if (commaIdx > 0) {
      const meta = imageDataUrl.slice(5, commaIdx);
      const mimeType = meta.split(';')[0] || 'image/jpeg';
      const data = imageDataUrl.slice(commaIdx + 1);
      parts.push({ inlineData: { mimeType, data } });
      hasVision = true;
    }
  }

  const combinedPrompt = [
    String(prompt || '').trim(),
    voiceTranscript ? `Voice Dictation Transcript: ${String(voiceTranscript).trim()}` : '',
    `Grounded Store Context (compact): ${JSON.stringify(vaultContext)}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  parts.push({ text: combinedPrompt || 'Audit store and optimize active storefront sections.' });

  const session: SwarmTurnSession = {
    id: `swm-${randomUUID()}`,
    createdAt: Date.now(),
    turn: 1,
    contents: [{ role: 'user', parts }],
    systemInstruction: buildSwarmSystemInstruction({
      activeTemplateKey,
      activeBranch,
      locale,
      detectedLang,
      hasVision,
    }),
    pendingTools: [],
  };

  try {
    writeSseEvent(res, 'phase', {
      agentId: hasVision ? 'EYE-VISION' : 'ORCHESTRATOR',
      labelEn: hasVision ? 'Eye Vision & Orchestrator grounded multimodal frame' : 'Local Brain pre-flight context attached',
      labelBn: hasVision ? 'আই-ভিশন ও অর্কেস্ট্রেটর ছবি কনটেক্সট প্রস্তুত করেছে' : 'লোকাল ব্রেন প্রি-ফ্লাইট কনটেক্সট যুক্ত হয়েছে',
      turn: 1,
    });
    await runGeminiStreamTurn({ ai, res, session, signal: controller.signal });
    if (!res.writableEnded) res.end();
  } catch (err) {
    const message = extractReadableSwarmError(err, 'Gemini SSE stream failed');
    writeSseEvent(res, 'error', { code: 'GEMINI_UPSTREAM_ERROR', error: message });
    if (!res.writableEnded) res.end();
  }
});

hybridSwarmRouter.post('/stream/continue', async (req, res) => {
  pruneExpiredSessions();
  const ai = getGeminiClient();
  if (!ai) {
    return res.status(503).json({
      ok: false,
      code: 'API_KEY_MISSING',
      error: 'GEMINI_API_KEY is not configured in server secrets.',
    });
  }

  const { sessionId = '', toolResponses = [] } = req.body || {};
  const session = activeSessions.get(String(sessionId));
  if (!session) {
    return res.status(404).json({
      ok: false,
      code: 'SESSION_EXPIRED',
      error: 'Swarm stream session expired or not found.',
    });
  }

  const controller = new AbortController();
  req.on('close', () => controller.abort());

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const clientResponseParts: Part[] = Array.isArray(toolResponses)
    ? toolResponses.map((tr: { id: string; name: string; response: Record<string, unknown> }) => ({
        functionResponse: {
          id: String(tr.id || ''),
          name: String(tr.name || ''),
          response: (tr.response || { ok: true }) as Record<string, unknown>,
        },
      }))
    : [];

  const combinedParts: Part[] = [...(session.pendingServerResponses || []), ...clientResponseParts];

  session.contents.push({ role: 'user', parts: combinedParts });
  session.turn += 1;
  session.pendingTools = [];
  session.pendingServerResponses = [];

  try {
    await runGeminiStreamTurn({ ai, res, session, signal: controller.signal });
    if (!res.writableEnded) res.end();
  } catch (err) {
    const message = extractReadableSwarmError(err, 'Gemini continuation stream failed');
    activeSessions.delete(session.id);
    writeSseEvent(res, 'error', { code: 'GEMINI_UPSTREAM_ERROR', error: message });
    if (!res.writableEnded) res.end();
  }
});

// ── Customer Discovery & Top Lead Ranking (Gemini / Claude / Webhook) ──

function isSafeDiscoveryHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    if (parsed.protocol !== 'https:') return false;
    const h = parsed.hostname.toLowerCase();
    if (
      !h ||
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h === '::1' ||
      h.endsWith('.local') ||
      h.endsWith('.internal') ||
      h === 'metadata.google.internal' ||
      /^10\./.test(h) ||
      /^192\.168\./.test(h) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(h) ||
      /^169\.254\./.test(h)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

interface ServerDiscoveredLead {
  id: string;
  name: string;
  company?: string;
  email?: string;
  phone?: string;
  city?: string;
  country?: string;
  category: string;
  segment: string;
  score: number;
  matchReason: string;
  source: 'Gemini AI' | 'Claude AI' | 'Webhook';
  sourceUrl?: string;
}

function normalizeServerLeads(
  rawList: unknown,
  defaultCategory: string,
  defaultSegment: string,
  source: ServerDiscoveredLead['source'],
  limit: number
): ServerDiscoveredLead[] {
  if (!Array.isArray(rawList)) return [];
  const out: ServerDiscoveredLead[] = [];
  for (let i = 0; i < rawList.length && out.length < limit; i++) {
    const item = rawList[i] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') continue;
    const name = String(item['name'] || item['company'] || item['title'] || '').trim();
    if (!name) continue;
    const rawScore = Number(item['score'] ?? item['relevanceScore'] ?? 70);
    const score = Number.isFinite(rawScore) ? Math.max(0, Math.min(100, Math.round(rawScore))) : 70;
    out.push({
      id: String(item['id'] || `disc_${source.toLowerCase().replace(/\s+/g, '_')}_${Date.now()}_${i}`),
      name,
      company: item['company'] ? String(item['company']).trim() : undefined,
      email: item['email'] ? String(item['email']).trim() : undefined,
      phone: item['phone'] ? String(item['phone']).trim() : undefined,
      city: item['city'] ? String(item['city']).trim() : undefined,
      country: item['country'] ? String(item['country']).trim() : undefined,
      category: String(item['category'] || defaultCategory),
      segment: String(item['segment'] || defaultSegment),
      score,
      matchReason:
        String(item['matchReason'] || item['reason'] || item['notes'] || 'Matched apparel/leather discovery criteria').trim(),
      source,
      sourceUrl: item['sourceUrl'] || item['url'] ? String(item['sourceUrl'] || item['url']).trim() : undefined,
    });
  }
  return out.sort((a, b) => b.score - a.score);
}

function parseJsonObjectOrArray(rawText: string): unknown {
  const cleaned = String(rawText || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) return [];
  return JSON.parse(cleaned);
}

hybridSwarmRouter.get('/discovery-status', (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean((process.env['GEMINI_API_KEY'] || '').trim()),
    claudeConfigured: Boolean((process.env['ANTHROPIC_API_KEY'] || '').trim()),
  });
});

hybridSwarmRouter.post('/discover-leads', async (req, res) => {
  try {
    const body = (req.body || {}) as Record<string, unknown>;
    const category = String(body['category'] || 'All').trim() || 'All';
    const segment = String(body['segment'] || 'All').trim() || 'All';
    const query = String(body['query'] || '').trim();
    const provider = String(body['provider'] || 'gemini').trim().toLowerCase();
    const webhookUrl = String(body['webhookUrl'] || '').trim();
    const batchLimit = Math.min(50, Math.max(5, Number(body['batchLimit']) || 20));
    const localSummary = Array.isArray(body['localCandidates']) ? body['localCandidates'].slice(0, 15) : [];

    // 1. Custom HTTPS Webhook / Apps Script Endpoint
    if (provider === 'webhook') {
      if (!isSafeDiscoveryHttpsUrl(webhookUrl)) {
        return res.status(400).json({
          ok: false,
          error: 'Discovery webhook URL must be a valid public https:// URL.',
        });
      }
      const upstream = await fetch(webhookUrl, {
        method: 'POST',
        redirect: 'follow',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'HandsAndHead-LeadDiscovery/1.0',
        },
        body: JSON.stringify({
          source: 'admin.handsandhead.com',
          action: 'discover_leads',
          category,
          segment,
          query,
          batchLimit,
        }),
        signal: AbortSignal.timeout(20000),
      });

      if (upstream.url && !isSafeDiscoveryHttpsUrl(upstream.url)) {
        return res.status(400).json({
          ok: false,
          error: 'Discovery webhook redirected to a restricted host.',
        });
      }

      const rawText = await upstream.text().catch(() => '');
      let parsed: Record<string, unknown> | null = null;
      try {
        parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : null;
      } catch {
        parsed = null;
      }

      if (!upstream.ok || (parsed && parsed['ok'] === false)) {
        const msg = extractReadableSwarmError(
          parsed?.['error'] ?? parsed?.['message'] ?? rawText,
          `Discovery webhook returned HTTP ${upstream.status}`
        );
        return res.status(upstream.ok ? 400 : upstream.status).json({ ok: false, error: msg });
      }

      const rawItems =
        parsed?.['leads'] ??
        parsed?.['items'] ??
        parsed?.['prospects'] ??
        parsed?.['customers'] ??
        (Array.isArray(parsed) ? parsed : []);

      const leads = normalizeServerLeads(rawItems, category, segment, 'Webhook', batchLimit);
      return res.json({
        ok: true,
        provider: 'webhook',
        leads,
        citations: [],
      });
    }

    // 2. Claude (Anthropic) Server-Side Discovery
    if (provider === 'claude') {
      const anthropicKey = (process.env['ANTHROPIC_API_KEY'] || '').trim();
      if (!anthropicKey) {
        return res.status(503).json({
          ok: false,
          code: 'ANTHROPIC_KEY_MISSING',
          error: 'ANTHROPIC_API_KEY is not configured in server secrets. Configure it in Settings > Secrets or use Store/CRM Vault, Gemini AI, or a Discovery Webhook.',
        });
      }

      const claudePrompt = [
        `You are a B2B & retail apparel buyer discovery analyst for HANDS & HEAD (Dhaka leathercraft & heavyweight apparel manufacturer/exporter).`,
        `Target Category: ${category}`,
        `Target Segment: ${segment}`,
        `Search Criteria: ${query || 'buyers needing T-shirts, hoodies, trousers, sweatshirts, or B2B leather/apparel'}`,
        `Max Leads: ${Math.min(batchLimit, 15)}`,
        localSummary.length > 0 ? `Existing CRM context sample: ${JSON.stringify(localSummary)}` : '',
        `Return ONLY a valid JSON array of lead objects (no markdown, no explanation). Each object must have: name, company, email (only if verified/known else empty string), phone (optional), city, country, category, segment, score (integer 0-100), matchReason (clear 1-sentence reason), sourceUrl (if applicable). Return [] if no real leads apply — never fabricate personal phone numbers or fake data.`,
      ]
        .filter(Boolean)
        .join('\n');

      const claudeModel = (process.env['CLAUDE_MODEL'] || '').trim() || 'claude-sonnet-4-20250514';
      const claudeRes = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': anthropicKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: claudeModel,
          max_tokens: 1800,
          messages: [{ role: 'user', content: claudePrompt }],
        }),
        signal: AbortSignal.timeout(25000),
      });

      const rawClaude = await claudeRes.text().catch(() => '');
      let claudeJson: Record<string, unknown> | null = null;
      try {
        claudeJson = rawClaude ? (JSON.parse(rawClaude) as Record<string, unknown>) : null;
      } catch {
        claudeJson = null;
      }

      if (!claudeRes.ok) {
        const msg = extractReadableSwarmError(
          claudeJson?.['error'] ?? claudeJson?.['message'] ?? rawClaude,
          `Claude API failed (HTTP ${claudeRes.status})`
        );
        return res.status(claudeRes.status).json({ ok: false, error: msg });
      }

      const contentBlocks = Array.isArray(claudeJson?.['content'])
        ? (claudeJson?.['content'] as Array<{ type?: string; text?: string }>)
        : [];
      const textOut = contentBlocks
        .filter((b) => b.type === 'text' && typeof b.text === 'string')
        .map((b) => b.text)
        .join('\n');

      const parsedArr = parseJsonObjectOrArray(textOut);
      const list = Array.isArray(parsedArr)
        ? parsedArr
        : Array.isArray((parsedArr as Record<string, unknown>)?.['leads'])
          ? (parsedArr as Record<string, unknown>)['leads']
          : [];
      const leads = normalizeServerLeads(list, category, segment, 'Claude AI', batchLimit);
      return res.json({
        ok: true,
        provider: 'claude',
        leads,
        citations: [],
      });
    }

    // 3. Gemini Interactions API + Google Search Grounding
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        ok: false,
        code: 'API_KEY_MISSING',
        error: 'GEMINI_API_KEY is not configured in server secrets. Configure it in Settings > Secrets, or switch to Store/CRM Vault or Webhook discovery.',
      });
    }

    const discoveryInput = [
      `Find and rank up to ${Math.min(batchLimit, 15)} real prospective B2B/apparel retailers, boutiques, streetwear labels, corporate buyers, or wholesale distributors matching HANDS & HEAD products.`,
      `Category Focus: ${category}`,
      `Buyer Segment: ${segment}`,
      `Search Query: ${query || 'apparel buyers, heavyweight T-shirts, hoodies, trousers, sweatshirts, B2B leather goods'}`,
      localSummary.length > 0 ? `Current top CRM accounts to complement (do not duplicate): ${JSON.stringify(localSummary.slice(0, 8))}` : '',
      `Only return real organizations/brands verifiable via web search with public website/contact details (never invent personal phone numbers or fake placeholder companies). Return JSON matching the requested schema.`,
    ]
      .filter(Boolean)
      .join('\n');

    const leadSchema = {
      type: 'object',
      properties: {
        leads: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              company: { type: 'string' },
              email: { type: 'string' },
              city: { type: 'string' },
              country: { type: 'string' },
              category: { type: 'string' },
              segment: { type: 'string' },
              score: { type: 'number' },
              matchReason: { type: 'string' },
              sourceUrl: { type: 'string' },
            },
            required: ['name', 'category', 'score', 'matchReason'],
          },
        },
      },
      required: ['leads'],
    };

    const interaction = await ai.interactions.create({
      model: SWARM_MODEL,
      input: discoveryInput,
      system_instruction:
        'You are a B2B & Apparel Buyer Discovery Analyst. Use Google Search to locate real brands, boutiques, and wholesale buyers relevant to T-shirts, hoodies, trousers, sweatshirts, or leather apparel. Score each 0-100 and explain the match reason clearly.',
      tools: [{ type: 'google_search' }],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: leadSchema,
      },
      store: false,
    });

    const citations: Array<{ url: string; title?: string }> = [];
    for (const step of interaction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'url_citation' && ann.url) {
                citations.push({ url: ann.url, title: ann.title });
              }
            }
          }
        }
      }
    }

    const parsedJson = parseJsonObjectOrArray(interaction.output_text || '{"leads":[]}');
    const rawList = Array.isArray(parsedJson)
      ? parsedJson
      : parsedJson && typeof parsedJson === 'object' && Array.isArray((parsedJson as Record<string, unknown>)['leads'])
        ? (parsedJson as Record<string, unknown>)['leads']
        : [];

    const leads = normalizeServerLeads(rawList, category, segment, 'Gemini AI', batchLimit);
    return res.json({
      ok: true,
      provider: 'gemini',
      leads,
      citations: citations.slice(0, 8),
    });
  } catch (err: unknown) {
    const message = extractReadableSwarmError(err, 'Lead discovery failed.');
    return res.status(502).json({
      ok: false,
      error: message,
    });
  }
});

// ── Product-Driven Personalized Draft Generation (Gemini Interactions API) ──

hybridSwarmRouter.post('/draft-messages', async (req, res) => {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        ok: false,
        code: 'API_KEY_MISSING',
        error:
          'GEMINI_API_KEY is not configured in server secrets. Use instant template drafts or configure GEMINI_API_KEY in Settings > Secrets.',
      });
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const product = (body['product'] || {}) as Record<string, unknown>;
    const tone = String(body['tone'] || 'drop').trim();
    const note = String(body['note'] || '').trim();
    const rawLeads = Array.isArray(body['leads']) ? body['leads'].slice(0, 20) : [];

    if (!product['title'] || rawLeads.length === 0) {
      return res.status(400).json({
        ok: false,
        error: 'Select a product and at least one lead before generating AI drafts.',
      });
    }

    const leadsDigest = rawLeads.map((item) => {
      const l = (item || {}) as Record<string, unknown>;
      return {
        leadId: String(l['leadId'] || l['id'] || ''),
        name: String(l['name'] || l['leadName'] || 'Buyer'),
        company: String(l['company'] || ''),
        segment: String(l['segment'] || ''),
        category: String(l['category'] || ''),
        city: String(l['city'] || ''),
        country: String(l['country'] || ''),
        matchReason: String(l['matchReason'] || ''),
      };
    });

    const productSummary = {
      title: String(product['title'] || ''),
      category: String(product['category'] || ''),
      priceDisplay: String(product['priceDisplay'] || ''),
      sizes: Array.isArray(product['sizes']) ? product['sizes'] : [],
      variantsSummary: String(product['variantsSummary'] || ''),
      productUrl: String(product['productUrl'] || 'https://shop.handsandhead.com'),
    };

    const draftSchema = {
      type: 'object',
      properties: {
        drafts: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              leadId: { type: 'string' },
              message: { type: 'string' },
            },
            required: ['leadId', 'message'],
          },
        },
      },
      required: ['drafts'],
    };

    const promptInput = [
      `Generate concise, high-conversion personalized outreach/update drafts for each selected lead.`,
      `Tone: ${tone}`,
      note ? `Operator Note: ${note}` : '',
      `Synced Product: ${JSON.stringify(productSummary)}`,
      `Selected Leads: ${JSON.stringify(leadsDigest)}`,
      `Rules: Mention the lead's name/company or fit naturally, state the exact product title, price, available sizes/variants, and include the exact shop.handsandhead.com product URL (${productSummary.productUrl}). Keep each draft 2-3 clear sentences without emojis or markdown. Return one draft per leadId.`,
    ]
      .filter(Boolean)
      .join('\n');

    const interaction = await ai.interactions.create({
      model: SWARM_MODEL,
      input: promptInput,
      system_instruction:
        'You are the Merchandising & Clienteling Copywriter for HANDS & HEAD (shop.handsandhead.com). Write concise, respectful, personalized WhatsApp/email outreach drafts referencing exact product pricing, sizes, and storefront URLs. Never use italics, hype, or fabricated discounts.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: draftSchema,
      },
      store: false,
    });

    const parsedJson = parseJsonObjectOrArray(interaction.output_text || '{"drafts":[]}');
    const rawDrafts = Array.isArray(parsedJson)
      ? parsedJson
      : parsedJson && typeof parsedJson === 'object' && Array.isArray((parsedJson as Record<string, unknown>)['drafts'])
        ? ((parsedJson as Record<string, unknown>)['drafts'] as Array<Record<string, unknown>>)
        : [];

    const drafts = rawDrafts
      .map((d) => ({
        leadId: String(d['leadId'] || '').trim(),
        message: String(d['message'] || '').trim(),
      }))
      .filter((d) => d.leadId && d.message);

    return res.json({
      ok: true,
      drafts,
    });
  } catch (err: unknown) {
    const message = extractReadableSwarmError(err, 'AI draft generation failed.');
    return res.status(502).json({
      ok: false,
      error: message,
    });
  }
});



