import React, { useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import {
  downloadShopifySampleTemplate,
  parseShopifyOrCatalogCsv,
} from '../../shopifyCsvBridge';
import { useCockpitStore } from '../../store/useCockpitStore';

export interface ShopifyCsvImportDialogProps {
  open: boolean;
  onClose: () => void;
}

export const ShopifyCsvImportDialog: React.FC<ShopifyCsvImportDialogProps> = ({ open, onClose }) => {
  const products = useCockpitStore((s) => s.products);
  const activeBrand = useCockpitStore((s) => s.activeBrand);
  const importProductsFromCsv = useCockpitStore((s) => s.importProductsFromCsv);
  const notifyShell = useCockpitStore((s) => s.notifyShell);

  const [fileName, setFileName] = useState<string>('');
  const [rawText, setRawText] = useState<string>('');
  const [mode, setMode] = useState<'upsert' | 'skip_existing'>('upsert');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const summary = useMemo(() => {
    if (!rawText.trim()) return null;
    const defaultBrand = activeBrand === 'ALL' ? 'HANDS_AND_HEAD' : activeBrand;
    return parseShopifyOrCatalogCsv(rawText, products, defaultBrand);
  }, [rawText, products, activeBrand]);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const txt = await file.text();
    setRawText(txt);
    e.target.value = '';
  };

  const handleCommit = () => {
    if (!summary || summary.validProducts.length === 0) return;
    const res = importProductsFromCsv(summary.validProducts, mode);
    notifyShell(
      `CSV import committed: ${res.added} created, ${res.updated} updated, ${res.skipped} skipped.`,
      'success'
    );
    setRawText('');
    setFileName('');
    onClose();
  };

  const newCount = summary?.parsedProducts.filter((r) => r.action === 'create').length ?? 0;
  const updateCount = summary?.parsedProducts.filter((r) => r.action === 'update').length ?? 0;
  const invalidCount = summary?.parsedProducts.filter((r) => r.action === 'invalid').length ?? 0;
  const totalVariants = summary?.parsedProducts.reduce((s, r) => s + r.variantsCount, 0) ?? 0;

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[90vh] bg-white rounded-xl border border-[#E3E3E3] shadow-2xl flex flex-col overflow-hidden text-xs"
      >
        <div className="px-5 py-3.5 border-b border-[#E3E3E3] flex items-center justify-between bg-[#FAFAFA]">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-4 h-4 text-[#008060]" />
            <div>
              <h2 className="text-sm font-bold text-[#1A1A1A]">Import Shopify &amp; Atelier Catalog CSV</h2>
              <p className="text-[11px] text-[#616161]">
                Supports standard multi-variant Shopify Product CSV (grouped by Handle) and compact SKU sheets
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[#EFEFEF] text-[#616161] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-lg border border-dashed border-[#C7C7C7] bg-[#FBFBFB]">
            <div className="space-y-1">
              <div className="font-semibold text-[#1A1A1A]">
                {fileName ? `Loaded: ${fileName}` : 'Upload a .csv file or paste Shopify CSV text below'}
              </div>
              <div className="text-[11px] text-[#616161]">
                Preserves Option1/2/3 variant axes, cost per item, GSM, Hide Type, Hardware Grade &amp; MOQ.
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={downloadShopifySampleTemplate}
                className="px-3 py-1.5 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] font-semibold text-[#303030] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Sample Shopify Template
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="px-3 py-1.5 rounded-lg bg-[#1A1A1A] hover:bg-[#303030] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Choose CSV File
              </button>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#303030] mb-1">
              Raw CSV Payload (Editable before commit)
            </label>
            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Handle,Title,Body (HTML),Vendor,Type,Tags,Option1 Name,Option1 Value,Variant SKU,Variant Price,Cost per item,Variant Inventory Qty..."
              className="w-full p-2.5 rounded-lg border border-[#D4D4D4] font-mono text-[11px] bg-white text-[#1A1A1A] focus:outline-none focus:border-[#008060]"
            />
          </div>

          {summary && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <div className="p-2.5 rounded-lg border border-[#E3E3E3] bg-[#FAFAFA]">
                  <div className="text-[10px] text-[#616161] uppercase font-semibold">Format</div>
                  <div className="text-sm font-bold text-[#1A1A1A] mt-0.5 uppercase">{summary.format}</div>
                </div>
                <div className="p-2.5 rounded-lg border border-[#E3E3E3] bg-[#FAFAFA]">
                  <div className="text-[10px] text-[#616161] uppercase font-semibold">New Products</div>
                  <div className="text-sm font-bold text-[#008060] mt-0.5 tabular-nums">{newCount}</div>
                </div>
                <div className="p-2.5 rounded-lg border border-[#E3E3E3] bg-[#FAFAFA]">
                  <div className="text-[10px] text-[#616161] uppercase font-semibold">Matched Updates</div>
                  <div className="text-sm font-bold text-[#1A1A1A] mt-0.5 tabular-nums">{updateCount}</div>
                </div>
                <div className="p-2.5 rounded-lg border border-[#E3E3E3] bg-[#FAFAFA]">
                  <div className="text-[10px] text-[#616161] uppercase font-semibold">Variants</div>
                  <div className="text-sm font-bold text-[#1A1A1A] mt-0.5 tabular-nums">{totalVariants}</div>
                </div>
                <div className="p-2.5 rounded-lg border border-[#E3E3E3] bg-[#FAFAFA]">
                  <div className="text-[10px] text-[#616161] uppercase font-semibold">Invalid / Blocked</div>
                  <div className={`text-sm font-bold mt-0.5 tabular-nums ${invalidCount > 0 ? 'text-[#B91C1C]' : 'text-[#616161]'}`}>
                    {invalidCount}
                  </div>
                </div>
              </div>

              {summary.errors.length > 0 && (
                <div className="p-3 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B] space-y-1">
                  {summary.errors.map((err, i) => (
                    <div key={i} className="flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{err}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border border-[#E3E3E3] bg-[#FAFAFA]">
                <span className="font-semibold text-[#303030]">SKU / Handle Collision Policy</span>
                <div className="flex items-center gap-4">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={mode === 'upsert'}
                      onChange={() => setMode('upsert')}
                    />
                    <span>Overwrite existing matching SKUs (Upsert)</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={mode === 'skip_existing'}
                      onChange={() => setMode('skip_existing')}
                    />
                    <span>Skip existing SKUs (Insert new only)</span>
                  </label>
                </div>
              </div>

              {summary.parsedProducts.length > 0 && (
                <div className="border border-[#E3E3E3] rounded-lg overflow-hidden">
                  <div className="max-h-60 overflow-y-auto">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-[#F5F5F5] text-[11px] text-[#616161] border-b border-[#E3E3E3] sticky top-0">
                        <tr>
                          <th className="py-2 px-3 font-semibold">Action</th>
                          <th className="py-2 px-3 font-semibold">SKU</th>
                          <th className="py-2 px-3 font-semibold">Product &amp; Handle</th>
                          <th className="py-2 px-3 font-semibold">Brand</th>
                          <th className="py-2 px-3 font-semibold text-right">Variants</th>
                          <th className="py-2 px-3 font-semibold text-right">Price (৳)</th>
                          <th className="py-2 px-3 font-semibold text-right">Avail Stock</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFEFEF]">
                        {summary.parsedProducts.slice(0, 80).map((row) => (
                          <tr key={row.handle + row.sku} className="hover:bg-[#FAFAFA]">
                            <td className="py-2 px-3 font-semibold">
                              {row.action === 'create' && <span className="text-[#008060]">CREATE</span>}
                              {row.action === 'update' && (
                                <span className="text-[#B45309]">{mode === 'upsert' ? 'UPDATE' : 'SKIP'}</span>
                              )}
                              {row.action === 'invalid' && <span className="text-[#B91C1C]">INVALID</span>}
                            </td>
                            <td className="py-2 px-3 font-mono text-[11px] text-[#1A1A1A]">{row.sku}</td>
                            <td className="py-2 px-3">
                              <div className="font-semibold text-[#1A1A1A]">{row.title}</div>
                              <div className="text-[10px] text-[#616161]">/{row.handle}</div>
                              {row.warnings.length > 0 && (
                                <div className="text-[10px] text-[#B45309]">{row.warnings.join(' · ')}</div>
                              )}
                            </td>
                            <td className="py-2 px-3 text-[#525252]">{row.brandId}</td>
                            <td className="py-2 px-3 text-right tabular-nums">{row.variantsCount}</td>
                            <td className="py-2 px-3 text-right tabular-nums">৳{row.priceBdt.toLocaleString()}</td>
                            <td className="py-2 px-3 text-right tabular-nums">{row.totalAvailable}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-[#E3E3E3] bg-[#FAFAFA] flex items-center justify-between">
          <div className="text-[11px] text-[#616161] flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#008060]" />
            <span>Writes are IndexedDB-persisted, versioned &amp; appended to the Audit Log with 1-step Undo.</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] font-semibold text-[#303030] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!summary || summary.validProducts.length === 0}
              onClick={handleCommit}
              className="px-4 py-2 rounded-lg bg-[#008060] hover:bg-[#006E52] disabled:opacity-45 text-white font-semibold cursor-pointer"
            >
              Import {summary?.validProducts.length ?? 0} Product(s)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
