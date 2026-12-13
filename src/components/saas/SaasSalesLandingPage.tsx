import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Camera,
  Check,
  Copy,
  Globe,
  Languages,
  Layers,
  ShieldCheck,
  Smartphone,
  Terminal,
  Volume2,
  Webhook,
  Zap,
} from 'lucide-react';
import { SAAS_PLANS } from '../../data/seedPlatform';
import { useRealDataVault } from '../../engine/realDataVault';
import { playOrderDopamineRing } from '../../services/dopamineAudio';
import { useBuilderStore } from '../../store/builderStore';
import { SaaSPlanId } from '../../types/platform';
import { CommerceOsControlHub } from './CommerceOsControlHub';

interface WebhookSimEvent {
  id: string;
  topic: 'orders/create' | 'whatsapp/reply' | 'nagad/settled';
  labelEn: string;
  labelBn: string;
  amountBdt: number;
  latencyMs: number;
  customer: string;
  city: string;
  timestamp: string;
  payloadJson: string;
}

const SIM_PRESETS: {
  topic: WebhookSimEvent['topic'];
  btnEn: string;
  btnBn: string;
  customer: string;
  city: string;
  amountBdt: number;
  sku: string;
}[] = [
  {
    topic: 'orders/create',
    btnEn: 'Simulate Shopify orders/create',
    btnBn: 'Shopify orders/create সিমুলেট করুন',
    customer: 'Tanvir Ahmed · Banani D2C',
    city: 'Dhaka',
    amountBdt: 6450,
    sku: 'RAWX-420-BLK',
  },
  {
    topic: 'whatsapp/reply',
    btnEn: 'Trigger WhatsApp Cloud Webhook',
    btnBn: 'WhatsApp Cloud ওয়েবহুক পাঠান',
    customer: 'Sato Leather Tokyo (B2B)',
    city: 'Tokyo',
    amountBdt: 148000,
    sku: 'HH-HIDE-24MM',
  },
  {
    topic: 'nagad/settled',
    btnEn: 'Fire Instant Nagad Settlement',
    btnBn: 'ইনস্ট্যান্ট নগদ পেমেন্ট ফায়ার করুন',
    customer: 'Nusrat Jahan · RAWx Drop',
    city: 'Chattogram',
    amountBdt: 3890,
    sku: 'RAWX-SLING-04',
  },
];

