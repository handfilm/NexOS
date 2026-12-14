import React, { useState } from 'react';
import { Check, CloudLightning, Copy, ExternalLink, Play, Trash2 } from 'lucide-react';
import { R2ManifestRecord, SubdomainMode } from '../../types/mediaVault';
import { SUBDOMAIN_ROUTES, formatBytesCompact } from '../../utils/subdomainRouter';

interface R2EdgeManifestPanelProps {
  r2PublicBase: string;
  r2Configured: boolean;
  manifests: R2ManifestRecord[];
  activeSubdomain: SubdomainMode;
  onSwitchSubdomain: (mode: SubdomainMode) => void;
  onPlayManifest: (manifest: R2ManifestRecord) => void;
  onEvictManifest: (fileId: string) => void;
}

export const R2EdgeManifestPanel: React.FC<R2EdgeManifestPanelProps> = ({
  r2PublicBase,
  r2Configured,
  manifests,
  activeSubdomain,
  onSwitchSubdomain,
  onPlayManifest,
  onEvictManifest,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyText = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {}
  };

  return (
    <div className="space-y-6">
      {/* R2 Edge Origin Summary */}
      <div className="border border-white/[0.1] bg-[#111115] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-mono text-zinc-400">
            {r2PublicBase} · {r2Configured ? 'Cloudflare R2 S3 Credentials Active' : 'Local Edge Mirror + Worker R2 Ready'}
          </div>
          <h2 className="font-display text-2xl font-bold text-white">
            xvideos-r2 Hot Cache &amp; Manifest Registry
          </h2>
          <p className="text-xs text-zinc-400">
            Frequently edited clips promoted from the 5 TB Drive master archive for sub-50ms HTTP 206 edge byte-range delivery.
          </p>
        </div>
        <div className="flex items-center gap-6 text-xs font-mono tabular-nums">
          <div>
            <div className="text-zinc-500">Hot Assets</div>
            <div className="text-lg font-bold text-white">{manifests.length}</div>
          </div>
          <div>
            <div className="text-zinc-500">Edge Cache Size</div>
            <div className="text-lg font-bold text-emerald-400">
              {formatBytesCompact(manifests.reduce((sum, m) => sum + (m.cachedBytes || 0), 0))}
            </div>
          </div>
        </div>
      </div>

      {/* Hot-Cache Manifest Table */}
      <div className="border border-white/[0.1] bg-[#111115]">
        <div className="px-4 py-3 border-b border-white/[0.09] bg-[#0D0D12] flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-mono text-zinc-200">
            <CloudLightning className="w-4 h-4 text-amber-400" />
            <span>Promoted R2 Clips</span>
          </div>
          <span className="text-xs font-mono text-zinc-500">
            Zero-egress Cloudflare Worker /r2/stream/:key
          </span>
        </div>

        {manifests.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <div className="text-sm font-medium text-zinc-200">No clips staged in xvideos-r2 yet</div>
            <p className="text-xs text-zinc-500 max-w-md mx-auto">
              Select any video in the 5 TB Drive Explorer and click Stage R2 or Promote to xvideos-r2 to pin it into the edge hot cache.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/[0.09] text-[11px] font-mono text-zinc-500 bg-[#0B0B0F]">
                  <th className="py-2.5 px-3 font-medium">Clip &amp; R2 Key</th>
                  <th className="py-2.5 px-3 font-medium text-right">Cached</th>
                  <th className="py-2.5 px-3 font-medium">SHA-256</th>
                  <th className="py-2.5 px-3 font-medium">Status</th>
                  <th className="py-2.5 px-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {manifests.map((m) => (
                  <tr key={m.fileId} className="hover:bg-white/[0.03]">
                    <td className="px-3 py-2.5 max-w-[360px]">
                      <div className="font-medium text-zinc-100 truncate">{m.fileName}</div>
                      <div className="font-mono text-[11px] text-zinc-500 truncate">{m.r2Url}</div>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-right tabular-nums text-zinc-200 whitespace-nowrap">
                      {formatBytesCompact(m.cachedBytes)}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-zinc-500 whitespace-nowrap">
                      {m.sha256.slice(0, 12)}…
                    </td>
                    <td className="px-3 py-2.5 font-mono text-emerald-400 whitespace-nowrap">
                      R2 HOT
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onPlayManifest(m)}
                          className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white font-medium cursor-pointer inline-flex items-center gap-1"
                        >
                          <Play className="w-3 h-3" />
                          <span>Stream</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => copyText(m.fileId, m.r2Url)}
                          className="px-2.5 py-1 bg-[#09090B] border border-white/[0.12] hover:border-white/[0.28] text-zinc-200 font-mono cursor-pointer inline-flex items-center gap-1"
                        >
                          {copiedId === m.fileId ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedId === m.fileId ? 'Copied' : 'URL'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onEvictManifest(m.fileId)}
                          title="Evict from R2 hot cache (keeps Drive master)"
                          className="p-1.5 bg-[#09090B] border border-white/[0.12] hover:border-rose-500/50 text-zinc-400 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Subdomain Routing Matrix */}
      <div className="border border-white/[0.1] bg-[#111115]">
        <div className="px-4 py-3 border-b border-white/[0.09] bg-[#0D0D12] flex items-center justify-between">
          <div className="text-xs font-mono text-zinc-200">
            handsandhead.com Subdomain Topology &amp; View Switcher
          </div>
          <span className="text-xs font-mono text-zinc-500">
            Cloudflare Worker + Unified SPA Host Detection
          </span>
        </div>
        <div className="divide-y divide-white/[0.06]">
          {(Object.values(SUBDOMAIN_ROUTES)).map((route) => {
            const isCurrent = activeSubdomain === route.mode;
            return (
              <div
                key={route.mode}
                className="p-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-white/[0.025]"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2 text-xs font-mono">
                    <span className="font-semibold text-white">{route.host}</span>
                    <span className="text-zinc-500">·</span>
                    <span className="text-zinc-400">{route.accessPolicy}</span>
                  </div>
                  <div className="text-xs text-zinc-400">{route.description}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onSwitchSubdomain(route.mode)}
                  className={`px-3 py-1.5 text-xs font-mono cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    isCurrent
                      ? 'bg-rose-600 text-white'
                      : 'bg-[#09090B] border border-white/[0.12] text-zinc-200 hover:border-white/[0.3]'
                  }`}
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>{isCurrent ? 'Active Mode' : `Preview ${route.label}`}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
