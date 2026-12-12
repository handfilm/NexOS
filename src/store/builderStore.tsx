import React, { createContext, useContext, useEffect, useReducer } from 'react';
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

const STORAGE_KEY = 'hh_nexus_builder_platform_v1';

export interface PlatformState {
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
}

type Action =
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
  | { type: 'SET_TOAST'; payload: string | null };

function getInitialState(): PlatformState {
  const defaultTemplates = createInitialTemplates();
  const base: PlatformState = {
    shellMode: 'Admin Overview',
    osVisualMode: 'Cinematic OS',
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
  };

  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.templates && parsed.templates.Home) {
      return {
        ...base,
        osVisualMode: parsed.osVisualMode || base.osVisualMode,
        activeBranch: parsed.activeBranch || base.activeBranch,
        templates: parsed.templates,
        settings: parsed.settings ? { ...base.settings, ...parsed.settings } : base.settings,
        discounts: Array.isArray(parsed.discounts) ? parsed.discounts : base.discounts,
        markets: Array.isArray(parsed.markets) ? parsed.markets : base.markets,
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
          toastMessage: 'Builder Studio active',
        };
      }
      return {
        ...state,
        osVisualMode: nextOs,
        toastMessage: `${nextOs} active`,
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
        toastMessage: `Added ${newSection.name} to ${targetKey}`,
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
        toastMessage: `Duplicated ${orig.name}`,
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
        toastMessage: `Dramatic media shuffle applied (${state.activeTemplateKey})`,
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
        toastMessage: 'Layout JSON imported cleanly',
      };
    }

    case 'UPDATE_ORDER_STATUS':
      return {
        ...state,
        orders: state.orders.map((o) =>
          o.id === action.payload.id ? { ...o, fulfillmentStatus: action.payload.status } : o
        ),
        toastMessage: `Order status set to ${action.payload.status}`,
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
        toastMessage: `Created code ${action.payload.code}`,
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
        toastMessage: 'Theme published to storefront',
      };

    case 'UPDATE_SETTINGS':
      return {
        ...state,
        settings: { ...state.settings, ...action.payload },
        toastMessage: 'Store settings saved',
      };

    case 'SET_COMMAND_OPEN':
      return { ...state, commandOpen: action.payload };

    case 'SET_JSON_DRAWER_OPEN':
      return { ...state, jsonDrawerOpen: action.payload };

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
}

const BuilderContext = createContext<BuilderContextValue | null>(null);

export const BuilderStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(platformReducer, undefined, getInitialState);

  useEffect(() => {
    try {
      const payload = {
        osVisualMode: state.osVisualMode,
        activeBranch: state.activeBranch,
        templates: state.templates,
        settings: state.settings,
        discounts: state.discounts,
        markets: state.markets,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }, [
    state.osVisualMode,
    state.activeBranch,
    state.templates,
    state.settings,
    state.discounts,
    state.markets,
  ]);

  useEffect(() => {
    if (!state.toastMessage) return;
    const t = setTimeout(() => dispatch({ type: 'SET_TOAST', payload: null }), 2400);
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

  const resolveMedia = (id?: string): MediaAssetItem => {
    return state.mediaPool.find((m) => m.id === id) || state.mediaPool[0];
  };

  const exportJsonString = (): string => {
    const payload: BuilderTemplateExportPayload = {
      schemaVersion: '2.0.0',
      brand: 'HANDS & HEAD',
      exportedAt: new Date().toISOString(),
      activeTemplateKey: state.activeTemplateKey,
      templates: state.templates,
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
          error: 'JSON must include templates for Home, Collection, Product, and Story.',
        };
      }
      dispatch({ type: 'IMPORT_TEMPLATES_JSON', payload: templatesObj });
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Invalid JSON syntax' };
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
