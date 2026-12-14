import React, { createContext, useContext, useEffect, useReducer, useRef } from 'react';
import {
  AdminCustomer,
  AdminOrder,
  AdminProduct,
  AnalyticsSnapshot,
  DiscountRule,
  MarketRegionConfig,
  OrderFulfillmentStatus,
  StoreSettingsState,
} from '../types/admin';
import {
  BranchId,
  BuilderTemplateExportPayload,
  LayoutDensity,
  LocaleCode,
  MediaAssetItem,
  MotionPreset,
  OnlineStoreSubView,
  OsVisualMode,
  PrimaryNavId,
  SectionDefinition,
  SectionInstance,
  SectionPropsData,
  ShellMode,
  StorePageRecord,
  TemplatePageKey,
  ThemePresetItem,
  ViewportMode,
} from '../types/builder';
import {
  BillingInvoice,
  CmsMetaobjectRecord,
  EdgeSyncEndpoint,
  GoogleAccountProfile,
  GrowthCampaignMetric,
  PaymentGateway,
  ProSyncSnapshotPayload,
  SaaSPlanId,
  StoreSnapshotVaultItem,
  StoreTenant,
  VisualMemoryRecord,
} from '../types/platform';
import { CloudSyncTelemetry, FeatureGateEvaluation, FeatureGateKey } from '../types/saas';
import {
  evaluateFeatureGate,
  fetchUserTenantsFromFirestore,
  subscribeFirebaseAuth,
  syncTenantWorkspaceToFirestore,
} from '../services/tenantAuthSync';
import {
  INITIAL_ANALYTICS,
  INITIAL_CUSTOMERS,
  INITIAL_DISCOUNTS,
  INITIAL_MARKETS,
  INITIAL_ORDERS,
  INITIAL_PAGES,
  INITIAL_PRODUCTS,
  INITIAL_SETTINGS,
  INITIAL_THEMES,
  MEDIA_POOL,
} from '../data/mockStoreData';
import {
  mergeWithLockedAdminOrders,
  mergeWithLockedAdminProducts,
} from '../data/lockedCodebaseCore';
import {
  INITIAL_ACCOUNT,
  INITIAL_EDGE_ENDPOINTS,
  INITIAL_GROWTH_METRICS,
  INITIAL_INVOICES,
  INITIAL_METAOBJECTS,
  INITIAL_TENANTS,
  SAAS_PLANS,
} from '../data/seedPlatform';
import {
  SECTIONS_CATALOG,
  createInitialTemplates,
  createSectionInstance,
} from '../data/sectionsCatalog';
import {
  DEFAULT_RAWX_TOKENS,
  RAWX_18_STAGES,
  RAWX_MOOD_PRESETS,
  RawxDesignTokens,
  RawxMoodId,
  buildRawxHeavyPackPayload,
  publishRawxLiveSchema,
} from '../data/rawxHeavyTheme';
import {
  cycleSectionGallerySlot,
  shuffleSingleSectionMedia,
  shuffleTemplateSectionsDramatic,
} from '../engine/shuffler';
import { runLocalBrainSynthesis } from '../engine/localBrain';
import {
  buildMetaobjectFromVisualMemory,
  buildProductFromVisualMemory,
  seedInitialVisualMemories,
} from '../engine/eyeVisionEngine';
import {
  PRO_SYNC_CHANNEL_NAME,
  PRO_SYNC_STORAGE_KEY,
  broadcastProSyncPing,
  writeProSyncSnapshotToIdb,
} from '../engine/proSync';
import { emitRawxActivity } from '../engine/rawxActivityBus';
import {
  applyServerCourierDiffToVault,
  buildCompactVaultContext,
  consumeSseResponse,
  createPreRunSnapshot,
  detectPromptLanguage,
  executeWorkspaceToolCall,
  isSingleIntentFastLookup,
  mapToolNameToSwarmAgent,
  revertSwarmVaultEntities,
  WorkspaceToolExecutionResult,
} from '../engine/hybridSwarmEngine';
import { queryVaultBrain } from '../engine/realDataVault';
import { formatSafeError, parseJsonSafely } from '../utils/safeError';
import {
  SWARM_DIRECTIVE_PRESETS,
  auditTemplateQa,
  autoFixTemplateQa,
  executeAgentStepOnSections,
} from '../engine/swarmEngine';
import {
  AgentExecutionStatus,
  QaAuditReport,
  SwarmAgentId,
  SwarmBrainMode,
  SwarmConfigState,
  SwarmDiffEntry,
  SwarmDirectiveId,
  SwarmExecutionState,
  SwarmPipelineStep,
  SwarmRollbackSnapshot,
  SwarmStreamRunState,
  SwarmToolCallTrace,
  SwarmTraceEvent,
  SwarmWorkflowRecord,
} from '../types/swarm';

const STORAGE_KEY = PRO_SYNC_STORAGE_KEY;
const LEGACY_STORAGE_KEY = 'hh_nexus_builder_platform_v1';

function createInitialSwarmState(initialSections: SectionInstance[]): SwarmExecutionState {
  return {
    running: false,
    brainMode: 'hybrid',
    activeDirective: null,
    customPrompt: '',
    recentPrompts: [
      'Generate Storefront Sections',
      'Sync BDT/USD Markets',
      'Create 15-SKU Drop',
      'Audit & Fix Schema',
    ],
    lastExecutionMs: 8,
    cloudError: null,
    agentStatuses: {
      ORCHESTRATOR: 'Idle',
      'EYE-VISION': 'Idle',
      'SECTION-ARCHITECT': 'Idle',
      'CMS-METAOBJECT': 'Idle',
      'COMMERCE-SYNC': 'Idle',
      'QA-SENTINEL': 'Idle',
    },
    agentOutputs: {
      ORCHESTRATOR: 'Ready to split tasks & merge AST patches',
      'EYE-VISION': 'Camera HUD, READ-IQ & Visual Memory armed (+1/+200/+30)',
      'SECTION-ARCHITECT': '19 modular JSON packs ready',
      'CMS-METAOBJECT': 'Size Charts, Specs & Lookbooks online',
      'COMMERCE-SYNC': 'BDT / USD / EUR / JPY price books synced',
      'QA-SENTINEL': 'Zero italics & Nagad/PayPal billing gate armed',
    },
    pipelineSteps: [],
    executionLog: [],
    lastQaReport: auditTemplateQa(initialSections),
    workflowHistory: [],
    config: {
      autoQaFix: true,
      distantStrideSeed: 1,
      packAuthor: 'HANDS & HEAD // RAKIB HIMON',
      packLicense: 'Commercial Builder Pack v3.0',
    },
    streamRun: null,
    rollbackSnapshots: [],
  };
}

export interface PlatformState {
  locale: LocaleCode;
  shellMode: ShellMode;
  osVisualMode: OsVisualMode;
  activeBranch: BranchId;
  activeNav: PrimaryNavId;
  onlineStoreSubView: OnlineStoreSubView;
  activeTemplateKey: TemplatePageKey;
  viewport: ViewportMode;
  sidebarCollapsed: boolean;
  selectedSectionId: string | null;
  templates: Record<TemplatePageKey, SectionInstance[]>;
  historyPast: Record<TemplatePageKey, SectionInstance[]>[];
  historyFuture: Record<TemplatePageKey, SectionInstance[]>[];
  shuffleIteration: number;
  mediaPool: MediaAssetItem[];
  orders: AdminOrder[];
  products: AdminProduct[];
  customers: AdminCustomer[];
  markets: MarketRegionConfig[];
  discounts: DiscountRule[];
  analytics: AnalyticsSnapshot;
  themes: ThemePresetItem[];
  pages: StorePageRecord[];
  settings: StoreSettingsState;
  // Multi-Tenant SaaS, Auth, Billing, Metaobjects CMS & Pro Data Sync
  account: GoogleAccountProfile;
  tenants: StoreTenant[];
  activeTenantId: string;
  invoices: BillingInvoice[];
  metaobjects: CmsMetaobjectRecord[];
  visualMemories: VisualMemoryRecord[];
  growthMetrics: GrowthCampaignMetric[];
  edgeEndpoints: EdgeSyncEndpoint[];
  snapshots: StoreSnapshotVaultItem[];
  syncStatus: 'Synced' | 'Syncing';
  lastSyncAt: string;
  authModalOpen: boolean;
  billingModalOpen: boolean;
  billingPreselectPlanId: SaaSPlanId;
  proSyncDrawerOpen: boolean;
  shopifyDrawerOpen: boolean;
  cloudSync: CloudSyncTelemetry;
  toastMessage: string | null;
  commandOpen: boolean;
  jsonDrawerOpen: boolean;
  swarmDockOpen: boolean;
  swarm: SwarmExecutionState;
  rawxDesignTokens: RawxDesignTokens;
  rawxMoodId: RawxMoodId;
  rawxActiveStageId: string;
  autoShuffleIntervalSec: 0 | 15 | 30;
  lastPublishedRawxAt: string | null;
  androidMode: boolean;
  liveBrowserOpen: boolean;
  liveBrowserSiteId: string;
  soundAlertEnabled: boolean;
  floatingDeckOpen: boolean;
}

type Action =
  | { type: 'SET_LOCALE'; payload: LocaleCode }
  | { type: 'TOGGLE_LOCALE' }
  | { type: 'SET_SHELL_MODE'; payload: ShellMode }
  | { type: 'SET_OS_VISUAL_MODE'; payload: OsVisualMode }
  | { type: 'SET_BRANCH'; payload: BranchId }
  | { type: 'SET_NAV'; payload: { nav: PrimaryNavId; subView?: OnlineStoreSubView } }
  | { type: 'SET_ONLINE_STORE_SUBVIEW'; payload: OnlineStoreSubView }
  | { type: 'SET_TEMPLATE_KEY'; payload: TemplatePageKey }
  | { type: 'SET_VIEWPORT'; payload: ViewportMode }
  | { type: 'TOGGLE_SIDEBAR' }
  | { type: 'SELECT_SECTION'; payload: string | null }
  | { type: 'ADD_SECTION'; payload: { def: SectionDefinition; targetTemplate?: TemplatePageKey } }
  | { type: 'REMOVE_SECTION'; payload: string }
  | { type: 'DUPLICATE_SECTION'; payload: string }
  | { type: 'TOGGLE_SECTION_VISIBILITY'; payload: string }
  | { type: 'MOVE_SECTION'; payload: { id: string; direction: -1 | 1 } }
  | { type: 'REORDER_SECTIONS'; payload: { fromIndex: number; toIndex: number } }
  | {
      type: 'UPDATE_SECTION_META';
      payload: { id: string; density?: LayoutDensity; motionPreset?: MotionPreset; name?: string };
    }
  | { type: 'UPDATE_SECTION_PROPS'; payload: { id: string; patch: Partial<SectionPropsData> } }
  | { type: 'SHUFFLE_SECTION_MEDIA'; payload: string }
  | { type: 'CYCLE_SECTION_SLOT'; payload: { id: string; slotIndex: number } }
  | { type: 'SHUFFLE_TEMPLATE_DRAMATIC' }
  | { type: 'UNDO_TEMPLATE' }
  | { type: 'REDO_TEMPLATE' }
  | { type: 'IMPORT_TEMPLATES_JSON'; payload: Record<TemplatePageKey, SectionInstance[]> }
  | { type: 'UPDATE_ORDER_STATUS'; payload: { id: string; status: OrderFulfillmentStatus } }
  | { type: 'ADJUST_PRODUCT_STOCK'; payload: { id: string; delta: number } }
  | { type: 'ADD_PRODUCT'; payload: AdminProduct }
  | { type: 'TOGGLE_DISCOUNT'; payload: string }
  | { type: 'ADD_DISCOUNT'; payload: DiscountRule }
  | { type: 'UPDATE_MARKET'; payload: { id: string; markupPct?: number; enabled?: boolean } }
  | { type: 'PUBLISH_THEME'; payload: string }
  | { type: 'UPDATE_SETTINGS'; payload: Partial<StoreSettingsState> }
  | { type: 'SET_COMMAND_OPEN'; payload: boolean }
  | { type: 'SET_JSON_DRAWER_OPEN'; payload: boolean }
  | { type: 'SET_SWARM_DOCK_OPEN'; payload: boolean }
  | { type: 'TOGGLE_SWARM_DOCK' }
  | { type: 'SET_SWARM_PROMPT'; payload: string }
  | { type: 'SET_SWARM_BRAIN_MODE'; payload: SwarmBrainMode }
  | { type: 'SET_SWARM_CLOUD_ERROR'; payload: string | null }
  | {
      type: 'SWARM_LOCAL_INSTANT_RUN';
      payload: {
        directiveId: SwarmDirectiveId;
        promptText: string;
        nextSections: SectionInstance[];
        newMetaobject?: CmsMetaobjectRecord;
        newProducts?: AdminProduct[];
        selectedSectionId?: string;
        nextIterationDelta: number;
        executionMs: number;
        summaryEn: string;
        summaryBn: string;
        tags: string[];
      };
    }
  | {
      type: 'SWARM_START_RUN';
      payload: { directiveId: SwarmDirectiveId; steps: SwarmPipelineStep[]; customPrompt: string };
    }
  | { type: 'SWARM_MARK_AGENT_ACTIVE'; payload: { stepIndex: number; agentId: SwarmAgentId } }
  | {
      type: 'SWARM_EXECUTE_AGENT';
      payload: { stepIndex: number; agentId: SwarmAgentId; directiveId: SwarmDirectiveId; customPrompt: string };
    }
  | { type: 'SWARM_FINISH_RUN'; payload: { workflow: SwarmWorkflowRecord } }
  | { type: 'RUN_QA_AUTO_FIX' }
  | { type: 'UPDATE_SWARM_CONFIG'; payload: Partial<SwarmConfigState> }
  | { type: 'BIND_SKU_TO_TEMPLATE'; payload: { sku: string; title: string } }
  | { type: 'CLEAR_SWARM_LOG' }
  | { type: 'RESET_WORKSPACE_UI' }
  | { type: 'IMPORT_SWARM_WORKFLOWS'; payload: SwarmWorkflowRecord[] }
  | { type: 'SWARM_SET_STREAM_RUN'; payload: SwarmStreamRunState | null }
  | {
      type: 'SWARM_PATCH_STREAM_RUN';
      payload: {
        runId: string;
        patch?: Partial<SwarmStreamRunState>;
        narrativeDelta?: string;
        upsertToolCall?: SwarmToolCallTrace;
        appendDiffs?: SwarmDiffEntry[];
      };
    }
  | { type: 'SWARM_SAVE_ROLLBACK_SNAPSHOT'; payload: SwarmRollbackSnapshot }
  | {
      type: 'SWARM_APPLY_TOOL_EFFECTS';
      payload: {
        templatePatch?: WorkspaceToolExecutionResult['templatePatch'];
        newMetaobject?: CmsMetaobjectRecord;
        newDiscount?: DiscountRule;
        newBuilderProduct?: AdminProduct;
        orderStatusPatch?: WorkspaceToolExecutionResult['orderStatusPatch'];
      };
    }
  | { type: 'SWARM_MARK_SNAPSHOT_REVERTED'; payload: { runId: string; restoredVaultCount: number } }
  | { type: 'SWARM_COMMIT_STREAM_WORKFLOW'; payload: SwarmWorkflowRecord }
  // Multi-Tenant, Auth, Billing, Metaobjects & Pro Data Sync
  | { type: 'SET_AUTH_MODAL_OPEN'; payload: boolean }
  | { type: 'SIGN_IN_ACCOUNT'; payload: GoogleAccountProfile }
  | { type: 'SIGN_OUT_TO_WORKSPACE' }
  | { type: 'SWITCH_TENANT'; payload: string }
  | { type: 'CREATE_TENANT'; payload: { name: string; domain?: string; branchId: BranchId; planId?: SaaSPlanId } }
  | { type: 'SET_BILLING_MODAL'; payload: { open: boolean; planId?: SaaSPlanId } }
  | {
      type: 'COMPLETE_PLAN_CHECKOUT';
      payload: {
        planId: SaaSPlanId;
        gateway: PaymentGateway;
        trxId: string;
        payerAccount: string;
        invoiceNumber?: string;
        expiresAt?: string;
      };
    }
  | { type: 'SET_PRO_SYNC_DRAWER_OPEN'; payload: boolean }
  | { type: 'SET_SHOPIFY_DRAWER_OPEN'; payload: boolean }
  | { type: 'SET_CLOUD_SYNC'; payload: Partial<CloudSyncTelemetry> }
  | { type: 'MERGE_FIRESTORE_TENANTS'; payload: StoreTenant[] }
  | { type: 'TRIGGER_EDGE_SYNC'; payload?: string }
  | { type: 'SAVE_SNAPSHOT'; payload?: string }
  | { type: 'RESTORE_SNAPSHOT'; payload: string }
  | { type: 'ADD_METAOBJECT'; payload: CmsMetaobjectRecord }
  | { type: 'DELETE_METAOBJECT'; payload: string }
  | { type: 'TOGGLE_GROWTH_CAMPAIGN'; payload: string }
  | { type: 'IMPORT_FULL_BUNDLE'; payload: ProSyncSnapshotPayload }
  | { type: 'APPLY_CROSS_TAB_STATE'; payload: Partial<PlatformState> }
  | { type: 'ADD_VISUAL_MEMORY'; payload: VisualMemoryRecord }
  | { type: 'DELETE_VISUAL_MEMORY'; payload: string }
  | { type: 'TOGGLE_VISUAL_MEMORY_TRAINING'; payload: string }
  | { type: 'SPAWN_PRODUCT_FROM_VISION'; payload: VisualMemoryRecord }
  | { type: 'UPDATE_RAWX_TOKENS'; payload: Partial<RawxDesignTokens> }
  | { type: 'APPLY_RAWX_MOOD'; payload: RawxMoodId }
  | { type: 'SET_RAWX_STAGE'; payload: string }
  | { type: 'SET_AUTOPILOT_INTERVAL'; payload: 0 | 15 | 30 }
  | { type: 'PUBLISH_RAWX_LIVE' }
  | { type: 'SET_ANDROID_MODE'; payload: boolean }
  | { type: 'OPEN_LIVE_BROWSER'; payload: { open: boolean; siteId?: string } }
  | { type: 'SET_SOUND_ALERT'; payload: boolean }
  | { type: 'SET_FLOATING_DECK_OPEN'; payload: boolean }
  | { type: 'SET_TOAST'; payload: string | null };

