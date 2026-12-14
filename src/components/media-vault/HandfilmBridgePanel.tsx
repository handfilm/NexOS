import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Download,
  Film,
  Layers,
  ListChecks,
  Scissors,
  Send,
} from 'lucide-react';
import {
  DriveVaultItem,
  HandfilmImportPayload,
  HandfilmMarker,
  HandfilmTargetModule,
  R2ManifestRecord,
} from '../../types/mediaVault';
import { dispatchHandfilmImport } from '../../services/mediaVaultApi';
import { formatBytesCompact, formatTimecode } from '../../utils/subdomainRouter';

interface HandfilmBridgePanelProps {
  selectedItem: DriveVaultItem | null;
  r2Manifest?: R2ManifestRecord | null;
  streamUrl: string;
  inPointSec: number;
  outPointSec: number;
  durationSec: number;
  markers: HandfilmMarker[];
  handoffs: HandfilmImportPayload[];
  onHandoffDispatched: (handoff: HandfilmImportPayload) => void;
  initialTargetModule?: HandfilmTargetModule;
  onSelectTargetModuleExternal?: (mod: HandfilmTargetModule) => void;
}

const TARGET_MODULES: {
  id: HandfilmTargetModule;
  subtitle: string;
  role: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'Storyboard',
    subtitle: 'Beat & Scene Sequencing',
    role: 'Imports clip as a timed scene card with beat notes and source stream.',
    icon: <Layers className="w-4 h-4" />,
  },
  {
    id: 'Cue',
    subtitle: 'Timecoded Cue Sheet',
    role: 'Transfers pinned Cue markers and exact timestamps into live rundown.',
    icon: <ListChecks className="w-4 h-4" />,
  },
  {
    id: 'gapcut',
    subtitle: 'Non-Destructive Trim Timeline',
    role: 'Loads IN/OUT range boundaries for razor cuts without re-encoding.',
    icon: <Scissors className="w-4 h-4" />,
  },
  {
    id: 'gapshot',
    subtitle: 'Frame & Still Extractor',
    role: 'Captures high-resolution frame plates and thumbnails from the master.',
    icon: <Camera className="w-4 h-4" />,
  },
];

