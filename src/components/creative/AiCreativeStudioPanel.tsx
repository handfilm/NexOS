import React, { useEffect, useMemo, useState } from 'react';
import {
  AudioLines,
  CheckCircle2,
  Eye,
  Film,
  Image as ImageIcon,
  Layers,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { saveCmsRecord } from '../../engine/cmsSyncGateway';
import {
  CreativeAssetRow,
  fetchCreativeAssets,
  generateCreativeStudioAsset,
  isFirebaseUserSignedIn,
  publishCreativeAsset,
  revertCreativeAsset,
} from '../../engine/commerceApiClient';
import { useRealDataVault } from '../../engine/realDataVault';
import { useBuilderStore } from '../../store/builderStore';
import { getShellTokens } from '../layout/themeTokens';

const ASSET_MODES: Array<{
  id: CreativeAssetRow['assetKind'];
  labelEn: string;
  labelBn: string;
  aspect: '1:1' | '16:9' | '9:16' | '3:4';
  icon: React.ReactNode;
}> = [
  { id: 'packshot', labelEn: 'SKU Packshot', labelBn: 'SKU প্যাকশট', aspect: '1:1', icon: <ImageIcon className="w-3.5 h-3.5" /> },
  { id: 'cutout_png', labelEn: 'Transparent Cutout', labelBn: 'ট্রান্সপারেন্ট কাটআউট', aspect: '1:1', icon: <Layers className="w-3.5 h-3.5" /> },
  { id: 'lookbook', labelEn: 'Lookbook Editorial', labelBn: 'লুকবুক পোস্টার', aspect: '3:4', icon: <Sparkles className="w-3.5 h-3.5" /> },
  { id: 'campaign_banner', labelEn: 'EN/BN Ad Banner', labelBn: 'দ্বিভাষিক ব্যানার', aspect: '16:9', icon: <ImageIcon className="w-3.5 h-3.5" /> },
  { id: 'audio_clip', labelEn: 'Promo Audio Spot', labelBn: 'প্রোমো অডিও', aspect: '1:1', icon: <AudioLines className="w-3.5 h-3.5" /> },
  { id: 'video_clip', labelEn: 'Promo Reel Brief + Audio', labelBn: 'প্রোমো রিল + ভয়েস', aspect: '9:16', icon: <Film className="w-3.5 h-3.5" /> },
];

export const AiCreativeStudioPanel: React.FC = () => {
  const { state, dispatch } = useBuilderStore();
  const vault = useRealDataVault();
  const bn = state.locale === 'bn';
  const t = getShellTokens(state.osVisualMode);
  const tenantId = state.activeTenantId || 'hh-flagship';

  const [assets, setAssets] = useState<CreativeAssetRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const [selectedSku, setSelectedSku] = useState<string>(() => vault.products[0]?.sku || 'HH-WLT-01');
  const [selectedMemoryId, setSelectedMemoryId] = useState<string>('');
  const [brandLine, setBrandLine] = useState<'HANDS & HEAD' | 'RAWx' | 'Arutemika'>('HANDS & HEAD');
  const [arutemikaIsolated, setArutemikaIsolated] = useState(false);
  const [assetKind, setAssetKind] = useState<CreativeAssetRow['assetKind']>('packshot');
  const [prompt, setPrompt] = useState(
    'Architectural Dhaka studio framing highlighting vegetable-tanned full-grain edge burnishing and dual EN/BN launch copy.'
  );

  const activeSkuObj = useMemo(
    () => vault.products.find((p) => p.sku === selectedSku) || vault.products[0],
    [selectedSku, vault.products]
  );

  const activeMemoryObj = useMemo(
    () => state.visualMemories.find((m) => m.id === selectedMemoryId),
    [selectedMemoryId, state.visualMemories]
  );

  const refreshAssets = async () => {
    if (!isFirebaseUserSignedIn()) return;
    setLoading(true);
    try {
      const res = await fetchCreativeAssets(tenantId);
      setAssets(res.assets || []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load creative gallery');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshAssets();
  }, [tenantId]);

  const handleSelectSku = (sku: string) => {
    setSelectedSku(sku);
    if (sku.toUpperCase().startsWith('ARU')) {
      setBrandLine('Arutemika');
      setArutemikaIsolated(true);
    }
  };

  const handleGenerate = async () => {
    setErrorMsg(null);
    setStatusBanner(null);
    if (!isFirebaseUserSignedIn()) {
      setErrorMsg(bn ? 'অ্যাসেট সেভ করতে অপারেটর সেশন চালু করুন' : 'Operator session required to save and render Creative Studio assets.');
      return;
    }
    const modeMeta = ASSET_MODES.find((m) => m.id === assetKind) || ASSET_MODES[0];
    setGenerating(true);
    try {
      const refImage = activeMemoryObj?.imageDataUrl || undefined;
      const res = await generateCreativeStudioAsset(tenantId, {
        sku: activeSkuObj?.sku || selectedSku,
        skuTitle: activeSkuObj?.title || selectedSku,
        skuSpecs:
          [activeSkuObj?.specLabel, activeSkuObj?.gsmOrMm, activeSkuObj?.hardwareGrade]
            .filter(Boolean)
            .join(' · ') ||
          activeSkuObj?.category ||
          'Full-Grain Dhaka Atelier',
        brandLine: arutemikaIsolated ? 'Arutemika' : brandLine,
        arutemikaIsolated: arutemikaIsolated || brandLine === 'Arutemika',
        assetKind,
        prompt: prompt.trim() || 'Studio packshot campaign',
        aspectRatio: modeMeta.aspect,
        transparentBg: assetKind === 'cutout_png',
        referenceImageDataUrl: refImage && refImage.startsWith('data:image/') ? refImage.slice(0, 500000) : undefined,
      });
      setAssets((prev) => [res.asset, ...prev]);
      setStatusBanner(
        bn
          ? `ক্যাম্পেইন অ্যাসেট তৈরি হয়েছে (${res.asset.modelUsed})`
          : `Generated ${res.asset.assetKind} via ${res.asset.modelUsed} and saved to Cloud SQL.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Creative generation failed');
    } finally {
      setGenerating(false);
    }
  };

  const handlePublishToStorefront = async (asset: CreativeAssetRow) => {
    setErrorMsg(null);
    try {
      const ts = new Date().toISOString();
      await saveCmsRecord('cms_media', {
        id: `cms-${asset.id}`,
        title: `${asset.titleEn} · ${asset.sku || ''}`.trim(),
        url: asset.mediaUrl,
        altText: `${asset.titleEn} / ${asset.titleBn}`,
        kind: asset.brandLine === 'RAWx' ? 'reel' : 'product',
        aspect: (asset.aspectRatio as '1:1' | '16:9' | '9:16' | '3:4' | '4:3') || '1:1',
        brand: asset.brandLine === 'RAWx' ? 'RAWx' : 'HANDS & HEAD',
        specTag: asset.arutemikaIsolated ? 'ARUTEMIKA EXPORT' : asset.assetKind.toUpperCase(),
        createdAt: ts,
        updatedAt: ts,
      });

      const activeSection = state.templates[state.activeTemplateKey]?.[0];
      if (activeSection) {
        dispatch({
          type: 'UPDATE_SECTION_PROPS',
          payload: {
            id: activeSection.id,
            patch: {
              eyebrow: `${asset.brandLine} · LIVE CAMPAIGN`,
              heading: asset.titleEn,
              subheading: asset.copyEn || activeSection.props.subheading,
              subtitleEn: asset.copyEn || undefined,
              subtitleBn: asset.copyBn || undefined,
              boundSkuCodes: asset.sku ? [asset.sku] : activeSection.props.boundSkuCodes,
            },
          },
        });
      }

      const res = await publishCreativeAsset(tenantId, asset.id, activeSection?.id || 'hero', 'featured-drops');
      setAssets((prev) => prev.map((a) => (a.id === asset.id ? res.asset : a)));
      setStatusBanner(
        bn
          ? 'স্টোরফ্রন্ট হিরো ও CMS মিডিয়া লাইব্রেরিতে পাবলিশ হয়েছে।'
          : 'Published to Storefront Hero section & CMS Media Vault.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to publish asset');
    }
  };

  const handleRevert = async (asset: CreativeAssetRow) => {
    setErrorMsg(null);
    try {
      const res = await revertCreativeAsset(tenantId, asset.id);
      setAssets((prev) => prev.map((a) => (a.id === asset.id ? res.asset : a)));
      setStatusBanner(bn ? 'অ্যাসেট পাবলিশ প্রত্যাহার করা হয়েছে।' : 'Reverted creative asset publish status.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to revert asset');
    }
  };

  return (
    <div className="space-y-4">
      <div className={`p-4 rounded-lg border ${t.border} ${t.surfaceBg} space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Sparkles className="w-4 h-4 text-[#facc15]" />
              <span>{bn ? 'AI ক্রিয়েটিভ স্টুডিও (EN/BN ক্যাম্পেইন)' : 'AI Creative Studio · Packshots, Lookbooks & Voice'}</span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              {bn
                ? 'SKU স্পেক ও Eye of AI মেমোরি থেকে দ্বিভাষিক পোস্টার, কাটআউট ও অডিও স্পট তৈরি করে সরাসরি স্টোরফ্রন্টে পাবলিশ করুন।'
                : 'Synthesize bilingual EN/BN campaign visuals, transparent cutouts, lookbooks & TTS promo spots from live SKUs or Eye of AI memory.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refreshAssets()}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${t.secondaryBtn}`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{bn ? 'রিফ্রেশ' : 'Refresh Gallery'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-mono text-[11px] text-zinc-400 mb-1">
              {bn ? 'টার্গেট SKU' : 'Target SKU'}
            </label>
            <select
              value={selectedSku}
              onChange={(e) => handleSelectSku(e.target.value)}
              className={`w-full h-9 px-2.5 rounded border ${t.inputBg}`}
            >
              {vault.products.slice(0, 40).map((p) => (
                <option key={p.id} value={p.sku}>
                  {p.sku} · {p.title.slice(0, 32)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-mono text-[11px] text-zinc-400 mb-1">
              {bn ? 'Eye of AI ভিজ্যুয়াল মেমোরি' : 'Eye of AI Visual Memory'}
            </label>
            <select
              value={selectedMemoryId}
              onChange={(e) => setSelectedMemoryId(e.target.value)}
              className={`w-full h-9 px-2.5 rounded border ${t.inputBg}`}
            >
              <option value="">{bn ? 'স্বয়ংক্রিয় স্টুডিও ফ্রেম' : 'Auto Architectural Frame'}</option>
              {state.visualMemories.slice(0, 12).map((mem) => (
                <option key={mem.id} value={mem.id}>
                  <Eye /> {mem.tag} · {mem.sourceLabel.slice(0, 28)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-mono text-[11px] text-zinc-400 mb-1">
              {bn ? 'ব্র্যান্ড লাইন' : 'Brand Line'}
            </label>
            <select
              value={brandLine}
              onChange={(e) => {
                const val = e.target.value as 'HANDS & HEAD' | 'RAWx' | 'Arutemika';
                setBrandLine(val);
                if (val === 'Arutemika') setArutemikaIsolated(true);
              }}
              className={`w-full h-9 px-2.5 rounded border ${t.inputBg}`}
            >
              <option value="HANDS & HEAD">HANDS &amp; HEAD (Atelier)</option>
              <option value="RAWx">RAWx (280-420 GSM Heavyweight)</option>
              <option value="Arutemika">Arutemika (Real Leather Export)</option>
            </select>
          </div>

          <div className="flex items-end">
            <label className="w-full h-9 px-3 rounded border border-emerald-500/30 bg-emerald-500/10 flex items-center justify-between gap-2 cursor-pointer">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
                <ShieldCheck className="w-3.5 h-3.5" />
                {bn ? 'Arutemika পৃথকীকরণ' : 'Arutemika Non-RAWx Isolation'}
              </span>
              <input
                type="checkbox"
                checked={arutemikaIsolated}
                onChange={(e) => {
                  setArutemikaIsolated(e.target.checked);
                  if (e.target.checked) setBrandLine('Arutemika');
                }}
              />
            </label>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {ASSET_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setAssetKind(m.id)}
              className={`px-3 py-1.5 rounded text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                assetKind === m.id
                  ? 'bg-[#e11d48] text-white'
                  : 'bg-[#09090e] border border-white/[0.08] text-zinc-300 hover:text-white'
              }`}
            >
              {m.icon}
              <span>{bn ? m.labelBn : m.labelEn}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={
              bn
                ? 'ক্যাম্পেইনের নির্দেশনা লিখুন (বাংলা বা ইংরেজি)...'
                : 'Describe campaign art direction, lighting, EN/BN promo hook...'
            }
            className={`flex-1 h-10 px-3 rounded border text-xs ${t.inputBg}`}
          />
          <button
            type="button"
            disabled={generating}
            onClick={() => void handleGenerate()}
            className="h-10 px-4 rounded-md bg-[#e11d48] hover:bg-[#be123c] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className={`w-3.5 h-3.5 ${generating ? 'animate-spin' : ''}`} />
            <span>{generating ? (bn ? 'তৈরি হচ্ছে...' : 'Generating...') : (bn ? 'অ্যাসেট তৈরি করুন' : 'Generate Asset')}</span>
          </button>
        </div>

        {errorMsg && (
          <div className="p-2.5 rounded bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}
        {statusBanner && (
          <div className="p-2.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusBanner}</span>
          </div>
        )}
      </div>

      {/* Generated Gallery */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {assets.map((asset) => (
          <div key={asset.id} className={`rounded-lg border ${t.border} bg-[#09090f] overflow-hidden flex flex-col`}>
            <div className="p-3 bg-[#05050a] border-b border-white/[0.06] flex items-center justify-center min-h-[180px]">
              {asset.mimeType.startsWith('audio/') ? (
                <div className="w-full space-y-2 p-2">
                  <div className="text-[11px] font-mono text-[#facc15] uppercase">{asset.assetKind}</div>
                  <audio controls src={asset.mediaUrl} className="w-full" />
                </div>
              ) : (
                <img
                  src={asset.mediaUrl}
                  alt={asset.titleEn}
                  className="max-h-[220px] w-auto object-contain rounded"
                />
              )}
            </div>
            <div className="p-3 space-y-2 flex-1 flex flex-col justify-between text-xs">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                  <span className="text-[#facc15] font-bold">
                    {asset.brandLine} · {asset.sku || 'NO-SKU'}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded uppercase ${
                      asset.status === 'published'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : asset.status === 'reverted'
                        ? 'bg-zinc-800 text-zinc-400'
                        : 'bg-sky-500/20 text-sky-300'
                    }`}
                  >
                    {asset.status}
                  </span>
                </div>
                <div className="font-bold text-white leading-snug">{asset.titleEn}</div>
                <div className="text-[11px] text-amber-200/90 leading-snug">{asset.titleBn}</div>
                {asset.copyEn && <p className="text-[11px] text-zinc-400 line-clamp-2">{asset.copyEn}</p>}
              </div>

              <div className="pt-2 border-t border-white/[0.06] flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handlePublishToStorefront(asset)}
                  className="flex-1 h-8 px-2.5 rounded bg-[#10b981] hover:bg-emerald-600 text-[#05050a] font-bold text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Send className="w-3 h-3" />
                  <span>{bn ? 'স্টোরফ্রন্টে পাবলিশ' : 'Publish to Storefront'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleRevert(asset)}
                  className="h-8 px-2.5 rounded bg-[#12121c] border border-white/[0.09] text-zinc-300 hover:text-white text-[11px] inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{bn ? 'রিভার্ট' : 'Revert'}</span>
                </button>
              </div>
            </div>
          </div>
        ))}

        {assets.length === 0 && !loading && (
          <div className={`col-span-full p-8 text-center rounded-lg border border-dashed ${t.border} text-xs text-zinc-400`}>
            {bn
              ? 'এখনো কোনো ক্রিয়েটিভ অ্যাসেট তৈরি হয়নি। উপরে একটি SKU বেছে নিয়ে Generate চাপুন।'
              : 'No creative assets generated yet. Pick a SKU above and click Generate Asset.'}
          </div>
        )}
      </div>
    </div>
  );
};
