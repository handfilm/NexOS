import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Plus,
  Search,
  Globe,
  BarChart3,
  FileSpreadsheet,
  X,
  RotateCcw,
  Users,
  ShoppingCart,
  CreditCard,
} from 'lucide-react';
import { AnalyticsSubTab } from '../shopifyCockpitConfig';
import { AdminPersistedState } from '../adminStateStore';
import { OrderRecord } from '../../../lib/persistence';
import { LOCKED_CODEBASE_CORE } from '../../../data/lockedCodebaseCore';

export interface ShopifyAnalyticsWorkspaceProps {
  subTab: AnalyticsSubTab;
  onChangeSubTab: (t: AnalyticsSubTab) => void;
  orders: OrderRecord[];
  adminState: AdminPersistedState;
}

interface GlobeCity {
  id: string;
  city: string;
  country: string;
  lat: number;
  lon: number;
  visitors: number;
  status: string;
}

const CITY_COORDS: Record<string, { lat: number; lon: number; country: string }> = {
  dhaka: { lat: 23.81, lon: 90.41, country: 'Bangladesh' },
  chattogram: { lat: 22.35, lon: 91.78, country: 'Bangladesh' },
  chittagong: { lat: 22.35, lon: 91.78, country: 'Bangladesh' },
  sylhet: { lat: 24.89, lon: 91.87, country: 'Bangladesh' },
  rajshahi: { lat: 24.37, lon: 88.6, country: 'Bangladesh' },
  khulna: { lat: 22.84, lon: 89.54, country: 'Bangladesh' },
  gazipur: { lat: 24.0, lon: 90.42, country: 'Bangladesh' },
  narayanganj: { lat: 23.62, lon: 90.5, country: 'Bangladesh' },
  savar: { lat: 23.86, lon: 90.26, country: 'Bangladesh' },
};

interface ReportDefinition {
  id: string;
  name: string;
  category: 'Sales' | 'Acquisition' | 'Inventory' | 'B2B Export';
  lastViewed: string;
  metric: string;
  dimension: string;
  valueLabel: string;
}

