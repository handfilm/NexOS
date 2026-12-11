import { COCKPIT_LOCATIONS, CockpitProduct, StockMovementEntry } from '../types';
import { CatalogSlice, CockpitSliceCreator } from './storeTypes';

function recomputeProductTotals(product: CockpitProduct): CockpitProduct {
  const locTotals = {
    'Dhaka Floor 01': { available: 0, committed: 0, onHand: 0, incoming: 0 },
    'Dhaka Floor 02': { available: 0, committed: 0, onHand: 0, incoming: 0 },
    'Dhaka Floor 03': { available: 0, committed: 0, onHand: 0, incoming: 0 },
    'Hazaribagh Tannery': { available: 0, committed: 0, onHand: 0, incoming: 0 },
    'Export Bonded Warehouse': { available: 0, committed: 0, onHand: 0, incoming: 0 },
  };

  if (product.variants.length === 0) {
    for (const loc of COCKPIT_LOCATIONS) {
      const bucket = product.locationStock?.[loc] || { available: 0, committed: 0, onHand: 0, incoming: 0 };
      const available = Math.max(0, bucket.available);
      const committed = Math.max(0, bucket.committed);
      const incoming = Math.max(0, bucket.incoming);
      locTotals[loc] = { available, committed, onHand: available + committed, incoming };
    }
    const totalAvailable = COCKPIT_LOCATIONS.reduce((s, l) => s + locTotals[l].available, 0);
    const totalCommitted = COCKPIT_LOCATIONS.reduce((s, l) => s + locTotals[l].committed, 0);
    const totalIncoming = COCKPIT_LOCATIONS.reduce((s, l) => s + locTotals[l].incoming, 0);
    return {
      ...product,
      locationStock: locTotals,
      totalAvailable,
      totalCommitted,
      totalOnHand: totalAvailable + totalCommitted,
      totalIncoming,
    };
  }

  const variants = product.variants.map((v) => {
    let vAvail = 0;
    let vComm = 0;
    let vInc = 0;
    const nextStockByLoc = { ...v.stockByLocation };
    for (const loc of COCKPIT_LOCATIONS) {
      const bucket = nextStockByLoc[loc] || { available: 0, committed: 0, onHand: 0, incoming: 0 };
      const available = Math.max(0, bucket.available);
      const committed = Math.max(0, bucket.committed);
      const incoming = Math.max(0, bucket.incoming);
      nextStockByLoc[loc] = { available, committed, onHand: available + committed, incoming };
      vAvail += available;
      vComm += committed;
      vInc += incoming;
      locTotals[loc].available += available;
      locTotals[loc].committed += committed;
      locTotals[loc].onHand += available + committed;
      locTotals[loc].incoming += incoming;
    }
    return {
      ...v,
      stockByLocation: nextStockByLoc,
      totalAvailable: vAvail,
      totalCommitted: vComm,
      totalOnHand: vAvail + vComm,
      totalIncoming: vInc,
    };
  });

  const totalAvailable = COCKPIT_LOCATIONS.reduce((s, l) => s + locTotals[l].available, 0);
  const totalCommitted = COCKPIT_LOCATIONS.reduce((s, l) => s + locTotals[l].committed, 0);
  const totalIncoming = COCKPIT_LOCATIONS.reduce((s, l) => s + locTotals[l].incoming, 0);

  return {
    ...product,
    variants,
    locationStock: locTotals,
    totalAvailable,
    totalCommitted,
    totalOnHand: totalAvailable + totalCommitted,
    totalIncoming,
  };
}

