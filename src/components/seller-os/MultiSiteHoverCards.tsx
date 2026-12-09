import React, { useRef, useState } from 'react';
import { UploadCloud, Layers, Sparkles, Sliders, Rocket, ArrowLeft, X, Check, Film } from 'lucide-react';
import { HoverDetailCard } from '../cockpit/HoverDetailCard';
import { HandfilmVideoPickerModal } from './HandfilmVideoPickerModal';
import { B2bShowcaseRow, SellerOsProduct, SellerOsStage } from './sellerOsTypes';

export interface MultiSiteHoverCardsProps {
  products: SellerOsProduct[];
  selectedIds: string[];
  uploading: boolean;
  onToggleSelect: (id: string) => void;
  onGroupSelected: () => void;
  onFilesDropped: (files: File[]) => void;
  onUpdateProduct: (id: string, patch: Partial<SellerOsProduct>) => void;
  onToggleChannel: (id: string, ch: 'b2b' | 'arutemika' | 'd2c') => void;
  onAiAutoFillOne: (product: SellerOsProduct) => void;
  onEditVariants: (product: SellerOsProduct) => void;
  onPublishOne: (product: SellerOsProduct) => void;
  onReorderCover: (productId: string, newCoverIndex: number) => void;
}

function stageDot(stage: SellerOsStage): 'amber' | 'lime' | 'crimson' | 'zinc' {
  if (stage === 'PUBLISHED_LIVE') return 'lime';
  if (stage === 'PENDING_APPROVAL') return 'crimson';
  if (stage === 'AI_DRAFT' || stage === 'INBOX') return 'amber';
  return 'zinc';
}

