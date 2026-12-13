import React, { useState } from 'react';
import {
  Building2,
  Check,
  CreditCard,
  Globe2,
  Lock,
  LogOut,
  Plus,
  ShieldCheck,
  Store,
  X,
} from 'lucide-react';
import { SAAS_PLANS } from '../../data/seedPlatform';
import { OWNER_EMAIL, useCmsGateway } from '../../engine/cmsSyncGateway';
import {
  evaluateFeatureGate,
  signInWithGooglePopup,
  signOutFirebaseUser,
} from '../../services/tenantAuthSync';
import { useBuilderStore } from '../../store/builderStore';
import { BranchId } from '../../types/builder';
import { SaaSPlanId } from '../../types/platform';

const BRANCH_OPTIONS: { id: BranchId; label: string; labelBn: string }[] = [
  { id: 'ALL', label: 'All Branches · Global', labelBn: 'সব শাখা · গ্লোবাল' },
  { id: 'BD_D2C', label: 'Bangladesh D2C Vault (৳ BDT)', labelBn: 'বাংলাদেশ D2C ভল্ট (৳ BDT)' },
  { id: 'EU_WHOLESALE', label: 'EU Wholesale (€ EUR)', labelBn: 'ইউরোপ হোলসেল (€ EUR)' },
  { id: 'JP_EXPORT', label: 'Japan Export (¥ JPY)', labelBn: 'জাপান এক্সপোর্ট (¥ JPY)' },
];

