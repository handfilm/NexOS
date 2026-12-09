import React, { useRef, useState } from 'react';
import { UploadCloud, Layers, Sparkles, Sliders, Rocket, ArrowLeft, X, Check } from 'lucide-react';
import { HoverDetailCard } from '../cockpit/HoverDetailCard';
import { SellerOsProduct, SellerOsStage } from './sellerOsTypes';

export interface DriveMediaGrouperProps {
  products: SellerOsProduct[];
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  onGroupSelected: () => void;
  onFilesDropped: (files: File[]) => void;
  onToggleChannel: (id: string, ch: 'b2b' | 'arutemika' | 'd2c') => void;
  onAiAutoFillOne: (product: SellerOsProduct) => void;
  onEditVariants: (product: SellerOsProduct) => void;
  onPublishOne: (product: SellerOsProduct) => void;
  onReorderCover: (productId: string, newCoverIndex: number) => void;
  uploading?: boolean;
}

function stageDotColor(stage: SellerOsStage): 'amber' | 'lime' | 'crimson' | 'zinc' {
  if (stage === 'PUBLISHED_LIVE') return 'lime';
  if (stage === 'PENDING_APPROVAL') return 'crimson';
  if (stage === 'AI_DRAFT' || stage === 'INBOX') return 'amber';
  return 'zinc';
}

