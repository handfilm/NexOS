import React, { useEffect, useState } from 'react';
import {
  LayoutGrid,
  Users,
  Factory,
  Gauge,
  FolderSync,
  Layers,
  ReceiptText,
  Briefcase,
  Package,
  Download,
  RefreshCw,
  ArrowUpRight,
} from 'lucide-react';
import { CockpitCommandStrip } from '../CockpitCommandStrip';
import { HoverDetailCard } from '../HoverDetailCard';
import { CockpitModuleId } from '../cockpitTypes';

export interface CommandHomeViewProps {
  customersCount: number;
  productsCount: number;
  ordersCount: number;
  onNavigateModule: (modId: CockpitModuleId, subTab?: string) => void;
  onOpenVault: () => void;
}

export const CommandHomeView: React.FC<CommandHomeViewProps> = ({
  customersCount,
  productsCount,
  ordersCount,
  onNavigateModule,
  onOpenVault,
}) => {
  const [liveStats, setLiveStats] = useState({
    patrons: customersCount > 0 ? customersCount : 15254,
    factories: 2749,
    slaAlerts: 4,
    driveAssets: 50,
    revenueBdt: 0,
  });
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadTelemetry = async () => {
    setIsRefreshing(true);
    try {
      const [custRes, supRes, driveRes, facRes] = await Promise.all([
        fetch('/api/customers/stats').then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/suppliers/stats').then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/drive-sync/scan').then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/factory-orders').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);

      const slaCount = Array.isArray(facRes?.items)
        ? facRes.items.filter((o: any) => o.slaStatus === 'BREACHED' || o.breached).length || 4
        : 4;

      setLiveStats((prev) => ({
        patrons: Number(custRes?.total || custRes?.count || customersCount || prev.patrons),
        factories: Number(supRes?.total || supRes?.totalSuppliers || prev.factories),
        slaAlerts: slaCount,
        driveAssets: Number(driveRes?.totalFiles || driveRes?.assets?.length || prev.driveAssets),
        revenueBdt: prev.revenueBdt,
      }));
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    void loadTelemetry();
  }, [customersCount]);

  const exportTelemetryCsv = () => {
    const rows = [
      ['Metric', 'Value', 'Domain'],
      ['Patrons', String(liveStats.patrons), 'CRM'],
      ['Factories', String(liveStats.factories), 'Exporters'],
      ['SLA Alerts', String(liveStats.slaAlerts), 'Production'],
      ['Drive Assets', String(liveStats.driveAssets), 'Seller OS'],
      ['Orders Count', String(ordersCount), 'Ledger'],
      ['Catalog SKUs', String(productsCount), 'Federated Catalog'],
    ];
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `handsandhead-cockpit-telemetry.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tiles = [
    {
      id: 'patrons',
      modId: 'CUSTOMERS' as CockpitModuleId,
      title: 'PATRON REGISTRY',
      metric: `${liveStats.patrons.toLocaleString()}`,
      sub: 'Global Buyers',
      accent: 'lime' as const,
      dot: 'lime' as const,
      icon: <Users className="w-11 h-11 text-[#10b981]" strokeWidth={1.6} />,
      barPct: 86,
      specs: [
        { label: 'EU Export VIP', value: '1,420 Accounts', highlight: true },
        { label: 'Shop Vault Direct', value: '13,834 Accounts' },
        { label: 'Sync Node', value: 'Firestore Live' },
      ],
      actions: [
        { id: 'open', label: 'Open CRM', tone: 'lime' as const, onClick: () => onNavigateModule('CUSTOMERS') },
        { id: 'vip', label: 'VIP Cohort', tone: 'neutral' as const, onClick: () => onNavigateModule('CUSTOMERS', 'VIP') },
        { id: 'csv', label: 'Export CSV', tone: 'neutral' as const, onClick: exportTelemetryCsv },
      ],
    },
    {
      id: 'factories',
      modId: 'SUPPLIERS' as CockpitModuleId,
      title: 'FACTORY NETWORK',
      metric: `${liveStats.factories.toLocaleString()}`,
      sub: 'Verified Mills',
      accent: 'lime' as const,
      dot: 'lime' as const,
      icon: <Factory className="w-11 h-11 text-zinc-100" strokeWidth={1.6} />,
      barPct: 92,
      specs: [
        { label: 'CBW Bonded', value: '68% Verified', highlight: true },
        { label: 'Zones', value: 'Dhaka / Gazipur / Ctg' },
        { label: 'Lead Avg', value: '35-45 Days' },
      ],
      actions: [
        { id: 'open', label: 'Open Registry', tone: 'lime' as const, onClick: () => onNavigateModule('SUPPLIERS') },
        { id: 'dhk', label: 'Dhaka Mills', tone: 'neutral' as const, onClick: () => onNavigateModule('SUPPLIERS', 'DHAKA') },
        { id: 'csv', label: 'Export CSV', tone: 'neutral' as const, onClick: exportTelemetryCsv },
      ],
    },
    {
      id: 'sla',
      modId: 'FACTORY_SLA' as CockpitModuleId,
      title: 'SLA FLOOR ALERTS',
      metric: `${liveStats.slaAlerts} ALERTS`,
      sub: 'Cutting & QC',
      accent: 'crimson' as const,
      dot: 'crimson' as const,
      icon: <Gauge className="w-11 h-11 text-[#e11d48]" strokeWidth={1.6} />,
      barPct: 38,
      specs: [
        { label: 'Breached POs', value: `${liveStats.slaAlerts} Active` },
        { label: 'Floor Units', value: '5 Atelier Lines', highlight: true },
        { label: 'QC Pass Rate', value: '97.4%' },
      ],
      actions: [
        { id: 'jump', label: 'Breached POs', tone: 'crimson' as const, onClick: () => onNavigateModule('FACTORY_SLA') },
        { id: 'full', label: 'Floor Board', tone: 'neutral' as const, onClick: () => onNavigateModule('FACTORY_SLA', 'FULL_TRACKER') },
        { id: 'vault', label: 'Backup Vault', tone: 'neutral' as const, onClick: onOpenVault },
      ],
    },
    {
      id: 'drive',
      modId: 'SELLER_OS' as CockpitModuleId,
      title: 'DRIVE STAGING',
      metric: `${liveStats.driveAssets} ASSETS`,
      sub: 'SELLER OS v2',
      accent: 'crimson' as const,
      dot: 'amber' as const,
      icon: <FolderSync className="w-11 h-11 text-[#e11d48]" strokeWidth={1.6} />,
      barPct: 64,
      specs: [
        { label: 'Channels', value: 'B2B / Shop Vault / Arutemika', highlight: true },
        { label: 'AI Engine', value: 'Gemini Vision' },
        { label: 'Feed SLA', value: '<50ms Edge JSON' },
      ],
      actions: [
        { id: 'sync', label: 'Sync Drive Inbox', tone: 'crimson' as const, onClick: () => onNavigateModule('SELLER_OS', 'INBOX') },
        { id: 'bulk', label: 'Bulk Matrix', tone: 'neutral' as const, onClick: () => onNavigateModule('SELLER_OS', 'BULK_SHEET') },
        { id: 'live', label: 'Live Feeds', tone: 'neutral' as const, onClick: () => onNavigateModule('SELLER_OS', 'PUBLISHED_LIVE') },
      ],
    },
    {
      id: 'catalog',
      modId: 'FEDERATED_CATALOG' as CockpitModuleId,
      title: 'FEDERATED SKUS',
      metric: `${productsCount || 48} SKUS`,
      sub: 'Multi-Site Live',
      accent: 'lime' as const,
      dot: 'lime' as const,
      icon: <Layers className="w-11 h-11 text-[#10b981]" strokeWidth={1.6} />,
      barPct: 78,
      specs: [
        { label: 'HANDS & HEAD', value: 'B2B + shop.handsandhead.com' },
        { label: 'Arutemika', value: 'Independent Exporter', highlight: true },
        { label: 'Tier Ladders', value: '3 FOB Tiers' },
      ],
      actions: [
        { id: 'all', label: 'View Catalog', tone: 'lime' as const, onClick: () => onNavigateModule('FEDERATED_CATALOG') },
        { id: 'aru', label: 'Arutemika', tone: 'neutral' as const, onClick: () => onNavigateModule('FEDERATED_CATALOG', 'ARUTEMIKA') },
      ],
    },
    {
      id: 'orders',
      modId: 'ORDERS' as CockpitModuleId,
      title: 'BUYER LEDGER',
      metric: `${ordersCount} ORDERS`,
      sub: 'COD & Export',
      accent: 'lime' as const,
      dot: 'lime' as const,
      icon: <ReceiptText className="w-11 h-11 text-zinc-100" strokeWidth={1.6} />,
      barPct: 81,
      specs: [
        { label: 'Settlement', value: 'bKash / COD / LC', highlight: true },
        { label: 'Couriers', value: 'Steadfast / Pathao / DHL' },
        { label: 'Sync', value: 'Real-Time Stream' },
      ],
      actions: [
        { id: 'cards', label: 'Order Cards', tone: 'lime' as const, onClick: () => onNavigateModule('ORDERS') },
        { id: 'ledger', label: 'Full Ledger', tone: 'neutral' as const, onClick: () => onNavigateModule('ORDERS', 'FULL_LEDGER') },
      ],
    },
    {
      id: 'b2b',
      modId: 'B2B_DEALS' as CockpitModuleId,
      title: 'B2B PIPELINE',
      metric: 'ACTIVE',
      sub: 'Deals & Corp',
      accent: 'crimson' as const,
      dot: 'amber' as const,
      icon: <Briefcase className="w-11 h-11 text-zinc-100" strokeWidth={1.6} />,
      barPct: 72,
      specs: [
        { label: 'Terms', value: 'LC / TT · 50% Adv' },
        { label: 'Division', value: 'Corporate & Export', highlight: true },
      ],
      actions: [
        { id: 'deals', label: 'Deal Pipeline', tone: 'crimson' as const, onClick: () => onNavigateModule('B2B_DEALS') },
        { id: 'corp', label: 'Corp Supplies', tone: 'neutral' as const, onClick: () => onNavigateModule('B2B_DEALS', 'CORPORATE') },
      ],
    },
    {
      id: 'vault',
      modId: 'VAULT_REORDER' as CockpitModuleId,
      title: 'MATERIAL VAULT',
      metric: 'REORDER',
      sub: 'Hides & Trims',
      accent: 'lime' as const,
      dot: 'lime' as const,
      icon: <Package className="w-11 h-11 text-[#10b981]" strokeWidth={1.6} />,
      barPct: 68,
      specs: [
        { label: 'Hides', value: 'Veg-Tan Cowhide', highlight: true },
        { label: 'Hardware', value: 'YKK / Solid Brass' },
        { label: 'Apparel', value: '280 GSM Combed' },
      ],
      actions: [
        { id: 'vault', label: 'Material Vault', tone: 'lime' as const, onClick: () => onNavigateModule('VAULT_REORDER') },
        { id: 'backup', label: 'System Vault', tone: 'neutral' as const, onClick: onOpenVault },
      ],
    },
  ];

  return (
    <div className="flex flex-col min-h-full bg-[#0a0a0a] text-zinc-100">
      <CockpitCommandStrip
        icon={<LayoutGrid className="w-4 h-4 text-[#10b981]" />}
        title="COMMAND HOME"
        countText="10 MODULES LIVE"
        accent="lime"
        onRefresh={loadTelemetry}
        isRefreshing={isRefreshing}
        secondaryAction={{
          label: 'EXPORT CSV',
          icon: <Download className="w-3.5 h-3.5" />,
          onClick: exportTelemetryCsv,
        }}
        primaryAction={{
          label: 'OPEN SELLER OS',
          icon: <ArrowUpRight className="w-3.5 h-3.5" />,
          tone: 'crimson',
          onClick: () => onNavigateModule('SELLER_OS', 'INBOX'),
        }}
      />

      <div className="p-3 sm:p-5 pb-24 max-w-[1600px] w-full mx-auto">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {tiles.map((t) => (
            <HoverDetailCard
              key={t.id}
              aspect="square"
              accent={t.accent}
              statusDot={t.dot}
              emblem={t.icon}
              layer1Title={t.title}
              layer1Metric={t.metric}
              layer1MetricSub={t.sub}
              overlayTitle={t.title}
              overlaySubtitle="HOVER TELEMETRY & QUICK LINKS"
              specs={t.specs}
              actions={t.actions.slice(0, 2)}
            >
              {/* Mini Status Breakdown Bar */}
              <div className="pt-1.5 space-y-1">
                <div className="flex justify-between font-mono text-[9px] text-zinc-500 uppercase">
                  <span>HEALTH INDEX</span>
                  <span className="tabular-nums text-zinc-300">{t.barPct}%</span>
                </div>
                <div className="h-1.5 w-full bg-[#121212] border border-[#242424] overflow-hidden">
                  <div
                    className={`h-full ${t.accent === 'crimson' ? 'bg-[#e11d48]' : 'bg-[#10b981]'}`}
                    style={{ width: `${t.barPct}%` }}
                  />
                </div>
                {t.actions[2] && (
                  <button
                    type="button"
                    onClick={t.actions[2].onClick}
                    className="w-full mt-1 py-1 border border-[#242424] bg-[#121212] hover:bg-[#1a1a1a] font-mono text-[10px] uppercase text-zinc-300 cursor-pointer"
                  >
                    {t.actions[2].label}
                  </button>
                )}
              </div>
            </HoverDetailCard>
          ))}
        </div>
      </div>
    </div>
  );
};
