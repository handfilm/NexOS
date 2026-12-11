import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  CheckCircle2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { ShopifyModuleId } from '../../components/cockpit/shopifyCockpitConfig';
import { useCockpitStore } from '../store/useCockpitStore';
import { BRAND_NAMESPACES, BrandId } from '../types';

export interface SidekickDrawerProps {
  activeMod: ShopifyModuleId;
  onNavigate: (mod: ShopifyModuleId, subTab?: string) => void;
}

interface PendingConfirmation {
  id: string;
  title: string;
  impact: string;
  execute: () => void;
}

interface DrawerMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  actions?: { label: string; destructive?: boolean; run: () => void }[];
}

export const SidekickDrawer: React.FC<SidekickDrawerProps> = ({ activeMod, onNavigate }) => {
  const open = useCockpitStore((s) => s.sidekickDrawerOpen);
  const setOpen = useCockpitStore((s) => s.setSidekickDrawerOpen);
  const activeBrand = useCockpitStore((s) => s.activeBrand);
  const setActiveBrand = useCockpitStore((s) => s.setActiveBrand);
  const products = useCockpitStore((s) => s.products);
  const orders = useCockpitStore((s) => s.orders);
  const buyers = useCockpitStore((s) => s.buyers);
  const auditLog = useCockpitStore((s) => s.auditLog);
  const lastUndo = useCockpitStore((s) => s.lastUndo);
  const executeUndo = useCockpitStore((s) => s.executeUndo);
  const verifyAuditIntegrity = useCockpitStore((s) => s.verifyAuditIntegrity);
  const bulkFulfillOrders = useCockpitStore((s) => s.bulkFulfillOrders);
  const bulkCaptureOrders = useCockpitStore((s) => s.bulkCaptureOrders);
  const notifyShell = useCockpitStore((s) => s.notifyShell);

  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<DrawerMessage[]>([]);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);

  const scoped = useMemo(() => {
    const prods = activeBrand === 'ALL' ? products : products.filter((p) => p.brandId === activeBrand);
    const ords = activeBrand === 'ALL' ? orders : orders.filter((o) => o.brandId === activeBrand);
    const byrs = activeBrand === 'ALL' ? buyers : buyers.filter((b) => b.brandId === activeBrand);
    const lowStock = prods.filter((p) => p.status !== 'Archived' && p.totalAvailable <= 20);
    const unfulfilled = ords.filter((o) => o.fulfillmentStatus === 'Unfulfilled');
    const unpaid = ords.filter((o) => o.financialStatus === 'Pending' || o.financialStatus === 'Authorized');
    const exportBottlenecks = ords.filter(
      (o) => o.isExportSla && o.fulfillmentStatus !== 'Fulfilled'
    );
    const totalVariants = prods.reduce((s, p) => s + p.variants.length, 0);
    const gmvBdt = ords.reduce((s, o) => s + Math.max(0, o.totalBdt - o.refundedBdt), 0);
    return {
      prods,
      ords,
      byrs,
      lowStock,
      unfulfilled,
      unpaid,
      exportBottlenecks,
      totalVariants,
      gmvBdt,
    };
  }, [activeBrand, products, orders, buyers]);

  if (!open) return null;

  const brandMeta = BRAND_NAMESPACES.find((b) => b.id === activeBrand) || BRAND_NAMESPACES[0];

  const handleCommand = (raw?: string) => {
    const text = (raw ?? input).trim();
    if (!text) return;
    setInput('');

    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const lower = text.toLowerCase();
    const userMsg: DrawerMessage = { id: `u-${Date.now()}`, role: 'user', text, timestamp: now };

    let replyText = '';
    const actions: DrawerMessage['actions'] = [];

    if (lower.includes('low stock') || lower.includes('inventory')) {
      const topLow = scoped.lowStock
        .slice(0, 4)
        .map((p) => `${p.sku} (${p.totalAvailable} avail)`)
        .join(', ');
      replyText = `${brandMeta.label} has ${scoped.lowStock.length} low-stock product(s) (<= 20 units across 5 locations). Priority SKUs: ${topLow || 'None'}.`;
      actions.push({
        label: 'Open Inventory',
        run: () => onNavigate('PRODUCTS', 'inventory'),
      });
    } else if (lower.includes('sla') || lower.includes('export') || lower.includes('bottleneck')) {
      replyText = `Detected ${scoped.exportBottlenecks.length} open B2B/Export SLA consignment(s) in ${brandMeta.label} awaiting QC / AQL 1.5 or dispatch.`;
      actions.push({
        label: 'Open Orders',
        run: () => onNavigate('ORDERS', 'orders'),
      });
      actions.push({
        label: 'Open Exporters & SLA',
        run: () => onNavigate('SUPPLIERS'),
      });
    } else if (lower.includes('fulfill')) {
      const targetIds = scoped.unfulfilled.slice(0, 25).map((o) => o.id);
      replyText = `${scoped.unfulfilled.length} unfulfilled order(s) in ${brandMeta.label}. Ready to batch fulfill the oldest ${targetIds.length} order(s) after your confirmation.`;
      if (targetIds.length > 0) {
        actions.push({
          label: `Batch Fulfill ${targetIds.length} Orders`,
          destructive: true,
          run: () =>
            setPendingConfirm({
              id: `conf-ful-${Date.now()}`,
              title: `Confirm Batch Fulfillment (${targetIds.length} Orders)`,
              impact: `Marks ${targetIds.length} unfulfilled order(s) in ${brandMeta.label} as Fulfilled, advances SLA checkpoints, and appends an audit log record. Reversible via one-step Undo.`,
              execute: () => {
                const count = bulkFulfillOrders(targetIds);
                notifyShell(`Sidekick fulfilled ${count} order(s)`, 'success');
              },
            }),
        });
      }
    } else if (lower.includes('capture') || lower.includes('payment')) {
      const targetIds = scoped.unpaid.slice(0, 25).map((o) => o.id);
      replyText = `${scoped.unpaid.length} pending/authorized order(s) in ${brandMeta.label}. Operator confirmation required before batch capture.`;
      if (targetIds.length > 0) {
        actions.push({
          label: `Capture ${targetIds.length} Pending Payments`,
          destructive: true,
          run: () =>
            setPendingConfirm({
              id: `conf-cap-${Date.now()}`,
              title: `Confirm Batch Payment Capture (${targetIds.length} Orders)`,
              impact: `Settles open balance due across ${targetIds.length} order(s) in ${brandMeta.label} and logs to the immutable audit ledger.`,
              execute: () => {
                const count = bulkCaptureOrders(targetIds);
                notifyShell(`Sidekick captured ${count} payment(s)`, 'success');
              },
            }),
        });
      }
    } else if (lower.includes('audit') || lower.includes('verify') || lower.includes('hash')) {
      const check = verifyAuditIntegrity();
      replyText = check.valid
        ? `Client IndexedDB audit hash-chain verified intact across ${check.checked} append-only entries (FNV-1a local boundary).`
        : `Audit integrity warning at sequence #${check.brokenAtSeq}.`;
    } else if (lower.includes('brand') || lower.includes('rawx') || lower.includes('arutemika') || lower.includes('handfilm')) {
      const target: BrandId = lower.includes('rawx')
        ? 'RAWX'
        : lower.includes('arutemika')
          ? 'ARUTEMIKA'
          : lower.includes('handfilm')
            ? 'HANDFILM'
            : 'ALL';
      setActiveBrand(target);
      const label = BRAND_NAMESPACES.find((b) => b.id === target)?.label || target;
      replyText = `Switched active workspace scope to ${label}. All KPIs, badges, and tables are now scoped accordingly.`;
    } else {
      replyText = `${brandMeta.label} live snapshot (active view: ${activeMod}): ${scoped.prods.length} products (${scoped.totalVariants.toLocaleString()} variants), ${scoped.ords.length.toLocaleString()} orders (৳${scoped.gmvBdt.toLocaleString()} net GMV), ${scoped.byrs.length} buyers, ${scoped.lowStock.length} low-stock alerts, ${scoped.exportBottlenecks.length} open Export/SLA consignments.`;
      actions.push(
        { label: 'Review Low Stock', run: () => handleCommand('Surface low stock SKUs') },
        { label: 'Check Export SLA', run: () => handleCommand('Surface Export SLA bottlenecks') },
        { label: 'Verify Audit Chain', run: () => handleCommand('Verify audit hash chain') }
      );
    }

    const assistantMsg: DrawerMessage = {
      id: `a-${Date.now() + 1}`,
      role: 'assistant',
      text: replyText,
      timestamp: now,
      actions,
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
  };

  return (
    <aside className="w-[340px] shrink-0 bg-white border-l border-[#DCDCDC] flex flex-col h-full z-30 text-xs text-[#303030]">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#EFEFEF] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 text-[#008060] shrink-0" />
          <div className="min-w-0">
            <div className="font-bold text-[#1A1A1A] text-xs truncate">Sidekick Command Drawer</div>
            <div className="text-[11px] text-[#616161] truncate">
              {brandMeta.label} · {activeMod}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close Sidekick Drawer"
          className="w-7 h-7 rounded-lg hover:bg-[#F1F1F1] text-[#616161] flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Live Scoped State Summary */}
      <div className="px-4 py-3 border-b border-[#EFEFEF] bg-[#FAFAFA] grid grid-cols-2 gap-2.5 tabular-nums">
        <div>
          <div className="text-[11px] text-[#616161]">Catalog Variants</div>
          <div className="text-sm font-bold text-[#1A1A1A]">{scoped.totalVariants.toLocaleString()}</div>
        </div>
        <div>
          <div className="text-[11px] text-[#616161]">Unfulfilled Orders</div>
          <div className="text-sm font-bold text-[#1A1A1A]">{scoped.unfulfilled.length.toLocaleString()}</div>
        </div>
        <div>
          <div className="text-[11px] text-[#616161]">Low-Stock SKUs</div>
          <div className="text-sm font-bold text-[#B45309]">{scoped.lowStock.length.toLocaleString()}</div>
        </div>
        <div>
          <div className="text-[11px] text-[#616161]">Audit Entries</div>
          <div className="text-sm font-bold text-[#0C5132]">{auditLog.length.toLocaleString()}</div>
        </div>
      </div>

      {/* Mandatory Confirmation Guard for Bulk/Destructive Sidekick Commands */}
      {pendingConfirm && (
        <div className="m-3 p-3 rounded-xl border border-[#F59E0B] bg-[#FFFBEB] space-y-2.5">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-[#92400E]">{pendingConfirm.title}</div>
              <p className="text-[11px] text-[#78350F] mt-0.5 leading-relaxed">{pendingConfirm.impact}</p>
            </div>
          </div>
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setPendingConfirm(null)}
              className="px-2.5 py-1 rounded-md border border-[#D4D4D4] bg-white text-[11px] font-semibold text-[#303030] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                pendingConfirm.execute();
                setPendingConfirm(null);
              }}
              className="px-2.5 py-1 rounded-md bg-[#1A1A1A] text-white text-[11px] font-semibold cursor-pointer"
            >
              Confirm &amp; Execute
            </button>
          </div>
        </div>
      )}

      {/* Messages & Quick Commands */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {messages.length === 0 && (
          <div className="space-y-2.5">
            <div className="text-[11px] font-semibold text-[#616161]">State-Aware Quick Actions</div>
            <div className="space-y-1.5">
              {[
                'Summarize live KPIs for active brand',
                'Surface low stock SKUs',
                'Surface Export SLA bottlenecks',
                'Fulfill pending orders',
                'Capture pending payments',
                'Verify audit hash chain',
              ].map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => handleCommand(cmd)}
                  className="w-full text-left px-3 py-2 rounded-lg border border-[#E3E3E3] hover:border-[#1A1A1A] hover:bg-[#FAFAFA] text-xs font-medium text-[#303030] cursor-pointer transition-colors"
                >
                  {cmd}
                </button>
              ))}
            </div>

            {lastUndo && (
              <div className="pt-2 border-t border-[#EFEFEF]">
                <button
                  type="button"
                  onClick={executeUndo}
                  className="w-full px-3 py-2 rounded-lg bg-[#F4F4F5] hover:bg-[#E4E4E7] text-xs font-semibold text-[#1A1A1A] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Undo: {lastUndo.label}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {messages.map((m) => (
          <div
            key={m.id}
            className={`p-3 rounded-xl space-y-2 ${
              m.role === 'user'
                ? 'bg-[#F4F4F5] ml-6 text-[#1A1A1A]'
                : 'bg-white border border-[#E3E3E3] mr-2 text-[#303030]'
            }`}
          >
            <div className="flex items-center justify-between text-[10px] text-[#737373]">
              <span className="font-semibold text-[#1A1A1A]">{m.role === 'user' ? 'Operator' : 'Sidekick'}</span>
              <span className="tabular-nums">{m.timestamp}</span>
            </div>
            <p className="leading-relaxed">{m.text}</p>
            {m.actions && m.actions.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {m.actions.map((act, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={act.run}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                      act.destructive
                        ? 'bg-[#1A1A1A] text-white hover:bg-[#303030]'
                        : 'bg-[#F4F4F5] text-[#1A1A1A] hover:bg-[#E4E4E7]'
                    }`}
                  >
                    {act.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Footer Input */}
      <div className="p-3 border-t border-[#EFEFEF] bg-[#FAFAFA] space-y-2">
        <div className="flex items-center gap-1.5 text-[10px] text-[#616161]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#008060] shrink-0" />
          <span>Bulk &amp; destructive actions require confirmation</span>
        </div>
        <div className="flex items-center gap-1.5 bg-white border border-[#D4D4D4] rounded-lg px-2.5 py-1.5">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleCommand();
              }
            }}
            placeholder="Command Sidekick (e.g. switch brand RAWx)..."
            className="flex-1 bg-transparent border-0 text-xs text-[#1A1A1A] placeholder-[#8A8A8A] focus:outline-none"
          />
          <button
            type="button"
            disabled={!input.trim()}
            onClick={() => handleCommand()}
            aria-label="Run Sidekick command"
            className="w-7 h-7 rounded-md bg-[#1A1A1A] hover:bg-[#303030] disabled:opacity-40 text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>
        {messages.length > 0 && (
          <div className="flex items-center justify-between text-[11px]">
            <span className="inline-flex items-center gap-1 text-[#0C5132]">
              <CheckCircle2 className="w-3 h-3" /> IndexedDB state live
            </span>
            <button
              type="button"
              onClick={() => setMessages([])}
              className="text-[#616161] hover:text-[#1A1A1A] cursor-pointer"
            >
              Clear thread
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
