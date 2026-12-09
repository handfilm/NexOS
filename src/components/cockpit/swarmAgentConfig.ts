export type SwarmAgentId =
  | 'all'
  | 'catalog_cleaner'
  | 'channel_router'
  | 'promo_launcher'
  | 'b2b_quoter'
  | 'sla_watchdog'
  | 'cod_reconciler';

export interface SwarmAgentDef {
  id: Exclude<SwarmAgentId, 'all'>;
  code: string;
  name: string;
  scope: string;
  summary: string;
  accent: 'lime' | 'crimson';
}

export interface SwarmStepLog {
  agentId: string;
  agentName: string;
  status: string;
  finding: string;
  impactCount?: number;
}

export interface SwarmProductPatch {
  id: string;
  cleanedTitle?: string;
  verticalTag?: string;
  vaultTags?: string[];
  recommendedBdt?: number;
  recommendedFobUsd?: number;
  enableB2b?: boolean;
  enableArutemika?: boolean;
  enableShop?: boolean;
}

export interface SwarmRunResult {
  runId: string;
  agentId: string;
  modelUsed?: string;
  executedAt: string;
  summary: string;
  steps: SwarmStepLog[];
  productUpdates?: SwarmProductPatch[];
  promoDraft?: string;
  slaEscalationDraft?: string;
  codAuditSummary?: string;
  applied?: boolean;
}

export const SWARM_AGENTS: SwarmAgentDef[] = [
  {
    id: 'catalog_cleaner',
    code: 'AGT-01',
    name: 'Catalog & Taxonomy Cleaner',
    scope: 'Drive Studio · Promo Verticals',
    summary: 'Groups angles, cleans SKU titles, tags Lingerie / Harness / Leather Goods / Jackets / Bracelets + Shop Vault tags.',
    accent: 'lime',
  },
  {
    id: 'channel_router',
    code: 'AGT-02',
    name: 'Multi-Site Channel Router',
    scope: 'B2B · Arutemika · Shop Vault',
    summary: 'Isolates arutemika.com (MOLD #, zero RAWx), splits B2B Row 01 vs Row 03, maps shop.handsandhead.com BDT Vault.',
    accent: 'crimson',
  },
  {
    id: 'promo_launcher',
    code: 'AGT-03',
    name: 'Promo & Campaign Launch',
    scope: 'WhatsApp · 10-Clip ROAS',
    summary: 'Writes WhatsApp buyer broadcasts, B2B line-sheet outreach, and Ad ROAS hooks for active promo verticals.',
    accent: 'lime',
  },
  {
    id: 'b2b_quoter',
    code: 'AGT-04',
    name: 'B2B FOB & Margin Quoter',
    scope: '50-199 / 200-499 / 500+',
    summary: 'Computes 3-tier FOB pricing (USD/EUR/GBP) with EUDR traceability & REACH hardware checks.',
    accent: 'lime',
  },
  {
    id: 'sla_watchdog',
    code: 'AGT-05',
    name: 'Factory SLA Watchdog',
    scope: 'Factory Floor · PO Monitor',
    summary: 'Flags breached POs (e.g. HH-PO-2026-8812), identifies line bottlenecks, drafts supervisor WhatsApp escalation.',
    accent: 'crimson',
  },
  {
    id: 'cod_reconciler',
    code: 'AGT-06',
    name: 'COD Cashflow Reconciler',
    scope: 'Steadfast · Pathao · RedX · DHL',
    summary: 'Audits unsettled COD carrier balances, flags overdue carrier remittances & ledger variances.',
    accent: 'lime',
  },
];

export function mapSwarmPatchesToProducts(patches: SwarmProductPatch[], existingProducts: any[]) {
  return patches.map((patch, idx) => {
    const match = existingProducts.find((p) => p.id === patch.id || p.sku === patch.id);
    const bdt = Number(patch.recommendedBdt || match?.pricing?.price || match?.retailPriceBdt || 2800);
    const fob = Number(patch.recommendedFobUsd || Math.max(8, Math.round(bdt / 118)));
    const title = String(patch.cleanedTitle || match?.title || `Staged SKU ${idx + 1}`);
    const imgs = Array.isArray(match?.images)
      ? match.images.map((im: any, aIdx: number) => ({
          id: `sw-${idx}-${aIdx}`,
          fileId: '',
          filename: `${patch.id}-${aIdx}.jpg`,
          thumbnailUrl: im.url || im,
          driveUrl: im.url || im,
        }))
      : [];
    return {
      id: patch.id || `sw-${idx}`,
      groupKey: String(match?.sku || patch.id || `HH-${idx + 1}`).toUpperCase(),
      sku: String(match?.sku || patch.id || `HH-${idx + 1}`).toUpperCase(),
      moldNumber: `MOLD-${String(idx + 101)}`,
      title,
      handle: title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      category: patch.verticalTag || 'Leather Goods',
      verticalTag: patch.verticalTag || 'Leather Goods',
      vaultTags: Array.isArray(patch.vaultTags) ? patch.vaultTags : ['Men'],
      materialSpec: String(match?.materialSpec || 'Full-Grain Cowhide Export Spec'),
      leatherGrade: 'Full-Grain Export Grade',
      sampleLeadTime: '7-10 days',
      retailPriceBdt: bdt,
      fobPriceUsd: fob,
      moq: 50,
      stock: Number(match?.totalInventory || 120),
      stage: 'PUBLISHED_LIVE' as const,
      channels: {
        b2b: patch.enableB2b !== false,
        arutemika: Boolean(patch.enableArutemika),
        d2c: patch.enableShop !== false,
      },
      b2bRow: 'ROW_01_MANUFACTURING' as const,
      isRawxTagged: false,
      angles: imgs,
      variants: [],
      aiEnriched: true,
      updatedAt: new Date().toISOString(),
    };
  });
}
