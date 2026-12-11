import { CockpitSliceCreator, ShellSlice } from './storeTypes';

let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const createShellSlice: CockpitSliceCreator<ShellSlice> = (set, get) => ({
  hydrated: false,
  hydrating: false,
  seedNumber: 20261211,
  seededAt: null,
  activeBrand: 'ALL',
  sidebarCollapsed: false,
  sidekickDrawerOpen: false,
  activeOperator: 'Rakib Himon',
  dirtyEditors: {},
  pendingNavigation: null,
  lastUndo: null,
  shellToast: null,

  setActiveBrand: (brand) => {
    set({ activeBrand: brand });
    get().schedulePersist();
  },

  toggleSidebarCollapsed: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),

  toggleSidekickDrawer: () => set((s) => ({ sidekickDrawerOpen: !s.sidekickDrawerOpen })),
  setSidekickDrawerOpen: (open) => set({ sidekickDrawerOpen: open }),

  registerDirtyEditor: (reg) =>
    set((s) => ({
      dirtyEditors: {
        ...s.dirtyEditors,
        [reg.editorId]: reg,
      },
    })),

  clearDirtyEditor: (editorId) =>
    set((s) => {
      if (!s.dirtyEditors[editorId]) return s;
      const next = { ...s.dirtyEditors };
      delete next[editorId];
      return { dirtyEditors: next };
    }),

  hasUnsavedChanges: () => Object.keys(get().dirtyEditors).length > 0,

  requestGuardedAction: (label, proceed) => {
    if (!get().hasUnsavedChanges()) {
      proceed();
      return;
    }
    set({ pendingNavigation: { label, proceed } });
  },

  saveAllDirtyAndProceed: async () => {
    const editors = Object.values(get().dirtyEditors);
    for (const ed of editors) {
      await ed.onSave();
    }
    const pending = get().pendingNavigation;
    set({ dirtyEditors: {}, pendingNavigation: null });
    get().notifyShell('Saved all pending changes', 'success');
    if (pending) pending.proceed();
  },

  discardAllDirtyAndProceed: () => {
    const editors = Object.values(get().dirtyEditors);
    for (const ed of editors) {
      ed.onDiscard();
    }
    const pending = get().pendingNavigation;
    set({ dirtyEditors: {}, pendingNavigation: null });
    get().notifyShell('Discarded unsaved edits', 'warning');
    if (pending) pending.proceed();
  },

  cancelGuardedNavigation: () => set({ pendingNavigation: null }),

  pushUndo: (label, restore) =>
    set({
      lastUndo: {
        id: `undo-${Date.now()}`,
        label,
        timestamp: new Date().toISOString(),
        restore,
      },
    }),

  executeUndo: () => {
    const snap = get().lastUndo;
    if (!snap) return;
    snap.restore();
    set({ lastUndo: null });
    get().appendAudit({
      brandId: get().activeBrand,
      entityType: 'system',
      entityId: snap.id,
      action: 'UNDO_APPLIED',
      summary: `Reverted action: ${snap.label}`,
    });
    get().notifyShell(`Undid: ${snap.label}`, 'warning');
    get().schedulePersist();
  },

  notifyShell: (message, tone = 'success') => {
    if (toastTimer) clearTimeout(toastTimer);
    const id = `toast-${Date.now()}`;
    set({ shellToast: { id, message, tone } });
    toastTimer = setTimeout(() => {
      if (get().shellToast?.id === id) {
        set({ shellToast: null });
      }
    }, 3400);
  },

  clearShellToast: () => set({ shellToast: null }),
});
