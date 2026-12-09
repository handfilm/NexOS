import React, { useState } from 'react';
import { X, Plus, Sliders, CheckCircle2 } from 'lucide-react';
import {
  SellerOsProduct,
  SellerOsStage,
  SellerOsVariantRow,
  B2bShowcaseRow,
} from './sellerOsTypes';

export interface BulkSpreadsheetEditorProps {
  products: SellerOsProduct[];
  onUpdateProduct: (id: string, patch: Partial<SellerOsProduct>) => void;
  onEditVariants: (product: SellerOsProduct) => void;
}

export const BulkSpreadsheetEditor: React.FC<BulkSpreadsheetEditorProps> = ({
  products,
  onUpdateProduct,
  onEditVariants,
}) => {
  return (
    <div className="border border-[#242424] bg-[#121212] overflow-x-auto">
      <table className="w-full text-left border-collapse font-mono text-[11px]">
        <thead>
          <tr className="bg-[#0a0a0a] border-b border-[#242424] text-zinc-400 text-[10px] uppercase">
            <th className="p-2">SKU / MOLD #</th>
            <th className="p-2 min-w-[180px]">COMMERCIAL TITLE</th>
            <th className="p-2 min-w-[130px]">CATEGORY</th>
              <th className="p-2">SHOP BDT</th>
              <th className="p-2">FOB USD</th>
              <th className="p-2">MOQ</th>
              <th className="p-2">B2B HOOK</th>
              <th className="p-2">CHANNELS (ARU≠RAWx)</th>
              <th className="p-2">STAGE</th>
              <th className="p-2">VARIANTS</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className="border-b border-[#242424] hover:bg-[#171717]">
                <td className="p-1.5">
                  <input
                    value={p.sku}
                    onChange={(e) => onUpdateProduct(p.id, { sku: e.target.value.toUpperCase() })}
                    className="w-28 bg-[#0a0a0a] border border-[#242424] focus:border-[#10b981] px-1.5 py-1 text-white outline-none tabular-nums"
                  />
                </td>
                <td className="p-1.5">
                  <input
                    value={p.title}
                    onChange={(e) => onUpdateProduct(p.id, { title: e.target.value })}
                    className="w-full bg-[#0a0a0a] border border-[#242424] focus:border-[#10b981] px-1.5 py-1 text-white outline-none"
                  />
                </td>
                <td className="p-1.5">
                  <input
                    value={p.category}
                    onChange={(e) => onUpdateProduct(p.id, { category: e.target.value })}
                    className="w-full bg-[#0a0a0a] border border-[#242424] focus:border-[#10b981] px-1.5 py-1 text-zinc-200 outline-none"
                  />
                </td>
                <td className="p-1.5">
                  <input
                    type="number"
                    value={p.retailPriceBdt}
                    onChange={(e) => onUpdateProduct(p.id, { retailPriceBdt: Number(e.target.value) || 0 })}
                    className="w-20 bg-[#0a0a0a] border border-[#242424] focus:border-[#10b981] px-1.5 py-1 text-[#10b981] outline-none tabular-nums"
                  />
                </td>
                <td className="p-1.5">
                  <input
                    type="number"
                    value={p.fobPriceUsd}
                    onChange={(e) => onUpdateProduct(p.id, { fobPriceUsd: Number(e.target.value) || 0 })}
                    className="w-16 bg-[#0a0a0a] border border-[#242424] focus:border-[#10b981] px-1.5 py-1 text-zinc-100 outline-none tabular-nums"
                  />
                </td>
                <td className="p-1.5">
                  <input
                    type="number"
                    value={p.moq}
                    onChange={(e) => onUpdateProduct(p.id, { moq: Number(e.target.value) || 1 })}
                    className="w-16 bg-[#0a0a0a] border border-[#242424] focus:border-[#10b981] px-1.5 py-1 text-zinc-200 outline-none tabular-nums"
                  />
                </td>
                <td className="p-1.5">
                  <select
                    value={p.b2bRow}
                    disabled={p.channels.arutemika}
                    onChange={(e) => onUpdateProduct(p.id, { b2bRow: e.target.value as B2bShowcaseRow })}
                    className="bg-[#0a0a0a] border border-[#242424] px-1.5 py-1 text-[10px] text-zinc-200 outline-none disabled:opacity-40"
                  >
                    <option value="ROW_01_MANUFACTURING">ROW 01 · MFG</option>
                    <option value="ROW_03_RAWX_HOOK">ROW 03 · RAWx</option>
                  </select>
                </td>
                <td className="p-1.5 whitespace-nowrap">
                  <div className="flex items-center gap-1">
                    {(['b2b', 'arutemika', 'd2c'] as const).map((k) => {
                      const active = p.channels[k];
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => onUpdateProduct(p.id, { channels: { ...p.channels, [k]: !active } })}
                          className={`px-1.5 py-0.5 border text-[9px] uppercase cursor-pointer ${
                            active ? 'bg-[#10b981]/20 border-[#10b981] text-[#10b981]' : 'bg-[#0a0a0a] border-[#242424] text-zinc-500'
                          }`}
                        >
                          {k === 'arutemika' ? 'ARU' : k === 'd2c' ? 'SHOP' : k.toUpperCase()}
                        </button>
                      );
                    })}
                  </div>
                </td>
              <td className="p-1.5">
                <select
                  value={p.stage}
                  onChange={(e) => onUpdateProduct(p.id, { stage: e.target.value as SellerOsStage })}
                  className="bg-[#0a0a0a] border border-[#242424] px-1.5 py-1 text-[10px] text-zinc-200 outline-none"
                >
                  <option value="INBOX">INBOX</option>
                  <option value="AI_DRAFT">AI DRAFT</option>
                  <option value="PENDING_APPROVAL">PENDING</option>
                  <option value="PUBLISHED_LIVE">LIVE</option>
                  <option value="ARCHIVED">ARCHIVED</option>
                </select>
              </td>
              <td className="p-1.5">
                <button
                  type="button"
                  onClick={() => onEditVariants(p)}
                  className="px-2 py-1 border border-[#242424] bg-[#0a0a0a] hover:border-[#e11d48] text-zinc-200 text-[10px] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Sliders className="w-3 h-3" />
                  <span>{p.variants.length || 0}</span>
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export interface VariantMatrixModalProps {
  product: SellerOsProduct;
  onClose: () => void;
  onSave: (id: string, patch: Partial<SellerOsProduct>) => void;
}

