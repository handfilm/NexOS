import { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  Unsubscribe,
  writeBatch,
} from 'firebase/firestore';
import { INITIAL_DISCOUNTS, INITIAL_PAGES, MEDIA_POOL } from '../data/mockStoreData';
import { createInitialTemplates } from '../data/sectionsCatalog';
import { INITIAL_METAOBJECTS } from '../data/seedPlatform';
import { emitRawxActivity } from './rawxActivityBus';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { BranchId, StorePageRecord } from '../types/builder';
import {
  CloudSyncState,
  CmsCollectionKey,
  CmsCollectionRecord,
  CmsInventoryMovement,
  CmsMediaRecord,
  CmsMenuRecord,
  CmsMetaobjectEnvelope,
  CmsPageRecord,
  CmsPostRecord,
  CmsPriceRuleRecord,
  CmsRevisionEntry,
  CmsRevisionOperation,
  CmsTeamRole,
  CmsTeamRoleRecord,
  StoreThemeRecord,
  StorefrontSurfaceTheme,
} from '../types/cms';

export const OWNER_EMAIL = 'handfilm.ai@gmail.com';
export const OWNER_EMAILS = ['handfilm.ai@gmail.com', 'ayonf05@gmail.com'] as const;

export function isOwnerEmail(email?: string | null): boolean {
  if (!email) return false;
  return OWNER_EMAILS.includes(email.trim().toLowerCase() as (typeof OWNER_EMAILS)[number]);
}
const IDB_NAME = 'hh_unified_cms_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'cms';
const BROADCAST_NAME = 'hh_cms_universal_sync_v1';