function normalizeOsMode(raw: unknown): OsVisualMode {
  if (raw === 'Classic OS') return 'Classic OS';
  if (raw === 'Eye of AI') return 'Eye of AI';
  if (raw === 'Builder Studio') return 'Builder Studio';
  if (raw === 'Swarm Focus') return 'Swarm Focus';
  if (raw === 'Billing Studio') return 'Billing Studio';
  return 'AI Command Stage';
}

function getInitialState(): PlatformState {
  const defaultTemplates = createInitialTemplates();
  const initialSnapshot: StoreSnapshotVaultItem = {
    id: 'snap-base-01',
    label: 'HANDS & HEAD Baseline v3.0',
    createdAt: 'Initial',
    tenantId: INITIAL_TENANTS[0].id,
    sectionCount: defaultTemplates.Home.length,
    brainMode: 'local',
    agentsTouched: ['ORCHESTRATOR', 'SECTION-ARCHITECT', 'QA-SENTINEL'],
    templates: defaultTemplates,
  };

  const base: PlatformState = {
    locale: 'bn',
    shellMode: 'Admin Overview',
    osVisualMode: 'AI Command Stage',
    activeBranch: 'ALL',
    activeNav: 'Home',
    onlineStoreSubView: 'Live Customizer',
    activeTemplateKey: 'Home',
    viewport: 'Desktop',
    sidebarCollapsed: false,
    selectedSectionId: defaultTemplates.Home[0]?.id || null,
    templates: defaultTemplates,
    historyPast: [],
    historyFuture: [],
    shuffleIteration: 1,
    mediaPool: MEDIA_POOL,
    orders: INITIAL_ORDERS,
    products: INITIAL_PRODUCTS,
    customers: INITIAL_CUSTOMERS,
    markets: INITIAL_MARKETS,
    discounts: INITIAL_DISCOUNTS,
    analytics: INITIAL_ANALYTICS,
    themes: INITIAL_THEMES,
    pages: INITIAL_PAGES,
    settings: INITIAL_SETTINGS,
    account: INITIAL_ACCOUNT,
    tenants: INITIAL_TENANTS,
    activeTenantId: INITIAL_TENANTS[0].id,
    invoices: INITIAL_INVOICES,
    metaobjects: INITIAL_METAOBJECTS,
    visualMemories: seedInitialVisualMemories(),
    growthMetrics: INITIAL_GROWTH_METRICS,
    edgeEndpoints: INITIAL_EDGE_ENDPOINTS,
    snapshots: [initialSnapshot],
    syncStatus: 'Synced',
    lastSyncAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    authModalOpen: false,
    billingModalOpen: false,
    billingPreselectPlanId: 'growth',
    proSyncDrawerOpen: false,
    shopifyDrawerOpen: false,
    cloudSync: {
      status: 'local_edge',
      uid: null,
      lastCloudSyncAt: null,
      syncedTenantsCount: INITIAL_TENANTS.length,
      notice: null,
    },
    toastMessage: null,
    commandOpen: false,
    jsonDrawerOpen: false,
    swarmDockOpen: false,
    swarm: createInitialSwarmState(defaultTemplates.Home),
    rawxDesignTokens: { ...DEFAULT_RAWX_TOKENS },
    rawxMoodId: 'obsidian_brutalist',
    rawxActiveStageId: RAWX_18_STAGES[0].id,
    autoShuffleIntervalSec: 0,
    lastPublishedRawxAt: null,
    androidMode: false,
    liveBrowserOpen: false,
    liveBrowserSiteId: 'rawx_storefront',
    soundAlertEnabled: true,
    floatingDeckOpen: false,
  };

  if (typeof window === 'undefined') return base;
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.templates && parsed.templates.Home) {
      const loadedTemplates: Record<TemplatePageKey, SectionInstance[]> = parsed.templates;
      const hasAnyHeavy = (loadedTemplates.Home || []).some((s) =>
        [
          'HERO_CINEMA_STAGE',
          '3_REEL_SYNC_THEATER',
          '5_RAIL_SLIDER_CINEMA',
          '3D_TILT_STORY_GRID',
          'ASYMMETRIC_MAGAZINE_GRID',
          'ATELIER_SPEC_MATRIX',
          'LIVE_SKU_DROP_GRID',
        ].includes(s.type)
      );
      const hydratedTemplates: Record<TemplatePageKey, SectionInstance[]> =
        !hasAnyHeavy && !parsed.rawxHeavySeededV4
          ? {
              ...loadedTemplates,
              Home: [
                ...defaultTemplates.Home.slice(0, 7),
                ...(loadedTemplates.Home || []),
              ],
            }
          : loadedTemplates;
      const tenants: StoreTenant[] =
        Array.isArray(parsed.tenants) && parsed.tenants.length > 0 ? parsed.tenants : base.tenants;
      const activeTenantId =
        parsed.activeTenantId && tenants.some((t) => t.id === parsed.activeTenantId)
          ? parsed.activeTenantId
          : tenants[0].id;
      return {
        ...base,
        locale: parsed.banglaDefaultSeeded
          ? parsed.locale === 'en'
            ? 'en'
            : 'bn'
          : 'bn',
        osVisualMode: parsed.osVisualMode ? normalizeOsMode(parsed.osVisualMode) : base.osVisualMode,
        activeBranch: parsed.activeBranch || base.activeBranch,
        templates: hydratedTemplates,
        orders: INITIAL_ORDERS,
        products: INITIAL_PRODUCTS,
        customers: INITIAL_CUSTOMERS,
        settings: parsed.settings ? { ...base.settings, ...parsed.settings } : base.settings,
        discounts: Array.isArray(parsed.discounts) ? parsed.discounts : base.discounts,
        markets: Array.isArray(parsed.markets) ? parsed.markets : base.markets,
        account: parsed.account ? { ...base.account, ...parsed.account } : base.account,
        tenants,
        activeTenantId,
        invoices: Array.isArray(parsed.invoices) ? parsed.invoices : base.invoices,
        metaobjects: Array.isArray(parsed.metaobjects) ? parsed.metaobjects : base.metaobjects,
        visualMemories: Array.isArray(parsed.visualMemories) && parsed.visualMemories.length > 0 ? parsed.visualMemories : base.visualMemories,
        snapshots: Array.isArray(parsed.snapshots) && parsed.snapshots.length > 0 ? parsed.snapshots : base.snapshots,
        rawxDesignTokens: parsed.rawxDesignTokens
          ? { ...DEFAULT_RAWX_TOKENS, ...parsed.rawxDesignTokens }
          : base.rawxDesignTokens,
        rawxMoodId: parsed.rawxMoodId || base.rawxMoodId,
        rawxActiveStageId: parsed.rawxActiveStageId || base.rawxActiveStageId,
        autoShuffleIntervalSec:
          parsed.autoShuffleIntervalSec === 15 || parsed.autoShuffleIntervalSec === 30
            ? parsed.autoShuffleIntervalSec
            : 0,
        lastPublishedRawxAt: parsed.lastPublishedRawxAt || null,
        swarm: {
          ...createInitialSwarmState(hydratedTemplates.Home),
          brainMode:
            parsed.brainMode === 'local'
              ? 'local'
              : parsed.brainMode === 'cloud'
                ? 'cloud'
                : 'hybrid',
          workflowHistory: Array.isArray(parsed.swarmWorkflows) ? parsed.swarmWorkflows : [],
          config: parsed.swarmConfig
            ? { ...createInitialSwarmState(hydratedTemplates.Home).config, ...parsed.swarmConfig }
            : createInitialSwarmState(hydratedTemplates.Home).config,
        },
      };
    }
  } catch {
    // Ignore storage parse failure
  }
  return base;
}

function pushTemplateHistory(
  state: PlatformState,
  nextTemplates: Record<TemplatePageKey, SectionInstance[]>
): Partial<PlatformState> {
  return {
    templates: nextTemplates,
    historyPast: [...state.historyPast.slice(-14), state.templates],
    historyFuture: [],
  };
}