export const SaasSalesLandingPage: React.FC = () => {
  const { state, dispatch, activeTenant, activePlan } = useBuilderStore();
  const vault = useRealDataVault();
  const bn = state.locale === 'bn';

  const [publicPreviewMode, setPublicPreviewMode] = useState(false);
  const [simRevenueBdt, setSimRevenueBdt] = useState(158340);
  const [simCount, setSimCount] = useState(3);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [activeRingFlash, setActiveRingFlash] = useState(false);

  const generatedWebhookUrl = useMemo(() => {
    const cleanHandle = (activeTenant.handle || 'hands-and-head')
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-');
    return `https://bot.handsandhead.com/webhook/tenant-${cleanHandle}-live`;
  }, [activeTenant.handle]);

  const [events, setEvents] = useState<WebhookSimEvent[]>(() => [
    {
      id: 'sim-init-01',
      topic: 'orders/create',
      labelEn: 'Shopify orders/create -> Android Dopamine Ring',
      labelBn: 'Shopify orders/create -> অ্যান্ড্রয়েড ডোপামিন রিং',
      amountBdt: 6450,
      latencyMs: 248,
      customer: 'Tanvir Ahmed · Banani',
      city: 'Dhaka',
      timestamp: 'Just now',
      payloadJson: JSON.stringify(
        {
          event: 'orders/create',
          tenant: 'rawx-flagship',
          sku: 'RAWX-420-BLK',
          amount_bdt: 6450,
          whatsapp_alert: 'DISPATCHED',
          ring_latency_ms: 248,
        },
        null,
        2
      ),
    },
  ]);

  const triggerSimulatedWebhook = (preset: (typeof SIM_PRESETS)[number]) => {
    const latencyMs = 190 + Math.floor(Math.random() * 420); // always <800ms
    const nowTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    if (state.soundAlertEnabled) {
      playOrderDopamineRing('webhook');
    }

    setActiveRingFlash(true);
    window.setTimeout(() => setActiveRingFlash(false), 900);

    const payloadJson = JSON.stringify(
      {
        event: preset.topic,
        endpoint: generatedWebhookUrl,
        tenant: activeTenant.handle,
        customer: preset.customer,
        destination: preset.city,
        sku: preset.sku,
        amount_bdt: preset.amountBdt,
        latency_ms: latencyMs,
        status: 'VERIFIED_DISPATCHED',
      },
      null,
      2
    );

    const nextEvt: WebhookSimEvent = {
      id: `sim-${Date.now().toString(36)}`,
      topic: preset.topic,
      labelEn: `${preset.topic} -> ${preset.customer}`,
      labelBn: `${preset.topic} -> ${preset.customer}`,
      amountBdt: preset.amountBdt,
      latencyMs,
      customer: preset.customer,
      city: preset.city,
      timestamp: nowTime,
      payloadJson,
    };

    setEvents((prev) => [nextEvt, ...prev].slice(0, 6));
    setSimRevenueBdt((prev) => prev + preset.amountBdt);
    setSimCount((prev) => prev + 1);
    dispatch({
      type: 'SET_TOAST',
      payload: `Webhook ${preset.topic} delivered in ${latencyMs}ms · ৳${preset.amountBdt.toLocaleString()}`,
    });
  };

  const handleCopyWebhook = () => {
    navigator.clipboard?.writeText(generatedWebhookUrl).catch(() => {});
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 1800);
  };

  const openCheckoutForPlan = (planId: SaaSPlanId) => {
    dispatch({
      type: 'SET_BILLING_MODAL',
      payload: { open: true, planId },
    });
  };

  return (
    <div
      className={`space-y-8 text-[#F4F4F5] ${
        publicPreviewMode
          ? 'fixed inset-0 z-40 overflow-y-auto bg-[#050507] p-5 sm:p-10'
          : ''
      }`}
    >
      {/* Clean 3-Zone Header Strip */}
      <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/10">
        <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
          <span className="font-display text-lg font-black tracking-tight text-white">
            HANDS &amp; HEAD · RAWx
          </span>
        </div>

        <nav className="flex flex-wrap items-center gap-5 text-xs font-medium text-zinc-400">
          <a href="#saas-simulator" className="hover:text-white transition-colors whitespace-nowrap">
            {bn ? 'ওয়েবহুক সিমুলেটর' : 'Webhook Simulator'}
          </a>
          <a href="#saas-tiers" className="hover:text-white transition-colors whitespace-nowrap">
            {bn ? 'প্ল্যান ও মূল্য' : 'Plans & Pricing'}
          </a>
          <button
            type="button"
            onClick={() =>
              dispatch({
                type: 'SET_NAV',
                payload: { nav: 'Online Store', subView: 'Live Customizer' },
              })
            }
            className="hover:text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            {bn ? 'হেভি থিম বিল্ডার' : 'Theme Builder'}
          </button>
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_ANDROID_MODE', payload: true })}
            className="hover:text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            {bn ? 'অ্যান্ড্রয়েড ভিউ' : 'Android Stage'}
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex p-0.5 rounded-md bg-[#09090e] border border-white/10">
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_LOCALE', payload: 'en' })}
              className={`px-2.5 py-1 rounded text-[11px] font-mono font-bold cursor-pointer whitespace-nowrap ${
                !bn ? 'bg-white text-[#050507]' : 'text-zinc-400 hover:text-white'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_LOCALE', payload: 'bn' })}
              className={`px-2.5 py-1 rounded text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                bn ? 'bg-[#facc15] text-[#050507]' : 'text-zinc-300 hover:text-[#facc15]'
              }`}
            >
              <Languages className="w-3 h-3" />
              <span>বাংলা</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setPublicPreviewMode((v) => !v)}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold border cursor-pointer whitespace-nowrap transition-colors ${
              publicPreviewMode
                ? 'bg-[#e11d48] border-[#e11d48] text-white'
                : 'bg-[#09090e] border-white/15 text-zinc-200 hover:bg-[#101018]'
            }`}
          >
            {publicPreviewMode
              ? bn
                ? '← অ্যাডমিন OS-এ ফিরুন'
                : '← Back to Admin OS'
              : bn
                ? 'পাবলিক ল্যান্ডিং প্রিভিউ'
                : 'Public Landing Mode'}
          </button>
        </div>
      </header>

      {/* Live Multi-Tenant Commercial Hub (4 Licensing Modes, Gateways, Ledger, Marketplace) */}
      <CommerceOsControlHub />

      {/* Hero Sales Pitch + Live Webhook & Revenue Simulator */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between space-y-6 py-2">
          <div className="space-y-4">
            <div className="text-xs font-mono text-[#facc15] tracking-wide">
              <span>{bn ? 'কমার্শিয়াল SaaS ও ওয়েবহুক প্ল্যাটফর্ম' : 'Zero-Deviation Commerce Operating System'}</span>
              <span aria-hidden="true" className="mx-2 text-zinc-600">·</span>
              <span className="text-zinc-400">admin.handsandhead.com</span>
            </div>

            <h1
              className="font-display font-black tracking-tight text-white leading-[1.06]"
              style={{
                fontSize: 'clamp(2.1rem, 3.8vw, 3.35rem)',
                textWrap: 'balance',
              }}
            >
              {bn
                ? 'আপনার পুরো ই-কমার্স ও সাপ্লাই-চেইন ব্যবসা চালান একটি সুপার-ফাস্ট AI অপারেটিং সিস্টেমে'
                : 'OWN THE ZERO-DEVIATION COMMERCE & AI OPERATING SYSTEM'}
            </h1>

            <div className="text-sm sm:text-base font-medium text-[#facc15]">
              {bn
                ? 'OWN THE ZERO-DEVIATION COMMERCE & AI OPERATING SYSTEM'
                : 'আপনার পুরো ই-কমার্স ও সাপ্লাই-চেইন ব্যবসা চালান একটি সুপার-ফাস্ট AI অপারেটিং সিস্টেমে'}
            </div>

            <p className="text-sm sm:text-[15px] text-zinc-300 leading-relaxed max-w-2xl">
              {bn
                ? '১৫,০০০+ কাস্টমার CRM · ২,৭০০+ ফ্যাক্টরি নেটওয়ার্ক · লাইভ ভিডিও স্টোরফ্রন্ট বিল্ডার · Eye of AI ক্যামেরা স্ক্যানার · ইনস্ট্যান্ট অর্ডার ও WhatsApp ডোপামিন অ্যালার্ট।'
                : '15K+ Customer CRM · 2.7K+ Factory Network · Living Video Storefront Builder · Eye of AI Camera Scanner · Instant Order & WhatsApp Dopamine Alerts.'}
            </p>
          </div>

          {/* Primary Decision Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => openCheckoutForPlan('growth')}
              className="h-11 px-6 rounded-md bg-[#e11d48] hover:bg-[#be123c] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
            >
              <span>{bn ? 'এখনই শুরু করুন (৳১,২৯৯/মাস)' : 'Get Started Now (৳1,299/mo)'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => triggerSimulatedWebhook(SIM_PRESETS[0])}
              className="h-11 px-5 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/15 text-zinc-100 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
            >
              <Bell className="w-4 h-4 text-[#facc15]" />
              <span>{bn ? 'অর্ডার রিং টেস্ট করুন' : 'Test Live Order Ring'}</span>
            </button>

            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_ANDROID_MODE', payload: true })}
              className="h-11 px-4 rounded-md bg-[#09090e] hover:bg-[#101018] border border-white/10 text-zinc-300 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
            >
              <Smartphone className="w-4 h-4 text-[#10b981]" />
              <span>{bn ? 'অ্যান্ড্রয়েড কমার্স OS' : 'Android Mode'}</span>
            </button>
          </div>

          {/* Real Locked Vault Proof Strip (Zero Pills — Clean Unboxed Figures) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5 border-t border-white/10">
            <div>
              <div className="text-xl font-black text-white font-mono tabular-nums">
                {vault.stats.customersCount.toLocaleString()}+
              </div>
              <div className="text-xs text-zinc-400">
                {bn ? 'সক্রিয় কাস্টমার CRM' : 'Locked Customer CRM'}
              </div>
            </div>
            <div>
              <div className="text-xl font-black text-white font-mono tabular-nums">
                {vault.stats.suppliersCount.toLocaleString()}+
              </div>
              <div className="text-xs text-zinc-400">
                {bn ? 'ভেরিফায়েড ফ্যাক্টরি' : 'Factory Suppliers'}
              </div>
            </div>
            <div>
              <div className="text-xl font-black text-[#facc15] font-mono tabular-nums">
                {vault.stats.ordersCount}+
              </div>
              <div className="text-xs text-zinc-400">
                {bn ? 'লাইভ B2B ও D2C অর্ডার' : 'Live Export & D2C Orders'}
              </div>
            </div>
            <div>
              <div className="text-xl font-black text-[#10b981] font-mono tabular-nums">
                {vault.stats.productsCount}+
              </div>
              <div className="text-xs text-zinc-400">
                {bn ? 'RAWx SKU ক্যাটালগ' : 'RAWx Catalog SKUs'}
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Webhook & Revenue Simulator Card */}
        <div
          id="saas-simulator"
          className={`lg:col-span-5 rounded-xl bg-[#09090e] border transition-colors p-5 flex flex-col justify-between space-y-4 ${
            activeRingFlash ? 'border-[#facc15]' : 'border-white/15'
          }`}
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div className="flex items-center gap-2 min-w-0">
              <Webhook className="w-4 h-4 text-[#e11d48] shrink-0" />
              <span className="text-xs font-bold text-white truncate">
                {bn
                  ? 'লাইভ ওয়েবহুক ও রেভিনিউ সিমুলেটর (<800ms)'
                  : 'Live Webhook & Revenue Simulator (<800ms)'}
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                dispatch({ type: 'SET_SOUND_ALERT', payload: !state.soundAlertEnabled })
              }
              className={`px-2.5 py-1 rounded text-[11px] font-mono font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                state.soundAlertEnabled
                  ? 'bg-[#10b981]/15 text-[#10b981] border border-[#10b981]/30'
                  : 'bg-[#050507] text-zinc-500 border border-white/10'
              }`}
            >
              <Volume2 className="w-3 h-3" />
              <span>{state.soundAlertEnabled ? 'AUDIO ARMED' : 'MUTED'}</span>
            </button>
          </div>

          {/* Live Telemetry Readout */}
          <div className="grid grid-cols-3 gap-3 bg-[#050507] border border-white/10 rounded-lg p-3">
            <div>
              <div className="text-[10px] font-mono text-zinc-500">
                {bn ? 'সিমুলেটেড আয়' : 'STREAM REVENUE'}
              </div>
              <div className="text-base font-black text-[#facc15] font-mono tabular-nums mt-0.5">
                ৳{simRevenueBdt.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-mono text-zinc-500">
                {bn ? 'ডেলিভারি ল্যাটেন্সি' : 'LAST LATENCY'}
              </div>
              <div className="text-base font-black text-[#10b981] font-mono tabular-nums mt-0.5">
                {events[0]?.latencyMs || 248}ms
              </div>
            </div>
            <div>
              <div className="text-[10px] font-mono text-zinc-500">
                {bn ? 'ফায়ার্ড ইভেন্ট' : 'EVENTS FIRED'}
              </div>
              <div className="text-base font-black text-white font-mono tabular-nums mt-0.5">
                {simCount}
              </div>
            </div>
          </div>

          {/* Interactive Trigger Buttons */}
          <div className="space-y-2">
            {SIM_PRESETS.map((preset) => (
              <button
                key={preset.topic}
                type="button"
                onClick={() => triggerSimulatedWebhook(preset)}
                className="w-full h-9 px-3 rounded-md bg-[#050507] hover:bg-[#101018] border border-white/10 hover:border-[#e11d48]/50 text-left text-xs font-medium text-zinc-200 flex items-center justify-between gap-2 cursor-pointer transition-colors"
              >
                <span className="truncate">{bn ? preset.btnBn : preset.btnEn}</span>
                <span className="text-[11px] font-mono text-[#facc15] tabular-nums shrink-0">
                  +৳{preset.amountBdt.toLocaleString()}
                </span>
              </button>
            ))}
          </div>

          {/* Generated Webhook Endpoint Preview */}
          <div className="p-2.5 rounded-md bg-[#050507] border border-white/10 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-zinc-500">
              <span>{bn ? 'আপনার টেন্যান্ট ওয়েবহুক URL' : 'TENANT WEBHOOK ENDPOINT'}</span>
              <button
                type="button"
                onClick={handleCopyWebhook}
                className="text-[#facc15] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>{copiedUrl ? 'COPIED' : 'COPY URL'}</span>
              </button>
            </div>
            <div className="text-[11px] font-mono text-[#10b981] truncate">
              {generatedWebhookUrl}
            </div>
          </div>

          {/* Live Webhook JSON Delivery Inspector */}
          {events[0] && (
            <div className="rounded-md bg-[#050507] border border-white/10 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
                <span className="inline-flex items-center gap-1.5 text-white font-semibold">
                  <Terminal className="w-3 h-3 text-[#e11d48]" />
                  <span>{events[0].topic}</span>
                </span>
                <span className="text-[#10b981] tabular-nums">
                  {events[0].latencyMs}ms · {events[0].timestamp}
                </span>
              </div>
              <pre className="text-[10px] font-mono text-zinc-400 overflow-x-auto leading-relaxed">
                {events[0].payloadJson}
              </pre>
            </div>
          )}
        </div>
      </section>

      {/* 3 Monetization Tiers (BDT + USD + Instant Webhook Provisioning) */}
      <section id="saas-tiers" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              {bn
                ? 'তিনটি হাই-কনভার্টিং মনিটাইজেশন টিয়ার (নগদ + PayPal)'
                : 'Three Commerce OS Tiers — Instant Nagad & PayPal Provisioning'}
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1">
              {bn
                ? 'যেকোনো প্ল্যানে ক্লিক করলেই আপনার কাস্টম Shopify ও WhatsApp ওয়েবহুক এন্ডপয়েন্ট সাথে সাথে অ্যাক্টিভ হবে।'
                : 'Select any tier to launch instant Nagad TrxID or PayPal capture alongside your live Shopify & WhatsApp webhook endpoint.'}
            </p>
          </div>
          <div className="text-xs font-mono text-[#facc15]">
            {bn ? 'বর্তমান সক্রিয় প্ল্যান:' : 'ACTIVE TIER:'} {activePlan.name} (৳
            {activePlan.priceBdt.toLocaleString()})
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
          {SAAS_PLANS.map((tier) => {
            const isPopular = tier.id === 'growth';
            const isCurrent = activePlan.id === tier.id;
            return (
              <div
                key={tier.id}
                className={`rounded-xl border p-6 flex flex-col justify-between transition-colors ${
                  isPopular
                    ? 'bg-[#0e0a0e] border-[#e11d48]'
                    : 'bg-[#09090e] border-white/10 hover:border-white/25'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 text-xs font-mono">
                    <span className="text-[#facc15] font-bold">
                      {tier.name} · {tier.nameBn}
                    </span>
                    {tier.badge ? (
                      <span className="text-[10px] font-bold text-[#e11d48]">
                        {tier.badge}
                      </span>
                    ) : (
                      <span className="text-zinc-500">{tier.code}</span>
                    )}
                  </div>

                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-black text-white tabular-nums">
                        ৳{tier.priceBdt.toLocaleString()}
                      </span>
                      <span className="text-xs font-mono text-zinc-400">
                        {bn ? '/ মাস' : '/ mo'} · ${tier.priceUsd}/mo
                      </span>
                    </div>
                    <p className="text-xs text-zinc-300 mt-2 leading-relaxed">
                      <span className="text-white font-semibold">
                        {bn ? 'কাদের জন্য:' : 'Target:'}
                      </span>{' '}
                      {bn ? tier.audienceBn : tier.audienceEn}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-white/10 grid grid-cols-2 gap-2 text-[11px] font-mono text-zinc-300">
                    <span>{tier.limits.storesLabel}</span>
                    <span>{tier.limits.sectionsLabel}</span>
                    <span>{tier.limits.swarmModeLabel}</span>
                    <span>{tier.limits.syncLabel}</span>
                  </div>

                  <ul className="space-y-2 pt-3 border-t border-white/10">
                    {(bn ? tier.featuresBn : tier.featuresEn).map((feat) => (
                      <li key={feat} className="text-xs text-zinc-200 flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-[#10b981] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-5 mt-5 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => openCheckoutForPlan(tier.id)}
                    className={`w-full h-11 px-4 rounded-md text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                      isPopular
                        ? 'bg-[#e11d48] hover:bg-[#be123c] text-white'
                        : 'bg-[#050507] hover:bg-[#101018] border border-white/20 text-white'
                    }`}
                  >
                    <span>
                      {isCurrent
                        ? bn
                          ? 'বর্তমান প্ল্যান · আপগ্রেড / নবায়ন'
                          : 'Active Plan · Renew / Upgrade'
                        : bn
                          ? 'এখনই শুরু করুন'
                          : 'Get Started'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Capability Strip (Platform Modules Wired to This SaaS License) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
        <button
          type="button"
          onClick={() =>
            dispatch({
              type: 'SET_NAV',
              payload: { nav: 'Online Store', subView: 'Live Customizer' },
            })
          }
          className="text-left rounded-lg bg-[#09090e] hover:bg-[#101018] border border-white/10 p-4 space-y-1.5 cursor-pointer transition-colors"
        >
          <Layers className="w-4 h-4 text-[#e11d48]" />
          <div className="text-xs font-bold text-white">
            {bn ? 'হেভি RAWx থিম স্টুডিও' : 'RAWx Heavy Theme Studio'}
          </div>
          <div className="text-[11px] text-zinc-400">
            {bn
              ? '১৮টি স্টেজ, ডিজাইন টোকেন ও সেলেবল JSON প্যাক এক্সপোর্ট'
              : '18 live stages, token controls & portable theme pack export'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'Eye of AI' })}
          className="text-left rounded-lg bg-[#09090e] hover:bg-[#101018] border border-white/10 p-4 space-y-1.5 cursor-pointer transition-colors"
        >
          <Camera className="w-4 h-4 text-[#facc15]" />
          <div className="text-xs font-bold text-white">
            {bn ? 'EYE OF AI ক্যামেরা ভিশন' : 'Eye of AI Camera Scanner'}
          </div>
          <div className="text-[11px] text-zinc-400">
            {bn
              ? 'GSM, হাইড ক্যালিপার ও SKU অটো-ডিটেকশন স্ক্যানার'
              : 'Real-time hide caliper, stitch QA & SKU draft scanner'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'Swarm Focus' })}
          className="text-left rounded-lg bg-[#09090e] hover:bg-[#101018] border border-white/10 p-4 space-y-1.5 cursor-pointer transition-colors"
        >
          <Zap className="w-4 h-4 text-[#10b981]" />
          <div className="text-xs font-bold text-white">
            {bn ? '৬-এজেন্ট সোয়ার্ম ও লোকাল ব্রেন' : '6-Agent Swarm + Local Brain'}
          </div>
          <div className="text-[11px] text-zinc-400">
            {bn
              ? 'অফলাইন <২০ms ডিরেক্টিভ ইঞ্জিন ও অটো-কিউএ ভ্যালিডেশন'
              : 'Offline <20ms reasoning connected directly to locked records'}
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            dispatch({
              type: 'OPEN_LIVE_BROWSER',
              payload: { open: true, siteId: 'rawx_storefront' },
            })
          }
          className="text-left rounded-lg bg-[#09090e] hover:bg-[#101018] border border-white/10 p-4 space-y-1.5 cursor-pointer transition-colors"
        >
          <Globe className="w-4 h-4 text-zinc-200" />
          <div className="text-xs font-bold text-white">
            {bn ? 'ইন-অ্যাপ লাইভ ব্রাউজার স্টেজ' : 'Native Live Browser Stage'}
          </div>
          <div className="text-[11px] text-zinc-400">
            {bn
              ? 'rawx, b2b, shop ও arutemika ডোমেইন তাৎক্ষণিক দেখুন'
              : 'Inspect rawx, b2b, shop & arutemika live in one click'}
          </div>
        </button>
      </section>

      {/* Quiet Signature Footer */}
      <footer className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-zinc-500">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-3.5 h-3.5 text-[#10b981]" />
          <span>HANDS &amp; HEAD · RAWx Commerce OS · Nagad + PayPal + Webhook API</span>
        </div>
        <span>ARCH // RAKIB HIMON</span>
      </footer>
    </div>
  );
};