export function normalizeEmailKey(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

export function toFirestoreSafeId(rawId: string): string {
  const cleaned = String(rawId || 'doc')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  return cleaned || `doc_${Date.now().toString(36)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function stripUndefinedDeep<T>(input: T): T {
  if (input === null || input === undefined) return input;
  if (Array.isArray(input)) {
    return input.map((v) => stripUndefinedDeep(v)) as unknown as T;
  }
  if (typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return input;
}

function compactRevisionSnapshot(record: Record<string, unknown>): Record<string, unknown> {
  const clone: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(record)) {
    if (v === undefined) continue;
    if (k === 'extraRaw' && v && typeof v === 'object') {
      clone[k] = { preservedKeys: Object.keys(v as Record<string, unknown>).slice(0, 25) };
      continue;
    }
    clone[k] = stripUndefinedDeep(v);
  }
  return clone;
}

// ============================================================================
// 1. INDEXEDDB PERSISTENCE FOR UNIFIED CMS & REVISIONS
// ============================================================================
function openCmsDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const database = req.result;
        if (!database.objectStoreNames.contains(IDB_STORE)) {
          database.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const database = await openCmsDb();
  if (!database) return null;
  return new Promise((resolve) => {
    try {
      const tx = database.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut(key: string, value: unknown): Promise<void> {
  const database = await openCmsDb();
  if (!database) return;
  return new Promise((resolve) => {
    try {
      const tx = database.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

// ============================================================================
// 2. INITIAL NON-DESTRUCTIVE SEEDING FROM EXISTING CODEBASE DEFINITIONS
// ============================================================================
function buildInitialCollections(): CmsCollectionRecord[] {
  const ts = nowIso();
  return [
    {
      id: 'col-rawx-heavyweight',
      title: 'RAWx 420 GSM Heavyweight Drop',
      handle: 'rawx-heavyweight',
      mode: 'automated',
      ruleTag: 'RAWx',
      ruleCategory: 'Tee',
      productIds: [],
      branchId: 'BD_D2C',
      status: 'active',
      description: 'Pre-shrunk heavyweight jersey & hoodie capsule.',
      version: 1,
      schemaVersion: 1,
      archived: false,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'col-leather-atelier',
      title: 'Dhaka Full-Grain Leathergoods',
      handle: 'leather-atelier',
      mode: 'automated',
      ruleCategory: 'Leather',
      productIds: [],
      branchId: 'ALL',
      status: 'active',
      description: 'Vegetable-tanned buffalo wallets, folios, belts & weekender bags.',
      version: 1,
      schemaVersion: 1,
      archived: false,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'col-export-b2b',
      title: 'EU & Japan Export Capsule',
      handle: 'eu-jp-export',
      mode: 'automated',
      ruleTag: 'Export',
      productIds: [],
      branchId: 'EU_WHOLESALE',
      status: 'active',
      description: 'REACH & EUDR audited wholesale catalog lines.',
      version: 1,
      schemaVersion: 1,
      archived: false,
      createdAt: ts,
      updatedAt: ts,
    },
  ];
}

function buildInitialPages(): CmsPageRecord[] {
  const ts = nowIso();
  return INITIAL_PAGES.map((p: StorePageRecord) => ({
    id: p.id,
    title: p.title,
    slug: p.handle,
    body: p.summary,
    template: p.template,
    status: p.visibility === 'Published' ? 'published' : 'draft',
    seoTitle: `${p.title} — HANDS & HEAD`,
    seoDescription: p.summary,
    version: 1,
    schemaVersion: 1,
    archived: false,
    createdAt: ts,
    updatedAt: ts,
  }));
}

function buildInitialPosts(): CmsPostRecord[] {
  const ts = nowIso();
  return [
    {
      id: 'post-savar-tanning',
      title: 'Vegetable-Tanning Benchmark: 1.8mm Buffalo Batch Notes',
      slug: '/journal/savar-veg-tan-benchmark',
      excerpt: 'Tannery drum logs, Chromium VI compliance, and burnished edge QC.',
      body: 'Full-grain hides from Savar Tannery Unit 04 undergo slow mimosa bark tanning followed by wax stuffing and 316L milled brass hardware assembly in Banani.',
      category: 'Atelier Dispatch',
      tags: ['Leathercraft', 'REACH', 'Savar'],
      featuredMediaUrl: MEDIA_POOL[1]?.url,
      status: 'published',
      seoTitle: 'Savar Vegetable-Tanning Benchmark — HANDS & HEAD',
      seoDescription: 'Full-grain buffalo caliper tolerances and EU REACH testing.',
      version: 1,
      schemaVersion: 1,
      archived: false,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'post-rawx-420-spec',
      title: 'Why 420 GSM Enzyme-Washed Loopback Holds Boxy Silhouette',
      slug: '/journal/rawx-420-gsm-loopback',
      excerpt: 'Shrinkage below 1.2% across Narayanganj knitting lines.',
      body: 'Every RAWx heavy fleece and boxy tee is compacted in Narayanganj before triple-needle seam finishing.',
      category: 'RAWx Engineering',
      tags: ['RAWx', '420 GSM', 'Knitwear'],
      featuredMediaUrl: MEDIA_POOL[2]?.url,
      status: 'published',
      seoTitle: 'RAWx 420 GSM Loopback Spec — HANDS & HEAD',
      seoDescription: 'Yarn count, compaction spec, and boxy cut grading.',
      version: 1,
      schemaVersion: 1,
      archived: false,
      createdAt: ts,
      updatedAt: ts,
    },
  ];
}

function buildInitialMedia(): CmsMediaRecord[] {
  const ts = nowIso();
  return MEDIA_POOL.map((m) => ({
    id: m.id,
    title: m.title,
    url: m.url,
    altText: m.title,
    kind: m.kind,
    aspect: m.aspect,
    brand: m.brand,
    specTag: m.specTag,
    durationSec: m.durationSec,
    version: 1,
    schemaVersion: 1,
    archived: false,
    createdAt: ts,
    updatedAt: ts,
  }));
}

function buildInitialMenus(): CmsMenuRecord[] {
  const ts = nowIso();
  return [
    {
      id: 'menu-header-primary',
      name: 'Main Storefront Header',
      location: 'header',
      items: [
        { id: 'mi-1', label: 'Drops', labelBn: 'ড্রপস', url: '/collections/rawx', targetType: 'collection' },
        { id: 'mi-2', label: 'Leathergoods', labelBn: 'লেদারগুডস', url: '/collections/leather', targetType: 'collection' },
        { id: 'mi-3', label: 'Atelier Film', labelBn: 'স্টুডিও ফিল্ম', url: '/pages/atelier-film', targetType: 'page' },
        { id: 'mi-4', label: 'Journal', labelBn: 'জার্নাল', url: '/journal/savar-veg-tan-benchmark', targetType: 'post' },
      ],
      version: 1,
      schemaVersion: 1,
      archived: false,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'menu-footer-ops',
      name: 'Footer Legal & Export',
      location: 'footer',
      items: [
        { id: 'mi-f1', label: 'EU REACH Dossier', labelBn: 'ইইউ ডসিয়ার', url: '/pages/compliance', targetType: 'page' },
        { id: 'mi-f2', label: 'Wholesale Inquiry', labelBn: 'হোলসেল', url: '/pages/wholesale', targetType: 'page' },
      ],
      version: 1,
      schemaVersion: 1,
      archived: false,
      createdAt: ts,
      updatedAt: ts,
    },
  ];
}

function buildInitialMetaobjects(): CmsMetaobjectEnvelope[] {
  const ts = nowIso();
  return INITIAL_METAOBJECTS.map((m) => ({
    id: m.id,
    handle: m.handle,
    kind: m.kind,
    title: m.title,
    titleBn: m.titleBn,
    status: m.status,
    fields: m.fields,
    version: 1,
    schemaVersion: 1,
    archived: false,
    createdAt: ts,
    updatedAt: ts,
  }));
}

function buildInitialPriceRules(): CmsPriceRuleRecord[] {
  const ts = nowIso();
  return INITIAL_DISCOUNTS.map((d) => {
    const numMatch = d.valueLabel.match(/\d+(\.\d+)?/);
    const val = numMatch ? Number(numMatch[0]) : 10;
    const ruleKind: CmsPriceRuleRecord['ruleKind'] =
      d.type === 'B2B Volume Tier' ? 'b2b_tier' : 'promo_code';
    const discountType: CmsPriceRuleRecord['discountType'] =
      d.type === 'Fixed BDT' ? 'fixed_bdt' : 'percentage';
    return {
      id: d.id,
      title: d.title,
      code: d.code,
      ruleKind,
      discountType,
      discountValue: val,
      minMoq: d.minRequirement.includes('units')
        ? Number(d.minRequirement.replace(/\D/g, '')) || undefined
        : undefined,
      minSpendBdt: d.minRequirement.includes('৳')
        ? Number(d.minRequirement.replace(/\D/g, '')) || undefined
        : undefined,
      branchScope: d.branchScope,
      customerSegment: d.branchScope === 'EU_WHOLESALE' ? 'EU Distributor' : 'All',
      active: d.active,
      redemptions: d.redemptions,
      version: 1,
      schemaVersion: 1,
      archived: false,
      createdAt: ts,
      updatedAt: ts,
    };
  });
}

function buildInitialStoreThemes(): StoreThemeRecord[] {
  const ts = nowIso();
  const baseTemplates = createInitialTemplates();
  return [
    {
      id: 'theme-rawx-live',
      name: 'RAWx Obsidian Live',
      author: 'HANDS & HEAD Studio',
      displayVersion: 'v4.2',
      status: 'live',
      previewImageId: 'media-atelier-hero',
      headerGroup: {
        announcementEnabled: true,
        announcementTextEn: 'Free Dhaka express delivery over ৳5,000 · RAWx 420 GSM Drop Live',
        announcementTextBn: '৫,০০০ টাকার উপরে ফ্রি ঢাকা এক্সপ্রেস ডেলিভারি · RAWx ৪২০ GSM ড্রপ লাইভ',
        announcementUrl: '/collections/rawx',
        announcementDismissible: true,
        stickyHeader: true,
        brandTitleEn: 'HANDS & HEAD × RAWx',
        brandTitleBn: 'হ্যান্ডস অ্যান্ড হেড × RAWx',
        menuId: 'menu-header-primary',
        showSearch: true,
        showBag: true,
        showLanguageSwitch: true,
      },
      footerGroup: {
        menuId: 'menu-footer-ops',
        brandBlurbEn: 'Dhaka flagship leatherwork & 420 GSM heavyweight garments.',
        brandBlurbBn: 'ঢাকা ফ্ল্যাগশিপ ফুল-গ্রেইন লেদার ও ৪২০ GSM হেভিওয়েট গার্মেন্টস স্টুডিও।',
        showNewsletter: true,
        newsletterTitleEn: 'Private Drop Access',
        newsletterTitleBn: 'প্রাইভেট ড্রপ অ্যাক্সেস',
        copyrightText: '© 2026 HANDS & HEAD × RAWx · Dhaka',
        showBranchBadge: true,
      },
      themeSettings: {
        surfaceTheme: 'obsidian_dark',
        accentHex: '#e11d48',
        buttonRadius: 'soft',
        cardAspect: '3:4',
        defaultStoreLocale: 'bn',
        currencySymbol: '৳',
        freeDeliveryThresholdBdt: 5000,
        codEnabled: true,
        nagadEnabled: true,
        seoTitleBn: 'হ্যান্ডস অ্যান্ড হেড × RAWx · ঢাকা ফ্ল্যাগশিপ স্টোর',
        seoTitleEn: 'HANDS & HEAD × RAWx · Dhaka Flagship Store',
      },
      templates: baseTemplates,
      publishedAt: ts,
      version: 1,
      schemaVersion: 1,
      archived: false,
      createdAt: ts,
      updatedAt: ts,
    },
    {
      id: 'theme-dhaka-chalk-draft',
      name: 'Dhaka Editorial Chalk (Draft)',
      author: 'HANDS & HEAD Studio',
      displayVersion: 'v1.4',
      status: 'draft',
      previewImageId: 'media-handfilm-bench',
      headerGroup: {
        announcementEnabled: true,
        announcementTextEn: 'Atelier Archive Capsule · Crafted in Banani & Savar',
        announcementTextBn: 'অ্যাটেলিয়ার আর্কাইভ ক্যাপসুল · বনানী ও সাভার কারখানায় তৈরি',
        announcementUrl: '/collections/leather',
        announcementDismissible: true,
        stickyHeader: true,
        brandTitleEn: 'HANDS & HEAD',
        brandTitleBn: 'হ্যান্ডস অ্যান্ড হেড',
        menuId: 'menu-header-primary',
        showSearch: true,
        showBag: true,
        showLanguageSwitch: true,
      },
      footerGroup: {
        menuId: 'menu-footer-ops',
        brandBlurbEn: 'Small-batch vegetable-tanned buffalo hide for Dhaka, Tokyo, and Europe.',
        brandBlurbBn: 'ঢাকা, টোকিও ও ইউরোপের জন্য ক্ষুদ্র-ব্যাচ ভেজ-ট্যান চামড়া ও প্রিমিয়াম নিটওয়্যার।',
        showNewsletter: true,
        newsletterTitleEn: 'Receive Dispatch Notes',
        newsletterTitleBn: 'নতুন ড্রপ আপডেট পান',
        copyrightText: '© 2026 HANDS & HEAD Atelier',
        showBranchBadge: true,
      },
      themeSettings: {
        surfaceTheme: 'dhaka_chalk',
        accentHex: '#18181b',
        buttonRadius: 'sharp',
        cardAspect: '4:3',
        defaultStoreLocale: 'bn',
        currencySymbol: '৳',
        freeDeliveryThresholdBdt: 5000,
        codEnabled: true,
        nagadEnabled: true,
        seoTitleBn: 'হ্যান্ডস অ্যান্ড হেড অ্যাটেলিয়ার এডিটোরিয়াল',
        seoTitleEn: 'HANDS & HEAD Atelier Editorial',
      },
      templates: baseTemplates,
      publishedAt: null,
      version: 1,
      schemaVersion: 1,
      archived: false,
      createdAt: ts,
      updatedAt: ts,
    },
  ];
}

// ============================================================================
// 3. GATEWAY STATE & CLOUD BRIDGE
// ============================================================================
export interface VaultCloudBridge {
  mergeCloudRecords: (
    entity: 'orders' | 'products' | 'customers' | 'suppliers',
    records: Record<string, unknown>[]
  ) => void;
}

let vaultBridge: VaultCloudBridge | null = null;
export function registerVaultCloudBridge(bridge: VaultCloudBridge) {
  vaultBridge = bridge;
}

export interface CmsGatewayState {
  booted: boolean;
  authReady: boolean;
  userEmail: string | null;
  userUid: string | null;
  displayName: string | null;
  role: CmsTeamRole | null;
  syncState: CloudSyncState;
  lastCloudSyncAt: string | null;
  lastError: string | null;
  collections: CmsCollectionRecord[];
  pages: CmsPageRecord[];
  posts: CmsPostRecord[];
  media: CmsMediaRecord[];
  menus: CmsMenuRecord[];
  metaobjects: CmsMetaobjectEnvelope[];
  priceRules: CmsPriceRuleRecord[];
  storeThemes: StoreThemeRecord[];
  activeEditorThemeId: string;
  inventoryMovements: CmsInventoryMovement[];
  teamRoles: CmsTeamRoleRecord[];
  revisionsByKey: Record<string, CmsRevisionEntry[]>;
}

const initialStoreThemes = buildInitialStoreThemes();

const gatewayState: CmsGatewayState = {
  booted: false,
  authReady: false,
  userEmail: null,
  userUid: null,
  displayName: null,
  role: null,
  syncState: 'local_only',
  lastCloudSyncAt: null,
  lastError: null,
  collections: buildInitialCollections(),
  pages: buildInitialPages(),
  posts: buildInitialPosts(),
  media: buildInitialMedia(),
  menus: buildInitialMenus(),
  metaobjects: buildInitialMetaobjects(),
  priceRules: buildInitialPriceRules(),
  storeThemes: initialStoreThemes,
  activeEditorThemeId: initialStoreThemes[0].id,
  inventoryMovements: [],
  teamRoles: [
    {
      id: normalizeEmailKey(OWNER_EMAIL),
      email: OWNER_EMAIL,
      displayName: 'Rakib Himon',
      role: 'owner',
      active: true,
      invitedByEmail: OWNER_EMAIL,
      createdAt: '2026-10-01T00:00:00Z',
      updatedAt: '2026-10-01T00:00:00Z',
    },
  ],
  revisionsByKey: {},
};

const gatewayListeners = new Set<() => void>();
let gatewayTick = 0;
let broadcastChannel: BroadcastChannel | null = null;
let firestoreUnsubs: Unsubscribe[] = [];
let bootStarted = false;

function notifyGateway() {
  gatewayTick += 1;
  gatewayListeners.forEach((fn) => fn());
}

export function getCmsPermissions(role: CmsTeamRole | null, userEmail: string | null) {
  const isOwner = isOwnerEmail(userEmail);
  const effRole: CmsTeamRole = isOwner ? 'owner' : role || 'viewer';
  return {
    isOwner,
    effectiveRole: userEmail ? effRole : ('owner' as CmsTeamRole), // local-first editing allowed in offline browser cache, cloud push gated by Firebase Auth
    cloudWriteAuthorized: Boolean(userEmail && (isOwner || (role && role !== 'viewer'))),
    canViewCms: true,
    canAdmin: isOwner || role === 'owner' || role === 'admin',
    canEditCommerce: isOwner || !userEmail || role === 'owner' || role === 'admin' || role === 'fulfillment',
    canEditEditorial: isOwner || !userEmail || role === 'owner' || role === 'admin' || role === 'editor',
  };
}

function broadcastUpdate(topic: string, payload?: unknown) {
  if (!broadcastChannel) return;
  try {
    broadcastChannel.postMessage({ topic, payload, at: Date.now() });
  } catch {
    // Ignore post errors
  }
}

function detachCloudListeners() {
  firestoreUnsubs.forEach((u) => {
    try {
      u();
    } catch {
      // ignore
    }
  });
  firestoreUnsubs = [];
}

function mergeById<T extends { id: string; updatedAt?: string | null }>(
  existing: T[],
  incoming: T[]
): T[] {
  if (incoming.length === 0) return existing;
  const map = new Map<string, T>();
  existing.forEach((item) => map.set(item.id, item));
  incoming.forEach((item) => {
    const prev = map.get(item.id);
    if (!prev) {
      map.set(item.id, item);
      return;
    }
    const prevTime = prev.updatedAt ? Date.parse(prev.updatedAt) : 0;
    const nextTime = item.updatedAt ? Date.parse(item.updatedAt) : 0;
    if (nextTime >= prevTime) {
      map.set(item.id, { ...prev, ...item });
    }
  });
  return Array.from(map.values());
}

function setCollectionItems<T extends { id: string }>(
  col: CmsCollectionKey,
  items: T[],
  persistIdb = true
) {
  if (col === 'collections') gatewayState.collections = items as unknown as CmsCollectionRecord[];
  if (col === 'cms_pages') gatewayState.pages = items as unknown as CmsPageRecord[];
  if (col === 'cms_posts') gatewayState.posts = items as unknown as CmsPostRecord[];
  if (col === 'cms_media') gatewayState.media = items as unknown as CmsMediaRecord[];
  if (col === 'cms_menus') gatewayState.menus = items as unknown as CmsMenuRecord[];
  if (col === 'cms_metaobjects') gatewayState.metaobjects = items as unknown as CmsMetaobjectEnvelope[];
  if (col === 'price_rules') gatewayState.priceRules = items as unknown as CmsPriceRuleRecord[];
  if (col === 'store_themes') gatewayState.storeThemes = items as unknown as StoreThemeRecord[];

  if (persistIdb) {
    void idbPut(col, items);
  }
}

function getCollectionItems<T extends { id: string }>(col: CmsCollectionKey): T[] {
  if (col === 'collections') return gatewayState.collections as unknown as T[];
  if (col === 'cms_pages') return gatewayState.pages as unknown as T[];
  if (col === 'cms_posts') return gatewayState.posts as unknown as T[];
  if (col === 'cms_media') return gatewayState.media as unknown as T[];
  if (col === 'cms_menus') return gatewayState.menus as unknown as T[];
  if (col === 'cms_metaobjects') return gatewayState.metaobjects as unknown as T[];
  if (col === 'price_rules') return gatewayState.priceRules as unknown as T[];
  if (col === 'store_themes') return gatewayState.storeThemes as unknown as T[];
  return [];
}

async function resolveTeamRole(user: User): Promise<CmsTeamRole | null> {
  const email = (user.email || '').trim().toLowerCase();
  if (!email) return null;
  if (isOwnerEmail(email)) return 'owner';
  try {
    const key = normalizeEmailKey(email);
    const snap = await getDoc(doc(db, 'team_roles', key));
    if (snap.exists()) {
      const data = snap.data() as CmsTeamRoleRecord;
      if (data.active) return data.role;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'team_roles');
  }
  return null;
}

function attachCloudListeners(role: CmsTeamRole, userEmail: string) {
  detachCloudListeners();
  gatewayState.syncState = 'syncing';
  notifyGateway();

  const subscribeCol = <T extends { id: string; updatedAt?: string | null }>(
    colName: CmsCollectionKey,
    onRows: (rows: T[]) => void
  ) => {
    try {
      const q = query(collection(db, colName), orderBy('updatedAt', 'desc'), limit(100));
      const unsub = onSnapshot(
        q,
        (snap) => {
          const rows = snap.docs.map((d) => d.data() as T);
          if (rows.length > 0) {
            onRows(rows);
            gatewayState.lastCloudSyncAt = nowIso();
          }
          gatewayState.syncState = 'synced';
          gatewayState.lastError = null;
          notifyGateway();
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, colName);
          gatewayState.syncState = 'local_only';
          notifyGateway();
        }
      );
      firestoreUnsubs.push(unsub);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, colName);
    }
  };

  subscribeCol<CmsCollectionRecord>('collections', (rows) => {
    setCollectionItems('collections', mergeById(gatewayState.collections, rows));
  });
  subscribeCol<CmsPageRecord>('cms_pages', (rows) => {
    setCollectionItems('cms_pages', mergeById(gatewayState.pages, rows));
  });
  subscribeCol<CmsPostRecord>('cms_posts', (rows) => {
    setCollectionItems('cms_posts', mergeById(gatewayState.posts, rows));
  });
  subscribeCol<CmsMediaRecord>('cms_media', (rows) => {
    setCollectionItems('cms_media', mergeById(gatewayState.media, rows));
  });
  subscribeCol<CmsMenuRecord>('cms_menus', (rows) => {
    setCollectionItems('cms_menus', mergeById(gatewayState.menus, rows));
  });
  subscribeCol<CmsMetaobjectEnvelope>('cms_metaobjects', (rows) => {
    setCollectionItems('cms_metaobjects', mergeById(gatewayState.metaobjects, rows));
  });
  subscribeCol<CmsPriceRuleRecord>('price_rules', (rows) => {
    setCollectionItems('price_rules', mergeById(gatewayState.priceRules, rows));
  });
  subscribeCol<StoreThemeRecord>('store_themes', (rows) => {
    setCollectionItems('store_themes', mergeById(gatewayState.storeThemes, rows));
  });

  // Inventory movements ledger
  try {
    const mvQ = query(collection(db, 'inventory_movements'), orderBy('createdAt', 'desc'), limit(100));
    firestoreUnsubs.push(
      onSnapshot(
        mvQ,
        (snap) => {
          const rows = snap.docs.map((d) => d.data() as CmsInventoryMovement);
          if (rows.length > 0) {
            const map = new Map<string, CmsInventoryMovement>();
            gatewayState.inventoryMovements.forEach((m) => map.set(m.id, m));
            rows.forEach((m) => map.set(m.id, m));
            gatewayState.inventoryMovements = Array.from(map.values())
              .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
              .slice(0, 300);
            void idbPut('inventory_movements', gatewayState.inventoryMovements);
            notifyGateway();
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'inventory_movements')
      )
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'inventory_movements');
  }

  // Commerce delta listeners (orders, products, suppliers + customers for authorized roles)
  const attachVaultEntity = (entity: 'orders' | 'products' | 'suppliers' | 'customers') => {
    try {
      const q = query(collection(db, entity), orderBy('updatedAt', 'desc'), limit(100));
      firestoreUnsubs.push(
        onSnapshot(
          q,
          (snap) => {
            const docs = snap.docs.map((d) => d.data() as Record<string, unknown>);
            if (docs.length > 0 && vaultBridge) {
              vaultBridge.mergeCloudRecords(entity, docs);
              gatewayState.lastCloudSyncAt = nowIso();
              gatewayState.syncState = 'synced';
              notifyGateway();
            }
          },
          (err) => handleFirestoreError(err, OperationType.LIST, entity)
        )
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, entity);
    }
  };

  attachVaultEntity('orders');
  attachVaultEntity('products');
  attachVaultEntity('suppliers');
  if (isOwnerEmail(userEmail) || role === 'owner' || role === 'admin' || role === 'fulfillment') {
    attachVaultEntity('customers');
  }

  if (isOwnerEmail(userEmail) || role === 'owner' || role === 'admin') {
    try {
      const trQ = query(collection(db, 'team_roles'), limit(100));
      firestoreUnsubs.push(
        onSnapshot(
          trQ,
          (snap) => {
            const rows = snap.docs.map((d) => d.data() as CmsTeamRoleRecord);
            const map = new Map<string, CmsTeamRoleRecord>();
            gatewayState.teamRoles.forEach((r) => map.set(r.id, r));
            rows.forEach((r) => map.set(r.id, r));
            gatewayState.teamRoles = Array.from(map.values());
            void idbPut('team_roles', gatewayState.teamRoles);
            notifyGateway();
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'team_roles')
        )
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'team_roles');
    }
  }
}

async function hydrateGatewayFromIdb() {
  const [cols, pages, posts, media, menus, metas, rules, themes, activeThemeId, moves, roles, revs] = await Promise.all([
    idbGet<CmsCollectionRecord[]>('collections'),
    idbGet<CmsPageRecord[]>('cms_pages'),
    idbGet<CmsPostRecord[]>('cms_posts'),
    idbGet<CmsMediaRecord[]>('cms_media'),
    idbGet<CmsMenuRecord[]>('cms_menus'),
    idbGet<CmsMetaobjectEnvelope[]>('cms_metaobjects'),
    idbGet<CmsPriceRuleRecord[]>('price_rules'),
    idbGet<StoreThemeRecord[]>('store_themes'),
    idbGet<string>('activeEditorThemeId'),
    idbGet<CmsInventoryMovement[]>('inventory_movements'),
    idbGet<CmsTeamRoleRecord[]>('team_roles'),
    idbGet<Record<string, CmsRevisionEntry[]>>('revisionsByKey'),
  ]);

  if (Array.isArray(cols) && cols.length > 0) gatewayState.collections = cols;
  if (Array.isArray(pages) && pages.length > 0) gatewayState.pages = pages;
  if (Array.isArray(posts) && posts.length > 0) gatewayState.posts = posts;
  if (Array.isArray(media) && media.length > 0) gatewayState.media = media;
  if (Array.isArray(menus) && menus.length > 0) gatewayState.menus = menus;
  if (Array.isArray(metas) && metas.length > 0) gatewayState.metaobjects = metas;
  if (Array.isArray(rules) && rules.length > 0) gatewayState.priceRules = rules;
  if (Array.isArray(themes) && themes.length > 0) gatewayState.storeThemes = themes;
  if (activeThemeId && gatewayState.storeThemes.some((t) => t.id === activeThemeId)) {
    gatewayState.activeEditorThemeId = activeThemeId;
  }
  if (Array.isArray(moves) && moves.length > 0) gatewayState.inventoryMovements = moves;
  if (Array.isArray(roles) && roles.length > 0) gatewayState.teamRoles = roles;
  if (revs && typeof revs === 'object') gatewayState.revisionsByKey = revs;
  gatewayState.booted = true;
  notifyGateway();
}

export function ensureCmsGatewayBooted() {
  if (bootStarted) return;
  bootStarted = true;
  void hydrateGatewayFromIdb();

  if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
    try {
      broadcastChannel = new BroadcastChannel(BROADCAST_NAME);
      broadcastChannel.onmessage = (ev) => {
        if (ev?.data?.topic === 'CMS_SYNC_REFRESH') {
          void hydrateGatewayFromIdb();
        }
      };
    } catch {
      broadcastChannel = null;
    }
  }

  onAuthStateChanged(auth, async (user) => {
    gatewayState.authReady = true;
    if (!user || !user.email) {
      gatewayState.userEmail = null;
      gatewayState.userUid = null;
      gatewayState.displayName = null;
      gatewayState.role = null;
      gatewayState.syncState = 'local_only';
      detachCloudListeners();
      notifyGateway();
      return;
    }

    gatewayState.userEmail = user.email;
    gatewayState.userUid = user.uid;
    gatewayState.displayName = user.displayName || user.email.split('@')[0];
    const resolved = await resolveTeamRole(user);
    gatewayState.role = resolved;
    if (resolved) {
      attachCloudListeners(resolved, user.email);
    } else {
      gatewayState.syncState = 'local_only';
      detachCloudListeners();
    }
    notifyGateway();
  });
}

// ============================================================================
// 4. ATOMIC FIRESTORE WRITE + IMMUTABLE REVISION SNAPSHOT ENGINE
// ============================================================================
function recordLocalRevision(
  col: CmsCollectionKey,
  docId: string,
  entry: CmsRevisionEntry
) {
  const key = `${col}:${docId}`;
  const list = gatewayState.revisionsByKey[key] || [];
  gatewayState.revisionsByKey = {
    ...gatewayState.revisionsByKey,
    [key]: [entry, ...list].slice(0, 50),
  };
  void idbPut('revisionsByKey', gatewayState.revisionsByKey);
}

export async function syncEntityWriteToCloudWithRevision(params: {
  collection: CmsCollectionKey;
  docId: string;
  payload: Record<string, unknown>;
  operation: CmsRevisionOperation;
  changedFields: string[];
}): Promise<{ syncedToCloud: boolean; revision: CmsRevisionEntry }> {
  ensureCmsGatewayBooted();
  const safeId = toFirestoreSafeId(params.docId);
  const ts = nowIso();
  const version = typeof params.payload.version === 'number' ? params.payload.version : 1;
  const actorUid = gatewayState.userUid || auth.currentUser?.uid || 'local-operator';
  const actorEmail = gatewayState.userEmail || auth.currentUser?.email || 'local@handsandhead.com';
  const revId = `rev_${String(version).padStart(4, '0')}_${Date.now().toString(36)}`;

  const envelopePayload = stripUndefinedDeep({
    ...params.payload,
    id: String(params.payload.id || params.docId).slice(0, 128),
    version,
    schemaVersion: 1,
    updatedAt: ts,
    updatedByUid: actorUid,
    updatedByEmail: actorEmail,
  });

  const revision: CmsRevisionEntry = {
    id: revId,
    collection: params.collection,
    docId: safeId,
    version,
    operation: params.operation,
    snapshot: compactRevisionSnapshot(envelopePayload),
    changedFields: params.changedFields,
    actorUid,
    actorEmail,
    createdAt: ts,
  };

  recordLocalRevision(params.collection, params.docId, revision);
  if (safeId !== params.docId) {
    recordLocalRevision(params.collection, safeId, revision);
  }

  const perms = getCmsPermissions(gatewayState.role, gatewayState.userEmail);
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified || !perms.cloudWriteAuthorized) {
    notifyGateway();
    return { syncedToCloud: false, revision };
  }

  const isEditorial =
    params.collection === 'cms_pages' ||
    params.collection === 'cms_posts' ||
    params.collection === 'cms_media' ||
    params.collection === 'cms_menus' ||
    params.collection === 'cms_metaobjects' ||
    params.collection === 'store_themes';

  if (isEditorial && !perms.canEditEditorial) {
    notifyGateway();
    return { syncedToCloud: false, revision };
  }
  if (!isEditorial && !perms.canEditCommerce) {
    notifyGateway();
    return { syncedToCloud: false, revision };
  }

  try {
    gatewayState.syncState = 'syncing';
    notifyGateway();
    const batch = writeBatch(db);
    const entityRef = doc(db, params.collection, safeId);
    const revRef = doc(db, params.collection, safeId, 'revisions', revId);
    batch.set(entityRef, envelopePayload, { merge: true });
    batch.set(revRef, revision);
    await batch.commit();
    gatewayState.syncState = 'synced';
    gatewayState.lastCloudSyncAt = nowIso();
    gatewayState.lastError = null;
    broadcastUpdate('CMS_SYNC_REFRESH');
    notifyGateway();
    return { syncedToCloud: true, revision };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${params.collection}/${safeId}`);
    gatewayState.syncState = 'error';
    gatewayState.lastError = err instanceof Error ? err.message : 'Cloud sync failed';
    notifyGateway();
    return { syncedToCloud: false, revision };
  }
}

