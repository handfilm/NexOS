import React, { useEffect, useMemo, useState } from 'react';
import { Command, Search, X, ArrowRight, Bot, Sparkles } from 'lucide-react';
import { SHOPIFY_NAV_ITEMS, ShopifyModuleId } from './shopifyCockpitConfig';
import { PROMO_VERTICAL_TAGS, PromoVerticalTag } from '../seller-os/sellerOsTypes';

export interface CockpitCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigateModule: (mod: ShopifyModuleId) => void;
  onSelectPromoVertical: (vertical: PromoVerticalTag) => void;
  onRunFullSwarm: () => void;
  onOpenVault: (tab?: 'vault' | 'endpoints' | 'roas') => void;
  onSwitchToClassic: () => void;
}

interface PaletteEntry {
  id: string;
  group: 'MODULE' | 'PROMO VERTICAL' | 'ACTION';
  label: string;
  hint: string;
  run: () => void;
}

export const CockpitCommandPalette: React.FC<CockpitCommandPaletteProps> = ({
  open,
  onClose,
  onNavigateModule,
  onSelectPromoVertical,
  onRunFullSwarm,
  onOpenVault,
  onSwitchToClassic,
}) => {
  const [query, setQuery] = useState('');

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

  const entries = useMemo<PaletteEntry[]>(() => {
    const mods: PaletteEntry[] = SHOPIFY_NAV_ITEMS.map((item) => ({
      id: `mod-${item.id}`,
      group: 'MODULE',
      label: item.label,
      hint: item.subLabel,
      run: () => onNavigateModule(item.id),
    }));

    const verticals: PaletteEntry[] = PROMO_VERTICAL_TAGS.map((tag) => ({
      id: `vert-${tag}`,
      group: 'PROMO VERTICAL',
      label: `Filter Drive Studio: ${tag}`,
      hint: 'Shop Vault & B2B vertical filter',
      run: () => onSelectPromoVertical(tag),
    }));

    const actions: PaletteEntry[] = [
      {
        id: 'act-swarm',
        group: 'ACTION',
        label: 'Run Full 6-Agent AI Swarm',
        hint: 'Execute Catalog Cleaner, Channel Router, Promo, FOB, SLA & COD',
        run: onRunFullSwarm,
      },
      {
        id: 'act-pos',
        group: 'ACTION',
        label: 'Open Quick Sale POS',
        hint: 'Instant walk-in / phone order capture',
        run: () => (window as any).openQuickSale?.(),
      },
      {
        id: 'act-barcode',
        group: 'ACTION',
        label: 'Launch Barcode Scanner',
        hint: 'Camera SKU & stock verification',
        run: () => (window as any).startCamera?.('barcode'),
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
        hint: 'Full legacy ERP workspace & 29-tool dock',
        run: onSwitchToClassic,
      },
    ];

    return [...actions, ...mods, ...verticals];
  }, [onNavigateModule, onSelectPromoVertical, onRunFullSwarm, onOpenVault, onSwitchToClassic]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter((e) => `${e.group} ${e.label} ${e.hint}`.toLowerCase().includes(q));
  }, [entries, query]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[9998] bg-black/80 flex items-start justify-center pt-16 sm:pt-24 p-3" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-[#0a0a0a] border border-[#10b981] font-mono text-xs text-zinc-100 shadow-2xl"
      >
        <div className="flex items-center gap-2 px-3 py-2.5 border-b border-[#242424] bg-[#121212]">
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
            placeholder="Type module, channel, promo vertical (e.g. Lingerie), or Swarm action..."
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

        <div className="max-h-80 overflow-y-auto divide-y divide-[#1a1a1a]">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-zinc-500">No matching commands for &quot;{query}&quot;</div>
          ) : (
            filtered.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => {
                  entry.run();
                  onClose();
                }}
                className="w-full text-left px-3 py-2.5 hover:bg-[#121212] flex items-center justify-between gap-2 cursor-pointer group"
              >
                <div className="min-w-0 flex items-center gap-2.5">
                  <span
                    className={`px-1.5 py-0.5 border text-[9px] shrink-0 ${
                      entry.group === 'ACTION'
                        ? 'border-[#e11d48]/60 text-[#e11d48]'
                        : entry.group === 'PROMO VERTICAL'
                          ? 'border-[#10b981]/60 text-[#10b981]'
                          : 'border-[#242424] text-zinc-400'
                    }`}
                  >
                    {entry.group === 'ACTION' ? <Bot className="w-2.5 h-2.5 inline mr-1" /> : entry.group === 'PROMO VERTICAL' ? <Sparkles className="w-2.5 h-2.5 inline mr-1" /> : null}
                    {entry.group}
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
