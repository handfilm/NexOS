import React, { useEffect, useState } from 'react';
import {
  Activity,
  Building2,
  Check,
  Database,
  Globe,
  Layers,
  Plus,
  RefreshCw,
  Scale,
  Server,
  ShieldCheck,
  Store,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import {
  type CommerceOverviewResponse,
  type CommerceSessionResponse,
  type LicensingMode,
  createCommerceTenant,
  createMarketplaceVendor,
  executeMarketplacePayout,
  fetchCommerceOverview,
  fetchCommerceSession,
  isFirebaseUserSignedIn,
  resolvePublicStorefront,
  syncCatalogToSql,
  triggerSandboxPaymentWebhook,
  updateGatewayConfig,
  updateTenantDomain,
} from '../../engine/commerceApiClient';
import { useRealDataVault } from '../../engine/realDataVault';
import { signInWithGoogle } from '../../lib/firebase';
import { useBuilderStore } from '../../store/builderStore';
import { SyncHubControlTab } from './SyncHubControlTab';

type HubTab = 'tenants' | 'ledger' | 'gateways' | 'marketplace' | 'sync';

const LICENSING_LABELS: Record<
  LicensingMode,
  { en: string; bn: string; descEn: string; descBn: string }
> = {
  saas: {
    en: 'Multi-Tenant SaaS',
    bn: 'মাল্টি-টেন্যান্ট SaaS',
    descEn: 'Isolated store workspace, custom domain & metered subscription',
    descBn: 'আলাদা স্টোর ওয়ার্কস্পেস, কাস্টম ডোমেইন ও সাবস্ক্রিপশন',
  },
  white_label: {
    en: 'White-Label Agency',
    bn: 'হোয়াইট-লেবেল এজেন্সি',
    descEn: 'Agency reseller branding, custom theme packs & client billing',
    descBn: 'এজেন্সি রিসেলার ব্র্যান্ডিং ও ক্লায়েন্ট স্টোর প্রোভিশনিং',
  },
  self_hosted: {
    en: 'Self-Hosted Enterprise',
    bn: 'সেলফ-হোস্টেড এন্টারপ্রাইজ',
    descEn: 'Private BYO PostgreSQL/Cloud Run cluster with full license audit',
    descBn: 'নিজস্ব সার্ভার ও এন্টারপ্রাইজ লাইসেন্স ডিপ্লয়মেন্ট',
  },
  marketplace: {
    en: 'Multi-Vendor Marketplace',
    bn: 'মাল্টি-ভেন্ডর মার্কেটপ্লেস',
    descEn: 'Vendor portals, automatic commission splits & payout ledger',
    descBn: 'ভেন্ডর পোর্টাল, অটো কমিশন ও পেআউট লেজার',
  },
};

export const CommerceOsControlHub: React.FC = () => {
  const { state, dispatch, activeTenant } = useBuilderStore();
  const vault = useRealDataVault();
  const bn = state.locale === 'bn';

  const [tab, setTab] = useState<HubTab>('tenants');
  const [signedIn, setSignedIn] = useState<boolean>(isFirebaseUserSignedIn());
  const [loading, setLoading] = useState(false);
  const [session, setSession] = useState<CommerceSessionResponse | null>(null);
  const [selectedTenantId, setSelectedTenantId] = useState<string>('hh-flagship');
  const [overview, setOverview] = useState<CommerceOverviewResponse | null>(null);

  // Create Tenant Form
  const [newName, setNewName] = useState('');
  const [newDomain, setNewDomain] = useState('');
  const [newMode, setNewMode] = useState<LicensingMode>('saas');
  const [newPlan, setNewPlan] = useState<'starter' | 'growth' | 'pro_swarm'>('growth');
  const [newCurrency, setNewCurrency] = useState('BDT');
  const [domainInput, setDomainInput] = useState('');
  const [resolvedPreview, setResolvedPreview] = useState<string | null>(null);

  // Marketplace Vendor Form
  const [vendorName, setVendorName] = useState('');
  const [vendorEmail, setVendorEmail] = useState('');
  const [vendorCommission, setVendorCommission] = useState(12);

  const loadCommerceState = async (overrideTenantId?: string) => {
    const authed = isFirebaseUserSignedIn();
    setSignedIn(authed);
    if (!authed) return;
    setLoading(true);
    try {
      const sess = await fetchCommerceSession();
      setSession(sess);
      const targetId =
        overrideTenantId ||
        sess.tenants.find((t) => t.id === selectedTenantId)?.id ||
        sess.tenants[0]?.id ||
        'hh-flagship';
      setSelectedTenantId(targetId);
      const targetTenant = sess.tenants.find((t) => t.id === targetId);
      setDomainInput(targetTenant?.customDomain || '');
      const ov = await fetchCommerceOverview(targetId);
      setOverview(ov);
    } catch (err) {
      dispatch({
        type: 'SET_TOAST',
        payload: err instanceof Error ? err.message : 'Unable to load CommerceOS ledger',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCommerceState();
  }, [state.account.uid]);

  const handleGoogleLogin = async () => {
    try {
      await signInWithGoogle();
      await loadCommerceState();
    } catch {
      // handled gracefully
    }
  };

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setLoading(true);
    try {
      const created = await createCommerceTenant({
        name: newName.trim(),
        customDomain: newDomain.trim() || undefined,
        licensingMode: newMode,
        planId: newPlan,
        defaultCurrency: newCurrency,
        defaultLocale: state.locale,
      });
      setNewName('');
      setNewDomain('');
      await loadCommerceState(created.tenant.id);
      dispatch({
        type: 'SET_TOAST',
        payload: bn
          ? `নতুন স্টোর "${created.tenant.name}" (${created.tenant.licensingMode}) তৈরি হয়েছে`
          : `Created tenant workspace "${created.tenant.name}"`,
      });
    } catch (err) {
      dispatch({
        type: 'SET_TOAST',
        payload: err instanceof Error ? err.message : 'Create tenant failed',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveCustomDomain = async () => {
    if (!selectedTenantId) return;
    setLoading(true);
    try {
      await updateTenantDomain(selectedTenantId, domainInput.trim());
      await loadCommerceState(selectedTenantId);
      dispatch({
        type: 'SET_TOAST',
        payload: bn ? 'কাস্টম ডোমেইন ও রাউটিং আপডেট হয়েছে' : 'Custom domain routing updated',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleResolvePublicStorefront = async () => {
    const activeRow = session?.tenants.find((t) => t.id === selectedTenantId);
    const host = domainInput.trim() || activeRow?.customDomain || 'shop.handsandhead.com';
    try {
      const res = await resolvePublicStorefront(host, activeRow?.slug);
      setResolvedPreview(
        `${res.tenant.name} (${res.tenant.licensingMode}) · ${res.tenant.defaultCurrency} · ${res.products.length} published SKUs`
      );
    } catch (err) {
      setResolvedPreview(err instanceof Error ? err.message : 'Not resolved');
    }
  };

  const handleSyncCatalogToLedger = async () => {
    setLoading(true);
    try {
      const sample = vault.products
        .filter((p) => !p.archived)
        .slice(0, 100)
        .map((p) => ({
          sku: p.sku,
          title: p.title,
          category: p.category,
          brandMark: p.brandMark,
          priceBdt: p.priceBdt,
          fobUsd: p.fobUsd,
          stock: p.stock,
          branchId: p.branchId,
        }));
      const res = await syncCatalogToSql(selectedTenantId, sample);
      dispatch({
        type: 'SET_TOAST',
        payload: bn
          ? `${res.syncedCount}টি SKU ব্রাঞ্চ ইনভেন্টরিতে সিঙ্ক হয়েছে`
          : `Synced ${res.syncedCount} catalog SKUs to branch inventory locks`,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleToggleGateway = async (
    category: 'payment' | 'courier',
    provider: string,
    currentEnabled: boolean,
    currentMode: string
  ) => {
    await updateGatewayConfig(selectedTenantId, provider, {
      category,
      enabled: !currentEnabled,
      mode: currentMode === 'live' ? 'live' : 'sandbox',
    });
    await loadCommerceState(selectedTenantId);
  };

  const handleSettleOrderWebhook = async (orderId: string, provider: 'sslcommerz' | 'bkash' | 'nagad' | 'stripe') => {
    await triggerSandboxPaymentWebhook(selectedTenantId, provider, orderId);
    await loadCommerceState(selectedTenantId);
    dispatch({
      type: 'SET_TOAST',
      payload: bn
        ? `ওয়েবহুক সেটেলমেন্ট সম্পন্ন — ডাবল-এন্ট্রি লেজার ব্যালেন্সড`
        : `Idempotent ${provider.toUpperCase()} webhook settled & balanced ledger`,
    });
  };

  const handleAddVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorName.trim() || !vendorEmail.trim()) return;
    await createMarketplaceVendor(selectedTenantId, {
      storeName: vendorName.trim(),
      email: vendorEmail.trim(),
      commissionPct: vendorCommission,
    });
    setVendorName('');
    setVendorEmail('');
    await loadCommerceState(selectedTenantId);
  };

  const handlePayoutVendor = async (vendorId: string, balanceMinor: number) => {
    if (balanceMinor <= 0) return;
    await executeMarketplacePayout(selectedTenantId, vendorId, balanceMinor);
    await loadCommerceState(selectedTenantId);
    dispatch({
      type: 'SET_TOAST',
      payload: bn ? 'ভেন্ডর পেআউট লেজারে যুক্ত হয়েছে' : 'Vendor payout settled to ledger',
    });
  };

  const activeTenantRow = session?.tenants.find((t) => t.id === selectedTenantId);

  return (
    <section className="rounded-xl bg-[#08080e] border border-white/[0.09] p-5 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
        <div>
          <div className="text-[11px] font-mono text-[#facc15]">
            {bn ? 'কমার্শিয়াল মাল্টি-টেন্যান্ট ও লেজার কোর' : 'COMMERCEOS PRODUCTION INFRASTRUCTURE'}
          </div>
          <h2 className="text-lg font-bold text-white mt-0.5 flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#e11d48]" />
            <span>
              {bn
                ? 'SaaS, হোয়াইট-লেবেল, এন্টারপ্রাইজ, মার্কেটপ্লেস ও রিয়েল পেমেন্ট-কুরিয়ার হাব'
                : 'Multi-Tenant Licensing, Payment Gateways, Couriers & Double-Entry Ledger'}
            </span>
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!signedIn ? (
            <button
              type="button"
              onClick={handleGoogleLogin}
              className="h-9 px-3.5 rounded-md bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold cursor-pointer"
            >
              {bn ? 'Google দিয়ে লাইভ সেশন খুলুন' : 'Sign in with Google for Live Control'}
            </button>
          ) : (
            <>
              <select
                value={selectedTenantId}
                onChange={(e) => void loadCommerceState(e.target.value)}
                className="h-9 px-3 rounded-md bg-[#06060b] border border-white/15 text-xs font-mono text-white outline-none"
              >
                {(session?.tenants || []).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.licensingMode})
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={loading}
                onClick={() => void loadCommerceState(selectedTenantId)}
                className="h-9 px-3 rounded-md bg-[#06060b] border border-white/15 text-xs font-mono text-zinc-300 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>{bn ? 'সিঙ্ক' : 'Sync'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['tenants', Building2, bn ? 'মাল্টি-টেন্যান্ট ও লাইসেন্সিং (৪ মোড)' : 'Tenants & 4 Commercial Modes'],
            ['gateways', Wallet, bn ? 'পেমেন্ট (bKash/Nagad/SSL/Stripe) ও কুরিয়ার' : 'Payments & BD/Global Couriers'],
            ['ledger', Scale, bn ? 'ACID অর্ডার ও ডাবল-এন্ট্রি লেজার' : 'ACID Orders & Double-Entry Ledger'],
            ['marketplace', Users, bn ? 'মার্কেটপ্লেস ভেন্ডর ও পেআউট' : 'Marketplace Vendors & Payouts'],
            ['sync', Activity, bn ? '৩-স্তর রিয়েল-টাইম সিঙ্ক ও আউটবক্স' : '3-Tier Sync Hub & Outbox'],
          ] as const
        ).map(([id, Icon, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3 py-2 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border ${
              tab === id
                ? 'bg-[#e11d48] border-[#e11d48] text-white'
                : 'bg-[#06060b] border-white/[0.09] text-zinc-300 hover:text-white'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Tab 1: Multi-Tenant & 4 Commercial Modes */}
      {tab === 'tenants' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(Object.keys(LICENSING_LABELS) as LicensingMode[]).map((mode) => {
                const info = LICENSING_LABELS[mode];
                const isSelected = newMode === mode;
                const isActive = activeTenantRow?.licensingMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setNewMode(mode)}
                    className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#110a0f] border-[#e11d48]'
                        : 'bg-[#06060b] border-white/[0.09] hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-white">
                      <span>{bn ? info.bn : info.en}</span>
                      {isActive && (
                        <span className="text-[10px] font-mono text-[#10b981]">ACTIVE</span>
                      )}
                    </div>
                    <div className="text-[11px] text-zinc-400 mt-1">
                      {bn ? info.descBn : info.descEn}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Domain Mapping & Storefront Resolution */}
            {signedIn && (
              <div className="p-4 rounded-lg bg-[#06060b] border border-white/[0.09] space-y-2.5">
                <div className="text-xs font-bold text-white flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#facc15]" />
                  <span>
                    {bn
                      ? `কাস্টম ডোমেইন ও লাইভ স্টোরফ্রন্ট রেজোলিউশন (${activeTenantRow?.name || activeTenant.name})`
                      : `Custom Domain & Storefront Routing (${activeTenantRow?.name || activeTenant.name})`}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={domainInput}
                    onChange={(e) => setDomainInput(e.target.value)}
                    placeholder="shop.yourdomain.com"
                    className="flex-1 min-w-[200px] h-9 px-3 rounded bg-[#08080e] border border-white/15 text-xs font-mono text-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSaveCustomDomain}
                    className="h-9 px-3 rounded bg-[#facc15] text-[#050507] text-xs font-bold cursor-pointer"
                  >
                    {bn ? 'ডোমেইন সেভ' : 'Bind Domain'}
                  </button>
                  <button
                    type="button"
                    onClick={handleResolvePublicStorefront}
                    className="h-9 px-3 rounded bg-[#0d0d16] border border-white/15 text-xs font-semibold text-zinc-200 cursor-pointer"
                  >
                    {bn ? 'পাবলিক API টেস্ট' : 'Test Public Resolve'}
                  </button>
                </div>
                {resolvedPreview && (
                  <div className="text-[11px] font-mono text-[#10b981]">{resolvedPreview}</div>
                )}
              </div>
            )}
          </div>

          {/* Provision New Isolated Tenant */}
          <form
            onSubmit={handleCreateTenant}
            className="lg:col-span-5 p-4 rounded-lg bg-[#06060b] border border-white/[0.09] space-y-3"
          >
            <div className="text-xs font-bold text-white flex items-center gap-2">
              <Store className="w-4 h-4 text-[#e11d48]" />
              <span>
                {bn ? 'নতুন আইসোলেটেড স্টোর / লাইসেন্স তৈরি' : 'Provision New Store / License'}
              </span>
            </div>

            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={bn ? 'স্টোর বা এজেন্সির নাম *' : 'Store or agency name *'}
              className="w-full h-9 px-3 rounded bg-[#08080e] border border-white/15 text-xs text-white outline-none"
            />
            <input
              type="text"
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              placeholder="brand.customdomain.com"
              className="w-full h-9 px-3 rounded bg-[#08080e] border border-white/15 text-xs font-mono text-white outline-none"
            />
            <div className="grid grid-cols-2 gap-2 text-xs">
              <select
                value={newPlan}
                onChange={(e) => setNewPlan(e.target.value as 'starter' | 'growth' | 'pro_swarm')}
                className="h-9 px-2.5 rounded bg-[#08080e] border border-white/15 text-white outline-none"
              >
                <option value="starter">Starter (৳1,490/mo)</option>
                <option value="growth">Growth (৳3,990/mo)</option>
                <option value="pro_swarm">Pro Swarm (৳8,990/mo)</option>
              </select>
              <select
                value={newCurrency}
                onChange={(e) => setNewCurrency(e.target.value)}
                className="h-9 px-2.5 rounded bg-[#08080e] border border-white/15 font-mono text-white outline-none"
              >
                <option value="BDT">BDT (৳)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="JPY">JPY (¥)</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={!signedIn || loading}
              className="w-full h-9 rounded-md bg-[#e11d48] hover:bg-[#be123c] disabled:opacity-40 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{bn ? 'নতুন টেন্যান্ট প্রোভিশন করুন' : 'Create Isolated Workspace'}</span>
            </button>
          </form>
        </div>
      )}

      {/* Tab 2: Payment Gateways & BD/Global Couriers */}
      {tab === 'gateways' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Payments */}
          <div className="p-4 rounded-lg bg-[#06060b] border border-white/[0.09] space-y-3">
            <div className="text-xs font-bold text-white flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#facc15]" />
              <span>{bn ? 'বাংলাদেশ MFS ও গ্লোবাল কার্ড গেটওয়ে' : 'Payment Rails (BD & Global)'}</span>
            </div>
            <div className="divide-y divide-white/[0.07]">
              {(
                [
                  ['sslcommerz', 'SSLCommerz (BD Cards & MFS)', session?.gatewayReadiness.sslcommerz],
                  ['bkash', 'bKash Tokenized Checkout', session?.gatewayReadiness.bkash],
                  ['nagad', 'Nagad Digital Wallet', session?.gatewayReadiness.nagad],
                  ['stripe', 'Stripe Global Cards + HMAC', session?.gatewayReadiness.stripe],
                ] as const
              ).map(([provider, title, serverReady]) => {
                const cfg = overview?.gatewayConfigs.find((g) => g.provider === provider);
                const enabled = cfg ? cfg.enabled : true;
                return (
                  <div key={provider} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-semibold text-white">{title}</div>
                      <div className="text-[11px] font-mono text-zinc-400">
                        {serverReady ? (
                          <span className="text-[#10b981]">LIVE ENV READY</span>
                        ) : (
                          <span>SANDBOX ADAPTER ACTIVE</span>
                        )}
                      </div>
                    </div>
                    {signedIn && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleToggleGateway('payment', provider, enabled, serverReady ? 'live' : 'sandbox')
                        }
                        className={`h-7 px-3 rounded text-[11px] font-bold cursor-pointer border ${
                          enabled
                            ? 'bg-[#10b981]/15 border-[#10b981]/50 text-[#10b981]'
                            : 'bg-[#08080e] border-white/15 text-zinc-400'
                        }`}
                      >
                        {enabled ? (bn ? 'সক্রিয়' : 'Enabled') : bn ? 'নিষ্ক্রিয়' : 'Disabled'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Couriers */}
          <div className="p-4 rounded-lg bg-[#06060b] border border-white/[0.09] space-y-3">
            <div className="text-xs font-bold text-white flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#10b981]" />
              <span>{bn ? 'দেশীয় ও গ্লোবাল কুরিয়ার API' : 'BD & Global Courier APIs'}</span>
            </div>
            <div className="divide-y divide-white/[0.07]">
              {(
                [
                  ['steadfast', 'Steadfast Courier (BD COD)', session?.gatewayReadiness.steadfast],
                  ['pathao', 'Pathao Courier (BD Express)', session?.gatewayReadiness.pathao],
                  ['redx', 'RedX Parcel (BD Nationwide)', session?.gatewayReadiness.redx],
                  ['dhl', 'DHL Express (Global + Customs HS)', session?.gatewayReadiness.dhl],
                  ['fedex', 'FedEx International Priority', session?.gatewayReadiness.fedex],
                ] as const
              ).map(([provider, title, serverReady]) => {
                const cfg = overview?.gatewayConfigs.find((g) => g.provider === provider);
                const enabled = cfg ? cfg.enabled : true;
                return (
                  <div key={provider} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-semibold text-white">{title}</div>
                      <div className="text-[11px] font-mono text-zinc-400">
                        {serverReady ? (
                          <span className="text-[#10b981]">LIVE KEY READY</span>
                        ) : (
                          <span>SANDBOX RATE & TRACKING</span>
                        )}
                      </div>
                    </div>
                    {signedIn && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleToggleGateway('courier', provider, enabled, serverReady ? 'live' : 'sandbox')
                        }
                        className={`h-7 px-3 rounded text-[11px] font-bold cursor-pointer border ${
                          enabled
                            ? 'bg-[#10b981]/15 border-[#10b981]/50 text-[#10b981]'
                            : 'bg-[#08080e] border-white/15 text-zinc-400'
                        }`}
                      >
                        {enabled ? (bn ? 'সক্রিয়' : 'Enabled') : bn ? 'নিষ্ক্রিয়' : 'Disabled'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: ACID Orders, Stock Locks & Double-Entry Ledger */}
      {tab === 'ledger' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-[#06060b] border border-white/[0.09]">
            <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums">
              <div>
                <span className="text-zinc-400">DEBIT:</span>{' '}
                <span className="text-white font-bold">
                  ৳{(overview?.ledgerTotals.debitMinor || 0).toLocaleString()}
                </span>
              </div>
              <div>
                <span className="text-zinc-400">CREDIT:</span>{' '}
                <span className="text-white font-bold">
                  ৳{(overview?.ledgerTotals.creditMinor || 0).toLocaleString()}
                </span>
              </div>
              <div
                className={
                  overview?.ledgerTotals.balanced !== false ? 'text-[#10b981]' : 'text-[#e11d48]'
                }
              >
                <ShieldCheck className="w-3.5 h-3.5 inline mr-1" />
                {overview?.ledgerTotals.balanced !== false ? 'BALANCED LEDGER (ΣD = ΣC)' : 'OUT OF BALANCE'}
              </div>
            </div>

            {signedIn && (
              <button
                type="button"
                disabled={loading}
                onClick={handleSyncCatalogToLedger}
                className="h-8 px-3 rounded bg-[#facc15] text-[#050507] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Database className="w-3.5 h-3.5" />
                <span>{bn ? 'ক্যাটালগ স্টক লক সিঙ্ক' : 'Sync Catalog to Stock Locks'}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* ACID Orders */}
            <div className="p-4 rounded-lg bg-[#06060b] border border-white/[0.09] space-y-2.5">
              <div className="text-xs font-bold text-white">
                {bn
                  ? `ট্রানজেকশনাল অর্ডার (${overview?.orders.length || 0})`
                  : `Transactional Orders (${overview?.orders.length || 0})`}
              </div>
              <div className="divide-y divide-white/[0.06] max-h-72 overflow-y-auto">
                {(overview?.orders || []).map((ord) => (
                  <div
                    key={ord.id}
                    className="py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-mono font-bold text-white">
                        {ord.orderNumber} · {ord.channel.toUpperCase()}
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate">
                        {ord.customerName} · {ord.paymentMethod.toUpperCase()} ({ord.paymentStatus})
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-bold text-[#facc15] tabular-nums">
                        ৳{ord.totalMinor.toLocaleString()}
                      </span>
                      {ord.paymentStatus !== 'settled' && (
                        <button
                          type="button"
                          onClick={() => void handleSettleOrderWebhook(ord.id, 'bkash')}
                          className="h-7 px-2 rounded bg-[#10b981] text-[#050507] text-[10px] font-bold cursor-pointer"
                        >
                          {bn ? 'সেটেল' : 'Settle Webhook'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {(!overview || overview.orders.length === 0) && (
                  <div className="py-6 text-center text-xs text-zinc-500">
                    {bn ? 'এখনো কোনো ট্রানজেকশনাল অর্ডার নেই' : 'No transactional orders yet.'}
                  </div>
                )}
              </div>
            </div>

            {/* Journal Ledger Lines */}
            <div className="p-4 rounded-lg bg-[#06060b] border border-white/[0.09] space-y-2.5">
              <div className="text-xs font-bold text-white">
                {bn
                  ? `ডাবল-এন্ট্রি জার্নাল (${overview?.ledgerEntries.length || 0})`
                  : `Double-Entry Journal Lines (${overview?.ledgerEntries.length || 0})`}
              </div>
              <div className="divide-y divide-white/[0.06] max-h-72 overflow-y-auto font-mono text-[11px]">
                {(overview?.ledgerEntries || []).map((row) => (
                  <div key={row.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-zinc-200 truncate">{row.memo || row.referenceType}</div>
                      <div className="text-[10px] text-zinc-500">{row.referenceId}</div>
                    </div>
                    <div className="text-right tabular-nums shrink-0">
                      {row.debitMinor > 0 && (
                        <span className="text-[#10b981]">
                          DR ৳{row.debitMinor.toLocaleString()}
                        </span>
                      )}
                      {row.creditMinor > 0 && (
                        <span className="text-[#facc15]">
                          CR ৳{row.creditMinor.toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
                {(!overview || overview.ledgerEntries.length === 0) && (
                  <div className="py-6 text-center text-xs text-zinc-500 font-sans">
                    {bn ? 'লেজার এন্ট্রি তৈরি হয়নি' : 'No journal entries recorded yet.'}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Multi-Vendor Marketplace & Payouts */}
      {tab === 'marketplace' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form
            onSubmit={handleAddVendor}
            className="lg:col-span-5 p-4 rounded-lg bg-[#06060b] border border-white/[0.09] space-y-3"
          >
            <div className="text-xs font-bold text-white flex items-center gap-2">
              <Server className="w-4 h-4 text-[#e11d48]" />
              <span>{bn ? 'নতুন মার্কেটপ্লেস ভেন্ডর যোগ করুন' : 'Onboard Marketplace Vendor'}</span>
            </div>
            <input
              type="text"
              required
              value={vendorName}
              onChange={(e) => setVendorName(e.target.value)}
              placeholder={bn ? 'ভেন্ডর স্টোরের নাম *' : 'Vendor store name *'}
              className="w-full h-9 px-3 rounded bg-[#08080e] border border-white/15 text-xs text-white outline-none"
            />
            <input
              type="email"
              required
              value={vendorEmail}
              onChange={(e) => setVendorEmail(e.target.value)}
              placeholder="vendor@brand.com"
              className="w-full h-9 px-3 rounded bg-[#08080e] border border-white/15 text-xs font-mono text-white outline-none"
            />
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-400">
                {bn ? 'প্ল্যাটফর্ম কমিশন (%)' : 'Platform Commission (%)'}
              </span>
              <input
                type="number"
                min={0}
                max={80}
                value={vendorCommission}
                onChange={(e) => setVendorCommission(Number(e.target.value))}
                className="w-24 h-8 px-2.5 rounded bg-[#08080e] border border-white/15 font-mono text-right text-white outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={!signedIn}
              className="w-full h-9 rounded-md bg-[#e11d48] hover:bg-[#be123c] disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
            >
              {bn ? 'ভেন্ডর অ্যাক্টিভ করুন' : 'Activate Vendor Portal'}
            </button>
          </form>

          <div className="lg:col-span-7 p-4 rounded-lg bg-[#06060b] border border-white/[0.09] space-y-2.5">
            <div className="text-xs font-bold text-white">
              {bn
                ? `ভেন্ডর পেআউট ও ব্যালেন্স (${overview?.vendors.length || 0})`
                : `Vendor Commission Balances & Payouts (${overview?.vendors.length || 0})`}
            </div>
            <div className="divide-y divide-white/[0.06]">
              {(overview?.vendors || []).map((v) => (
                <div key={v.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold text-white flex items-center gap-2">
                      <span>{v.storeName}</span>
                      <span className="text-[10px] font-mono text-zinc-400">
                        {v.commissionPct}% fee
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-zinc-400">{v.email}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[#10b981] tabular-nums">
                      ৳{v.balanceMinor.toLocaleString()}
                    </span>
                    <button
                      type="button"
                      disabled={v.balanceMinor <= 0}
                      onClick={() => void handlePayoutVendor(v.id, v.balanceMinor)}
                      className="h-7 px-2.5 rounded bg-[#facc15] disabled:opacity-40 text-[#050507] text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Check className="w-3 h-3" />
                      <span>{bn ? 'পেআউট' : 'Payout'}</span>
                    </button>
                  </div>
                </div>
              ))}
              {(!overview || overview.vendors.length === 0) && (
                <div className="py-6 text-center text-xs text-zinc-500">
                  {bn ? 'এখনো কোনো ভেন্ডর যুক্ত হয়নি' : 'No marketplace vendors onboarded yet.'}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 5: Real-Time 3-Tier Sync Hub & Outbox */}
      {tab === 'sync' && (
        <SyncHubControlTab tenantId={selectedTenantId} signedIn={signedIn} />
      )}
    </section>
  );
};
