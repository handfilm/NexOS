import React, { useState } from 'react';
import {
  LayoutGrid,
  FolderSync,
  Layers,
  Factory,
  Users,
  ReceiptText,
  Gauge,
  Briefcase,
  Package,
  Sparkles,
  ShieldAlert,
  ChevronRight,
  Menu,
  X,
} from 'lucide-react';
import { COCKPIT_MODULES, CockpitModuleId, SubMenuAction } from './cockpitTypes';

export interface SlimIconRailProps {
  activeModule: CockpitModuleId;
  activeSubTab?: string;
  onSelectModule: (modId: CockpitModuleId, subTab?: string) => void;
  onQuickAction?: (action: NonNullable<SubMenuAction['action']>) => void;
  onOpenVaultModal?: () => void;
  counts?: Partial<Record<CockpitModuleId, string>>;
}

export function getModuleIcon(id: CockpitModuleId, size = 'w-4 h-4'): React.ReactNode {
  switch (id) {
    case 'COMMAND_HOME':
      return <LayoutGrid className={size} />;
    case 'SELLER_OS':
      return <FolderSync className={size} />;
    case 'FEDERATED_CATALOG':
      return <Layers className={size} />;
    case 'SUPPLIERS':
      return <Factory className={size} />;
    case 'CUSTOMERS':
      return <Users className={size} />;
    case 'ORDERS':
      return <ReceiptText className={size} />;
    case 'FACTORY_SLA':
      return <Gauge className={size} />;
    case 'B2B_DEALS':
      return <Briefcase className={size} />;
    case 'VAULT_REORDER':
      return <Package className={size} />;
    case 'AI_ADVISOR':
      return <Sparkles className={size} />;
  }
}

