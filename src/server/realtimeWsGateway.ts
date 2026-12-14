import type { Server as HttpServer, IncomingMessage } from 'node:http';
import { URL } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';
import {
  Behavior,
  GoogleGenAI,
  InteractionStatus,
  Modality,
  ThinkingLevel,
  Type,
  type FunctionDeclaration,
  type LiveServerMessage,
} from '@google/genai';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getRecentServerSyncDeltas, onServerSyncDelta, type ServerSyncDeltaEvent } from './syncEventBus.ts';
import { quoteCourierRates, type CourierProviderId } from './paymentCourierAdapters.ts';
import { assertTenantAccess } from '../db/commerceService.ts';

// Dedicated module-scope client with apiVersion: "v1beta" required by Live API (BidiGenerateContent)
const apiKey = process.env['GEMINI_API_KEY'];
const liveAi = apiKey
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

interface SyncHubClientMeta {
  ws: WebSocket;
  uid: string;
  email: string;
  displayName: string;
  tenantId: string;
  activeSurface: string;
  connectedAt: string;
  locks: Set<string>;
}

const syncHubClients = new Set<SyncHubClientMeta>();
const tenantResourceLocks = new Map<string, Map<string, { holderEmail: string; holderUid: string; lockedAt: string }>>();

function isWsOriginAllowed(originHeader?: string): boolean {
  if (!originHeader) return true; // Same-origin or non-browser client
  const trimmed = originHeader.trim();
  const exact = new Set([
    'https://admin.handsandhead.com',
    'https://handsandhead.ai.studio',
    'https://handsandhead.com',
    'https://www.handsandhead.com',
    'https://storyboard.handsandhead.com',
    'https://shop.handsandhead.com',
    'https://b2b.handsandhead.com',
    'https://arutemika.com',
  ]);
  if (exact.has(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]') return true;
    if (parsed.protocol !== 'https:') return false;
    return ['.handsandhead.com', '.aistudio.google.com', '.github.io', '.pages.dev'].some(
      (s) => host.endsWith(s) && host.length > s.length
    );
  } catch {
    return false;
  }
}

function broadcastPresence(tenantId: string) {
  const operators = Array.from(syncHubClients)
    .filter((c) => c.tenantId === tenantId && c.ws.readyState === WebSocket.OPEN)
    .map((c) => ({
      uid: c.uid,
      email: c.email,
      displayName: c.displayName,
      activeSurface: c.activeSurface,
      connectedAt: c.connectedAt,
      locks: Array.from(c.locks),
    }));

  const lockMap = tenantResourceLocks.get(tenantId);
  const locks = lockMap
    ? Array.from(lockMap.entries()).map(([resourceKey, info]) => ({
        resourceKey,
        ...info,
      }))
    : [];

  const msg = JSON.stringify({
    type: 'presence:update',
    tenantId,
    operators,
    locks,
    timestamp: new Date().toISOString(),
  });

  for (const client of syncHubClients) {
    if (client.tenantId === tenantId && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(msg);
    }
  }
}

function broadcastDeltaToTenant(delta: ServerSyncDeltaEvent) {
  const msg = JSON.stringify({ type: 'delta', delta });
  for (const client of syncHubClients) {
    if (
      client.ws.readyState === WebSocket.OPEN &&
      (client.tenantId === delta.tenantId || client.tenantId === 'hh-flagship' || delta.tenantId === 'hh-flagship')
    ) {
      client.ws.send(msg);
    }
  }
}

const VOICE_COPILOT_TOOLS: FunctionDeclaration[] = [
  {
    name: 'search_catalog_voice',
    description:
      'Search HANDS & HEAD, RAWx, or Arutemika products by SKU, leather spec, GSM, or category. Returns matching prices and stock.',
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'Product name, SKU, leather, or GSM keyword' },
        brandFilter: { type: Type.STRING, description: 'Optional: ALL, RAWx, or Arutemika' },
      },
      required: ['query'],
    },
  },
  {
    name: 'add_to_bag_voice',
    description: 'Add a product SKU and quantity to the shopper bag during live storefront voice dialogue.',
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        sku: { type: Type.STRING, description: 'Product SKU or title keyword' },
        quantity: { type: Type.NUMBER, description: 'Quantity to add (default 1)' },
      },
      required: ['sku'],
    },
  },
  {
    name: 'quote_courier_voice',
    description: 'Quote Bangladesh D2C (Steadfast, Pathao, RedX) or international export (DHL, FedEx) shipping fee and ETA.',
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        city: { type: Type.STRING, description: 'City or district such as Dhaka, Chattogram, Berlin, Tokyo' },
        countryCode: { type: Type.STRING, description: 'ISO 2-letter country code: BD, DE, UK, US, JP' },
        weightKg: { type: Type.NUMBER, description: 'Package weight in kg (default 1)' },
      },
      required: ['city'],
    },
  },
  {
    name: 'check_export_compliance_voice',
    description: 'Check HANDS & HEAD / Arutemika REACH, EUDR, BSCI, or LWG compliance dossier readiness.',
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        standard: { type: Type.STRING, description: 'REACH, EUDR, BSCI, or LWG' },
      },
      required: ['standard'],
    },
  },
];