export const DriveMediaGrouper: React.FC<DriveMediaGrouperProps> = ({
  products,
  selectedIds,
  onToggleSelect,
  onGroupSelected,
  onFilesDropped,
  onToggleChannel,
  onAiAutoFillOne,
  onEditVariants,
  onPublishOne,
  onReorderCover,
  uploading = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [angleModalProductId, setAngleModalProductId] = useState<string | null>(null);

  const angleModalProduct = products.find((p) => p.id === angleModalProductId) || null;

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const list = Array.from(e.dataTransfer.files || []).filter((f) => f.type.startsWith('image/'));
    if (list.length > 0) onFilesDropped(list);
  };

  return (
    <div className="space-y-4">
      {/* Multi-File Drag-and-Drop Drive Upload Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`border border-dashed px-4 py-3 flex flex-wrap items-center justify-between gap-3 cursor-pointer transition-colors ${
          dragOver ? 'border-[#e11d48] bg-[#e11d48]/10' : 'border-[#242424] bg-[#121212] hover:border-zinc-500'
        }`}
      >
        <div className="flex items-center gap-3">
          <UploadCloud className={`w-5 h-5 ${uploading ? 'animate-bounce text-[#10b981]' : 'text-zinc-300'}`} />
          <div>
            <div className="font-mono text-xs font-bold uppercase text-white">
              {uploading ? 'UPLOADING & TOKENIZING IMAGES...' : 'DROP MULTI-ANGLE PRODUCT PHOTOS TO DRIVE STAGING'}
            </div>
            <div className="font-mono text-[10px] text-zinc-400">
              Auto-groups matching SKU / MOLD # prefixes · Click cards to multi-select and group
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
              <span>GROUP {selectedIds.length} INTO 1 PRODUCT</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-1.5 border border-[#242424] bg-[#0a0a0a] text-zinc-200 font-mono text-[10px] uppercase cursor-pointer"
          >
            BROWSE FILES
          </button>
        </div>
        <input
          ref={fileInputRef}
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

      {/* 4:5 Full-Bleed Dark Hover Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {products.map((prod) => {
          const isSelected = selectedIds.includes(prod.id);
          const cover = prod.angles[0];
          const dot = stageDotColor(prod.stage);

          return (
            <HoverDetailCard
              key={prod.id}
              aspect="portrait"
              accent={prod.stage === 'PUBLISHED_LIVE' ? 'lime' : 'crimson'}
              statusDot={dot}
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
                    isSelected
                      ? 'bg-[#e11d48] border-[#e11d48] text-white'
                      : 'bg-[#0a0a0a]/90 border-[#242424] text-zinc-300'
                  }`}
                >
                  {isSelected && <Check className="w-2.5 h-2.5" />}
                  <span>{prod.stage.replace('_', ' ')}</span>
                </button>
              }
              topRightBadge={
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setAngleModalProductId(prod.id);
                  }}
                  className="px-1.5 py-0.5 bg-[#0a0a0a]/90 border border-[#242424] hover:border-[#10b981] font-mono text-[9px] text-[#10b981] uppercase cursor-pointer"
                >
                  {prod.angles.length} ANGLE{prod.angles.length > 1 ? 'S' : ''}
                </button>
              }
              layer1Title={prod.sku}
              layer1Metric={`৳${prod.retailPriceBdt.toLocaleString()}`}
              layer1MetricSub={`${prod.moldNumber}`}
              overlayTitle={prod.title}
              overlaySubtitle={cover?.filename || prod.sku}
              specs={[
                { label: 'Spec', value: prod.materialSpec },
                { label: 'FOB / MOQ', value: `$${prod.fobPriceUsd} · ${prod.moq} pcs`, highlight: true },
              ]}
              actions={[
                { id: 'ai', label: 'AI Auto-Fill', icon: <Sparkles className="w-3 h-3" />, tone: 'crimson', onClick: () => onAiAutoFillOne(prod) },
                { id: 'var', label: 'Variants', icon: <Sliders className="w-3 h-3" />, onClick: () => onEditVariants(prod) },
                { id: 'pub', label: 'Publish', icon: <Rocket className="w-3 h-3" />, tone: 'lime', onClick: () => onPublishOne(prod) },
              ]}
            >
              {/* 1-Click Multi-Channel Toggles inside Layer 2 HUD */}
              <div className="pt-1.5 space-y-1">
                <div className="font-mono text-[9px] uppercase text-zinc-500">CHANNELS</div>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { k: 'b2b', label: 'B2B' },
                      { k: 'arutemika', label: 'ARU' },
                      { k: 'd2c', label: 'D2C' },
                    ] as const
                  ).map((ch) => {
                    const active = prod.channels[ch.k];
                    return (
                      <button
                        key={ch.k}
                        type="button"
                        onClick={() => onToggleChannel(prod.id, ch.k)}
                        className={`py-1 border font-mono text-[9px] uppercase cursor-pointer ${
                          active
                            ? 'bg-[#10b981]/20 border-[#10b981] text-[#10b981] font-bold'
                            : 'bg-[#121212] border-[#242424] text-zinc-500'
                        }`}
                      >
                        {ch.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </HoverDetailCard>
          );
        })}
      </div>

      {/* Angle #1 Cover Image Reorder Modal */}
      {angleModalProduct && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setAngleModalProductId(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-2xl bg-[#0a0a0a] border border-[#10b981] p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#242424] pb-2">
              <span className="font-mono text-xs font-bold uppercase text-white">
                REORDER COVER ANGLE #1 · {angleModalProduct.sku} ({angleModalProduct.angles.length} ANGLES)
              </span>
              <button type="button" onClick={() => setAngleModalProductId(null)} className="text-zinc-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {angleModalProduct.angles.map((ang, idx) => (
                <div key={ang.id} className={`border p-1.5 bg-[#121212] ${idx === 0 ? 'border-[#10b981]' : 'border-[#242424]'}`}>
                  <img src={ang.thumbnailUrl} alt={ang.filename} referrerPolicy="no-referrer" className="w-full aspect-[4/5] object-cover mb-1.5" />
                  <div className="font-mono text-[9px] text-zinc-400 truncate mb-1">{ang.filename}</div>
                  {idx === 0 ? (
                    <div className="py-1 bg-[#10b981]/20 border border-[#10b981] text-center font-mono text-[9px] font-bold text-[#10b981]">
                      COVER (ANGLE #1)
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onReorderCover(angleModalProduct.id, idx)}
                      className="w-full py-1 bg-[#0a0a0a] border border-[#242424] hover:border-zinc-400 font-mono text-[9px] text-zinc-200 flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <ArrowLeft className="w-2.5 h-2.5" />
                      <span>SET ANGLE #1</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