export const createCatalogSlice: CockpitSliceCreator<CatalogSlice> = (set, get) => ({
  products: [],
  collections: [],
  stockLedger: [],
  selectedProductId: null,

  setSelectedProductId: (productId) => set({ selectedProductId: productId }),

  updateProductOptimistic: (productId, expectedVersion, patch, summary) => {
    const current = get().products;
    const idx = current.findIndex((p) => p.id === productId);
    if (idx === -1) return { ok: false, error: 'Product not found.' };
    const existing = current[idx];
    if (existing.version !== expectedVersion) {
      return {
        ok: false,
        error: `Version conflict on ${existing.sku}: expected v${expectedVersion}, current is v${existing.version}. Reload before saving.`,
        conflict: { expectedVersion, actualVersion: existing.version },
      };
    }

    const prevSnapshot = [...current];
    const merged = recomputeProductTotals({
      ...existing,
      ...patch,
      version: existing.version + 1,
      updatedAt: new Date().toISOString(),
    });
    const next = [...current];
    next[idx] = merged;

    set({ products: next });
    get().pushUndo(`Update ${existing.sku}`, () => set({ products: prevSnapshot }));
    get().appendAudit({
      brandId: existing.brandId,
      entityType: 'product',
      entityId: existing.id,
      action: 'PRODUCT_UPDATED',
      summary: summary || `Updated ${existing.title} (${existing.sku})`,
      prevVersion: existing.version,
      nextVersion: merged.version,
    });
    get().schedulePersist();
    return { ok: true, data: merged };
  },

  adjustInventorySafe: ({
    productId,
    variantId,
    location,
    delta,
    compareQuantity,
    expectedVersion,
    reason,
    reference,
  }) => {
    const currentProducts = get().products;
    const currentLedger = get().stockLedger;
    const idx = currentProducts.findIndex((p) => p.id === productId);
    if (idx === -1) return { ok: false, error: 'Product not found.' };
    const existing = currentProducts[idx];

    if (existing.version !== expectedVersion) {
      return {
        ok: false,
        error: `Optimistic lock failed for ${existing.sku}: expected v${expectedVersion}, actual v${existing.version}.`,
        conflict: { expectedVersion, actualVersion: existing.version },
      };
    }

    const targetVariant =
      (variantId ? existing.variants.find((v) => v.id === variantId) : existing.variants[0]) || existing.variants[0];
    if (!targetVariant) return { ok: false, error: 'Target variant not found.' };

    const bucket = targetVariant.stockByLocation[location];
    const actualQty = bucket?.available ?? 0;

    if (actualQty !== compareQuantity) {
      return {
        ok: false,
        error: `Stock compareQuantity conflict on ${targetVariant.sku} @ ${location}: expected ${compareQuantity}, live value is ${actualQty}.`,
        conflict: { expectedQuantity: compareQuantity, actualQuantity: actualQty },
      };
    }

    const nextAvailable = Math.max(0, actualQty + delta);
    const now = new Date().toISOString();
    const prevProductsSnapshot = [...currentProducts];
    const prevLedgerSnapshot = [...currentLedger];

    const updatedVariants = existing.variants.map((v) => {
      if (v.id !== targetVariant.id) return v;
      const curBucket = v.stockByLocation[location];
      return {
        ...v,
        stockByLocation: {
          ...v.stockByLocation,
          [location]: {
            ...curBucket,
            available: nextAvailable,
            onHand: nextAvailable + curBucket.committed,
          },
        },
      };
    });

    const updatedProduct = recomputeProductTotals({
      ...existing,
      variants: updatedVariants,
      version: existing.version + 1,
      updatedAt: now,
    });

    const nextProducts = [...currentProducts];
    nextProducts[idx] = updatedProduct;

    const movement: StockMovementEntry = {
      id: `stk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: now,
      brandId: existing.brandId,
      productId: existing.id,
      variantId: targetVariant.id,
      sku: targetVariant.sku,
      location,
      reason,
      delta,
      previousAvailable: actualQty,
      newAvailable: nextAvailable,
      actor: get().activeOperator,
      reference,
    };

    set({
      products: nextProducts,
      stockLedger: [movement, ...currentLedger].slice(0, 2000),
    });

    get().pushUndo(`Stock ${delta >= 0 ? `+${delta}` : delta} on ${targetVariant.sku}`, () =>
      set({ products: prevProductsSnapshot, stockLedger: prevLedgerSnapshot })
    );

    get().appendAudit({
      brandId: existing.brandId,
      entityType: 'inventory',
      entityId: targetVariant.sku,
      action: 'INVENTORY_ADJUSTED',
      summary: `${reason}: ${targetVariant.sku} @ ${location} (${actualQty} -> ${nextAvailable}, delta ${delta >= 0 ? `+${delta}` : delta})`,
      prevVersion: existing.version,
      nextVersion: updatedProduct.version,
    });

    get().schedulePersist();
    return { ok: true, data: updatedProduct };
  },

  bulkUpdateProductsStatus: (productIds, status) => {
    if (productIds.length === 0) return 0;
    const idSet = new Set(productIds);
    const prevSnapshot = get().products;
    const now = new Date().toISOString();
    let changed = 0;

    const next = prevSnapshot.map((p) => {
      if (!idSet.has(p.id) || p.status === status) return p;
      changed += 1;
      return { ...p, status, version: p.version + 1, updatedAt: now };
    });

    if (changed === 0) return 0;
    set({ products: next });
    get().pushUndo(`Set ${changed} products to ${status}`, () => set({ products: prevSnapshot }));
    get().appendAudit({
      brandId: get().activeBrand,
      entityType: 'product',
      entityId: `bulk-${changed}`,
      action: 'BULK_STATUS_UPDATED',
      summary: `Bulk updated ${changed} product(s) to status "${status}".`,
    });
    get().schedulePersist();
    return changed;
  },

  bulkAddProductTag: (productIds, tag) => {
    const clean = tag.trim();
    if (!clean || productIds.length === 0) return 0;
    const idSet = new Set(productIds);
    const prevSnapshot = get().products;
    const now = new Date().toISOString();
    let changed = 0;

    const next = prevSnapshot.map((p) => {
      if (!idSet.has(p.id) || p.tags.includes(clean)) return p;
      changed += 1;
      return { ...p, tags: [...p.tags, clean], version: p.version + 1, updatedAt: now };
    });

    if (changed === 0) return 0;
    set({ products: next });
    get().pushUndo(`Add tag "${clean}" to ${changed} products`, () => set({ products: prevSnapshot }));
    get().appendAudit({
      brandId: get().activeBrand,
      entityType: 'product',
      entityId: `bulk-${changed}`,
      action: 'BULK_TAG_ADDED',
      summary: `Tagged ${changed} product(s) with "${clean}".`,
    });
    get().schedulePersist();
    return changed;
  },

  bulkAdjustProductPricePct: (productIds, pctDelta) => {
    if (productIds.length === 0 || pctDelta === 0) return 0;
    const idSet = new Set(productIds);
    const prevSnapshot = get().products;
    const now = new Date().toISOString();
    const factor = 1 + pctDelta / 100;
    let changed = 0;

    const next = prevSnapshot.map((p) => {
      if (!idSet.has(p.id)) return p;
      changed += 1;
      const nextPrice = Math.max(50, Math.round(p.priceBdt * factor));
      return {
        ...p,
        priceBdt: nextPrice,
        variants: p.variants.map((v) => ({
          ...v,
          priceBdt: Math.max(50, Math.round(v.priceBdt * factor)),
        })),
        version: p.version + 1,
        updatedAt: now,
      };
    });

    if (changed === 0) return 0;
    set({ products: next });
    get().pushUndo(`Adjust prices ${pctDelta > 0 ? `+${pctDelta}%` : `${pctDelta}%`} on ${changed} products`, () =>
      set({ products: prevSnapshot })
    );
    get().appendAudit({
      brandId: get().activeBrand,
      entityType: 'product',
      entityId: `bulk-${changed}`,
      action: 'BULK_PRICE_ADJUSTED',
      summary: `Adjusted pricing by ${pctDelta > 0 ? `+${pctDelta}%` : `${pctDelta}%`} across ${changed} product(s).`,
    });
    get().schedulePersist();
    return changed;
  },

  bulkRemoveProductTag: (productIds, tag) => {
    const clean = tag.trim().toLowerCase();
    if (!clean || productIds.length === 0) return 0;
    const idSet = new Set(productIds);
    const prevSnapshot = get().products;
    const now = new Date().toISOString();
    let changed = 0;

    const next = prevSnapshot.map((p) => {
      if (!idSet.has(p.id)) return p;
      const filtered = p.tags.filter((t) => t.toLowerCase() !== clean);
      if (filtered.length === p.tags.length) return p;
      changed += 1;
      return { ...p, tags: filtered, version: p.version + 1, updatedAt: now };
    });

    if (changed === 0) return 0;
    set({ products: next });
    get().pushUndo(`Remove tag "${tag.trim()}" from ${changed} products`, () => set({ products: prevSnapshot }));
    get().appendAudit({
      brandId: get().activeBrand,
      entityType: 'product',
      entityId: `bulk-${changed}`,
      action: 'BULK_TAG_REMOVED',
      summary: `Removed tag "${tag.trim()}" from ${changed} product(s).`,
    });
    get().schedulePersist();
    return changed;
  },

  bulkAssignCollectionToProducts: (productIds, collectionId) => {
    if (!collectionId || productIds.length === 0) return 0;
    const idSet = new Set(productIds);
    const prevProducts = get().products;
    const prevCollections = get().collections;
    const targetCol = prevCollections.find((c) => c.id === collectionId);
    if (!targetCol) return 0;

    const now = new Date().toISOString();
    let changed = 0;
    const nextProducts = prevProducts.map((p) => {
      if (!idSet.has(p.id) || p.collectionIds.includes(collectionId)) return p;
      changed += 1;
      return {
        ...p,
        collectionIds: [...p.collectionIds, collectionId],
        version: p.version + 1,
        updatedAt: now,
      };
    });

    const mergedManualIds = Array.from(new Set([...targetCol.manualProductIds, ...productIds]));
    const nextCollections = prevCollections.map((c) =>
      c.id === collectionId
        ? { ...c, manualProductIds: mergedManualIds, version: c.version + 1, updatedAt: now }
        : c
    );

    if (changed === 0 && mergedManualIds.length === targetCol.manualProductIds.length) return 0;

    set({ products: nextProducts, collections: nextCollections });
    get().pushUndo(`Assign ${productIds.length} products to ${targetCol.title}`, () =>
      set({ products: prevProducts, collections: prevCollections })
    );
    get().appendAudit({
      brandId: get().activeBrand,
      entityType: 'collection',
      entityId: collectionId,
      action: 'BULK_COLLECTION_ASSIGNED',
      summary: `Assigned ${productIds.length} product(s) to collection "${targetCol.title}".`,
    });
    get().schedulePersist();
    return Math.max(changed, productIds.length);
  },

  bulkAdjustProductInventory: ({ productIds, location, delta, reason, reference }) => {
    if (productIds.length === 0 || delta === 0) return 0;
    const idSet = new Set(productIds);
    const prevProducts = get().products;
    const prevLedger = get().stockLedger;
    const now = new Date().toISOString();
    const actor = get().activeOperator;
    const newMovements: StockMovementEntry[] = [];
    let changed = 0;

    const nextProducts = prevProducts.map((p) => {
      if (!idSet.has(p.id) || p.variants.length === 0) return p;
      changed += 1;
      const primary = p.variants[0];
      const curBucket = primary.stockByLocation[location] || { available: 0, committed: 0, onHand: 0, incoming: 0 };
      const prevAvail = curBucket.available;
      const nextAvail = Math.max(0, prevAvail + delta);

      newMovements.push({
        id: `stk-${Date.now()}-${changed}-${Math.random().toString(36).slice(2, 5)}`,
        timestamp: now,
        brandId: p.brandId,
        productId: p.id,
        variantId: primary.id,
        sku: primary.sku,
        location,
        reason,
        delta,
        previousAvailable: prevAvail,
        newAvailable: nextAvail,
        actor,
        reference: reference || 'BULK-STUDIO',
      });

      const updatedVariants = p.variants.map((v, idx) =>
        idx !== 0
          ? v
          : {
              ...v,
              stockByLocation: {
                ...v.stockByLocation,
                [location]: {
                  ...curBucket,
                  available: nextAvail,
                  onHand: nextAvail + curBucket.committed,
                },
              },
            }
      );

      return recomputeProductTotals({
        ...p,
        variants: updatedVariants,
        version: p.version + 1,
        updatedAt: now,
      });
    });

    if (changed === 0) return 0;
    set({
      products: nextProducts,
      stockLedger: [...newMovements, ...prevLedger].slice(0, 2000),
    });
    get().pushUndo(`Bulk adjust ${location} stock (${delta >= 0 ? `+${delta}` : delta}) on ${changed} products`, () =>
      set({ products: prevProducts, stockLedger: prevLedger })
    );
    get().appendAudit({
      brandId: get().activeBrand,
      entityType: 'inventory',
      entityId: `bulk-${changed}`,
      action: 'BULK_INVENTORY_ADJUSTED',
      summary: `${reason}: adjusted ${location} stock by ${delta >= 0 ? `+${delta}` : delta} across ${changed} product(s).`,
    });
    get().schedulePersist();
    return changed;
  },

  duplicateProduct: (productId) => {
    const prevSnapshot = get().products;
    const source = prevSnapshot.find((p) => p.id === productId);
    if (!source) return null;

    const now = new Date().toISOString();
    const suffix = Date.now().toString(36).slice(-4).toUpperCase();
    const newId = `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newSku = `${source.sku}-CPY-${suffix}`;
    const newHandle = `${source.handle}-copy-${suffix.toLowerCase()}`;

    const clonedVariants = source.variants.map((v, idx) => ({
      ...v,
      id: `${newId}-var-${idx + 1}`,
      productId: newId,
      sku: `${newSku}-${idx + 1}`,
      stockByLocation: COCKPIT_LOCATIONS.reduce(
        (acc, loc) => {
          const b = v.stockByLocation[loc] || { available: 0, committed: 0, onHand: 0, incoming: 0 };
          acc[loc] = { ...b };
          return acc;
        },
        {} as CockpitProduct['locationStock']
      ),
    }));

    const clonedMedia = source.media.map((m, idx) => ({
      ...m,
      id: `${newId}-med-${idx + 1}`,
    }));

    const copy = recomputeProductTotals({
      ...source,
      id: newId,
      sku: newSku,
      handle: newHandle,
      title: `${source.title} (Copy)`,
      status: 'Draft',
      variants: clonedVariants,
      media: clonedMedia,
      moqTiers: source.moqTiers.map((t) => ({ ...t })),
      metafields: { ...source.metafields, complianceTags: [...source.metafields.complianceTags] },
      options: source.options.map((o) => ({ name: o.name, values: [...o.values] })),
      tags: [...source.tags],
      collectionIds: [...source.collectionIds],
      seoTitle: `${source.seoTitle || source.title} (Copy)`,
      sales30dBdt: 0,
      unitsSold30d: 0,
      version: 1,
      createdAt: now,
      updatedAt: now,
    });

    set({ products: [copy, ...prevSnapshot] });
    get().pushUndo(`Duplicate ${source.sku}`, () => set({ products: prevSnapshot }));
    get().appendAudit({
      brandId: copy.brandId,
      entityType: 'product',
      entityId: copy.id,
      action: 'PRODUCT_DUPLICATED',
      summary: `Duplicated ${source.sku} -> ${copy.sku} as Draft.`,
      prevVersion: 0,
      nextVersion: 1,
    });
    get().schedulePersist();
    return copy;
  },

  importProductsFromCsv: (items, mode) => {
    if (items.length === 0) return { added: 0, updated: 0, skipped: 0 };
    const prevSnapshot = get().products;
    const now = new Date().toISOString();
    const next = [...prevSnapshot];
    let added = 0;
    let updated = 0;
    let skipped = 0;

    for (const incoming of items) {
      const normalized = recomputeProductTotals({
        ...incoming,
        updatedAt: now,
      });
      const existingIdx = next.findIndex(
        (p) =>
          p.sku.toLowerCase() === normalized.sku.toLowerCase() ||
          p.handle.toLowerCase() === normalized.handle.toLowerCase()
      );
      if (existingIdx !== -1) {
        if (mode === 'upsert') {
          const cur = next[existingIdx];
          next[existingIdx] = recomputeProductTotals({
            ...normalized,
            id: cur.id,
            variants: normalized.variants.map((v) => ({ ...v, productId: cur.id })),
            createdAt: cur.createdAt,
            version: cur.version + 1,
            updatedAt: now,
          });
          updated += 1;
        } else {
          skipped += 1;
        }
      } else {
        next.unshift({
          ...normalized,
          version: 1,
          createdAt: normalized.createdAt || now,
        });
        added += 1;
      }
    }

    if (added > 0 || updated > 0) {
      set({ products: next });
      get().pushUndo(`CSV import (+${added} / ~${updated})`, () => set({ products: prevSnapshot }));
      get().appendAudit({
        brandId: get().activeBrand,
        entityType: 'product',
        entityId: `csv-import-${added + updated}`,
        action: 'CSV_CATALOG_IMPORTED',
        summary: `Shopify/Catalog CSV imported: ${added} created, ${updated} updated, ${skipped} skipped.`,
      });
      get().schedulePersist();
    }

    return { added, updated, skipped };
  },

  upsertProduct: (product) => {
    const prevSnapshot = get().products;
    const exists = prevSnapshot.some((p) => p.id === product.id);
    const normalized = recomputeProductTotals({
      ...product,
      version: exists ? product.version + 1 : Math.max(1, product.version),
      updatedAt: new Date().toISOString(),
    });
    const next = exists
      ? prevSnapshot.map((p) => (p.id === product.id ? normalized : p))
      : [normalized, ...prevSnapshot];
    set({ products: next });
    get().pushUndo(exists ? `Edit ${product.sku}` : `Create ${product.sku}`, () => set({ products: prevSnapshot }));
    get().appendAudit({
      brandId: product.brandId,
      entityType: 'product',
      entityId: product.id,
      action: exists ? 'PRODUCT_UPDATED' : 'PRODUCT_CREATED',
      summary: `${exists ? 'Updated' : 'Created'} product ${product.title} (${product.sku}).`,
      prevVersion: exists ? product.version : 0,
      nextVersion: normalized.version,
    });
    get().schedulePersist();
  },

  upsertCollection: (collection) => {
    const prevSnapshot = get().collections;
    const exists = prevSnapshot.some((c) => c.id === collection.id);
    const updated = {
      ...collection,
      version: exists ? collection.version + 1 : Math.max(1, collection.version),
      updatedAt: new Date().toISOString(),
    };
    const next = exists
      ? prevSnapshot.map((c) => (c.id === collection.id ? updated : c))
      : [updated, ...prevSnapshot];
    set({ collections: next });
    get().pushUndo(exists ? `Update collection ${collection.title}` : `Create collection ${collection.title}`, () =>
      set({ collections: prevSnapshot })
    );
    get().appendAudit({
      brandId: collection.brandId,
      entityType: 'collection',
      entityId: collection.id,
      action: exists ? 'COLLECTION_UPDATED' : 'COLLECTION_CREATED',
      summary: `${exists ? 'Updated' : 'Created'} ${collection.mode} collection "${collection.title}".`,
      prevVersion: exists ? collection.version : 0,
      nextVersion: updated.version,
    });
    get().schedulePersist();
  },
});
