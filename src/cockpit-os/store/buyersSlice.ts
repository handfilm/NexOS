import { BuyersSlice, CockpitSliceCreator } from './storeTypes';

export const createBuyersSlice: CockpitSliceCreator<BuyersSlice> = (set, get) => ({
  buyers: [],

  updateBuyerOptimistic: (buyerId, expectedVersion, patch, summary) => {
    const current = get().buyers;
    const idx = current.findIndex((b) => b.id === buyerId);
    if (idx === -1) return { ok: false, error: 'Buyer not found.' };
    const existing = current[idx];
    if (existing.version !== expectedVersion) {
      return {
        ok: false,
        error: `Concurrency conflict on ${existing.name}: expected v${expectedVersion}, found v${existing.version}.`,
        conflict: { expectedVersion, actualVersion: existing.version },
      };
    }

    const prevSnapshot = [...current];
    const updated = {
      ...existing,
      ...patch,
      version: existing.version + 1,
      updatedAt: new Date().toISOString(),
    };
    const next = [...current];
    next[idx] = updated;

    set({ buyers: next });
    get().pushUndo(`Update buyer ${existing.name}`, () => set({ buyers: prevSnapshot }));
    get().appendAudit({
      brandId: existing.brandId,
      entityType: 'buyer',
      entityId: existing.id,
      action: 'BUYER_UPDATED',
      summary: summary || `Updated ${existing.name} (${existing.email})`,
      prevVersion: existing.version,
      nextVersion: updated.version,
    });
    get().schedulePersist();
    return { ok: true, data: updated };
  },

  bulkTagBuyers: (buyerIds, tag) => {
    const cleanTag = tag.trim();
    if (!cleanTag || buyerIds.length === 0) return 0;
    const idSet = new Set(buyerIds);
    const prevSnapshot = get().buyers;
    const now = new Date().toISOString();
    let changed = 0;

    const next = prevSnapshot.map((b) => {
      if (!idSet.has(b.id)) return b;
      if (b.tags.includes(cleanTag)) return b;
      changed += 1;
      return {
        ...b,
        tags: [...b.tags, cleanTag],
        version: b.version + 1,
        updatedAt: now,
      };
    });

    if (changed === 0) return 0;
    set({ buyers: next });
    get().pushUndo(`Tag ${changed} buyers with "${cleanTag}"`, () => set({ buyers: prevSnapshot }));
    get().appendAudit({
      brandId: get().activeBrand,
      entityType: 'buyer',
      entityId: `bulk-${changed}`,
      action: 'BULK_BUYER_TAGGED',
      summary: `Added tag "${cleanTag}" to ${changed} buyer profile(s).`,
    });
    get().schedulePersist();
    return changed;
  },

  toggleBuyerMarketingConsent: (buyerId, expectedVersion) => {
    const target = get().buyers.find((b) => b.id === buyerId);
    if (!target) return { ok: false, error: 'Buyer not found.' };
    return get().updateBuyerOptimistic(
      buyerId,
      expectedVersion,
      { marketingConsent: !target.marketingConsent },
      `Set marketing consent to ${!target.marketingConsent ? 'Subscribed' : 'Unsubscribed'} for ${target.name}`
    );
  },
});
