import React, { useEffect, useMemo, useState } from 'react';
import { Command, Search, X, ArrowRight, Bot, Sparkles, Users, Factory, Package, ReceiptText } from 'lucide-react';
import { SHOPIFY_NAV_ITEMS, ShopifyModuleId } from './shopifyCockpitConfig';
import { PROMO_VERTICAL_TAGS, PromoVerticalTag } from '../seller-os/sellerOsTypes';
import { SWARM_AGENTS, SwarmAgentId } from './swarmAgentConfig';
import { CustomerRecord, OrderRecord, ProductRecord } from '../../lib/persistence';
import { CockpitDrawerPayload } from './CockpitActionDrawer';

export interface GlobalCommandPaletteProps {
  open: boolean;
  customers: CustomerRecord[];
  orders: OrderRecord[];
  products: ProductRecord[];
  onClose: () => void;
  onNavigateModule: (mod: ShopifyModuleId) => void;
  onSelectPromoVertical: (vertical: PromoVerticalTag) => void;
  onRunAgent: (agentId: SwarmAgentId) => void;
  onOpenDrawer: (payload: CockpitDrawerPayload) => void;
  onOpenVault: (tab?: 'vault' | 'endpoints' | 'roas') => void;
  onSwitchToClassic: () => void;
}

interface PaletteEntry {
  id: string;
  group: 'CUSTOMER' | 'SUPPLIER' | 'ORDER' | 'PRODUCT' | 'AI SWARM' | 'MODULE' | 'ACTION';
  label: string;
  hint: string;
  run: () => void;
}

