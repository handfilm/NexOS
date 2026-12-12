import { SAAS_PLANS } from '../data/seedPlatform';
import {
  BillingInvoice,
  NagadVerifyRequest,
  NagadVerifyResponse,
  PayPalCaptureRequest,
  PayPalCaptureResponse,
  SaaSPlanId,
  StoreTenant,
} from '../types/saas';

export const BDT_PER_USD = 120;
export const NAGAD_MERCHANT_WALLET = '01788-420109';

export function convertBdtToUsd(amountBdt: number): number {
  return Number((amountBdt / BDT_PER_USD).toFixed(2));
}

export function generateNagadOrderRef(tenantHandle: string): string {
  const prefix = (tenantHandle || 'HH').replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() || 'HH';
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `NGD-${prefix}-${rand}`;
}

export function computeNextExpiryIso(days = 30): string {
  const dt = new Date(Date.now() + days * 86400_000);
  return dt.toISOString().slice(0, 10);
}

export async function verifyNagadPayment(
  payload: NagadVerifyRequest
): Promise<NagadVerifyResponse> {
  const res = await fetch('/api/payments/nagad/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<NagadVerifyResponse>;
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `Nagad verification failed (HTTP ${res.status})`);
  }
  return data as NagadVerifyResponse;
}

export async function capturePayPalPayment(
  payload: PayPalCaptureRequest
): Promise<PayPalCaptureResponse> {
  const res = await fetch('/api/payments/paypal/capture', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<PayPalCaptureResponse>;
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `PayPal capture failed (HTTP ${res.status})`);
  }
  return data as PayPalCaptureResponse;
}

export function downloadInvoiceJsonReceipt(invoice: BillingInvoice, tenant: StoreTenant): void {
  if (typeof document === 'undefined') return;
  const plan = SAAS_PLANS.find((p) => p.id === invoice.planId);
  const receipt = {
    issuer: 'HANDS & HEAD · admin.handsandhead.com',
    signature: 'ARCH // RAKIB HIMON',
    vatCategory: 'Bangladesh Digital Commerce SaaS (VAT Exempt Export/Tech)',
    invoiceNumber: invoice.invoiceNumber,
    status: invoice.status,
    paidAt: invoice.paidAt,
    gateway: invoice.gateway.toUpperCase(),
    trxId: invoice.trxId,
    payerAccount: invoice.payerAccount,
    amountBdt: invoice.amountBdt,
    amountUsd: invoice.amountUsd,
    plan: {
      id: invoice.planId,
      name: invoice.planName,
      code: plan?.code || 'TIER',
    },
    tenant: {
      id: tenant.id,
      name: tenant.name,
      domain: tenant.domain,
      ownerEmail: tenant.ownerEmail,
    },
  };

  const blob = new Blob([JSON.stringify(receipt, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${invoice.invoiceNumber}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadPrintableInvoiceHtml(invoice: BillingInvoice, tenant: StoreTenant): void {
  if (typeof document === 'undefined') return;
  const escapeHtml = (v: string) =>
    v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(invoice.invoiceNumber)} · HANDS &amp; HEAD</title>
<style>
  body { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; background: #050507; color: #f4f4f5; padding: 32px; font-style: normal; }
  .card { max-width: 680px; margin: 0 auto; background: #09090e; border: 1px solid rgba(255,255,255,0.15); border-radius: 10px; padding: 28px; }
  .row { display: flex; justify-content: space-between; margin: 10px 0; font-size: 13px; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 8px; }
  .brand { font-size: 18px; font-weight: 900; letter-spacing: -0.02em; }
  .gold { color: #facc15; }
  .green { color: #10b981; }
</style>
</head>
<body>
  <div class="card">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;">
      <div class="brand">HANDS &amp; HEAD <span class="gold">RAWx</span></div>
      <div class="green" style="font-weight:700;">VERIFIED TAX/VAT RECEIPT</div>
    </div>
    <div class="row"><span>Invoice Number</span><strong>${escapeHtml(invoice.invoiceNumber)}</strong></div>
    <div class="row"><span>Merchant Tenant</span><strong>${escapeHtml(tenant.name)} (${escapeHtml(tenant.domain)})</strong></div>
    <div class="row"><span>Owner Email</span><span>${escapeHtml(tenant.ownerEmail)}</span></div>
    <div class="row"><span>Subscription Tier</span><strong class="gold">${escapeHtml(invoice.planName)}</strong></div>
    <div class="row"><span>Gateway</span><strong>${escapeHtml(invoice.gateway.toUpperCase())}</strong></div>
    <div class="row"><span>TrxID / Reference</span><strong>${escapeHtml(invoice.trxId)}</strong></div>
    <div class="row"><span>Payer Account</span><span>${escapeHtml(invoice.payerAccount)}</span></div>
    <div class="row"><span>Total Paid</span><strong class="green">BDT ${invoice.amountBdt.toLocaleString()} / USD ${invoice.amountUsd.toFixed(2)}</strong></div>
    <div class="row"><span>Timestamp</span><span>${escapeHtml(invoice.paidAt)}</span></div>
    <div style="margin-top:20px;font-size:11px;color:#71717a;">admin.handsandhead.com · ARCH // RAKIB HIMON</div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${invoice.invoiceNumber}-receipt.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function getPlanDisplayPrice(planId: SaaSPlanId): { bdt: number; usd: number } {
  const plan = SAAS_PLANS.find((p) => p.id === planId) || SAAS_PLANS[0];
  return { bdt: plan.priceBdt, usd: plan.priceUsd };
}