function platformReducer(state: PlatformState, action: Action): PlatformState {
  switch (action.type) {
    case 'SET_LOCALE':
      return {
        ...state,
        locale: action.payload,
        toastMessage:
          action.payload === 'bn' ? 'বাংলা ভাষা সক্রিয় করা হয়েছে' : 'English language active',
      };

    case 'TOGGLE_LOCALE': {
      const next: LocaleCode = state.locale === 'en' ? 'bn' : 'en';
      return {
        ...state,
        locale: next,
        toastMessage: next === 'bn' ? 'বাংলা ভাষা সক্রিয় করা হয়েছে' : 'English language active',
      };
    }

    case 'SET_SHELL_MODE': {
      const mode = action.payload;
      if (mode === 'Section Marketplace') {
        return {
          ...state,
          shellMode: mode,
          activeNav: 'Online Store',
          onlineStoreSubView: 'Section Library',
        };
      }
      if (mode === 'Theme & Section Customizer') {
        return {
          ...state,
          shellMode: mode,
          osVisualMode: 'Builder Studio',
          activeNav: 'Online Store',
          onlineStoreSubView: 'Live Customizer',
        };
      }
      return {
        ...state,
        shellMode: 'Admin Overview',
        activeNav: state.activeNav === 'Online Store' ? 'Home' : state.activeNav,
      };
    }

    case 'SET_OS_VISUAL_MODE': {
      const nextOs = action.payload;
      if (nextOs === 'Builder Studio') {
        return {
          ...state,
          osVisualMode: nextOs,
          shellMode: 'Theme & Section Customizer',
          activeNav: 'Online Store',
          onlineStoreSubView: 'Live Customizer',
          toastMessage: state.locale === 'bn' ? 'বিল্ডার স্টুডিও সক্রিয়' : 'Section & CMS Builder active',
        };
      }
      if (nextOs === 'Swarm Focus') {
        return {
          ...state,
          osVisualMode: nextOs,
          shellMode: 'Admin Overview',
          activeNav: 'Agentic',
          swarmDockOpen: false,
          toastMessage: state.locale === 'bn' ? 'এজেন্টিক সোয়ার্ম সক্রিয়' : 'Agentic Swarm + Local Brain active',
        };
      }
      if (nextOs === 'Billing Studio') {
        return {
          ...state,
          osVisualMode: nextOs,
          shellMode: 'Admin Overview',
          activeNav: 'Home',
          swarmDockOpen: false,
          toastMessage: state.locale === 'bn' ? 'SaaS বিলিং ও প্ল্যান' : 'SaaS Plans & Billing active',
        };
      }
      if (nextOs === 'Eye of AI') {
        return {
          ...state,
          osVisualMode: nextOs,
          shellMode: 'Admin Overview',
          activeNav: 'Home',
          swarmDockOpen: false,
          toastMessage: state.locale === 'bn' ? 'EYE OF AI ভিশন কোর সক্রিয়' : 'EYE OF AI Vision Core active',
        };
      }
      if (nextOs === 'Classic OS') {
        return {
          ...state,
          osVisualMode: nextOs,
          shellMode: 'Admin Overview',
          activeNav: state.activeNav === 'Agentic' ? 'Home' : state.activeNav,
          swarmDockOpen: false,
          toastMessage: state.locale === 'bn' ? 'ক্লাসিক OS সক্রিয়' : 'Classic OS active',
        };
      }
      return {
        ...state,
        osVisualMode: nextOs,
        shellMode: 'Admin Overview',
        activeNav: 'Home',
        toastMessage: state.locale === 'bn' ? 'AI কমান্ড স্টেজ সক্রিয়' : 'AI Command Stage active',
      };
    }

    case 'SET_BRANCH':
      return { ...state, activeBranch: action.payload };

    case 'SET_NAV': {
      const { nav, subView } = action.payload;
      if (nav === 'Online Store') {
        const nextSub = subView || state.onlineStoreSubView;
        const nextShell: ShellMode =
          nextSub === 'Live Customizer'
            ? 'Theme & Section Customizer'
            : nextSub === 'Section Library'
              ? 'Section Marketplace'
              : 'Admin Overview';
        return {
          ...state,
          activeNav: nav,
          onlineStoreSubView: nextSub,
          shellMode: nextShell,
          osVisualMode:
            state.osVisualMode === 'Billing Studio' || state.osVisualMode === 'Eye of AI'
              ? 'Builder Studio'
              : state.osVisualMode,
        };
      }
      if (nav === 'Agentic') {
        return {
          ...state,
          activeNav: 'Agentic',
          shellMode: 'Admin Overview',
          osVisualMode:
            state.osVisualMode === 'Billing Studio' || state.osVisualMode === 'Eye of AI'
              ? 'Swarm Focus'
              : state.osVisualMode,
        };
      }
      return {
        ...state,
        activeNav: nav,
        shellMode: 'Admin Overview',
        osVisualMode:
          state.osVisualMode === 'Billing Studio' || state.osVisualMode === 'Eye of AI'
            ? 'AI Command Stage'
            : state.osVisualMode,
      };
    }

    case 'SET_ONLINE_STORE_SUBVIEW': {
      const nextSub = action.payload;
      const nextShell: ShellMode =
        nextSub === 'Live Customizer'
          ? 'Theme & Section Customizer'
          : nextSub === 'Section Library'
            ? 'Section Marketplace'
            : 'Admin Overview';
      return {
        ...state,
        activeNav: 'Online Store',
        onlineStoreSubView: nextSub,
        shellMode: nextShell,
      };
    }

    case 'SET_TEMPLATE_KEY': {
      const nextList = state.templates[action.payload] || [];
      return {
        ...state,
        activeTemplateKey: action.payload,
        selectedSectionId: nextList[0]?.id || null,
      };
    }

    case 'SET_VIEWPORT':
      return { ...state, viewport: action.payload };

    case 'TOGGLE_SIDEBAR':
      return { ...state, sidebarCollapsed: !state.sidebarCollapsed };

    case 'SELECT_SECTION':
      return { ...state, selectedSectionId: action.payload };

    case 'ADD_SECTION': {
      const targetKey = action.payload.targetTemplate || state.activeTemplateKey;
      const currentList = state.templates[targetKey] || [];
      const curTenant =
        state.tenants.find((t) => t.id === state.activeTenantId) || state.tenants[0];
      const secGate = evaluateFeatureGate({
        planId: curTenant.planId,
        gate: 'full_sections',
        currentSectionsCount: currentList.length,
      });
      if (!secGate.allowed) {
        return {
          ...state,
          billingModalOpen: true,
          billingPreselectPlanId: secGate.requiredPlan,
          toastMessage: state.locale === 'bn' ? secGate.reasonBn : secGate.reasonEn,
        };
      }
      const forbidden = new Set(currentList.slice(-2).map((s) => s.media.primaryId));
      const newSection = createSectionInstance(
        action.payload.def,
        state.shuffleIteration * 5 + currentList.length * 3,
        forbidden
      );
      const nextTemplates = {
        ...state.templates,
        [targetKey]: [...currentList, newSection],
      };
      return {
        ...state,
        ...pushTemplateHistory(state, nextTemplates),
        activeTemplateKey: targetKey,
        selectedSectionId: newSection.id,
        toastMessage:
          state.locale === 'bn'
            ? `${targetKey} টেমপ্লেটে সেকশন যোগ হয়েছে`
            : `Added ${newSection.name} to ${targetKey}`,
      };
    }

    case 'REMOVE_SECTION': {
      const list = state.templates[state.activeTemplateKey];
      const nextList = list.filter((s) => s.id !== action.payload);
      const nextTemplates = { ...state.templates, [state.activeTemplateKey]: nextList };
      return {
        ...state,
        ...pushTemplateHistory(state, nextTemplates),
        selectedSectionId:
          state.selectedSectionId === action.payload ? nextList[0]?.id || null : state.selectedSectionId,
      };
    }

    case 'DUPLICATE_SECTION': {
      const list = state.templates[state.activeTemplateKey];
      const idx = list.findIndex((s) => s.id === action.payload);
      if (idx === -1) return state;
      const orig = list[idx];
      const shuffledMedia = shuffleSingleSectionMedia(
        orig,
        state.mediaPool,
        state.shuffleIteration * 7 + idx + 2,
        new Set([orig.media.primaryId])
      );
      const copy: SectionInstance = {
        ...orig,
        id: `sec-${orig.type}-${Date.now().toString(36)}`,
        name: `${orig.name} · B`,
        media: shuffledMedia,
        props: { ...orig.props },
      };
      const nextList = [...list.slice(0, idx + 1), copy, ...list.slice(idx + 1)];
      const nextTemplates = { ...state.templates, [state.activeTemplateKey]: nextList };
      return {
        ...state,
        ...pushTemplateHistory(state, nextTemplates),
        selectedSectionId: copy.id,
        toastMessage:
          state.locale === 'bn' ? `${orig.name} অনুলিপি করা হয়েছে` : `Duplicated ${orig.name}`,
      };
    }

    case 'TOGGLE_SECTION_VISIBILITY': {
      const list = state.templates[state.activeTemplateKey].map((s) =>
        s.id === action.payload ? { ...s, visible: !s.visible } : s
      );
      return {
        ...state,
        ...pushTemplateHistory(state, { ...state.templates, [state.activeTemplateKey]: list }),
      };
    }

    case 'MOVE_SECTION': {
      const list = [...state.templates[state.activeTemplateKey]];
      const idx = list.findIndex((s) => s.id === action.payload.id);
      const target = idx + action.payload.direction;
      if (idx === -1 || target < 0 || target >= list.length) return state;
      const [item] = list.splice(idx, 1);
      list.splice(target, 0, item);
      return {
        ...state,
        ...pushTemplateHistory(state, { ...state.templates, [state.activeTemplateKey]: list }),
      };
    }

    case 'REORDER_SECTIONS': {
      const { fromIndex, toIndex } = action.payload;
      const list = [...state.templates[state.activeTemplateKey]];
      if (
        fromIndex < 0 ||
        fromIndex >= list.length ||
        toIndex < 0 ||
        toIndex >= list.length ||
        fromIndex === toIndex
      ) {
        return state;
      }
      const [item] = list.splice(fromIndex, 1);
      list.splice(toIndex, 0, item);
      return {
        ...state,
        ...pushTemplateHistory(state, { ...state.templates, [state.activeTemplateKey]: list }),
      };
    }

    case 'UPDATE_SECTION_META': {
      const list = state.templates[state.activeTemplateKey].map((s) =>
        s.id === action.payload.id
          ? {
              ...s,
              density: action.payload.density ?? s.density,
              motionPreset: action.payload.motionPreset ?? s.motionPreset,
              name: action.payload.name ?? s.name,
            }
          : s
      );
      return {
        ...state,
        ...pushTemplateHistory(state, { ...state.templates, [state.activeTemplateKey]: list }),
      };
    }

    case 'UPDATE_SECTION_PROPS': {
      const targetSec = state.templates[state.activeTemplateKey].find(
        (s) => s.id === action.payload.id
      );
      const list = state.templates[state.activeTemplateKey].map((s) =>
        s.id === action.payload.id ? { ...s, props: { ...s.props, ...action.payload.patch } } : s
      );
      queueMicrotask(() =>
        emitRawxActivity({
          type: 'SECTION_UPDATED',
          title: `Updated ${targetSec?.name || 'Storefront Section'}`,
          detail: `Patched ${Object.keys(action.payload.patch).slice(0, 3).join(', ') || 'block properties'} on ${state.activeTemplateKey}`,
          routeOrSku: `/sections/${targetSec?.type.toLowerCase() || 'block'}`,
          actor: 'Theme Studio',
        })
      );
      return {
        ...state,
        ...pushTemplateHistory(state, { ...state.templates, [state.activeTemplateKey]: list }),
      };
    }

    case 'SHUFFLE_SECTION_MEDIA': {
      const list = state.templates[state.activeTemplateKey];
      const idx = list.findIndex((s) => s.id === action.payload);
      if (idx === -1) return state;
      const adjacentIds = new Set<string>();
      if (idx > 0) adjacentIds.add(list[idx - 1].media.primaryId);
      if (idx < list.length - 1) adjacentIds.add(list[idx + 1].media.primaryId);
      const nextSeed = state.shuffleIteration + 1;
      const nextMedia = shuffleSingleSectionMedia(
        list[idx],
        state.mediaPool,
        nextSeed * 7 + idx * 3,
        adjacentIds
      );
      const nextList = list.map((s) => (s.id === action.payload ? { ...s, media: nextMedia } : s));
      queueMicrotask(() =>
        emitRawxActivity({
          type: 'REEL_SHUFFLE',
          title: `Media Shuffled on ${list[idx].name}`,
          detail: `Primary reel shifted to ${nextMedia.primaryId} (seed #${nextSeed})`,
          routeOrSku: `/stage/${list[idx].type.toLowerCase()}`,
          actor: 'Reel Shuffler',
        })
      );
      return {
        ...state,
        shuffleIteration: nextSeed,
        ...pushTemplateHistory(state, { ...state.templates, [state.activeTemplateKey]: nextList }),
      };
    }

    case 'CYCLE_SECTION_SLOT': {
      const list = state.templates[state.activeTemplateKey];
      const nextList = list.map((s) =>
        s.id === action.payload.id
          ? { ...s, media: cycleSectionGallerySlot(s, action.payload.slotIndex, state.mediaPool) }
          : s
      );
      return {
        ...state,
        ...pushTemplateHistory(state, { ...state.templates, [state.activeTemplateKey]: nextList }),
      };
    }

    case 'SHUFFLE_TEMPLATE_DRAMATIC': {
      const nextIter = state.shuffleIteration + 1;
      const shuffled = shuffleTemplateSectionsDramatic(
        state.templates[state.activeTemplateKey],
        state.mediaPool,
        nextIter
      );
      queueMicrotask(() =>
        emitRawxActivity({
          type: 'REEL_SHUFFLE',
          title: `Distant-Step Stride Shuffle (${state.activeTemplateKey})`,
          detail: `Rotated ${shuffled.length} storefront sections via +1/+200/+30 matrix (iter #${nextIter})`,
          routeOrSku: `/stage/${state.activeTemplateKey.toLowerCase()}`,
          actor: 'Living Autopilot',
        })
      );
      return {
        ...state,
        shuffleIteration: nextIter,
        ...pushTemplateHistory(state, { ...state.templates, [state.activeTemplateKey]: shuffled }),
        toastMessage:
          state.locale === 'bn'
            ? `ড্রামাটিক মিডিয়া শাফল সম্পন্ন (${state.activeTemplateKey})`
            : `Distant media shuffle applied (${state.activeTemplateKey})`,
      };
    }

    case 'UNDO_TEMPLATE': {
      if (state.historyPast.length === 0) return state;
      const prev = state.historyPast[state.historyPast.length - 1];
      return {
        ...state,
        templates: prev,
        historyPast: state.historyPast.slice(0, -1),
        historyFuture: [state.templates, ...state.historyFuture],
      };
    }

    case 'REDO_TEMPLATE': {
      if (state.historyFuture.length === 0) return state;
      const next = state.historyFuture[0];
      return {
        ...state,
        templates: next,
        historyPast: [...state.historyPast, state.templates],
        historyFuture: state.historyFuture.slice(1),
      };
    }

    case 'IMPORT_TEMPLATES_JSON': {
      const nextFirst = action.payload[state.activeTemplateKey]?.[0]?.id || null;
      return {
        ...state,
        ...pushTemplateHistory(state, action.payload),
        selectedSectionId: nextFirst,
        toastMessage:
          state.locale === 'bn' ? 'লেআউট JSON সফলভাবে ইম্পোর্ট হয়েছে' : 'Layout JSON imported cleanly',
      };
    }

    case 'UPDATE_ORDER_STATUS':
      return {
        ...state,
        orders: state.orders.map((o) =>
          o.id === action.payload.id ? { ...o, fulfillmentStatus: action.payload.status } : o
        ),
        toastMessage:
          state.locale === 'bn'
            ? `অর্ডার অবস্থা আপডেট হয়েছে: ${action.payload.status}`
            : `Order status set to ${action.payload.status}`,
      };

    case 'ADJUST_PRODUCT_STOCK':
      return {
        ...state,
        products: state.products.map((p) => {
          if (p.id !== action.payload.id) return p;
          const nextStock = Math.max(0, p.stock + action.payload.delta);
          return {
            ...p,
            stock: nextStock,
            status: nextStock <= 20 ? 'Low Stock' : 'Active',
          };
        }),
      };

    case 'ADD_PRODUCT':
      queueMicrotask(() =>
        emitRawxActivity({
          type: 'SKU_PUSHED',
          title: `New SKU Added: ${action.payload.title}`,
          detail: `${action.payload.sku} synced across RAWx & inventory vault`,
          routeOrSku: `SKU // ${action.payload.sku}`,
          actor: 'Product Catalog',
        })
      );
      return {
        ...state,
        products: [action.payload, ...state.products],
        toastMessage:
          state.locale === 'bn'
            ? `পণ্য যুক্ত হয়েছে: ${action.payload.sku}`
            : `Added product ${action.payload.sku}`,
      };

    case 'TOGGLE_DISCOUNT':
      return {
        ...state,
        discounts: state.discounts.map((d) =>
          d.id === action.payload ? { ...d, active: !d.active } : d
        ),
      };

    case 'ADD_DISCOUNT':
      return {
        ...state,
        discounts: [action.payload, ...state.discounts],
        toastMessage:
          state.locale === 'bn'
            ? `কোড তৈরি হয়েছে: ${action.payload.code}`
            : `Created code ${action.payload.code}`,
      };

    case 'UPDATE_MARKET':
      return {
        ...state,
        markets: state.markets.map((m) =>
          m.id === action.payload.id
            ? {
                ...m,
                markupPct: action.payload.markupPct ?? m.markupPct,
                enabled: action.payload.enabled ?? m.enabled,
              }
            : m
        ),
      };

    case 'PUBLISH_THEME': {
      const targetTheme = state.themes.find((t) => t.id === action.payload);
      queueMicrotask(() =>
        emitRawxActivity({
          type: 'THEME_PUBLISHED',
          title: `Published Theme: ${targetTheme?.name || action.payload}`,
          detail: `Live storefront preset updated (${targetTheme?.version || 'v3'})`,
          routeOrSku: 'https://rawx.handsandhead.com',
          actor: 'Theme Studio',
        })
      );
      return {
        ...state,
        themes: state.themes.map((t) => ({
          ...t,
          status: t.id === action.payload ? 'Live' : 'Draft',
          updatedAt: t.id === action.payload ? 'Published just now' : t.updatedAt,
        })),
        toastMessage:
          state.locale === 'bn' ? 'থিম স্টোরফ্রন্টে প্রকাশিত হয়েছে' : 'Theme published to storefront',
      };
    }

    case 'UPDATE_SETTINGS':
      return {
        ...state,
        settings: { ...state.settings, ...action.payload },
        toastMessage:
          state.locale === 'bn' ? 'স্টোর সেটিংস সংরক্ষিত হয়েছে' : 'Store settings saved',
      };

    case 'SET_COMMAND_OPEN':
      return { ...state, commandOpen: action.payload };

    case 'SET_JSON_DRAWER_OPEN':
      return { ...state, jsonDrawerOpen: action.payload };

    case 'SET_SWARM_DOCK_OPEN':
      return { ...state, swarmDockOpen: action.payload };

    case 'TOGGLE_SWARM_DOCK':
      return { ...state, swarmDockOpen: !state.swarmDockOpen };

    case 'SET_SWARM_PROMPT':
      return { ...state, swarm: { ...state.swarm, customPrompt: action.payload } };

    case 'SET_SWARM_BRAIN_MODE':
      return {
        ...state,
        swarm: { ...state.swarm, brainMode: action.payload, cloudError: null },
        toastMessage:
          action.payload === 'local'
            ? state.locale === 'bn'
              ? 'Local Brain (অফলাইন <15ms) সক্রিয়'
              : 'Local Brain (<15ms offline) active'
            : action.payload === 'hybrid'
              ? state.locale === 'bn'
                ? 'Hybrid Auto (Local + Gemini স্ট্রিম) সক্রিয়'
                : 'Hybrid Auto (Local <15ms + Gemini Stream) active'
              : state.locale === 'bn'
                ? 'Cloud Gemini মোড সক্রিয়'
                : 'Cloud Gemini mode active',
      };

    case 'SET_SWARM_CLOUD_ERROR':
      return {
        ...state,
        swarm: { ...state.swarm, running: false, cloudError: action.payload },
      };

    case 'SWARM_SET_STREAM_RUN': {
      const sr = action.payload;
      const isLive = Boolean(
        sr && (sr.status === 'preflight' || sr.status === 'streaming' || sr.status === 'awaiting_tools')
      );
      return {
        ...state,
        swarm: {
          ...state.swarm,
          running: isLive,
          cloudError: sr?.errorMessage || null,
          streamRun: sr,
        },
      };
    }

    case 'SWARM_PATCH_STREAM_RUN': {
      const cur = state.swarm.streamRun;
      if (!cur || cur.runId !== action.payload.runId) return state;

      let nextToolCalls = cur.toolCalls;
      if (action.payload.upsertToolCall) {
        const tc = action.payload.upsertToolCall;
        const exists = nextToolCalls.some((item) => item.id === tc.id);
        nextToolCalls = exists
          ? nextToolCalls.map((item) => (item.id === tc.id ? { ...item, ...tc } : item))
          : [...nextToolCalls, tc];
      }

      let nextDiffs = cur.diffs;
      if (action.payload.appendDiffs && action.payload.appendDiffs.length > 0) {
        const existingIds = new Set(nextDiffs.map((d) => d.id));
        const fresh = action.payload.appendDiffs.filter((d) => !existingIds.has(d.id));
        if (fresh.length > 0) nextDiffs = [...nextDiffs, ...fresh];
      }

      const nextRun: SwarmStreamRunState = {
        ...cur,
        ...(action.payload.patch || {}),
        narrativeText: action.payload.narrativeDelta
          ? `${cur.narrativeText}${action.payload.narrativeDelta}`
          : (action.payload.patch?.narrativeText ?? cur.narrativeText),
        toolCalls: nextToolCalls,
        diffs: nextDiffs,
      };

      const stillRunning =
        nextRun.status === 'preflight' ||
        nextRun.status === 'streaming' ||
        nextRun.status === 'awaiting_tools';

      const nextAgentStatuses = { ...state.swarm.agentStatuses };
      if (action.payload.patch?.activeAgent) {
        nextAgentStatuses[action.payload.patch.activeAgent] = stillRunning ? 'Running' : 'Done';
      }
      if (action.payload.upsertToolCall) {
        const tc = action.payload.upsertToolCall;
        nextAgentStatuses[tc.agentId] =
          tc.status === 'Running' ? 'Running' : tc.status === 'Applied' ? 'Patched' : 'Done';
      }

      return {
        ...state,
        swarm: {
          ...state.swarm,
          running: stillRunning,
          cloudError: nextRun.errorMessage,
          agentStatuses: nextAgentStatuses,
          streamRun: nextRun,
        },
      };
    }

    case 'SWARM_SAVE_ROLLBACK_SNAPSHOT':
      return {
        ...state,
        swarm: {
          ...state.swarm,
          rollbackSnapshots: [
            action.payload,
            ...(state.swarm.rollbackSnapshots || []).filter((s) => s.runId !== action.payload.runId),
          ].slice(0, 10),
        },
      };

    case 'SWARM_APPLY_TOOL_EFFECTS': {
      const { templatePatch, newMetaobject, newDiscount, newBuilderProduct, orderStatusPatch } =
        action.payload;
      let nextState: PlatformState = state;
      if (templatePatch) {
        const nextTemplates = {
          ...nextState.templates,
          [templatePatch.templateKey]: templatePatch.nextSections,
        };
        const qa = auditTemplateQa(templatePatch.nextSections);
        nextState = {
          ...nextState,
          ...pushTemplateHistory(nextState, nextTemplates),
          selectedSectionId: templatePatch.selectedSectionId ?? nextState.selectedSectionId,
          swarm: { ...nextState.swarm, lastQaReport: qa },
        };
      }
      if (newMetaobject) {
        nextState = {
          ...nextState,
          metaobjects: [
            newMetaobject,
            ...nextState.metaobjects.filter((m) => m.id !== newMetaobject.id),
          ],
        };
      }
      if (newDiscount) {
        nextState = {
          ...nextState,
          discounts: [
            newDiscount,
            ...nextState.discounts.filter((d) => d.id !== newDiscount.id),
          ],
        };
      }
      if (newBuilderProduct) {
        nextState = {
          ...nextState,
          products: [
            newBuilderProduct,
            ...nextState.products.filter((p) => p.id !== newBuilderProduct.id),
          ],
        };
      }
      if (orderStatusPatch) {
        nextState = {
          ...nextState,
          orders: nextState.orders.map((o) =>
            o.id === orderStatusPatch.id
              ? { ...o, fulfillmentStatus: orderStatusPatch.status }
              : o
          ),
        };
      }
      return nextState;
    }

    case 'SWARM_MARK_SNAPSHOT_REVERTED': {
      const { runId, restoredVaultCount } = action.payload;
      const snap = (state.swarm.rollbackSnapshots || []).find((s) => s.runId === runId);
      if (!snap || snap.reverted) return state;

      const updatedSnaps = (state.swarm.rollbackSnapshots || []).map((s) =>
        s.runId === runId ? { ...s, reverted: true } : s
      );

      const nextStreamRun =
        state.swarm.streamRun && state.swarm.streamRun.runId === runId
          ? {
              ...state.swarm.streamRun,
              status: 'aborted' as const,
              phaseLabelEn: `Reverted ${restoredVaultCount} records + studio layout`,
              phaseLabelBn: `${restoredVaultCount}টি রেকর্ড ও স্টুডিও লেআউট পুনরুদ্ধার হয়েছে`,
            }
          : state.swarm.streamRun;

      return {
        ...state,
        ...pushTemplateHistory(state, snap.templates),
        metaobjects: snap.metaobjects as CmsMetaobjectRecord[],
        discounts: snap.discounts as DiscountRule[],
        products: snap.builderProducts as AdminProduct[],
        swarm: {
          ...state.swarm,
          lastQaReport: auditTemplateQa(snap.templates[state.activeTemplateKey] || []),
          rollbackSnapshots: updatedSnaps,
          streamRun: nextStreamRun,
        },
        toastMessage:
          state.locale === 'bn'
            ? `রান রিভার্ট হয়েছে (${restoredVaultCount} রেকর্ড পুনরুদ্ধার)`
            : `Run reverted (${restoredVaultCount} Vault records & studio restored)`,
      };
    }

    case 'SWARM_COMMIT_STREAM_WORKFLOW': {
      const wf = action.payload;
      const promptTrimmed = (state.swarm.streamRun?.prompt || '').trim();
      const traceEvt: SwarmTraceEvent = {
        id: `evt-hs-${Date.now()}`,
        timestamp: wf.timestamp,
        agentId: 'ORCHESTRATOR',
        status: 'Patched',
        messageEn: wf.summaryEn,
        messageBn: wf.summaryBn,
        patchTag: `HYBRID:${wf.executionMs}ms`,
        brainMode: wf.brainMode,
      };
      return {
        ...state,
        swarm: {
          ...state.swarm,
          running: false,
          lastExecutionMs: wf.executionMs,
          recentPrompts: promptTrimmed
            ? [promptTrimmed, ...state.swarm.recentPrompts.filter((p) => p !== promptTrimmed)].slice(0, 6)
            : state.swarm.recentPrompts,
          executionLog: [traceEvt, ...state.swarm.executionLog].slice(0, 30),
          workflowHistory: [wf, ...state.swarm.workflowHistory].slice(0, 12),
        },
      };
    }

    case 'SWARM_LOCAL_INSTANT_RUN': {
      const {
        directiveId,
        promptText,
        nextSections,
        newMetaobject,
        newProducts,
        selectedSectionId,
        nextIterationDelta,
        executionMs,
        summaryEn,
        summaryBn,
        tags,
      } = action.payload;

      const qaReport = auditTemplateQa(nextSections);
      const nextTemplates = { ...state.templates, [state.activeTemplateKey]: nextSections };
      const nowTime = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });

      const allAgents: SwarmAgentId[] = [
        'ORCHESTRATOR',
        'EYE-VISION',
        'SECTION-ARCHITECT',
        'CMS-METAOBJECT',
        'COMMERCE-SYNC',
        'QA-SENTINEL',
      ];

      const agentStatuses: Record<SwarmAgentId, AgentExecutionStatus> = {
        ORCHESTRATOR: 'Done',
        'EYE-VISION': 'Patched',
        'SECTION-ARCHITECT': 'Patched',
        'CMS-METAOBJECT': newMetaobject ? 'Patched' : 'Done',
        'COMMERCE-SYNC': newProducts ? 'Patched' : 'Done',
        'QA-SENTINEL': 'Done',
      };

      const pipelineSteps: SwarmPipelineStep[] = allAgents.map((id, i) => ({
        agentId: id,
        status: agentStatuses[id],
        handoffTo: allAgents[i + 1],
        summaryEn: `${id} · ${executionMs}ms · ${tags[i % tags.length] || 'VERIFIED'}`,
        summaryBn: `${id} · ${executionMs}ms · সম্পন্ন`,
      }));

      const traceEvent: SwarmTraceEvent = {
        id: `evt-lb-${Date.now()}`,
        timestamp: nowTime,
        agentId: 'ORCHESTRATOR',
        status: 'Patched',
        messageEn: summaryEn,
        messageBn: summaryBn,
        patchTag: `LOCAL:${executionMs}ms`,
        brainMode: 'local',
      };

      const workflow: SwarmWorkflowRecord = {
        id: `wf-lb-${Date.now().toString(36)}`,
        directiveId,
        labelEn: promptText || 'Local Brain Synthesis',
        labelBn: promptText || 'লোকাল ব্রেন সিন্থেসিস',
        targetTemplate: state.activeTemplateKey,
        branchId: state.activeBranch,
        agentsExecuted: allAgents,
        brainMode: 'local',
        executionMs,
        timestamp: nowTime,
        summaryEn,
        summaryBn,
      };

      return {
        ...state,
        ...pushTemplateHistory(state, nextTemplates),
        selectedSectionId: selectedSectionId ?? state.selectedSectionId,
        shuffleIteration: state.shuffleIteration + nextIterationDelta,
        metaobjects: newMetaobject ? [newMetaobject, ...state.metaobjects] : state.metaobjects,
        products: newProducts ? [...newProducts, ...state.products] : state.products,
        swarm: {
          ...state.swarm,
          running: false,
          cloudError: null,
          activeDirective: directiveId,
          lastExecutionMs: executionMs,
          recentPrompts: promptText
            ? [promptText, ...state.swarm.recentPrompts.filter((p) => p !== promptText)].slice(0, 6)
            : state.swarm.recentPrompts,
          agentStatuses,
          agentOutputs: {
            ORCHESTRATOR: `Split & merged in ${executionMs}ms`,
            'EYE-VISION': `${state.visualMemories.length} Eye nodes · stride #${state.shuffleIteration + nextIterationDelta}`,
            'SECTION-ARCHITECT': `${nextSections.length} sections on ${state.activeTemplateKey}`,
            'CMS-METAOBJECT': newMetaobject
              ? `Added ${newMetaobject.handle}`
              : `${state.metaobjects.length} metaobjects verified`,
            'COMMERCE-SYNC': newProducts
              ? `Spawned +${newProducts.length} SKUs`
              : `${state.products.length} SKUs synced`,
            'QA-SENTINEL': `${qaReport.passedCount}/${qaReport.totalChecks} verified · Zero italics`,
          },
          pipelineSteps,
          lastQaReport: qaReport,
          executionLog: [traceEvent, ...state.swarm.executionLog].slice(0, 30),
          workflowHistory: [workflow, ...state.swarm.workflowHistory].slice(0, 12),
        },
        toastMessage: state.locale === 'bn' ? summaryBn : summaryEn,
      };
    }

    case 'SWARM_START_RUN': {
      const nextStatuses: Record<SwarmAgentId, AgentExecutionStatus> = {
        ORCHESTRATOR: 'Idle',
        'EYE-VISION': 'Idle',
        'SECTION-ARCHITECT': 'Idle',
        'CMS-METAOBJECT': 'Idle',
        'COMMERCE-SYNC': 'Idle',
        'QA-SENTINEL': 'Idle',
      };
      const startEvent: SwarmTraceEvent = {
        id: `evt-start-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        agentId: 'ORCHESTRATOR',
        status: 'Running',
        messageEn: `Initialized ${action.payload.steps.length}-agent pipeline (${state.swarm.brainMode.toUpperCase()})`,
        messageBn: `${state.activeTemplateKey}-এর জন্য ${action.payload.steps.length}-এজেন্ট পাইপলাইন শুরু`,
        patchTag: action.payload.directiveId.toUpperCase(),
        brainMode: state.swarm.brainMode,
      };
      return {
        ...state,
        swarm: {
          ...state.swarm,
          running: true,
          cloudError: null,
          activeDirective: action.payload.directiveId,
          customPrompt: action.payload.customPrompt,
          recentPrompts: action.payload.customPrompt.trim()
            ? [
                action.payload.customPrompt.trim(),
                ...state.swarm.recentPrompts.filter((p) => p !== action.payload.customPrompt.trim()),
              ].slice(0, 6)
            : state.swarm.recentPrompts,
          agentStatuses: nextStatuses,
          pipelineSteps: action.payload.steps,
          executionLog: [startEvent, ...state.swarm.executionLog].slice(0, 30),
        },
      };
    }

    case 'SWARM_MARK_AGENT_ACTIVE': {
      const { stepIndex, agentId } = action.payload;
      return {
        ...state,
        swarm: {
          ...state.swarm,
          agentStatuses: { ...state.swarm.agentStatuses, [agentId]: 'Running' },
          pipelineSteps: state.swarm.pipelineSteps.map((s, idx) =>
            idx === stepIndex ? { ...s, status: 'Running' } : s
          ),
        },
      };
    }

    case 'SWARM_EXECUTE_AGENT': {
      const { stepIndex, agentId, directiveId, customPrompt } = action.payload;
      const currentList = state.templates[state.activeTemplateKey] || [];
      const res = executeAgentStepOnSections({
        agentId,
        directiveId,
        customPrompt,
        sections: currentList,
        mediaPool: state.mediaPool,
        products: state.products,
        markets: state.markets,
        metaobjects: state.metaobjects,
        visualMemories: state.visualMemories,
        activeBranch: state.activeBranch,
        iteration: state.shuffleIteration + state.swarm.config.distantStrideSeed,
        autoQaFix: state.swarm.config.autoQaFix,
      });
      const changed = res.sections !== currentList;
      const nextTemplates = changed
        ? { ...state.templates, [state.activeTemplateKey]: res.sections }
        : state.templates;
      const outputMsg = state.locale === 'bn' ? res.outputBn : res.outputEn;

      const traceEvent: SwarmTraceEvent = {
        id: `evt-${agentId}-${Date.now()}-${stepIndex}`,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        agentId,
        status: res.finalStatus,
        messageEn: res.outputEn,
        messageBn: res.outputBn,
        patchTag: res.patchTag,
        brainMode: state.swarm.brainMode,
      };

      return {
        ...state,
        ...(changed ? pushTemplateHistory(state, nextTemplates) : {}),
        selectedSectionId: res.selectedSectionId ?? state.selectedSectionId,
        shuffleIteration: res.nextIteration ?? state.shuffleIteration,
        metaobjects: res.newMetaobject ? [res.newMetaobject, ...state.metaobjects] : state.metaobjects,
        products: res.newProducts ? [...res.newProducts, ...state.products] : state.products,
        swarm: {
          ...state.swarm,
          lastQaReport: res.qaReport,
          agentStatuses: { ...state.swarm.agentStatuses, [agentId]: res.finalStatus },
          agentOutputs: { ...state.swarm.agentOutputs, [agentId]: outputMsg },
          pipelineSteps: state.swarm.pipelineSteps.map((s, idx) =>
            idx === stepIndex
              ? { ...s, status: res.finalStatus, summaryEn: res.outputEn, summaryBn: res.outputBn }
              : s
          ),
          executionLog: [traceEvent, ...state.swarm.executionLog].slice(0, 30),
        },
      };
    }

    case 'SWARM_FINISH_RUN':
      return {
        ...state,
        swarm: {
          ...state.swarm,
          running: false,
          lastExecutionMs: action.payload.workflow.executionMs,
          workflowHistory: [action.payload.workflow, ...state.swarm.workflowHistory].slice(0, 12),
        },
        toastMessage:
          state.locale === 'bn'
            ? action.payload.workflow.summaryBn
            : action.payload.workflow.summaryEn,
      };

    case 'RUN_QA_AUTO_FIX': {
      const currentList = state.templates[state.activeTemplateKey] || [];
      const fixed = autoFixTemplateQa(currentList, state.mediaPool, state.shuffleIteration + 1);
      const report: QaAuditReport = auditTemplateQa(fixed);
      const nextTemplates = { ...state.templates, [state.activeTemplateKey]: fixed };
      const fixEvent: SwarmTraceEvent = {
        id: `evt-qafix-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        agentId: 'QA-SENTINEL',
        status: 'Patched',
        messageEn: `Auto-fixed violations · ${report.passedCount}/${report.totalChecks} checks valid`,
        messageBn: `স্বয়ংক্রিয় সংশোধন সম্পন্ন · ${report.passedCount}/${report.totalChecks}`,
        patchTag: 'QA:SENTINEL',
      };
      return {
        ...state,
        ...pushTemplateHistory(state, nextTemplates),
        shuffleIteration: state.shuffleIteration + 1,
        swarm: {
          ...state.swarm,
          lastQaReport: report,
          agentStatuses: { ...state.swarm.agentStatuses, 'QA-SENTINEL': 'Patched' },
          agentOutputs: {
            ...state.swarm.agentOutputs,
            'QA-SENTINEL':
              state.locale === 'bn'
                ? `স্বয়ংক্রিয় ঠিক সম্পন্ন · ${report.passedCount}/${report.totalChecks}`
                : `Sentinel patched · ${report.passedCount}/${report.totalChecks} verified`,
          },
          executionLog: [fixEvent, ...state.swarm.executionLog].slice(0, 30),
        },
        toastMessage:
          state.locale === 'bn'
            ? `QA-SENTINEL সংশোধন সম্পন্ন (${report.passedCount}/${report.totalChecks})`
            : `QA-SENTINEL auto-fix applied (${report.passedCount}/${report.totalChecks})`,
      };
    }

    case 'UPDATE_SWARM_CONFIG':
      return {
        ...state,
        swarm: { ...state.swarm, config: { ...state.swarm.config, ...action.payload } },
        toastMessage:
          state.locale === 'bn' ? 'সোয়ার্ম কনফিগ সংরক্ষিত হয়েছে' : 'Swarm config updated',
      };

    case 'BIND_SKU_TO_TEMPLATE': {
      const currentList = state.templates[state.activeTemplateKey] || [];
      queueMicrotask(() =>
        emitRawxActivity({
          type: 'SKU_PUSHED',
          title: `SKU Pinned: ${action.payload.title}`,
          detail: `Bound to live storefront blocks on ${state.activeTemplateKey}`,
          routeOrSku: `SKU // ${action.payload.sku}`,
          actor: 'Catalog Sync',
        })
      );
      const nextList = currentList.map((sec) => {
        if (sec.category !== 'commerce_merch' && sec.category !== 'cinema_hero') return sec;
        const prevSkus = String(sec.props.customJsonMeta?.boundSkus || '');
        const merged = prevSkus.includes(action.payload.sku)
          ? prevSkus
          : [action.payload.sku, ...prevSkus.split(',').map((s) => s.trim()).filter(Boolean)]
              .slice(0, 4)
              .join(', ');
        return {
          ...sec,
          props: {
            ...sec.props,
            badgeCode: action.payload.sku,
            customJsonMeta: {
              ...(sec.props.customJsonMeta || {}),
              pinnedSku: action.payload.sku,
              pinnedTitle: action.payload.title,
              boundSkus: merged,
            },
          },
        };
      });
      const nextTemplates = { ...state.templates, [state.activeTemplateKey]: nextList };
      return {
        ...state,
        ...pushTemplateHistory(state, nextTemplates),
        toastMessage:
          state.locale === 'bn'
            ? `${action.payload.sku} সক্রিয় সেকশনে যুক্ত হয়েছে`
            : `Bound ${action.payload.sku} to ${state.activeTemplateKey}`,
      };
    }

    case 'CLEAR_SWARM_LOG':
      return { ...state, swarm: { ...state.swarm, executionLog: [] } };

    case 'RESET_WORKSPACE_UI':
      return {
        ...state,
        commandOpen: false,
        jsonDrawerOpen: false,
        swarmDockOpen: false,
        authModalOpen: false,
        billingModalOpen: false,
        proSyncDrawerOpen: false,
        osVisualMode: 'AI Command Stage',
        shellMode: 'Admin Overview',
        activeNav: 'Home',
        swarm: { ...state.swarm, customPrompt: '', cloudError: null },
        toastMessage: state.locale === 'bn' ? 'ওয়ার্কস্পেস রিসেট হয়েছে' : 'Workspace reset',
      };

    case 'IMPORT_SWARM_WORKFLOWS':
      return { ...state, swarm: { ...state.swarm, workflowHistory: action.payload.slice(0, 12) } };

    case 'SET_AUTH_MODAL_OPEN':
      return { ...state, authModalOpen: action.payload };

    case 'SIGN_IN_ACCOUNT':
      return {
        ...state,
        account: action.payload,
        authModalOpen: false,
        toastMessage:
          state.locale === 'bn'
            ? `স্বাগতম, ${action.payload.displayName}`
            : `Signed in as ${action.payload.displayName}`,
      };

    case 'SIGN_OUT_TO_WORKSPACE':
      return {
        ...state,
        account: INITIAL_ACCOUNT,
        toastMessage: state.locale === 'bn' ? 'ওয়ার্কস্পেস প্রোফাইলে ফেরত' : 'Switched to workspace account',
      };

    case 'SWITCH_TENANT': {
      const target = state.tenants.find((t) => t.id === action.payload);
      if (!target) return state;
      return {
        ...state,
        activeTenantId: target.id,
        activeBranch: target.branchId,
        settings: {
          ...state.settings,
          storeName: target.name,
          primaryDomain: target.domain,
        },
        toastMessage:
          state.locale === 'bn' ? `স্টোর পরিবর্তন: ${target.name}` : `Active store: ${target.name}`,
      };
    }

    case 'CREATE_TENANT': {
      const cleanName = action.payload.name.trim() || `Store #${state.tenants.length + 1}`;
      const handle = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'new-store';
      const customDomain = action.payload.domain?.trim().toLowerCase().replace(/^https?:\/\//, '');
      const created: StoreTenant = {
        id: `tenant-${Date.now().toString(36)}`,
        name: cleanName,
        handle,
        domain: customDomain || `${handle}.handsandhead.com`,
        branchId: action.payload.branchId,
        currency: action.payload.branchId === 'EU_WHOLESALE' ? 'EUR' : action.payload.branchId === 'JP_EXPORT' ? 'JPY' : 'BDT',
        planId: action.payload.planId || 'starter',
        subscriptionStatus: 'active',
        ownerUid: state.account.uid,
        ownerEmail: state.account.email,
        badgeCode: cleanName.slice(0, 4).toUpperCase(),
        createdAt: new Date().toISOString().slice(0, 10),
      };
      return {
        ...state,
        tenants: [...state.tenants, created],
        activeTenantId: created.id,
        activeBranch: created.branchId,
        settings: {
          ...state.settings,
          storeName: created.name,
          primaryDomain: created.domain,
        },
        authModalOpen: false,
        toastMessage:
          state.locale === 'bn' ? `নতুন স্টোর তৈরি হয়েছে: ${created.name}` : `Created store ${created.name}`,
      };
    }

    case 'SET_BILLING_MODAL':
      return {
        ...state,
        billingModalOpen: action.payload.open,
        billingPreselectPlanId: action.payload.planId ?? state.billingPreselectPlanId,
      };

    case 'COMPLETE_PLAN_CHECKOUT': {
      const plan = SAAS_PLANS.find((p) => p.id === action.payload.planId) || SAAS_PLANS[1];
      const invoice: BillingInvoice = {
        id: `inv-${Date.now().toString(36)}`,
        invoiceNumber:
          action.payload.invoiceNumber || `INV-HH-${Math.floor(1000 + Math.random() * 8999)}`,
        planId: plan.id,
        planName: plan.name,
        gateway: action.payload.gateway,
        amountBdt: plan.priceBdt,
        amountUsd: plan.priceUsd,
        trxId: action.payload.trxId,
        payerAccount: action.payload.payerAccount,
        status: 'Verified',
        paidAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        tenantId: state.activeTenantId,
      };
      return {
        ...state,
        tenants: state.tenants.map((t) =>
          t.id === state.activeTenantId
            ? {
                ...t,
                planId: plan.id,
                subscriptionStatus: 'active',
                expiresAt: action.payload.expiresAt || t.expiresAt,
              }
            : t
        ),
        invoices: [invoice, ...state.invoices],
        billingModalOpen: false,
        toastMessage:
          state.locale === 'bn'
            ? `${plan.nameBn} প্ল্যান সক্রিয় হয়েছে (${action.payload.trxId})`
            : `${plan.name} plan activated (${action.payload.trxId})`,
      };
    }

    case 'SET_PRO_SYNC_DRAWER_OPEN':
      return { ...state, proSyncDrawerOpen: action.payload };

    case 'SET_SHOPIFY_DRAWER_OPEN':
      return { ...state, shopifyDrawerOpen: action.payload };

    case 'SET_CLOUD_SYNC':
      return { ...state, cloudSync: { ...state.cloudSync, ...action.payload } };

    case 'MERGE_FIRESTORE_TENANTS': {
      const existingIds = new Set(state.tenants.map((t) => t.id));
      const newTenants = action.payload.filter((t) => !existingIds.has(t.id));
      if (newTenants.length === 0) return state;
      const merged = [...state.tenants, ...newTenants];
      return {
        ...state,
        tenants: merged,
        cloudSync: { ...state.cloudSync, syncedTenantsCount: merged.length },
      };
    }

    case 'TRIGGER_EDGE_SYNC': {
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const totalRecords =
        state.orders.length + state.products.length + state.metaobjects.length + state.templates.Home.length;
      return {
        ...state,
        syncStatus: 'Synced',
        lastSyncAt: nowTime,
        edgeEndpoints: state.edgeEndpoints.map((ep) =>
          !action.payload || ep.id === action.payload
            ? { ...ep, status: 'Synced', lastSyncAt: 'Just now', recordsCount: totalRecords }
            : ep
        ),
        toastMessage:
          state.locale === 'bn'
            ? `প্রো ডেটা সিঙ্ক সম্পন্ন (${totalRecords} রেকর্ড)`
            : `Pro Data Sync complete (${totalRecords} records)`,
      };
    }

    case 'SAVE_SNAPSHOT': {
      const label =
        action.payload?.trim() ||
        `Snapshot #${state.snapshots.length + 1} (${state.activeTemplateKey})`;
      const snap: StoreSnapshotVaultItem = {
        id: `snap-${Date.now().toString(36)}`,
        label,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        tenantId: state.activeTenantId,
        sectionCount: state.templates[state.activeTemplateKey].length,
        brainMode: state.swarm.brainMode,
        agentsTouched: ['ORCHESTRATOR', 'SECTION-ARCHITECT', 'QA-SENTINEL'],
        templates: state.templates,
        designTokens: { ...state.rawxDesignTokens },
        moodId: state.rawxMoodId,
      };
      return {
        ...state,
        snapshots: [snap, ...state.snapshots].slice(0, 12),
        toastMessage: state.locale === 'bn' ? `স্ন্যাপশট সংরক্ষিত: ${label}` : `Saved ${label}`,
      };
    }

    case 'RESTORE_SNAPSHOT': {
      const snap = state.snapshots.find((s) => s.id === action.payload);
      if (!snap) return state;
      return {
        ...state,
        ...pushTemplateHistory(state, snap.templates),
        rawxDesignTokens: snap.designTokens ? { ...snap.designTokens } : state.rawxDesignTokens,
        rawxMoodId: snap.moodId || state.rawxMoodId,
        toastMessage:
          state.locale === 'bn' ? `স্ন্যাপশট পুনরুদ্ধার: ${snap.label}` : `Restored ${snap.label}`,
      };
    }

    case 'ADD_METAOBJECT':
      return {
        ...state,
        metaobjects: [action.payload, ...state.metaobjects],
        toastMessage:
          state.locale === 'bn'
            ? `মেটাঅবজেক্ট যুক্ত: ${action.payload.handle}`
            : `Created metaobject ${action.payload.handle}`,
      };

    case 'DELETE_METAOBJECT':
      return {
        ...state,
        metaobjects: state.metaobjects.filter((m) => m.id !== action.payload),
      };

    case 'TOGGLE_GROWTH_CAMPAIGN':
      return {
        ...state,
        growthMetrics: state.growthMetrics.map((g) =>
          g.id === action.payload
            ? { ...g, status: g.status === 'Active' ? 'Paused' : 'Active' }
            : g
        ),
      };

    case 'IMPORT_FULL_BUNDLE': {
      const b = action.payload;
      return {
        ...state,
        templates: b.templates || state.templates,
        metaobjects: Array.isArray(b.metaobjects) ? b.metaobjects : state.metaobjects,
        visualMemories: Array.isArray(b.visualMemories) ? b.visualMemories : state.visualMemories,
        orders: INITIAL_ORDERS,
        products: INITIAL_PRODUCTS,
        customers: INITIAL_CUSTOMERS,
        discounts: Array.isArray(b.discounts) ? b.discounts : state.discounts,
        invoices: Array.isArray(b.invoices) ? b.invoices : state.invoices,
        settings: b.settings ? { ...state.settings, ...b.settings } : state.settings,
        proSyncDrawerOpen: false,
        toastMessage:
          state.locale === 'bn' ? 'পোর্টেবল বান্ডেল ইম্পোর্ট সম্পন্ন' : 'Portable workspace bundle imported',
      };
    }

    case 'APPLY_CROSS_TAB_STATE':
      return {
        ...state,
        ...action.payload,
        orders: state.orders,
        products: state.products,
        customers: INITIAL_CUSTOMERS,
        syncStatus: 'Synced',
        lastSyncAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

    case 'ADD_VISUAL_MEMORY':
      return {
        ...state,
        visualMemories: [
          action.payload,
          ...state.visualMemories.filter((m) => m.id !== action.payload.id),
        ].slice(0, 30),
        toastMessage:
          state.locale === 'bn'
            ? `ভিশন মেমোরি সংরক্ষিত: ${action.payload.suggestedSku}`
            : `Saved to Visual Memory: ${action.payload.suggestedSku}`,
      };

    case 'DELETE_VISUAL_MEMORY':
      return {
        ...state,
        visualMemories: state.visualMemories.filter((m) => m.id !== action.payload),
      };

    case 'TOGGLE_VISUAL_MEMORY_TRAINING':
      return {
        ...state,
        visualMemories: state.visualMemories.map((m) =>
          m.id === action.payload ? { ...m, trainedInLocalBrain: !m.trainedInLocalBrain } : m
        ),
      };

    case 'SPAWN_PRODUCT_FROM_VISION': {
      const prod = buildProductFromVisualMemory(action.payload, state.activeBranch);
      const meta = buildMetaobjectFromVisualMemory(action.payload);
      queueMicrotask(() =>
        emitRawxActivity({
          type: 'SKU_PUSHED',
          title: `Eye of AI Spawned SKU: ${prod.title}`,
          detail: `Created product & CMS metaobject (${action.payload.gsmOrMm})`,
          routeOrSku: `SKU // ${prod.sku}`,
          actor: 'Eye of AI',
        })
      );
      return {
        ...state,
        products: [prod, ...state.products],
        metaobjects: [meta, ...state.metaobjects],
        visualMemories: state.visualMemories.some((m) => m.id === action.payload.id)
          ? state.visualMemories
          : [action.payload, ...state.visualMemories],
        toastMessage:
          state.locale === 'bn'
            ? `প্রোডাক্ট ও মেটাঅবজেক্ট তৈরি: ${prod.sku}`
            : `Created Product Draft ${prod.sku} + Metaobject`,
      };
    }

    case 'UPDATE_RAWX_TOKENS':
      return {
        ...state,
        rawxDesignTokens: { ...state.rawxDesignTokens, ...action.payload },
      };

    case 'APPLY_RAWX_MOOD': {
      const preset = RAWX_MOOD_PRESETS.find((m) => m.id === action.payload);
      if (!preset) return state;
      return {
        ...state,
        rawxMoodId: preset.id,
        rawxDesignTokens: { ...preset.tokens },
        toastMessage: `Mood Morphed: ${preset.name} (Copy & SKUs preserved)`,
      };
    }

    case 'SET_RAWX_STAGE': {
      const stage = RAWX_18_STAGES.find((s) => s.id === action.payload);
      if (!stage) return state;
      const list = state.templates[stage.templateKey] || [];
      const matching = list.find((s) => s.type === stage.highlightSectionType);
      queueMicrotask(() =>
        emitRawxActivity({
          type: 'STORY_VIEW',
          title: `Stage Focused: ${stage.label}`,
          detail: `Switched canvas to ${stage.templateKey} · ${stage.highlightSectionType}`,
          routeOrSku: stage.path || `/stage/${stage.id}`,
          actor: 'RAWx Canvas',
        })
      );
      return {
        ...state,
        rawxActiveStageId: stage.id,
        activeTemplateKey: stage.templateKey,
        selectedSectionId: matching?.id || list[0]?.id || state.selectedSectionId,
      };
    }

    case 'SET_AUTOPILOT_INTERVAL':
      return {
        ...state,
        autoShuffleIntervalSec: action.payload,
        toastMessage:
          action.payload === 0
            ? 'Living Autopilot paused'
            : `Living Autopilot active: every ${action.payload}s`,
      };

    case 'PUBLISH_RAWX_LIVE': {
      const payload = buildRawxHeavyPackPayload({
        activeStageId: state.rawxActiveStageId,
        activeTemplateKey: state.activeTemplateKey,
        moodId: state.rawxMoodId,
        designTokens: state.rawxDesignTokens,
        shuffleIteration: state.shuffleIteration,
        templates: state.templates,
      });
      publishRawxLiveSchema(payload);
      const publishedAt = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      queueMicrotask(() =>
        emitRawxActivity({
          type: 'THEME_PUBLISHED',
          title: `RAWx Heavy Pack Published Live (${state.rawxMoodId})`,
          detail: `Synced ${state.templates[state.activeTemplateKey]?.length || 0} sections to rawx_active_schema_v1`,
          routeOrSku: 'https://rawx.handsandhead.com',
          actor: 'RAWx Publisher',
        })
      );
      return {
        ...state,
        lastPublishedRawxAt: publishedAt,
        toastMessage: `PUBLISH LIVE ⚡ synced to rawx_active_schema_v1 (${publishedAt})`,
      };
    }

    case 'SET_ANDROID_MODE':
      return {
        ...state,
        androidMode: action.payload,
        toastMessage: action.payload
          ? state.locale === 'bn'
            ? 'Shopify-Android মোবাইল কমার্স OS চালু'
            : 'Android Mobile Commerce OS view active'
          : state.locale === 'bn'
            ? 'ডেস্কটপ ওয়ার্কস্পেসে ফিরে আসা হয়েছে'
            : 'Returned to Desktop Commerce OS',
      };

    case 'OPEN_LIVE_BROWSER':
      if (action.payload.open) {
        queueMicrotask(() =>
          emitRawxActivity({
            type: 'LIVE_DOMAIN_OPENED',
            title: 'In-App Live Domain Browser Launched',
            detail: `Opened site bridge (${action.payload.siteId || state.liveBrowserSiteId})`,
            routeOrSku: 'https://rawx.handsandhead.com',
            actor: 'Native Browser',
          })
        );
      }
      return {
        ...state,
        liveBrowserOpen: action.payload.open,
        liveBrowserSiteId: action.payload.siteId || state.liveBrowserSiteId,
      };

    case 'SET_SOUND_ALERT':
      return {
        ...state,
        soundAlertEnabled: action.payload,
        toastMessage: action.payload
          ? 'Dopamine Order & Webhook Ring 🔔 Armed'
          : 'Order Ring muted',
      };

    case 'SET_FLOATING_DECK_OPEN':
      return {
        ...state,
        floatingDeckOpen: action.payload,
      };

    case 'SET_TOAST':
      return { ...state, toastMessage: action.payload };

    default:
      return state;
  }
}

