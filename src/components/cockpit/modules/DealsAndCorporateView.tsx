import React, { useEffect, useState } from 'react';
import { Briefcase, Building2, LayoutGrid, ArrowRightCircle } from 'lucide-react';
import { CockpitCommandStrip } from '../CockpitCommandStrip';
import { HoverDetailCard } from '../HoverDetailCard';
import { B2BDealEngine } from '../../B2BDealEngine';
import CorporateSupplies from '../../CorporateSupplies';

export interface DealsAndCorporateViewProps {
  subTab?: string;
  onConvertToPo: (dealTitle: string) => void;
}

interface DealTile {
  id: string;
  title: string;
  buyer: string;
  fobValue: string;
  stage: 'SAMPLING' | 'NEGOTIATION' | '50% ADVANCE';
  marginPct: string;
  sampleStatus: string;
  terms: string;
}

const ACTIVE_DEALS: DealTile[] = [
  { id: 'deal-1', title: 'NL Winter Leather Jacket Capsule', buyer: 'Rotterdam Outerwear BV', fobValue: '$42,500', stage: 'NEGOTIATION', marginPct: '34.2%', sampleStatus: 'DHL Tracking #7742 · Delivered', terms: 'LC at Sight' },
  { id: 'deal-2', title: 'Tokyo Corporate Cardholder Batch', buyer: 'Arutemika Retail Desk (JP)', fobValue: '$18,900', stage: 'SAMPLING', marginPct: '38.5%', sampleStatus: 'Mold #14 Sample In QC (7-10d)', terms: 'TT 50% Advance' },
  { id: 'deal-3', title: 'RAWx 280 GSM Heavyweight Tees', buyer: 'Berlin Streetwear GmbH', fobValue: '$29,400', stage: '50% ADVANCE', marginPct: '31.8%', sampleStatus: 'Approved · Cutting Slot Booked', terms: 'TT Net 30' },
  { id: 'deal-4', title: 'Executive Gift Folio Boxed Kits', buyer: 'Dhaka Bank Corporate Gifts', fobValue: '$15,200', stage: 'NEGOTIATION', marginPct: '41.0%', sampleStatus: 'Debossed Brass Sample Ready', terms: '50% PO Deposit' },
];

export const DealsAndCorporateView: React.FC<DealsAndCorporateViewProps> = ({ subTab = 'CARDS', onConvertToPo }) => {
  const [viewMode, setViewMode] = useState<'cards' | 'engine' | 'corporate'>(
    subTab === 'CORPORATE' ? 'corporate' : subTab === 'DEAL_ENGINE' ? 'engine' : 'cards'
  );
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (subTab === 'CORPORATE') setViewMode('corporate');
    else if (subTab === 'DEAL_ENGINE') setViewMode('engine');
    else if (subTab === 'CARDS') setViewMode('cards');
  }, [subTab]);

  const handleConvert = async (deal: DealTile) => {
    try {
      await fetch('/api/factory-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          styleName: deal.title,
          buyerName: deal.buyer,
          fobValue: deal.fobValue,
          terms: deal.terms,
        }),
      });
    } catch {}
    setNotice(`Converted "${deal.title}" into Factory PO Draft`);
    onConvertToPo(deal.title);
    setTimeout(() => setNotice(null), 4000);
  };

  return (
    <div className="flex flex-col min-h-full bg-[#0a0a0a] text-zinc-100">
      <CockpitCommandStrip
        icon={<Briefcase className="w-4 h-4 text-[#e11d48]" />}
        title={viewMode === 'corporate' ? 'CORPORATE SUPPLIES' : 'B2B DEALS & CORPORATE'}
        countText={`${ACTIVE_DEALS.length} PIPELINE`}
        accent="crimson"
        viewSwitchers={[
          { id: 'cards', label: 'Pipeline Tiles', icon: <LayoutGrid className="w-3.5 h-3.5" />, active: viewMode === 'cards', onClick: () => setViewMode('cards') },
          { id: 'engine', label: 'B2B Deal Closer Engine', icon: <Briefcase className="w-3.5 h-3.5" />, active: viewMode === 'engine', onClick: () => setViewMode('engine') },
          { id: 'corporate', label: 'Corporate Supplies', icon: <Building2 className="w-3.5 h-3.5" />, active: viewMode === 'corporate', onClick: () => setViewMode('corporate') },
        ]}
        primaryAction={{
          label: viewMode === 'corporate' ? 'SHOW PIPELINE' : 'CORP SUPPLIES',
          tone: 'neutral',
          onClick: () => setViewMode((m) => (m === 'corporate' ? 'cards' : 'corporate')),
        }}
      />

      {notice && (
        <div className="px-4 py-2 bg-[#10b981]/15 border-b border-[#10b981] font-mono text-xs text-[#10b981]">
          {notice}
        </div>
      )}

      {viewMode === 'engine' ? (
        <div className="p-3 sm:p-5 pb-24 max-w-[1600px] w-full mx-auto">
          <B2BDealEngine mode="embedded" />
        </div>
      ) : viewMode === 'corporate' ? (
        <div className="pb-24">
          <CorporateSupplies />
        </div>
      ) : (
        <div className="p-3 sm:p-5 pb-24 max-w-[1600px] w-full mx-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {ACTIVE_DEALS.map((deal) => (
              <HoverDetailCard
                key={deal.id}
                aspect="square"
                accent="crimson"
                statusDot={deal.stage === '50% ADVANCE' ? 'lime' : 'amber'}
                topRightBadge={
                  <span className="px-1.5 py-0.5 border border-[#e11d48]/60 bg-[#0a0a0a] font-mono text-[9px] text-[#e11d48] uppercase">
                    {deal.stage}
                  </span>
                }
                emblem={<Briefcase className="w-11 h-11 text-zinc-200" strokeWidth={1.6} />}
                layer1Title={deal.title}
                layer1Metric={deal.fobValue}
                layer1MetricSub={deal.buyer}
                overlayTitle={deal.title}
                overlaySubtitle={deal.buyer}
                specs={[
                  { label: 'Target Margin', value: deal.marginPct, highlight: true },
                  { label: 'Samples', value: deal.sampleStatus },
                  { label: 'Terms', value: deal.terms },
                ]}
                actions={[
                  { id: 'po', label: 'Convert to PO', icon: <ArrowRightCircle className="w-3 h-3" />, tone: 'crimson', onClick: () => handleConvert(deal) },
                  { id: 'open', label: 'Deal Closer', icon: <Briefcase className="w-3 h-3" />, onClick: () => setViewMode('engine') },
                ]}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
