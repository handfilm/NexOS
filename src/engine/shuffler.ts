import { MediaAssetItem, SectionInstance, SectionSlotMedia } from '../types/builder';

/**
 * Dramatic Non-Repeating Distant-Step Media / Reel Shuffler Engine
 * Cycles through distant offsets (+1, +200, +30, +137, +89, +241) with
 * adjacency memory so neighboring slots and adjacent sections never repeat lazily.
 */

export const DISTANT_OFFSETS = [1, 200, 30, 137, 89, 241] as const;

function positiveMod(n: number, m: number): number {
  if (m <= 0) return 0;
  return ((n % m) + m) % m;
}

/**
 * Picks a sequence of non-repeating asset IDs stepping across distant offsets
 * (+1, +200, +30, +137, +89, +241), avoiding any IDs present in `forbiddenIds`.
 */
export function pickDramaticMediaSequence(
  pool: MediaAssetItem[],
  count: number,
  seedOffset: number,
  forbiddenIds: Set<string> = new Set(),
  preferredKinds?: MediaAssetItem['kind'][]
): string[] {
  if (pool.length === 0 || count <= 0) return [];

  const orderedPool =
    preferredKinds && preferredKinds.length > 0
      ? [
          ...pool.filter((a) => preferredKinds.includes(a.kind)),
          ...pool.filter((a) => !preferredKinds.includes(a.kind)),
        ]
      : [...pool];

  const len = orderedPool.length;
  const chosen: string[] = [];
  const usedLocal = new Set<string>(forbiddenIds);

  let cursor = positiveMod(seedOffset, len);
  let offsetStep = 0;
  let attempts = 0;
  const maxAttempts = len * 4;

  while (chosen.length < count && attempts < maxAttempts) {
    const candidate = orderedPool[cursor];
    if (candidate && !usedLocal.has(candidate.id)) {
      chosen.push(candidate.id);
      usedLocal.add(candidate.id);
    }
    const hop = DISTANT_OFFSETS[offsetStep % DISTANT_OFFSETS.length];
    cursor = positiveMod(cursor + hop + (attempts % 2), len);
    offsetStep += 1;
    attempts += 1;
  }

  let fallbackIdx = positiveMod(seedOffset + DISTANT_OFFSETS[1], len);
  let fallbackStep = 0;
  while (chosen.length < count) {
    const candidate = orderedPool[fallbackIdx];
    const lastChosen = chosen[chosen.length - 1];
    if (candidate && (candidate.id !== lastChosen || len === 1)) {
      chosen.push(candidate.id);
    }
    const hop = DISTANT_OFFSETS[fallbackStep % DISTANT_OFFSETS.length];
    fallbackIdx = positiveMod(fallbackIdx + hop + 1, len);
    fallbackStep += 1;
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
 * Dramatically shuffles an entire template's sections using distant pool offsets
 * (+1, +200, +30, +137, +89, +241) so every primary frame and gallery strip stays distinct.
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
    if (pool.length >= 3 && sec.media.primaryId) {
      forbidden.add(sec.media.primaryId);
    }

    const offset = DISTANT_OFFSETS[idx % DISTANT_OFFSETS.length];
    const sectionSeed = iterationSeed * 13 + offset + idx * 5;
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
 * Cycles a single slot inside a section gallery across distant offsets without colliding with neighbors.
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

  const primaryJump = DISTANT_OFFSETS[Math.abs(slotIndex + 1) % DISTANT_OFFSETS.length];
  let nextAsset = pool[positiveMod(currentPoolIdx + primaryJump, pool.length)];
  for (let step = 0; step < pool.length; step++) {
    const hop = DISTANT_OFFSETS[(Math.abs(slotIndex) + step) % DISTANT_OFFSETS.length];
    const candidate = pool[positiveMod(currentPoolIdx + hop + step, pool.length)];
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
