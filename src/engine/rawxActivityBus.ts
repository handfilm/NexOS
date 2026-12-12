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

export const RAWX_ACTIVITY_CHANNEL = 'rawx_admin_bus';
export const RAWX_ACTIVITY_STORAGE_KEY = 'rawx_activity_log_v1';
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
  const seeds: Omit<RawxActivityEvent, 'id' | 'timestampIso' | 'timeDisplay' | 'tabId'>[] = [
    {
      type: 'THEME_PUBLISHED',
      title: 'RAWx Heavy Schema Synced to Storefront Edge',
      detail: '18 live stages & 36 locked SKUs published for D2C & B2B buyers',
      routeOrSku: `${RAWX_LIVE_DOMAIN}/#main-hub`,
      actor: 'RAWx Theme Studio',
      source: 'seed',
    },
    {
      type: 'SKU_PUSHED',
      title: 'Full-Grain Moto Jacket Bound to Hero Cinema',
      detail: 'RAWX-JKT-01 (1.4mm Full-Grain Cowhide · Gazipur LWG Gold)',
      routeOrSku: 'SKU // RAWX-JKT-01',
      actor: 'Catalog Sync',
      source: 'seed',
    },
    {
      type: 'STORY_VIEW',
      title: 'Visitor Opened Lookbook Story: Hide & 316L Steel',
      detail: 'Session routed from Tokyo B2B buyer cohort (15,265 CRM pool)',
      routeOrSku: '/stories/hide-and-316l-vault',
      actor: 'RAWx Storefront',
      source: 'seed',
    },
    {
      type: 'REEL_SHUFFLE',
      title: '3-Reel Sync Theater Stride Shuffled (+1/+200/+30)',
      detail: 'Motion plates cycled across 5-Rail Slider Cinema without duplicates',
      routeOrSku: '/stage/slider-cinema',
      actor: 'Living Autopilot',
      source: 'seed',
    },
    {
      type: 'SECTION_UPDATED',
      title: 'Atelier Spec Matrix Updated for Export MOQ',
      detail: 'Synced 2,761 Bengal tannery capacities & Savar hardware specs',
      routeOrSku: '/sections/atelier-spec-matrix',
      actor: 'Section Builder',
      source: 'seed',
    },
    {
      type: 'LIVE_DOMAIN_OPENED',
      title: 'Live Domain Preview Mounted Inside Admin',
      detail: 'Native in-app bridge connected to active HH-ORD-1042 showcase',
      routeOrSku: RAWX_LIVE_DOMAIN,
      actor: 'Native Browser',
      source: 'seed',
    },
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
    title: 'Buyer Opened Orthogonal Curve & Crack Editorial',
    detail: 'Engaged 42s with RAWX-BAG-07 lookbook · Tokyo D2C session',
    routeOrSku: '/stories/curves-and-cracks',
    actor: 'RAWx Storefront',
  },
  {
    type: 'REEL_SHUFFLE',
    title: '5-Rail Slider Cinema Frame Stride Updated',
    detail: 'Cycled high-res hide macro clips (+1/+200/+30 stride matrix)',
    routeOrSku: '/stage/5-rail-cinema',
    actor: 'Director Autopilot',
  },
  {
    type: 'SECTION_UPDATED',
    title: 'Hero Cinema Stage Copy & CTA Refined',
    detail: 'Updated trilingual overlay for RAWx Hide & Steel Autumn Drop',
    routeOrSku: '/sections/hero-cinema-stage',
    actor: 'Heavy Customizer',
  },
  {
    type: 'SKU_PUSHED',
    title: '316L Hardware Saddle Tote Pinned to Bento Matrix',
    detail: 'Synced stock & FOB tier from 2,761+ verified supplier catalog',
    routeOrSku: 'SKU // RAWX-BAG-07',
    actor: 'Inventory Bridge',
  },
  {
    type: 'THEME_PUBLISHED',
    title: 'RAWx Obsidian Token Pack Pushed Live',
    detail: 'Schema mirrored to rawx_active_schema_v1 for active merchants',
    routeOrSku: `${RAWX_LIVE_DOMAIN}/live-pack`,
    actor: 'Edge Publisher',
  },
  {
    type: 'LIVE_DOMAIN_OPENED',
    title: 'Cross-Tab Storefront Inspector Launched',
    detail: 'Live viewport synced across desktop & Android mobile stage',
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
