import React, { useState } from 'react';
import { Layers, Zap } from 'lucide-react';
import { useBuilderStore } from '../../store/builderStore';
import { HeavyThemeStudio } from './HeavyThemeStudio';
import { ShopifyFrontPageEditor } from './ShopifyFrontPageEditor';

export const LiveTemplateCustomizer: React.FC = () => {
  const { state, dispatch } = useBuilderStore();
  const bn = state.locale === 'bn';
  const [studioMode, setStudioMode] = useState<'shopify' | 'rawx_heavy'>('shopify');

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#08080e] border border-white/[0.09]">
        <div className="inline-flex p-0.5 rounded-md bg-[#06060b] border border-white/[0.09] text-xs">
          <button
            type="button"
            onClick={() => setStudioMode('shopify')}
            className={`px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              studioMode === 'shopify'
                ? 'bg-[#e11d48] text-white'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>
              {bn ? 'Shopify ফ্রন্ট-পেজ এডিটর' : 'Shopify Front Page Editor'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setStudioMode('rawx_heavy')}
            className={`px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              studioMode === 'rawx_heavy'
                ? 'bg-[#e11d48] text-white'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-[#facc15]" />
            <span>{bn ? 'RAWx হেভি স্টুডিও' : 'RAWx Heavy Studio'}</span>
          </button>
        </div>

        <div className="text-[11px] font-mono text-zinc-400">
          {studioMode === 'shopify'
            ? bn
              ? 'রিয়েল-টাইম ৩-পেন ফ্রন্ট পেজ · হেডার/ফুটার ও Firestore সিঙ্ক'
              : 'REAL-TIME 3-PANE STOREFRONT · HEADER/FOOTER & FIRESTORE SYNC'
            : bn
              ? 'RAWx সিনেমা ও অটোপাইলট ল্যাব'
              : 'RAWx CINEMA & AUTOPILOT ENGINE'}
        </div>
      </div>

      {studioMode === 'shopify' ? (
        <ShopifyFrontPageEditor
          onBackToThemes={() =>
            dispatch({ type: 'SET_ONLINE_STORE_SUBVIEW', payload: 'Themes' })
          }
        />
      ) : (
        <HeavyThemeStudio />
      )}
    </div>
  );
};
