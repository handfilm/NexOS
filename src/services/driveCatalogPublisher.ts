import {
  SellerOsProduct,
  SellerOsMediaAngle,
  GitHubPublishConfig,
  classifyProductVertical,
  extractGroupPrefix,
  sanitizeChannelIsolation,
} from '../components/seller-os/sellerOsTypes';
import { saveProduct } from '../lib/persistence';

export function buildDefaultVolumeLadder(fobUsd: number, bdt: number): SellerOsProduct['volumeLadder'] {
  const baseUsd = Math.max(4, Number(fobUsd) || 18);
  const baseBdt = Math.max(450, Number(bdt) || 2200);
  return [
    { label: '50-199 pcs', minQty: 50, unitPriceFobUsd: Number((baseUsd * 1.0).toFixed(2)), unitPriceBdt: Math.round(baseBdt * 0.92) },
    { label: '200-499 pcs', minQty: 200, unitPriceFobUsd: Number((baseUsd * 0.88).toFixed(2)), unitPriceBdt: Math.round(baseBdt * 0.82) },
    { label: '500+ pcs', minQty: 500, unitPriceFobUsd: Number((baseUsd * 0.76).toFixed(2)), unitPriceBdt: Math.round(baseBdt * 0.7) },
  ];
}

export async function scanAndGroupDriveStaging(folderId?: string): Promise<SellerOsProduct[]> {
  const qs = folderId ? `?folderId=${encodeURIComponent(folderId)}` : '';
  const res = await fetch(`/api/drive-sync/scan${qs}`);
  if (!res.ok) throw new Error(`Drive scan failed (${res.status})`);
  const data = await res.json();
  const assets: any[] = Array.isArray(data?.assets) ? data.assets : [];

  const grouped = new Map<string, SellerOsProduct>();

  for (const a of assets) {
    const filename = String(a.filename || a.raw || 'asset.jpg');
    const groupKey = extractGroupPrefix(filename, a.code);
    const angle: SellerOsMediaAngle = {
      id: String(a.id || `ang-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
      fileId: String(a.fileId || ''),
      filename,
      thumbnailUrl: String(a.thumbnailUrl || ''),
      driveUrl: String(a.driveUrl || ''),
    };

    const existing = grouped.get(groupKey);
    if (existing) {
      existing.angles.push(angle);
      continue;
    }

    const upper = `${groupKey} ${filename}`.toUpperCase();
    const isRawx = upper.includes('RAWX');
    const isAru = upper.includes('MOLD') || upper.includes('ARU') || upper.includes('LOAFER') || upper.includes('WALLET');
    const bdt = Number(a.suggestedPrice || 2400);
    const fob = Math.max(8, Math.round(bdt / 120));

    const classified = classifyProductVertical(`${groupKey} ${filename} ${a.category || ''}`);

    const prod: SellerOsProduct = {
      id: `sos-${groupKey.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      groupKey,
      sku: groupKey,
      moldNumber: upper.includes('MOLD') ? groupKey : `MOLD-${groupKey.slice(-3)}`,
      title: groupKey.replace(/[-_]+/g, ' '),
      handle: groupKey.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      category: String(a.category || classified.verticalTag),
      verticalTag: classified.verticalTag,
      vaultTags: classified.vaultTags,
      materialSpec: isRawx
        ? '280 GSM Ring-Spun Combed Cotton, High-Density Stitch'
        : 'Full-Grain Vegetable-Tanned Cowhide, Solid Brass Hardware',
      leatherGrade: isRawx ? '280 GSM Heavyweight Knit' : 'Full-Grain Grade A Export',
      sampleLeadTime: '7-10 days',
      retailPriceBdt: bdt,
      fobPriceUsd: fob,
      moq: isAru ? 100 : 50,
      stock: 150,
      stage: 'INBOX',
      channels: {
        b2b: true,
        arutemika: isAru && !isRawx,
        d2c: true,
      },
      b2bRow: isRawx ? 'ROW_03_RAWX_HOOK' : 'ROW_01_MANUFACTURING',
      isRawxTagged: isRawx && !isAru,
      angles: [angle],
      variants: [],
      volumeLadder: buildDefaultVolumeLadder(fob, bdt),
      updatedAt: new Date().toISOString(),
    };

    grouped.set(groupKey, sanitizeChannelIsolation(prod));
  }

  return Array.from(grouped.values());
}

export function bulkCleanAndAutoPriceProducts(items: SellerOsProduct[]): SellerOsProduct[] {
  return items.map((p) => {
    const rawText = `${p.sku} ${p.title} ${p.category} ${p.angles.map((a) => a.filename).join(' ')}`;
    const { verticalTag, vaultTags } = classifyProductVertical(rawText);
    const cleanedTitle = String(p.title || p.sku)
      .replace(/[_-]+/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim()
      .replace(/\b\w/g, (c) => c.toUpperCase());
    const baseBdt = p.retailPriceBdt > 400 ? Math.round(p.retailPriceBdt / 50) * 50 : verticalTag === 'Jackets' ? 8950 : verticalTag === 'Leather Goods' ? 3450 : 2450;
    const baseFob = p.fobPriceUsd > 3 ? Number(p.fobPriceUsd.toFixed(2)) : Number((baseBdt / 118).toFixed(2));
    return sanitizeChannelIsolation({
      ...p,
      title: cleanedTitle,
      handle: cleanedTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      category: verticalTag,
      verticalTag,
      vaultTags: Array.from(new Set([...(p.vaultTags || []), ...vaultTags])),
      retailPriceBdt: baseBdt,
      fobPriceUsd: baseFob,
      volumeLadder: buildDefaultVolumeLadder(baseFob, baseBdt),
      stage: p.stage === 'INBOX' ? 'PENDING_APPROVAL' : p.stage,
      updatedAt: new Date().toISOString(),
    });
  });
}

export async function uploadFilesToDriveStaging(files: File[]): Promise<SellerOsProduct[]> {
  const created: SellerOsProduct[] = [];
  for (const file of files) {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('File read error'));
      reader.readAsDataURL(file);
    });

    const uploadRes = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: dataUrl, name: file.name }),
    });
    if (!uploadRes.ok) continue;
    const up = await uploadRes.json();
    const groupKey = extractGroupPrefix(file.name);
    const angle: SellerOsMediaAngle = {
      id: `up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fileId: up.filename || file.name,
      filename: file.name,
      thumbnailUrl: up.url,
      driveUrl: up.url,
    };

    created.push(
      sanitizeChannelIsolation({
        id: `sos-${groupKey.toLowerCase()}-${Date.now().toString(36)}`,
        groupKey,
        sku: groupKey,
        moldNumber: `MOLD-${groupKey.slice(-3)}`,
        title: groupKey.replace(/[-_]+/g, ' '),
        handle: groupKey.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        category: 'Staged Upload',
        materialSpec: 'Full-Grain Vegetable-Tanned Cowhide, Solid Brass Hardware',
        leatherGrade: 'Full-Grain Export Grade',
        sampleLeadTime: '7-10 days',
        retailPriceBdt: 2850,
        fobPriceUsd: 24,
        moq: 50,
        stock: 100,
        stage: 'INBOX',
        channels: { b2b: true, arutemika: false, d2c: true },
        b2bRow: 'ROW_01_MANUFACTURING',
        isRawxTagged: false,
        angles: [angle],
        variants: [],
        volumeLadder: buildDefaultVolumeLadder(24, 2850),
        updatedAt: new Date().toISOString(),
      })
    );
  }
  return created;
}

export async function aiAutofillSelectedProducts(
  targets: SellerOsProduct[]
): Promise<Record<string, Partial<SellerOsProduct>>> {
  const payload = targets.map((p) => ({
    id: p.id,
    sku: p.sku,
    filename: p.angles[0]?.filename || p.title,
    coverUrl: p.angles[0]?.thumbnailUrl || '',
    arutemikaTarget: p.channels.arutemika,
  }));

  const res = await fetch('/api/seller-os/ai-autofill', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: payload }),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody?.error || `Gemini Vision error (${res.status})`);
  }

  const data = await res.json();
  const patchMap: Record<string, Partial<SellerOsProduct>> = {};
  for (const item of data.items || []) {
    if (!item?.id) continue;
    patchMap[item.id] = {
      title: item.commercialTitle || item.title,
      handle: item.seoHandle || item.handle,
      category: item.category,
      materialSpec: item.materialSpec,
      leatherGrade: item.leatherGrade || item.materialSpec,
      sku: item.suggestedSku || item.sku,
      moldNumber: item.moldNumber || item.suggestedSku,
      retailPriceBdt: Number(item.suggestedBdt) || undefined,
      fobPriceUsd: Number(item.suggestedFobUsd) || undefined,
      stage: 'AI_DRAFT',
      aiEnriched: true,
    };
  }
  return patchMap;
}

export async function publishApprovedCatalog(
  approvedItems: SellerOsProduct[],
  githubConfig?: GitHubPublishConfig
): Promise<{
  ok: boolean;
  feeds: Record<string, { url: string; count: number }>;
  githubCommit?: { committed: boolean; sha?: string; message?: string };
}> {
  const sanitized = approvedItems.map(sanitizeChannelIsolation);
  const res = await fetch('/api/seller-os/publish', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      products: sanitized,
      github: githubConfig?.enabled ? githubConfig : undefined,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error || `Publish failed (${res.status})`);
  }
  const result = await res.json();

  // Mirror approved live SKUs to Firestore federated_catalog / products adapter
  await Promise.allSettled(
    sanitized.map((p) =>
      saveProduct({
        id: p.id,
        title: p.title,
        handle: p.handle,
        productType: p.category,
        vendor: p.channels.arutemika ? 'Arutemika (Tech by HANDS & HEAD)' : 'HANDS & HEAD',
        status: 'ACTIVE',
        totalInventory: p.stock,
        pricing: { price: p.retailPriceBdt, currency: 'BDT' },
        variants: p.variants.length > 0 ? p.variants : [{ sku: p.sku, price: p.retailPriceBdt }],
        images: p.angles.map((a) => ({ url: a.thumbnailUrl, alt: p.title })),
        ...(p.attachedVideo ? { videoClip: p.attachedVideo } : {}),
      } as any)
    )
  );

  return result;
}