export const MultiSiteHoverCards: React.FC<MultiSiteHoverCardsProps> = ({
  products,
  selectedIds,
  uploading,
  onToggleSelect,
  onGroupSelected,
  onFilesDropped,
  onUpdateProduct,
  onToggleChannel,
  onAiAutoFillOne,
  onEditVariants,
  onPublishOne,
  onReorderCover,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [angleProductId, setAngleProductId] = useState<string | null>(null);
  const [videoPickerProductId, setVideoPickerProductId] = useState<string | null>(null);
  const angleProduct = products.find((p) => p.id === angleProductId) || null;
  const videoPickerProduct = products.find((p) => p.id === videoPickerProductId) || null;

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const list = Array.from(e.dataTransfer.files || []).filter((f) => f.type.startsWith('image/'));
          if (list.length > 0) onFilesDropped(list);
        }}
        onClick={() => fileRef.current?.click()}
        className={`border border-dashed px-4 py-3 flex flex-wrap items-center justify-between gap-3 cursor-pointer transition-colors ${
          dragOver ? 'border-[#e11d48] bg-[#e11d48]/10' : 'border-[#242424] bg-[#111316] hover:border-zinc-500'
        }`}
      >
        <div className="flex items-center gap-3">
          <UploadCloud className={`w-5 h-5 ${uploading ? 'animate-bounce text-[#10b981]' : 'text-zinc-300'}`} />
          <div>
            <div className="font-mono text-xs font-bold uppercase text-white">
              {uploading ? 'UPLOADING & GROUPING DRIVE ASSETS...' : 'DROP BATCH PRODUCT PHOTOS TO DRIVE STAGING'}
            </div>
            <div className="font-mono text-[10px] text-zinc-400">
              Auto-groups matching SKU / MOLD # prefixes + attach HANDFILM (xvideos-r2) clips before 1-Click Publish Live
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
          {selectedIds.length >= 2 && (
            <button
              type="button"
              onClick={onGroupSelected}
              className="px-3 py-1.5 bg-[#e11d48] hover:bg-[#be123c] text-white font-mono text-[10px] font-bold uppercase flex items-center gap-1.5 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Group {selectedIds.length} Photos</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="px-3 py-1.5 border border-[#242424] bg-[#0a0a0a] text-zinc-200 font-mono text-[10px] uppercase cursor-pointer"
          >
            Upload Photos
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          multiple
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const list = Array.from(e.target.files || []);
            if (list.length > 0) onFilesDropped(list);
            e.target.value = '';
          }}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-3">
        {products.map((prod) => {
          const isSelected = selectedIds.includes(prod.id);
          const cover = prod.angles[0];
          return (
            <HoverDetailCard
              key={prod.id}
              aspect="portrait"
              accent={prod.stage === 'PUBLISHED_LIVE' ? 'lime' : 'crimson'}
              statusDot={stageDot(prod.stage)}
              selected={isSelected}
              imageUrl={cover?.thumbnailUrl}
              imageAlt={prod.title}
              emblem={<span className="font-mono text-lg font-black text-zinc-600">{prod.sku.slice(0, 8)}</span>}
              topLeftBadge={
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleSelect(prod.id);
                  }}
                  className={`px-1.5 py-0.5 border font-mono text-[9px] uppercase flex items-center gap-1 cursor-pointer ${
                    isSelected ? 'bg-[#e11d48] border-[#e11d48] text-white' : 'bg-[#0a0a0a]/90 border-[#242424] text-zinc-300'
                  }`}
                >
                  {isSelected && <Check className="w-2.5 h-2.5" />}
                  <span>{prod.stage.replace('_', ' ')}</span>
                </button>
              }
              topRightBadge={
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setVideoPickerProductId(prod.id);
                    }}
                    title="Attach HANDFILM (xvideos-r2) Video Clip"
                    className={`px-1.5 py-0.5 bg-[#0a0a0a]/90 border font-mono text-[9px] uppercase flex items-center gap-1 cursor-pointer ${
                      prod.attachedVideo ? 'border-[#eab308] text-[#eab308]' : 'border-[#242424] text-zinc-400 hover:border-[#eab308]'
                    }`}
                  >
                    <Film className="w-2.5 h-2.5" />
                    <span>{prod.attachedVideo ? prod.attachedVideo.clipId : 'R2'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setAngleProductId(prod.id);
                    }}
                    className="px-1.5 py-0.5 bg-[#0a0a0a]/90 border border-[#242424] hover:border-[#10b981] font-mono text-[9px] text-[#10b981] uppercase cursor-pointer"
                  >
                    {prod.angles.length} ANGLE{prod.angles.length > 1 ? 'S' : ''}
                  </button>
                </div>
              }
              layer1Title={prod.sku}
              layer1Metric={`৳${prod.retailPriceBdt.toLocaleString()}`}
              layer1MetricSub={`${prod.moldNumber} · MOQ ${prod.moq}`}
              overlayTitle={prod.title}
              overlaySubtitle={prod.attachedVideo ? `HANDFILM ${prod.attachedVideo.clipId} · ${prod.materialSpec}` : prod.materialSpec}
              specs={[
                { label: 'BDT / FOB', value: `৳${prod.retailPriceBdt} · $${prod.fobPriceUsd}`, highlight: true },
                { label: 'MOQ / Stock', value: `${prod.moq} pcs · ${prod.stock} S/M/L/XL` },
              ]}
              actions={[
                { id: 'ai', label: 'AI Auto-Fill', icon: <Sparkles className="w-3 h-3" />, tone: 'crimson', onClick: () => onAiAutoFillOne(prod) },
                { id: 'vid', label: prod.attachedVideo ? prod.attachedVideo.clipId : 'HANDFILM Clip', icon: <Film className="w-3 h-3" />, onClick: () => setVideoPickerProductId(prod.id) },
                { id: 'var', label: 'Variations', icon: <Sliders className="w-3 h-3" />, onClick: () => onEditVariants(prod) },
                { id: 'pub', label: 'Publish Live', icon: <Rocket className="w-3 h-3" />, tone: 'lime', onClick: () => onPublishOne(prod) },
              ]}
            >
              <div className="pt-1 space-y-1.5 font-mono text-[9px]">
                <div className="text-zinc-500 uppercase">Target Websites</div>
                <label className="flex items-center justify-between gap-1 text-zinc-200 cursor-pointer">
                  <span className="flex items-center gap-1.5">
                    <input type="checkbox" checked={prod.channels.b2b} onChange={() => onToggleChannel(prod.id, 'b2b')} />
                    <span>b2b.handsandhead.com</span>
                  </span>
                </label>
                {prod.channels.b2b && (
                  <select
                    value={prod.b2bRow}
                    disabled={prod.channels.arutemika}
                    onChange={(e) => onUpdateProduct(prod.id, { b2bRow: e.target.value as B2bShowcaseRow })}
                    className="w-full bg-[#111316] border border-[#242424] px-1.5 py-0.5 text-[9px] text-zinc-200 outline-none disabled:opacity-40"
                  >
                    <option value="ROW_01_MANUFACTURING">Row 01: Core Volume</option>
                    <option value="ROW_03_RAWX_HOOK">Row 03: RAWx Visual Hook</option>
                  </select>
                )}
                <label className="flex items-center justify-between gap-1 text-zinc-200 cursor-pointer">
                  <span className="flex items-center gap-1.5">
                    <input type="checkbox" checked={prod.channels.arutemika} onChange={() => onToggleChannel(prod.id, 'arutemika')} />
                    <span>arutemika.com</span>
                  </span>
                  <span className="text-[#10b981]">{prod.moldNumber} · 7-10d</span>
                </label>
                <label className="flex items-center justify-between gap-1 text-zinc-200 cursor-pointer">
                  <span className="flex items-center gap-1.5">
                    <input type="checkbox" checked={prod.channels.d2c} onChange={() => onToggleChannel(prod.id, 'd2c')} />
                    <span>shop.handsandhead.com</span>
                  </span>
                  <span className="text-[#10b981]">{prod.verticalTag || 'Vault'}</span>
                </label>
              </div>
            </HoverDetailCard>
          );
        })}
      </div>

      {angleProduct && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setAngleProductId(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-2xl bg-[#0a0a0a] border border-[#10b981] p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#242424] pb-2">
              <span className="font-mono text-xs font-bold uppercase text-white">
                {angleProduct.sku} · {angleProduct.angles.length} GROUPED ANGLES
              </span>
              <button type="button" onClick={() => setAngleProductId(null)} className="text-zinc-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {angleProduct.angles.map((ang, idx) => (
                <div key={ang.id} className={`border p-1.5 bg-[#111316] ${idx === 0 ? 'border-[#10b981]' : 'border-[#242424]'}`}>
                  <img src={ang.thumbnailUrl} alt={ang.filename} referrerPolicy="no-referrer" className="w-full aspect-[4/5] object-cover mb-1.5" />
                  <div className="font-mono text-[9px] text-zinc-400 truncate mb-1">{ang.filename}</div>
                  {idx === 0 ? (
                    <div className="py-1 bg-[#10b981]/20 border border-[#10b981] text-center font-mono text-[9px] font-bold text-[#10b981]">
                      PRIMARY PHOTO
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onReorderCover(angleProduct.id, idx)}
                      className="w-full py-1 bg-[#0a0a0a] border border-[#242424] hover:border-zinc-400 font-mono text-[9px] text-zinc-200 flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <ArrowLeft className="w-2.5 h-2.5" />
                      <span>Set Primary</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {videoPickerProduct && (
        <HandfilmVideoPickerModal
          product={videoPickerProduct}
          onAttach={(video) => onUpdateProduct(videoPickerProduct.id, { attachedVideo: video })}
          onDetach={() => onUpdateProduct(videoPickerProduct.id, { attachedVideo: undefined })}
          onClose={() => setVideoPickerProductId(null)}
        />
      )}
    </div>
  );
};
