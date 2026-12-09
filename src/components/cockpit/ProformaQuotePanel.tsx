import React, { useMemo, useState } from 'react';
import { FileText, Copy, Check, Printer, MessageCircle, Mail, ShieldCheck } from 'lucide-react';

export interface ProformaQuotePanelProps {
  defaultRef?: string;
  defaultBuyer?: string;
  defaultBaseUsd?: number;
  defaultMaterial?: string;
  entityBrand?: 'HANDS & HEAD' | 'Arutemika';
}

export const ProformaQuotePanel: React.FC<ProformaQuotePanelProps> = ({
  defaultRef = 'HH-EXPORT-MOLD-14',
  defaultBuyer = 'EU / Dhaka Export Buyer',
  defaultBaseUsd = 22,
  defaultMaterial = 'Full-Grain Vegetable-Tanned Cowhide · 316L Stainless Hardware',
  entityBrand = 'HANDS & HEAD',
}) => {
  const [styleRef, setStyleRef] = useState(defaultRef);
  const [buyerName, setBuyerName] = useState(defaultBuyer);
  const [baseFobUsd, setBaseFobUsd] = useState<number>(Math.max(4, defaultBaseUsd));
  const [materialSpec, setMaterialSpec] = useState(defaultMaterial);
  const [includeEudr, setIncludeEudr] = useState(true);
  const [includeReach, setIncludeReach] = useState(true);
  const [copiedMode, setCopiedMode] = useState<'WA' | 'EMAIL' | null>(null);

  const fxBdt = 119;
  const tiers = useMemo(
    () => [
      { label: '50-199 pcs', minQty: 50, fobUsd: Number((baseFobUsd * 1.0).toFixed(2)) },
      { label: '200-499 pcs', minQty: 200, fobUsd: Number((baseFobUsd * 0.88).toFixed(2)) },
      { label: '500+ pcs', minQty: 500, fobUsd: Number((baseFobUsd * 0.76).toFixed(2)) },
    ],
    [baseFobUsd]
  );

  const commitmentLine = 'Ready to produce 1,000 meters of any fabric in 3 days';
  const complianceList = [includeEudr ? 'EUDR Traceable' : null, includeReach ? 'REACH / Nickel-Free' : null, 'AQL 2.5 QC']
    .filter(Boolean)
    .join(' · ');

  const quoteSummaryText = useMemo(() => {
    const header =
      entityBrand === 'Arutemika'
        ? `ARUTEMIKA (arutemika.com) — Independent Real Leather Exporter | Tech by HANDS & HEAD`
        : `HANDS & HEAD (b2b.handsandhead.com) — B2B PROFORMA QUOTE & TECH-PACK`;
    return [
      header,
      `Buyer: ${buyerName}`,
      `Style / Ref: ${styleRef}`,
      `Material Spec: ${materialSpec}`,
      `Compliance: ${complianceList}`,
      `3-Tier FOB Pricing:`,
      ...tiers.map(
        (t) => `- ${t.label}: $${t.fobUsd.toFixed(2)} USD / pc (৳${Math.round(t.fobUsd * fxBdt).toLocaleString()} BDT)`
      ),
      `Production Guarantee: ${commitmentLine}`,
    ].join('\n');
  }, [entityBrand, buyerName, styleRef, materialSpec, complianceList, tiers]);

  const copyText = (mode: 'WA' | 'EMAIL') => {
    navigator.clipboard?.writeText(quoteSummaryText);
    setCopiedMode(mode);
    setTimeout(() => setCopiedMode(null), 2400);
  };

  return (
    <div className="border border-[#242424] bg-[#111316] p-3 space-y-3 font-mono text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242424] pb-2">
        <div className="flex items-center gap-1.5 font-bold uppercase text-white">
          <FileText className="w-3.5 h-3.5 text-[#eab308]" />
          <span>1-Click B2B Proforma &amp; Tech-Pack</span>
        </div>
        <div className="flex items-center gap-1 text-[9px]">
          {includeEudr && (
            <span className="px-1.5 py-0.5 border border-[#10b981]/50 text-[#10b981] flex items-center gap-1">
              <ShieldCheck className="w-2.5 h-2.5" /> EUDR
            </span>
          )}
          {includeReach && (
            <span className="px-1.5 py-0.5 border border-[#eab308]/50 text-[#eab308]">REACH</span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <label className="text-[10px] text-zinc-400 uppercase">
          Style / SKU Ref
          <input
            value={styleRef}
            onChange={(e) => setStyleRef(e.target.value)}
            className="mt-1 w-full bg-[#0a0a0a] border border-[#242424] focus:border-[#10b981] px-2 py-1.5 text-white outline-none"
          />
        </label>
        <label className="text-[10px] text-zinc-400 uppercase">
          Base FOB (50-199 pcs USD)
          <input
            type="number"
            min={1}
            step="0.5"
            value={baseFobUsd}
            onChange={(e) => setBaseFobUsd(Math.max(1, Number(e.target.value) || 1))}
            className="mt-1 w-full bg-[#0a0a0a] border border-[#242424] focus:border-[#10b981] px-2 py-1.5 text-white tabular-nums outline-none"
          />
        </label>
      </div>

      <label className="block text-[10px] text-zinc-400 uppercase">
        Buyer / Consignee
        <input
          value={buyerName}
          onChange={(e) => setBuyerName(e.target.value)}
          className="mt-1 w-full bg-[#0a0a0a] border border-[#242424] focus:border-[#10b981] px-2 py-1.5 text-white outline-none"
        />
      </label>

      <label className="block text-[10px] text-zinc-400 uppercase">
        Spec Sheet &amp; Mill Material
        <textarea
          rows={2}
          value={materialSpec}
          onChange={(e) => setMaterialSpec(e.target.value)}
          className="mt-1 w-full bg-[#0a0a0a] border border-[#242424] focus:border-[#10b981] px-2 py-1.5 text-white outline-none"
        />
      </label>

      <div className="flex flex-wrap gap-3 text-[10px] text-zinc-300">
        <label className="flex items-center gap-1.5 cursor-pointer">
          <input type="checkbox" checked={includeEudr} onChange={(e) => setIncludeEudr(e.target.checked)} />
          <span>EUDR Certified</span>
        </label>
        <label className="flex items-center gap-1.5 cursor-pointer">
          <input type="checkbox" checked={includeReach} onChange={(e) => setIncludeReach(e.target.checked)} />
          <span>REACH Certified</span>
        </label>
      </div>

      <table className="w-full text-left border-collapse border border-[#242424] text-[11px]">
        <thead>
          <tr className="bg-[#0a0a0a] border-b border-[#242424] text-zinc-400 text-[9px] uppercase">
            <th className="p-2">Volume Tier</th>
            <th className="p-2 text-right">FOB USD</th>
            <th className="p-2 text-right">Est. BDT</th>
          </tr>
        </thead>
        <tbody>
          {tiers.map((t) => (
            <tr key={t.label} className="border-b border-[#242424] last:border-b-0">
              <td className="p-2 font-bold text-zinc-100">{t.label}</td>
              <td className="p-2 text-right font-bold text-[#10b981] tabular-nums">${t.fobUsd.toFixed(2)}</td>
              <td className="p-2 text-right text-zinc-300 tabular-nums">
                ৳{Math.round(t.fobUsd * fxBdt).toLocaleString()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="border border-[#10b981]/40 bg-[#0a0a0a] px-2.5 py-2 text-[10px] text-[#10b981]">
        {commitmentLine}
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => copyText('WA')}
          className="py-1.5 px-2 bg-[#10b981] text-black font-bold uppercase text-[10px] flex items-center justify-center gap-1 cursor-pointer"
        >
          {copiedMode === 'WA' ? <Check className="w-3 h-3" /> : <MessageCircle className="w-3 h-3" />}
          <span>{copiedMode === 'WA' ? 'Copied' : 'Copy WA'}</span>
        </button>
        <button
          type="button"
          onClick={() => copyText('EMAIL')}
          className="py-1.5 px-2 border border-[#242424] bg-[#0a0a0a] hover:border-zinc-400 text-zinc-100 uppercase text-[10px] flex items-center justify-center gap-1 cursor-pointer"
        >
          {copiedMode === 'EMAIL' ? <Check className="w-3 h-3 text-[#10b981]" /> : <Mail className="w-3 h-3" />}
          <span>{copiedMode === 'EMAIL' ? 'Copied' : 'Email Copy'}</span>
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="py-1.5 px-2 border border-[#242424] bg-[#0a0a0a] hover:border-[#eab308] text-zinc-100 uppercase text-[10px] flex items-center justify-center gap-1 cursor-pointer"
        >
          <Printer className="w-3 h-3" />
          <span>Print PDF</span>
        </button>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => copyText('EMAIL')}
          className="text-[9px] text-zinc-400 hover:text-white flex items-center gap-1 cursor-pointer"
        >
          <Copy className="w-2.5 h-2.5" />
          <span>Copy Full Spec Text</span>
        </button>
      </div>
    </div>
  );
};
