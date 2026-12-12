import { AdminProduct, DiscountRule } from '../types/admin';
import { ShopifySyncLogEntry, ShopifySyncMode } from '../types/saas';

export function validateMyShopifyDomain(domain: string): { valid: boolean; normalized: string } {
  const trimmed = domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const valid = /^[a-z0-9][a-z0-9-]{1,60}\.myshopify\.com$/.test(trimmed);
  return { valid, normalized: trimmed };
}

export function buildShopifyGraphqlPreview(params: {
  products: AdminProduct[];
  discounts: DiscountRule[];
  sectionsCount: number;
}) {
  const sampleProduct = params.products[0];
  const sampleDiscount = params.discounts[0];

  const productMutation = `mutation ProductSet($input: ProductSetInput!) {
  productSet(synchronous: true, input: $input) {
    product { id handle title status }
    userErrors { field message }
  }
}`;

  const themeMetafieldMutation = `mutation MetafieldsSet($metafields: [MetafieldsSetInput!]!) {
  metafieldsSet(metafields: $metafields) {
    metafields { key namespace type }
    userErrors { field message }
  }
}`;

  return {
    productMutation,
    themeMetafieldMutation,
    summary: {
      productsQueued: params.products.length,
      discountsQueued: params.discounts.length,
      sectionsBundled: params.sectionsCount,
      sampleProductInput: sampleProduct
        ? {
            title: sampleProduct.title,
            handle: sampleProduct.sku.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
            status: 'ACTIVE',
            vendor: 'HANDS & HEAD',
            productType: sampleProduct.category,
          }
        : null,
      sampleDiscountCode: sampleDiscount?.code || 'RAWX15',
    },
  };
}

export interface ExecuteShopifySyncPayload {
  shopDomain: string;
  apiVersion: string;
  mode: ShopifySyncMode;
  adminToken?: string;
  webhookUrl?: string;
  products: AdminProduct[];
  discounts: DiscountRule[];
  storePackJson: string;
  sectionsCount: number;
}

export interface ExecuteShopifySyncResult {
  ok: boolean;
  logEntry: ShopifySyncLogEntry;
  error?: string;
}

export async function executeShopifyBridgeSync(
  payload: ExecuteShopifySyncPayload
): Promise<ExecuteShopifySyncResult> {
  const res = await fetch('/api/shopify/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      shopDomain: payload.shopDomain,
      apiVersion: payload.apiVersion,
      mode: payload.mode,
      adminToken: payload.adminToken || '',
      webhookUrl: payload.webhookUrl || '',
      products: payload.products.slice(0, 25).map((p) => ({
        sku: p.sku,
        title: p.title,
        category: p.category,
        priceBdt: p.priceBdt,
        fobUsd: p.fobUsd,
        stock: p.stock,
        gsmOrMm: p.gsmOrMm,
      })),
      discounts: payload.discounts.slice(0, 20).map((d) => ({
        code: d.code,
        valueLabel: d.valueLabel,
        active: d.active,
      })),
      sectionsCount: payload.sectionsCount,
      storePackJson: payload.storePackJson,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    const errMsg = data?.error || `Shopify sync failed (HTTP ${res.status})`;
    return {
      ok: false,
      error: errMsg,
      logEntry: {
        id: `sh-err-${Date.now().toString(36)}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        mode: payload.mode,
        shopDomain: payload.shopDomain,
        productsCount: payload.products.length,
        discountsCount: payload.discounts.length,
        sectionsCount: payload.sectionsCount,
        status: 'Error',
        message: errMsg,
        operations: [],
      },
    };
  }

  return {
    ok: true,
    logEntry: {
      id: `sh-${Date.now().toString(36)}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      mode: payload.mode,
      shopDomain: data.shopDomain || payload.shopDomain,
      productsCount: payload.products.length,
      discountsCount: payload.discounts.length,
      sectionsCount: payload.sectionsCount,
      status: payload.mode === 'dry_run' ? 'Validated' : 'Success',
      message: data.message || 'Shopify bridge sync complete',
      operations: Array.isArray(data.operations) ? data.operations : [],
    },
  };
}
