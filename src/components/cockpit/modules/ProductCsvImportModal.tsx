import React, { useMemo, useState } from 'react';
import { X, AlertTriangle, CheckCircle2, FileSpreadsheet } from 'lucide-react';
import {
  AdminProductItem,
  STUDIO_IMAGES,
  WAREHOUSE_LOCATIONS,
  appendProductAudit,
  normalizeProductItem,
  parseQuotedCsv,
} from '../adminStateStore';

export interface CsvImportCandidate {
  rowIndex: number;
  sku: string;
  title: string;
  status: 'Active' | 'Draft' | 'Archived';
  category: string;
  vendor: string;
  priceBdt: number;
  costBdt: number;
  available: number;
  committed: number;
  incoming: number;
  location: string;
  isDuplicateExisting: boolean;
  errors: string[];
  warnings: string[];
}

export interface ProductCsvImportModalProps {
  fileName: string;
  rawCsvText: string;
  existingProducts: AdminProductItem[];
  onClose: () => void;
  onCommit: (items: AdminProductItem[], mode: 'upsert' | 'skip_existing') => void;
}

export const ProductCsvImportModal: React.FC<ProductCsvImportModalProps> = ({
  fileName,
  rawCsvText,
  existingProducts,
  onClose,
  onCommit,
}) => {
  const [duplicateMode, setDuplicateMode] = useState<'upsert' | 'skip_existing'>('upsert');

  const parsed = useMemo(() => {
    const matrix = parseQuotedCsv(rawCsvText);
    if (matrix.length < 2) return { candidates: [] as CsvImportCandidate[], headerError: 'CSV needs a header row and at least one data row.' };
    const headers = matrix[0].map((h) => h.toLowerCase().replace(/\s+/g, '_'));
    const findIdx = (keys: string[], fallbackIdx: number) => {
      const idx = headers.findIndex((h) => keys.some((k) => h === k || h.includes(k)));
      return idx !== -1 ? idx : fallbackIdx;
    };
    const idxSku = findIdx(['sku'], 0);
    const idxTitle = findIdx(['title', 'name'], 1);
    const idxStatus = findIdx(['status'], 2);
    const idxCat = findIdx(['category', 'type'], 3);
    const idxVendor = findIdx(['vendor', 'brand'], 4);
    const idxPrice = findIdx(['price_bdt', 'price'], 5);
    const idxAvail = findIdx(['available', 'stock', 'qty'], 6);
    const idxComm = findIdx(['committed'], 7);
    const idxInc = findIdx(['incoming'], 9);
    const idxCost = findIdx(['cost_bdt', 'cost'], -1);

    const existingSkus = new Set(existingProducts.map((p) => p.sku.trim().toLowerCase()));
    const seenInFile = new Set<string>();

    const candidates: CsvImportCandidate[] = matrix.slice(1).map((cols, idx) => {
      const sku = (cols[idxSku] || '').trim();
      const title = (cols[idxTitle] || '').trim();
      const rawStatus = (cols[idxStatus] || 'Active').trim();
      const status: 'Active' | 'Draft' | 'Archived' =
        rawStatus.toLowerCase() === 'draft'
          ? 'Draft'
          : rawStatus.toLowerCase() === 'archived'
            ? 'Archived'
            : 'Active';
      const priceNum = Number(cols[idxPrice]);
      const availNum = Number(cols[idxAvail] ?? 0);
      const commNum = Number(cols[idxComm] ?? 0);
      const incNum = Number(cols[idxInc] ?? 0);
      const costNum = idxCost !== -1 ? Number(cols[idxCost]) : Math.round((Number.isFinite(priceNum) ? priceNum : 2400) * 0.42);

      const errors: string[] = [];
      const warnings: string[] = [];
      if (!sku) errors.push('Missing SKU');
      if (!title) errors.push('Missing title');
      if (!Number.isFinite(priceNum) || priceNum < 0) errors.push('Invalid price');
      if (!Number.isFinite(availNum) || availNum < 0) errors.push('Invalid stock qty');

      const lowerSku = sku.toLowerCase();
      if (lowerSku && seenInFile.has(lowerSku)) warnings.push('Duplicate SKU inside CSV');
      if (lowerSku) seenInFile.add(lowerSku);
      const isDuplicateExisting = Boolean(lowerSku && existingSkus.has(lowerSku));
      if (isDuplicateExisting) warnings.push('Matches existing catalog SKU');

      return {
        rowIndex: idx + 2,
        sku: sku || `HH-IMP-${idx + 1}`,
        title: title || `Untitled Row ${idx + 2}`,
        status,
        category: cols[idxCat] || 'Leather Goods',
        vendor: cols[idxVendor] || 'HANDS & HEAD',
        priceBdt: Number.isFinite(priceNum) && priceNum >= 0 ? priceNum : 0,
        costBdt: Number.isFinite(costNum) && costNum >= 0 ? costNum : 0,
        available: Number.isFinite(availNum) && availNum >= 0 ? Math.round(availNum) : 0,
        committed: Number.isFinite(commNum) && commNum >= 0 ? Math.round(commNum) : 0,
        incoming: Number.isFinite(incNum) && incNum >= 0 ? Math.round(incNum) : 0,
        location: WAREHOUSE_LOCATIONS[0],
        isDuplicateExisting,
        errors,
        warnings,
      };
    });

    return { candidates, headerError: null as string | null };
  }, [rawCsvText, existingProducts]);

  const validCandidates = parsed.candidates.filter((c) => c.errors.length === 0);
  const errorCount = parsed.candidates.length - validCandidates.length;

  const handleCommit = () => {
    const built: AdminProductItem[] = validCandidates.map((c, idx) => {
      const existing = existingProducts.find((p) => p.sku.toLowerCase() === c.sku.toLowerCase());
      const base = normalizeProductItem({
        ...(existing || {}),
        id: existing?.id || `prod-imp-${Date.now()}-${idx}`,
        sku: c.sku,
        title: c.title,
        status: c.status,
        category: c.category,
        vendor: c.vendor,
        priceBdt: c.priceBdt,
        costBdt: c.costBdt,
        available: c.available,
        committed: c.committed,
        onHand: c.available + c.committed,
        incoming: c.incoming,
        location: existing?.location || c.location,
        channels: existing?.channels || 3,
        sales30d: existing?.sales30d || 0,
        unitsSold30d: existing?.unitsSold30d || 0,
        image: existing?.image || STUDIO_IMAGES.wallet,
        tags: existing?.tags || ['Imported'],
      });
      return appendProductAudit(
        base,
        'Rakib Himon',
        'IMPORTED',
        `CSV import (${fileName}) row ${c.rowIndex}`
      );
    });
    onCommit(built, duplicateMode);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[85vh] bg-white rounded-2xl border border-[#E3E3E3] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[#EFEFEF] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-[#008060]" />
            <div>
              <h2 className="text-sm font-bold text-[#1A1A1A]">CSV Import Validation — {fileName}</h2>
              <p className="text-[11px] text-[#616161]">
                {parsed.candidates.length} row(s) scanned · {validCandidates.length} valid · {errorCount} error(s)
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-[#F1F1F1] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 border-b border-[#EFEFEF] bg-[#FAFAFA] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
              <input
                type="radio"
                checked={duplicateMode === 'upsert'}
                onChange={() => setDuplicateMode('upsert')}
              />
              Update existing matching SKUs (non-destructive)
            </label>
            <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
              <input
                type="radio"
                checked={duplicateMode === 'skip_existing'}
                onChange={() => setDuplicateMode('skip_existing')}
              />
              Skip existing SKUs
            </label>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {parsed.headerError ? (
            <div className="p-4 rounded-xl bg-[#FEE8E8] text-[#8E1F0B] text-xs font-semibold">{parsed.headerError}</div>
          ) : (
            <div className="overflow-x-auto border border-[#E3E3E3] rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F7F7F7] border-b border-[#E3E3E3] text-[#616161]">
                    <th className="p-2.5">Row</th>
                    <th className="p-2.5">SKU</th>
                    <th className="p-2.5">Title</th>
                    <th className="p-2.5 text-right">Price</th>
                    <th className="p-2.5 text-right">Stock</th>
                    <th className="p-2.5">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEFEF]">
                  {parsed.candidates.slice(0, 80).map((c) => (
                    <tr key={c.rowIndex} className={c.errors.length > 0 ? 'bg-[#FFF5F5]' : ''}>
                      <td className="p-2.5 font-mono text-[#616161]">{c.rowIndex}</td>
                      <td className="p-2.5 font-mono font-semibold">{c.sku}</td>
                      <td className="p-2.5 font-medium truncate max-w-[200px]">{c.title}</td>
                      <td className="p-2.5 text-right tabular-nums">৳{c.priceBdt.toLocaleString()}</td>
                      <td className="p-2.5 text-right tabular-nums">{c.available}</td>
                      <td className="p-2.5">
                        {c.errors.length > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEE8E8] text-[#8E1F0B] text-[10px] font-semibold">
                            <AlertTriangle className="w-3 h-3" />
                            {c.errors.join(', ')}
                          </span>
                        ) : c.warnings.length > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF1E3] text-[#5E4200] text-[10px] font-semibold">
                            {c.warnings.join(' · ')}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#CDFEE1] text-[#0C5132] text-[10px] font-semibold">
                            <CheckCircle2 className="w-3 h-3" />
                            Valid new SKU
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-[#EFEFEF] flex justify-end gap-2 bg-[#FAFAFA]">
          <button type="button" onClick={onClose} className="shopify-btn-secondary px-4 py-2 text-xs cursor-pointer">
            Cancel
          </button>
          <button
            type="button"
            disabled={validCandidates.length === 0}
            onClick={handleCommit}
            className="shopify-btn-primary px-4 py-2 text-xs cursor-pointer disabled:opacity-40"
          >
            Commit {validCandidates.length} valid row(s)
          </button>
        </div>
      </div>
    </div>
  );
};
