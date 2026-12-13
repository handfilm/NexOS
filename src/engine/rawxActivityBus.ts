import { useEffect, useState } from 'react';
import { RAWX_LIVE_DOMAIN } from '../data/rawxHeavyTheme';

export type RawxActivityEventType =
  | 'STORY_VIEW'
  | 'REEL_SHUFFLE'
  | 'SECTION_UPDATED'
  | 'SKU_PUSHED'
  | 'THEME_PUBLISHED'
  | 'LIVE_DOMAIN_OPENED';

export interface RawxActivityEvent {
  id: string;
  type: RawxActivityEventType;
  timestampIso: string;
  timeDisplay: string;
  title: string;
  detail: string;
  routeOrSku: string;
  actor: string;
  tabId: string;
  source: 'cross_tab' | 'in_app' | 'seed' | 'simulation';
}

import {
  LOCKED_CORE_COUNTS,
  LOCKED_CORE_ORDERS,
  LOCKED_CORE_PRODUCTS,
} from '../data/lockedCodebaseCore';

export const RAWX_ACTIVITY_CHANNEL = 'rawx_admin_bus';
export const RAWX_ACTIVITY_STORAGE_KEY = 'rawx_activity_log_v2';
const MAX_ACTIVITY_EVENTS = 200;

const CURRENT_TAB_ID = `tab-${Math.random().toString(36).slice(2, 7)}`;

function formatTimeDisplay(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '00:00:00';
  }
}

function buildSeededRawxEvents(): RawxActivityEvent[] {
  const now = Date.now();
  const sampleOrder = LOCKED_CORE_ORDERS[0];
  const sampleProductA = LOCKED_CORE_PRODUCTS.find((p) => p.sku === 'HH-TEE-01-M') || LOCKED_CORE_PRODUCTS[0];
  const sampleProductB = LOCKED_CORE_PRODUCTS.find((p) => p.sku === 'HH-WLT-01') || LOCKED_CORE_PRODUCTS[1];

  const seeds: Omit<RawxActivityEvent, 'id' | 'timestampIso' | 'timeDisplay' | 'tabId'>[] = [
    {
      type: 'THEME_PUBLISHED',
      title: 'Codebase Core Connected to Admin OS',
      detail: `${LOCKED_CORE_COUNTS.products} SKUs · ${LOCKED_CORE_COUNTS.orders} orders · ${LOCKED_CORE_COUNTS.customers.toLocaleString()} customers`,
      routeOrSku: `${RAWX_LIVE_DOMAIN}/#main-hub`,
      actor: 'Codebase Vault',
      source: 'seed',
    },
    ...(sampleProductA
      ? [
          {
            type: 'SKU_PUSHED' as const,
            title: `${sampleProductA.title} Connected`,
            detail: `${sampleProductA.sku} · ৳${sampleProductA.priceBdt.toLocaleString()} · Stock ${sampleProductA.stock}`,
            routeOrSku: `SKU // ${sampleProductA.sku}`,
            actor: 'Catalog Ledger',
            source: 'seed' as const,
          },
        ]
      : []),
    {
      type: 'STORY_VIEW',
      title: 'Customer Directory Mounted Without Transformation',
      detail: `${LOCKED_CORE_COUNTS.customers.toLocaleString()} customer profiles loaded from codebase JSON`,
      routeOrSku: '/customers',
      actor: 'CRM Ledger',
      source: 'seed',
    },
    ...(sampleProductB
      ? [
          {
            type: 'REEL_SHUFFLE' as const,
            title: `${sampleProductB.title} Ready in Catalog`,
            detail: `${sampleProductB.sku} · ৳${sampleProductB.priceBdt.toLocaleString()} · ${sampleProductB.stock} units in stock`,
            routeOrSku: `SKU // ${sampleProductB.sku}`,
            actor: 'Inventory Ledger',
            source: 'seed' as const,
          },
        ]
      : []),
    {
      type: 'SECTION_UPDATED',
      title: 'Verified Supplier Directory Synced',
      detail: `${LOCKED_CORE_COUNTS.suppliers.toLocaleString()} garment & RMG suppliers active`,
      routeOrSku: '/suppliers',
      actor: 'Supplier Vault',
      source: 'seed',
    },
    ...(sampleOrder
      ? [
          {
            type: 'LIVE_DOMAIN_OPENED' as const,
            title: `Latest Order ${sampleOrder.orderNumber} Loaded`,
            detail: `${sampleOrder.customerName} · ${sampleOrder.totalDisplay} (${sampleOrder.status})`,
            routeOrSku: sampleOrder.orderNumber,
            actor: 'Orders Ledger',
            source: 'seed' as const,
          },
        ]
      : []),
  ];

  return seeds.map((s, idx) => {
    const ts = new Date(now - idx * 75_000).toISOString();
    return {
      ...s,
      id: `rawx-seed-${idx + 1}`,
      timestampIso: ts,
      timeDisplay: formatTimeDisplay(ts),
      tabId: 'core-seed',
    };
  });
}

let memCache: RawxActivityEvent[] | null = null;
const listeners = new Set<(events: RawxActivityEvent[]) => void>();
let channelInstance: BroadcastChannel | null = null;
let bridgeInitialized = false;

function readStorageEvents(): RawxActivityEvent[] {
  if (typeof window === 'undefined') return buildSeededRawxEvents();
  try {
    const raw = window.localStorage.getItem(RAWX_ACTIVITY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.slice(0, MAX_ACTIVITY_EVENTS);
      }
    }
  } catch {
    // Ignore storage read errors
  }
  const seeded = buildSeededRawxEvents();
  try {
    window.localStorage.setItem(RAWX_ACTIVITY_STORAGE_KEY, JSON.stringify(seeded));
  } catch {
    // Ignore storage write errors
  }
  return seeded;
}