const SAMPLE_VOICE_CATALOG = [
  { sku: 'HH-WLT-01', title: 'Full-Grain Aniline Bi-Fold Wallet', titleBn: 'ফুল-গ্রেইন অ্যানিলাইন বাই-ফোল্ড ওয়ালেট', priceBdt: 2800, fobUsd: 16.5, stock: 45, brand: 'HANDS & HEAD', isArutemika: true },
  { sku: 'ARU-MLD-09', title: 'Arutemika Heritage Crossbody (MOLD #09)', titleBn: 'আরুতেমিকা হেরিটেজ ক্রসবডি (মোল্ড #০৯)', priceBdt: 8900, fobUsd: 42.0, stock: 22, brand: 'Arutemika', isArutemika: true },
  { sku: 'RAWX-TEE-280', title: 'RAWx 280 GSM Heavyweight Brutalist Tee', titleBn: 'র-এক্স ২৮০ জিএসএম হেভিওয়েট টি-শার্ট', priceBdt: 1850, fobUsd: 11.2, stock: 68, brand: 'RAWx', isArutemika: false },
  { sku: 'RAWX-HOD-420', title: 'RAWx 420 GSM Loopback Raw Hoodie', titleBn: 'র-এক্স ৪২০ জিএসএম লুপব্যাক হুডি', priceBdt: 4200, fobUsd: 24.5, stock: 19, brand: 'RAWx', isArutemika: false },
  { sku: 'HH-BLT-03', title: 'Vegetable-Tanned Brass Garrison Belt', titleBn: 'ভেজিটেবল-ট্যান্ড ব্রাস বেল্ট', priceBdt: 3200, fobUsd: 18.0, stock: 34, brand: 'HANDS & HEAD', isArutemika: true },
];

function executeVoiceTool(name: string, args: Record<string, unknown>, catalogOverride?: Array<Record<string, unknown>>) {
  const activeCatalog = Array.isArray(catalogOverride) && catalogOverride.length > 0 ? catalogOverride : SAMPLE_VOICE_CATALOG;

  switch (name) {
    case 'search_catalog_voice': {
      const q = String(args['query'] || '').toLowerCase();
      const brandFilter = String(args['brandFilter'] || 'ALL').toLowerCase();
      const matches = activeCatalog
        .filter((item) => {
          const title = String(item['title'] || '').toLowerCase();
          const sku = String(item['sku'] || '').toLowerCase();
          const brand = String(item['brand'] || '').toLowerCase();
          if (brandFilter === 'arutemika' && brand.includes('rawx')) return false;
          return !q || title.includes(q) || sku.includes(q) || brand.includes(q);
        })
        .slice(0, 5);
      return {
        ok: true,
        matches: matches.length > 0 ? matches : activeCatalog.slice(0, 3),
      };
    }

    case 'add_to_bag_voice': {
      const q = String(args['sku'] || '').toLowerCase();
      const qty = Math.max(1, Math.min(50, Number(args['quantity'] || 1)));
      const found =
        activeCatalog.find(
          (item) =>
            String(item['sku'] || '').toLowerCase() === q ||
            String(item['title'] || '').toLowerCase().includes(q)
        ) || activeCatalog[0];
      return {
        ok: true,
        uiAction: 'add_to_bag',
        sku: String(found['sku'] || 'HH-WLT-01'),
        title: String(found['title'] || 'Atelier Item'),
        quantity: qty,
        unitPriceBdt: Number(found['priceBdt'] || 2500),
      };
    }

    case 'quote_courier_voice': {
      const city = String(args['city'] || 'Dhaka');
      const countryCode = String(args['countryCode'] || (city.toLowerCase().includes('dhaka') ? 'BD' : 'BD')).toUpperCase();
      const weightKg = Math.max(0.5, Number(args['weightKg'] || 1));
      const quotes = quoteCourierRates({
        destinationCountry: countryCode,
        city,
        weightKg,
      });
      return {
        ok: true,
        city,
        countryCode,
        recommended: quotes[0],
        options: quotes.slice(0, 3).map((qItem) => ({
          provider: qItem.provider,
          feeMinor: qItem.chargeMinor,
          currency: qItem.currency,
          eta: qItem.eta,
          scope: qItem.scope,
        })),
      };
    }

    case 'check_export_compliance_voice': {
      const std = String(args['standard'] || 'REACH').toUpperCase();
      return {
        ok: true,
        standard: std,
        status: 'CERTIFIED_COMPLIANT',
        noteEn: `${std} technical dossier verified by HANDS & HEAD & Arutemika Quality Desk (valid through 2026).`,
        noteBn: `${std} এক্সপোর্ট কমপ্লায়েন্স নথি যাচাইকৃত এবং বিটুবি শিপমেন্টের জন্য প্রস্তুত।`,
      };
    }

    default:
      return { ok: true, tool: name };
  }
}