export interface SwarmExecuteOptions {
  imageDataUrl?: string;
  voiceTranscript?: string;
  forceBrainMode?: SwarmBrainMode;
}

interface BuilderContextValue {
  state: PlatformState;
  dispatch: React.Dispatch<Action>;
  catalog: SectionDefinition[];
  activeTenant: StoreTenant;
  activePlan: typeof SAAS_PLANS[number];
  canAccessFeature: (gate: FeatureGateKey) => FeatureGateEvaluation;
  exportJsonString: () => string;
  importJsonString: (raw: string) => { ok: boolean; error?: string };
  exportPortableBundleString: () => string;
  resolveMedia: (id?: string) => MediaAssetItem;
  executeSwarmDirective: (
    directiveId: SwarmDirectiveId,
    customPromptOverride?: string,
    options?: SwarmExecuteOptions
  ) => void;
  abortSwarmStream: () => void;
  revertSwarmRun: (runId: string) => void;
  escalateToGemini: (promptOverride?: string, options?: SwarmExecuteOptions) => void;
}

const BuilderContext = createContext<BuilderContextValue | null>(null);

export const BuilderStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(platformReducer, undefined, getInitialState);
  const swarmTimersRef = useRef<number[]>([]);
  const streamAbortRef = useRef<AbortController | null>(null);
  const stateRef = useRef<PlatformState>(state);
  stateRef.current = state;

  const clearSwarmTimers = () => {
    swarmTimersRef.current.forEach((id) => window.clearTimeout(id));
    swarmTimersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearSwarmTimers();
      streamAbortRef.current?.abort();
    };
  }, []);

  const activeTenant =
    state.tenants.find((t) => t.id === state.activeTenantId) || state.tenants[0];
  const activePlan =
    SAAS_PLANS.find((p) => p.id === activeTenant.planId) || SAAS_PLANS[0];

  // Persist to localStorage + IndexedDB + Cross-Tab Ping
  useEffect(() => {
    try {
      const payload = {
        locale: state.locale,
        banglaDefaultSeeded: true,
        osVisualMode: state.osVisualMode,
        activeBranch: state.activeBranch,
        templates: state.templates,
        orders: state.orders,
        products: state.products,
        settings: state.settings,
        discounts: state.discounts,
        markets: state.markets,
        account: state.account,
        tenants: state.tenants,
        activeTenantId: state.activeTenantId,
        invoices: state.invoices,
        metaobjects: state.metaobjects,
        visualMemories: state.visualMemories,
        snapshots: state.snapshots,
        rawxDesignTokens: state.rawxDesignTokens,
        rawxMoodId: state.rawxMoodId,
        rawxActiveStageId: state.rawxActiveStageId,
        autoShuffleIntervalSec: state.autoShuffleIntervalSec,
        lastPublishedRawxAt: state.lastPublishedRawxAt,
        brainMode: state.swarm.brainMode,
        swarmWorkflows: state.swarm.workflowHistory,
        swarmConfig: state.swarm.config,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      writeProSyncSnapshotToIdb(state.activeTenantId, payload).catch(() => {});
      broadcastProSyncPing(state.activeTenantId, 'state_persist');
    } catch {
      // Ignore quota errors
    }
  }, [
    state.locale,
    state.osVisualMode,
    state.activeBranch,
    state.templates,
    state.orders,
    state.products,
    state.settings,
    state.discounts,
    state.markets,
    state.account,
    state.tenants,
    state.activeTenantId,
    state.invoices,
    state.metaobjects,
    state.visualMemories,
    state.snapshots,
    state.rawxDesignTokens,
    state.rawxMoodId,
    state.rawxActiveStageId,
    state.autoShuffleIntervalSec,
    state.lastPublishedRawxAt,
    state.swarm.brainMode,
    state.swarm.workflowHistory,
    state.swarm.config,
  ]);

  // Living Autopilot timed distant reel rotation
  useEffect(() => {
    if (!state.autoShuffleIntervalSec) return;
    const ms = state.autoShuffleIntervalSec * 1000;
    const timer = window.setInterval(() => {
      dispatch({ type: 'SHUFFLE_TEMPLATE_DRAMATIC' });
    }, ms);
    return () => window.clearInterval(timer);
  }, [state.autoShuffleIntervalSec]);

  // Cross-tab instant synchronization via storage event + BroadcastChannel
  useEffect(() => {
    const syncFromStorage = (rawStr: string | null) => {
      if (!rawStr) return;
      try {
        const parsed = JSON.parse(rawStr);
        if (!parsed || !parsed.templates) return;
        dispatch({
          type: 'APPLY_CROSS_TAB_STATE',
          payload: {
            templates: parsed.templates,
            orders: parsed.orders || state.orders,
            products: parsed.products || state.products,
            tenants: parsed.tenants || state.tenants,
            invoices: parsed.invoices || state.invoices,
            metaobjects: parsed.metaobjects || state.metaobjects,
            visualMemories: parsed.visualMemories || state.visualMemories,
          },
        });
      } catch {
        // Ignore cross-tab parse errors
      }
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        syncFromStorage(e.newValue);
      }
    };

    window.addEventListener('storage', onStorage);
    let bc: BroadcastChannel | null = null;
    try {
      if ('BroadcastChannel' in window) {
        bc = new BroadcastChannel(PRO_SYNC_CHANNEL_NAME);
        bc.onmessage = () => {
          syncFromStorage(window.localStorage.getItem(STORAGE_KEY));
        };
      }
    } catch {
      // Ignore BroadcastChannel unavailability
    }

    return () => {
      window.removeEventListener('storage', onStorage);
      if (bc) bc.close();
    };
  }, []);

  // Subscribe to Firebase Auth & hydrate isolated multi-tenant stores from Firestore
  useEffect(() => {
    const unsubscribe = subscribeFirebaseAuth((fbAccount) => {
      if (!fbAccount) {
        dispatch({
          type: 'SET_CLOUD_SYNC',
          payload: { status: 'local_edge', uid: null },
        });
        return;
      }
      dispatch({ type: 'SIGN_IN_ACCOUNT', payload: fbAccount });
      dispatch({
        type: 'SET_CLOUD_SYNC',
        payload: { status: 'firestore', uid: fbAccount.uid },
      });
      fetchUserTenantsFromFirestore(fbAccount.uid)
        .then((remoteTenants) => {
          if (remoteTenants.length > 0) {
            dispatch({ type: 'MERGE_FIRESTORE_TENANTS', payload: remoteTenants });
          }
        })
        .catch(() => {});
    });
    return () => unsubscribe();
  }, []);

  // Debounced Firestore persistence when authenticated (prevents quota thrashing)
  useEffect(() => {
    if (state.account.provider !== 'google' || state.account.uid === 'usr-rakib-himon-01') {
      return;
    }
    const timer = window.setTimeout(() => {
      syncTenantWorkspaceToFirestore({
        account: state.account,
        tenant: activeTenant,
        metrics: {
          productsCount: state.products.length,
          ordersCount: state.orders.length,
          sectionsCount: Object.values(state.templates).flat().length,
          metaobjectsCount: state.metaobjects.length,
          visualMemoriesCount: state.visualMemories.length,
          invoicesCount: state.invoices.length,
        },
      })
        .then((res) => {
          dispatch({
            type: 'SET_CLOUD_SYNC',
            payload: {
              status: res.mode,
              uid: state.account.uid,
              lastCloudSyncAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              notice: res.error || null,
            },
          });
        })
        .catch(() => {});
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [
    state.account.uid,
    state.account.provider,
    activeTenant.id,
    activeTenant.planId,
    state.products.length,
    state.orders.length,
    state.invoices.length,
    state.visualMemories.length,
  ]);

  useEffect(() => {
    if (!state.toastMessage) return;
    const t = setTimeout(() => dispatch({ type: 'SET_TOAST', payload: null }), 2800);
    return () => clearTimeout(t);
  }, [state.toastMessage]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        dispatch({ type: 'SET_COMMAND_OPEN', payload: !state.commandOpen });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.commandOpen]);

  const abortSwarmStream = () => {
    clearSwarmTimers();
    if (streamAbortRef.current) {
      streamAbortRef.current.abort();
      streamAbortRef.current = null;
    }
    const curRun = stateRef.current.swarm.streamRun;
    if (curRun) {
      dispatch({
        type: 'SWARM_PATCH_STREAM_RUN',
        payload: {
          runId: curRun.runId,
          patch: {
            status: 'aborted',
            phaseLabelEn: 'Stopped by operator',
            phaseLabelBn: 'অপারেটর দ্বারা থামানো হয়েছে',
          },
        },
      });
    } else {
      dispatch({ type: 'SET_SWARM_CLOUD_ERROR', payload: null });
    }
  };

  const revertSwarmRun = (runId: string) => {
    const snap = (stateRef.current.swarm.rollbackSnapshots || []).find((s) => s.runId === runId);
    if (!snap || snap.reverted) return;
    const { restoredCount } = revertSwarmVaultEntities(snap);
    dispatch({
      type: 'SWARM_MARK_SNAPSHOT_REVERTED',
      payload: { runId, restoredVaultCount: restoredCount },
    });
  };

  const executeSwarmDirective = (
    directiveId: SwarmDirectiveId,
    customPromptOverride?: string,
    options?: SwarmExecuteOptions
  ) => {
    clearSwarmTimers();
    if (streamAbortRef.current) {
      streamAbortRef.current.abort();
      streamAbortRef.current = null;
    }

    const s = stateRef.current;
    const promptText = (customPromptOverride ?? s.swarm.customPrompt).trim();
    const preset = SWARM_DIRECTIVE_PRESETS.find((p) => p.id === directiveId);
    const effectivePrompt = promptText || (preset ? preset.labelEn : 'Optimize storefront');
    const hasVision = Boolean(options?.imageDataUrl && options.imageDataUrl.startsWith('data:image/'));
    const hasVoice = Boolean(options?.voiceTranscript && options.voiceTranscript.trim().length > 0);
    const effectiveBrain: SwarmBrainMode = options?.forceBrainMode ?? s.swarm.brainMode;
    const detectedLang = detectPromptLanguage(effectivePrompt);

    const runId = `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const snapshot = createPreRunSnapshot({
      runId,
      labelEn: effectivePrompt.slice(0, 48),
      labelBn: effectivePrompt.slice(0, 48),
      templates: s.templates,
      metaobjects: s.metaobjects,
      discounts: s.discounts,
      builderProducts: s.products,
    });
    dispatch({ type: 'SWARM_SAVE_ROLLBACK_SNAPSHOT', payload: snapshot });

    // Pre-flight Local Brain Vault Compaction (<15ms)
    const compactCtx = buildCompactVaultContext({
      prompt: effectivePrompt,
      activeTemplateKey: s.activeTemplateKey,
      templates: s.templates,
      visualMemories: s.visualMemories,
    });

    // Hybrid Fast-Path: Single-intent Vault read queries resolve locally in <15ms with 1-click Gemini Escalation
    if (
      effectiveBrain === 'hybrid' &&
      directiveId === 'custom' &&
      isSingleIntentFastLookup(effectivePrompt, hasVision)
    ) {
      const qr = queryVaultBrain(effectivePrompt);
      if (qr.matched) {
        const previewLines = qr.previewRows
          .slice(0, 5)
          .map((r) => `• ${r.primary} — ${r.metric} (${r.badge})`)
          .join('\n');
        const bnHeader = `${qr.titleBn} (${qr.latencyMs}ms লোকাল ভল্ট)`;
        const enHeader = `${qr.titleEn} (${qr.latencyMs}ms Local Vault)`;
        dispatch({
          type: 'SWARM_SET_STREAM_RUN',
          payload: {
            runId,
            prompt: effectivePrompt,
            detectedLang,
            brainUsed: 'local',
            status: 'completed',
            activeAgent: 'COMMERCE-SYNC',
            phaseLabelEn: `Local Fast-Path · ${qr.latencyMs}ms`,
            phaseLabelBn: `লোকাল ফাস্ট-পাথ · ${qr.latencyMs}ms`,
            narrativeText: `${detectedLang === 'bn' ? bnHeader : enHeader}\n${previewLines}`,
            localLatencyMs: qr.latencyMs,
            totalElapsedMs: qr.latencyMs,
            hasVisionAttachment: false,
            hasVoiceInput: hasVoice,
            toolCalls: [],
            diffs: [],
            snapshotId: runId,
            errorMessage: null,
            canEscalateToGemini: true,
          },
        });
        dispatch({ type: 'SET_SWARM_PROMPT', payload: effectivePrompt });
        dispatch({
          type: 'SET_TOAST',
          payload: `${qr.titleEn} · ${qr.latencyMs}ms`,
        });
        return;
      }
    }

    // LOCAL BRAIN MODE (<15ms deterministic AST synthesis, zero API calls)
    if (effectiveBrain === 'local') {
      const currentList = s.templates[s.activeTemplateKey] || [];
      const localRes = runLocalBrainSynthesis({
        prompt: effectivePrompt,
        sections: currentList,
        mediaPool: s.mediaPool,
        products: s.products,
        markets: s.markets,
        metaobjects: s.metaobjects,
        visualMemories: s.visualMemories,
        activeBranch: s.activeBranch,
        iteration: s.shuffleIteration + s.swarm.config.distantStrideSeed,
      });

      const localDiffs: SwarmDiffEntry[] = [];
      if (localRes.selectedSectionId) {
        const createdSec = localRes.nextSections.find((sec) => sec.id === localRes.selectedSectionId);
        if (createdSec) {
          localDiffs.push({
            id: `diff-loc-sec-${createdSec.id}`,
            entityType: 'section',
            entityId: createdSec.id,
            label: `${s.activeTemplateKey} · ${createdSec.name}`,
            action: 'patched',
            fields: [
              { field: 'heading', before: '—', after: createdSec.props.heading },
              {
                field: 'sections',
                before: String(currentList.length),
                after: String(localRes.nextSections.length),
              },
            ],
          });
        }
      }
      if (localRes.newMetaobject) {
        localDiffs.push({
          id: `diff-loc-meta-${localRes.newMetaobject.id}`,
          entityType: 'metaobject',
          entityId: localRes.newMetaobject.id,
          label: localRes.newMetaobject.handle,
          action: 'created',
          fields: [{ field: 'title', before: '—', after: localRes.newMetaobject.title }],
        });
      }
      if (localRes.newProducts && localRes.newProducts.length > 0) {
        localRes.newProducts.forEach((np) => {
          localDiffs.push({
            id: `diff-loc-prd-${np.id}`,
            entityType: 'product',
            entityId: np.id,
            label: `${np.sku} · ${np.title}`,
            action: 'created',
            fields: [{ field: 'priceBdt', before: '—', after: `৳${np.priceBdt.toLocaleString()}` }],
          });
        });
      }

      dispatch({
        type: 'SWARM_LOCAL_INSTANT_RUN',
        payload: {
          directiveId,
          promptText: effectivePrompt,
          nextSections: localRes.nextSections,
          newMetaobject: localRes.newMetaobject,
          newProducts: localRes.newProducts,
          selectedSectionId: localRes.selectedSectionId,
          nextIterationDelta: localRes.nextIterationDelta,
          executionMs: localRes.executionMs,
          summaryEn: localRes.summaryEn,
          summaryBn: localRes.summaryBn,
          tags: localRes.tags,
        },
      });

      dispatch({
        type: 'SWARM_SET_STREAM_RUN',
        payload: {
          runId,
          prompt: effectivePrompt,
          detectedLang,
          brainUsed: 'local',
          status: 'completed',
          activeAgent: 'QA-SENTINEL',
          phaseLabelEn: `Local Brain · ${localRes.executionMs}ms`,
          phaseLabelBn: `লোকাল ব্রেন · ${localRes.executionMs}ms`,
          narrativeText: detectedLang === 'bn' ? localRes.summaryBn : localRes.summaryEn,
          localLatencyMs: localRes.executionMs,
          totalElapsedMs: localRes.executionMs,
          hasVisionAttachment: hasVision,
          hasVoiceInput: hasVoice,
          toolCalls: [],
          diffs: localDiffs,
          snapshotId: runId,
          errorMessage: null,
          canEscalateToGemini: true,
        },
      });
      return;
    }

    // HYBRID / CLOUD GEMINI STREAMING SSE ORCHESTRATOR (/api/gemini/swarm/stream)
    const controller = new AbortController();
    streamAbortRef.current = controller;
    const tStart = typeof performance !== 'undefined' ? performance.now() : Date.now();

    dispatch({
      type: 'SWARM_SET_STREAM_RUN',
      payload: {
        runId,
        prompt: effectivePrompt,
        detectedLang,
        brainUsed: effectiveBrain,
        status: 'streaming',
        activeAgent: hasVision ? 'EYE-VISION' : 'ORCHESTRATOR',
        phaseLabelEn: `Grounded Vault (${compactCtx.localLatencyMs}ms) · Streaming Gemini tools...`,
        phaseLabelBn: `ভল্ট কনটেক্সট প্রস্তুত (${compactCtx.localLatencyMs}ms) · জেমিনি স্ট্রিম চলছে...`,
        narrativeText: '',
        localLatencyMs: compactCtx.localLatencyMs,
        totalElapsedMs: compactCtx.localLatencyMs,
        hasVisionAttachment: hasVision,
        hasVoiceInput: hasVoice,
        toolCalls: [],
        diffs: [],
        snapshotId: runId,
        errorMessage: null,
        canEscalateToGemini: false,
      },
    });

    const elapsedNow = () =>
      Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - tStart));

    const triggerLocalBrainFallback = (reasonRaw: unknown) => {
      const reason = formatSafeError(reasonRaw, 'Gemini stream unavailable');
      const cur = stateRef.current;
      const currentList = cur.templates[cur.activeTemplateKey] || [];
      const localRes = runLocalBrainSynthesis({
        prompt: effectivePrompt,
        sections: currentList,
        mediaPool: cur.mediaPool,
        products: cur.products,
        markets: cur.markets,
        metaobjects: cur.metaobjects,
        visualMemories: cur.visualMemories,
        activeBranch: cur.activeBranch,
        iteration: cur.shuffleIteration + cur.swarm.config.distantStrideSeed,
      });

      const localDiffs: SwarmDiffEntry[] = [];
      if (localRes.selectedSectionId) {
        const createdSec = localRes.nextSections.find((sec) => sec.id === localRes.selectedSectionId);
        if (createdSec) {
          localDiffs.push({
            id: `diff-fb-sec-${createdSec.id}`,
            entityType: 'section',
            entityId: createdSec.id,
            label: `${cur.activeTemplateKey} · ${createdSec.name}`,
            action: 'patched',
            fields: [
              { field: 'heading', before: '—', after: createdSec.props.heading },
              {
                field: 'sections',
                before: String(currentList.length),
                after: String(localRes.nextSections.length),
              },
            ],
          });
        }
      }
      if (localRes.newMetaobject) {
        localDiffs.push({
          id: `diff-fb-meta-${localRes.newMetaobject.id}`,
          entityType: 'metaobject',
          entityId: localRes.newMetaobject.id,
          label: localRes.newMetaobject.handle,
          action: 'created',
          fields: [{ field: 'title', before: '—', after: localRes.newMetaobject.title }],
        });
      }
      if (localRes.newProducts && localRes.newProducts.length > 0) {
        localRes.newProducts.forEach((np) => {
          localDiffs.push({
            id: `diff-fb-prd-${np.id}`,
            entityType: 'product',
            entityId: np.id,
            label: `${np.sku} · ${np.title}`,
            action: 'created',
            fields: [{ field: 'priceBdt', before: '—', after: `৳${np.priceBdt.toLocaleString()}` }],
          });
        });
      }

      dispatch({
        type: 'SWARM_LOCAL_INSTANT_RUN',
        payload: {
          directiveId,
          promptText: effectivePrompt,
          nextSections: localRes.nextSections,
          newMetaobject: localRes.newMetaobject,
          newProducts: localRes.newProducts,
          selectedSectionId: localRes.selectedSectionId,
          nextIterationDelta: localRes.nextIterationDelta,
          executionMs: localRes.executionMs,
          summaryEn: localRes.summaryEn,
          summaryBn: localRes.summaryBn,
          tags: localRes.tags,
        },
      });

      const baseNarrative = detectedLang === 'bn' ? localRes.summaryBn : localRes.summaryEn;
      const fallbackNote =
        detectedLang === 'bn'
          ? `লোকাল ব্রেন ফ্যালব্যাক সক্রিয় হয়েছে (${reason})`
          : `Local Brain fallback active (${reason})`;

      dispatch({
        type: 'SWARM_SET_STREAM_RUN',
        payload: {
          runId,
          prompt: effectivePrompt,
          detectedLang,
          brainUsed: 'local',
          status: 'completed',
          activeAgent: 'QA-SENTINEL',
          phaseLabelEn: `Local Brain Fallback · ${localRes.executionMs}ms (${reason})`,
          phaseLabelBn: `লোকাল ব্রেন ফ্যালব্যাক · ${localRes.executionMs}ms (${reason})`,
          narrativeText: `${baseNarrative}\n\n[${fallbackNote}]`,
          localLatencyMs: localRes.executionMs,
          totalElapsedMs: elapsedNow(),
          hasVisionAttachment: hasVision,
          hasVoiceInput: hasVoice,
          toolCalls: [],
          diffs: localDiffs,
          snapshotId: runId,
          errorMessage: null,
          canEscalateToGemini: true,
        },
      });
    };

    void (async () => {
      try {
        let nextEndpoint = '/api/gemini/swarm/stream';
        let nextBody: Record<string, unknown> = {
          prompt: effectivePrompt,
          voiceTranscript: options?.voiceTranscript || '',
          imageDataUrl: options?.imageDataUrl || '',
          detectedLang,
          locale: s.locale,
          activeTemplateKey: s.activeTemplateKey,
          activeBranch: s.activeBranch,
          vaultContext: compactCtx,
        };

        let loopGuard = 0;
        let finished = false;
        const touchedAgents = new Set<SwarmAgentId>(['ORCHESTRATOR']);

        while (!finished && loopGuard < 5) {
          loopGuard += 1;
          const res = await fetch(nextEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(nextBody),
            signal: controller.signal,
          });

          if (!res.ok) {
            const rawText = await res.text().catch(() => '');
            const parsedJson = parseJsonSafely<Record<string, unknown>>(rawText);
            const msg = formatSafeError(
              parsedJson?.error ?? parsedJson?.message ?? (rawText && !rawText.trim().startsWith('<') ? rawText : null),
              `HTTP ${res.status}`
            );
            triggerLocalBrainFallback(msg);
            return;
          }

          let pendingContinuation: {
            sessionId: string;
            clientTools: Array<{ id: string; name: string; args: Record<string, unknown> }>;
          } | null = null;
          let fallbackTriggeredFromSse = false;

          await consumeSseResponse(res, (eventName, data) => {
            if (eventName === 'phase') {
              const agentId = (String(data['agentId'] || 'ORCHESTRATOR') as SwarmAgentId);
              touchedAgents.add(agentId);
              dispatch({
                type: 'SWARM_PATCH_STREAM_RUN',
                payload: {
                  runId,
                  patch: {
                    status: 'streaming',
                    activeAgent: agentId,
                    phaseLabelEn: formatSafeError(data['labelEn'], 'Streaming...'),
                    phaseLabelBn: formatSafeError(data['labelBn'], 'স্ট্রিম চলছে...'),
                    totalElapsedMs: elapsedNow(),
                  },
                },
              });
            } else if (eventName === 'narrative_delta') {
              const rawDelta = data['delta'];
              const deltaText =
                typeof rawDelta === 'string'
                  ? rawDelta
                  : rawDelta && typeof rawDelta === 'object'
                    ? formatSafeError(rawDelta, '')
                    : '';
              dispatch({
                type: 'SWARM_PATCH_STREAM_RUN',
                payload: {
                  runId,
                  narrativeDelta: deltaText,
                  patch: { totalElapsedMs: elapsedNow() },
                },
              });
            } else if (eventName === 'tool_call') {
              const toolName = String(data['name'] || 'tool');
              const agentId = (String(data['agentId'] || mapToolNameToSwarmAgent(toolName)) as SwarmAgentId);
              touchedAgents.add(agentId);
              dispatch({
                type: 'SWARM_PATCH_STREAM_RUN',
                payload: {
                  runId,
                  patch: { activeAgent: agentId, totalElapsedMs: elapsedNow() },
                  upsertToolCall: {
                    id: String(data['id'] || `call-${Date.now()}`),
                    name: toolName,
                    agentId,
                    args: (data['args'] as Record<string, unknown>) || {},
                    status: 'Running',
                    serverExecuted: Boolean(data['serverExecuted']),
                  },
                },
              });
            } else if (eventName === 'tool_result') {
              const toolName = String(data['name'] || '');
              const agentId = (String(data['agentId'] || mapToolNameToSwarmAgent(toolName)) as SwarmAgentId);
              const serverRes = (data['result'] as Record<string, unknown>) || {};
              let appendedDiffs: SwarmDiffEntry[] | undefined;

              if (toolName === 'dispatch_courier_shipment' && serverRes['ok']) {
                const courierEffects = applyServerCourierDiffToVault({
                  serverResult: serverRes,
                  snapshot,
                });
                appendedDiffs = courierEffects.diffs;
                if (courierEffects.orderPatch) {
                  dispatch({
                    type: 'SWARM_APPLY_TOOL_EFFECTS',
                    payload: { orderStatusPatch: courierEffects.orderPatch },
                  });
                }
              }

              const summaryText =
                toolName === 'dispatch_courier_shipment' && serverRes['trackingCode']
                  ? `Booked ${String(serverRes['provider'] || '').toUpperCase()} · ${String(serverRes['trackingCode'])}`
                  : toolName === 'quote_courier_rates' && Array.isArray(serverRes['quotes'])
                    ? `Quoted ${(serverRes['quotes'] as unknown[]).length} carriers`
                    : 'Executed on server';

              dispatch({
                type: 'SWARM_PATCH_STREAM_RUN',
                payload: {
                  runId,
                  patch: { totalElapsedMs: elapsedNow() },
                  upsertToolCall: {
                    id: String(data['id'] || ''),
                    name: toolName,
                    agentId,
                    args: {},
                    status: (String(data['status'] || 'Applied') as SwarmToolCallTrace['status']),
                    durationMs: Number(data['durationMs'] || 1),
                    serverExecuted: true,
                    resultSummaryEn: summaryText,
                    resultSummaryBn: summaryText,
                  },
                  appendDiffs: appendedDiffs,
                },
              });
            } else if (eventName === 'awaiting_tools') {
              pendingContinuation = {
                sessionId: String(data['sessionId'] || ''),
                clientTools: Array.isArray(data['clientTools'])
                  ? (data['clientTools'] as Array<{
                      id: string;
                      name: string;
                      args: Record<string, unknown>;
                    }>)
                  : [],
              };
            } else if (eventName === 'error') {
              finished = true;
              fallbackTriggeredFromSse = true;
              const sseErr = formatSafeError(data['error'] ?? data['message'], 'Gemini stream unavailable');
              triggerLocalBrainFallback(sseErr);
            } else if (eventName === 'done') {
              finished = true;
              const finalElapsed = elapsedNow();
              const finalStreamRun = stateRef.current.swarm.streamRun;
              dispatch({
                type: 'SWARM_PATCH_STREAM_RUN',
                payload: {
                  runId,
                  patch: {
                    status: 'completed',
                    totalElapsedMs: finalElapsed,
                    phaseLabelEn: `Completed in ${finalElapsed}ms`,
                    phaseLabelBn: `${finalElapsed}ms-এ সম্পন্ন হয়েছে`,
                  },
                },
              });
              dispatch({
                type: 'SWARM_COMMIT_STREAM_WORKFLOW',
                payload: {
                  id: `wf-hs-${Date.now().toString(36)}`,
                  directiveId,
                  labelEn: preset ? preset.labelEn : effectivePrompt.slice(0, 64),
                  labelBn: preset ? preset.labelBn : effectivePrompt.slice(0, 64),
                  targetTemplate: stateRef.current.activeTemplateKey,
                  branchId: stateRef.current.activeBranch,
                  agentsExecuted: Array.from(touchedAgents),
                  brainMode: effectiveBrain,
                  executionMs: finalElapsed,
                  timestamp: new Date().toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  }),
                  summaryEn:
                    (finalStreamRun?.narrativeText || effectivePrompt).slice(0, 140) ||
                    `Hybrid Swarm verified`,
                  summaryBn:
                    (finalStreamRun?.narrativeText || effectivePrompt).slice(0, 140) ||
                    `হাইব্রিড সোয়ার্ম সম্পন্ন`,
                },
              });
            }
          });

          if (fallbackTriggeredFromSse) {
            return;
          }

          if (finished || !pendingContinuation) {
            if (!finished) {
              const finalElapsed = elapsedNow();
              const curStream = stateRef.current.swarm.streamRun;
              if (!curStream?.narrativeText && (curStream?.toolCalls?.length || 0) === 0) {
                triggerLocalBrainFallback('Empty stream response');
                return;
              }
              dispatch({
                type: 'SWARM_PATCH_STREAM_RUN',
                payload: {
                  runId,
                  patch: {
                    status: 'completed',
                    totalElapsedMs: finalElapsed,
                    phaseLabelEn: `Completed in ${finalElapsed}ms`,
                    phaseLabelBn: `${finalElapsed}ms-এ সম্পন্ন হয়েছে`,
                  },
                },
              });
            }
            break;
          }

          // Execute client workspace tools against Vault + Firestore + Builder Store
          const cont = pendingContinuation as {
            sessionId: string;
            clientTools: Array<{ id: string; name: string; args: Record<string, unknown> }>;
          };

          dispatch({
            type: 'SWARM_PATCH_STREAM_RUN',
            payload: {
              runId,
              patch: {
                status: 'awaiting_tools',
                phaseLabelEn: `Executing ${cont.clientTools.length} workspace tools...`,
                phaseLabelBn: `${cont.clientTools.length}টি ওয়ার্কস্পেস টুল চালু হচ্ছে...`,
                totalElapsedMs: elapsedNow(),
              },
            },
          });

          const toolResponses: Array<{
            id: string;
            name: string;
            response: Record<string, unknown>;
          }> = [];

          for (const ct of cont.clientTools) {
            const curState = stateRef.current;
            const execRes = executeWorkspaceToolCall({
              toolId: ct.id,
              name: ct.name,
              args: ct.args,
              snapshot,
              activeTemplateKey: curState.activeTemplateKey,
              activeBranch: curState.activeBranch,
              templates: curState.templates,
              mediaPool: curState.mediaPool,
              shuffleIteration: curState.shuffleIteration,
            });

            if (
              execRes.templatePatch ||
              execRes.newMetaobject ||
              execRes.newDiscount ||
              execRes.newBuilderProduct ||
              execRes.orderStatusPatch
            ) {
              dispatch({
                type: 'SWARM_APPLY_TOOL_EFFECTS',
                payload: {
                  templatePatch: execRes.templatePatch,
                  newMetaobject: execRes.newMetaobject,
                  newDiscount: execRes.newDiscount,
                  newBuilderProduct: execRes.newBuilderProduct,
                  orderStatusPatch: execRes.orderStatusPatch,
                },
              });
            }

            const agentId = mapToolNameToSwarmAgent(ct.name);
            dispatch({
              type: 'SWARM_PATCH_STREAM_RUN',
              payload: {
                runId,
                patch: { totalElapsedMs: elapsedNow() },
                upsertToolCall: {
                  id: ct.id,
                  name: ct.name,
                  agentId,
                  args: ct.args,
                  status: execRes.traceUpdate.status || 'Applied',
                  resultSummaryEn: execRes.traceUpdate.resultSummaryEn,
                  resultSummaryBn: execRes.traceUpdate.resultSummaryBn,
                  affectedCount: execRes.traceUpdate.affectedCount,
                  durationMs: execRes.traceUpdate.durationMs,
                  serverExecuted: false,
                },
                appendDiffs: execRes.diffs,
              },
            });

            toolResponses.push({
              id: ct.id,
              name: ct.name,
              response: execRes.toolResponse,
            });
          }

          nextEndpoint = '/api/gemini/swarm/stream/continue';
          nextBody = {
            sessionId: cont.sessionId,
            toolResponses,
          };
        }
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        const message = formatSafeError(err, 'Hybrid Swarm stream unavailable');
        triggerLocalBrainFallback(message);
      } finally {
        if (streamAbortRef.current === controller) {
          streamAbortRef.current = null;
        }
      }
    })();
  };

  const escalateToGemini = (promptOverride?: string, options?: SwarmExecuteOptions) => {
    executeSwarmDirective('custom', promptOverride, {
      ...options,
      forceBrainMode: 'cloud',
    });
  };

  const resolveMedia = (id?: string): MediaAssetItem => {
    return state.mediaPool.find((m) => m.id === id) || state.mediaPool[0];
  };

  const exportJsonString = (): string => {
    const payload: BuilderTemplateExportPayload = {
      schemaVersion: '3.0.0',
      brand: 'HANDS & HEAD',
      exportedAt: new Date().toISOString(),
      activeTemplateKey: state.activeTemplateKey,
      templates: state.templates,
      swarmPack: {
        workflowsCount: state.swarm.workflowHistory.length,
        recentWorkflows: state.swarm.workflowHistory,
        lastQaSummary: state.swarm.lastQaReport
          ? {
              passedCount: state.swarm.lastQaReport.passedCount,
              totalChecks: state.swarm.lastQaReport.totalChecks,
              zeroItalicsCompliant: state.swarm.lastQaReport.zeroItalicsCompliant,
              schemaValid: state.swarm.lastQaReport.schemaValid,
            }
          : undefined,
      },
    };
    return JSON.stringify(payload, null, 2);
  };

  const exportPortableBundleString = (): string => {
    const payload: ProSyncSnapshotPayload = {
      bundleVersion: '3.0.0',
      exportedAt: new Date().toISOString(),
      tenant: activeTenant,
      account: state.account,
      locale: state.locale,
      activeNav: state.activeNav,
      onlineStoreSubView: state.onlineStoreSubView,
      osVisualMode: state.osVisualMode,
      activeTemplateKey: state.activeTemplateKey,
      templates: state.templates,
      metaobjects: state.metaobjects,
      visualMemories: state.visualMemories,
      orders: state.orders,
      products: state.products,
      customers: state.customers,
      markets: state.markets,
      discounts: state.discounts,
      settings: state.settings,
      invoices: state.invoices,
      swarmWorkflows: state.swarm.workflowHistory,
      brainMode: state.swarm.brainMode,
    };
    return JSON.stringify(payload, null, 2);
  };

  const importJsonString = (raw: string): { ok: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(raw);
      if (parsed?.bundleVersion && parsed?.templates && parsed?.tenant) {
        dispatch({ type: 'IMPORT_FULL_BUNDLE', payload: parsed as ProSyncSnapshotPayload });
        return { ok: true };
      }
      const templatesObj = parsed?.templates || parsed;
      const keys: TemplatePageKey[] = ['Home', 'Collection', 'Product', 'Story'];
      const valid = keys.every((k) => Array.isArray(templatesObj?.[k]));
      if (!valid) {
        return {
          ok: false,
          error:
            state.locale === 'bn'
              ? 'JSON-এ Home, Collection, Product এবং Story টেমপ্লেট থাকতে হবে।'
              : 'JSON must include templates for Home, Collection, Product, and Story.',
        };
      }
      dispatch({ type: 'IMPORT_TEMPLATES_JSON', payload: templatesObj });
      if (Array.isArray(parsed?.swarmPack?.recentWorkflows)) {
        dispatch({ type: 'IMPORT_SWARM_WORKFLOWS', payload: parsed.swarmPack.recentWorkflows });
      }
      return { ok: true };
    } catch (err: any) {
      return {
        ok: false,
        error:
          err?.message || (state.locale === 'bn' ? 'অবৈধ JSON সিনট্যাক্স' : 'Invalid JSON syntax'),
      };
    }
  };

  const canAccessFeature = (gate: FeatureGateKey): FeatureGateEvaluation => {
    return evaluateFeatureGate({
      planId: activePlan.id,
      gate,
      currentTenantsCount: state.tenants.length,
      currentSectionsCount: (state.templates[state.activeTemplateKey] || []).length,
    });
  };

  return (
    <BuilderContext.Provider
      value={{
        state,
        dispatch,
        catalog: SECTIONS_CATALOG,
        activeTenant,
        activePlan,
        canAccessFeature,
        exportJsonString,
        importJsonString,
        exportPortableBundleString,
        resolveMedia,
        executeSwarmDirective,
        abortSwarmStream,
        revertSwarmRun,
        escalateToGemini,
      }}
    >
      {children}
    </BuilderContext.Provider>
  );
};

export function useBuilderStore(): BuilderContextValue {
  const ctx = useContext(BuilderContext);
  if (!ctx) {
    throw new Error('useBuilderStore must be used inside BuilderStoreProvider');
  }
  return ctx;
}