export async function saveCmsRecord<T extends { id: string; version?: number; createdAt?: string | null }>(
  col: CmsCollectionKey,
  record: T,
  operation?: CmsRevisionOperation
): Promise<T> {
  ensureCmsGatewayBooted();
  const list = getCollectionItems<T>(col);
  const existing = list.find((x) => x.id === record.id);
  const ts = nowIso();
  const nextVersion = existing ? (existing.version || 1) + 1 : record.version || 1;
  const effOp: CmsRevisionOperation = operation || (existing ? 'update' : 'create');

  const merged = stripUndefinedDeep({
    ...existing,
    ...record,
    version: nextVersion,
    schemaVersion: 1,
    archived: (record as Record<string, unknown>).archived ?? (existing as Record<string, unknown> | undefined)?.archived ?? false,
    createdAt: record.createdAt || existing?.createdAt || ts,
    updatedAt: ts,
    updatedByUid: gatewayState.userUid || 'local-operator',
    updatedByEmail: gatewayState.userEmail || 'local@handsandhead.com',
  }) as T;

  const nextList = existing
    ? list.map((x) => (x.id === merged.id ? merged : x))
    : [merged, ...list];

  setCollectionItems(col, nextList, true);
  broadcastUpdate('CMS_SYNC_REFRESH');
  notifyGateway();

  const changedFields = existing
    ? Object.keys(record).filter((k) => JSON.stringify((existing as Record<string, unknown>)[k]) !== JSON.stringify((record as Record<string, unknown>)[k]))
    : Object.keys(record);

  void syncEntityWriteToCloudWithRevision({
    collection: col,
    docId: merged.id,
    payload: merged as unknown as Record<string, unknown>,
    operation: effOp,
    changedFields,
  });

  emitRawxActivity({
    type: 'SECTION_UPDATED',
    title: `${effOp === 'create' ? 'Created' : effOp === 'archive' ? 'Archived' : effOp === 'restore' ? 'Restored' : 'Saved'} in ${col}`,
    detail: `${String((merged as Record<string, unknown>).title || (merged as Record<string, unknown>).name || merged.id)} · v${nextVersion}`,
    routeOrSku: `CMS // ${col}/${merged.id}`,
    actor: gatewayState.userEmail || 'Unified CMS',
  });

  return merged;
}

