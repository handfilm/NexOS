import React from 'react';
import {
  ClipboardPaste,
  Database,
  FileSpreadsheet,
  Globe,
  ShoppingBag,
} from 'lucide-react';
import { useBuilderStore } from '../../store/builderStore';
import { BulkImportEntity, IngestionPipelineTab } from '../../types/scaleEnterprise';

interface RealDataEmptyBannerProps {
  entity?: BulkImportEntity | 'all';
  onOpenPipeline: (pipeline: IngestionPipelineTab, targetEntity?: BulkImportEntity) => void;
}

export const RealDataEmptyBanner: React.FC<RealDataEmptyBannerProps> = ({
  entity = 'all',
  onOpenPipeline,
}) => {
  const { state } = useBuilderStore();
  const bn = state.locale === 'bn';
  const target: BulkImportEntity = entity === 'all' ? 'customers' : entity;
  const labelMap: Record<BulkImportEntity | 'all', string> = {
    all: bn ? 'রিয়েল-ডেটা ভল্ট' : 'Real-Data Vault',
    customers: bn ? 'কাস্টমার ডেটাসেট' : 'Customers Dataset',
    suppliers: bn ? 'BayXBengal সাপ্লায়ার্স' : 'BayXBengal Suppliers',
    orders: bn ? 'অর্ডার ডেটাসেট' : 'Orders Dataset',
    products: bn ? 'প্রোডাক্ট SKU ক্যাটালগ' : 'Product SKUs',
  };

  return (
    <div className="rounded-lg bg-[#09090e] border border-white/10 p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-md bg-[#101018] border border-white/15 flex items-center justify-center shrink-0">
            <Database className="w-4 h-4 text-[#facc15]" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-white tabular-nums">
                {bn ? '0 রেকর্ড — আপনার রিয়েল ডেটাসেট যুক্ত করুন' : '0 Records — Connect or Drop Your Real Dataset'}
              </span>
              <span className="px-2 py-0.5 rounded bg-[#101018] border border-white/10 text-[10px] font-mono text-[#facc15] uppercase">
                {labelMap[entity]}
              </span>
            </div>
            <div className="text-xs font-mono text-zinc-400">
              {bn
                ? 'কোনো ফেইক বা ডামি রো নেই। IndexedDB ভল্টে আপনার আসল CSV, Google Sheet, বা Shopify ডেটা লোড করুন।'
                : 'Zero synthetic stubs. Load 15,000+ CSV/JSON rows, live Google Sheets, or Shopify Admin GraphQL directly into IndexedDB.'}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={() => onOpenPipeline('dropzone', target)}
          className="p-3 rounded-md bg-[#050507] hover:bg-[#101018] border border-white/15 hover:border-[#facc15]/60 text-left flex items-center gap-2.5 cursor-pointer transition-colors"
        >
          <FileSpreadsheet className="w-4 h-4 text-[#facc15] shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">
              {bn ? '১. মাল্টি-ফাইল ড্রপজোন' : '1. Bulk CSV / JSON Dropzone'}
            </div>
            <div className="text-[10px] font-mono text-zinc-400 truncate">
              .CSV / .TSV / .JSON (15K–100K+)
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenPipeline('live_url', target)}
          className="p-3 rounded-md bg-[#050507] hover:bg-[#101018] border border-white/15 hover:border-[#10b981]/60 text-left flex items-center gap-2.5 cursor-pointer transition-colors"
        >
          <Globe className="w-4 h-4 text-[#10b981] shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">
              {bn ? '২. গুগল শিট / লাইভ URL' : '2. Google Sheet / Live URL'}
            </div>
            <div className="text-[10px] font-mono text-zinc-400 truncate">
              Apps Script · R2 · GitHub Raw
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenPipeline('shopify', entity === 'suppliers' ? 'customers' : target)}
          className="p-3 rounded-md bg-[#050507] hover:bg-[#101018] border border-white/15 hover:border-[#e11d48]/60 text-left flex items-center gap-2.5 cursor-pointer transition-colors"
        >
          <ShoppingBag className="w-4 h-4 text-[#e11d48] shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">
              {bn ? '৩. Shopify GraphQL পুল' : '3. Shopify GraphQL Pull'}
            </div>
            <div className="text-[10px] font-mono text-zinc-400 truncate">
              Cursor Paginated Admin API
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenPipeline('clipboard', target)}
          className="p-3 rounded-md bg-[#050507] hover:bg-[#101018] border border-white/15 hover:border-white/30 text-left flex items-center gap-2.5 cursor-pointer transition-colors"
        >
          <ClipboardPaste className="w-4 h-4 text-zinc-300 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">
              {bn ? '৪. ক্লিপবোর্ড পেস্ট' : '4. Paste JSON / CSV'}
            </div>
            <div className="text-[10px] font-mono text-zinc-400 truncate">
              {bn ? 'মার্জ / আপসার্ট' : 'Merge / Upsert Clipboard'}
            </div>
          </div>
        </button>
      </div>
    </div>
  );
};
