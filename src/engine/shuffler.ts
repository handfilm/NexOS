import { MediaAssetItem, SectionInstance, SectionSlotMedia } from '../types/builder';

/**
 * Dramatic Non-Repeating Media / Reel Shuffler Engine
 * Uses coprime/golden-ratio stride indexing and adjacency memory so
 * adjacent section slots and adjacent template sections never repeat lazily.
 */

const GOLDEN_PRIME = 7;

function positiveMod(n: number, m: number): number {
  if (m <= 0) return 0;
  return ((n % m) + m) % m;
}

/**
 * Picks a sequence of non-repeating asset IDs using a stepped stride through the pool,
 * avoiding any IDs present in `forbiddenIds`.
 */
export function pickDramaticMediaSequence(
  pool: MediaAssetItem[],
  count: number,
  seedOffset: number,
  forbiddenIds: Set<string> = new Set(),
  preferredKinds?: MediaAssetItem['kind'][]
): string[] {
  if (pool.length === 0 || count <= 0) return [];

  // Reorder pool gently so preferred kinds lead when available, while keeping full diversity
  const orderedPool = preferredKinds && preferredKinds.length > 0
    ? [
        ...pool.filter((a) => preferredKinds.includes(a.kind)),
        ...pool.filter((a) => !preferredKinds.includes(a.kind)),
      ]
    : [...pool];

  const len = orderedPool.length;
  const stride = len > 3 ? (len % GOLDEN_PRIME === 0 ? 3 : GOLDEN_PRIME) : 1;
  const chosen: string[] = [];
  const usedLocal = new Set<string>(forbiddenIds);

  let cursor = positiveMod(seedOffset, len);
  let attempts = 0;
  const maxAttempts = len * 3;

  while (chosen.length < count && attempts < maxAttempts) {
    const candidate = orderedPool[cursor];
    if (candidate && !usedLocal.has(candidate.id)) {
      chosen.push(candidate.id);
      usedLocal.add(candidate.id);
    }
    cursor = positiveMod(cursor + stride, len);
    attempts += 1;
  }

  // Fallback if pool is smaller than requested count: cycle with stride ensuring no adjacent duplicate
  let fallbackIdx = positiveMod(seedOffset + 1, len);
  while (chosen.length < count) {
    const candidate = orderedPool[fallbackIdx];
    const lastChosen = chosen[chosen.length - 1];
    if (candidate && (candidate.id !== lastChosen || len === 1)) {
      chosen.push(candidate.id);
    }
    fallbackIdx = positiveMod(fallbackIdx + stride, len);
  }

  return chosen;
}

/**
 * Builds fresh non-repeating media slots for a single section.
 */
export function shuffleSingleSectionMedia(
  section: SectionInstance,
  pool: MediaAssetItem[],
  seed: number,
  adjacentIds: Set<string> = new Set()
): SectionSlotMedia {
  const galleryTarget = Math.max(4, section.media.galleryIds.length || 4);
  const currentForbidden = new Set<string>([
    ...adjacentIds,
    section.media.primaryId,
  ]);

  const seq = pickDramaticMediaSequence(pool, galleryTarget + 2, seed, currentForbidden);
  const primaryId = seq[0] || pool[0]?.id || section.media.primaryId;
  const secondaryId = seq[1] || pool[1]?.id || primaryId;
  const galleryIds = seq.slice(0, galleryTarget);

  return {
    primaryId,
    secondaryId,
    galleryIds,
  };
}

/**
 * Dramatically shuffles an entire template's sections using distant pool indices
 * so every section's primary frame and gallery strips are maximally distinct from its neighbors.
 */
export function shuffleTemplateSectionsDramatic(
  sections: SectionInstance[],
  pool: MediaAssetItem[],
  iterationSeed: number
): SectionInstance[] {
  if (pool.length === 0) return sections;

  let prevPrimaryId = '';
  let prevSecondaryId = '';

  return sections.map((sec, idx) => {
    const forbidden = new Set<string>();
    if (prevPrimaryId) forbidden.add(prevPrimaryId);
    if (prevSecondaryId) forbidden.add(prevSecondaryId);
    // Also avoid keeping exact same primary if pool has >= 3 items
    if (pool.length >= 3 && sec.media.primaryId) {
      forbidden.add(sec.media.primaryId);
    }

    const sectionSeed = iterationSeed * 11 + idx * 5 + 3;
    const nextMedia = shuffleSingleSectionMedia(sec, pool, sectionSeed, forbidden);

    prevPrimaryId = nextMedia.primaryId;
    prevSecondaryId = nextMedia.secondaryId || '';

    return {
      ...sec,
      media: nextMedia,
    };
  });
}

/**
 * Cycles a single slot inside a section gallery without colliding with neighboring slots.
 */
export function cycleSectionGallerySlot(
  section: SectionInstance,
  slotIndex: number,
  pool: MediaAssetItem[]
): SectionSlotMedia {
  if (pool.length === 0) return section.media;
  const gallery = [...section.media.galleryIds];
  const currentId = slotIndex === -1 ? section.media.primaryId : gallery[slotIndex];
  const currentPoolIdx = pool.findIndex((p) => p.id === currentId);
  const neighborIds = new Set<string>([
    section.media.primaryId,
    ...(slotIndex > 0 ? [gallery[slotIndex - 1]] : []),
    ...(slotIndex >= 0 && slotIndex < gallery.length - 1 ? [gallery[slotIndex + 1]] : []),
  ]);

  let nextAsset = pool[positiveMod(currentPoolIdx + 3, pool.length)];
  for (let step = 1; step <= pool.length; step++) {
    const candidate = pool[positiveMod(currentPoolIdx + step * 3, pool.length)];
    if (!neighborIds.has(candidate.id)) {
      nextAsset = candidate;
      break;
    }
  }

  if (slotIndex === -1) {
    return {
      ...section.media,
      primaryId: nextAsset.id,
      galleryIds: gallery.length > 0 ? [nextAsset.id, ...gallery.slice(1)] : [nextAsset.id],
    };
  }

  gallery[slotIndex] = nextAsset.id;
  return {
    ...section.media,
    primaryId: slotIndex === 0 ? nextAsset.id : section.media.primaryId,
    galleryIds: gallery,
  };
}
