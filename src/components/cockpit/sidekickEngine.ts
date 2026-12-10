import { ShopifyModuleId } from './shopifyCockpitConfig';
import { AdminPersistedState } from './adminStateStore';
import { OrderRecord } from '../../lib/persistence';

export interface SidekickActionSuggestion {
  label: string;
  actionType: 'navigate' | 'fulfill_orders' | 'capture_payments' | 'run_swarm' | 'open_theme_customizer' | 'open_quick_sale' | 'open_techpack';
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

  const pendingOrders = ctx.orders.filter(
    (o) => String(o.fulfillmentStatus || 'unfulfilled').toLowerCase() !== 'fulfilled'
  );
  const unpaidOrders = ctx.orders.filter(
    (o) => String(o.paymentStatus || 'unpaid').toLowerCase() !== 'paid'
  );
  const lowStock = ctx.adminState.products.filter((p) => p.available <= 20);

  if (lower.includes('fulfill') || lower.includes('dispatch') || lower.includes('ship')) {
    actions.push({ label: `Fulfill ${pendingOrders.length || 3} pending orders`, actionType: 'fulfill_orders' });
    actions.push({ label: 'Open Orders view', actionType: 'navigate', targetMod: 'ORDERS', subTab: 'orders' });
    return {
      id: `sk-${Date.now()}`,
      role: 'assistant',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      text: `Found ${pendingOrders.length} unfulfilled order(s) ready for Dhaka courier or export dispatch. You can fulfill them directly below or inspect line items in Orders.`,
      actions,
    };
  }

  if (lower.includes('capture') || lower.includes('payment') || lower.includes('cod')) {
    actions.push({ label: `Capture ${unpaidOrders.length || 2} pending payments`, actionType: 'capture_payments' });
    actions.push({ label: 'Open Finance & COD Ledger', actionType: 'navigate', targetMod: 'FINANCE' });
    return {
      id: `sk-${Date.now()}`,
      role: 'assistant',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      text: `${unpaidOrders.length} order(s) currently have authorized or COD balances awaiting settlement capture. Click below to capture payments or audit carrier payouts.`,
      actions,
    };
  }

  if (lower.includes('theme') || lower.includes('customizer') || lower.includes('storefront') || lower.includes('page')) {
    actions.push({ label: 'Open Theme Customizer', actionType: 'open_theme_customizer' });
    actions.push({ label: 'Manage Pages & SEO', actionType: 'navigate', targetMod: 'ONLINE_STORE', subTab: 'pages' });
    return {
      id: `sk-${Date.now()}`,
      role: 'assistant',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      text: `Dawn Atelier Pro is currently live. You can edit sections, Custom Liquid blocks, and mobile layout directly in the Theme Customizer.`,
      actions,
    };
  }

  if (lower.includes('stock') || lower.includes('inventory') || lower.includes('purchase order') || lower.includes('po')) {
    actions.push({ label: 'Review Inventory Matrix', actionType: 'navigate', targetMod: 'PRODUCTS', subTab: 'inventory' });
    actions.push({ label: 'Create Purchase Order', actionType: 'navigate', targetMod: 'PRODUCTS', subTab: 'purchase_orders' });
    actions.push({ label: 'Open Tech-Pack PO Engine', actionType: 'open_techpack' });
    return {
      id: `sk-${Date.now()}`,
      role: 'assistant',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      text: `${lowStock.length} SKU(s) are below the 20-unit restock threshold (${lowStock.map((p) => p.sku).join(', ') || 'None'}). Recommend creating a replenishment Purchase Order with Bengal Tannery & Craft Ltd.`,
      actions,
    };
  }

  if (lower.includes('swarm') || lower.includes('agent')) {
    actions.push({ label: 'Run 6-Agent Operations Swarm', actionType: 'run_swarm' });
    actions.push({ label: 'Open Agentic Hub', actionType: 'navigate', targetMod: 'AGENTIC' });
    return {
      id: `sk-${Date.now()}`,
      role: 'assistant',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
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
          productsCount: ctx.adminState.products.length,
          lowStockCount: lowStock.length,
          customersCount: ctx.customersCount,
        },
      }),
    });
    const data = await res.json().catch(() => null);
    if (data?.text) {
      return {
        id: `sk-${Date.now()}`,
        role: 'assistant',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        text: String(data.text).replace(/\*\*/g, ''),
        actions: [
          { label: 'View Orders', actionType: 'navigate', targetMod: 'ORDERS', subTab: 'orders' },
          { label: 'View Analytics', actionType: 'navigate', targetMod: 'ANALYTICS', subTab: 'analytics' },
        ],
      };
    }
  } catch {}

  return {
    id: `sk-${Date.now()}`,
    role: 'assistant',
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    text: `Sidekick reviewed "${prompt}". Store snapshot: ${ctx.orders.length} active orders, ${ctx.adminState.products.length} catalog SKUs (${lowStock.length} low stock), and ${ctx.customersCount.toLocaleString()} patron profiles.`,
    actions: [
      { label: 'Open Orders', actionType: 'navigate', targetMod: 'ORDERS', subTab: 'orders' },
      { label: 'Open Products', actionType: 'navigate', targetMod: 'PRODUCTS', subTab: 'products' },
      { label: 'Open Theme Customizer', actionType: 'open_theme_customizer' },
    ],
  };
}
