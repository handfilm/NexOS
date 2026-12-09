import React, { useEffect, useState } from 'react';
import { Package, LayoutGrid, Table, RefreshCw } from 'lucide-react';
import { CockpitCommandStrip } from '../CockpitCommandStrip';
import { HoverDetailCard } from '../HoverDetailCard';
import VaultAndReorderEngine from '../../VaultAndReorderEngine';

export interface VaultAndReorderCockpitViewProps {
  subTab?: string;
}

interface MaterialItem {
  id: string;
  name: string;
  category: string;
  stockLevel: string;
  minThreshold: string;
  lowStock: boolean;
  preferredSupplier: string;
  lastUnitCost: string;
}

const VAULT_MATERIALS: MaterialItem[] = [
  { id: 'mat-1', name: 'Vegetable-Tanned Cowhide', category: 'FULL-GRAIN HIDE', stockLevel: '420 sq.ft', minThreshold: '600 sq.ft (LOW)', lowStock: true, preferredSupplier: 'Hazaribagh Savar Tannery #4', lastUnitCost: '$3.85 / sq.ft' },
  { id: 'mat-2', name: 'YKK #8 Brass Zippers', category: 'HARDWARE TRIM', stockLevel: '3,400 pcs', minThreshold: '1,000 pcs', lowStock: false, preferredSupplier: 'YKK Bangladesh EPZ', lastUnitCost: '$0.62 / pc' },
  { id: 'mat-3', name: '280 GSM Combed Cotton Roll', category: 'RAWx KNIT JERSEY', stockLevel: '190 kg', minThreshold: '350 kg (LOW)', lowStock: true, preferredSupplier: 'Gazipur Circular Knit Mill', lastUnitCost: '$6.40 / kg' },
  { id: 'mat-4', name: 'Solid Brass Saddle Buckles', category: 'CAST HARDWARE', stockLevel: '1,850 pcs', minThreshold: '500 pcs', lowStock: false, preferredSupplier: 'Narayanganj Foundry Co.', lastUnitCost: '$1.15 / pc' },
  { id: 'mat-5', name: 'Waxed Linen Thread (1.0mm)', category: 'STITCHING', stockLevel: '140 spools', minThreshold: '80 spools', lowStock: false, preferredSupplier: 'Dhaka Atelier Supply', lastUnitCost: '$4.20 / spool' },
  { id: 'mat-6', name: 'Aniline Lambskin Lining', category: 'LINING HIDE', stockLevel: '160 sq.ft', minThreshold: '300 sq.ft (LOW)', lowStock: true, preferredSupplier: 'Savar Leather Guild #2', lastUnitCost: '$2.95 / sq.ft' },
];

export const VaultAndReorderCockpitView: React.FC<VaultAndReorderCockpitViewProps> = ({ subTab = 'CARDS' }) => {
  const [viewMode, setViewMode] = useState<'cards' | 'full'>(subTab === 'FULL_VAULT' ? 'full' : 'cards');
  const [rfqSentId, setRfqSentId] = useState<string | null>(null);

  useEffect(() => {
    if (subTab === 'FULL_VAULT') setViewMode('full');
    else if (subTab === 'CARDS') setViewMode('cards');
  }, [subTab]);

  const sendReorderRfq = async (mat: MaterialItem) => {
    try {
      await fetch('/api/marketplace/rfq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supplierName: mat.preferredSupplier,
          material: mat.name,
          unitCost: mat.lastUnitCost,
          type: 'MATERIAL_REORDER',
        }),
      });
    } catch {}
    setRfqSentId(mat.id);
    setTimeout(() => setRfqSentId(null), 3500);
  };

  return (
    <div className="flex flex-col min-h-full bg-[#0a0a0a] text-zinc-100">
      <CockpitCommandStrip
        icon={<Package className="w-4 h-4 text-[#10b981]" />}
        title="VAULT & REORDER"
        countText={`${VAULT_MATERIALS.filter((m) => m.lowStock).length} REORDER ALERTS`}
        accent="lime"
        viewSwitchers={[
          { id: 'cards', label: 'Material Vault Tiles', icon: <LayoutGrid className="w-3.5 h-3.5" />, active: viewMode === 'cards', onClick: () => setViewMode('cards') },
          { id: 'full', label: 'Remittance & Deadstock Vault', icon: <Table className="w-3.5 h-3.5" />, active: viewMode === 'full', onClick: () => setViewMode('full') },
        ]}
        primaryAction={{
          label: viewMode === 'full' ? 'MATERIAL TILES' : 'REMITTANCE ENGINE',
          tone: 'neutral',
          onClick: () => setViewMode((v) => (v === 'full' ? 'cards' : 'full')),
        }}
      />

      {viewMode === 'full' ? (
        <div className="p-3 sm:p-5 pb-24 max-w-[1600px] w-full mx-auto">
          <VaultAndReorderEngine mode="embedded" />
        </div>
      ) : (
        <div className="p-3 sm:p-5 pb-24 max-w-[1600px] w-full mx-auto">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {VAULT_MATERIALS.map((mat) => (
              <HoverDetailCard
                key={mat.id}
                aspect="square"
                accent={mat.lowStock ? 'crimson' : 'lime'}
                statusDot={mat.lowStock ? 'crimson' : 'lime'}
                topRightBadge={
                  <span className={`px-1.5 py-0.5 border font-mono text-[9px] uppercase ${mat.lowStock ? 'border-[#e11d48] text-[#e11d48]' : 'border-[#10b981]/50 text-[#10b981]'}`}>
                    {mat.lowStock ? 'REORDER' : 'HEALTHY'}
                  </span>
                }
                emblem={<Package className={`w-11 h-11 ${mat.lowStock ? 'text-[#e11d48]' : 'text-[#10b981]'}`} strokeWidth={1.6} />}
                layer1Title={mat.name}
                layer1Metric={mat.stockLevel}
                layer1MetricSub={mat.category}
                overlayTitle={mat.name}
                overlaySubtitle={mat.preferredSupplier}
                specs={[
                  { label: 'Threshold', value: mat.minThreshold, highlight: !mat.lowStock },
                  { label: 'Last Cost', value: mat.lastUnitCost },
                  { label: 'Supplier', value: mat.preferredSupplier },
                ]}
                actions={[
                  {
                    id: 'reorder',
                    label: rfqSentId === mat.id ? 'RFQ Sent' : '1-Click RFQ',
                    icon: <RefreshCw className="w-3 h-3" />,
                    tone: mat.lowStock ? 'crimson' : 'lime',
                    onClick: () => sendReorderRfq(mat),
                  },
                  { id: 'vault', label: 'Full Vault', onClick: () => setViewMode('full') },
                ]}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