export const GlobalCommandPalette: React.FC<GlobalCommandPaletteProps> = ({
  open,
  customers,
  orders,
  products,
  onClose,
  onNavigateModule,
  onSelectPromoVertical,
  onRunAgent,
  onOpenDrawer,
  onOpenVault,
  onSwitchToClassic,
}) => {
  const [query, setQuery] = useState('');
  const [liveCustomers, setLiveCustomers] = useState<any[]>([]);
  const [liveSuppliers, setLiveSuppliers] = useState<any[]>([]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    if (q.length < 2) {
      setLiveCustomers([]);
      setLiveSuppliers([]);
      return;
    }
    const t = setTimeout(() => {
      fetch(`/api/customers?search=${encodeURIComponent(q)}&limit=5`)
        .then((r) => (r.ok ? r.json() : null))
        .then((res) => {
          const list = Array.isArray(res) ? res : res?.customers || res?.data || res?.items || [];
          setLiveCustomers(list.slice(0, 5));
        })
        .catch(() => {});
      fetch(`/api/suppliers?q=${encodeURIComponent(q)}&limit=5`)
        .then((r) => (r.ok ? r.json() : null))
        .then((res) => {
          const list = Array.isArray(res?.suppliers) ? res.suppliers : Array.isArray(res?.data) ? res.data : [];
          setLiveSuppliers(list.slice(0, 5));
        })
        .catch(() => {});
    }, 180);
    return () => clearTimeout(t);
  }, [open, query]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const w = typeof window !== 'undefined' ? (window as any) : {};
    const custPool: any[] =
      liveCustomers.length > 0
        ? liveCustomers
        : customers.length > 0
          ? customers
          : Array.isArray(w.__NEXOS_CUSTOMERS__)
            ? w.__NEXOS_CUSTOMERS__
            : [];

    const custEntries: PaletteEntry[] = custPool.slice(0, 12).map((c, idx) => ({
      id: `cust-${c.id || idx}`,
      group: 'CUSTOMER',
      label: String(c.name || c.companyName || `Patron ${idx + 1}`),
      hint: `${c.phone || 'No phone'} · ${c.country || 'BD'} · ৳${Number(c.totalSpent || 0).toLocaleString()}`,
      run: () => onNavigateModule('CUSTOMERS'),
    }));

    const supEntries: PaletteEntry[] = liveSuppliers.map((s, idx) => ({
      id: `sup-${s.id || idx}`,
      group: 'SUPPLIER',
      label: String(s.companyName || s.name || `Exporter ${idx + 1}`),
      hint: `${s.district || s.city || 'Dhaka'} · ${s.bondStatus || 'BONDED'} · MOQ ${s.moq || '2,500'}`,
      run: () =>
        onOpenDrawer({
          kind: 'supplier',
          supplier: {
            id: String(s.id || `sup-${idx}`),
            name: String(s.companyName || s.name || 'Exporter'),
            zone: String(s.district || s.city || 'DHAKA').toUpperCase(),
            address: String(s.factoryAddress || s.address || 'Dhaka EPZ'),
            bonded: String(s.bondStatus || 'BONDED').toUpperCase() === 'BONDED',
            moq: `${s.moq || 2500} pcs`,
            leadTimeDays: String(s.leadTime || '40d'),
            compliance: Array.isArray(s.certifications) ? s.certifications : ['BSCI', 'EUDR'],
          },
        }),
    }));

    const orderEntries: PaletteEntry[] = orders.slice(0, 10).map((o, idx) => ({
      id: `ord-${o.id || idx}`,
      group: 'ORDER',
      label: `${String(o.orderNumber || o.id)} · ${String(o.customerName || 'Buyer')}`,
      hint: `৳${Number(o.total || 0).toLocaleString()} · ${String(o.paymentStatus || 'pending').toUpperCase()}`,
      run: () => onOpenDrawer({ kind: 'order', order: o }),
    }));

    const prodEntries: PaletteEntry[] = products.slice(0, 10).map((p, idx) => ({
      id: `prod-${p.id || idx}`,
      group: 'PRODUCT',
      label: String(p.title || p.handle || `SKU ${idx + 1}`),
      hint: `${p.vendor || 'HANDS & HEAD'} · Stock ${p.totalInventory || 0}`,
      run: () => onNavigateModule('PRODUCTS'),
    }));

    const swarmEntries: PaletteEntry[] = [
      {
        id: 'act-swarm-all',
        group: 'AI SWARM',
        label: 'Run Full 6-Agent AI Swarm',
        hint: 'Execute Catalog Cleaner, Channel Router, Promo, FOB, SLA & COD',
        run: () => onRunAgent('all'),
      },
      ...SWARM_AGENTS.map((a) => ({
        id: `swarm-${a.id}`,
        group: 'AI SWARM' as const,
        label: `Run ${a.code}: ${a.name}`,
        hint: a.summary,
        run: () => onRunAgent(a.id),
      })),
    ];

    const mods: PaletteEntry[] = SHOPIFY_NAV_ITEMS.map((item) => ({
      id: `mod-${item.id}`,
      group: 'MODULE',
      label: item.label,
      hint: item.subLabel,
      run: () => onNavigateModule(item.id),
    }));

    const actions: PaletteEntry[] = [
      ...PROMO_VERTICAL_TAGS.map((tag) => ({
        id: `vert-${tag}`,
        group: 'ACTION' as const,
        label: `Drive Studio Vertical: ${tag}`,
        hint: 'shop.handsandhead.com & B2B filter',
        run: () => onSelectPromoVertical(tag),
      })),
      {
        id: 'act-pos',
        group: 'ACTION',
        label: 'Open Quick Sale POS',
        hint: 'Instant walk-in / phone order capture',
        run: () => (window as any).openQuickSale?.(),
      },
      {
        id: 'act-vault',
        group: 'ACTION',
        label: 'Open R2 Backup & Mirror Vault',
        hint: 'Multi-site JSON snapshots & Ad ROAS endpoints',
        run: () => onOpenVault('vault'),
      },
      {
        id: 'act-classic',
        group: 'ACTION',
        label: 'Switch to Classic EXPERT OS',
        hint: 'Full legacy ERP workspace',
        run: onSwitchToClassic,
      },
    ];

    return [...swarmEntries, ...custEntries, ...supEntries, ...orderEntries, ...prodEntries, ...mods, ...actions];
  }, [liveCustomers, liveSuppliers, customers, orders, products, onNavigateModule, onSelectPromoVertical, onRunAgent, onOpenDrawer, onOpenVault, onSwitchToClassic]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries.slice(0, 18);
    return entries.filter((e) => `${e.group} ${e.label} ${e.hint}`.toLowerCase().includes(q)).slice(0, 24);
  }, [entries, query]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[9998] bg-black/80 flex items-start justify-center pt-14 sm:pt-20 p-3" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#0a0a0a] border border-[#10b981] font-mono text-xs text-zinc-100 shadow-2xl"
      >
        <div className="flex items-center gap-2 px-3 py-2.5 border-b border-[#242424] bg-[#111316]">
          <Search className="w-4 h-4 text-[#10b981] shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && filtered[0]) {
                filtered[0].run();
                onClose();
              }
            }}
            placeholder="Search 15,286 patrons, 2,749 factories, orders, SKUs, or Swarm agents..."
            className="flex-1 bg-transparent text-white placeholder-zinc-500 outline-none"
          />
          <span className="px-1.5 py-0.5 border border-[#242424] bg-[#0a0a0a] text-[9px] text-zinc-400 flex items-center gap-1">
            <Command className="w-2.5 h-2.5" />
            <span>K</span>
          </span>
          <button type="button" onClick={onClose} className="text-zinc-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-[#1a1a1a]">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-zinc-500">No matches for &quot;{query}&quot;</div>
          ) : (
            filtered.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => {
                  entry.run();
                  onClose();
                }}
                className="w-full text-left px-3 py-2 hover:bg-[#111316] flex items-center justify-between gap-2 cursor-pointer group"
              >
                <div className="min-w-0 flex items-center gap-2.5">
                  <span
                    className={`px-1.5 py-0.5 border text-[9px] shrink-0 flex items-center gap-1 ${
                      entry.group === 'AI SWARM'
                        ? 'border-[#e11d48]/60 text-[#e11d48]'
                        : entry.group === 'CUSTOMER'
                          ? 'border-[#10b981]/60 text-[#10b981]'
                          : entry.group === 'SUPPLIER'
                            ? 'border-[#eab308]/60 text-[#eab308]'
                            : 'border-[#242424] text-zinc-400'
                    }`}
                  >
                    {entry.group === 'AI SWARM' && <Bot className="w-2.5 h-2.5" />}
                    {entry.group === 'CUSTOMER' && <Users className="w-2.5 h-2.5" />}
                    {entry.group === 'SUPPLIER' && <Factory className="w-2.5 h-2.5" />}
                    {entry.group === 'ORDER' && <ReceiptText className="w-2.5 h-2.5" />}
                    {entry.group === 'PRODUCT' && <Package className="w-2.5 h-2.5" />}
                    {entry.group === 'ACTION' && <Sparkles className="w-2.5 h-2.5" />}
                    <span>{entry.group}</span>
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-white group-hover:text-[#10b981] truncate">{entry.label}</div>
                    <div className="text-[10px] text-zinc-500 truncate">{entry.hint}</div>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-zinc-600 group-hover:text-[#10b981] shrink-0" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
