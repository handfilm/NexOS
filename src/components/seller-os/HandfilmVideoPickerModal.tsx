import React, { useEffect, useState } from 'react';
import { Film, X, CheckCircle2, Play } from 'lucide-react';
import { SellerOsMediaVideo, SellerOsProduct } from './sellerOsTypes';

export interface HandfilmVideoPickerModalProps {
  product: SellerOsProduct;
  onAttach: (video: SellerOsMediaVideo) => void;
  onDetach: () => void;
  onClose: () => void;
}

const DEFAULT_HANDFILM_R2_CLIPS: SellerOsMediaVideo[] = [
  { clipId: 'CLIP-01', title: 'RAWx Full-Grain Bifold Craft Reel', channel: 'xvideos-r2 · Storyboard', r2Url: 'https://xvideos-r2.handfilm.workers.dev/clips/clip-01-bifold-craft.mp4' },
  { clipId: 'CLIP-02', title: 'Dhaka Tannery to Atelier 15s Cut', channel: 'xvideos-r2 · Cue', r2Url: 'https://xvideos-r2.handfilm.workers.dev/clips/clip-02-tannery-cut.mp4' },
  { clipId: 'CLIP-03', title: 'Heavyweight 280GSM Tee Drop Storyboard', channel: 'xvideos-r2 · GapCut', r2Url: 'https://xvideos-r2.handfilm.workers.dev/clips/clip-03-280gsm-drop.mp4' },
  { clipId: 'CLIP-04', title: 'HANDFILM Studio Unboxing Hook', channel: 'xvideos-r2 · Storyboard', r2Url: 'https://xvideos-r2.handfilm.workers.dev/clips/clip-04-unboxing-hook.mp4' },
  { clipId: 'CLIP-05', title: 'Passport Travel Folio Executive Cut', channel: 'xvideos-r2 · Cue', r2Url: 'https://xvideos-r2.handfilm.workers.dev/clips/clip-05-folio-exec.mp4' },
  { clipId: 'CLIP-08', title: 'Arutemika Vegetable-Tan Saddle Stitch', channel: 'xvideos-r2 · Arutemika Export', r2Url: 'https://xvideos-r2.handfilm.workers.dev/clips/clip-08-arutemika-stitch.mp4' },
  { clipId: 'CLIP-09', title: 'Heritage Belt 316L Hardware Buckling', channel: 'xvideos-r2 · GapCut', r2Url: 'https://xvideos-r2.handfilm.workers.dev/clips/clip-09-belt-hardware.mp4' },
];

export const HandfilmVideoPickerModal: React.FC<HandfilmVideoPickerModalProps> = ({
  product,
  onAttach,
  onDetach,
  onClose,
}) => {
  const [clips, setClips] = useState<SellerOsMediaVideo[]>(DEFAULT_HANDFILM_R2_CLIPS);

  useEffect(() => {
    fetch('/api/cockpit/dashboard')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const roasList: any[] = Array.isArray(d?.tenClipAdRoas?.clips)
          ? d.tenClipAdRoas.clips
          : Array.isArray(d?.tenClipAdRoas)
            ? d.tenClipAdRoas
            : [];
        if (roasList.length > 0) {
          setClips(
            roasList.map((c: any) => ({
              clipId: String(c.clip_id || c.clipId || 'CLIP-01'),
              title: String(c.clip_title || c.title || 'HANDFILM Product Clip'),
              channel: `xvideos-r2 · ${c.channel || 'Storyboard'}`,
              r2Url: `https://xvideos-r2.handfilm.workers.dev/clips/${String(c.clip_id || 'clip-01').toLowerCase()}.mp4`,
            }))
          );
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="fixed inset-0 z-[9996] bg-black/80 flex items-center justify-center p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-[#0a0a0a] border border-[#eab308] p-4 space-y-3 font-mono text-xs text-zinc-100"
      >
        <div className="flex items-center justify-between border-b border-[#242424] pb-2">
          <div className="flex items-center gap-2">
            <Film className="w-4 h-4 text-[#eab308]" />
            <span className="font-bold uppercase text-white">HANDFILM (xvideos-r2) Clip Picker · {product.sku}</span>
          </div>
          <button type="button" onClick={onClose} className="text-zinc-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="text-[10px] text-zinc-400">
          Attach a Cloudflare R2 product reel from HANDFILM (Storyboard / Cue / GapCut) alongside multi-angle photos before 1-Click Publish Live.
        </div>

        <div className="max-h-72 overflow-y-auto divide-y divide-[#242424] border border-[#242424] bg-[#111316]">
          {clips.map((c) => {
            const isAttached = product.attachedVideo?.clipId === c.clipId;
            return (
              <div key={c.clipId} className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-[#16191e]">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[#eab308] font-bold">{c.clipId}</span>
                    <span className="font-bold text-white truncate">{c.title}</span>
                  </div>
                  <div className="text-[10px] text-zinc-400 truncate">
                    {c.channel} · {c.r2Url}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (isAttached) onDetach();
                    else onAttach(c);
                    onClose();
                  }}
                  className={`px-2.5 py-1 text-[10px] font-bold uppercase shrink-0 flex items-center gap-1 cursor-pointer ${
                    isAttached
                      ? 'bg-[#10b981] text-black'
                      : 'border border-[#242424] bg-[#0a0a0a] hover:border-[#eab308] text-zinc-100'
                  }`}
                >
                  {isAttached ? <CheckCircle2 className="w-3 h-3" /> : <Play className="w-3 h-3 text-[#eab308]" />}
                  <span>{isAttached ? 'Attached' : 'Attach Reel'}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
