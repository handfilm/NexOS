export type {
  BillingInvoice,
  GoogleAccountProfile,
  PaymentGateway,
  ProSyncSnapshotPayload,
  SaaSPlanId,
  SaaSPlanTier,
  StoreTenant,
} from './platform';

import { PaymentGateway, SaaSPlanId } from './platform';

export type SubscriptionStatus = 'active' | 'trialing' | 'past_due';

export type FeatureGateKey =
  | 'multi_store'
  | 'full_sections'
  | 'pro_sync'
  | 'read_iq'
  | 'nagad_paypal'
  | 'swarm_6_agent'
  | 'white_label_export'
  | 'shopify_graphql';

export interface FeatureGateEvaluation {
  allowed: boolean;
  gate: FeatureGateKey;
  requiredPlan: SaaSPlanId;
  reasonEn: string;
  reasonBn: string;
}

export type PaymentVerificationMode = 'sandbox' | 'live';

export interface NagadVerifyRequest {
  planId: SaaSPlanId;
  tenantId: string;
  tenantName: string;
  orderRef: string;
  senderPhone: string;
  trxId: string;
  amountBdt: number;
  mode: PaymentVerificationMode;
}

export interface NagadVerifyResponse {
  ok: boolean;
  gateway: PaymentGateway;
  verified: boolean;
  orderRef: string;
  trxId: string;
  payerAccount: string;
  amountBdt: number;
  amountUsd: number;
  invoiceNumber: string;
  verifiedAt: string;
  expiresAt: string;
  mode: PaymentVerificationMode;
  message?: string;
  error?: string;
}

export interface PayPalCaptureRequest {
  planId: SaaSPlanId;
  tenantId: string;
  tenantName: string;
  payerEmail: string;
  amountBdt: number;
  amountUsd: number;
  mode: PaymentVerificationMode;
}

export interface PayPalCaptureResponse {
  ok: boolean;
  gateway: PaymentGateway;
  verified: boolean;
  captureId: string;
  payerAccount: string;
  amountBdt: number;
  amountUsd: number;
  invoiceNumber: string;
  verifiedAt: string;
  expiresAt: string;
  mode: PaymentVerificationMode;
  message?: string;
  error?: string;
}

export type ShopifySyncMode = 'dry_run' | 'live_graphql' | 'headless_webhook';

export interface ShopifyBridgeConfig {
  shopDomain: string;
  apiVersion: string;
  mode: ShopifySyncMode;
  webhookUrl: string;
  lastSyncedAt: string | null;
  status: 'Standby' | 'Validated' | 'Synced' | 'Error';
}

export interface ShopifySyncLogEntry {
  id: string;
  timestamp: string;
  mode: ShopifySyncMode;
  shopDomain: string;
  productsCount: number;
  discountsCount: number;
  sectionsCount: number;
  status: 'Success' | 'Validated' | 'Error';
  message: string;
  operations: string[];
}

export interface CloudSyncTelemetry {
  status: 'firestore' | 'local_edge' | 'syncing' | 'error';
  uid: string | null;
  lastCloudSyncAt: string | null;
  syncedTenantsCount: number;
  notice: string | null;
}
