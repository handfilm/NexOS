import React, { useMemo } from 'react';
import {
  ArrowUpRight,
  Layers,
  Maximize2,
  Package,
  Play,
  Plus,
  ShoppingBag,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import { useBuilderStore } from '../../store/builderStore';
import { getShellTokens } from '../layout/themeTokens';

export const HomeDashboardPanel: React.FC = () => {
  const { state, dispatch, catalog, resolveMedia } = useBuilderStore();
  const t = getShellTokens(state.osVisualMode);

  const scopedOrders = useMemo(
    () =>
      state.activeBranch === 'ALL'
        ? state.orders
        : state.orders.filter((o) => o.branchId === state.activeBranch),
    [state.orders, state.activeBranch]
  );

  const scopedProducts = useMemo(
    () =>
      state.activeBranch === 'ALL'
        ? state.products
        : state.products.filter((p) => p.branchId === state.activeBranch),
    [state.products, state.activeBranch]
  );

  const unfulfilled = scopedOrders.filter((o) => o.fulfillmentStatus !== 'Fulfilled');
  const lowStock = scopedProducts.filter((p) => p.stock <= 20);
  const grossRevenue = scopedOrders.reduce((acc, o) => acc + o.totalBdt, 0);
  const homeSections = state.templates.Home;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className={`text-xl font-bold tracking-tight ${t.textPrimary}`}>
            Command Overview
          </h1>
          <div className={`text-xs font-mono mt-0.5 ${t.textMuted}`}>
            {state.settings.primaryDomain} · {state.activeBranch} · {homeSections.length} Active Home Sections
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_SHELL_MODE', payload: 'Section Marketplace' })}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${t.secondaryBtn}`}
          >
            <Layers className="w-3.5 h-3.5 text-[#facc15]" />
            Section Marketplace
          </button>
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_SHELL_MODE', payload: 'Theme & Section Customizer' })}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${t.primaryBtn}`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Live Customizer
          </button>
        </div>
      </div>

      {/* KPI Pulse */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`p-4 rounded-lg border ${t.border} ${t.surfaceBg}`}>
          <div className={`text-[11px] font-mono ${t.textMuted}`}>Gross Pipeline</div>
          <div className={`text-2xl font-bold tabular-nums mt-1 ${t.textPrimary}`}>
            ৳{grossRevenue.toLocaleString()}
          </div>
          <div className="text-[11px] font-mono text-[#10b981] mt-1">
            +18.4% · {scopedOrders.length} active orders
          </div>
        </div>

        <div className={`p-4 rounded-lg border ${t.border} ${t.surfaceBg}`}>
          <div className={`text-[11px] font-mono ${t.textMuted}`}>Fulfillment Queue</div>
          <div className={`text-2xl font-bold tabular-nums mt-1 ${t.textPrimary}`}>
            {unfulfilled.length}
          </div>
          <div className="text-[11px] font-mono text-[#facc15] mt-1">
            Awaiting Dhaka / EU dispatch
          </div>
        </div>

        <div className={`p-4 rounded-lg border ${t.border} ${t.surfaceBg}`}>
          <div className={`text-[11px] font-mono ${t.textMuted}`}>Conversion Rate</div>
          <div className={`text-2xl font-bold tabular-nums mt-1 ${t.textPrimary}`}>
            {state.analytics.conversionRatePct}%
          </div>
          <div className={`text-[11px] font-mono mt-1 ${t.textSecondary}`}>
            {state.analytics.sessions30d.toLocaleString()} sessions · 30d
          </div>
        </div>

        <div className={`p-4 rounded-lg border ${t.border} ${t.surfaceBg}`}>
          <div className={`text-[11px] font-mono ${t.textMuted}`}>Low Stock Alerts</div>
          <div className={`text-2xl font-bold tabular-nums mt-1 ${lowStock.length > 0 ? 'text-[#e11d48]' : t.textPrimary}`}>
            {lowStock.length}
          </div>
          <div className={`text-[11px] font-mono mt-1 ${t.textSecondary}`}>
            Threshold ≤ 20 units
          </div>
        </div>
      </div>

      {/* Main Split: Order Snapshot + Quick Section Jumps */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Order & Fulfillment Snapshot */}
        <div className={`lg:col-span-7 rounded-lg border ${t.border} ${t.surfaceBg} overflow-hidden`}>
          <div className={`px-4 py-3 border-b ${t.border} flex items-center justify-between`}>
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#e11d48]" />
              <span className={`text-xs font-bold ${t.textPrimary}`}>Order &amp; Fulfillment Snapshot</span>
            </div>
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_NAV', payload: { nav: 'Orders' } })}
              title="Open Orders"
              aria-label="Open Orders"
              className={`p-1.5 rounded ${t.rowHover} ${t.textSecondary} cursor-pointer`}
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-white/5">
            {scopedOrders.slice(0, 5).map((ord) => (
              <div
                key={ord.id}
                className={`group px-4 py-3 flex items-center justify-between gap-3 ${t.rowHover} transition-colors`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold font-mono ${t.textPrimary}`}>
                      {ord.orderNumber}
                    </span>
                    <span className={`text-xs ${t.textSecondary} truncate`}>
                      {ord.company || ord.customerName}
                    </span>
                  </div>
                  <div className={`text-[11px] font-mono mt-0.5 ${t.textMuted} truncate`}>
                    {ord.channel} · {ord.destination} · {ord.fulfillmentStatus}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className={`text-xs font-mono font-bold tabular-nums ${t.textPrimary}`}>
                    {ord.totalDisplay}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      dispatch({
                        type: 'UPDATE_ORDER_STATUS',
                        payload: {
                          id: ord.id,
                          status: ord.fulfillmentStatus === 'Fulfilled' ? 'In Transit' : 'Fulfilled',
                        },
                      })
                    }
                    title={ord.fulfillmentStatus === 'Fulfilled' ? 'Mark In Transit' : 'Mark Fulfilled'}
                    aria-label="Toggle fulfillment"
                    className="opacity-70 group-hover:opacity-100 w-7 h-7 rounded border border-white/15 flex items-center justify-center text-[#facc15] hover:bg-[#e11d48] hover:text-white hover:border-[#e11d48] cursor-pointer transition-all"
                  >
                    <Play className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Section Jumps & Storefront Pulse */}
        <div className={`lg:col-span-5 rounded-lg border ${t.border} ${t.surfaceBg} overflow-hidden flex flex-col justify-between`}>
          <div className={`px-4 py-3 border-b ${t.border} flex items-center justify-between`}>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#facc15]" />
              <span className={`text-xs font-bold ${t.textPrimary}`}>Quick Section Jumps</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => dispatch({ type: 'SHUFFLE_TEMPLATE_DRAMATIC' })}
                title="Dramatic media shuffle"
                aria-label="Dramatic media shuffle"
                className={`p-1.5 rounded ${t.rowHover} ${t.textSecondary} hover:text-[#facc15] cursor-pointer`}
              >
                <Shuffle className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: 'SET_SHELL_MODE', payload: 'Section Marketplace' })}
                title="Browse all 18 sections"
                aria-label="Browse all sections"
                className={`p-1.5 rounded ${t.rowHover} ${t.textSecondary} hover:text-[#e11d48] cursor-pointer`}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="p-3 space-y-2">
            {catalog.slice(0, 5).map((sec, idx) => {
              const media = resolveMedia(state.mediaPool[idx % state.mediaPool.length].id);
              return (
                <div
                  key={sec.type}
                  className={`group p-2 rounded-md border ${t.border} ${t.surfaceElevatedBg} flex items-center justify-between gap-3 transition-transform duration-150 hover:-translate-y-0.5`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={media.url}
                      alt={sec.name}
                      referrerPolicy="no-referrer"
                      className="w-12 h-9 rounded object-cover shrink-0 bg-black"
                    />
                    <div className="min-w-0">
                      <div className={`text-xs font-semibold truncate ${t.textPrimary}`}>{sec.name}</div>
                      <div className={`text-[11px] font-mono truncate ${t.textMuted}`}>
                        {sec.categoryLabel} · {sec.defaultDensity}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 opacity-75 group-hover:opacity-100 transition-opacity shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        dispatch({ type: 'ADD_SECTION', payload: { def: sec, targetTemplate: 'Home' } });
                        dispatch({ type: 'SET_SHELL_MODE', payload: 'Theme & Section Customizer' });
                      }}
                      title={`Insert ${sec.name} and edit`}
                      aria-label={`Insert ${sec.name}`}
                      className="w-7 h-7 rounded bg-[#e11d48] text-white flex items-center justify-center cursor-pointer hover:scale-105 transition-transform"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Active Catalog Pulse */}
      <div className={`rounded-lg border ${t.border} ${t.surfaceBg} p-4`}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-[#e11d48]" />
            <span className={`text-xs font-bold ${t.textPrimary}`}>RAWx &amp; Leather Inventory Pulse</span>
          </div>
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_NAV', payload: { nav: 'Products' } })}
            title="Open Products"
            aria-label="Open Products"
            className={`p-1.5 rounded ${t.rowHover} ${t.textSecondary} cursor-pointer`}
          >
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {scopedProducts.slice(0, 4).map((prod) => {
            const media = resolveMedia(prod.mediaId);
            return (
              <div
                key={prod.id}
                className={`group rounded-md border ${t.border} ${t.surfaceElevatedBg} overflow-hidden transition-transform duration-150 hover:-translate-y-0.5`}
              >
                <div className="relative h-28 bg-black overflow-hidden">
                  <img
                    src={media.url}
                    alt={prod.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                  <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[11px] font-mono text-white">
                    <span>{prod.sku}</span>
                    <span>{prod.gsmOrMm}</span>
                  </div>
                </div>
                <div className="p-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className={`text-xs font-semibold truncate ${t.textPrimary}`}>{prod.title}</div>
                    <div className={`text-[11px] font-mono tabular-nums ${t.textMuted}`}>
                      ৳{prod.priceBdt.toLocaleString()} · {prod.stock} units
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