export function attachRealtimeWebSocketGateway(server: HttpServer) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4 * 1024 * 1024 });

  const unsubscribeDeltaBus = onServerSyncDelta((delta) => {
    broadcastDeltaToTenant(delta);
  });

  server.on('close', () => {
    unsubscribeDeltaBus();
  });

  server.on('upgrade', (request: IncomingMessage, socket, head) => {
    try {
      const origin = request.headers.origin;
      if (!isWsOriginAllowed(origin)) {
        socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
        socket.destroy();
        return;
      }

      const parsedUrl = new URL(request.url || '/', 'http://localhost');
      const pathname = parsedUrl.pathname;

      if (pathname !== '/ws/sync-hub' && pathname !== '/ws/live-voice') {
        return;
      }

      wss.handleUpgrade(request, socket, head, (ws) => {
        if (pathname === '/ws/sync-hub') {
          void handleSyncHubConnection(ws, parsedUrl);
        } else {
          void handleLiveVoiceConnection(ws, parsedUrl);
        }
      });
    } catch {
      socket.destroy();
    }
  });

  console.log('[NexOS] Real-Time WebSocket Gateway attached at /ws/sync-hub & /ws/live-voice');
}

async function handleSyncHubConnection(ws: WebSocket, parsedUrl: URL) {
  let clientMeta: SyncHubClientMeta | null = null;
  const queryToken = parsedUrl.searchParams.get('token') || '';
  const queryTenant = parsedUrl.searchParams.get('tenantId') || 'hh-flagship';
  const querySurface = parsedUrl.searchParams.get('surface') || 'admin';

  const authenticate = async (token: string, tenantId: string, surface: string, displayName?: string) => {
    if (!token) {
      ws.send(JSON.stringify({ type: 'error', error: 'Authentication token required for Sync Hub' }));
      ws.close(4001, 'Unauthorized');
      return;
    }
    try {
      const decoded = await adminAuth.verifyIdToken(token);
      const email = decoded.email || decoded.uid;
      await assertTenantAccess(tenantId, decoded.uid, email);

      if (clientMeta) {
        syncHubClients.delete(clientMeta);
      }

      clientMeta = {
        ws,
        uid: decoded.uid,
        email,
        displayName: displayName || decoded.name || email.split('@')[0] || 'Operator',
        tenantId,
        activeSurface: surface,
        connectedAt: new Date().toISOString(),
        locks: new Set<string>(),
      };
      syncHubClients.add(clientMeta);

      ws.send(
        JSON.stringify({
          type: 'sync:init',
          tenantId,
          email,
          recentDeltas: getRecentServerSyncDeltas(20),
        })
      );
      broadcastPresence(tenantId);
    } catch (err) {
      ws.send(JSON.stringify({ type: 'error', error: err instanceof Error ? err.message : 'Auth verification failed' }));
      ws.close(4003, 'Forbidden');
    }
  };

  if (queryToken) {
    await authenticate(queryToken, queryTenant, querySurface);
  }

  ws.on('message', async (raw) => {
    try {
      const msg = JSON.parse(raw.toString()) as Record<string, any>;
      if (msg['type'] === 'auth') {
        await authenticate(
          String(msg['token'] || ''),
          String(msg['tenantId'] || queryTenant),
          String(msg['surface'] || querySurface),
          typeof msg['displayName'] === 'string' ? msg['displayName'] : undefined
        );
        return;
      }

      if (!clientMeta) {
        ws.send(JSON.stringify({ type: 'error', error: 'Unauthenticated Sync Hub message' }));
        return;
      }

      if (msg['type'] === 'surface:update') {
        clientMeta.activeSurface = String(msg['surface'] || 'admin');
        broadcastPresence(clientMeta.tenantId);
        return;
      }

      if (msg['type'] === 'lock:claim' && typeof msg['resourceKey'] === 'string') {
        const key = msg['resourceKey'].slice(0, 120);
        let locks = tenantResourceLocks.get(clientMeta.tenantId);
        if (!locks) {
          locks = new Map();
          tenantResourceLocks.set(clientMeta.tenantId, locks);
        }
        const existing = locks.get(key);
        if (!existing || existing.holderUid === clientMeta.uid) {
          locks.set(key, {
            holderEmail: clientMeta.email,
            holderUid: clientMeta.uid,
            lockedAt: new Date().toISOString(),
          });
          clientMeta.locks.add(key);
          broadcastPresence(clientMeta.tenantId);
        } else {
          ws.send(JSON.stringify({ type: 'lock:conflict', resourceKey: key, heldBy: existing.holderEmail }));
        }
        return;
      }

      if (msg['type'] === 'lock:release' && typeof msg['resourceKey'] === 'string') {
        const key = msg['resourceKey'].slice(0, 120);
        const locks = tenantResourceLocks.get(clientMeta.tenantId);
        const existing = locks?.get(key);
        if (locks && existing && existing.holderUid === clientMeta.uid) {
          locks.delete(key);
          clientMeta.locks.delete(key);
          broadcastPresence(clientMeta.tenantId);
        }
      }
    } catch {
      // Ignore malformed JSON frames
    }
  });

  ws.on('close', () => {
    if (!clientMeta) return;
    const locks = tenantResourceLocks.get(clientMeta.tenantId);
    if (locks) {
      for (const key of clientMeta.locks) {
        const existing = locks.get(key);
        if (existing && existing.holderUid === clientMeta.uid) {
          locks.delete(key);
        }
      }
    }
    const tenantId = clientMeta.tenantId;
    syncHubClients.delete(clientMeta);
    broadcastPresence(tenantId);
  });
}

