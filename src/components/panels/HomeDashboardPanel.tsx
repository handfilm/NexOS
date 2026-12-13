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
  Zap,
} from 'lucide-react';
import { updateVaultOrdersStatus, useRealDataVault } from '../../engine/realDataVault';
import { tr, trCategory, trDensity, trSectionName } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { BulkImportEntity, IngestionPipelineTab } from '../../types/scaleEnterprise';
import { getShellTokens } from '../layout/themeTokens';
import { RawxLiveActivityWidget } from '../rawx/RawxLiveActivityWidget';
import { BulkCsvImportModal } from '../sync/BulkCsvImportModal';
import { RealDataEmptyBanner } from '../sync/RealDataEmptyBanner';

export const HomeDashboardPanel: React.FC = () => {
  const { state, dispatch, catalog, resolveMedia } = useBuilderStore();
  const scale = useRealDataVault();
  const [importOpen, setImportOpen] = React.useState(false);
  const [importEntity, setImportEntity] = React.useState<BulkImportEntity>('customers');
  const [importPipeline, setImportPipeline] = React.useState<IngestionPipelineTab>('dropzone');
  const locale = state.locale;
  const t = getShellTokens(state.osVisualMode);

  const scopedOrders = useMemo(
    () =>
      state.activeBranch === 'ALL'
        ? scale.orders
        : scale.orders.filter((o) => o.branchId === state.activeBranch),
    [scale.orders, state.activeBranch]
  );

  const scopedProducts = useMemo(
    () =>
      state.activeBranch === 'ALL'
        ? scale.products
        : scale.products.filter((p) => p.branchId === state.activeBranch),
    [scale.products, state.activeBranch]
  );

  const unfulfilled = scopedOrders.filter((o) => {
    const st = (o.status || '').toLowerCase();
    const fs = (o.fulfillmentStatus || '').toLowerCase();
    return st !== 'completed' && st !== 'delivered' && fs !== 'delivered' && fs !== 'fulfilled';
  });
  const lowStock = scopedProducts.filter((p) => p.stock <= 20);
  const grossRevenue = scopedOrders.reduce((acc, o) => acc + o.totalBdt, 0);
  const homeSections = state.templates.Home;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className={`text-xl font-bold tracking-tight ${t.textPrimary}`}>
            {tr(locale, 'commandOverview')}
          </h1>
          <div className={`text-xs font-mono mt-0.5 ${t.textMuted}`}>
            {state.settings.primaryDomain} · {state.activeBranch} · {homeSections.length} {tr(locale, 'activeHomeSections')}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              dispatch({ type: 'SET_NAV', payload: { nav: 'Online Store', subView: 'AI Swarm' } })
            }
            title={tr(locale, 'swarmDeckTitle')}
            className={`px-3 py-2 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${t.secondaryBtn}`}
          >
            <Zap className="w-3.5 h-3.5 text-[#facc15]" />
            <span>{tr(locale, 'swarmDeckTitle')}</span>
          </button>
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_SHELL_MODE', payload: 'Section Marketplace' })}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${t.secondaryBtn}`}
          >
            <Layers className="w-3.5 h-3.5 text-[#facc15]" />
            {tr(locale, 'sectionMarketplaceBtn')}
          </button>
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_SHELL_MODE', payload: 'Theme & Section Customizer' })}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${t.primaryBtn}`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
            {tr(locale, 'liveCustomizerBtn')}
          </button>
        </div>
      </div>

      {scale.stats.totalRecords === 0 && (
        <RealDataEmptyBanner
          entity="all"
          onOpenPipeline={(pipe, ent) => {
            setImportPipeline(pipe);
            setImportEntity(ent || 'customers');
            setImportOpen(true);
          }}
        />
      )}

      {/* KPI Pulse */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`p-4 rounded-lg border ${t.border} ${t.surfaceBg}`}>
          <div className={`text-[11px] font-mono ${t.textMuted}`}>{tr(locale, 'grossPipeline')}</div>
          <div className={`text-2xl font-bold tabular-nums mt-1 ${t.textPrimary}`}>
            ৳{grossRevenue.toLocaleString()}
          </div>
          <div className="text-[11px] font-mono text-[#10b981] mt-1">
            {scopedOrders.length} {tr(locale, 'activeOrdersSuffix')} · {scale.stats.customersCount.toLocaleString()} CUST
          </div>
        </div>

        <div className={`p-4 rounded-lg border ${t.border} ${t.surfaceBg}`}>
          <div className={`text-[11px] font-mono ${t.textMuted}`}>{tr(locale, 'fulfillmentQueue')}</div>
          <div className={`text-2xl font-bold tabular-nums mt-1 ${t.textPrimary}`}>
            {unfulfilled.length}
          </div>
          <div className="text-[11px] font-mono text-[#facc15] mt-1">
            {tr(locale, 'awaitingDispatch')}
          </div>
        </div>

        <div className={`p-4 rounded-lg border ${t.border} ${t.surfaceBg}`}>
          <div className={`text-[11px] font-mono ${t.textMuted}`}>{tr(locale, 'conversionRate')}</div>
          <div className={`text-2xl font-bold tabular-nums mt-1 ${t.textPrimary}`}>
            {state.analytics.conversionRatePct}%
          </div>
          <div className={`text-[11px] font-mono mt-1 ${t.textSecondary}`}>
            {state.analytics.sessions30d.toLocaleString()} {tr(locale, 'sessions30dSuffix')}
          </div>
        </div>

        <div className={`p-4 rounded-lg border ${t.border} ${t.surfaceBg}`}>
          <div className={`text-[11px] font-mono ${t.textMuted}`}>{tr(locale, 'lowStockAlerts')}</div>
          <div className={`text-2xl font-bold tabular-nums mt-1 ${lowStock.length > 0 ? 'text-[#e11d48]' : t.textPrimary}`}>
            {lowStock.length}
          </div>
          <div className={`text-[11px] font-mono mt-1 ${t.textSecondary}`}>
            {tr(locale, 'thresholdUnits')}
          </div>
        </div>
      </div>

      {/* High-Contrast Visual Matrix Strip when Swarm Focus is active */}
      {state.osVisualMode === 'Swarm Focus' && (
        <div className="rounded-lg border border-[#e11d48]/40 bg-[#09090e] p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-[#e11d48] text-white text-[10px] font-mono font-bold">
                ◈ MATRIX
              </span>
              <span className="text-xs font-black tracking-tight text-white">
                HANDFILM × <span className="text-[#facc15]">RAWx</span>
              </span>
              <span className="text-[11px] font-mono text-zinc-500">
                ARCH // RAKIB HIMON
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => dispatch({ type: 'SHUFFLE_TEMPLATE_DRAMATIC' })}
                title={tr(locale, 'dramaticShuffleTitle')}
                aria-label={tr(locale, 'dramaticShuffleTitle')}
                className="w-7 h-7 rounded bg-[#0e0e15] border border-white/15 text-zinc-300 hover:text-[#facc15] text-xs font-mono flex items-center justify-center cursor-pointer"
              >
                ↻
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: 'SET_NAV', payload: { nav: 'Online Store', subView: 'AI Swarm' } })}
                title={tr(locale, 'swarmDeckTitle')}
                aria-label={tr(locale, 'swarmDeckTitle')}
                className="w-7 h-7 rounded bg-[#e11d48] text-white text-xs font-mono flex items-center justify-center cursor-pointer"
              >
                ✦
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {homeSections.slice(0, 6).map((sec) => {
              const media = resolveMedia(sec.media.primaryId);
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    dispatch({ type: 'SELECT_SECTION', payload: sec.id });
                    dispatch({ type: 'SET_SHELL_MODE', payload: 'Theme & Section Customizer' });
                  }}
                  className="group text-left rounded bg-[#050507] border border-white/10 hover:border-[#facc15]/60 overflow-hidden cursor-pointer transition-transform hover:-translate-y-0.5"
                >
                  <div className="relative h-20 bg-black overflow-hidden">
                    <img
                      src={media.url}
                      alt={sec.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/70 text-[9px] font-mono text-[#facc15]">
                      {sec.media.primaryId}
                    </span>
                  </div>
                  <div className="px-2 py-1.5">
                    <div className="text-[11px] font-bold text-white truncate">
                      {trSectionName(locale, sec.type, sec.name)}
                    </div>
                    <div className="text-[10px] font-mono text-zinc-500 truncate">
                      {sec.motionPreset}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Split: Order Snapshot + Quick Section Jumps */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Order & Fulfillment Snapshot */}
        <div className={`lg:col-span-7 rounded-lg border ${t.border} ${t.surfaceBg} overflow-hidden`}>
          <div className={`px-4 py-3 border-b ${t.border} flex items-center justify-between`}>
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#e11d48]" />
              <span className={`text-xs font-bold ${t.textPrimary}`}>{tr(locale, 'orderSnapshotTitle')}</span>
            </div>
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_NAV', payload: { nav: 'Orders' } })}
              title={tr(locale, 'ordersTitle')}
              aria-label={tr(locale, 'ordersTitle')}
              className={`p-1.5 rounded ${t.rowHover} ${t.textSecondary} cursor-pointer`}
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-white/5">
            {scopedOrders.length === 0 && (
              <div className="p-4 text-xs font-mono text-zinc-500">
                0 orders in IndexedDB vault. Connect or import Orders to display fulfillment queue.
              </div>
            )}
            {scopedOrders.slice(0, 5).map((ord) => {
              const nextStatus =
                ord.status === 'completed' || ord.status === 'Delivered' ? 'open' : 'completed';
              return (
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
                      {ord.source || ord.channel} · {ord.destination} · {ord.status || '—'}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className={`text-xs font-mono font-bold tabular-nums ${t.textPrimary}`}>
                      {ord.totalDisplay}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateVaultOrdersStatus([ord.id], nextStatus)}
                      title={nextStatus}
                      aria-label={`Set ${ord.orderNumber} to ${nextStatus}`}
                      className="opacity-70 group-hover:opacity-100 w-7 h-7 rounded border border-white/15 flex items-center justify-center text-[#facc15] hover:bg-[#e11d48] hover:text-white hover:border-[#e11d48] cursor-pointer transition-all"
                    >
                      <Play className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Quick Section Jumps & Storefront Pulse */}
        <div className={`lg:col-span-5 rounded-lg border ${t.border} ${t.surfaceBg} overflow-hidden flex flex-col justify-between`}>
          <div className={`px-4 py-3 border-b ${t.border} flex items-center justify-between`}>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#facc15]" />
              <span className={`text-xs font-bold ${t.textPrimary}`}>{tr(locale, 'quickSectionJumps')}</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => dispatch({ type: 'SHUFFLE_TEMPLATE_DRAMATIC' })}
                title={tr(locale, 'dramaticShuffleTitle')}
                aria-label={tr(locale, 'dramaticShuffleTitle')}
                className={`p-1.5 rounded ${t.rowHover} ${t.textSecondary} hover:text-[#facc15] cursor-pointer`}
              >
                <Shuffle className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: 'SET_SHELL_MODE', payload: 'Section Marketplace' })}
                title={tr(locale, 'sectionMarketplaceBtn')}
                aria-label={tr(locale, 'sectionMarketplaceBtn')}
                className={`p-1.5 rounded ${t.rowHover} ${t.textSecondary} hover:text-[#e11d48] cursor-pointer`}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="p-3 space-y-2">
            {catalog.slice(0, 5).map((sec, idx) => {
              const media = resolveMedia(state.mediaPool[idx % state.mediaPool.length].id);
              const secTitle = trSectionName(locale, sec.type, sec.name);
              return (
                <div
                  key={sec.type}
                  className={`group p-2 rounded-md border ${t.border} ${t.surfaceElevatedBg} flex items-center justify-between gap-3 transition-transform duration-150 hover:-translate-y-0.5`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={media.url}
                      alt={secTitle}
                      referrerPolicy="no-referrer"
                      className="w-12 h-9 rounded object-cover shrink-0 bg-black"
                    />
                    <div className="min-w-0">
                      <div className={`text-xs font-semibold truncate ${t.textPrimary}`}>{secTitle}</div>
                      <div className={`text-[11px] font-mono truncate ${t.textMuted}`}>
                        {trCategory(locale, sec.category, sec.categoryLabel)} · {trDensity(locale, sec.defaultDensity)}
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
                      title={secTitle}
                      aria-label={secTitle}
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
            <span className={`text-xs font-bold ${t.textPrimary}`}>{tr(locale, 'inventoryPulse')}</span>
          </div>
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_NAV', payload: { nav: 'Products' } })}
            title={tr(locale, 'productsTitle')}
            aria-label={tr(locale, 'productsTitle')}
            className={`p-1.5 rounded ${t.rowHover} ${t.textSecondary} cursor-pointer`}
          >
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {scopedProducts.length === 0 && (
            <div className="col-span-full p-4 rounded bg-[#050507] border border-white/10 text-xs font-mono text-zinc-500">
              0 product SKUs in IndexedDB vault. Connect or import Products to populate live inventory cards.
            </div>
          )}
          {scopedProducts.slice(0, 4).map((prod) => (
            <div
              key={prod.id}
              className={`group rounded-md border ${t.border} ${t.surfaceElevatedBg} overflow-hidden transition-transform duration-150 hover:-translate-y-0.5`}
            >
              <div className="relative h-28 bg-black overflow-hidden flex items-center justify-center">
                {prod.mediaUrl ? (
                  <img
                    src={prod.mediaUrl}
                    alt={prod.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <Package className="w-7 h-7 text-zinc-700" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[11px] font-mono text-white">
                  <span>{prod.sku}</span>
                  <span>{prod.gsmOrMm || prod.category}</span>
                </div>
              </div>
              <div className="p-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className={`text-xs font-semibold truncate ${t.textPrimary}`}>{prod.title}</div>
                  <div className={`text-[11px] font-mono tabular-nums ${t.textMuted}`}>
                    ৳{prod.priceBdt.toLocaleString()} · {prod.stock} {tr(locale, 'unitsLabel')}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live RAWx Activity Bridge */}
      <RawxLiveActivityWidget compact maxRows={5} />

      <BulkCsvImportModal
        open={importOpen}
        defaultEntity={importEntity}
        defaultPipeline={importPipeline}
        onClose={() => setImportOpen(false)}
      />
    </div>
  );
};
