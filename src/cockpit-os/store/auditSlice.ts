import { createAuditEntry, verifyAuditChain } from '../auditHash';
import { defaultCommerceStorageAdapter } from '../storageAdapter';
import { AuditSlice, CockpitSliceCreator } from './storeTypes';

export const createAuditSlice: CockpitSliceCreator<AuditSlice> = (set, get) => ({
  auditLog: [],

  appendAudit: (params) => {
    const current = get().auditLog;
    const prevEntry = current[0]; // stored newest-first
    const entry = createAuditEntry({
      prevEntry,
      brandId: params.brandId,
      actor: params.actor || get().activeOperator,
      entityType: params.entityType,
      entityId: params.entityId,
      action: params.action,
      summary: params.summary,
      prevVersion: params.prevVersion,
      nextVersion: params.nextVersion,
    });
    const nextLog = [entry, ...current].slice(0, 1500);
    set({ auditLog: nextLog });
    void defaultCommerceStorageAdapter.appendAuditEntries([entry]);
    return entry;
  },

  verifyAuditIntegrity: () => verifyAuditChain(get().auditLog),
});