export const GoogleAuthModal: React.FC = () => {
  const { state, dispatch, activeTenant, activePlan } = useBuilderStore();
  const cms = useCmsGateway();
  const bn = state.locale === 'bn';

  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [showCreateStore, setShowCreateStore] = useState(false);
  const [newStoreName, setNewStoreName] = useState('');
  const [newStoreDomain, setNewStoreDomain] = useState('');
  const [newStoreBranch, setNewStoreBranch] = useState<BranchId>('BD_D2C');
  const [newStorePlan, setNewStorePlan] = useState<SaaSPlanId>('starter');

  const [customEmail, setCustomEmail] = useState('');
  const [customName, setCustomName] = useState('');

  if (!state.authModalOpen) return null;

  const storeGate = evaluateFeatureGate({
    planId: activePlan.id,
    gate: 'multi_store',
    currentTenantsCount: state.tenants.length,
  });

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const account = await signInWithGooglePopup();
      dispatch({ type: 'SIGN_IN_ACCOUNT', payload: account });
    } catch (err: any) {
      const code = err?.code || '';
      const msg =
        code === 'auth/popup-closed-by-user'
          ? bn
            ? 'Google সাইন-ইন পপআপ বন্ধ করা হয়েছে।'
            : 'Google sign-in popup was closed.'
          : code === 'auth/unauthorized-domain' || code === 'auth/operation-not-allowed'
            ? bn
              ? 'এই ডোমেইনে Firebase Google OAuth অনুমোদিত নয়; নিচে ওয়ার্কস্পেস প্রোফাইল ব্যবহার করুন।'
              : 'Domain not authorized in Firebase Google OAuth; use Workspace Profile below.'
            : err?.message || (bn ? 'Google সাইন-ইন সম্পন্ন হয়নি।' : 'Google Sign-In failed.');
      setAuthError(msg);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutFirebaseUser().catch(() => {});
    dispatch({ type: 'SIGN_OUT_TO_WORKSPACE' });
  };

  const handleWorkspaceSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    const email = customEmail.trim() || 'atelier@handsandhead.com';
    const name = customName.trim() || email.split('@')[0];
    const parts = name.split(/\s+/);
    const initials =
      parts.length >= 2
        ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
        : name.slice(0, 2).toUpperCase();

    dispatch({
      type: 'SIGN_IN_ACCOUNT',
      payload: {
        uid: `ws-${Date.now().toString(36)}`,
        email,
        displayName: name,
        initials,
        provider: 'workspace',
        signedInAt: new Date().toISOString(),
      },
    });
    setCustomEmail('');
    setCustomName('');
  };

  const handleCreateTenant = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStoreName.trim()) return;
    if (!storeGate.allowed) {
      dispatch({
        type: 'SET_BILLING_MODAL',
        payload: { open: true, planId: storeGate.requiredPlan },
      });
      return;
    }
    dispatch({
      type: 'CREATE_TENANT',
      payload: {
        name: newStoreName.trim(),
        domain: newStoreDomain.trim() || undefined,
        branchId: newStoreBranch,
        planId: newStorePlan,
      },
    });
    setNewStoreName('');
    setNewStoreDomain('');
    setShowCreateStore(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      onClick={() => dispatch({ type: 'SET_AUTH_MODAL_OPEN', payload: false })}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#09090e] border border-white/15 rounded-xl overflow-hidden shadow-2xl text-white flex flex-col max-h-[88vh]"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 bg-[#050507] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {state.account.photoUrl ? (
              <img
                src={state.account.photoUrl}
                alt={state.account.displayName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-md object-cover border border-white/15"
              />
            ) : (
              <span className="w-8 h-8 rounded-md bg-[#e11d48] text-white font-mono text-xs font-black flex items-center justify-center">
                {state.account.initials}
              </span>
            )}
            <div>
              <div className="text-sm font-bold text-white flex items-center gap-2">
                <span>{state.account.displayName}</span>
                <span className="text-[10px] font-mono text-[#facc15]">
                  {activePlan.name} · ৳{activePlan.priceBdt.toLocaleString()}
                </span>
              </div>
              <div className="text-[11px] font-mono text-zinc-400">
                {state.account.email} · UID {state.account.uid.slice(0, 12)}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_AUTH_MODAL_OPEN', payload: false })}
            title={bn ? 'বন্ধ করুন' : 'Close'}
            aria-label="Close Account Modal"
            className="w-8 h-8 rounded-md bg-[#101018] border border-white/10 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* Google Auth Bar */}
          <div className="p-4 rounded-lg bg-[#050507] border border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#10b981]" />
                  <span>{bn ? 'Google সাইন-ইন ও ক্লাউড Firestore সিঙ্ক' : 'Google Sign-In & Cloud Firestore Sync'}</span>
                </div>
                <div className="text-[11px] font-mono text-zinc-400 mt-0.5">
                  {state.tenants.length} {bn ? 'টি স্টোর যুক্ত' : 'stores'} · {activeTenant.domain} ·{' '}
                  {cms.syncState === 'synced' ? 'SYNCED' : cms.syncState === 'syncing' ? 'SYNCING' : 'LOCAL'} ·{' '}
                  {(cms.userEmail?.toLowerCase() === OWNER_EMAIL ? 'OWNER' : cms.role || 'LOCAL').toUpperCase()}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    dispatch({ type: 'SET_AUTH_MODAL_OPEN', payload: false });
                    dispatch({ type: 'SET_NAV', payload: { nav: 'Settings' } });
                  }}
                  className="h-8 px-2.5 rounded-md bg-[#101018] border border-white/10 text-xs font-mono text-zinc-300 hover:text-white cursor-pointer"
                >
                  {bn ? 'টিম রোল' : 'Team Roles'}
                </button>
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={authBusy}
                  className="h-8 px-3.5 rounded-md bg-white hover:bg-zinc-200 text-[#050507] text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Globe2 className="w-3.5 h-3.5 text-[#e11d48]" />
                  <span>{authBusy ? (bn ? 'সংযুক্ত হচ্ছে...' : 'Connecting...') : bn ? 'Google দিয়ে চালিয়ে যান' : 'Continue with Google'}</span>
                </button>

                {state.account.uid !== 'usr-rakib-himon-01' && (
                  <button
                    type="button"
                    onClick={handleSignOut}
                    title={bn ? 'সাইন আউট' : 'Sign Out'}
                    className="h-8 px-2.5 rounded-md bg-[#101018] border border-white/10 text-xs font-mono text-zinc-300 hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{bn ? 'সাইন আউট' : 'Sign Out'}</span>
                  </button>
                )}
              </div>
            </div>

            {authError && (
              <div className="p-2.5 rounded bg-[#e11d48]/10 border border-[#e11d48]/40 text-[11px] font-mono text-[#fca5a5]">
                {authError}
              </div>
            )}

            {/* Quick Workspace Account Switch Form */}
            <form onSubmit={handleWorkspaceSignIn} className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder={bn ? 'মার্চেন্ট নাম (ঐচ্ছিক)' : 'Merchant name'}
                className="h-8 px-2.5 rounded bg-[#09090e] border border-white/10 text-xs text-white placeholder:text-zinc-500 outline-none"
              />
              <input
                type="email"
                value={customEmail}
                onChange={(e) => setCustomEmail(e.target.value)}
                placeholder="operator@brand.com"
                className="h-8 px-2.5 rounded bg-[#09090e] border border-white/10 text-xs text-white placeholder:text-zinc-500 outline-none font-mono"
              />
              <button
                type="submit"
                className="h-8 px-3 rounded bg-[#101018] hover:bg-[#181824] border border-white/15 text-xs font-semibold text-zinc-200 cursor-pointer"
              >
                {bn ? 'প্রোফাইল স্যুইচ' : 'Switch Operator'}
              </button>
            </form>
          </div>

          {/* Multi-Store Tenant Switcher */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                {bn ? 'সংযুক্ত স্টোর সমূহ' : 'ISOLATED STORE TENANTS'} · LIMIT {activePlan.limits.storesLabel.toUpperCase()}
              </div>
              {storeGate.allowed ? (
                <button
                  type="button"
                  onClick={() => setShowCreateStore((v) => !v)}
                  className="h-7 px-2.5 rounded bg-[#facc15] hover:bg-[#eab308] text-[#050507] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{bn ? 'নতুন স্টোর তৈরি' : 'Create Store'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    dispatch({ type: 'SET_AUTH_MODAL_OPEN', payload: false });
                    dispatch({
                      type: 'SET_BILLING_MODAL',
                      payload: { open: true, planId: storeGate.requiredPlan },
                    });
                  }}
                  className="h-7 px-2.5 rounded bg-[#e11d48] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Lock className="w-3 h-3" />
                  <span>{bn ? 'স্টোর সীমা আপগ্রেড' : 'Upgrade Store Limit'}</span>
                </button>
              )}
            </div>

            {showCreateStore && (
              <form
                onSubmit={handleCreateTenant}
                className="p-3.5 rounded-lg bg-[#050507] border border-[#facc15]/40 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={newStoreName}
                    onChange={(e) => setNewStoreName(e.target.value)}
                    placeholder={bn ? 'স্টোরের নাম (যেমন: Dhaka Atelier)' : 'Store name (e.g. Dhaka Atelier)'}
                    className="h-9 px-3 rounded bg-[#09090e] border border-white/15 text-xs text-white outline-none"
                  />
                  <input
                    type="text"
                    value={newStoreDomain}
                    onChange={(e) => setNewStoreDomain(e.target.value)}
                    placeholder="custom.handsandhead.com (optional)"
                    className="h-9 px-3 rounded bg-[#09090e] border border-white/15 text-xs font-mono text-white outline-none"
                  />
                  <select
                    value={newStoreBranch}
                    onChange={(e) => setNewStoreBranch(e.target.value as BranchId)}
                    className="h-9 px-2.5 rounded bg-[#09090e] border border-white/15 text-xs text-white outline-none"
                  >
                    {BRANCH_OPTIONS.map((b) => (
                      <option key={b.id} value={b.id}>
                        {bn ? b.labelBn : b.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={newStorePlan}
                    onChange={(e) => setNewStorePlan(e.target.value as SaaSPlanId)}
                    className="h-9 px-2.5 rounded bg-[#09090e] border border-white/15 text-xs text-white outline-none font-mono"
                  >
                    {SAAS_PLANS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (৳{p.priceBdt})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateStore(false)}
                    className="h-8 px-3 rounded bg-[#101018] border border-white/10 text-xs text-zinc-300 cursor-pointer"
                  >
                    {bn ? 'বাতিল' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    className="h-8 px-3.5 rounded bg-[#e11d48] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Store className="w-3.5 h-3.5" />
                    <span>{bn ? 'স্টোর চালু করুন' : 'Launch Store'}</span>
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {state.tenants.map((tenant) => {
                const isActive = tenant.id === activeTenant.id;
                const plan = SAAS_PLANS.find((p) => p.id === tenant.planId) || SAAS_PLANS[0];
                return (
                  <div
                    key={tenant.id}
                    onClick={() => {
                      dispatch({ type: 'SWITCH_TENANT', payload: tenant.id });
                      dispatch({ type: 'SET_AUTH_MODAL_OPEN', payload: false });
                    }}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                      isActive
                        ? 'bg-[#101018] border-[#e11d48]'
                        : 'bg-[#050507] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
                        <span className="text-xs font-bold text-white truncate">{tenant.name}</span>
                      </div>
                      <div className="text-[11px] font-mono text-zinc-400 truncate mt-1">
                        {tenant.domain} · {tenant.currency}
                      </div>
                      <div className="text-[10px] font-mono text-[#10b981] mt-1 flex items-center gap-1.5">
                        <span>{plan.name} · ৳{plan.priceBdt.toLocaleString()}/mo</span>
                        {tenant.expiresAt && <span className="text-zinc-500">· EXP {tenant.expiresAt}</span>}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      {isActive && <Check className="w-4 h-4 text-[#e11d48]" />}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          dispatch({ type: 'SWITCH_TENANT', payload: tenant.id });
                          dispatch({ type: 'SET_AUTH_MODAL_OPEN', payload: false });
                          dispatch({
                            type: 'SET_BILLING_MODAL',
                            payload: { open: true, planId: tenant.planId },
                          });
                        }}
                        title="Manage subscription plan"
                        aria-label="Manage subscription"
                        className="p-1 rounded bg-[#101018] border border-white/10 text-zinc-400 hover:text-[#facc15] cursor-pointer"
                      >
                        <CreditCard className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
