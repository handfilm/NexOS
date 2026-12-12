import React, { useEffect, useState } from 'react';
import { Check, CreditCard, Receipt, ShieldCheck, Sparkles, Wallet, X } from 'lucide-react';
import { SAAS_PLANS } from '../../data/seedPlatform';
import { useBuilderStore } from '../../store/builderStore';
import { PaymentGateway, SaaSPlanId } from '../../types/platform';

const NAGAD_MERCHANT_NUMBER = '01788-420109';

interface BillingCheckoutProps {
  selectedPlanId: SaaSPlanId;
  onSelectPlan: (id: SaaSPlanId) => void;
  onComplete?: () => void;
}

const GatewayCheckoutWidget: React.FC<BillingCheckoutProps> = ({
  selectedPlanId,
  onSelectPlan,
  onComplete,
}) => {
  const { state, dispatch, activeTenant, activePlan } = useBuilderStore();
  const bn = state.locale === 'bn';

  const plan = SAAS_PLANS.find((p) => p.id === selectedPlanId) || SAAS_PLANS[1];
  const [gateway, setGateway] = useState<PaymentGateway>('nagad');
  const [nagadSender, setNagadSender] = useState('01711-009482');
  const [nagadTrxId, setNagadTrxId] = useState('');
  const [paypalEmail, setPaypalEmail] = useState(state.account.email);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (gateway === 'nagad') {
      const cleanPhone = nagadSender.replace(/[^0-9]/g, '');
      const cleanTrx = nagadTrxId.trim().toUpperCase();
      if (cleanPhone.length < 11) {
        setFormError(
          bn ? 'সঠিক ১১ ডিজিটের নগদ নম্বর লিখুন।' : 'Enter a valid 11-digit Nagad mobile number.'
        );
        return;
      }
      if (cleanTrx.length < 6) {
        setFormError(
          bn
            ? 'নগদ ট্রানজেকশন আইডি (TrxID) অন্তত ৬ অক্ষরের হতে হবে।'
            : 'Nagad TrxID must be at least 6 characters.'
        );
        return;
      }
      dispatch({
        type: 'COMPLETE_PLAN_CHECKOUT',
        payload: {
          planId: plan.id,
          gateway: 'nagad',
          trxId: cleanTrx,
          payerAccount: nagadSender.trim(),
        },
      });
      setNagadTrxId('');
      onComplete?.();
      return;
    }

    if (!paypalEmail.includes('@')) {
      setFormError(bn ? 'সঠিক PayPal ইমেইল দিন।' : 'Enter a valid PayPal account email.');
      return;
    }
    const paypalRef = `PAYID-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
    dispatch({
      type: 'COMPLETE_PLAN_CHECKOUT',
      payload: {
        planId: plan.id,
        gateway: 'paypal',
        trxId: paypalRef,
        payerAccount: paypalEmail.trim(),
      },
    });
    onComplete?.();
  };

  return (
    <div className="space-y-4">
      {/* Plan Picker Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {SAAS_PLANS.map((tier) => {
          const isCurrent = activePlan.id === tier.id;
          const isSelected = plan.id === tier.id;
          return (
            <div
              key={tier.id}
              onClick={() => onSelectPlan(tier.id)}
              className={`rounded-lg border p-4 cursor-pointer transition-colors flex flex-col justify-between ${
                isSelected
                  ? 'bg-[#101018] border-[#e11d48]'
                  : 'bg-[#09090e] border-white/10 hover:border-white/25'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono text-[#facc15] tracking-wider">
                    {tier.code} · {bn ? tier.nameBn : tier.name}
                  </span>
                  {tier.badge && (
                    <span className="text-[10px] font-mono font-bold text-[#10b981]">
                      {tier.badge}
                    </span>
                  )}
                </div>

                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-black text-white tabular-nums">
                      ৳{tier.priceBdt.toLocaleString()}
                    </span>
                    <span className="text-xs font-mono text-zinc-400">
                      /mo (${tier.priceUsd.toFixed(2)})
                    </span>
                  </div>
                  <div className="text-xs text-zinc-400 mt-1">
                    {bn ? tier.audienceBn : tier.audienceEn}
                  </div>
                </div>

                <div className="pt-2 border-t border-white/10 grid grid-cols-2 gap-1.5 text-[11px] font-mono text-zinc-300">
                  <span>{tier.limits.storesLabel}</span>
                  <span>{tier.limits.sectionsLabel}</span>
                  <span>{tier.limits.swarmModeLabel}</span>
                  <span>{tier.limits.syncLabel}</span>
                </div>

                <ul className="space-y-1.5 pt-2 border-t border-white/10">
                  {(bn ? tier.featuresBn : tier.featuresEn).map((feat) => (
                    <li key={feat} className="text-xs text-zinc-300 flex items-start gap-1.5">
                      <Check className="w-3.5 h-3.5 text-[#10b981] shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs font-bold">
                <span className={isCurrent ? 'text-[#10b981]' : 'text-zinc-400'}>
                  {isCurrent ? (bn ? 'বর্তমান প্ল্যান' : 'ACTIVE PLAN') : bn ? 'নির্বাচন করুন' : 'Select tier'}
                </span>
                <span className={isSelected ? 'text-[#e11d48]' : 'text-zinc-500'}>
                  {isSelected ? 'SELECTED' : 'SELECT'}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Dual Gateway Payment Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-lg bg-[#050507] border border-white/15 p-4 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-white flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#facc15]" />
              <span>
                {bn ? 'চেকআউট:' : 'Checkout:'} {activeTenant.name} → {bn ? plan.nameBn : plan.name}
              </span>
            </div>
            <div className="text-[11px] font-mono text-zinc-400 mt-0.5">
              ৳{plan.priceBdt.toLocaleString()} BDT · ${plan.priceUsd.toFixed(2)} USD
            </div>
          </div>

          <div className="inline-flex p-0.5 rounded-md bg-[#09090e] border border-white/10">
            <button
              type="button"
              onClick={() => {
                setGateway('nagad');
                setFormError(null);
              }}
              className={`px-3 py-1.5 rounded text-xs font-bold cursor-pointer ${
                gateway === 'nagad' ? 'bg-[#e11d48] text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {bn ? 'নগদ (৳ BDT)' : 'Nagad (৳ BDT)'}
            </button>
            <button
              type="button"
              onClick={() => {
                setGateway('paypal');
                setFormError(null);
              }}
              className={`px-3 py-1.5 rounded text-xs font-bold cursor-pointer ${
                gateway === 'paypal' ? 'bg-[#facc15] text-[#050507]' : 'text-zinc-400 hover:text-white'
              }`}
            >
              PayPal ($ USD)
            </button>
          </div>
        </div>

        {gateway === 'nagad' ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <div className="p-2.5 rounded bg-[#09090e] border border-white/10 text-xs font-mono">
              <div className="text-zinc-500 text-[10px] uppercase">
                {bn ? 'মার্চেন্ট নগদ নম্বর' : 'Merchant Nagad'}
              </div>
              <div className="text-[#facc15] font-bold mt-0.5">{NAGAD_MERCHANT_NUMBER}</div>
            </div>

            <div>
              <label className="block text-[11px] font-mono text-zinc-400 mb-1">
                {bn ? 'প্রেরকের নগদ নম্বর' : 'Sender Nagad Number'}
              </label>
              <input
                type="text"
                value={nagadSender}
                onChange={(e) => setNagadSender(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full h-9 px-3 rounded bg-[#09090e] border border-white/15 text-xs font-mono text-white outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-mono text-zinc-400">Nagad TrxID</label>
                <button
                  type="button"
                  onClick={() => setNagadTrxId(`N${Math.random().toString(36).slice(2, 9).toUpperCase()}`)}
                  className="text-[10px] font-mono text-[#facc15] hover:underline cursor-pointer"
                >
                  {bn ? 'স্যাম্পল পূরণ' : 'Fill sample TrxID'}
                </button>
              </div>
              <input
                type="text"
                value={nagadTrxId}
                onChange={(e) => setNagadTrxId(e.target.value)}
                placeholder="e.g. N7K92M4X"
                className="w-full h-9 px-3 rounded bg-[#09090e] border border-white/15 text-xs font-mono text-white uppercase outline-none"
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
            <div className="p-2.5 rounded bg-[#09090e] border border-white/10 text-xs font-mono flex items-center justify-between">
              <span className="text-zinc-400">{bn ? 'রূপান্তরিত পরিমাণ' : 'Auto-Converted Total'}</span>
              <span className="text-[#facc15] font-bold tabular-nums">${plan.priceUsd.toFixed(2)} USD</span>
            </div>

            <div>
              <label className="block text-[11px] font-mono text-zinc-400 mb-1">
                PayPal Payer Email
              </label>
              <input
                type="email"
                value={paypalEmail}
                onChange={(e) => setPaypalEmail(e.target.value)}
                placeholder="buyer@company.com"
                className="w-full h-9 px-3 rounded bg-[#09090e] border border-white/15 text-xs font-mono text-white outline-none"
              />
            </div>
          </div>
        )}

        {formError && (
          <div className="p-2 rounded bg-[#e11d48]/15 border border-[#e11d48]/40 text-xs font-mono text-[#fca5a5]">
            {formError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-[11px] font-mono text-zinc-500 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#10b981]" />
            <span>
              {bn
                ? 'তাত্ক্ষণিক প্ল্যান সক্রিয়করণ ও ইনভয়েস জেনারেট'
                : 'Instant tenant upgrade & verified invoice receipt'}
            </span>
          </div>
          <button
            type="submit"
            className="h-9 px-4 rounded-md bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>
              {gateway === 'nagad'
                ? bn
                  ? `নগদ পেমেন্ট যাচাই (৳${plan.priceBdt.toLocaleString()})`
                  : `Verify Nagad (৳${plan.priceBdt.toLocaleString()})`
                : bn
                  ? `PayPal নিশ্চিত করুন ($${plan.priceUsd.toFixed(2)})`
                  : `Pay with PayPal ($${plan.priceUsd.toFixed(2)})`}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};

export const BillingStudioPanel: React.FC = () => {
  const { state, activeTenant, activePlan } = useBuilderStore();
  const bn = state.locale === 'bn';
  const [selectedPlanId, setSelectedPlanId] = useState<SaaSPlanId>(activePlan.id);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black tracking-tight text-white flex items-center gap-2">
            <span>{bn ? 'SaaS প্ল্যান ও বিলিং স্টুডিও' : 'SaaS Plans & Billing Studio'}</span>
            <span className="text-xs font-mono text-[#facc15]">
              {activePlan.name} · ৳{activePlan.priceBdt.toLocaleString()}
            </span>
          </h1>
          <div className="text-xs font-mono text-zinc-400 mt-0.5">
            {activeTenant.name} · {activeTenant.domain} · Nagad (৳ BDT) + PayPal ($ USD)
          </div>
        </div>
        <div className="text-[11px] font-mono text-zinc-400 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#facc15]" />
          <span>ARCH // RAKIB HIMON</span>
        </div>
      </div>

      <GatewayCheckoutWidget
        selectedPlanId={selectedPlanId}
        onSelectPlan={setSelectedPlanId}
      />

      {/* Invoice Ledger */}
      <div className="rounded-lg bg-[#09090e] border border-white/10 overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
          <div className="text-xs font-bold text-white flex items-center gap-2">
            <Receipt className="w-4 h-4 text-[#facc15]" />
            <span>{bn ? 'ইনভয়েস ও পেমেন্ট ইতিহাস' : 'Verified Billing Invoices'}</span>
          </div>
          <span className="text-[11px] font-mono text-zinc-400">
            {state.invoices.length} {bn ? 'টি রসিদ' : 'receipts'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-[11px] font-mono text-zinc-400">
                <th className="py-2.5 px-4">{bn ? 'ইনভয়েস' : 'Invoice'}</th>
                <th className="py-2.5 px-3">{bn ? 'প্ল্যান' : 'Plan'}</th>
                <th className="py-2.5 px-3">{bn ? 'গেটওয়ে' : 'Gateway'}</th>
                <th className="py-2.5 px-3">TrxID</th>
                <th className="py-2.5 px-3">{bn ? 'পরিমাণ' : 'Amount'}</th>
                <th className="py-2.5 px-4 text-right">{bn ? 'তারিখ' : 'Date'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-xs">
              {state.invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-[#0e0e15]">
                  <td className="py-2.5 px-4 font-mono text-white font-semibold">
                    {inv.invoiceNumber}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[#facc15]">{inv.planName}</td>
                  <td className="py-2.5 px-3 font-mono uppercase text-zinc-300">{inv.gateway}</td>
                  <td className="py-2.5 px-3 font-mono text-zinc-400">{inv.trxId}</td>
                  <td className="py-2.5 px-3 font-mono text-[#10b981] tabular-nums">
                    ৳{inv.amountBdt.toLocaleString()} · ${inv.amountUsd.toFixed(2)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono text-zinc-400">{inv.paidAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const BillingNagadPaypalModal: React.FC = () => {
  const { state, dispatch } = useBuilderStore();
  const bn = state.locale === 'bn';
  const [selectedPlanId, setSelectedPlanId] = useState<SaaSPlanId>(state.billingPreselectPlanId);

  useEffect(() => {
    setSelectedPlanId(state.billingPreselectPlanId);
  }, [state.billingPreselectPlanId]);

  if (!state.billingModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      onClick={() => dispatch({ type: 'SET_BILLING_MODAL', payload: { open: false } })}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl bg-[#09090e] border border-white/15 rounded-xl overflow-hidden shadow-2xl text-white flex flex-col max-h-[90vh]"
      >
        <div className="px-5 py-4 border-b border-white/10 bg-[#050507] flex items-center justify-between">
          <div>
            <div className="text-sm font-bold text-white">
              {bn ? 'নগদ ও PayPal প্ল্যান অ্যাক্টিভেশন' : 'Activate Nagad (৳ BDT) & PayPal ($ USD)'}
            </div>
            <div className="text-[11px] font-mono text-zinc-400">
              HANDS &amp; HEAD SaaS · ৳499 – ৳2,999 BDT/mo
            </div>
          </div>
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_BILLING_MODAL', payload: { open: false } })}
            title={bn ? 'বন্ধ করুন' : 'Close'}
            aria-label="Close Billing Modal"
            className="w-8 h-8 rounded-md bg-[#101018] border border-white/10 text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto">
          <GatewayCheckoutWidget
            selectedPlanId={selectedPlanId}
            onSelectPlan={setSelectedPlanId}
            onComplete={() => dispatch({ type: 'SET_BILLING_MODAL', payload: { open: false } })}
          />
        </div>
      </div>
    </div>
  );
};
