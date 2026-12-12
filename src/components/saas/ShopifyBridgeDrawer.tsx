import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  CreditCard,
  Globe,
  Lock,
  Play,
  RefreshCw,
  ShieldCheck,
  Webhook,
  X,
} from 'lucide-react';
import {
  pullShopifyGraphqlToVault,
  useRealDataVault,
} from '../../engine/realDataVault';
import {
  buildShopifyGraphqlPreview,
  executeShopifyBridgeSync,
  validateMyShopifyDomain,
} from '../../services/shopifyBridge';
import { evaluateFeatureGate } from '../../services/tenantAuthSync';
import { useBuilderStore } from '../../store/builderStore';
import { ShopifySyncLogEntry, ShopifySyncMode } from '../../types/saas';

export const ShopifyBridgePanel: React.FC = () => {
  const { state, dispatch, activeTenant, activePlan, exportJsonString } = useBuilderStore();
  const vault = useRealDataVault();
  const bn = state.locale === 'bn';

  const [shopDomain, setShopDomain] = useState(
    activeTenant.handle ? `${activeTenant.handle}.myshopify.com` : 'hands-and-head.myshopify.com'
  );
  const [apiVersion, setApiVersion] = useState('2025-10');
  const [mode, setMode] = useState<ShopifySyncMode>('dry_run');
  // Held strictly in React component state memory (never written to localStorage)
  const [adminToken, setAdminToken] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('https://edge.handsandhead.com/shopify-sync');
  const [showGraphql, setShowGraphql] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [logs, setLogs] = useState<ShopifySyncLogEntry[]>([]);

  const gate = evaluateFeatureGate({
    planId: activePlan.id,
    gate: 'shopify_graphql',
  });

  const catalogForPreview = useMemo(
    () =>
      vault.products.length > 0
        ? vault.products.map((p) => ({
            id: p.id,
            sku: p.sku,
            title: p.title,
            category: (p.category === 'Full-Grain Leather' || p.category === 'Hardware & Belts' || p.category === 'Heavyweight Apparel' || p.category === 'Travel & Carry'
              ? p.category
              : 'Full-Grain Leather') as 'Full-Grain Leather' | 'Hardware & Belts' | 'Heavyweight Apparel' | 'Travel & Carry',
            brandMark: (p.brandMark === 'HANDFILM' || p.brandMark === 'RAWx' ? p.brandMark : 'HANDS & HEAD') as 'HANDFILM' | 'HANDS & HEAD' | 'RAWx',
            branchId: p.branchId,
            specLabel: p.specLabel,
            gsmOrMm: p.gsmOrMm,
            hardwareGrade: p.hardwareGrade,
            moq: p.moq,
            leadTimeDays: p.leadTimeDays,
            priceBdt: p.priceBdt,
            fobUsd: p.fobUsd,
            stock: p.stock,
            status: (p.status === 'Draft' || p.status === 'Low Stock' ? p.status : 'Active') as 'Active' | 'Draft' | 'Low Stock',
            mediaId: '',
          }))
        : state.products,
    [vault.products, state.products]
  );
  const sectionsCount = Object.values(state.templates).flat().length;
  const domainCheck = validateMyShopifyDomain(shopDomain);
  const preview = useMemo(
    () =>
      buildShopifyGraphqlPreview({
        products: catalogForPreview,
        discounts: state.discounts,
        sectionsCount,
      }),
    [catalogForPreview, state.discounts, sectionsCount]
  );

  const handlePullIntoVault = async () => {
    if (!domainCheck.valid) return;
    setSyncing(true);
    try {
      const res = await pullShopifyGraphqlToVault({
        shopDomain: domainCheck.normalized || shopDomain,
        adminToken: adminToken.trim(),
        apiVersion,
        resources: ['customers', 'orders', 'products'],
        mode: 'merge',
      });
      dispatch({
        type: 'SET_TOAST',
        payload: res.ok
          ? `Pulled ${res.counts.customers} customers, ${res.counts.orders} orders, ${res.counts.products} products into IndexedDB`
          : res.error || 'Shopify GraphQL pull failed',
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleSync = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode !== 'dry_run' && !gate.allowed) {
      dispatch({ type: 'SET_BILLING_MODAL', payload: { open: true, planId: 'pro_swarm' } });
      return;
    }

    setSyncing(true);
    try {
      const res = await executeShopifyBridgeSync({
        shopDomain: domainCheck.normalized || shopDomain,
        apiVersion,
        mode,
        adminToken: mode === 'live_graphql' ? adminToken : undefined,
        webhookUrl: mode === 'headless_webhook' ? webhookUrl : undefined,
        products: catalogForPreview,
        discounts: state.discounts,
        storePackJson: exportJsonString(),
        sectionsCount,
      });

      setLogs((prev) => [res.logEntry, ...prev].slice(0, 8));
      dispatch({
        type: 'SET_TOAST',
        payload: res.ok
          ? res.logEntry.message
          : res.error || 'Shopify bridge check failed',
      });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="rounded-lg bg-[#09090e] border border-white/15 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-md bg-[#10b981]/15 border border-[#10b981]/40 text-[#10b981] flex items-center justify-center shrink-0">
            <Globe className="w-4 h-4" />
          </span>
          <div>
            <div className="text-xs font-bold text-white flex items-center gap-2">
              <span>{bn ? 'Shopify অ্যাডমিন GraphQL ও হেডলেস ব্রিজ' : 'Shopify Admin GraphQL & Headless Bridge'}</span>
              <span className="text-[10px] font-mono text-[#facc15]">API {apiVersion}</span>
            </div>
            <div className="text-[11px] font-mono text-zinc-400">
              {catalogForPreview.length} SKUs · {state.discounts.length} codes · STORE_OS_PACK.json ({sectionsCount} blocks)
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!gate.allowed && (
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_BILLING_MODAL', payload: { open: true, planId: 'pro_swarm' } })}
              className="h-7 px-2.5 rounded bg-[#facc15] text-[#050507] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Lock className="w-3 h-3" />
              <span>PRO SWARM ৳2,999</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowGraphql((v) => !v)}
            className="h-7 px-2.5 rounded bg-[#101018] border border-white/15 text-[11px] font-mono text-zinc-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
          >
            <Code2 className="w-3 h-3 text-[#facc15]" />
            <span>{showGraphql ? 'Hide GQL' : 'Preview GQL'}</span>
          </button>
        </div>
      </div>

      <form onSubmit={handleSync} className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block text-[11px] font-mono text-zinc-400 mb-1">
              {bn ? 'Shopify ডোমেইন (*.myshopify.com)' : 'Shop Domain (*.myshopify.com)'}
            </label>
            <input
              type="text"
              value={shopDomain}
              onChange={(e) => setShopDomain(e.target.value)}
              placeholder="hands-and-head.myshopify.com"
              className={`w-full h-9 px-3 rounded bg-[#050507] border font-mono text-white outline-none ${
                domainCheck.valid ? 'border-white/15 focus:border-[#10b981]' : 'border-[#e11d48]/60'
              }`}
            />
          </div>

          <div>
            <label className="block text-[11px] font-mono text-zinc-400 mb-1">
              {bn ? 'সিঙ্ক মোড' : 'Bridge Mode'}
            </label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as ShopifySyncMode)}
              className="w-full h-9 px-2.5 rounded bg-[#050507] border border-white/15 text-xs font-mono text-white outline-none"
            >
              <option value="dry_run">{bn ? 'ড্রাই-রান স্কিমা যাচাই' : 'Dry-Run Schema Validate'}</option>
              <option value="live_graphql">{bn ? 'লাইভ Admin GraphQL' : 'Live Admin GraphQL Push'}</option>
              <option value="headless_webhook">{bn ? 'হেডলেস HTTPS ওয়েবহুক' : 'Headless HTTPS Webhook'}</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-mono text-zinc-400 mb-1">API Version</label>
            <select
              value={apiVersion}
              onChange={(e) => setApiVersion(e.target.value)}
              className="w-full h-9 px-2.5 rounded bg-[#050507] border border-white/15 text-xs font-mono text-white outline-none"
            >
              <option value="2025-10">2025-10 (Stable)</option>
              <option value="2025-07">2025-07</option>
              <option value="2025-04">2025-04</option>
            </select>
          </div>
        </div>

        {mode === 'live_graphql' && (
          <div className="text-xs">
            <label className="block text-[11px] font-mono text-zinc-400 mb-1">
              {bn ? 'Admin API Access Token (শুধু মেমোরিতে থাকবে)' : 'Admin API Access Token (session memory only, optional if server configured)'}
            </label>
            <input
              type="password"
              value={adminToken}
              onChange={(e) => setAdminToken(e.target.value)}
              placeholder="shpat_xxxxxxxxxxxxxxxxxxxxxxxx"
              className="w-full h-9 px-3 rounded bg-[#050507] border border-white/15 font-mono text-white outline-none"
            />
          </div>
        )}

        {mode === 'headless_webhook' && (
          <div className="text-xs">
            <label className="block text-[11px] font-mono text-zinc-400 mb-1">
              Headless Storefront Webhook URL (HTTPS)
            </label>
            <div className="flex items-center gap-2">
              <Webhook className="w-4 h-4 text-[#facc15] shrink-0" />
              <input
                type="url"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://storefront.handsandhead.com/api/sync"
                className="flex-1 h-9 px-3 rounded bg-[#050507] border border-white/15 font-mono text-white outline-none"
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-[11px] font-mono text-zinc-400 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#10b981]" />
            <span>
              {mode === 'dry_run'
                ? bn
                  ? 'নিরাপদ স্কিমা ড্রাই-রান · কোনো এক্সটার্নাল ডাটা পরিবর্তন হবে না'
                  : 'Safe schema validation · no external mutations'
                : bn
                  ? 'সরাসরি Shopify / হেডলেস স্টোরফ্রন্টে পুশ'
                  : 'Authenticated push to Shopify Admin / Headless Storefront'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={syncing || !domainCheck.valid}
              onClick={() => void handlePullIntoVault()}
              className="h-9 px-3 rounded-md bg-[#101018] hover:bg-white/10 border border-[#facc15]/50 text-[#facc15] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{bn ? 'ভল্টে পুল করুন' : 'Pull Real Store -> IDB'}</span>
            </button>

            <button
              type="submit"
              disabled={syncing || !domainCheck.valid}
              className="h-9 px-4 rounded-md bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              {syncing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              <span>
                {mode === 'dry_run'
                  ? bn
                    ? 'ড্রাই-রান যাচাই করুন'
                    : 'Validate Schema (Dry-Run)'
                  : !gate.allowed
                    ? bn
                      ? 'PRO SWARM আপগ্রেড করুন'
                      : 'Unlock PRO SWARM Push'
                    : bn
                      ? 'Shopify-এ পুশ করুন'
                      : 'Push Products + Pack Live'}
              </span>
            </button>
          </div>
        </div>
      </form>

      {showGraphql && (
        <pre className="p-3 rounded bg-[#050507] border border-white/10 text-[10px] font-mono text-zinc-300 overflow-x-auto leading-relaxed">
          {`${preview.productMutation}\n\n// Payload Summary: ${JSON.stringify(preview.summary)}`}
        </pre>
      )}

      {logs.length > 0 && (
        <div className="space-y-1.5 pt-2 border-t border-white/10">
          <div className="text-[10px] font-mono uppercase text-zinc-500">BRIDGE SYNC LEDGER</div>
          {logs.map((entry) => (
            <div
              key={entry.id}
              className="p-2.5 rounded bg-[#050507] border border-white/10 text-xs flex flex-col gap-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-white flex items-center gap-1.5">
                  <CheckCircle2
                    className={`w-3.5 h-3.5 ${
                      entry.status === 'Error' ? 'text-[#e11d48]' : 'text-[#10b981]'
                    }`}
                  />
                  <span>{entry.shopDomain}</span>
                  <span className="text-[10px] text-[#facc15] uppercase">{entry.mode}</span>
                </span>
                <span className="text-[10px] font-mono text-zinc-500">{entry.timestamp}</span>
              </div>
              <div className="text-[11px] font-mono text-zinc-300">{entry.message}</div>
              {entry.operations.length > 0 && (
                <div className="text-[10px] font-mono text-zinc-500">
                  {entry.operations.join(' · ')}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface ShopifyBridgeDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const ShopifyBridgeDrawer: React.FC<ShopifyBridgeDrawerProps> = ({ open, onClose }) => {
  const { state, dispatch } = useBuilderStore();
  const bn = state.locale === 'bn';

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex justify-end"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl h-full bg-[#050507] border-l border-white/15 text-white flex flex-col shadow-2xl"
      >
        <div className="px-5 py-4 border-b border-white/10 bg-[#09090e] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#10b981]" />
            <div>
              <div className="text-sm font-bold text-white">
                {bn ? 'Shopify ও হেডলেস কানেকশন ড্রয়ার' : 'Shopify & Storefront Connection Drawer'}
              </div>
              <div className="text-[11px] font-mono text-zinc-400">
                GraphQL 2025-10 · STORE_OS_PACK.json · ARCH // RAKIB HIMON
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                dispatch({ type: 'SET_BILLING_MODAL', payload: { open: true, planId: 'pro_swarm' } });
              }}
              className="h-7 px-2.5 rounded bg-[#101018] border border-white/15 text-[11px] font-mono text-[#facc15] inline-flex items-center gap-1 cursor-pointer"
            >
              <CreditCard className="w-3 h-3" />
              <span>Plans</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Close"
              aria-label="Close Shopify Drawer"
              className="w-8 h-8 rounded-md bg-[#101018] border border-white/10 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <ShopifyBridgePanel />
        </div>
      </div>
    </div>
  );
};
