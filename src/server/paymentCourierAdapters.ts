import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export type PaymentProviderId = 'sslcommerz' | 'bkash' | 'nagad' | 'stripe' | 'cod';
export type CourierProviderId = 'steadfast' | 'pathao' | 'redx' | 'dhl' | 'fedex';

export function getServerGatewayReadiness() {
  const payments = {
    sslcommerz: Boolean(process.env['SSLCOMMERZ_STORE_ID'] && process.env['SSLCOMMERZ_STORE_PASSWD']),
    bkash: Boolean(process.env['BKASH_APP_KEY'] && process.env['BKASH_APP_SECRET']),
    nagad: Boolean(process.env['NAGAD_MERCHANT_NUMBER'] && process.env['NAGAD_MERCHANT_PRIVATE_KEY']),
    stripe: Boolean(process.env['STRIPE_SECRET_KEY']),
  };
  const couriers = {
    steadfast: Boolean(process.env['STEADFAST_API_KEY'] && process.env['STEADFAST_SECRET_KEY']),
    pathao: Boolean(process.env['PATHAO_CLIENT_ID'] && process.env['PATHAO_CLIENT_SECRET']),
    redx: Boolean(process.env['REDX_API_TOKEN']),
    dhl: Boolean(process.env['DHL_API_KEY']),
    fedex: Boolean(process.env['FEDEX_CLIENT_ID'] && process.env['FEDEX_CLIENT_SECRET']),
  };
  return {
    ...payments,
    ...couriers,
    payments,
    couriers,
  };
}

export async function initiatePaymentSession(params: {
  provider: PaymentProviderId;
  orderId: string;
  orderNumber: string;
  amountMinor: number;
  currency: string;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  originUrl: string;
}) {
  const { provider, orderId, orderNumber, amountMinor, currency, customerName, customerPhone, originUrl } = params;

  if (provider === 'cod') {
    return {
      mode: 'live' as const,
      gatewayRef: `COD-${orderNumber}`,
      sessionId: `COD-${orderNumber}`,
      checkoutUrl: null,
      clientSecret: null,
      status: 'cod_confirmed',
      message: 'COD booking confirmed',
    };
  }

  if (provider === 'stripe' && process.env['STRIPE_SECRET_KEY']) {
    const stripeRes = await fetch('https://api.stripe.com/v1/payment_intents', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env['STRIPE_SECRET_KEY']}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        amount: String(Math.max(50, Math.round(amountMinor))),
        currency: currency.toLowerCase(),
        'metadata[orderId]': orderId,
        'metadata[orderNumber]': orderNumber,
      }),
    });
    if (stripeRes.ok) {
      const pi = (await stripeRes.json()) as { id: string; client_secret?: string };
      return {
        mode: 'live' as const,
        gatewayRef: pi.id,
        sessionId: pi.id,
        checkoutUrl: null,
        clientSecret: pi.client_secret || null,
        status: 'requires_payment_method',
        message: 'Stripe PaymentIntent initiated',
      };
    }
  }

  if (
    provider === 'sslcommerz' &&
    process.env['SSLCOMMERZ_STORE_ID'] &&
    process.env['SSLCOMMERZ_STORE_PASSWD']
  ) {
    const sslBody = new URLSearchParams({
      store_id: process.env['SSLCOMMERZ_STORE_ID'],
      store_passwd: process.env['SSLCOMMERZ_STORE_PASSWD'],
      total_amount: String((amountMinor / 100).toFixed(2)),
      currency: currency || 'BDT',
      tran_id: orderNumber,
      success_url: `${originUrl}/api/v1/webhooks/payments/sslcommerz?orderId=${orderId}`,
      fail_url: `${originUrl}/?payment=failed`,
      cancel_url: `${originUrl}/?payment=cancelled`,
      cus_name: customerName || 'Customer',
      cus_email: params.customerEmail || 'buyer@handsandhead.com',
      cus_phone: customerPhone || '01700000000',
      shipping_method: 'Courier',
      product_name: `Order ${orderNumber}`,
      product_category: 'Commerce',
      product_profile: 'general',
    });
    const sslRes = await fetch('https://securepay.sslcommerz.com/gwprocess/v4/api.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: sslBody,
    });
    if (sslRes.ok) {
      const data = (await sslRes.json()) as { status?: string; GatewayPageURL?: string; sessionkey?: string };
      if (data.status === 'SUCCESS' && data.GatewayPageURL) {
        return {
          mode: 'live' as const,
          gatewayRef: data.sessionkey || orderNumber,
          sessionId: data.sessionkey || orderNumber,
          checkoutUrl: data.GatewayPageURL,
          redirectUrl: data.GatewayPageURL,
          clientSecret: null,
          status: 'redirect_ready',
          message: 'SSLCommerz hosted checkout ready',
        };
      }
    }
  }

  // Deterministic Sandbox Gateway Session when live merchant credentials are not yet supplied
  const ref = `${provider.toUpperCase()}-${randomBytes(4).toString('hex').toUpperCase()}`;
  return {
    mode: 'sandbox' as const,
    gatewayRef: ref,
    sessionId: ref,
    checkoutUrl: null,
    clientSecret: `sandbox_secret_${ref}`,
    status: 'sandbox_ready',
    message: `${provider.toUpperCase()} sandbox session ready`,
  };
}