export async function archiveCmsRecord(col: CmsCollectionKey, id: string): Promise<void> {
  ensureCmsGatewayBooted();
  const list = getCollectionItems<{ id: string; archived?: boolean; version?: number }>(col);
  const target = list.find((x) => x.id === id);
  if (!target) return;
  await saveCmsRecord(
    col,
    {
      ...target,
      archived: true,
      archivedAt: nowIso(),
      archivedByUid: gatewayState.userUid || 'local-operator',
    },
    'archive'
  );
}

export async function restoreCmsRecord(col: CmsCollectionKey, id: string): Promise<void> {
  ensureCmsGatewayBooted();
  const list = getCollectionItems<{ id: string; archived?: boolean; version?: number }>(col);
  const target = list.find((x) => x.id === id);
  if (!target) return;
  await saveCmsRecord(
    col,
    {
      ...target,
      archived: false,
      archivedAt: null,
      archivedByUid: null,
    },
    'restore'
  );
}

export async function fetchRevisionsForDoc(
  col: CmsCollectionKey,
  docId: string
): Promise<CmsRevisionEntry[]> {
  ensureCmsGatewayBooted();
  const localKey = `${col}:${docId}`;
  const safeId = toFirestoreSafeId(docId);
  const safeKey = `${col}:${safeId}`;
  const localEntries = [
    ...(gatewayState.revisionsByKey[localKey] || []),
    ...(safeKey !== localKey ? gatewayState.revisionsByKey[safeKey] || [] : []),
  ];

  const byId = new Map<string, CmsRevisionEntry>();
  localEntries.forEach((r) => byId.set(r.id, r));

  if (auth.currentUser?.emailVerified) {
    try {
      const q = query(
        collection(db, col, safeId, 'revisions'),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
      const snap = await getDocs(q);
      snap.docs.forEach((d) => {
        const rev = d.data() as CmsRevisionEntry;
        byId.set(rev.id, rev);
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `${col}/${safeId}/revisions`);
    }
  }

  const merged = Array.from(byId.values()).sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || '')
  );
  gatewayState.revisionsByKey = {
    ...gatewayState.revisionsByKey,
    [localKey]: merged,
  };
  void idbPut('revisionsByKey', gatewayState.revisionsByKey);
  notifyGateway();
  return merged;
}