export const ShopifyAnalyticsWorkspace: React.FC<ShopifyAnalyticsWorkspaceProps> = ({
  subTab,
  onChangeSubTab,
  orders,
  adminState,
}) => {
  const [dateRange, setDateRange] = useState<'Last 30 days' | 'Last 7 days' | 'Last 90 days'>('Last 30 days');
  const [compareMode, setCompareMode] = useState<'Previous period' | 'Previous year'>('Previous period');
  const [currency, setCurrency] = useState<'BDT' | 'USD' | 'EUR'>('BDT');

  const liveCities = useMemo<GlobeCity[]>(() => {
    const cityCounts = new Map<string, { city: string; country: string; count: number; openCount: number }>();
    LOCKED_CODEBASE_CORE.orders.forEach((o) => {
      const rawCity = (o.destination || '').split(',')[0]?.trim();
      if (!rawCity) return;
      const key = rawCity.toLowerCase();
      const prev = cityCounts.get(key) || { city: rawCity, country: 'Bangladesh', count: 0, openCount: 0 };
      prev.count += 1;
      if (o.status.toLowerCase() === 'open') prev.openCount += 1;
      cityCounts.set(key, prev);
    });
    return Array.from(cityCounts.entries())
      .map(([key, info], idx) => {
        const coords = CITY_COORDS[key] || { lat: 23.81, lon: 90.41, country: info.country };
        return {
          id: `c-${idx}-${key}`,
          city: info.city,
          country: coords.country,
          lat: coords.lat,
          lon: coords.lon,
          visitors: info.count,
          status: `${info.openCount} open · ${info.count} orders`,
        };
      })
      .sort((a, b) => b.visitors - a.visitors);
  }, []);

  // Reports & Exploration
  const [reports, setReports] = useState<ReportDefinition[]>(() => {
    const orderTotalBdt = LOCKED_CODEBASE_CORE.orders.reduce((s, o) => s + o.totalBdt, 0);
    const totalClicks = LOCKED_CODEBASE_CORE.adSpend.reduce((s, r) => s + r.clicks, 0);
    const totalUnitsSold = LOCKED_CODEBASE_CORE.products.reduce((s, p) => s + (p.unitsSold || 0), 0);
    return [
      { id: 'rep-1', name: 'Sales over time', category: 'Sales', lastViewed: 'Codebase Sync', metric: 'Gross sales', dimension: 'Day', valueLabel: `৳${orderTotalBdt.toLocaleString()}` },
      { id: 'rep-2', name: 'Sales by product', category: 'Sales', lastViewed: 'Codebase Sync', metric: 'Net sales', dimension: 'Product title', valueLabel: `${LOCKED_CODEBASE_CORE.products.length} SKUs` },
      { id: 'rep-3', name: 'Ad clicks & funnel events', category: 'Acquisition', lastViewed: 'Codebase Sync', metric: 'Clicks / Events', dimension: 'Day', valueLabel: `${totalClicks.toLocaleString()} clicks · ${LOCKED_CODEBASE_CORE.funnelEvents.length} events` },
      { id: 'rep-4', name: 'Units sold ledger', category: 'Inventory', lastViewed: 'Codebase Sync', metric: 'Units sold', dimension: 'SKU', valueLabel: `${totalUnitsSold.toLocaleString()} units` },
    ];
  });
  const [reportSearch, setReportSearch] = useState('');
  const [explorationOpen, setExplorationOpen] = useState(false);
  const [expForm, setExpForm] = useState({
    name: 'Custom Leather Margin Analysis',
    metric: 'Net sales',
    dimension: 'Sales channel',
    category: 'Sales' as ReportDefinition['category'],
  });
  const [activeReport, setActiveReport] = useState<ReportDefinition | null>(null);

  // Live View Globe
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [globeRotation, setGlobeRotation] = useState(1.15);
  const [citySearch, setCitySearch] = useState('');
  const [highlightedCityId, setHighlightedCityId] = useState<string | null>(null);
  const draggingRef = useRef<{ active: boolean; startX: number; startRot: number }>({
    active: false,
    startX: 0,
    startRot: 1.15,
  });

  const fxRate = currency === 'BDT' ? 1 : currency === 'USD' ? 1 / 120 : 1 / 128;
  const sym = currency === 'BDT' ? '৳' : currency === 'USD' ? '$' : '€';
  const formatMoney = (bdt: number) => `${sym}${Math.round(bdt * fxRate).toLocaleString()}`;

  const kpiSeries = useMemo(() => {
    const baseOrders = LOCKED_CODEBASE_CORE.orders;
    const activePassed = orders.filter((o) => String(o.status || '').toLowerCase() !== 'cancelled');
    const sourceOrders = activePassed.length >= baseOrders.length ? activePassed : baseOrders;
    const grossSales = sourceOrders.reduce(
      (s, o: any) => s + (Number(o.totalBdt ?? o.total ?? o.amount) || 0),
      0
    );
    const liveRefunds = sourceOrders.reduce((s, o: any) => s + (Number(o.refundedBdt) || 0), 0);
    const fulfilledOrdersCount = sourceOrders.filter((o: any) => {
      const st = String(o.fulfillmentStatus || o.status || '').toLowerCase();
      return st === 'fulfilled' || st === 'completed' || st === 'delivered';
    }).length;
    const totalOrders = sourceOrders.length;
    const repeatCustomers = LOCKED_CODEBASE_CORE.customers.filter((c) => c.ordersCount > 1).length;
    const repeatRatePct =
      LOCKED_CODEBASE_CORE.customers.length > 0
        ? ((repeatCustomers / LOCKED_CODEBASE_CORE.customers.length) * 100).toFixed(1)
        : '0.0';
    const totalAdClicks = LOCKED_CODEBASE_CORE.adSpend.reduce((s, r) => s + r.clicks, 0);
    const aov = totalOrders > 0 ? Math.round(grossSales / totalOrders) : 0;

    // Group real codebase orders & ad spend by date
    const byDate = new Map<string, number>();
    baseOrders.forEach((o) => {
      const day = String(o.createdAt || '').slice(0, 10) || 'Undated';
      byDate.set(day, (byDate.get(day) || 0) + (o.totalBdt || 0));
    });
    const points = Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([day, val]) => ({
        label: day.slice(5) || day,
        current: Math.round(val),
        prior: 0,
      }));

    // Channel breakdown strictly from real orders
    const chMap = new Map<string, number>();
    sourceOrders.forEach((o: any) => {
      const ch = String(o.channel || o.source || 'Unknown').trim() || 'Unknown';
      const val = Number(o.totalBdt ?? o.total ?? o.amount) || 0;
      chMap.set(ch, (chMap.get(ch) || 0) + val);
    });
    const chSum = Math.max(Array.from(chMap.values()).reduce((s, v) => s + v, 0), 1);
    const channels = Array.from(chMap.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, val]) => ({
        name,
        val: Math.round(val),
        share: `${Math.round((val / chSum) * 100)}%`,
      }));

    const unfulfilledLive = sourceOrders.filter((o: any) => {
      const st = String(o.fulfillmentStatus || o.status || '').toLowerCase();
      return st !== 'fulfilled' && st !== 'completed' && st !== 'delivered';
    }).length;
    const paidLive = sourceOrders.filter(
      (o: any) => String(o.paymentStatus || '').toLowerCase() === 'paid'
    ).length;

    return {
      grossSales,
      liveRefunds,
      totalOrders,
      fulfilledOrdersCount,
      repeatRatePct,
      sessions: totalAdClicks,
      aov,
      points,
      channels,
      todayLiveSales: grossSales,
      unfulfilledLive,
      paidLive,
    };
  }, [orders]);

  // Dotted Globe Renderer
  useEffect(() => {
    if (subTab !== 'live_view') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const r = Math.min(w, h) * 0.41;

    ctx.clearRect(0, 0, w, h);

    // Subtle globe sphere backdrop
    const grad = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r);
    grad.addColorStop(0, '#F8FAFC');
    grad.addColorStop(1, '#E6EBF1');
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = '#D4D9E2';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Generate dotted latitude/longitude lattice filtered by rough continent silhouettes
    for (let lat = -75; lat <= 75; lat += 6) {
      const phi = (lat * Math.PI) / 180;
      const stepLon = Math.max(6, Math.round(6 / Math.max(0.25, Math.cos(phi))));
      for (let lon = -180; lon < 180; lon += stepLon) {
        const lam = (lon * Math.PI) / 180 - globeRotation;
        const x3d = Math.cos(phi) * Math.sin(lam);
        const y3d = Math.sin(phi);
        const z3d = Math.cos(phi) * Math.cos(lam);
        if (z3d <= 0) continue;

        // Rough landmass mask so globe feels authentically cartographic
        const isAmericas = lon > -130 && lon < -45 && lat > -45 && lat < 65 && !(lon > -90 && lat < 10 && lon < -80);
        const isEuAfrica = lon > -15 && lon < 50 && lat > -32 && lat < 68;
        const isAsia = lon >= 45 && lon < 145 && lat > 5 && lat < 68;
        const isAus = lon > 112 && lon < 153 && lat > -38 && lat < -12;
        const isLand = isAmericas || isEuAfrica || isAsia || isAus;

        const px = cx + x3d * r;
        const py = cy - y3d * r;
        ctx.beginPath();
        ctx.arc(px, py, isLand ? 1.8 : 0.9, 0, Math.PI * 2);
        ctx.fillStyle = isLand ? 'rgba(48, 48, 48, 0.58)' : 'rgba(148, 163, 184, 0.25)';
        ctx.fill();
      }
    }

    // Plot active liveCities from codebase orders
    for (const c of liveCities) {
      const phi = (c.lat * Math.PI) / 180;
      const lam = (c.lon * Math.PI) / 180 - globeRotation;
      const x3d = Math.cos(phi) * Math.sin(lam);
      const y3d = Math.sin(phi);
      const z3d = Math.cos(phi) * Math.cos(lam);
      if (z3d <= -0.05) continue;

      const px = cx + x3d * r;
      const py = cy - y3d * r;
      const isHighlight = highlightedCityId === c.id;

      ctx.beginPath();
      ctx.arc(px, py, isHighlight ? 11 : 7, 0, Math.PI * 2);
      ctx.fillStyle = isHighlight ? 'rgba(0, 128, 96, 0.28)' : 'rgba(0, 128, 96, 0.16)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(px, py, isHighlight ? 4.8 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#008060';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (z3d > 0.25 || isHighlight) {
        ctx.font = '600 11px Inter, system-ui, sans-serif';
        ctx.fillStyle = '#1A1A1A';
        ctx.fillText(`${c.city} (${c.visitors})`, px + 8, py + 4);
      }
    }
  }, [subTab, globeRotation, highlightedCityId, liveCities]);

  const filteredCities = useMemo(() => {
    const q = citySearch.trim().toLowerCase();
    if (!q) return liveCities;
    return liveCities.filter((c) => c.city.toLowerCase().includes(q) || c.country.toLowerCase().includes(q));
  }, [citySearch, liveCities]);

  const focusCity = (city: GlobeCity) => {
    setHighlightedCityId(city.id);
    setGlobeRotation((city.lon * Math.PI) / 180);
  };

  const handleSaveExploration = (e: React.FormEvent) => {
    e.preventDefault();
    const created: ReportDefinition = {
      id: `rep-${Date.now()}`,
      name: expForm.name.trim() || 'Custom Exploration',
      category: expForm.category,
      lastViewed: 'Just now',
      metric: expForm.metric,
      dimension: expForm.dimension,
      valueLabel: `${adminState.products.length} SKUs analyzed`,
    };
    setReports((prev) => [created, ...prev]);
    setExplorationOpen(false);
    setActiveReport(created);
  };

  const maxChartVal = Math.max(...kpiSeries.points.map((p) => Math.max(p.current, p.prior)), 1);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-[#303030] tracking-tight">
            {subTab === 'live_view' ? 'Live View' : subTab === 'reports' ? 'Reports' : 'Analytics'}
          </h1>
          <p className="text-xs text-[#616161]">
            Store telemetry, multi-currency conversion &amp; live global buyer activity
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-[#E3E3E3] p-0.5 rounded-lg">
            {[
              { id: 'analytics' as const, label: 'Analytics' },
              { id: 'reports' as const, label: 'Reports' },
              { id: 'live_view' as const, label: 'Live View' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeSubTab(t.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  subTab === t.id ? 'bg-white text-[#303030] shadow-xs' : 'text-[#616161] hover:text-[#303030]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          {subTab === 'reports' && (
            <button type="button" onClick={() => setExplorationOpen(true)} className="shopify-btn-primary">
              <Plus className="w-3.5 h-3.5" />
              Exploration
            </button>
          )}
        </div>
      </div>

      {/* ANALYTICS TAB */}
      {subTab === 'analytics' && (
        <div className="space-y-4">
          {/* Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 bg-white border border-[#D4D4D4] rounded-lg px-2.5 h-8">
                <Calendar className="w-3.5 h-3.5 text-[#616161]" />
                <select
                  value={dateRange}
                  onChange={(e) => setDateRange(e.target.value as any)}
                  className="text-xs font-semibold text-[#303030] bg-transparent focus:outline-none cursor-pointer"
                >
                  <option value="Last 7 days">Last 7 days</option>
                  <option value="Last 30 days">Last 30 days</option>
                  <option value="Last 90 days">Last 90 days</option>
                </select>
              </div>
              <select
                value={compareMode}
                onChange={(e) => setCompareMode(e.target.value as any)}
                className="h-8 px-2.5 text-xs font-medium bg-white border border-[#D4D4D4] rounded-lg cursor-pointer"
              >
                <option value="Previous period">Compare to: Previous period</option>
                <option value="Previous year">Compare to: Previous year</option>
              </select>
            </div>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as any)}
              className="h-8 px-2.5 text-xs font-semibold bg-white border border-[#D4D4D4] rounded-lg cursor-pointer"
            >
              <option value="BDT">Currency: BDT (৳)</option>
              <option value="USD">Currency: USD ($)</option>
              <option value="EUR">Currency: EUR (€)</option>
            </select>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Gross sales', value: formatMoney(kpiSeries.grossSales), delta: `${kpiSeries.totalOrders} orders` },
              { label: 'Returning customer rate', value: `${kpiSeries.repeatRatePct}%`, delta: 'Codebase' },
              { label: 'Orders completed', value: `${kpiSeries.fulfilledOrdersCount}/${kpiSeries.totalOrders}`, delta: 'Synced' },
              { label: 'Average order value', value: formatMoney(kpiSeries.aov), delta: `${currency}` },
            ].map((k) => (
              <div key={k.label} className="shopify-card p-4">
                <div className="text-xs font-medium text-[#616161]">{k.label}</div>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <span className="text-[20px] font-bold text-[#303030] tabular-nums">{k.value}</span>
                  <span className="text-[11px] font-bold text-[#008060] bg-[#E3F1EA] px-2 py-0.5 rounded-full">
                    {k.delta}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Time Series Chart */}
          <div className="shopify-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-[#303030] flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-[#008060]" />
                Total sales over time ({dateRange})
              </div>
              <div className="flex items-center gap-4 text-[11px] text-[#616161]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#008060]" /> Current ({currency})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#D4D4D4]" /> {compareMode}
                </span>
              </div>
            </div>
            <div className="h-44 flex items-end gap-2 pt-3 border-b border-[#EBEBEB] pb-2">
              {kpiSeries.points.map((pt) => {
                const hCurr = Math.max(8, Math.round((pt.current / maxChartVal) * 140));
                const hPrev = Math.max(6, Math.round((pt.prior / maxChartVal) * 140));
                return (
                  <div key={pt.label} className="flex-1 flex flex-col items-center gap-1 group">
                    <div className="w-full flex items-end justify-center gap-1 h-[140px]">
                      <div
                        className="w-2.5 sm:w-3.5 rounded-t bg-[#E3E3E3] transition-all"
                        style={{ height: `${hPrev}px` }}
                        title={`Prior: ${formatMoney(pt.prior)}`}
                      />
                      <div
                        className="w-2.5 sm:w-3.5 rounded-t bg-[#008060] group-hover:bg-[#006E52] transition-all"
                        style={{ height: `${hCurr}px` }}
                        title={`Current: ${formatMoney(pt.current)}`}
                      />
                    </div>
                    <span className="text-[10px] text-[#8A8A8A]">{pt.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Breakdown Tables */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="shopify-card overflow-hidden">
              <div className="px-4 py-3 border-b border-[#EBEBEB] text-xs font-bold text-[#303030]">
                Net sales by sales channel
              </div>
              <table className="w-full text-xs">
                <tbody className="divide-y divide-[#F0F0F0]">
                  {kpiSeries.channels.map((ch) => (
                    <tr key={ch.name}>
                      <td className="py-2.5 px-4 font-medium text-[#303030]">{ch.name}</td>
                      <td className="py-2.5 px-3 text-right text-[#616161] tabular-nums">{ch.share}</td>
                      <td className="py-2.5 px-4 text-right font-semibold text-[#303030] tabular-nums">
                        {formatMoney(ch.val)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="shopify-card overflow-hidden">
              <div className="px-4 py-3 border-b border-[#EBEBEB] text-xs font-bold text-[#303030]">
                Top products by unit &amp; revenue
              </div>
              <table className="w-full text-xs">
                <tbody className="divide-y divide-[#F0F0F0]">
                  {[...adminState.products]
                    .filter((p) => p.status !== 'Archived')
                    .sort((a, b) => (b.sales30d || 0) - (a.sales30d || 0))
                    .slice(0, 5)
                    .map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 px-4 font-medium text-[#303030] truncate max-w-[220px]">{p.title}</td>
                        <td className="py-2.5 px-3 text-right text-[#616161] tabular-nums">{p.unitsSold30d} sold</td>
                        <td className="py-2.5 px-4 text-right font-semibold text-[#303030] tabular-nums">
                          {formatMoney(p.sales30d)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* REPORTS TAB */}
      {subTab === 'reports' && (
        <div className="shopify-card overflow-hidden">
          <div className="px-4 py-3 border-b border-[#EBEBEB] flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={reportSearch}
                onChange={(e) => setReportSearch(e.target.value)}
                placeholder="Search reports..."
                className="w-full h-8 pl-8 pr-3 text-xs border border-[#D4D4D4] rounded-lg"
              />
            </div>
            <button type="button" onClick={() => setExplorationOpen(true)} className="shopify-btn-outline">
              <Plus className="w-3.5 h-3.5" />
              New Exploration
            </button>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#EBEBEB] bg-[#F9F9F9] text-[11px] font-semibold text-[#616161]">
                <th className="py-2.5 px-4">Report name</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Dimensions</th>
                <th className="py-2.5 px-3">Last viewed</th>
                <th className="py-2.5 px-4 text-right">Snapshot</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F0F0]">
              {reports
                .filter((r) => !reportSearch.trim() || r.name.toLowerCase().includes(reportSearch.toLowerCase()))
                .map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => setActiveReport(r)}
                    className="hover:bg-[#FAFAFA] cursor-pointer"
                  >
                    <td className="py-3 px-4 font-semibold text-[#303030] flex items-center gap-2">
                      <FileSpreadsheet className="w-3.5 h-3.5 text-[#008060]" />
                      {r.name}
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-full bg-[#F1F1F1] text-[11px] font-medium text-[#303030]">
                        {r.category}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-[#616161]">
                      {r.metric} by {r.dimension}
                    </td>
                    <td className="py-3 px-3 text-[#616161]">{r.lastViewed}</td>
                    <td className="py-3 px-4 text-right font-semibold text-[#303030] tabular-nums">{r.valueLabel}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {/* LIVE VIEW TAB */}
      {subTab === 'live_view' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Dotted Interactive Globe */}
          <div className="lg:col-span-7 shopify-card p-4 flex flex-col items-center justify-between relative">
            <div className="w-full flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#303030]">
                <span className="w-2 h-2 rounded-full bg-[#008060] animate-pulse" />
                Live Globe · Drag to rotate
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setGlobeRotation(1.15);
                    setHighlightedCityId('c-dac');
                  }}
                  className="shopify-btn-secondary py-1 text-[11px]"
                >
                  <RotateCcw className="w-3 h-3" />
                  Center Dhaka
                </button>
              </div>
            </div>

            <canvas
              ref={canvasRef}
              width={480}
              height={380}
              onMouseDown={(e) => {
                draggingRef.current = { active: true, startX: e.clientX, startRot: globeRotation };
              }}
              onMouseMove={(e) => {
                if (!draggingRef.current.active) return;
                const dx = e.clientX - draggingRef.current.startX;
                setGlobeRotation(draggingRef.current.startRot - dx * 0.008);
              }}
              onMouseUp={() => {
                draggingRef.current.active = false;
              }}
              onMouseLeave={() => {
                draggingRef.current.active = false;
              }}
              className="max-w-full cursor-grab active:cursor-grabbing select-none"
            />

            <div className="w-full flex flex-wrap gap-1.5 justify-center pt-2 border-t border-[#EBEBEB]">
              {liveCities.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => focusCity(c)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                    highlightedCityId === c.id
                      ? 'bg-[#008060] text-white'
                      : 'bg-[#F1F1F1] text-[#303030] hover:bg-[#E3E3E3]'
                  }`}
                >
                  {c.city} ({c.visitors})
                </button>
              ))}
            </div>
          </div>

          {/* Right: Live Metrics & Location Search */}
          <div className="lg:col-span-5 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="shopify-card p-3.5">
                <div className="text-[11px] text-[#616161] flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-[#008060]" /> Orders mapped
                </div>
                <div className="text-2xl font-bold text-[#303030] tabular-nums mt-1">
                  {liveCities.reduce((s, c) => s + c.visitors, 0)}
                </div>
              </div>
              <div className="shopify-card p-3.5">
                <div className="text-[11px] text-[#616161] flex items-center gap-1">
                  <CreditCard className="w-3.5 h-3.5 text-[#008060]" /> Codebase sales
                </div>
                <div className="text-2xl font-bold text-[#303030] tabular-nums mt-1">
                  {formatMoney(kpiSeries.todayLiveSales)}
                </div>
              </div>
              <div className="shopify-card p-3.5">
                <div className="text-[11px] text-[#616161] flex items-center gap-1">
                  <ShoppingCart className="w-3.5 h-3.5 text-[#616161]" /> Open drafts
                </div>
                <div className="text-lg font-bold text-[#303030] tabular-nums mt-1">
                  {adminState.draftOrders.filter((d) => d.status !== 'Completed').length} drafts
                </div>
              </div>
              <div className="shopify-card p-3.5">
                <div className="text-[11px] text-[#616161] flex items-center gap-1">
                  <Globe className="w-3.5 h-3.5 text-[#616161]" /> Unfulfilled / Paid
                </div>
                <div className="text-lg font-bold text-[#303030] tabular-nums mt-1">
                  {kpiSeries.unfulfilledLive} / {kpiSeries.paidLive}
                </div>
              </div>
            </div>

            <div className="shopify-card p-4 space-y-3">
              <div className="text-xs font-bold text-[#303030]">Sessions by Location Search</div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={citySearch}
                  onChange={(e) => setCitySearch(e.target.value)}
                  placeholder="Search active city or country on globe..."
                  className="w-full h-8 pl-8 pr-3 text-xs border border-[#D4D4D4] rounded-lg"
                />
              </div>
              <div className="space-y-1.5 max-h-[240px] overflow-y-auto">
                {filteredCities.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => focusCity(c)}
                    className={`w-full text-left p-2.5 rounded-lg border flex items-center justify-between gap-2 cursor-pointer text-xs ${
                      highlightedCityId === c.id
                        ? 'bg-[#E3F1EA] border-[#008060]'
                        : 'bg-[#F9F9F9] border-[#EBEBEB] hover:bg-[#F1F1F1]'
                    }`}
                  >
                    <div>
                      <div className="font-semibold text-[#303030]">
                        {c.city}, {c.country}
                      </div>
                      <div className="text-[11px] text-[#616161]">{c.status}</div>
                    </div>
                    <span className="font-bold text-[#008060] tabular-nums">{c.visitors} live</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Active Report Modal */}
      {activeReport && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setActiveReport(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-xl border border-[#D4D4D4] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#EBEBEB] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#303030]">{activeReport.name}</h3>
                <p className="text-xs text-[#616161]">
                  {activeReport.metric} grouped by {activeReport.dimension}
                </p>
              </div>
              <button type="button" onClick={() => setActiveReport(null)} className="p-1 hover:bg-[#F1F1F1] rounded cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div className="p-3 rounded-lg bg-[#F7F7F7] border border-[#EBEBEB] flex justify-between items-center">
                <span className="font-semibold text-[#616161]">Report Total ({dateRange})</span>
                <span className="text-base font-bold text-[#303030] tabular-nums">{activeReport.valueLabel}</span>
              </div>
              <table className="w-full text-xs">
                <tbody className="divide-y divide-[#F0F0F0]">
                  {adminState.products.slice(0, 4).map((p) => (
                    <tr key={p.id}>
                      <td className="py-2 font-medium text-[#303030]">{p.title}</td>
                      <td className="py-2 text-right font-semibold tabular-nums">{formatMoney(p.sales30d)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Exploration Builder Modal */}
      {explorationOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setExplorationOpen(false)}>
          <form
            onSubmit={handleSaveExploration}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-xl border border-[#D4D4D4] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#EBEBEB] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#303030]">New Data Exploration</h3>
              <button type="button" onClick={() => setExplorationOpen(false)} className="p-1 hover:bg-[#F1F1F1] rounded cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[#303030] mb-1">Exploration title</label>
                <input
                  required
                  value={expForm.name}
                  onChange={(e) => setExpForm({ ...expForm, name: e.target.value })}
                  className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#303030] mb-1">Metric</label>
                <select
                  value={expForm.metric}
                  onChange={(e) => setExpForm({ ...expForm, metric: e.target.value })}
                  className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                >
                  <option value="Net sales">Net sales</option>
                  <option value="Gross profit">Gross profit</option>
                  <option value="Conversion rate">Conversion rate</option>
                  <option value="Units sold">Units sold</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#303030] mb-1">Dimension</label>
                <select
                  value={expForm.dimension}
                  onChange={(e) => setExpForm({ ...expForm, dimension: e.target.value })}
                  className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                >
                  <option value="Sales channel">Sales channel</option>
                  <option value="Product vendor">Product vendor</option>
                  <option value="Country">Country</option>
                  <option value="UTM Campaign">UTM Campaign</option>
                </select>
              </div>
            </div>
            <div className="px-5 py-3 bg-[#F9F9F9] border-t border-[#EBEBEB] flex justify-end gap-2">
              <button type="button" onClick={() => setExplorationOpen(false)} className="shopify-btn-secondary">
                Cancel
              </button>
              <button type="submit" className="shopify-btn-primary">
                Run exploration
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
