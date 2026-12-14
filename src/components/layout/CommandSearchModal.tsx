import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Command, Plus, X } from 'lucide-react';
import {
  queryVaultCustomers,
  queryVaultSuppliers,
  useRealDataVault,
} from '../../engine/realDataVault';
import { tr, trCategory, trDensity, trNav, trSectionName } from '../../i18n/translations';
import { useBuilderStore } from '../../store/builderStore';
import { PrimaryNavId } from '../../types/builder';

const NAV_COMMANDS: PrimaryNavId[] = [
  'Home',
  'Orders',
  'Products',
  'Customers',
  'Suppliers',
  'Content',
  'Media Vault',
  'Markets',
  'Analytics',
  'Online Store',
  'POS',
  'Agentic',
  'POD Outreach',
  'SaaS Sales',
  'Discounts',
  'Settings',
];

export const CommandSearchModal: React.FC<{ onSwitchToClassic?: () => void }> = ({
  onSwitchToClassic,
}) => {
  const { state, dispatch, catalog } = useBuilderStore();
  const scale = useRealDataVault();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!state.commandOpen) {
      setQuery('');
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dispatch({ type: 'SET_COMMAND_OPEN', payload: false });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.commandOpen, dispatch]);

  const locale = state.locale;

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list: {
      id: string;
      isSection?: boolean;
      group: string;
      title: string;
      meta: string;
      action: () => void;
    }[] = [];

    if (
      !q ||
      'classic mode terminal nexus os legacy'.includes(q) ||
      'ক্লাসিক মোড টার্মিনাল'.includes(q)
    ) {
      list.push({
        id: 'mode-classic-panel',
        group: tr(locale, 'grpNavigation'),
        title: locale === 'bn' ? 'Classic Mode · ক্লাসিক মোড প্যানেল' : 'Classic Mode · Nexus Terminal Panel',
        meta: 'CLASSIC OS // LEGACY SHELL',
        action: () => {
          if (onSwitchToClassic) {
            onSwitchToClassic();
          } else {
            const w = window as unknown as { setOsVersion?: (v: string) => void };
            w.setOsVersion?.('classic');
          }
        },
      });
    }

    if (
      !q ||
      'eye of ai camera vision read-iq ocr memory'.includes(q) ||
      'ক্যামেরা ভিশন রিড-আইকিউ'.includes(q)
    ) {
      list.push({
        id: 'mode-eye-of-ai',
        group: tr(locale, 'grpNavigation'),
        title: locale === 'bn' ? 'EYE OF AI (ক্যামেরা ও ভিশন কোর)' : 'EYE OF AI · Camera & Vision Core',
        meta: 'READ-IQ · OCR · VISUAL MEMORY',
        action: () => dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'Eye of AI' }),
      });
    }

    NAV_COMMANDS.forEach((nav) => {
      const navLabel = trNav(locale, nav);
      if (!q || nav.toLowerCase().includes(q) || navLabel.toLowerCase().includes(q)) {
        list.push({
          id: `nav-${nav}`,
          group: tr(locale, 'grpNavigation'),
          title: navLabel,
          meta: tr(locale, 'adminWorkspace'),
          action: () => dispatch({ type: 'SET_NAV', payload: { nav } }),
        });
      }
    });

    if (q.length >= 2) {
      const custRes = queryVaultCustomers({
        query: q,
        segment: 'All',
        branch: 'ALL',
        sortBy: 'ltv_desc',
        page: 1,
        pageSize: 4,
      });
      custRes.pageItems.forEach((c, idx) => {
        const loc = [c.addressLine1, c.city, c.country].filter(Boolean).join(', ');
        const shortCusId = `#${String(c.numericIndex ?? idx + 1).padStart(2, '0')}`;
        list.push({
          id: `cust-${c.id}`,
          group: tr(locale, 'grpBuyer'),
          title: `${shortCusId} · ${c.company ? `${c.company} (${c.name})` : c.name}`,
          meta: `${loc || '—'} · ৳${c.lifetimeSpendBdt.toLocaleString()}`,
          action: () => dispatch({ type: 'SET_NAV', payload: { nav: 'Customers' } }),
        });
      });

      const supRes = queryVaultSuppliers({
        query: q,
        division: 'All',
        district: 'All',
        compliance: 'All',
        maxMoq: null,
        only72hSample: false,
        page: 1,
        pageSize: 4,
      });
      supRes.pageItems.forEach((s, idx) => {
        const moqLabel = s.moqDisplay || (s.moq != null ? `${s.moq}` : '—');
        const shortSupId = String(s.numericIndex ?? idx + 1).padStart(2, '0');
        list.push({
          id: `sup-${s.id}`,
          group: 'Supplier',
          title: `${shortSupId} · ${s.name}`,
          meta: `${[s.district, s.division].filter(Boolean).join(' · ') || '—'} · MOQ ${moqLabel}`,
          action: () => dispatch({ type: 'SET_NAV', payload: { nav: 'Suppliers' } }),
        });
      });
    }

    scale.products.forEach((p) => {
      if (!q || p.title.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)) {
        list.push({
          id: `prd-${p.id}`,
          group: tr(locale, 'grpSku'),
          title: p.title,
          meta: `${[p.sku, p.gsmOrMm || p.category, `৳${p.priceBdt.toLocaleString()}`].filter(Boolean).join(' · ')}`,
          action: () => dispatch({ type: 'SET_NAV', payload: { nav: 'Products' } }),
        });
      }
    });

    scale.orders.forEach((o) => {
      if (
        !q ||
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        (o.supplierId || '').toLowerCase().includes(q)
      ) {
        list.push({
          id: `ord-${o.id}`,
          group: tr(locale, 'grpOrder'),
          title: `${o.orderNumber} · ${o.company || o.customerName}`,
          meta: `${[o.channel, o.totalDisplay, o.status].filter(Boolean).join(' · ')}`,
          action: () => dispatch({ type: 'SET_NAV', payload: { nav: 'Orders' } }),
        });
      }
    });

    catalog.forEach((sec) => {
      const secLabel = trSectionName(locale, sec.type, sec.name);
      if (
        !q ||
        sec.name.toLowerCase().includes(q) ||
        secLabel.toLowerCase().includes(q) ||
        sec.categoryLabel.toLowerCase().includes(q)
      ) {
        list.push({
          id: `sec-${sec.type}`,
          isSection: true,
          group: tr(locale, 'grpSectionPreset'),
          title: secLabel,
          meta: `${trCategory(locale, sec.category, sec.categoryLabel)} · ${trDensity(locale, sec.defaultDensity)}`,
          action: () => {
            dispatch({ type: 'ADD_SECTION', payload: { def: sec } });
            dispatch({ type: 'SET_SHELL_MODE', payload: 'Theme & Section Customizer' });
          },
        });
      }
    });

    return list.slice(0, 14);
  }, [query, catalog, scale.products, scale.orders, dispatch, locale]);

  if (!state.commandOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-start justify-center pt-20 p-4"
      onClick={() => dispatch({ type: 'SET_COMMAND_OPEN', payload: false })}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-[#0C0C10] border border-white/15 rounded-xl shadow-2xl overflow-hidden text-[#F4F4F5]"
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-white/10">
          <span className="text-lg leading-none text-zinc-400 shrink-0" aria-hidden="true">
            ⌕
          </span>
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={tr(locale, 'commandIndex')}
            className="flex-1 bg-transparent text-sm text-white outline-none"
          />
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_COMMAND_OPEN', payload: false })}
            title="Close"
            aria-label="Close command search"
            className="p-1 text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-white/5">
          {results.length === 0 && (
            <div className="p-6 text-center text-xs text-zinc-500">
              {tr(locale, 'commandEmpty')}
            </div>
          )}
          {results.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                item.action();
                dispatch({ type: 'SET_COMMAND_OPEN', payload: false });
              }}
              className="w-full px-4 py-2.5 text-left hover:bg-[#14141B] flex items-center justify-between gap-3 cursor-pointer transition-colors"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">{item.title}</div>
                <div className="text-[11px] font-mono text-zinc-400 truncate mt-0.5">
                  {item.group} · {item.meta}
                </div>
              </div>
              {item.isSection ? (
                <Plus className="w-3.5 h-3.5 text-[#facc15] shrink-0" />
              ) : (
                <ArrowRight className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              )}
            </button>
          ))}
        </div>

        <div className="px-4 py-2 bg-[#050507] border-t border-white/10 flex items-center justify-between text-[11px] font-mono text-zinc-500">
          <span className="flex items-center gap-1.5">
            <Command className="w-3 h-3" /> {tr(locale, 'commandIndex')} · {scale.stats.customersCount.toLocaleString()} CUST · {scale.stats.suppliersCount.toLocaleString()} SUP
          </span>
          <span>{tr(locale, 'escToClose')}</span>
        </div>
      </div>
    </div>
  );
};