export function verifyStripeWebhookSignature(
  rawBody: string,
  signatureHeader: string | undefined,
  secret: string | undefined
): boolean {
  if (!secret || !signatureHeader) return false;
  try {
    const parts = signatureHeader.split(',').reduce<Record<string, string>>((acc, part) => {
      const [k, v] = part.split('=');
      if (k && v) acc[k.trim()] = v.trim();
      return acc;
    }, {});
    const timestamp = parts['t'];
    const v1 = parts['v1'];
    if (!timestamp || !v1) return false;
    const expected = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex');
    const a = Buffer.from(v1, 'hex');
    const b = Buffer.from(expected, 'hex');
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function quoteCourierRates(params: {
  destinationCountry: string;
  city: string;
  weightKg: number;
}) {
  const isBd =
    params.destinationCountry.trim().toUpperCase() === 'BD' ||
    params.destinationCountry.toLowerCase().includes('bangladesh');
  const cleanCity = params.city.trim().toLowerCase();
  const inDhaka = cleanCity.includes('dhaka') || cleanCity.includes('gulshan') || cleanCity.includes('banani') || cleanCity.includes('dhanmondi');
  const weight = Math.max(0.5, params.weightKg || 1);
  const readiness = getServerGatewayReadiness();

  if (isBd) {
    const base = inDhaka ? 80 : 140;
    return [
      {
        provider: 'steadfast' as const,
        label: 'Steadfast Courier',
        scope: 'domestic_bd' as const,
        eta: inDhaka ? '24h Dhaka' : '48-72h BD',
        estimatedDays: inDhaka ? '24h Dhaka' : '48-72h BD',
        chargeMinor: base,
        currency: 'BDT' as const,
        mode: readiness.steadfast ? ('live' as const) : ('sandbox' as const),
      },
      {
        provider: 'pathao' as const,
        label: 'Pathao Courier',
        scope: 'domestic_bd' as const,
        eta: inDhaka ? 'Same-Day / 24h' : '48h BD',
        estimatedDays: inDhaka ? 'Same-Day / 24h' : '48h BD',
        chargeMinor: base + 10,
        currency: 'BDT' as const,
        mode: readiness.pathao ? ('live' as const) : ('sandbox' as const),
      },
      {
        provider: 'redx' as const,
        label: 'RedX Logistics',
        scope: 'domestic_bd' as const,
        eta: inDhaka ? '24-36h' : '72h BD',
        estimatedDays: inDhaka ? '24-36h' : '72h BD',
        chargeMinor: base - 5,
        currency: 'BDT' as const,
        mode: readiness.redx ? ('live' as const) : ('sandbox' as const),
      },
    ];
  }

  return [
    {
      provider: 'dhl' as const,
      label: 'DHL Express Worldwide',
      scope: 'global' as const,
      eta: '3-5 Business Days',
      estimatedDays: '3-5 Business Days',
      chargeMinor: Math.round(3200 + weight * 1100),
      currency: 'USD' as const,
      mode: readiness.dhl ? ('live' as const) : ('sandbox' as const),
    },
    {
      provider: 'fedex' as const,
      label: 'FedEx International Priority',
      scope: 'global' as const,
      eta: '3-6 Business Days',
      estimatedDays: '3-6 Business Days',
      chargeMinor: Math.round(2950 + weight * 1050),
      currency: 'USD' as const,
      mode: readiness.fedex ? ('live' as const) : ('sandbox' as const),
    },
  ];
}

export async function dispatchCourierBooking(params: {
  provider: CourierProviderId;
  orderNumber: string;
  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
  city: string;
  destinationCountry: string;
  codAmountMinor: number;
  weightKg: number;
}) {
  const isInternational = params.provider === 'dhl' || params.provider === 'fedex';

  if (
    params.provider === 'steadfast' &&
    process.env['STEADFAST_API_KEY'] &&
    process.env['STEADFAST_SECRET_KEY']
  ) {
    const res = await fetch('https://portal.packzy.com/api/v1/create_order', {
      method: 'POST',
      headers: {
        'Api-Key': process.env['STEADFAST_API_KEY'],
        'Secret-Key': process.env['STEADFAST_SECRET_KEY'],
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        invoice: params.orderNumber,
        recipient_name: params.recipientName,
        recipient_phone: params.recipientPhone,
        recipient_address: params.recipientAddress,
        cod_amount: Math.round(params.codAmountMinor / 100),
      }),
    });
    if (res.ok) {
      const json = (await res.json()) as { consignment?: { consignment_id?: number; tracking_code?: string } };
      if (json.consignment?.tracking_code) {
        return {
          mode: 'live' as const,
          consignmentId: String(json.consignment.consignment_id || json.consignment.tracking_code),
          trackingCode: json.consignment.tracking_code,
          chargeMinor: 8000,
          currency: 'BDT',
        };
      }
    }
  }

  const codePrefix = params.provider.toUpperCase().slice(0, 3);
  const trackingCode = `${codePrefix}-${randomBytes(4).toString('hex').toUpperCase()}`;
  const rates = quoteCourierRates({
    destinationCountry: params.destinationCountry,
    city: params.city,
    weightKg: params.weightKg,
  });
  const matchedRate = rates.find((r) => r.provider === params.provider) || rates[0];

  return {
    mode: 'sandbox' as const,
    consignmentId: `CNS-${trackingCode}`,
    trackingCode,
    chargeMinor: matchedRate ? matchedRate.chargeMinor : isInternational ? 3800 : 8000,
    currency: matchedRate ? matchedRate.currency : isInternational ? 'USD' : 'BDT',
  };
}
