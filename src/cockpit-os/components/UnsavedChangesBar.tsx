import React, { useEffect, useState } from 'react';
import { AlertTriangle, RotateCcw, Save, X } from 'lucide-react';
import { useCockpitStore } from '../store/useCockpitStore';

export const UnsavedChangesBar: React.FC = () => {
  const dirtyEditors = useCockpitStore((s) => s.dirtyEditors);
  const pendingNavigation = useCockpitStore((s) => s.pendingNavigation);
  const saveAllDirtyAndProceed = useCockpitStore((s) => s.saveAllDirtyAndProceed);
  const discardAllDirtyAndProceed = useCockpitStore((s) => s.discardAllDirtyAndProceed);
  const cancelGuardedNavigation = useCockpitStore((s) => s.cancelGuardedNavigation);
  const lastUndo = useCockpitStore((s) => s.lastUndo);
  const executeUndo = useCockpitStore((s) => s.executeUndo);
  const shellToast = useCockpitStore((s) => s.shellToast);
  const clearShellToast = useCockpitStore((s) => s.clearShellToast);

  const [saving, setSaving] = useState(false);

  const dirtyList = Object.values(dirtyEditors);
  const hasDirty = dirtyList.length > 0;
  const totalChangedFields = dirtyList.reduce((s, e) => s + Math.max(1, e.changedFieldsCount), 0);

  // Browser tab-close unsaved changes guard
  useEffect(() => {
    if (!hasDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasDirty]);

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await saveAllDirtyAndProceed();
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {/* Sticky Contextual Unsaved-Changes Bar */}
      {hasDirty && (
        <div className="sticky top-0 z-30 bg-[#1A1A1A] text-white border-b border-[#303030] px-4 py-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs min-w-0">
            <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0" />
            <span className="font-semibold truncate">
              Unsaved changes in {dirtyList.map((d) => d.label).join(', ')} ({totalChangedFields} field
              {totalChangedFields === 1 ? '' : 's'})
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={saving}
              onClick={discardAllDirtyAndProceed}
              className="px-3 py-1 rounded-md border border-[#525252] bg-[#262626] hover:bg-[#363636] text-xs font-semibold text-zinc-200 cursor-pointer whitespace-nowrap"
            >
              Discard
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="px-3 py-1 rounded-md bg-[#95BF47] hover:bg-[#A6CE5B] text-[#1A1A1A] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save changes'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Contextual One-Step Undo & Shell Toast Strip */}
      {(shellToast || lastUndo) && !hasDirty && (
        <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-[#E3E3E3] px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            {shellToast ? (
              <span
                className={`font-medium truncate ${
                  shellToast.tone === 'error'
                    ? 'text-[#B91C1C]'
                    : shellToast.tone === 'warning'
                      ? 'text-[#B45309]'
                      : 'text-[#0C5132]'
                }`}
              >
                {shellToast.message}
              </span>
            ) : (
              <span className="text-[#616161] truncate">
                Last mutation: <strong className="text-[#1A1A1A]">{lastUndo?.label}</strong>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {lastUndo && (
              <button
                type="button"
                onClick={executeUndo}
                className="px-2.5 py-1 rounded-md border border-[#D4D4D4] bg-white hover:bg-[#F4F4F4] text-[11px] font-semibold text-[#1A1A1A] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Undo</span>
              </button>
            )}
            {shellToast && (
              <button
                type="button"
                onClick={clearShellToast}
                aria-label="Dismiss notice"
                className="text-[#737373] hover:text-[#1A1A1A] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Navigation Guard Modal when leaving with unsaved changes */}
      {pendingNavigation && (
        <div className="fixed inset-0 z-[10020] bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white border border-[#D4D4D4] rounded-xl shadow-2xl max-w-md w-full p-5 space-y-4 text-xs text-[#303030]">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-[#1A1A1A]">Unsaved changes detected</h2>
                <p className="text-[#525252] leading-relaxed">
                  You have unsaved edits in {dirtyList.map((d) => d.label).join(', ')}. Save or discard before proceeding to{' '}
                  <strong className="text-[#1A1A1A]">{pendingNavigation.label}</strong>.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EFEFEF]">
              <button
                type="button"
                onClick={cancelGuardedNavigation}
                className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F7F7F7] font-semibold text-[#303030] cursor-pointer"
              >
                Keep editing
              </button>
              <button
                type="button"
                onClick={discardAllDirtyAndProceed}
                className="px-3 py-1.5 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] hover:bg-[#FEE2E2] font-semibold text-[#B91C1C] cursor-pointer"
              >
                Discard &amp; leave
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                className="px-3 py-1.5 rounded-lg bg-[#1A1A1A] hover:bg-[#303030] font-semibold text-white cursor-pointer"
              >
                Save &amp; continue
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
