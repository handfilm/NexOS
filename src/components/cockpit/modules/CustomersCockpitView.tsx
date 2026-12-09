import React, { useEffect, useState, useMemo } from 'react';
import { Users, LayoutGrid, Table, MessageCircle, Megaphone, X } from 'lucide-react';
import { CockpitCommandStrip } from '../CockpitCommandStrip';
import { HoverDetailCard } from '../HoverDetailCard';
import { CustomerDirectory } from '../../CustomerDirectory';
import { CustomerRecord } from '../../../lib/persistence';

export interface CustomersCockpitViewProps {
  customers: CustomerRecord[];
  subTab?: string;
}

function countryFlag(country?: unknown): string {
  const c = String(country || 'BD').toUpperCase();
  if (c.includes('NL')) return '🇳🇱';
  if (c.includes('DE')) return '🇩🇪';
  if (c.includes('GB') || c.includes('UK')) return '🇬🇧';
  if (c.includes('JP') || c.includes('JAPAN')) return '🇯🇵';
  if (c.includes('US')) return '🇺🇸';
  if (c.includes('ES')) return '🇪🇸';
  return '🇧🇩';
}

export const CustomersCockpitView: React.FC<CustomersCockpitViewProps> = ({ customers, subTab = 'CARDS' }) => {
  const [viewMode, setViewMode] = useState<'cards' | 'full'>(subTab === 'FULL_CRM' ? 'full' : 'cards');
  const [cohortFilter, setCohortFilter] = useState<'ALL' | 'VIP'>(subTab === 'VIP' ? 'VIP' : 'ALL');
  const [apiPatrons, setApiPatrons] = useState<CustomerRecord[]>([]);
  const [totalCount, setTotalCount] = useState<number>(15254);
  const [loading, setLoading] = useState(false);
  const [waModalTarget, setWaModalTarget] = useState<CustomerRecord | null>(null);
  const [waMessage, setWaMessage] = useState('');

  useEffect(() => {
    if (subTab === 'FULL_CRM') setViewMode('full');
    else if (subTab === 'VIP') {
      setViewMode('cards');
      setCohortFilter('VIP');
    } else if (subTab === 'CARDS') {
      setViewMode('cards');
      setCohortFilter('ALL');
    }
  }, [subTab]);

  const loadPatrons = async () => {
    setLoading(true);
    try {
      const [listRes, statsRes] = await Promise.all([
        fetch('/api/customers?limit=36').then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/customers/stats').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      if (statsRes?.total || statsRes?.count) {
        setTotalCount(Number(statsRes.total || statsRes.count));
      }
      const list = Array.isArray(listRes?.items) ? listRes.items : Array.isArray(listRes) ? listRes : [];
      if (list.length > 0) setApiPatrons(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPatrons();
  }, []);

  const mergedPatrons = useMemo(() => {
    const source = customers.length > 0 ? customers : apiPatrons;
    const base = source.slice(0, 40);
    if (cohortFilter === 'VIP') {
      return base.filter((c) => {
        const tagArr = Array.isArray(c.tags) ? c.tags.map((t) => String(t)) : [];
        return Number(c.totalSpent || 0) >= 5000 || tagArr.some((t) => /vip|eu|export/i.test(t));
      });
    }
    return base;
  }, [customers, apiPatrons, cohortFilter]);

  return (
    <div className="flex flex-col min-h-full bg-[#0a0a0a] text-zinc-100">
      <CockpitCommandStrip
        icon={<Users className="w-4 h-4 text-[#10b981]" />}
        title="CUSTOMER DIRECTORY"
        countText={`${Math.max(totalCount, customers.length).toLocaleString()} PATRONS`}
        accent="lime"
        onRefresh={loadPatrons}
        isRefreshing={loading}
        viewSwitchers={[
          { id: 'cards', label: 'Patron Avatar Tiles', icon: <LayoutGrid className="w-3.5 h-3.5" />, active: viewMode === 'cards', onClick: () => setViewMode('cards') },
          { id: 'full', label: 'Full CRM Table', icon: <Table className="w-3.5 h-3.5" />, active: viewMode === 'full', onClick: () => setViewMode('full') },
        ]}
        primaryAction={{
          label: cohortFilter === 'VIP' ? 'ALL PATRONS' : 'VIP / EU ONLY',
          tone: 'neutral',
          onClick: () => setCohortFilter((prev) => (prev === 'VIP' ? 'ALL' : 'VIP')),
        }}
      />

      {viewMode === 'full' ? (
        <div className="p-3 sm:p-5 pb-24 max-w-[1600px] w-full mx-auto">
          <CustomerDirectory />
        </div>
      ) : (
        <div className="p-3 sm:p-5 pb-24 max-w-[1600px] w-full mx-auto">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {mergedPatrons.map((c, idx) => {
              const name = String(c.name || c.companyName || `Patron ${idx + 1}`);
              const company = String(c.companyName || c.city || 'Verified Patron');
              const phone = String(c.phone || 'Not listed');
              const email = String(c.email || 'Not listed');
              const orderCnt = Number(c.totalOrders || 1);
              const spend = Number(c.totalSpent || 0);
              const initials = name.split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase() || 'PT';
              const rawTags = Array.isArray(c.tags) ? c.tags.map((t) => String(t)) : [];
              const cohorts = rawTags.length > 0 ? rawTags : spend > 8000 ? ['VIP', 'EU Export'] : ['Atelier Direct'];

              return (
                <HoverDetailCard
                  key={c.id || `cust-${idx}`}
                  aspect="square"
                  accent="lime"
                  statusDot={spend > 5000 ? 'lime' : 'amber'}
                  emblem={
                    <div className="w-16 h-16 border border-[#242424] bg-[#0a0a0a] flex items-center justify-center font-mono text-xl font-black text-[#10b981]">
                      {initials}
                    </div>
                  }
                  topRightBadge={
                    <span className="px-1.5 py-0.5 bg-[#0a0a0a] border border-[#242424] text-xs">
                      {countryFlag(c.country)}
                    </span>
                  }
                  layer1Title={name}
                  layer1Metric={`৳${spend.toLocaleString()}`}
                  layer1MetricSub={`${orderCnt} Orders`}
                  overlayTitle={name}
                  overlaySubtitle={company}
                  specs={[
                    { label: 'Phone', value: phone },
                    { label: 'Email', value: email },
                    { label: 'Orders', value: `${orderCnt} Orders`, highlight: true },
                  ]}
                  tags={cohorts}
                  actions={[
                    {
                      id: 'wa',
                      label: 'WhatsApp',
                      icon: <MessageCircle className="w-3 h-3" />,
                      tone: 'lime',
                      onClick: () => {
                        setWaMessage(`Assalamu Alaikum ${name}, HANDS & HEAD Atelier export drop & private lookbook ready.`);
                        setWaModalTarget(c);
                      },
                    },
                    {
                      id: 'broadcast',
                      label: 'AI Broadcast',
                      icon: <Megaphone className="w-3 h-3" />,
                      onClick: () => {
                        if (typeof (window as any).openWhatsAppCampaignStudio === 'function') {
                          (window as any).openWhatsAppCampaignStudio();
                        } else {
                          setViewMode('full');
                        }
                      },
                    },
                  ]}
                />
              );
            })}
          </div>
        </div>
      )}

      {waModalTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setWaModalTarget(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-[#0a0a0a] border border-[#10b981] p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#242424] pb-2">
              <span className="font-mono text-xs font-bold uppercase text-white">
                WHATSAPP DISPATCH · {String(waModalTarget.name || 'Patron')}
              </span>
              <button type="button" onClick={() => setWaModalTarget(null)} className="text-zinc-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="font-mono text-[10px] text-zinc-400">TO: {String(waModalTarget.phone || 'No phone stored')}</div>
            <textarea rows={4} value={waMessage} onChange={(e) => setWaMessage(e.target.value)} className="w-full bg-[#121212] border border-[#242424] p-2.5 text-xs text-white font-mono" />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(waMessage);
                  setWaModalTarget(null);
                }}
                className="flex-1 py-2 border border-[#242424] bg-[#121212] text-xs font-mono uppercase text-zinc-200 cursor-pointer"
              >
                COPY MESSAGE
              </button>
              <a
                href={`https://wa.me/${String(waModalTarget.phone || '').replace(/[^0-9]/g, '')}?text=${encodeURIComponent(waMessage)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2 bg-[#10b981] text-black text-center text-xs font-mono font-bold uppercase"
              >
                SEND VIA WHATSAPP
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
