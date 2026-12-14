import { relations } from 'drizzle-orm';
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  activeTenantId: text('active_tenant_id').default('hh-flagship'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const tenants = pgTable(
  'tenants',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    customDomain: text('custom_domain').unique(),
    domainVerified: boolean('domain_verified').default(false).notNull(),
    licensingMode: text('licensing_mode').default('saas').notNull(), // 'saas' | 'white_label' | 'self_hosted' | 'marketplace'
    agencyId: text('agency_id'),
    planId: text('plan_id').default('growth').notNull(), // 'starter' | 'growth' | 'pro_swarm'
    subscriptionStatus: text('subscription_status').default('active').notNull(),
    defaultCurrency: text('default_currency').default('BDT').notNull(),
    defaultLocale: text('default_locale').default('bn').notNull(),
    ownerUid: text('owner_uid').notNull(),
    ownerEmail: text('owner_email').notNull(),
    settingsJson: jsonb('settings_json').$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('tenants_domain_idx').on(table.customDomain)]
);

export const tenantMemberships = pgTable(
  'tenant_memberships',
  {
    id: serial('id').primaryKey(),
    tenantId: text('tenant_id')
      .references(() => tenants.id)
      .notNull(),
    userUid: text('user_uid'),
    email: text('email').notNull(),
    role: text('role').default('viewer').notNull(), // 'owner' | 'admin' | 'manager' | 'editor' | 'fulfillment' | 'cashier' | 'vendor' | 'viewer'
    active: boolean('active').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('tenant_memberships_tenant_email_idx').on(table.tenantId, table.email),
  ]
);

export const branches = pgTable(
  'branches',
  {
    id: text('id').primaryKey(),
    tenantId: text('tenant_id')
      .references(() => tenants.id)
      .notNull(),
    code: text('code').notNull(), // 'BD_D2C' | 'EU_WHOLESALE' | 'JP_EXPORT'
    name: text('name').notNull(),
    country: text('country').default('Bangladesh').notNull(),
    currency: text('currency').default('BDT').notNull(),
    isPosEnabled: boolean('is_pos_enabled').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('branches_tenant_code_idx').on(table.tenantId, table.code)]
);

export const products = pgTable(
  'products',
  {
    id: text('id').primaryKey(),
    tenantId: text('tenant_id')
      .references(() => tenants.id)
      .notNull(),
    sku: text('sku').notNull(),
    title: text('title').notNull(),
    handle: text('handle').notNull(),
    category: text('category').default('General').notNull(),
    collection: text('collection').default('Core').notNull(),
    brandMark: text('brand_mark').default('HANDS & HEAD').notNull(),
    priceBdt: integer('price_bdt').default(0).notNull(),
    fobUsdMinor: integer('fob_usd_minor').default(0).notNull(),
    vendorId: text('vendor_id'),
    status: text('status').default('active').notNull(),
    archived: boolean('archived').default(false).notNull(),
    metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('products_tenant_sku_idx').on(table.tenantId, table.sku)]
);

export const branchStock = pgTable(
  'branch_stock',
  {
    id: serial('id').primaryKey(),
    tenantId: text('tenant_id')
      .references(() => tenants.id)
      .notNull(),
    productId: text('product_id')
      .references(() => products.id)
      .notNull(),
    sku: text('sku').notNull(),
    branchCode: text('branch_code').notNull(),
    onHand: integer('on_hand').default(0).notNull(),
    reserved: integer('reserved').default(0).notNull(),
    safetyStock: integer('safety_stock').default(5).notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('branch_stock_tenant_sku_branch_idx').on(table.tenantId, table.sku, table.branchCode),
  ]
);

export const stockReservations = pgTable(
  'stock_reservations',
  {
    id: text('id').primaryKey(),
    tenantId: text('tenant_id')
      .references(() => tenants.id)
      .notNull(),
    checkoutSessionId: text('checkout_session_id').notNull(),
    productId: text('product_id').notNull(),
    sku: text('sku').notNull(),
    branchCode: text('branch_code').notNull(),
    qty: integer('qty').notNull(),
    status: text('status').default('active').notNull(), // 'active' | 'committed' | 'released' | 'expired'
    expiresAt: timestamp('expires_at').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('stock_res_session_idx').on(table.tenantId, table.checkoutSessionId)]
);

