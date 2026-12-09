import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

const FEEDS_DIR = path.resolve(process.cwd(), 'data', 'seller-os-feeds');
const ALLOWED_FEEDS = new Set(['arutemika-export.json', 'b2b-catalog.json', 'shop-catalog.json', 'd2c-catalog.json']);

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const products: any[] = Array.isArray(body?.products) ? body.products : [];
    const generatedAt = new Date().toISOString();

    const resolveImages = (angles: any[]) =>
      (Array.isArray(angles) ? angles : []).map((a) => String(a?.thumbnailUrl || a?.driveUrl || '')).filter(Boolean);

    const arutemikaItems = products
      .filter((p) => p?.channels?.arutemika)
      .map((p) => ({
        id: p.id,
        sku: p.sku,
        moldNumber: p.moldNumber || `MOLD-${String(p.sku || '01').slice(-3)}`,
        title: String(p.title || '').replace(/\brawx\b/gi, '').trim(),
        handle: p.handle,
        category: p.category || 'Real Leather Goods',
        leatherGrade: p.leatherGrade || p.materialSpec || 'Full-Grain Vegetable-Tanned Cowhide',
        sampleLeadTime: p.sampleLeadTime || '7-10 days',
        fobPriceUsd: Number(p.fobPriceUsd || 22),
        moq: Number(p.moq || 100),
        images: resolveImages(p.angles),
        entity: 'Arutemika',
        technologyProvider: 'HANDS & HEAD',
      }));

    const b2bItems = products.filter((p) => p?.channels?.b2b).map((p) => ({ ...p, images: resolveImages(p.angles) }));
    const shopItems = products
      .filter((p) => Boolean(p?.channels?.shop ?? p?.channels?.d2c))
      .map((p) => ({
        ...p,
        currency: 'BDT',
        addToCartEnabled: true,
        images: resolveImages(p.angles),
      }));

    const shopFeed = {
      brand: 'HANDS & HEAD',
      title: 'Full Drop Vault',
      domain: 'shop.handsandhead.com',
      generatedAt,
      count: shopItems.length,
      items: shopItems,
    };

    const compiled: Record<string, unknown> = {
      'arutemika-export.json': {
        entity: 'Arutemika',
        domain: 'arutemika.com',
        relationship: 'Independent Real Leather Exporter — Tech by HANDS & HEAD',
        generatedAt,
        count: arutemikaItems.length,
        items: arutemikaItems,
      },
      'b2b-catalog.json': {
        brand: 'HANDS & HEAD',
        domain: 'b2b.handsandhead.com',
        generatedAt,
        row01Manufacturing: b2bItems.filter((p) => p.b2bRow !== 'ROW_03_RAWX_HOOK'),
        row03RawxHook: b2bItems.filter((p) => p.b2bRow === 'ROW_03_RAWX_HOOK' && !p?.channels?.arutemika),
      },
      'shop-catalog.json': shopFeed,
      'd2c-catalog.json': shopFeed,
    };

    fs.mkdirSync(FEEDS_DIR, { recursive: true });
    const feeds: Record<string, { url: string; count: number }> = {};

    for (const [name, payload] of Object.entries(compiled)) {
      if (!ALLOWED_FEEDS.has(name)) continue;
      const target = path.resolve(FEEDS_DIR, name);
      if (!target.startsWith(FEEDS_DIR + path.sep)) continue;
      fs.writeFileSync(target, JSON.stringify(payload, null, 2), 'utf8');
      feeds[name] = { url: `/api/seller-os/feeds/${name}`, count: products.length };
    }

    return NextResponse.json({ ok: true, feeds, generatedAt });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || 'Publish failed' }, { status: 500 });
  }
}