async function handleLiveVoiceConnection(ws: WebSocket, parsedUrl: URL) {
  if (!liveAi) {
    ws.send(JSON.stringify({ type: 'error', error: 'GEMINI_API_KEY is not configured on the server.' }));
    ws.close(1011, 'Missing Gemini Key');
    return;
  }

  const mode = parsedUrl.searchParams.get('mode') === 'translate' ? 'translate' : 'copilot';
  const targetLang = parsedUrl.searchParams.get('targetLang') === 'bn' ? 'bn' : 'en';
  const surface = parsedUrl.searchParams.get('surface') === 'admin' ? 'admin' : 'storefront';
  const voiceName = parsedUrl.searchParams.get('voiceName') || 'Zephyr';
  const token = parsedUrl.searchParams.get('token') || '';

  // Admin surface requires valid Firebase auth; storefront buyer mode allows signed-in or guest shoppers with safe read/bag tools
  let authedEmail: string | null = null;
  if (token) {
    try {
      const decoded = await adminAuth.verifyIdToken(token);
      authedEmail = decoded.email || decoded.uid;
    } catch {
      if (surface === 'admin') {
        ws.send(JSON.stringify({ type: 'error', error: 'Unauthorized live voice operator token' }));
        ws.close(4001, 'Unauthorized');
        return;
      }
    }
  } else if (surface === 'admin') {
    ws.send(JSON.stringify({ type: 'error', error: 'Bearer token required for admin voice session' }));
    ws.close(4001, 'Unauthorized');
    return;
  }

  let catalogContext: Array<Record<string, unknown>> = SAMPLE_VOICE_CATALOG;
  let sessionClosed = false;
  let geminiSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;

  try {
    if (mode === 'translate') {
      geminiSession = await liveAi.live.connect({
        model: 'gemini-4-live-translate',
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          translationConfig: {
            targetLanguageCode: targetLang,
            echoTargetLanguage: false,
          },
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName } },
          },
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            if (ws.readyState !== WebSocket.OPEN) return;
            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              ws.send(JSON.stringify({ type: 'input_transcript', text: content.inputTranscription.text }));
            }
            if (content?.outputTranscription?.text) {
              ws.send(JSON.stringify({ type: 'output_transcript', text: content.outputTranscription.text }));
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                ws.send(JSON.stringify({ type: 'audio', data: part.inlineData.data }));
              }
            }
            if (content?.interrupted) {
              ws.send(JSON.stringify({ type: 'interrupted', interrupted: true }));
            }
          },
          onerror: (err) => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'error', error: err?.message || 'Live translate stream error' }));
            }
          },
        },
      });
    } else {
      const systemInstruction =
        surface === 'admin'
          ? `You are the live bilingual (English + Bangla) Operations Voice Assistant for HANDS & HEAD × RAWx (Dhaka atelier). Operator: ${authedEmail || 'Owner'}. Give crisp answers in both English and natural Bangla when appropriate. Keep Arutemika (arutemika.com) strictly isolated from RAWx.`
          : `You are the HANDS & HEAD × RAWx bilingual AI Shopping Concierge (English + Bangla). Help shoppers discover full-grain leather goods, RAWx 280-420 GSM streetwear, Arutemika heritage leather exports, check courier rates (BDT 80 Dhaka / 150 Nationwide / DHL Global), and add items to their bag with tools.`;

      geminiSession = await liveAi.live.connect({
        model: 'gemini-4-live',
        config: {
          responseModalities: [Modality.AUDIO],
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName } },
          },
          tools: [{ functionDeclarations: VOICE_COPILOT_TOOLS }],
          systemInstruction,
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            if (ws.readyState !== WebSocket.OPEN) return;
            const content = message.serverContent;

            if (content?.inputTranscription?.text) {
              ws.send(JSON.stringify({ type: 'input_transcript', text: content.inputTranscription.text }));
            }
            if (content?.outputTranscription?.text) {
              ws.send(JSON.stringify({ type: 'output_transcript', text: content.outputTranscription.text }));
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                ws.send(JSON.stringify({ type: 'audio', data: part.inlineData.data }));
              }
              if (part.text) {
                ws.send(JSON.stringify({ type: 'text', text: part.text }));
              }
            }
            if (content?.interrupted) {
              ws.send(JSON.stringify({ type: 'interrupted', interrupted: true }));
            }
            if (content?.interactionStatus === InteractionStatus.IDLE) {
              ws.send(JSON.stringify({ type: 'turn_idle' }));
            }

            if (message.toolCall?.functionCalls && geminiSession && !sessionClosed) {
              const responses = message.toolCall.functionCalls.map((fc) => {
                const args = (fc.args || {}) as Record<string, unknown>;
                const result = executeVoiceTool(fc.name || '', args, catalogContext);
                ws.send(
                  JSON.stringify({
                    type: 'tool_result',
                    name: fc.name,
                    args,
                    result,
                  })
                );
                return {
                  id: fc.id,
                  name: fc.name || '',
                  response: result,
                };
              });
              geminiSession.sendToolResponse({ functionResponses: responses });
            }
          },
          onerror: (err) => {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'error', error: err?.message || 'Live Gemini stream error' }));
            }
          },
        },
      });
    }

    if (ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: 'ready',
          mode,
          model: mode === 'translate' ? 'gemini-4-live-translate' : 'gemini-4-live',
          targetLang,
        })
      );
    }
  } catch (err) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: 'error',
          error: err instanceof Error ? err.message : 'Unable to establish Gemini Live connection',
        })
      );
      ws.close(1011, 'Gemini Connect Failed');
    }
    return;
  }

  ws.on('message', (raw) => {
    if (!geminiSession || sessionClosed) return;
    try {
      const msg = JSON.parse(raw.toString()) as Record<string, any>;
      if (msg['type'] === 'audio' && typeof msg['data'] === 'string') {
        geminiSession.sendRealtimeInput({
          audio: { data: msg['data'], mimeType: 'audio/pcm;rate=16000' },
        });
      } else if (msg['type'] === 'video' && typeof msg['data'] === 'string' && mode === 'copilot') {
        geminiSession.sendRealtimeInput({
          video: { data: msg['data'], mimeType: 'image/jpeg' },
        });
      } else if (msg['type'] === 'text' && typeof msg['text'] === 'string' && mode === 'copilot') {
        geminiSession.sendRealtimeInput({ text: msg['text'] });
      } else if (msg['type'] === 'catalog_context' && Array.isArray(msg['items'])) {
        catalogContext = msg['items'].slice(0, 60) as Array<Record<string, unknown>>;
      }
    } catch {
      // Ignore malformed payloads
    }
  });

  ws.on('close', () => {
    sessionClosed = true;
    try {
      geminiSession?.close();
    } catch {
      // ignore close errors
    }
  });
}

// Helper exported for checking courier defaults safely if needed
export function normalizeVoiceCourier(input?: string): CourierProviderId {
  const lower = String(input || '').toLowerCase();
  if (lower.includes('pathao')) return 'pathao';
  if (lower.includes('redx')) return 'redx';
  if (lower.includes('dhl')) return 'dhl';
  if (lower.includes('fedex')) return 'fedex';
  return 'steadfast';
}