export const inventoryMovements = pgTable(
  'inventory_movements',
  {
    id: text('id').primaryKey(),
    tenantId: text('tenant_id')
      .references(() => tenants.id)
      .notNull(),
    productId: text('product_id').notNull(),
    sku: text('sku').notNull(),
    branchCode: text('branch_code').notNull(),
    delta: integer('delta').notNull(),
    previousQty: integer('previous_qty').notNull(),
    nextQty: integer('next_qty').notNull(),
    reason: text('reason').notNull(),
    actorEmail: text('actor_email'),
    refId: text('ref_id'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('inv_movements_tenant_sku_idx').on(table.tenantId, table.sku)]
);

export const customers = pgTable(
  'customers',
  {
    id: text('id').primaryKey(),
    tenantId: text('tenant_id')
      .references(() => tenants.id)
      .notNull(),
    numericIndex: integer('numeric_index').default(1).notNull(),
    name: text('name').notNull(),
    company: text('company'),
    email: text('email'),
    phone: text('phone'),
    canonicalPhone: text('canonical_phone'),
    addressLine1: text('address_line1'),
    city: text('city'),
    country: text('country'),
    segment: text('segment').default('retail-customer').notNull(),
    ordersCount: integer('orders_count').default(0).notNull(),
    lifetimeSpendBdt: bigint('lifetime_spend_bdt', { mode: 'number' }).default(0).notNull(),
    coreLocked: boolean('core_locked').default(false).notNull(),
    customFields: jsonb('custom_fields').$type<Record<string, string>>().default({}).notNull(),
    userClearedFields: jsonb('user_cleared_fields').$type<string[]>().default([]).notNull(),
    archived: boolean('archived').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('customers_tenant_idx').on(table.tenantId, table.numericIndex),
    index('customers_phone_idx').on(table.tenantId, table.canonicalPhone),
  ]
);

export const orders = pgTable(
  'orders',
  {
    id: text('id').primaryKey(),
    tenantId: text('tenant_id')
      .references(() => tenants.id)
      .notNull(),
    orderNumber: text('order_number').notNull(),
    customerId: text('customer_id'),
    customerName: text('customer_name').notNull(),
    customerPhone: text('customer_phone'),
    customerAddress: text('customer_address'),
    branchCode: text('branch_code').default('BD_D2C').notNull(),
    channel: text('channel').default('storefront').notNull(), // 'storefront' | 'pos' | 'b2b' | 'marketplace'
    currency: text('currency').default('BDT').notNull(),
    subtotalMinor: bigint('subtotal_minor', { mode: 'number' }).default(0).notNull(),
    discountMinor: bigint('discount_minor', { mode: 'number' }).default(0).notNull(),
    shippingMinor: bigint('shipping_minor', { mode: 'number' }).default(0).notNull(),
    taxMinor: bigint('tax_minor', { mode: 'number' }).default(0).notNull(),
    totalMinor: bigint('total_minor', { mode: 'number' }).default(0).notNull(),
    paymentStatus: text('payment_status').default('pending').notNull(),
    fulfillmentStatus: text('fulfillment_status').default('unfulfilled').notNull(),
    paymentMethod: text('payment_method').default('cod').notNull(),
    courierProvider: text('courier_provider'),
    trackingCode: text('tracking_code'),
    idempotencyKey: text('idempotency_key'),
    lineItemsJson: jsonb('line_items_json').$type<Array<Record<string, unknown>>>().default([]).notNull(),
    archived: boolean('archived').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('orders_tenant_num_idx').on(table.tenantId, table.orderNumber),
    uniqueIndex('orders_tenant_idem_idx').on(table.tenantId, table.idempotencyKey),
  ]
);

export const ledgerAccounts = pgTable(
  'ledger_accounts',
  {
    id: text('id').primaryKey(),
    tenantId: text('tenant_id')
      .references(() => tenants.id)
      .notNull(),
    code: text('code').notNull(), // 'CASH_CLEARING', 'MERCHANT_REVENUE', 'PLATFORM_FEE', 'VENDOR_PAYABLE', 'COURIER_COD'
    name: text('name').notNull(),
    accountType: text('account_type').notNull(), // 'asset' | 'liability' | 'revenue' | 'fee'
    currency: text('currency').default('BDT').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('ledger_accounts_tenant_code_cur_idx').on(table.tenantId, table.code, table.currency)]
);

export const ledgerEntries = pgTable(
  'ledger_entries',
  {
    id: text('id').primaryKey(),
    tenantId: text('tenant_id')
      .references(() => tenants.id)
      .notNull(),
    txGroupId: text('tx_group_id').notNull(),
    accountId: text('account_id')
      .references(() => ledgerAccounts.id)
      .notNull(),
    orderId: text('order_id'),
    debitMinor: bigint('debit_minor', { mode: 'number' }).default(0).notNull(),
    creditMinor: bigint('credit_minor', { mode: 'number' }).default(0).notNull(),
    currency: text('currency').default('BDT').notNull(),
    refType: text('ref_type').notNull(), // 'order_settlement' | 'vendor_split' | 'refund' | 'pos_sale' | 'payout'
    refId: text('ref_id').notNull(),
    memo: text('memo'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('ledger_entries_tenant_tx_idx').on(table.tenantId, table.txGroupId),
    index('ledger_entries_order_idx').on(table.orderId),
  ]
);

export const paymentTransactions = pgTable(
  'payment_transactions',
  {
    id: text('id').primaryKey(),
    tenantId: text('tenant_id')
      .references(() => tenants.id)
      .notNull(),
    orderId: text('order_id'),
    provider: text('provider').notNull(), // 'sslcommerz' | 'bkash' | 'nagad' | 'stripe' | 'cod'
    mode: text('mode').default('sandbox').notNull(), // 'live' | 'sandbox'
    status: text('status').default('initiated').notNull(), // 'initiated' | 'paid' | 'failed' | 'refunded'
    amountMinor: bigint('amount_minor', { mode: 'number' }).notNull(),
    currency: text('currency').default('BDT').notNull(),
    gatewayRef: text('gateway_ref'),
    trxId: text('trx_id'),
    rawVerified: boolean('raw_verified').default(false).notNull(),
    metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('payment_tx_tenant_order_idx').on(table.tenantId, table.orderId)]
);

export const webhookInbox = pgTable(
  'webhook_inbox',
  {
    id: text('id').primaryKey(),
    provider: text('provider').notNull(),
    eventId: text('event_id').notNull(),
    tenantId: text('tenant_id').default('hh-flagship').notNull(),
    signatureVerified: boolean('signature_verified').default(false).notNull(),
    status: text('status').default('received').notNull(), // 'received' | 'processed' | 'ignored' | 'failed'
    payloadJson: jsonb('payload_json').$type<Record<string, unknown>>().default({}).notNull(),
    receivedAt: timestamp('received_at').defaultNow().notNull(),
    processedAt: timestamp('processed_at'),
  },
  (table) => [uniqueIndex('webhook_inbox_provider_event_idx').on(table.provider, table.eventId)]
);

export const courierShipments = pgTable(
  'courier_shipments',
  {
    id: text('id').primaryKey(),
    tenantId: text('tenant_id')
      .references(() => tenants.id)
      .notNull(),
    orderId: text('order_id').notNull(),
    provider: text('provider').notNull(), // 'steadfast' | 'pathao' | 'redx' | 'dhl' | 'fedex'
    mode: text('mode').default('sandbox').notNull(),
    consignmentId: text('consignment_id').notNull(),
    trackingCode: text('tracking_code').notNull(),
    recipientName: text('recipient_name').notNull(),
    recipientPhone: text('recipient_phone').notNull(),
    recipientAddress: text('recipient_address').notNull(),
    destinationCountry: text('destination_country').default('BD').notNull(),
    chargeMinor: bigint('charge_minor', { mode: 'number' }).default(0).notNull(),
    codAmountMinor: bigint('cod_amount_minor', { mode: 'number' }).default(0).notNull(),
    currency: text('currency').default('BDT').notNull(),
    status: text('status').default('booked').notNull(),
    customsHsCodesJson: jsonb('customs_hs_codes_json').$type<Array<Record<string, unknown>>>().default([]).notNull(),
    labelUrl: text('label_url'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('courier_shipments_tenant_order_idx').on(table.tenantId, table.orderId)]
);

export const marketplaceVendors = pgTable(
  'marketplace_vendors',
  {
    id: text('id').primaryKey(),
    tenantId: text('tenant_id')
      .references(() => tenants.id)
      .notNull(),
    userUid: text('user_uid'),
    email: text('email').notNull(),
    storeName: text('store_name').notNull(),
    slug: text('slug').notNull(),
    commissionPct: numeric('commission_pct', { precision: 5, scale: 2 }).default('12.00').notNull(),
    status: text('status').default('approved').notNull(), // 'pending' | 'approved' | 'suspended'
    payoutBalanceMinor: bigint('payout_balance_minor', { mode: 'number' }).default(0).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('marketplace_vendors_tenant_slug_idx').on(table.tenantId, table.slug)]
);

export const vendorPayouts = pgTable('vendor_payouts', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id')
    .references(() => tenants.id)
    .notNull(),
  vendorId: text('vendor_id')
    .references(() => marketplaceVendors.id)
    .notNull(),
  amountMinor: bigint('amount_minor', { mode: 'number' }).notNull(),
  currency: text('currency').default('BDT').notNull(),
  status: text('status').default('completed').notNull(),
  reference: text('reference').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const posShifts = pgTable(
  'pos_shifts',
  {
    id: text('id').primaryKey(),
    tenantId: text('tenant_id')
      .references(() => tenants.id)
      .notNull(),
    branchCode: text('branch_code').default('BD_D2C').notNull(),
    registerName: text('register_name').default('Dhaka Flagship Counter 01').notNull(),
    cashierUid: text('cashier_uid').notNull(),
    cashierEmail: text('cashier_email').notNull(),
    openingCashMinor: bigint('opening_cash_minor', { mode: 'number' }).default(0).notNull(),
    closingCashMinor: bigint('closing_cash_minor', { mode: 'number' }),
    salesCount: integer('sales_count').default(0).notNull(),
    cashTotalMinor: bigint('cash_total_minor', { mode: 'number' }).default(0).notNull(),
    digitalTotalMinor: bigint('digital_total_minor', { mode: 'number' }).default(0).notNull(),
    status: text('status').default('open').notNull(), // 'open' | 'closed'
    openedAt: timestamp('opened_at').defaultNow().notNull(),
    closedAt: timestamp('closed_at'),
  },
  (table) => [index('pos_shifts_tenant_status_idx').on(table.tenantId, table.status)]
);

export const tenantGatewayConfigs = pgTable(
  'tenant_gateway_configs',
  {
    id: text('id').primaryKey(),
    tenantId: text('tenant_id')
      .references(() => tenants.id)
      .notNull(),
    category: text('category').notNull(), // 'payment' | 'courier' | 'domain' | 'license'
    provider: text('provider').notNull(), // 'sslcommerz' | 'bkash' | 'nagad' | 'stripe' | 'steadfast' | 'pathao' | 'redx' | 'dhl' | 'fedex'
    mode: text('mode').default('sandbox').notNull(),
    enabled: boolean('enabled').default(true).notNull(),
    publicConfigJson: jsonb('public_config_json').$type<Record<string, unknown>>().default({}).notNull(),
    hasCredentials: boolean('has_credentials').default(false).notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('gateway_cfg_tenant_provider_idx').on(table.tenantId, table.provider)]
);

export const syncOutboxEvents = pgTable(
  'sync_outbox_events',
  {
    id: text('id').primaryKey(),
    tenantId: text('tenant_id')
      .references(() => tenants.id)
      .notNull(),
    entityType: text('entity_type').notNull(), // 'order' | 'product' | 'stock' | 'rfq' | 'creative' | 'barcode'
    entityId: text('entity_id').notNull(),
    sourceTier: text('source_tier').default('vault').notNull(), // 'vault' | 'firestore' | 'sql' | 'pos'
    operation: text('operation').notNull(),
    payloadJson: jsonb('payload_json').$type<Record<string, unknown>>().default({}).notNull(),
    conflictDiffJson: jsonb('conflict_diff_json').$type<Record<string, unknown> | null>(),
    status: text('status').default('synced').notNull(), // 'pending' | 'synced' | 'conflict' | 'replayed'
    resolution: text('resolution'), // 'keep_sql' | 'keep_vault' | 'replay_outbox'
    actorEmail: text('actor_email'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('sync_outbox_tenant_status_idx').on(table.tenantId, table.status),
    index('sync_outbox_tenant_entity_idx').on(table.tenantId, table.entityType, table.entityId),
  ]
);

export const creativeAssets = pgTable(
  'creative_assets',
  {
    id: text('id').primaryKey(),
    tenantId: text('tenant_id')
      .references(() => tenants.id)
      .notNull(),
    sku: text('sku'),
    brandLine: text('brand_line').default('HANDS & HEAD').notNull(), // 'HANDS & HEAD' | 'RAWx' | 'Arutemika'
    arutemikaIsolated: boolean('arutemika_isolated').default(false).notNull(),
    assetKind: text('asset_kind').notNull(), // 'packshot' | 'cutout_png' | 'lookbook' | 'campaign_banner' | 'audio_clip' | 'video_clip'
    modelUsed: text('model_used').notNull(),
    titleEn: text('title_en').notNull(),
    titleBn: text('title_bn').notNull(),
    copyEn: text('copy_en'),
    copyBn: text('copy_bn'),
    mediaUrl: text('media_url').notNull(),
    mimeType: text('mime_type').default('image/png').notNull(),
    aspectRatio: text('aspect_ratio').default('1:1').notNull(),
    publishedSectionId: text('published_section_id'),
    publishedCollectionId: text('published_collection_id'),
    status: text('status').default('generated').notNull(), // 'generated' | 'published' | 'reverted'
    actorEmail: text('actor_email'),
    metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('creative_assets_tenant_brand_idx').on(table.tenantId, table.brandLine),
    index('creative_assets_tenant_sku_idx').on(table.tenantId, table.sku),
  ]
);

export const b2bRfqThreads = pgTable(
  'b2b_rfq_threads',
  {
    id: text('id').primaryKey(),
    tenantId: text('tenant_id')
      .references(() => tenants.id)
      .notNull(),
    rfqCode: text('rfq_code').notNull(),
    supplierId: text('supplier_id').notNull(),
    supplierName: text('supplier_name').notNull(),
    buyerCompany: text('buyer_company').notNull(),
    buyerEmail: text('buyer_email').notNull(),
    brandLine: text('brand_line').default('HANDS & HEAD').notNull(), // 'HANDS & HEAD' | 'RAWx' | 'Arutemika'
    arutemikaIsolated: boolean('arutemika_isolated').default(false).notNull(),
    sku: text('sku').notNull(),
    quantity: integer('quantity').notNull(),
    currency: text('currency').default('USD').notNull(), // 'USD' | 'EUR' | 'GBP' | 'JPY'
    targetUnitPriceMinor: bigint('target_unit_price_minor', { mode: 'number' }).default(0).notNull(),
    quotedUnitPriceMinor: bigint('quoted_unit_price_minor', { mode: 'number' }).default(0).notNull(),
    incoterm: text('incoterm').default('FOB Dhaka').notNull(),
    complianceTagsJson: jsonb('compliance_tags_json').$type<string[]>().default([]).notNull(),
    briefEn: text('brief_en').notNull(),
    briefBn: text('brief_bn').notNull(),
    messagesJson: jsonb('messages_json').$type<Array<Record<string, unknown>>>().default([]).notNull(),
    status: text('status').default('dispatched').notNull(), // 'draft' | 'dispatched' | 'counter_offer' | 'accepted' | 'po_converted'
    convertedOrderId: text('converted_order_id'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('b2b_rfq_tenant_code_idx').on(table.tenantId, table.rfqCode),
    index('b2b_rfq_tenant_status_idx').on(table.tenantId, table.status),
  ]
);

export const branchBarcodes = pgTable(
  'branch_barcodes',
  {
    id: text('id').primaryKey(),
    tenantId: text('tenant_id')
      .references(() => tenants.id)
      .notNull(),
    barcode: text('barcode').notNull(),
    productId: text('product_id').notNull(),
    sku: text('sku').notNull(),
    branchCode: text('branch_code').default('BD_D2C').notNull(),
    labelFormat: text('label_format').default('EAN13').notNull(),
    updatedByEmail: text('updated_by_email'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('branch_barcodes_tenant_code_branch_idx').on(table.tenantId, table.barcode, table.branchCode),
    index('branch_barcodes_tenant_sku_idx').on(table.tenantId, table.sku),
  ]
);

export const tenantsRelations = relations(tenants, ({ many }) => ({
  memberships: many(tenantMemberships),
  branches: many(branches),
  products: many(products),
  customers: many(customers),
  orders: many(orders),
}));