function writeStorageEvents(list: RawxActivityEvent[]): RawxActivityEvent[] {
  const trimmed = list.slice(0, MAX_ACTIVITY_EVENTS);
  memCache = trimmed;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(RAWX_ACTIVITY_STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore quota errors
    }
  }
  return trimmed;
}

function notifyListeners(list: RawxActivityEvent[]) {
  listeners.forEach((fn) => {
    try {
      fn(list);
    } catch {
      // Ignore listener errors
    }
  });
}

function mergeIncomingEvent(evt: RawxActivityEvent) {
  const current = getRawxActivityEvents();
  if (current.some((e) => e.id === evt.id)) return;
  const normalized: RawxActivityEvent = {
    ...evt,
    source: evt.tabId !== CURRENT_TAB_ID ? 'cross_tab' : evt.source,
  };
  const next = writeStorageEvents([normalized, ...current]);
  notifyListeners(next);
}

function ensureBridgeInitialized() {
  if (bridgeInitialized || typeof window === 'undefined') return;
  bridgeInitialized = true;

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      channelInstance = new BroadcastChannel(RAWX_ACTIVITY_CHANNEL);
      channelInstance.onmessage = (msg: MessageEvent) => {
        const data = msg?.data;
        if (data && data.kind === 'RAWX_ACTIVITY_EVENT' && data.event) {
          mergeIncomingEvent(data.event as RawxActivityEvent);
        }
      };
    } catch {
      channelInstance = null;
    }
  }

  window.addEventListener('storage', (ev: StorageEvent) => {
    if (ev.key === RAWX_ACTIVITY_STORAGE_KEY && ev.newValue) {
      try {
        const parsed = JSON.parse(ev.newValue);
        if (Array.isArray(parsed)) {
          memCache = parsed.slice(0, MAX_ACTIVITY_EVENTS);
          notifyListeners(memCache);
        }
      } catch {
        // Ignore storage parse error
      }
    }
  });
}

export function getRawxActivityEvents(): RawxActivityEvent[] {
  ensureBridgeInitialized();
  if (!memCache) {
    memCache = readStorageEvents();
  }
  return memCache;
}

export function emitRawxActivity(input: {
  type: RawxActivityEventType;
  title: string;
  detail: string;
  routeOrSku: string;
  actor?: string;
  source?: RawxActivityEvent['source'];
}): RawxActivityEvent {
  ensureBridgeInitialized();
  const iso = new Date().toISOString();
  const evt: RawxActivityEvent = {
    id: `rawx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: input.type,
    timestampIso: iso,
    timeDisplay: formatTimeDisplay(iso),
    title: input.title,
    detail: input.detail,
    routeOrSku: input.routeOrSku,
    actor: input.actor || 'RAWx Admin OS',
    tabId: CURRENT_TAB_ID,
    source: input.source || 'in_app',
  };

  const current = getRawxActivityEvents();
  const next = writeStorageEvents([evt, ...current]);
  notifyListeners(next);

  if (channelInstance) {
    try {
      channelInstance.postMessage({ kind: 'RAWX_ACTIVITY_EVENT', event: evt });
    } catch {
      // Ignore BroadcastChannel post error
    }
  }

  return evt;
}

const SIMULATION_SCENARIOS: {
  type: RawxActivityEventType;
  title: string;
  detail: string;
  routeOrSku: string;
  actor: string;
}[] = [
  {
    type: 'STORY_VIEW',
    title: 'Buyer Opened RAWx Storefront Lookbook',
    detail: `Viewing ${LOCKED_CORE_PRODUCTS[0]?.sku || 'HH-WLT-01'} live product card`,
    routeOrSku: '/stories/lookbook',
    actor: 'RAWx Storefront',
  },
  {
    type: 'SKU_PUSHED',
    title: 'Codebase Catalog Verified Across Views',
    detail: `Serving ${LOCKED_CORE_COUNTS.products} SKUs & ${LOCKED_CORE_COUNTS.suppliers.toLocaleString()} suppliers`,
    routeOrSku: `SKU // ${LOCKED_CORE_PRODUCTS[0]?.sku || 'HH-WLT-01'}`,
    actor: 'Inventory Bridge',
  },
  {
    type: 'LIVE_DOMAIN_OPENED',
    title: 'Live Domain Bridge Synced',
    detail: `${LOCKED_CORE_COUNTS.customers.toLocaleString()} customers & ${LOCKED_CORE_COUNTS.orders} orders active`,
    routeOrSku: RAWX_LIVE_DOMAIN,
    actor: 'Native Bridge',
  },
];

let simCursor = 0;

export function simulateRandomRawxActivity(): RawxActivityEvent {
  const sample = SIMULATION_SCENARIOS[simCursor % SIMULATION_SCENARIOS.length];
  simCursor += 1;
  return emitRawxActivity({
    ...sample,
    source: 'simulation',
  });
}

export function subscribeRawxActivity(
  listener: (events: RawxActivityEvent[]) => void
): () => void {
  ensureBridgeInitialized();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useRawxActivityFeed(): RawxActivityEvent[] {
  const [events, setEvents] = useState<RawxActivityEvent[]>(() => getRawxActivityEvents());

  useEffect(() => {
    setEvents(getRawxActivityEvents());
    return subscribeRawxActivity((next) => setEvents([...next]));
  }, []);

  return events;
}