export const HandfilmBridgePanel: React.FC<HandfilmBridgePanelProps> = ({
  selectedItem,
  r2Manifest,
  streamUrl,
  inPointSec,
  outPointSec,
  durationSec,
  markers,
  handoffs,
  onHandoffDispatched,
  initialTargetModule,
}) => {
  const [targetModule, setTargetModule] = useState<HandfilmTargetModule>(
    initialTargetModule || 'Storyboard'
  );

  useEffect(() => {
    if (initialTargetModule) {
      setTargetModule(initialTargetModule);
    }
  }, [initialTargetModule]);
  const [dispatching, setDispatching] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastDeepLink, setLastDeepLink] = useState<string>('');
  const [copiedDeepLink, setCopiedDeepLink] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);

  const effectiveOut = outPointSec > inPointSec ? outPointSec : durationSec || 15;
  const cutDuration = Math.max(0, effectiveOut - inPointSec);

  const draftPayload: HandfilmImportPayload | null = useMemo(() => {
    if (!selectedItem) return null;
    const resolvedStream =
      r2Manifest?.r2Url ||
      streamUrl ||
      `/api/media-vault/stream/${encodeURIComponent(selectedItem.id)}`;
    return {
      protocol: 'HANDFILM_IMPORT_V1',
      handoffId: `hf-${Date.now().toString(36)}-${selectedItem.id.slice(0, 6)}`,
      targetModule,
      source: {
        origin: r2Manifest ? 'r2_hot' : 'drive_range',
        driveFileId: selectedItem.id,
        r2Key: r2Manifest?.r2Key,
        r2Url: r2Manifest?.r2Url,
        streamUrl: resolvedStream,
      },
      media: {
        title: selectedItem.name,
        mimeType: selectedItem.mimeType,
        bytes: selectedItem.size,
        width: selectedItem.videoMediaMetadata?.width,
        height: selectedItem.videoMediaMetadata?.height,
        durationSec: durationSec || undefined,
      },
      clipRange: {
        inSec: Number(inPointSec.toFixed(2)),
        outSec: Number(effectiveOut.toFixed(2)),
        durationSec: Number(cutDuration.toFixed(2)),
        markers,
      },
      issuedAt: new Date().toISOString(),
    };
  }, [selectedItem, r2Manifest, streamUrl, targetModule, inPointSec, effectiveOut, cutDuration, durationSec, markers]);

  const handleDispatch = async () => {
    if (!draftPayload) return;
    setDispatching(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const result = await dispatchHandfilmImport(draftPayload);
      setLastDeepLink(result.deepLinkUrl);
      onHandoffDispatched(result.handoff);
      setStatusMessage(
        result.postMessageDelivered
          ? `Dispatched to ${targetModule} via Bridge Ledger + postMessage.`
          : `Queued in Bridge Ledger for ${targetModule}. Copy deep-link or open target module.`
      );
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to dispatch payload.');
    } finally {
      setDispatching(false);
    }
  };

  const handleCopyDeepLink = async () => {
    const link =
      lastDeepLink ||
      (draftPayload
        ? `https://bridge.xvideos.handsandhead.com/?handfilm_import=${encodeURIComponent(draftPayload.handoffId)}&target=${encodeURIComponent(targetModule)}`
        : '');
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedDeepLink(true);
      setTimeout(() => setCopiedDeepLink(false), 1800);
    } catch {}
  };

  const handleCopyJson = async () => {
    if (!draftPayload) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(draftPayload, null, 2));
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 1800);
    } catch {}
  };

  const handleDownloadJson = () => {
    if (!draftPayload) return;
    const blob = new Blob([JSON.stringify(draftPayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${draftPayload.handoffId}-${targetModule.toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Target Selector Grid */}
      <div className="border border-white/[0.1] bg-[#111115] p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div className="space-y-1">
            <div className="text-xs font-mono text-zinc-400">
              bridge.xvideos.handsandhead.com · HANDFILM_IMPORT_V1
            </div>
            <h2 className="font-display text-2xl font-bold text-white">
              Direct Import Bridge to HANDFILM Ecosystem
            </h2>
          </div>
          {draftPayload && (
            <button
              type="button"
              onClick={handleDispatch}
              disabled={dispatching}
              className="px-5 py-2.5 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{dispatching ? 'Dispatching…' : `Dispatch to ${targetModule}`}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {TARGET_MODULES.map((mod) => {
            const active = targetModule === mod.id;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => setTargetModule(mod.id)}
                className={`p-4 text-left border transition-colors cursor-pointer space-y-2 ${
                  active
                    ? 'bg-rose-950/25 border-rose-500/60 text-white'
                    : 'bg-[#09090B] border-white/[0.09] text-zinc-300 hover:border-white/[0.24]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-lg font-bold">{mod.id}</span>
                  <span className={active ? 'text-rose-400' : 'text-zinc-500'}>{mod.icon}</span>
                </div>
                <div className="text-xs font-mono text-zinc-400">{mod.subtitle}</div>
                <p className="text-xs text-zinc-500 leading-relaxed">{mod.role}</p>
              </button>
            );
          })}
        </div>

        {statusMessage && (
          <div className="p-3 border border-emerald-500/40 bg-emerald-950/20 text-xs font-mono text-emerald-300">
            {statusMessage}
          </div>
        )}
        {errorMessage && (
          <div className="p-3 border border-rose-500/50 bg-rose-950/30 text-xs font-mono text-rose-200">
            {errorMessage}
          </div>
        )}

        {!draftPayload ? (
          <div className="p-8 border border-white/[0.08] bg-[#09090B] text-center space-y-2">
            <Film className="w-6 h-6 text-zinc-500 mx-auto" />
            <div className="text-sm font-medium text-zinc-200">
              No active video clip selected
            </div>
            <p className="text-xs text-zinc-500">
              Open a video in the Drive Explorer or Screening Deck to populate the HANDFILM clip payload.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Module-Specific Preview */}
            <div className="border border-white/[0.09] bg-[#09090B] p-4 space-y-4">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-2.5">
                <span className="text-xs font-mono text-zinc-300">
                  {targetModule} Ingest Preview
                </span>
                <span className="text-xs font-mono text-zinc-500 tabular-nums">
                  {formatTimecode(inPointSec)} &rarr; {formatTimecode(effectiveOut)}
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <div className="text-zinc-500 font-mono">Source Master</div>
                  <div className="text-sm font-medium text-white truncate">{draftPayload.media.title}</div>
                  <div className="font-mono text-zinc-400 tabular-nums mt-0.5">
                    {draftPayload.source.origin === 'r2_hot' ? 'xvideos-r2 Edge Hot' : 'Drive 206 Range'} · {formatBytesCompact(draftPayload.media.bytes)} · Cut {formatTimecode(cutDuration)}
                  </div>
                </div>

                {targetModule === 'Cue' && (
                  <div className="space-y-1.5">
                    <div className="text-zinc-500 font-mono">Cue Sheet Entries ({markers.length})</div>
                    {markers.length === 0 ? (
                      <div className="text-zinc-500">No markers pinned yet—full trim range will import as single cue.</div>
                    ) : (
                      markers.map((m) => (
                        <div key={m.id} className="flex justify-between font-mono text-zinc-300 border-b border-white/[0.05] py-1">
                          <span>{m.label}</span>
                          <span className="text-amber-400 tabular-nums">{formatTimecode(m.timeSec)}</span>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {targetModule === 'Storyboard' && (
                  <div className="p-3 border border-white/[0.08] bg-[#111115] space-y-1">
                    <div className="font-mono text-rose-400">Beat Card Ready</div>
                    <div className="text-zinc-300">
                      Duration: {cutDuration.toFixed(2)}s · Resolution: {draftPayload.media.width || 'Auto'}×{draftPayload.media.height || 'Auto'}
                    </div>
                  </div>
                )}

                {targetModule === 'gapcut' && (
                  <div className="p-3 border border-white/[0.08] bg-[#111115] space-y-1 font-mono">
                    <div className="text-zinc-300">Razor In: {formatTimecode(inPointSec)}</div>
                    <div className="text-zinc-300">Razor Out: {formatTimecode(effectiveOut)}</div>
                    <div className="text-emerald-400">Lossless Byte-Range Seek Linked</div>
                  </div>
                )}

                {targetModule === 'gapshot' && (
                  <div className="p-3 border border-white/[0.08] bg-[#111115] space-y-1 font-mono">
                    <div className="text-zinc-300">Anchor Timestamp: {formatTimecode(inPointSec)}</div>
                    <div className="text-zinc-400">Ready for contact-sheet frame extraction</div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={handleCopyDeepLink}
                    className="px-3 py-1.5 bg-[#16161D] border border-white/[0.12] hover:border-white/[0.28] text-xs font-mono text-zinc-200 cursor-pointer inline-flex items-center gap-1.5"
                  >
                    {copiedDeepLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedDeepLink ? 'Deep-Link Copied' : 'Copy Deep-Link URL'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyJson}
                    className="px-3 py-1.5 bg-[#16161D] border border-white/[0.12] hover:border-white/[0.28] text-xs font-mono text-zinc-200 cursor-pointer inline-flex items-center gap-1.5"
                  >
                    {copiedJson ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedJson ? 'JSON Copied' : 'Copy JSON'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="px-3 py-1.5 bg-[#16161D] border border-white/[0.12] hover:border-white/[0.28] text-xs font-mono text-zinc-200 cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export .JSON</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Live Payload JSON */}
            <div className="border border-white/[0.09] bg-[#09090B] p-4 flex flex-col">
              <div className="text-xs font-mono text-zinc-400 pb-2 border-b border-white/[0.08]">
                HANDFILM_IMPORT_V1 Wire Payload
              </div>
              <pre className="mt-3 text-[11px] font-mono text-zinc-300 overflow-x-auto max-h-64 leading-relaxed">
                {JSON.stringify(draftPayload, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </div>

      {/* Persistent Handoff Ledger */}
      <div className="border border-white/[0.1] bg-[#111115]">
        <div className="px-4 py-3 border-b border-white/[0.09] bg-[#0D0D12] flex items-center justify-between">
          <span className="text-xs font-mono text-zinc-200">
            Recent HANDFILM Handoff Ledger ({handoffs.length})
          </span>
          <span className="text-xs font-mono text-zinc-500">
            Persisted for bridge.xvideos.handsandhead.com
          </span>
        </div>

        {handoffs.length === 0 ? (
          <div className="p-8 text-center text-xs text-zinc-500">
            No dispatches recorded yet. Select a clip and click Dispatch to {targetModule}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/[0.09] text-[11px] font-mono text-zinc-500 bg-[#0B0B0F]">
                  <th className="py-2.5 px-3 font-medium">Target</th>
                  <th className="py-2.5 px-3 font-medium">Media Title</th>
                  <th className="py-2.5 px-3 font-medium">Cut Range</th>
                  <th className="py-2.5 px-3 font-medium">Origin</th>
                  <th className="py-2.5 px-3 font-medium">Issued</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {handoffs.map((h) => (
                  <tr key={h.handoffId} className="hover:bg-white/[0.03]">
                    <td className="px-3 py-2.5 font-mono text-rose-400 font-semibold whitespace-nowrap">
                      {h.targetModule}
                    </td>
                    <td className="px-3 py-2.5 text-zinc-200 max-w-[280px] truncate">
                      {h.media.title}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-zinc-300 tabular-nums whitespace-nowrap">
                      {formatTimecode(h.clipRange.inSec)} &rarr; {formatTimecode(h.clipRange.outSec)}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-zinc-400 whitespace-nowrap">
                      {h.source.origin === 'r2_hot' ? 'xvideos-r2' : 'Drive Range'}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-zinc-500 tabular-nums whitespace-nowrap">
                      {h.issuedAt.slice(0, 19).replace('T', ' ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
