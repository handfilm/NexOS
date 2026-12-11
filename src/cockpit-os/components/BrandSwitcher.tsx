import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Layers } from 'lucide-react';
import { useCockpitStore } from '../store/useCockpitStore';
import { BRAND_NAMESPACES, BrandId } from '../types';

export const BrandSwitcher: React.FC = () => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const activeBrand = useCockpitStore((s) => s.activeBrand);
  const setActiveBrand = useCockpitStore((s) => s.setActiveBrand);
  const requestGuardedAction = useCockpitStore((s) => s.requestGuardedAction);
  const products = useCockpitStore((s) => s.products);
  const orders = useCockpitStore((s) => s.orders);

  const current = BRAND_NAMESPACES.find((b) => b.id === activeBrand) || BRAND_NAMESPACES[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [open]);

  const countFor = (id: BrandId) => {
    if (id === 'ALL') return { prods: products.length, ords: orders.length };
    return {
      prods: products.filter((p) => p.brandId === id).length,
      ords: orders.filter((o) => o.brandId === id).length,
    };
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="h-8 px-2.5 rounded-lg bg-[#2A2A2A] hover:bg-[#363636] border border-[#424242] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
      >
        <Layers className="w-3.5 h-3.5 text-[#95BF47] shrink-0" />
        <span className="truncate max-w-[128px]">{current.label}</span>
        <ChevronDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 top-10 z-50 w-72 bg-white text-[#303030] border border-[#D4D4D4] rounded-xl shadow-2xl p-1.5 space-y-0.5"
        >
          <div className="px-2.5 py-1.5 border-b border-[#EFEFEF] text-[11px] font-semibold text-[#616161]">
            Brand Namespace Scope
          </div>
          {BRAND_NAMESPACES.map((ns) => {
            const counts = countFor(ns.id);
            const selected = ns.id === activeBrand;
            return (
              <button
                key={ns.id}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  setOpen(false);
                  if (ns.id !== activeBrand) {
                    requestGuardedAction(`Switch brand to ${ns.label}`, () => setActiveBrand(ns.id));
                  }
                }}
                className={`w-full text-left px-2.5 py-2 rounded-lg transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                  selected ? 'bg-[#F4F4F5]' : 'hover:bg-[#FAFAFA]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-[#1A1A1A] truncate">{ns.label}</span>
                    <span className="text-[11px] text-[#737373] font-mono">{ns.code}</span>
                  </div>
                  <div className="text-[11px] text-[#616161] truncate mt-0.5">
                    {counts.prods.toLocaleString()} products · {counts.ords.toLocaleString()} orders
                  </div>
                </div>
                {selected && <Check className="w-4 h-4 text-[#008060] shrink-0 mt-0.5" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