export const SlimIconRail: React.FC<SlimIconRailProps> = ({
  activeModule,
  activeSubTab,
  onSelectModule,
  onQuickAction,
  onOpenVaultModal,
  counts = {},
}) => {
  const [hoveredModule, setHoveredModule] = useState<CockpitModuleId | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSubClick = (modId: CockpitModuleId, sub: SubMenuAction) => {
    setHoveredModule(null);
    setMobileMenuOpen(false);
    if (sub.action && onQuickAction) {
      onQuickAction(sub.action);
      return;
    }
    onSelectModule(modId, sub.subTab);
  };

  const renderFlyout = (modId: CockpitModuleId) => {
    const mod = COCKPIT_MODULES.find((m) => m.id === modId);
    if (!mod) return null;
    const liveBadge = counts[mod.id] || mod.defaultCount;

    return (
      <div
        onMouseEnter={() => setHoveredModule(mod.id)}
        onMouseLeave={() => setHoveredModule(null)}
        className="w-64 bg-[#0a0a0a] border border-[#242424] shadow-2xl p-2.5 space-y-2 z-50"
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#242424]">
          <div className="min-w-0">
            <div className="font-mono text-[9px] uppercase tracking-widest text-zinc-500">
              {mod.cmsGroupLabel} · #{mod.code}
            </div>
            <div className="text-xs font-bold uppercase tracking-wider text-white truncate">
              {mod.title}
            </div>
          </div>
          <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-[#121212] border border-[#242424] text-[#10b981] tabular-nums shrink-0">
            {liveBadge}
          </span>
        </div>

        <div className="space-y-1">
          {mod.subActions.map((sub) => {
            const isSubActive = activeModule === mod.id && activeSubTab === sub.subTab;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => handleSubClick(mod.id, sub)}
                className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 text-left text-[11px] font-mono border transition-colors cursor-pointer ${
                  isSubActive
                    ? 'bg-[#e11d48]/15 border-[#e11d48] text-white'
                    : 'bg-[#121212] border-[#242424] text-zinc-300 hover:text-white hover:border-zinc-500'
                }`}
              >
                <span className="truncate">{sub.label}</span>
                <div className="flex items-center gap-1 shrink-0">
                  {sub.badge && (
                    <span className="px-1 py-0.5 text-[9px] uppercase bg-[#0a0a0a] border border-[#242424] text-[#10b981]">
                      {sub.badge}
                    </span>
                  )}
                  <ChevronRight className="w-3 h-3 text-zinc-500" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* ── Desktop Permanent 52px Slim Rail ── */}
      <aside
        onMouseLeave={() => setHoveredModule(null)}
        className="hidden md:flex flex-col items-center justify-between w-[52px] min-w-[52px] max-w-[52px] h-full bg-[#0a0a0a] border-r border-[#242424] py-2 select-none relative z-40 shrink-0"
      >
        {/* Top Brand Square Mark */}
        <div className="flex flex-col items-center gap-2 w-full">
          <button
            type="button"
            onClick={() => onSelectModule('COMMAND_HOME', 'OVERVIEW')}
            title="HANDS & HEAD · NexOS"
            className="w-9 h-9 border border-[#242424] bg-[#121212] hover:border-[#e11d48] flex items-center justify-center font-mono text-[11px] font-black tracking-tighter text-white cursor-pointer"
          >
            H&amp;H
          </button>

          <div className="w-6 h-px bg-[#242424]" />

          {/* 10 Module Icons */}
          <nav className="flex flex-col items-center gap-1 w-full px-1.5">
            {COCKPIT_MODULES.map((mod, idx) => {
              const isActive = activeModule === mod.id;
              const prevGroup = idx > 0 ? COCKPIT_MODULES[idx - 1].cmsGroup : mod.cmsGroup;
              const showSep = idx > 0 && prevGroup !== mod.cmsGroup;

              return (
                <React.Fragment key={mod.id}>
                  {showSep && <div className="w-5 h-px bg-[#242424] my-0.5" />}
                  <div
                    className="relative w-full flex justify-center"
                    onMouseEnter={() => setHoveredModule(mod.id)}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setHoveredModule(null);
                        onSelectModule(mod.id);
                      }}
                      title={`${mod.title} (${counts[mod.id] || mod.defaultCount})`}
                      aria-label={mod.title}
                      className={`w-9 h-9 flex items-center justify-center border transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#e11d48] border-[#e11d48] text-white'
                          : 'bg-[#121212] border-[#242424] text-zinc-400 hover:text-white hover:border-zinc-500'
                      }`}
                    >
                      {getModuleIcon(mod.id, 'w-4 h-4')}
                    </button>

                    {hoveredModule === mod.id && (
                      <div className="absolute left-[46px] top-0 pl-1.5">
                        {renderFlyout(mod.id)}
                      </div>
                    )}
                  </div>
                </React.Fragment>
              );
            })}
          </nav>
        </div>

        {/* Bottom Vault Shield Trigger */}
        <div className="flex flex-col items-center gap-1.5 w-full px-1.5 pt-2 border-t border-[#242424]">
          <button
            type="button"
            onClick={() => onOpenVaultModal?.()}
            title="Dual-Site Mirror Health & Backup Vault"
            aria-label="Backup Vault"
            className="w-9 h-9 flex items-center justify-center border border-[#242424] bg-[#121212] text-[#10b981] hover:border-[#10b981] cursor-pointer"
          >
            <ShieldAlert className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* ── Mobile Compact Header Trigger + Slide Drawer ── */}
      <div className="md:hidden fixed bottom-3 left-3 z-40">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open Cockpit Modules"
          className="h-10 px-3 bg-[#0a0a0a] border border-[#e11d48] text-white font-mono text-[11px] font-bold uppercase flex items-center gap-2 shadow-2xl cursor-pointer"
        >
          <Menu className="w-4 h-4 text-[#e11d48]" />
          <span>H&amp;H · 10 MODS</span>
        </button>
      </div>

      {mobileMenuOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/80 flex"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-72 max-w-[85vw] h-full bg-[#0a0a0a] border-r border-[#242424] p-3 overflow-y-auto space-y-2"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#242424]">
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-white">
                HANDS &amp; HEAD · COCKPIT
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1 border border-[#242424] text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {COCKPIT_MODULES.map((mod) => {
              const isActive = activeModule === mod.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => {
                    onSelectModule(mod.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 border text-left font-mono text-[11px] uppercase cursor-pointer ${
                    isActive
                      ? 'bg-[#e11d48]/15 border-[#e11d48] text-white'
                      : 'bg-[#121212] border-[#242424] text-zinc-300'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {getModuleIcon(mod.id, 'w-3.5 h-3.5 shrink-0')}
                    <span className="truncate">{mod.title}</span>
                  </div>
                  <span className="text-[10px] text-[#10b981] tabular-nums shrink-0">
                    {counts[mod.id] || mod.defaultCount}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
};