export const VariantMatrixModal: React.FC<VariantMatrixModalProps> = ({ product, onClose, onSave }) => {
  const [colors, setColors] = useState('Black, Cognac Tan');
  const [sizes, setSizes] = useState('M, L, XL');
  const [grade, setGrade] = useState(product.leatherGrade || 'Full-Grain Vegetable-Tanned Cowhide');
  const [hardware, setHardware] = useState('Solid Brass YKK');
  const [moldNumber, setMoldNumber] = useState(product.moldNumber || 'MOLD-14');
  const [sampleLeadTime, setSampleLeadTime] = useState(product.sampleLeadTime || '7-10 days');
  const [variants, setVariants] = useState<SellerOsVariantRow[]>(product.variants);
  const [ladder, setLadder] = useState(product.volumeLadder);

  const generateMatrix = () => {
    const colorList = colors.split(',').map((s) => s.trim()).filter(Boolean);
    const sizeList = sizes.split(',').map((s) => s.trim()).filter(Boolean);
    const rows: SellerOsVariantRow[] = [];
    for (const c of colorList) {
      for (const s of sizeList) {
        const cleanC = c.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
        const cleanS = s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
        rows.push({
          id: `var-${cleanC}-${cleanS}-${rows.length}`,
          sku: `${product.sku}-${cleanC}-${cleanS}`,
          color: c,
          size: s,
          gradeOrGsm: grade,
          hardwareFinish: hardware,
          priceBdt: product.retailPriceBdt,
          fobUsd: product.fobPriceUsd,
          stock: Math.max(25, Math.round(product.stock / Math.max(1, colorList.length * sizeList.length))),
        });
      }
    }
    setVariants(rows);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3 sm:p-5 overflow-y-auto" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-4xl bg-[#0a0a0a] border border-[#e11d48] p-4 sm:p-5 space-y-4 font-mono text-xs my-auto">
        <div className="flex items-center justify-between border-b border-[#242424] pb-2.5">
          <div>
            <div className="text-[10px] text-[#e11d48] uppercase font-bold">
              SHOPIFY VARIANT MATRIX &amp; 3-TIER B2B VOLUME LADDER
            </div>
            <div className="text-sm font-bold text-white uppercase">{product.title} ({product.sku})</div>
            {product.channels.arutemika && (
              <div className="text-[10px] text-[#10b981] mt-0.5">
                ARUTEMIKA ISOLATION ACTIVE · Independent Real Leather Exporter — Tech by HANDS &amp; HEAD (No RAWx tag)
              </div>
            )}
          </div>
          <button type="button" onClick={onClose} className="text-zinc-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
        </div>

        {/* Option Axes + Mold Spec */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <label className="block text-[10px] text-zinc-400 uppercase">
            Colors (comma separated)
            <input value={colors} onChange={(e) => setColors(e.target.value)} className="mt-1 w-full bg-[#121212] border border-[#242424] px-2 py-1.5 text-white" />
          </label>
          <label className="block text-[10px] text-zinc-400 uppercase">
            Sizes / Fits
            <input value={sizes} onChange={(e) => setSizes(e.target.value)} className="mt-1 w-full bg-[#121212] border border-[#242424] px-2 py-1.5 text-white" />
          </label>
          <label className="block text-[10px] text-zinc-400 uppercase">
            Leather Grade / GSM
            <input value={grade} onChange={(e) => setGrade(e.target.value)} className="mt-1 w-full bg-[#121212] border border-[#242424] px-2 py-1.5 text-white" />
          </label>
          <label className="block text-[10px] text-zinc-400 uppercase">
            Hardware Finish
            <input value={hardware} onChange={(e) => setHardware(e.target.value)} className="mt-1 w-full bg-[#121212] border border-[#242424] px-2 py-1.5 text-white" />
          </label>
          <label className="block text-[10px] text-zinc-400 uppercase">
            MOLD # (Arutemika / Factory)
            <input value={moldNumber} onChange={(e) => setMoldNumber(e.target.value)} className="mt-1 w-full bg-[#121212] border border-[#242424] px-2 py-1.5 text-white" />
          </label>
          <label className="block text-[10px] text-zinc-400 uppercase">
            Sample Lead Time
            <input value={sampleLeadTime} onChange={(e) => setSampleLeadTime(e.target.value)} className="mt-1 w-full bg-[#121212] border border-[#242424] px-2 py-1.5 text-white" />
          </label>
        </div>

        <button
          type="button"
          onClick={generateMatrix}
          className="px-3 py-1.5 bg-[#e11d48] text-white text-[11px] font-bold uppercase flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>GENERATE VARIANT ROWS ({colors.split(',').filter(Boolean).length * sizes.split(',').filter(Boolean).length})</span>
        </button>

        {/* 3-Tier B2B Volume Ladder (50-199 / 200-499 / 500+) */}
        <div className="border border-[#242424] bg-[#121212] p-3 space-y-2">
          <div className="text-[10px] uppercase text-[#10b981] font-bold">
            b2b.handsandhead.com · 3-TIER VOLUME FOB PRICING LADDER
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {ladder.map((tier, idx) => (
              <div key={tier.label} className="border border-[#242424] bg-[#0a0a0a] p-2 space-y-1">
                <div className="text-[10px] font-bold text-white">TIER {idx + 1}: {tier.label}</div>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    value={tier.unitPriceFobUsd}
                    onChange={(e) => {
                      const next = [...ladder] as SellerOsProduct['volumeLadder'];
                      next[idx] = { ...tier, unitPriceFobUsd: Number(e.target.value) || 0 };
                      setLadder(next);
                    }}
                    className="w-1/2 bg-[#121212] border border-[#242424] px-1.5 py-1 text-[#10b981] tabular-nums"
                  />
                  <input
                    type="number"
                    value={tier.unitPriceBdt}
                    onChange={(e) => {
                      const next = [...ladder] as SellerOsProduct['volumeLadder'];
                      next[idx] = { ...tier, unitPriceBdt: Number(e.target.value) || 0 };
                      setLadder(next);
                    }}
                    className="w-1/2 bg-[#121212] border border-[#242424] px-1.5 py-1 text-zinc-200 tabular-nums"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {variants.length > 0 && (
          <div className="max-h-52 overflow-y-auto border border-[#242424]">
            <table className="w-full text-left text-[10px]">
              <thead className="bg-[#121212] text-zinc-400">
                <tr>
                  <th className="p-2">VARIANT SKU</th>
                  <th className="p-2">COLOR</th>
                  <th className="p-2">SIZE</th>
                  <th className="p-2">BDT</th>
                  <th className="p-2">FOB $</th>
                  <th className="p-2">STOCK</th>
                </tr>
              </thead>
              <tbody>
                {variants.map((v, i) => (
                  <tr key={v.id} className="border-t border-[#242424]">
                    <td className="p-1.5 text-[#10b981]">{v.sku}</td>
                    <td className="p-1.5">{v.color}</td>
                    <td className="p-1.5">{v.size}</td>
                    <td className="p-1.5 tabular-nums">{v.priceBdt}</td>
                    <td className="p-1.5 tabular-nums">${v.fobUsd}</td>
                    <td className="p-1.5">
                      <input
                        type="number"
                        value={v.stock}
                        onChange={(e) => {
                          const next = [...variants];
                          next[i] = { ...v, stock: Number(e.target.value) || 0 };
                          setVariants(next);
                        }}
                        className="w-16 bg-[#121212] border border-[#242424] px-1 py-0.5 text-white tabular-nums"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            onSave(product.id, {
              variants,
              volumeLadder: ladder,
              moldNumber,
              leatherGrade: grade,
              sampleLeadTime,
              materialSpec: `${grade}, ${hardware}`,
            });
            onClose();
          }}
          className="w-full py-2 bg-[#10b981] text-black font-bold uppercase flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>SAVE VARIANT MATRIX &amp; VOLUME LADDER</span>
        </button>
      </div>
    </div>
  );
};
