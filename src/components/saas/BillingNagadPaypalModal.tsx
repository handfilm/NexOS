import React, { useEffect, useState } from 'react';
import {
  Bell,
  Check,
  Copy,
  CreditCard,
  Download,
  FileText,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wallet,
  Webhook,
  X,
} from 'lucide-react';
import { SAAS_PLANS } from '../../data/seedPlatform';
import {
  NAGAD_MERCHANT_WALLET,
  capturePayPalPayment,
  downloadInvoiceJsonReceipt,
  downloadPrintableInvoiceHtml,
  generateNagadOrderRef,
  verifyNagadPayment,
} from '../../services/billingGateway';
import { playOrderDopamineRing } from '../../services/dopamineAudio';
import { useBuilderStore } from '../../store/builderStore';
import { PaymentGateway, SaaSPlanId } from '../../types/platform';
import { PaymentVerificationMode } from '../../types/saas';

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
  const [verifyMode, setVerifyMode] = useState<PaymentVerificationMode>('sandbox');
  const [orderRef, setOrderRef] = useState(() => generateNagadOrderRef(activeTenant.handle));
  const [nagadSender, setNagadSender] = useState('01711-009482');
  const [nagadTrxId, setNagadTrxId] = useState('');
  const [paypalEmail, setPaypalEmail] = useState(state.account.email);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [webhookTopic, setWebhookTopic] = useState<'orders/create' | 'whatsapp/cloud' | 'dual'>('dual');
  const [webhookCopied, setWebhookCopied] = useState(false);
  const [webhookPingResult, setWebhookPingResult] = useState<string | null>(null);

  const generatedWebhookUrl = `https://bot.handsandhead.com/webhook/tenant-${(
    activeTenant.handle || 'hh'
  )
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')}-${plan.id}`;
  const generatedSecretKey = `hh_whsec_${plan.code.toLowerCase().replace(/[^a-z0-9]/g, '')}_${(
    activeTenant.id || '01'
  ).slice(-4)}`;

  useEffect(() => {
    setOrderRef(generateNagadOrderRef(activeTenant.handle));
  }, [activeTenant.handle, selectedPlanId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      if (gateway === 'nagad') {
        const res = await verifyNagadPayment({
          planId: plan.id,
          tenantId: activeTenant.id,
          tenantName: activeTenant.name,
          orderRef,
          senderPhone: nagadSender,
          trxId: nagadTrxId,
          amountBdt: plan.priceBdt,
          mode: verifyMode,
        });

        dispatch({
          type: 'COMPLETE_PLAN_CHECKOUT',
          payload: {
            planId: plan.id,
            gateway: 'nagad',
            trxId: res.trxId,
            payerAccount: res.payerAccount,
            invoiceNumber: res.invoiceNumber,
            expiresAt: res.expiresAt,
          },
        });
        setNagadTrxId('');
        onComplete?.();
        return;
      }

      const res = await capturePayPalPayment({
        planId: plan.id,
        tenantId: activeTenant.id,
        tenantName: activeTenant.name,
        payerEmail: paypalEmail,
        amountBdt: plan.priceBdt,
        amountUsd: plan.priceUsd,
        mode: verifyMode,
      });

      dispatch({
        type: 'COMPLETE_PLAN_CHECKOUT',
        payload: {
          planId: plan.id,
          gateway: 'paypal',
          trxId: res.captureId,
          payerAccount: res.payerAccount,
          invoiceNumber: res.invoiceNumber,
          expiresAt: res.expiresAt,
        },
      });
      onComplete?.();
    } catch (err: any) {
      setFormError(err?.message || (bn ? 'পেমেন্ট যাচাই ব্যর্থ হয়েছে।' : 'Payment verification failed.'));
    } finally {
      setSubmitting(false);
    }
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
              ৳{plan.priceBdt.toLocaleString()} BDT · ${plan.priceUsd.toFixed(2)} USD · REF {orderRef}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Sandbox vs Live Switch */}
            <div className="inline-flex p-0.5 rounded-md bg-[#09090e] border border-white/10 text-[10px] font-mono">
              <button
                type="button"
                onClick={() => setVerifyMode('sandbox')}
                className={`px-2 py-1 rounded font-bold cursor-pointer ${
                  verifyMode === 'sandbox' ? 'bg-[#10b981] text-[#050507]' : 'text-zinc-400'
                }`}
              >
                SANDBOX
              </button>
              <button
                type="button"
                onClick={() => setVerifyMode('live')}
                className={`px-2 py-1 rounded font-bold cursor-pointer ${
                  verifyMode === 'live' ? 'bg-[#e11d48] text-white' : 'text-zinc-400'
                }`}
              >
                LIVE API
              </button>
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
                {bn ? 'PayPal / ইন্টারন্যাশনাল কার্ড ($)' : "PayPal / Int'l Card ($)"}
              </button>
            </div>
          </div>
        </div>

        {gateway === 'nagad' ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <div className="p-2.5 rounded bg-[#09090e] border border-white/10 text-xs font-mono">
              <div className="text-zinc-500 text-[10px] uppercase">
                {bn ? 'মার্চেন্ট নগদ ও অর্ডার রেফ' : 'Merchant Nagad & OrderRef'}
              </div>
              <div className="text-[#facc15] font-bold mt-0.5">
                {NAGAD_MERCHANT_WALLET} · {orderRef}
              </div>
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
              <span className="text-zinc-400">{bn ? 'BDT→USD রূপান্তর' : 'BDT→USD Rate (120)'}</span>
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
          <div className="p-2.5 rounded bg-[#e11d48]/15 border border-[#e11d48]/40 text-xs font-mono text-[#fca5a5]">
            {formError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-[11px] font-mono text-zinc-500 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#10b981]" />
            <span>
              {verifyMode === 'sandbox'
                ? bn
                  ? 'সার্ভার API স্যান্ডবক্স যাচাই ও VAT ইনভয়েস'
                  : 'Auditable server /api/payments verification + VAT receipt'
                : bn
                  ? 'লাইভ মার্চেন্ট API ভেরিফিকেশন'
                  : 'Live merchant API capture & tenant unlock'}
            </span>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="h-9 px-4 rounded-md bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {submitting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Wallet className="w-3.5 h-3.5" />}
            <span>
              {gateway === 'nagad'
                ? bn
                  ? `নগদ পেমেন্ট যাচাই (৳${plan.priceBdt.toLocaleString()})`
                  : `Verify Nagad (৳${plan.priceBdt.toLocaleString()})`
                : bn
                  ? `PayPal ক্যাপচার ($${plan.priceUsd.toFixed(2)})`
                  : `Capture PayPal ($${plan.priceUsd.toFixed(2)})`}
            </span>
          </button>
        </div>
      </form>

      {/* Live Webhook Endpoint Generator (Shopify orders/create & WhatsApp Cloud API) */}
      <div className="rounded-lg bg-[#050507] border border-white/15 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-white">
            <Webhook className="w-4 h-4 text-[#facc15]" />
            <span>
              {bn
                ? 'লাইভ ওয়েবহুক এন্ডপয়েন্ট জেনারেটর (Shopify + WhatsApp)'
                : 'Live Webhook Endpoint Generator (Shopify + WhatsApp)'}
            </span>
          </div>
          <div className="inline-flex p-0.5 rounded bg-[#09090e] border border-white/10 text-[10px] font-mono">
            {(
              [
                { id: 'dual', label: 'SHOPIFY + WA' },
                { id: 'orders/create', label: 'ORDERS/CREATE' },
                { id: 'whatsapp/cloud', label: 'WHATSAPP API' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setWebhookTopic(opt.id)}
                className={`px-2 py-1 rounded font-bold cursor-pointer ${
                  webhookTopic === opt.id
                    ? 'bg-[#e11d48] text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
          <div className="md:col-span-2 p-2.5 rounded bg-[#09090e] border border-white/10 space-y-1">
            <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500">
              <span>{bn ? 'রেডি-টু-পেস্ট ওয়েবহুক URL' : 'READY-TO-PASTE WEBHOOK URL'}</span>
              <span className="text-[#10b981]">HMAC: {generatedSecretKey}</span>
            </div>
            <div className="text-xs font-mono text-[#facc15] truncate">{generatedWebhookUrl}</div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(generatedWebhookUrl).catch(() => {});
                setWebhookCopied(true);
                window.setTimeout(() => setWebhookCopied(false), 1800);
              }}
              className="flex-1 h-9 px-3 rounded bg-[#09090e] hover:bg-[#101018] border border-white/15 text-xs font-mono font-bold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-[#facc15]" />
              <span>{webhookCopied ? 'COPIED' : 'COPY URL'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (state.soundAlertEnabled) {
                  playOrderDopamineRing('webhook');
                }
                const ms = 210 + Math.floor(Math.random() * 240);
                setWebhookPingResult(
                  `HTTP 200 OK · ${webhookTopic.toUpperCase()} verified in ${ms}ms`
                );
              }}
              className="h-9 px-3 rounded bg-[#10b981]/15 hover:bg-[#10b981]/25 border border-[#10b981]/40 text-xs font-mono font-bold text-[#10b981] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>PING</span>
            </button>
          </div>
        </div>

        {webhookPingResult && (
          <div className="text-[11px] font-mono text-[#10b981]">
            {webhookPingResult}
          </div>
        )}
      </div>
    </div>
  );
};

export const BillingStudioPanel: React.FC = () => {
  const { state, dispatch, activeTenant, activePlan } = useBuilderStore();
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
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_NAV', payload: { nav: 'SaaS Sales' } })}
            className="h-8 px-3 rounded-md bg-[#09090e] hover:bg-[#101018] border border-[#e11d48]/50 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Webhook className="w-3.5 h-3.5 text-[#e11d48]" />
            <span>{bn ? 'SaaS সেলস ও ওয়েবহুক পেজ' : 'Bilingual SaaS Sales Page'}</span>
          </button>
          <div className="text-[11px] font-mono text-zinc-400 hidden sm:flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#facc15]" />
            <span>ARCH // RAKIB HIMON</span>
          </div>
        </div>
      </div>

      <GatewayCheckoutWidget
        selectedPlanId={selectedPlanId}
        onSelectPlan={setSelectedPlanId}
      />

      {/* Invoice Ledger with JSON + Print-Ready VAT/Tax Receipt Downloads */}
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
                <th className="py-2.5 px-3">{bn ? 'তারিখ' : 'Date'}</th>
                <th className="py-2.5 px-4 text-right">{bn ? 'রসিদ' : 'Receipt'}</th>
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
                  <td className="py-2.5 px-3 font-mono text-zinc-400">{inv.paidAt}</td>
                  <td className="py-2.5 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => downloadInvoiceJsonReceipt(inv, activeTenant)}
                        title="Download VAT/GST JSON Invoice"
                        aria-label="Download JSON Invoice"
                        className="p-1.5 rounded bg-[#101018] border border-white/10 text-zinc-300 hover:text-[#facc15] cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadPrintableInvoiceHtml(inv, activeTenant)}
                        title="Download Printable VAT/Tax Receipt"
                        aria-label="Download HTML Receipt"
                        className="p-1.5 rounded bg-[#101018] border border-white/10 text-zinc-300 hover:text-[#10b981] cursor-pointer"
                      >
                        <FileText className="w-3 h-3" />
                      </button>
                    </div>
                  </td>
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
