import { ShopifyModuleId } from './shopifyCockpitConfig';
import { AdminPersistedState } from './adminStateStore';
import { OrderRecord } from '../../lib/persistence';

export interface SidekickActionSuggestion {
  label: string;
  actionType:
    | 'navigate'
    | 'fulfill_orders'
    | 'capture_payments'
    | 'run_swarm'
    | 'open_theme_customizer'
    | 'open_quick_sale'
    | 'open_techpack';
  targetMod?: ShopifyModuleId;
  subTab?: string;
}

export interface SidekickMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  actions?: SidekickActionSuggestion[];
}

export interface SidekickContext {
  orders: OrderRecord[];
  adminState: AdminPersistedState;
  customersCount: number;
}

export async function runSidekickPrompt(
  prompt: string,
  ctx: SidekickContext
): Promise<SidekickMessage> {
  const lower = prompt.toLowerCase();
  const actions: SidekickActionSuggestion[] = [];
  const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const activeOrders = ctx.orders.filter(
    (o) => String(o.status || '').toLowerCase() !== 'cancelled'
  );
  const pendingOrders = activeOrders.filter(
    (o) => String(o.fulfillmentStatus || 'unfulfilled').toLowerCase() !== 'fulfilled'
  );
  const unpaidOrders = activeOrders.filter((o) => {
    const pay = String(o.paymentStatus || 'unpaid').toLowerCase();
    return pay !== 'paid' && pay !== 'refunded';
  });
  const refundedOrders = ctx.orders.filter(
    (o) =>
      String(o.paymentStatus || '').toLowerCase() === 'refunded' ||
      String(o.paymentStatus || '').toLowerCase() === 'partially_refunded' ||
      Number((o as any).refundedBdt || 0) > 0
  );
  const netLiveSales = activeOrders.reduce(
    (sum, o: any) =>
      sum + Math.max(0, (Number(o.total || o.amount) || 0) - (Number(o.refundedBdt) || 0)),
    0
  );
  const activeProducts = ctx.adminState.products.filter((p) => p.status !== 'Archived');
  const lowStock = activeProducts.filter((p) => p.available <= 20);
  const openDrafts = ctx.adminState.draftOrders.filter((d) => d.status !== 'Completed');

  if (lower.includes('fulfill') || lower.includes('dispatch') || lower.includes('ship')) {
    if (pendingOrders.length > 0) {
      actions.push({
        label: `Fulfill ${pendingOrders.length} pending order${pendingOrders.length === 1 ? '' : 's'}`,
        actionType: 'fulfill_orders',
      });
    }
    actions.push({
      label: 'Open Orders workspace',
      actionType: 'navigate',
      targetMod: 'ORDERS',
      subTab: 'orders',
    });
    return {
      id: `sk-${Date.now()}`,
      role: 'assistant',
      timestamp: nowLabel,
      text:
        pendingOrders.length > 0
          ? `Found ${pendingOrders.length} active unfulfilled order(s) ready for Dhaka courier or export dispatch. Fulfilling here commits warehouse stock and records an immutable timeline event.`
          : 'All active orders are currently fulfilled. Open Orders to inspect carrier tracking or create a new shipment.',
      actions,
    };
  }

  if (lower.includes('capture') || lower.includes('payment') || lower.includes('cod')) {
    if (unpaidOrders.length > 0) {
      actions.push({
        label: `Capture ${unpaidOrders.length} pending payment${unpaidOrders.length === 1 ? '' : 's'}`,
        actionType: 'capture_payments',
      });
    }
    actions.push({
      label: 'Open Orders ledger',
      actionType: 'navigate',
      targetMod: 'ORDERS',
      subTab: 'orders',
    });
    actions.push({ label: 'Open Finance & COD Ledger', actionType: 'navigate', targetMod: 'FINANCE' });
    return {
      id: `sk-${Date.now()}`,
      role: 'assistant',
      timestamp: nowLabel,
      text:
        unpaidOrders.length > 0
          ? `${unpaidOrders.length} active order(s) currently have authorized, partial, or COD balances awaiting capture.`
          : 'All active orders are settled or refunded. Open Finance to inspect Steadfast, Pathao, and DHL payout ledgers.',
      actions,
    };
  }

  if (lower.includes('refund') || lower.includes('return') || lower.includes('cancel')) {
    const refundedBdt = refundedOrders.reduce(
      (s, o: any) => s + (Number(o.refundedBdt) || 0),
      0
    );
    actions.push({
      label: 'Inspect Orders & Timelines',
      actionType: 'navigate',
      targetMod: 'ORDERS',
      subTab: 'orders',
    });
    actions.push({
      label: 'Review Inventory Matrix',
      actionType: 'navigate',
      targetMod: 'PRODUCTS',
      subTab: 'inventory',
    });
    return {
      id: `sk-${Date.now()}`,
      role: 'assistant',
      timestamp: nowLabel,
      text: `${refundedOrders.length} order(s) include recorded refunds totaling ৳${refundedBdt.toLocaleString()}. Opening any order drawer lets you issue partial or full refunds with optional stock restock and tamper-evident audit logging.`,
      actions,
    };
  }

  if (lower.includes('create order') || lower.includes('new order') || lower.includes('draft')) {
    actions.push({
      label: 'Open Orders (+ Create order)',
      actionType: 'navigate',
      targetMod: 'ORDERS',
      subTab: 'orders',
    });
    actions.push({
      label: `View Drafts (${openDrafts.length})`,
      actionType: 'navigate',
      targetMod: 'ORDERS',
      subTab: 'drafts',
    });
    actions.push({ label: 'Launch Quick Sale POS', actionType: 'open_quick_sale' });
    return {
      id: `sk-${Date.now()}`,
      role: 'assistant',
      timestamp: nowLabel,
      text: `You have ${openDrafts.length} open draft order(s) ready to invoice or convert to live shipments. You can also build a multi-SKU order directly inside Orders.`,
      actions,
    };
  }

  if (
    lower.includes('revenue') ||
    lower.includes('sales') ||
    lower.includes('kpi') ||
    lower.includes('analytics') ||
    lower.includes('report')
  ) {
    const topProduct = [...activeProducts].sort((a, b) => (b.sales30d || 0) - (a.sales30d || 0))[0];
    actions.push({
      label: 'Open Analytics',
      actionType: 'navigate',
      targetMod: 'ANALYTICS',
      subTab: 'analytics',
    });
    actions.push({
      label: 'Open Live View',
      actionType: 'navigate',
      targetMod: 'ANALYTICS',
      subTab: 'live_view',
    });
    return {
      id: `sk-${Date.now()}`,
      role: 'assistant',
      timestamp: nowLabel,
      text: `Live order net sales: ৳${netLiveSales.toLocaleString()} across ${activeOrders.length} active order(s) (${pendingOrders.length} awaiting fulfillment). Top catalog SKU is ${topProduct?.title || 'Catalog item'} at ৳${(topProduct?.sales30d || 0).toLocaleString()} in 30d volume.`,
      actions,
    };
  }

  if (
    lower.includes('theme') ||
    lower.includes('customizer') ||
    lower.includes('storefront') ||
    lower.includes('page')
  ) {
    actions.push({ label: 'Open Theme Customizer', actionType: 'open_theme_customizer' });
    actions.push({
      label: 'Manage Pages & SEO',
      actionType: 'navigate',
      targetMod: 'ONLINE_STORE',
      subTab: 'pages',
    });
    return {
      id: `sk-${Date.now()}`,
      role: 'assistant',
      timestamp: nowLabel,
      text: `Dawn Atelier Pro is currently live. You can edit sections, Custom Liquid blocks, and mobile layout directly in the Theme Customizer.`,
      actions,
    };
  }

  if (
    lower.includes('stock') ||
    lower.includes('inventory') ||
    lower.includes('purchase order') ||
    lower.includes('po') ||
    lower.includes('product') ||
    lower.includes('sku')
  ) {
    actions.push({
      label: `Manage Products (${activeProducts.length})`,
      actionType: 'navigate',
      targetMod: 'PRODUCTS',
      subTab: 'products',
    });
    actions.push({
      label: 'Review Inventory Matrix',
      actionType: 'navigate',
      targetMod: 'PRODUCTS',
      subTab: 'inventory',
    });
    actions.push({
      label: 'Create Purchase Order',
      actionType: 'navigate',
      targetMod: 'PRODUCTS',
      subTab: 'purchase_orders',
    });
    return {
      id: `sk-${Date.now()}`,
      role: 'assistant',
      timestamp: nowLabel,
      text: `${activeProducts.length} active SKU(s) across ${ctx.adminState.collections.length} collections. ${lowStock.length} SKU(s) are below the 20-unit restock threshold (${lowStock.map((p) => p.sku).join(', ') || 'None'}).`,
      actions,
    };
  }

  if (lower.includes('swarm') || lower.includes('agent')) {
    actions.push({ label: 'Run 6-Agent Operations Swarm', actionType: 'run_swarm' });
    actions.push({ label: 'Open Agentic Hub', actionType: 'navigate', targetMod: 'AGENTIC' });
    return {
      id: `sk-${Date.now()}`,
      role: 'assistant',
      timestamp: nowLabel,
      text: `All 6 autonomous agents (Catalog Cleaner, Channel Router, Promo Launcher, B2B Quoter, SLA Watchdog, COD Reconciler) are standing by.`,
      actions,
    };
  }

  // Fallback: hit real /api/gemini/chat endpoint
  try {
    const res = await fetch('/api/gemini/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: prompt,
        context: {
          app: 'Hands & Head Shopify Admin Sidekick',
          productsCount: activeProducts.length,
          lowStockCount: lowStock.length,
          ordersCount: activeOrders.length,
          unfulfilledCount: pendingOrders.length,
          netLiveSales,
          customersCount: ctx.customersCount,
        },
      }),
    });
    const data = await res.json().catch(() => null);
    if (data?.text) {
      return {
        id: `sk-${Date.now()}`,
        role: 'assistant',
        timestamp: nowLabel,
        text: String(data.text).replace(/\*\*/g, ''),
        actions: [
          { label: 'View Orders', actionType: 'navigate', targetMod: 'ORDERS', subTab: 'orders' },
          { label: 'View Analytics', actionType: 'navigate', targetMod: 'ANALYTICS', subTab: 'analytics' },
        ],
      };
    }
  } catch {
    // fallback handled below
  }

  return {
    id: `sk-${Date.now()}`,
    role: 'assistant',
    timestamp: nowLabel,
    text: `Sidekick reviewed "${prompt}". Live snapshot: ${activeOrders.length} active order(s) (৳${netLiveSales.toLocaleString()} net, ${pendingOrders.length} unfulfilled), ${activeProducts.length} active SKUs (${lowStock.length} low stock), and ${ctx.customersCount.toLocaleString()} patron profiles.`,
    actions: [
      { label: 'Open Orders', actionType: 'navigate', targetMod: 'ORDERS', subTab: 'orders' },
      { label: 'Open Products', actionType: 'navigate', targetMod: 'PRODUCTS', subTab: 'products' },
      { label: 'Open Theme Customizer', actionType: 'open_theme_customizer' },
    ],
  };
}