export async function logInventoryMovement(input: {
  productId: string;
  sku: string;
  branchId: Exclude<BranchId, 'ALL'>;
  delta: number;
  previousQty: number;
  nextQty: number;
  reason: string;
}): Promise<CmsInventoryMovement> {
  ensureCmsGatewayBooted();
  const ts = nowIso();
  const mv: CmsInventoryMovement = {
    id: `mv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    productId: input.productId,
    sku: input.sku,
    branchId: input.branchId,
    delta: input.delta,
    previousQty: input.previousQty,
    nextQty: input.nextQty,
    reason: input.reason,
    actorEmail: gatewayState.userEmail || 'local@handsandhead.com',
    createdAt: ts,
  };
  gatewayState.inventoryMovements = [mv, ...gatewayState.inventoryMovements].slice(0, 300);
  void idbPut('inventory_movements', gatewayState.inventoryMovements);
  broadcastUpdate('CMS_SYNC_REFRESH');
  notifyGateway();

  const perms = getCmsPermissions(gatewayState.role, gatewayState.userEmail);
  if (auth.currentUser?.emailVerified && perms.canEditCommerce && perms.cloudWriteAuthorized) {
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'inventory_movements', toFirestoreSafeId(mv.id)), stripUndefinedDeep(mv));
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'inventory_movements');
    }
  }
  return mv;
}

// ============================================================================
// 5. TEAM ROLES RBAC MANAGEMENT
// ============================================================================
export async function upsertTeamRole(input: {
  email: string;
  displayName?: string;
  role: CmsTeamRole;
  active: boolean;
}): Promise<{ ok: boolean; error?: string; record?: CmsTeamRoleRecord }> {
  ensureCmsGatewayBooted();
  const cleanEmail = input.email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { ok: false, error: 'Valid email is required' };
  }
  const key = normalizeEmailKey(cleanEmail);
  const ts = nowIso();
  const existing = gatewayState.teamRoles.find((r) => r.id === key);

  const record: CmsTeamRoleRecord = {
    id: key,
    email: cleanEmail,
    displayName: input.displayName?.trim() || cleanEmail.split('@')[0],
    role: isOwnerEmail(cleanEmail) ? 'owner' : input.role,
    active: isOwnerEmail(cleanEmail) ? true : input.active,
    invitedByEmail: gatewayState.userEmail || OWNER_EMAIL,
    createdAt: existing?.createdAt || ts,
    updatedAt: ts,
  };

  gatewayState.teamRoles = [
    record,
    ...gatewayState.teamRoles.filter((r) => r.id !== key),
  ];
  void idbPut('team_roles', gatewayState.teamRoles);
  notifyGateway();

  const perms = getCmsPermissions(gatewayState.role, gatewayState.userEmail);
  if (auth.currentUser?.emailVerified && perms.canAdmin) {
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'team_roles', key), stripUndefinedDeep(record), { merge: true });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `team_roles/${key}`);
      return { ok: false, error: err instanceof Error ? err.message : 'Failed to save role', record };
    }
  }
  return { ok: true, record };
}

export async function revokeTeamRole(emailOrId: string): Promise<void> {
  const clean = emailOrId.trim().toLowerCase();
  if (isOwnerEmail(clean) || OWNER_EMAILS.some((e) => clean === normalizeEmailKey(e))) return;
  const target = gatewayState.teamRoles.find((r) => r.id === clean || r.email === clean);
  if (!target) return;
  await upsertTeamRole({
    email: target.email,
    displayName: target.displayName,
    role: target.role,
    active: false,
  });
}

// ============================================================================
// 5B. SHOPIFY STORE THEMES MANAGEMENT (LIVE + DRAFT + REVISIONS + PUBLISH)
// ============================================================================
export function setActiveEditorThemeId(themeId: string) {
  ensureCmsGatewayBooted();
  if (!gatewayState.storeThemes.some((t) => t.id === themeId)) return;
  gatewayState.activeEditorThemeId = themeId;
  void idbPut('activeEditorThemeId', themeId);
  notifyGateway();
}

export async function saveStoreThemeDraft(
  theme: StoreThemeRecord,
  operation: CmsRevisionOperation = 'update'
): Promise<StoreThemeRecord> {
  return saveCmsRecord('store_themes', theme, operation);
}

export async function duplicateStoreTheme(
  sourceThemeId: string,
  customName?: string
): Promise<StoreThemeRecord | null> {
  ensureCmsGatewayBooted();
  const source = gatewayState.storeThemes.find((t) => t.id === sourceThemeId);
  if (!source) return null;
  const ts = nowIso();
  const clonedTemplates = JSON.parse(JSON.stringify(source.templates));
  const copy: StoreThemeRecord = {
    ...JSON.parse(JSON.stringify(source)),
    id: `theme-draft-${Date.now().toString(36)}`,
    name: customName?.trim() || `${source.name.replace(/\s*\(Draft\)$/i, '')} (Copy)`,
    status: 'draft',
    publishedAt: null,
    archived: false,
    version: 1,
    createdAt: ts,
    updatedAt: ts,
    templates: clonedTemplates,
  };
  return saveCmsRecord('store_themes', copy, 'create');
}

export async function createBlankStoreTheme(
  name: string,
  surfaceTheme: StorefrontSurfaceTheme = 'obsidian_dark'
): Promise<StoreThemeRecord> {
  ensureCmsGatewayBooted();
  const ts = nowIso();
  const baseTemplates = createInitialTemplates();
  const clean: StoreThemeRecord = {
    id: `theme-${Date.now().toString(36)}`,
    name: name.trim() || 'New Bangla Storefront',
    author: gatewayState.displayName || 'HANDS & HEAD Studio',
    displayVersion: 'v1.0',
    status: 'draft',
    previewImageId:
      surfaceTheme === 'dhaka_chalk' ? 'media-handfilm-bench' : 'media-atelier-hero',
    headerGroup: {
      announcementEnabled: true,
      announcementTextEn: 'Free Dhaka express delivery over ৳5,000',
      announcementTextBn: '৫,০০০ টাকার উপরে ফ্রি ঢাকা এক্সপ্রেস ডেলিভারি',
      announcementUrl: '/collections/rawx',
      announcementDismissible: true,
      stickyHeader: true,
      brandTitleEn: 'HANDS & HEAD × RAWx',
      brandTitleBn: 'হ্যান্ডস অ্যান্ড হেড × RAWx',
      menuId: gatewayState.menus[0]?.id || 'menu-header-primary',
      showSearch: true,
      showBag: true,
      showLanguageSwitch: true,
    },
    footerGroup: {
      menuId: gatewayState.menus[1]?.id || 'menu-footer-ops',
      brandBlurbEn: 'Dhaka flagship leatherwork & 420 GSM garments.',
      brandBlurbBn: 'ঢাকা ফ্ল্যাগশিপ চামড়া ও ৪২০ GSM গার্মেন্টস স্টোরফ্রন্ট।',
      showNewsletter: true,
      newsletterTitleEn: 'Join Private Drops',
      newsletterTitleBn: 'নতুন ড্রপ আপডেট পান',
      copyrightText: '© 2026 HANDS & HEAD × RAWx',
      showBranchBadge: true,
    },
    themeSettings: {
      surfaceTheme,
      accentHex: surfaceTheme === 'dhaka_chalk' ? '#18181b' : '#e11d48',
      buttonRadius: surfaceTheme === 'dhaka_chalk' ? 'sharp' : 'soft',
      cardAspect: '3:4',
      defaultStoreLocale: 'bn',
      currencySymbol: '৳',
      freeDeliveryThresholdBdt: 5000,
      codEnabled: true,
      nagadEnabled: true,
      seoTitleBn: `${name.trim() || 'হ্যান্ডস অ্যান্ড হেড'} · লাইভ স্টোর`,
      seoTitleEn: `${name.trim() || 'HANDS & HEAD'} · Live Storefront`,
    },
    templates: baseTemplates,
    publishedAt: null,
    version: 1,
    schemaVersion: 1,
    archived: false,
    createdAt: ts,
    updatedAt: ts,
  };
  return saveCmsRecord('store_themes', clean, 'create');
}

export async function publishStoreThemeLive(themeId: string): Promise<StoreThemeRecord | null> {
  ensureCmsGatewayBooted();
  const target = gatewayState.storeThemes.find((t) => t.id === themeId);
  if (!target) return null;

  const prevLive = gatewayState.storeThemes.find(
    (t) => t.status === 'live' && t.id !== themeId
  );
  const ts = nowIso();
  const actorUid = gatewayState.userUid || auth.currentUser?.uid || 'local-operator';
  const actorEmail = gatewayState.userEmail || auth.currentUser?.email || 'local@handsandhead.com';

  const nextTarget: StoreThemeRecord = {
    ...target,
    status: 'live',
    archived: false,
    publishedAt: ts,
    version: (target.version || 1) + 1,
    updatedAt: ts,
    updatedByUid: actorUid,
    updatedByEmail: actorEmail,
  };

  let nextPrev: StoreThemeRecord | null = null;
  if (prevLive) {
    nextPrev = {
      ...prevLive,
      status: 'draft',
      version: (prevLive.version || 1) + 1,
      updatedAt: ts,
      updatedByUid: actorUid,
      updatedByEmail: actorEmail,
    };
  }

  gatewayState.storeThemes = gatewayState.storeThemes.map((t) => {
    if (t.id === nextTarget.id) return nextTarget;
    if (nextPrev && t.id === nextPrev.id) return nextPrev;
    return t;
  });
  void idbPut('store_themes', gatewayState.storeThemes);
  broadcastUpdate('CMS_SYNC_REFRESH');
  notifyGateway();

  // Persist both documents + immutable revisions atomically
  await syncEntityWriteToCloudWithRevision({
    collection: 'store_themes',
    docId: nextTarget.id,
    payload: nextTarget as unknown as Record<string, unknown>,
    operation: 'update',
    changedFields: ['status', 'publishedAt'],
  });

  if (nextPrev) {
    await syncEntityWriteToCloudWithRevision({
      collection: 'store_themes',
      docId: nextPrev.id,
      payload: nextPrev as unknown as Record<string, unknown>,
      operation: 'update',
      changedFields: ['status'],
    });
  }

  emitRawxActivity({
    type: 'THEME_PUBLISHED',
    title: `Theme Published Live · ${nextTarget.name}`,
    detail: `Live storefront updated to ${nextTarget.displayVersion} (v${nextTarget.version})`,
    routeOrSku: `THEME // ${nextTarget.id}`,
    actor: actorEmail,
  });

  return nextTarget;
}

// ============================================================================
// 6. COLLECTION QUERY HELPERS & REACTIVE HOOK
// ============================================================================
export function getCmsGatewaySnapshot(): CmsGatewayState & { tick: number } {
  ensureCmsGatewayBooted();
  return {
    ...gatewayState,
    tick: gatewayTick,
  };
}

export function useCmsGateway() {
  ensureCmsGatewayBooted();
  const [, setTick] = useState(gatewayTick);

  useEffect(() => {
    const fn = () => setTick(gatewayTick);
    gatewayListeners.add(fn);
    return () => {
      gatewayListeners.delete(fn);
    };
  }, []);

  return getCmsGatewaySnapshot();
}
