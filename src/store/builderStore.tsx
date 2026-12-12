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
  SECTIONS_CATALOG,
  createInitialTemplates,
  createSectionInstance,
} from '../data/sectionsCatalog';
import {
  cycleSectionGallerySlot,
  shuffleSingleSectionMedia,
  shuffleTemplateSectionsDramatic,
} from '../engine/shuffler';
import {
  SWARM_DIRECTIVE_PRESETS,
  auditTemplateQa,
  autoFixTemplateQa,
  buildSwarmPipelinePlan,
  executeAgentStepOnSections,
} from '../engine/swarmEngine';
import {
  AgentExecutionStatus,
  QaAuditReport,
  SwarmAgentId,
  SwarmConfigState,
  SwarmDirectiveId,
  SwarmExecutionState,
  SwarmPipelineStep,
  SwarmTraceEvent,
  SwarmWorkflowRecord,
} from '../types/swarm';

const STORAGE_KEY = 'hh_nexus_builder_platform_v1';

function createInitialSwarmState(initialSections: SectionInstance[]): SwarmExecutionState {
  return {
    running: false,
    activeDirective: null,
    customPrompt: '',
    agentStatuses: {
      ROUTER: 'Idle',
      'SECTION-FORGE': 'Idle',
      'COMMERCE-SYNC': 'Idle',
      'SCHEMA-PACK': 'Idle',
      'RHYTHM-STEP': 'Idle',
      'QA-GUARD': 'Idle',
    },
    agentOutputs: {
      ROUTER: 'Ready to parse prompts & dispatch tasks',
      'SECTION-FORGE': '19 modular JSON blocks standby',
      'COMMERCE-SYNC': '4 branches · USD/BDT/EUR/JPY synced',
      'SCHEMA-PACK': 'JSON schema export validator armed',
      'RHYTHM-STEP': 'Offsets +1, +200, +30, +137, +89, +241 ready',
      'QA-GUARD': 'Zero-italics & low-density gate armed',
    },
    pipelineSteps: [],
    executionLog: [],
    lastQaReport: auditTemplateQa(initialSections),
    workflowHistory: [],
    config: {
      autoQaFix: true,
      distantStrideSeed: 1,
      packAuthor: 'HANDS & HEAD // RAKIB HIMON',
      packLicense: 'Commercial Builder Pack v2.2',
    },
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
  toastMessage: string | null;
  commandOpen: boolean;
  jsonDrawerOpen: boolean;
  swarmDockOpen: boolean;
  swarm: SwarmExecutionState;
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
  | {
      type: 'SWARM_START_RUN';
      payload: { directiveId: SwarmDirectiveId; steps: SwarmPipelineStep[]; customPrompt: string };
    }
  | { type: 'SWARM_MARK_AGENT_ACTIVE'; payload: { stepIndex: number; agentId: SwarmAgentId } }
  | { type: 'SWARM_EXECUTE_AGENT'; payload: { stepIndex: number; agentId: SwarmAgentId; directiveId: SwarmDirectiveId; customPrompt: string } }
  | { type: 'SWARM_FINISH_RUN'; payload: { workflow: SwarmWorkflowRecord } }
  | { type: 'RUN_QA_AUTO_FIX' }
  | { type: 'UPDATE_SWARM_CONFIG'; payload: Partial<SwarmConfigState> }
  | { type: 'BIND_SKU_TO_TEMPLATE'; payload: { sku: string; title: string } }
  | { type: 'CLEAR_SWARM_LOG' }
  | { type: 'RESET_WORKSPACE_UI' }
  | { type: 'IMPORT_SWARM_WORKFLOWS'; payload: SwarmWorkflowRecord[] }
  | { type: 'SET_TOAST'; payload: string | null };

function getInitialState(): PlatformState {
  const defaultTemplates = createInitialTemplates();
  const base: PlatformState = {
    locale: 'en',
    shellMode: 'Admin Overview',
    osVisualMode: 'Classic OS',
    activeBranch: 'ALL',
    activeNav: 'Home',
    onlineStoreSubView: 'Section Library',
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
    toastMessage: null,
    commandOpen: false,
    jsonDrawerOpen: false,
    swarmDockOpen: false,
    swarm: createInitialSwarmState(defaultTemplates.Home),
  };

  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.templates && parsed.templates.Home) {
      const loadedTemplates: Record<TemplatePageKey, SectionInstance[]> = parsed.templates;
      return {
        ...base,
        locale: parsed.locale === 'bn' ? 'bn' : 'en',
        osVisualMode: parsed.osVisualMode || base.osVisualMode,
        activeBranch: parsed.activeBranch || base.activeBranch,
        templates: loadedTemplates,
        settings: parsed.settings ? { ...base.settings, ...parsed.settings } : base.settings,
        discounts: Array.isArray(parsed.discounts) ? parsed.discounts : base.discounts,
        markets: Array.isArray(parsed.markets) ? parsed.markets : base.markets,
        swarm: {
          ...createInitialSwarmState(loadedTemplates.Home),
          workflowHistory: Array.isArray(parsed.swarmWorkflows) ? parsed.swarmWorkflows : [],
          config: parsed.swarmConfig
            ? { ...createInitialSwarmState(loadedTemplates.Home).config, ...parsed.swarmConfig }
            : createInitialSwarmState(loadedTemplates.Home).config,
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
          action.payload === 'bn'
            ? 'বাংলা ভাষা সক্রিয় করা হয়েছে'
            : 'English language active',
      };

    case 'TOGGLE_LOCALE': {
      const next: LocaleCode = state.locale === 'en' ? 'bn' : 'en';
      return {
        ...state,
        locale: next,
        toastMessage:
          next === 'bn'
            ? 'বাংলা ভাষা সক্রিয় করা হয়েছে'
            : 'English language active',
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
          toastMessage:
            state.locale === 'bn' ? 'বিল্ডার স্টুডিও সক্রিয়' : 'Builder Studio active',
        };
      }
      if (nextOs === 'Swarm Focus') {
        return {
          ...state,
          osVisualMode: nextOs,
          shellMode: 'Admin Overview',
          activeNav: 'Online Store',
          onlineStoreSubView: 'AI Swarm',
          swarmDockOpen: false,
          toastMessage:
            state.locale === 'bn' ? 'AI সোয়ার্ম ফোকাস সক্রিয়' : 'Swarm Focus active',
        };
      }
      if (nextOs === 'Classic OS') {
        return {
          ...state,
          osVisualMode: nextOs,
          shellMode: 'Admin Overview',
          activeNav: state.activeNav === 'Online Store' ? 'Home' : state.activeNav,
          swarmDockOpen: false,
          toastMessage:
            state.locale === 'bn' ? 'ক্লাসিক ডার্ক অ্যাডমিন সক্রিয়' : 'Classic Dark Admin active',
        };
      }
      return {
        ...state,
        osVisualMode: nextOs,
        shellMode: 'Admin Overview',
        activeNav: state.activeNav === 'Online Store' ? 'Home' : state.activeNav,
        toastMessage:
          state.locale === 'bn' ? 'সিনেম্যাটিক ম্যাট্রিক্স সক্রিয়' : 'Cinematic Matrix active',
      };
    }

    case 'SET_BRANCH':
      return {
        ...state,
        activeBranch: action.payload,
      };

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
        };
      }
      return {
        ...state,
        activeNav: nav,
        shellMode: 'Admin Overview',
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
          state.locale === 'bn'
            ? `${orig.name} অনুলিপি করা হয়েছে`
            : `Duplicated ${orig.name}`,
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
      const list = state.templates[state.activeTemplateKey].map((s) =>
        s.id === action.payload.id
          ? { ...s, props: { ...s.props, ...action.payload.patch } }
          : s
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
          ? {
              ...s,
              media: cycleSectionGallerySlot(s, action.payload.slotIndex, state.mediaPool),
            }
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
      return {
        ...state,
        shuffleIteration: nextIter,
        ...pushTemplateHistory(state, {
          ...state.templates,
          [state.activeTemplateKey]: shuffled,
        }),
        toastMessage:
          state.locale === 'bn'
            ? `ড্রামাটিক মিডিয়া শাফল সম্পন্ন (${state.activeTemplateKey})`
            : `Dramatic media shuffle applied (${state.activeTemplateKey})`,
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
          state.locale === 'bn'
            ? 'লেআউট JSON সফলভাবে ইম্পোর্ট হয়েছে'
            : 'Layout JSON imported cleanly',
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

    case 'PUBLISH_THEME':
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
      return {
        ...state,
        swarm: { ...state.swarm, customPrompt: action.payload },
      };

    case 'SWARM_START_RUN': {
      const nextStatuses: Record<SwarmAgentId, AgentExecutionStatus> = {
        ROUTER: 'Idle',
        'SECTION-FORGE': 'Idle',
        'COMMERCE-SYNC': 'Idle',
        'SCHEMA-PACK': 'Idle',
        'RHYTHM-STEP': 'Idle',
        'QA-GUARD': 'Idle',
      };
      const startEvent: SwarmTraceEvent = {
        id: `evt-start-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        agentId: 'ROUTER',
        status: 'Running',
        messageEn: `Initialized ${action.payload.steps.length}-agent pipeline for ${state.activeTemplateKey}`,
        messageBn: `${state.activeTemplateKey}-এর জন্য ${action.payload.steps.length}-এজেন্ট পাইপলাইন শুরু`,
        patchTag: action.payload.directiveId.toUpperCase(),
      };
      return {
        ...state,
        swarm: {
          ...state.swarm,
          running: true,
          activeDirective: action.payload.directiveId,
          customPrompt: action.payload.customPrompt,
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
          agentStatuses: {
            ...state.swarm.agentStatuses,
            [agentId]: 'Running',
          },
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
      };

      return {
        ...state,
        ...(changed ? pushTemplateHistory(state, nextTemplates) : {}),
        selectedSectionId: res.selectedSectionId ?? state.selectedSectionId,
        shuffleIteration: res.nextIteration ?? state.shuffleIteration,
        swarm: {
          ...state.swarm,
          lastQaReport: res.qaReport,
          agentStatuses: {
            ...state.swarm.agentStatuses,
            [agentId]: res.finalStatus,
          },
          agentOutputs: {
            ...state.swarm.agentOutputs,
            [agentId]: outputMsg,
          },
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
        agentId: 'QA-GUARD',
        status: 'Patched',
        messageEn: `Auto-fixed violations · ${report.passedCount}/${report.totalChecks} checks valid`,
        messageBn: `স্বয়ংক্রিয় সংশোধন সম্পন্ন · ${report.passedCount}/${report.totalChecks}`,
        patchTag: 'QA:AUTO-FIX',
      };
      return {
        ...state,
        ...pushTemplateHistory(state, nextTemplates),
        shuffleIteration: state.shuffleIteration + 1,
        swarm: {
          ...state.swarm,
          lastQaReport: report,
          agentStatuses: { ...state.swarm.agentStatuses, 'QA-GUARD': 'Patched' },
          agentOutputs: {
            ...state.swarm.agentOutputs,
            'QA-GUARD':
              state.locale === 'bn'
                ? `স্বয়ংক্রিয় ঠিক সম্পন্ন · ${report.passedCount}/${report.totalChecks}`
                : `Auto-fix complete · ${report.passedCount}/${report.totalChecks} verified`,
          },
          executionLog: [fixEvent, ...state.swarm.executionLog].slice(0, 30),
        },
        toastMessage:
          state.locale === 'bn'
            ? `QA-GUARD স্বয়ংক্রিয় সমাধান সম্পন্ন (${report.passedCount}/${report.totalChecks})`
            : `QA-GUARD auto-fix applied (${report.passedCount}/${report.totalChecks})`,
      };
    }

    case 'UPDATE_SWARM_CONFIG':
      return {
        ...state,
        swarm: {
          ...state.swarm,
          config: { ...state.swarm.config, ...action.payload },
        },
        toastMessage:
          state.locale === 'bn' ? 'সোয়ার্ম কনফিগ সংরক্ষিত হয়েছে' : 'Swarm config updated',
      };

    case 'BIND_SKU_TO_TEMPLATE': {
      const currentList = state.templates[state.activeTemplateKey] || [];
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
            : `Bound ${action.payload.sku} to ${state.activeTemplateKey} sections`,
      };
    }

    case 'CLEAR_SWARM_LOG':
      return {
        ...state,
        swarm: { ...state.swarm, executionLog: [] },
      };

    case 'RESET_WORKSPACE_UI':
      return {
        ...state,
        commandOpen: false,
        jsonDrawerOpen: false,
        swarmDockOpen: false,
        osVisualMode: 'Classic OS',
        shellMode: 'Admin Overview',
        activeNav: 'Home',
        swarm: {
          ...state.swarm,
          customPrompt: '',
          executionLog: [],
        },
        toastMessage:
          state.locale === 'bn' ? 'ওয়ার্কস্পেস রিসেট হয়েছে' : 'Workspace reset',
      };

    case 'IMPORT_SWARM_WORKFLOWS':
      return {
        ...state,
        swarm: {
          ...state.swarm,
          workflowHistory: action.payload.slice(0, 12),
        },
      };

    case 'SET_TOAST':
      return { ...state, toastMessage: action.payload };

    default:
      return state;
  }
}

interface BuilderContextValue {
  state: PlatformState;
  dispatch: React.Dispatch<Action>;
  catalog: SectionDefinition[];
  exportJsonString: () => string;
  importJsonString: (raw: string) => { ok: boolean; error?: string };
  resolveMedia: (id?: string) => MediaAssetItem;
  executeSwarmDirective: (directiveId: SwarmDirectiveId, customPromptOverride?: string) => void;
}

const BuilderContext = createContext<BuilderContextValue | null>(null);

export const BuilderStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(platformReducer, undefined, getInitialState);
  const swarmTimersRef = useRef<number[]>([]);

  const clearSwarmTimers = () => {
    swarmTimersRef.current.forEach((id) => window.clearTimeout(id));
    swarmTimersRef.current = [];
  };

  useEffect(() => {
    return () => clearSwarmTimers();
  }, []);

  useEffect(() => {
    try {
      const payload = {
        locale: state.locale,
        osVisualMode: state.osVisualMode,
        activeBranch: state.activeBranch,
        templates: state.templates,
        settings: state.settings,
        discounts: state.discounts,
        markets: state.markets,
        swarmWorkflows: state.swarm.workflowHistory,
        swarmConfig: state.swarm.config,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }, [
    state.locale,
    state.osVisualMode,
    state.activeBranch,
    state.templates,
    state.settings,
    state.discounts,
    state.markets,
    state.swarm.workflowHistory,
    state.swarm.config,
  ]);

  useEffect(() => {
    if (!state.toastMessage) return;
    const t = setTimeout(() => dispatch({ type: 'SET_TOAST', payload: null }), 2600);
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

  const executeSwarmDirective = (
    directiveId: SwarmDirectiveId,
    customPromptOverride?: string
  ) => {
    clearSwarmTimers();
    const promptText = customPromptOverride ?? state.swarm.customPrompt;
    const plan = buildSwarmPipelinePlan(
      directiveId,
      promptText,
      state.activeTemplateKey,
      state.activeBranch
    );

    dispatch({
      type: 'SWARM_START_RUN',
      payload: { directiveId, steps: plan, customPrompt: promptText },
    });

    const preset = SWARM_DIRECTIVE_PRESETS.find((p) => p.id === directiveId);
    const stepDurationMs = 280;

    plan.forEach((step, idx) => {
      const activateAt = idx * stepDurationMs + 50;
      const verifyAt = (idx + 1) * stepDurationMs;

      const tActive = window.setTimeout(() => {
        dispatch({
          type: 'SWARM_MARK_AGENT_ACTIVE',
          payload: { stepIndex: idx, agentId: step.agentId },
        });
      }, activateAt);

      const tExec = window.setTimeout(() => {
        dispatch({
          type: 'SWARM_EXECUTE_AGENT',
          payload: {
            stepIndex: idx,
            agentId: step.agentId,
            directiveId,
            customPrompt: promptText,
          },
        });
      }, verifyAt);

      swarmTimersRef.current.push(tActive, tExec);
    });

    const finishAt = plan.length * stepDurationMs + 90;
    const tFinish = window.setTimeout(() => {
      const labelEn = preset ? preset.labelEn : promptText.trim() || 'Custom Swarm Workflow';
      const labelBn = preset ? preset.labelBn : promptText.trim() || 'কাস্টম সোয়ার্ম ওয়ার্কফ্লো';
      dispatch({
        type: 'SWARM_FINISH_RUN',
        payload: {
          workflow: {
            id: `wf-${Date.now().toString(36)}`,
            directiveId,
            labelEn,
            labelBn,
            targetTemplate: state.activeTemplateKey,
            branchId: state.activeBranch,
            agentsExecuted: plan.map((p) => p.agentId),
            timestamp: new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            }),
            summaryEn: `Swarm verified: ${labelEn} (${state.activeTemplateKey})`,
            summaryBn: `সোয়ার্ম যাচাইকৃত: ${labelBn} (${state.activeTemplateKey})`,
          },
        },
      });
    }, finishAt);
    swarmTimersRef.current.push(tFinish);
  };

  const resolveMedia = (id?: string): MediaAssetItem => {
    return state.mediaPool.find((m) => m.id === id) || state.mediaPool[0];
  };

  const exportJsonString = (): string => {
    const payload: BuilderTemplateExportPayload = {
      schemaVersion: '2.1.0',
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

  const importJsonString = (raw: string): { ok: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(raw);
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
          err?.message ||
          (state.locale === 'bn' ? 'অবৈধ JSON সিনট্যাক্স' : 'Invalid JSON syntax'),
      };
    }
  };

  return (
    <BuilderContext.Provider
      value={{
        state,
        dispatch,
        catalog: SECTIONS_CATALOG,
        exportJsonString,
        importJsonString,
        resolveMedia,
        executeSwarmDirective,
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
