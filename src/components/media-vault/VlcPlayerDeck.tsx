import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Film,
  Image as ImageIcon,
  ListMusic,
  Lock,
  Maximize2,
  Megaphone,
  Minimize2,
  Music,
  Pause,
  PictureInPicture2,
  Play,
  Repeat,
  RotateCcw,
  Scissors,
  Send,
  SkipBack,
  SkipForward,
  Square,
  Users,
  Video as VideoIcon,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  DopamineHandfilmPayload,
  DriveVaultItem,
  HandfilmTargetModule,
  MonetizeTag,
  PRIMARY_DRIVE_ACCOUNT,
  VaultClipMetaDelta,
} from '../../types/mediaVault';
import { dispatchHandfilmImport } from '../../services/mediaVaultApi';
import {
  MONETIZE_TAG_LIST,
  MultiVaultItem,
  PlaybackSourceCandidate,
} from '../../services/multiDriveRegistry';
import { formatBytesCompact, formatTimecode } from '../../utils/subdomainRouter';
import { VaultStrings } from './vaultI18n';

export type VlcPlayableItem = DriveVaultItem & {
  directStreamUrl?: string;
  accountId?: string;
  accountEmail?: string;
  accountLabel?: string;
  adapterMode?: 'apps_script' | 'oauth_client' | 'local';
};

const SPEED_OPTIONS = [1, 1.25, 1.5, 2] as const;
const HANDFILM_MODULES: HandfilmTargetModule[] = ['Storyboard', 'Cue', 'gapcut', 'gapshot'];

const TAG_META: Record<
  MonetizeTag,
  { short: string; Icon: React.FC<{ className?: string }> }
> = {
  'B2B Showcase': { short: 'B2B', Icon: Briefcase },
  'Promo/Ad Clip': { short: 'Ad', Icon: Megaphone },
  'Client/Partner Asset': { short: 'Client', Icon: Users },
  'HANDFILM Edit': { short: 'Edit', Icon: Film },
  'Paid/Exclusive Vault': { short: 'Vault', Icon: Lock },
};

export interface VlcPlayerDeckProps {
  item: VlcPlayableItem;
  playlist: VlcPlayableItem[];
  t: VaultStrings;
  streamUrl: string;
  streamCandidates?: PlaybackSourceCandidate[];
  thumbUrl: string | null;
  clipMeta?: VaultClipMetaDelta;
  initialActionMode?: 'play' | 'clip' | 'tag' | 'handfilm';
  onUpdateClipMeta?: (
    fileId: string,
    patch: Partial<Omit<VaultClipMetaDelta, 'fileId' | 'updatedAt'>>
  ) => void;
  onSelectItem: (item: VlcPlayableItem) => void;
  onClose: () => void;
}

export const VlcPlayerDeck: React.FC<VlcPlayerDeckProps> = ({
  item,
  playlist,
  t,
  streamUrl,
  streamCandidates,
  thumbUrl,
  clipMeta,
  initialActionMode = 'play',
  onUpdateClipMeta,
  onSelectItem,
  onClose,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scrubberRef = useRef<HTMLDivElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [durationSec, setDurationSec] = useState(() => {
    const ms = Number(item.videoMediaMetadata?.durationMillis || 0);
    return ms > 0 ? ms / 1000 : 0;
  });
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [volume, setVolume] = useState<number>(0.9);
  const [muted, setMuted] = useState(false);
  const [loopCut, setLoopCut] = useState(false);
  const [fitMode, setFitMode] = useState<'contain' | 'cover'>('contain');
  const [showPlaylist, setShowPlaylist] = useState(false);
  const [showJsonTray, setShowJsonTray] = useState(initialActionMode === 'handfilm');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hoverTime, setHoverTime] = useState<{ pct: number; sec: number } | null>(null);

  // Failover stream candidates
  const candidates = useMemo<PlaybackSourceCandidate[]>(() => {
    if (streamCandidates && streamCandidates.length > 0) return streamCandidates;
    return streamUrl
      ? [
          {
            id: 'default',
            label: 'Direct',
            host: 'drive.google.com',
            url: streamUrl,
            kind: 'drive_fallback',
          },
        ]
      : [];
  }, [streamCandidates, streamUrl]);

  const [candidateIdx, setCandidateIdx] = useState(0);
  const [mediaError, setMediaError] = useState(false);
  const [playbackSurface, setPlaybackSurface] = useState<'video' | 'drive_preview'>('video');
  const [retryNonce, setRetryNonce] = useState(0);

  // Clip markers & Monetize tags
  const startSec = clipMeta?.startSec ?? 0;
  const endSec =
    clipMeta?.endSec && clipMeta.endSec > startSec
      ? clipMeta.endSec
      : durationSec > 0
        ? Math.min(durationSec, Math.max(15, startSec + 30))
        : 30;
  const activeTags = clipMeta?.tags ?? [];
  const offerNote = clipMeta?.targetOfferOrProject ?? '';

  // HANDFILM dispatch state
  const [targetModule, setTargetModule] = useState<HandfilmTargetModule>('gapcut');
  const [dispatching, setDispatching] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [handoffNotice, setHandoffNotice] = useState<string | null>(null);

  const currentIdx = playlist.findIndex((p) => p.id === item.id);
  const hasPrev = currentIdx > 0;
  const hasNext = currentIdx >= 0 && currentIdx < playlist.length - 1;

  const isDriveItem = Boolean(
    item.id &&
      !item.id.startsWith('gas_') &&
      !item.id.startsWith('local_') &&
      item.adapterMode !== 'local'
  );
  const drivePreviewUrl =
    isDriveItem && !item.isImage
      ? `https://drive.google.com/file/d/${encodeURIComponent(item.id)}/preview`
      : null;
  const driveViewUrl = isDriveItem
    ? `https://drive.google.com/file/d/${encodeURIComponent(item.id)}/view`
    : item.webViewLink || null;

  const r2CandidateIdx = candidates.findIndex(
    (c) =>
      c.host === 'xvideos-r2.handsandhead.com' ||
      c.host.includes('r2') ||
      c.url.includes('xvideos-r2') ||
      c.label.toLowerCase().includes('r2')
  );
  const r2Candidate = r2CandidateIdx >= 0 ? candidates[r2CandidateIdx] : null;

  const activeCandidate = candidates[candidateIdx] || candidates[0];
  const resolvedSrc = activeCandidate?.url || streamUrl;

  const handleRetryStream = useCallback(() => {
    setMediaError(false);
    setPlaybackSurface('video');
    setCandidateIdx(0);
    setRetryNonce((n) => n + 1);
  }, []);

  const handleSwitchToR2 = useCallback(() => {
    if (r2CandidateIdx < 0) return;
    setCandidateIdx(r2CandidateIdx);
    setMediaError(false);
    setPlaybackSurface('video');
    setRetryNonce((n) => n + 1);
  }, [r2CandidateIdx]);

  useEffect(() => {
    setCandidateIdx(0);
    setMediaError(false);
    setPlaybackSurface('video');
    setRetryNonce(0);
    setCurrentTime(0);
    const ms = Number(item.videoMediaMetadata?.durationMillis || 0);
    setDurationSec(ms > 0 ? ms / 1000 : 0);
    setIsPlaying(false);
    setHandoffNotice(null);
  }, [item.id, item.videoMediaMetadata?.durationMillis]);

  useEffect(() => {
    if (initialActionMode === 'handfilm') {
      setShowJsonTray(true);
    }
  }, [initialActionMode, item.id]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.playbackRate = playbackRate;
  }, [playbackRate, item.id, candidateIdx]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.volume = volume;
    vid.muted = muted;
  }, [volume, muted, item.id, candidateIdx]);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const togglePlay = useCallback(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) vid.play().catch(() => {});
    else vid.pause();
  }, []);

  const handleStop = useCallback(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.pause();
    vid.currentTime = 0;
    setCurrentTime(0);
    setIsPlaying(false);
  }, []);

  const seekBy = useCallback(
    (delta: number) => {
      const vid = videoRef.current;
      if (!vid) return;
      const maxD = Number.isFinite(vid.duration) ? vid.duration : durationSec || 0;
      const target = Math.max(0, Math.min(vid.currentTime + delta, maxD || vid.currentTime + delta));
      vid.currentTime = target;
      setCurrentTime(target);
    },
    [durationSec]
  );

  const playPrev = useCallback(() => {
    if (hasPrev) onSelectItem(playlist[currentIdx - 1]);
  }, [hasPrev, playlist, currentIdx, onSelectItem]);

  const playNext = useCallback(() => {
    if (hasNext) onSelectItem(playlist[currentIdx + 1]);
  }, [hasNext, playlist, currentIdx, onSelectItem]);

  const toggleFullscreen = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      el.requestFullscreen().catch(() => {});
    }
  }, []);

  const togglePip = useCallback(async () => {
    const vid = videoRef.current;
    if (!vid || typeof document === 'undefined') return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if ('requestPictureInPicture' in vid) {
        await vid.requestPictureInPicture();
      }
    } catch {}
  }, []);

  const stepFrame = useCallback((frames: number) => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.pause();
    vid.currentTime = Math.max(0, vid.currentTime + frames / 30);
    setCurrentTime(vid.currentTime);
  }, []);

  const markInPoint = useCallback(() => {
    const tSec = videoRef.current ? videoRef.current.currentTime : currentTime;
    const nextStart = Number(tSec.toFixed(2));
    const nextEnd = endSec > nextStart ? endSec : Number((nextStart + 15).toFixed(2));
    onUpdateClipMeta?.(item.id, { startSec: nextStart, endSec: nextEnd });
  }, [currentTime, endSec, item.id, onUpdateClipMeta]);

  const markOutPoint = useCallback(() => {
    const tSec = videoRef.current ? videoRef.current.currentTime : currentTime;
    const nextEnd = Number(Math.max(startSec + 0.5, tSec).toFixed(2));
    onUpdateClipMeta?.(item.id, { startSec, endSec: nextEnd });
  }, [currentTime, startSec, item.id, onUpdateClipMeta]);

  const toggleTag = useCallback(
    (tag: MonetizeTag) => {
      const exists = activeTags.includes(tag);
      const nextTags = exists ? activeTags.filter((x) => x !== tag) : [...activeTags, tag];
      onUpdateClipMeta?.(item.id, { tags: nextTags });
    },
    [activeTags, item.id, onUpdateClipMeta]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }

      if (e.code === 'Space' && (item.isVideo || item.isAudio)) {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight' && (item.isVideo || item.isAudio)) {
        e.preventDefault();
        seekBy(e.shiftKey ? 60 : 10);
      } else if (e.key === 'ArrowLeft' && (item.isVideo || item.isAudio)) {
        e.preventDefault();
        seekBy(e.shiftKey ? -60 : -10);
      } else if (e.key.toLowerCase() === 'i' && (item.isVideo || item.isAudio)) {
        e.preventDefault();
        markInPoint();
      } else if (e.key.toLowerCase() === 'o' && (item.isVideo || item.isAudio)) {
        e.preventDefault();
        markOutPoint();
      } else if (e.key === ']' && (item.isVideo || item.isAudio)) {
        e.preventDefault();
        const idx = SPEED_OPTIONS.indexOf(playbackRate as (typeof SPEED_OPTIONS)[number]);
        if (idx >= 0 && idx < SPEED_OPTIONS.length - 1) setPlaybackRate(SPEED_OPTIONS[idx + 1]);
      } else if (e.key === '[' && (item.isVideo || item.isAudio)) {
        e.preventDefault();
        const idx = SPEED_OPTIONS.indexOf(playbackRate as (typeof SPEED_OPTIONS)[number]);
        if (idx > 0) setPlaybackRate(SPEED_OPTIONS[idx - 1]);
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        playNext();
      } else if (e.key.toLowerCase() === 'p') {
        e.preventDefault();
        playPrev();
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setMuted((v) => !v);
      } else if (e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setLoopCut((v) => !v);
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleFullscreen();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    item.isVideo,
    item.isAudio,
    playbackRate,
    togglePlay,
    seekBy,
    markInPoint,
    markOutPoint,
    playNext,
    playPrev,
    toggleFullscreen,
  ]);

  const handleScrubClientX = (clientX: number) => {
    const bar = scrubberRef.current;
    const vid = videoRef.current;
    if (!bar || !vid || durationSec <= 0) return;
    const rect = bar.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const nextSec = pct * durationSec;
    vid.currentTime = nextSec;
    setCurrentTime(nextSec);
  };

  const handfilmPayload: DopamineHandfilmPayload = useMemo(() => {
    const cutLen = Math.max(0.5, endSec - startSec);
    return {
      handoffVersion: '1.0',
      handoffId: `hf-${Date.now().toString(36)}-${item.id.slice(0, 6)}`,
      createdAt: new Date().toISOString(),
      targetModule,
      source: {
        driveAccount: (item as MultiVaultItem).accountEmail || PRIMARY_DRIVE_ACCOUNT,
        driveId: (item as MultiVaultItem).accountId || 'acct_handfilm_primary',
        fileId: item.id,
        fileName: item.name,
        streamUrl: resolvedSrc || item.webViewLink || '',
        fallbackDriveUrl:
          item.webViewLink || `https://drive.google.com/file/d/${encodeURIComponent(item.id)}/view`,
        sizeBytes: item.size || 0,
      },
      clip: {
        startSec: Number(startSec.toFixed(2)),
        endSec: Number(endSec.toFixed(2)),
        durationSec: Number(cutLen.toFixed(2)),
        label: clipMeta?.clipLabel || item.name,
      },
      monetize: {
        stage: activeTags.length > 0 ? 'In HANDFILM Edit' : 'Harvested Clip',
        tags: activeTags,
        targetOfferOrProject: offerNote || 'Unassigned',
        revenueNote: '',
      },
    };
  }, [item, targetModule, resolvedSrc, startSec, endSec, clipMeta?.clipLabel, activeTags, offerNote]);

  const handleSendToHandfilm = async () => {
    setDispatching(true);
    setHandoffNotice(null);
    try {
      const res = await dispatchHandfilmImport(handfilmPayload);
      setHandoffNotice(`${targetModule} · ${res.handoff.handoffId}`);
    } catch {
      // Even if Vault bearer isn't set or offline, copy & emit browser event cleanly
      try {
        window.dispatchEvent(new CustomEvent('handfilm:import', { detail: handfilmPayload }));
      } catch {}
      setHandoffNotice(`${targetModule} · Event`);
    } finally {
      setDispatching(false);
    }
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(handfilmPayload, null, 2));
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1800);
    } catch {}
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(handfilmPayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${handfilmPayload.handoffId}-${targetModule.toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleVideoError = () => {
    if (candidateIdx < candidates.length - 1) {
      setCandidateIdx((idx) => idx + 1);
      setMediaError(false);
      return;
    }
    setMediaError(true);
    if (drivePreviewUrl) {
      setPlaybackSurface('drive_preview');
    }
  };

  const progressPct =
    durationSec > 0 ? Math.min(100, Math.max(0, (currentTime / durationSec) * 100)) : 0;
  const inPct =
    durationSec > 0 ? Math.min(100, Math.max(0, (startSec / durationSec) * 100)) : 0;
  const outPct =
    durationSec > 0 ? Math.min(100, Math.max(inPct, (endSec / durationSec) * 100)) : 0;

  return (
    <section
      ref={stageRef}
      aria-label={t.vlcStageTitle}
      className="border border-white/[0.14] bg-[#0B0B0F] flex flex-col"
    >
      {/* Top Stage Header */}
      <div className="px-3 py-2 border-b border-white/[0.08] bg-[#111115] flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex items-center gap-2">
          <Film className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          <span className="text-xs font-semibold text-white truncate max-w-[300px] sm:max-w-[440px]">
            {item.name}
          </span>
          {(item as MultiVaultItem).accountEmail && (
            <>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span className="text-[11px] font-mono text-zinc-400 truncate max-w-[180px]">
                {(item as MultiVaultItem).accountEmail}
              </span>
            </>
          )}
          {currentIdx >= 0 && (
            <span className="text-[11px] font-mono text-zinc-500 tabular-nums shrink-0">
              [{currentIdx + 1}/{playlist.length}]
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {/* Source Engine Failover Selector */}
          {candidates.length > 1 && (
            <select
              aria-label="Stream source"
              value={candidateIdx}
              onChange={(e) => {
                setCandidateIdx(Number(e.target.value));
                setMediaError(false);
                setPlaybackSurface('video');
              }}
              className="h-7 px-2 bg-[#09090B] border border-white/[0.12] text-[11px] font-mono text-zinc-300 focus:outline-none focus:border-rose-500 cursor-pointer"
            >
              {candidates.map((c, idx) => (
                <option key={c.id} value={idx}>
                  {c.label}
                </option>
              ))}
            </select>
          )}

          {drivePreviewUrl && (
            <button
              type="button"
              onClick={() => {
                if (playbackSurface === 'drive_preview') {
                  setPlaybackSurface('video');
                  setMediaError(false);
                } else {
                  setPlaybackSurface('drive_preview');
                }
              }}
              className={`h-7 px-2 border text-[11px] font-mono cursor-pointer whitespace-nowrap shrink-0 ${
                playbackSurface === 'drive_preview'
                  ? 'bg-amber-500/20 border-amber-500/50 text-amber-200'
                  : 'bg-[#09090B] border-white/[0.12] text-zinc-300 hover:text-white'
              }`}
            >
              {playbackSurface === 'drive_preview' ? 'Direct Video' : 'Drive Preview'}
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowPlaylist((v) => !v)}
            title={t.playlistBtn}
            aria-label={t.playlistBtn}
            className={`h-7 px-2 border text-[11px] font-mono cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
              showPlaylist
                ? 'bg-rose-600 border-rose-600 text-white font-semibold'
                : 'bg-[#09090B] border-white/[0.12] text-zinc-300 hover:text-white'
            }`}
          >
            <ListMusic className="w-3.5 h-3.5" />
            <span className="tabular-nums">{playlist.length}</span>
          </button>

          {driveViewUrl && (
            <a
              href={driveViewUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={t.openInDrive}
              aria-label={t.openInDrive}
              className="h-7 px-2 border border-white/[0.12] bg-[#09090B] text-[11px] font-mono text-zinc-300 hover:text-white inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>{t.openInDrive}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}

          <button
            type="button"
            onClick={onClose}
            title={t.closePlayer}
            aria-label={t.closePlayer}
            className="h-7 w-7 border border-white/[0.12] bg-[#09090B] text-zinc-300 hover:text-white cursor-pointer inline-flex items-center justify-center shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Single Active Stage Viewport + Optional Playlist Drawer */}
      <div className="flex flex-col lg:flex-row bg-[#07070b] min-h-0">
        <div className="relative flex-1 aspect-video max-h-[60vh] w-full bg-[#07070b] flex flex-col items-center justify-center overflow-hidden">
          {item.isImage ? (
            <img
              src={resolvedSrc}
              alt={item.name}
              referrerPolicy="no-referrer"
              className={`w-full h-full ${
                fitMode === 'cover' ? 'object-cover' : 'object-contain'
              } bg-[#07070b]`}
            />
          ) : playbackSurface === 'drive_preview' && drivePreviewUrl ? (
            <div className="w-full h-full flex flex-col bg-[#07070b]">
              <div className="px-3 py-2 border-b border-white/[0.08] bg-[#111115] flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <span className="text-amber-200">
                  {mediaError
                    ? 'Direct browser playback was blocked for this Drive file — showing embedded Drive preview'
                    : 'Embedded Google Drive Preview'}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {r2Candidate && (
                    <button
                      type="button"
                      onClick={handleSwitchToR2}
                      className="min-h-[34px] px-2.5 bg-[#09090B] border border-emerald-500/40 text-emerald-300 hover:text-white cursor-pointer"
                    >
                      R2 Stream
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleRetryStream}
                    className="min-h-[34px] px-2.5 bg-[#09090B] border border-white/[0.14] text-zinc-200 hover:text-white cursor-pointer inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Retry</span>
                  </button>
                  {driveViewUrl && (
                    <a
                      href={driveViewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[34px] px-2.5 bg-rose-600 hover:bg-rose-500 text-white font-semibold inline-flex items-center gap-1"
                    >
                      <span>{t.openInDrive}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
              <iframe
                key={`preview-${item.id}-${retryNonce}`}
                src={drivePreviewUrl}
                title={item.name}
                allow="autoplay; fullscreen"
                allowFullScreen
                className="flex-1 w-full h-full border-0 bg-[#07070b]"
              />
            </div>
          ) : (
            <video
              ref={videoRef}
              key={`${item.id}-${activeCandidate?.id || '0'}-${retryNonce}`}
              src={resolvedSrc}
              poster={thumbUrl || undefined}
              preload="metadata"
              controls
              playsInline
              {...({
                'webkit-playsinline': 'true',
                'x5-playsinline': 'true',
              } as React.VideoHTMLAttributes<HTMLVideoElement>)}
              loop={loopCut && startSec === 0 && endSec >= durationSec}
              onDoubleClick={toggleFullscreen}
              onLoadedMetadata={(e) => {
                setDurationSec(e.currentTarget.duration || durationSec || 0);
                e.currentTarget.playbackRate = playbackRate;
                e.currentTarget.volume = volume;
                e.currentTarget.muted = muted;
              }}
              onTimeUpdate={(e) => {
                const tNow = e.currentTarget.currentTime;
                setCurrentTime(tNow);
                if (loopCut && endSec > startSec && tNow >= endSec) {
                  e.currentTarget.currentTime = startSec;
                  setCurrentTime(startSec);
                }
              }}
              onPlay={() => {
                setIsPlaying(true);
                setMediaError(false);
              }}
              onPause={() => setIsPlaying(false)}
              onEnded={() => {
                setIsPlaying(false);
                if (loopCut) {
                  if (videoRef.current) {
                    videoRef.current.currentTime = startSec;
                    videoRef.current.play().catch(() => {});
                  }
                } else if (hasNext) {
                  playNext();
                }
              }}
              onError={handleVideoError}
              className={`w-full h-full ${
                fitMode === 'cover' ? 'object-cover' : 'object-contain'
              } bg-[#07070b]`}
            />
          )}

          {mediaError && playbackSurface === 'video' && (
            <div className="absolute inset-0 bg-black/90 flex items-center justify-center p-4">
              <div className="max-w-md w-full border border-amber-500/40 bg-[#111115] p-4 text-center space-y-3">
                <p className="text-xs text-amber-200 leading-relaxed">{t.videoPlaybackWarn}</p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {r2Candidate && (
                    <button
                      type="button"
                      onClick={handleSwitchToR2}
                      className="min-h-[40px] px-3 bg-[#09090B] border border-emerald-500/50 text-xs font-mono text-emerald-300 hover:text-white cursor-pointer"
                    >
                      R2 Stream
                    </button>
                  )}
                  {drivePreviewUrl && (
                    <button
                      type="button"
                      onClick={() => setPlaybackSurface('drive_preview')}
                      className="min-h-[40px] px-3 bg-amber-500/20 border border-amber-500/50 text-amber-200 text-xs font-mono hover:text-white cursor-pointer"
                    >
                      Drive Preview
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleRetryStream}
                    className="min-h-[40px] px-3 bg-[#09090B] border border-white/[0.16] text-xs font-mono text-zinc-200 hover:text-white cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Retry</span>
                  </button>
                  {driveViewUrl && (
                    <a
                      href={driveViewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-3 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <span>{t.openInDrive}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Playlist Sidebar */}
        {showPlaylist && (
          <aside className="w-full lg:w-72 border-t lg:border-t-0 lg:border-l border-white/[0.08] bg-[#0D0D12] flex flex-col max-h-[60vh]">
            <div className="px-3 py-2 border-b border-white/[0.08] text-[11px] font-mono text-zinc-400 flex items-center justify-between">
              <span>{t.playlistBtn}</span>
              <span className="tabular-nums">{playlist.length}</span>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-white/[0.05]">
              {playlist.length === 0 ? (
                <div className="p-4 text-xs text-zinc-500">{t.playlistEmpty}</div>
              ) : (
                playlist.map((entry, idx) => {
                  const active = entry.id === item.id;
                  const ms = Number(entry.videoMediaMetadata?.durationMillis || 0);
                  return (
                    <button
                      key={`${entry.accountId || 'a'}-${entry.id}`}
                      type="button"
                      onClick={() => onSelectItem(entry)}
                      className={`w-full px-3 py-2 text-left cursor-pointer flex items-center gap-2 transition-colors ${
                        active ? 'bg-rose-600/20 text-white' : 'text-zinc-300 hover:bg-white/[0.04]'
                      }`}
                    >
                      <span className="w-5 text-[10px] font-mono text-zinc-500 tabular-nums shrink-0">
                        {idx + 1}
                      </span>
                      {entry.isImage ? (
                        <ImageIcon className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      ) : entry.isAudio ? (
                        <Music className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      ) : (
                        <VideoIcon className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-xs truncate">{entry.name}</div>
                        <div className="text-[10px] font-mono text-zinc-500 tabular-nums">
                          {entry.size > 0 ? formatBytesCompact(entry.size) : ''}
                          {ms > 0 ? ` · ${formatTimecode(ms / 1000)}` : ''}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Prominent Mobile & Drive Fallback Bar (Always Accessible for Non-Image Playback) */}
      {(item.isVideo || item.isAudio) && (isDriveItem || r2Candidate) && (
        <div
          className={`border-t px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono ${
            mediaError || playbackSurface === 'drive_preview'
              ? 'border-amber-500/40 bg-amber-950/20'
              : 'border-white/[0.08] bg-[#111115]'
          }`}
        >
          <span className="text-[11px] text-zinc-300 truncate">
            {mediaError
              ? 'Playback blocked on browser — choose R2 Stream, Open in Drive, or Retry'
              : `Stream: ${activeCandidate?.label || 'Direct'}${playbackSurface === 'drive_preview' ? ' · Drive Preview' : ''}`}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {r2Candidate && (
              <button
                type="button"
                onClick={handleSwitchToR2}
                className={`min-h-[36px] px-3 border text-xs font-mono cursor-pointer whitespace-nowrap ${
                  candidateIdx === r2CandidateIdx && playbackSurface === 'video'
                    ? 'bg-emerald-600/25 border-emerald-500/60 text-emerald-200 font-semibold'
                    : 'bg-[#09090B] border-emerald-500/40 text-emerald-300 hover:text-white'
                }`}
              >
                R2 Stream
              </button>
            )}
            {driveViewUrl && (
              <a
                href={driveViewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[36px] px-3 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <span>{t.openInDrive}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={handleRetryStream}
              className="min-h-[36px] px-3 bg-[#09090B] border border-white/[0.14] text-xs font-mono text-zinc-200 hover:text-white cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        </div>
      )}

      {/* Transport + Scrubber + I/O Clip Range */}
      {(item.isVideo || item.isAudio) && (
        <div className="border-t border-white/[0.08] bg-[#0D0D12] px-3.5 py-2.5 space-y-2">
          {/* Interactive Scrubber with I/O Cut Range */}
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-mono text-zinc-300 tabular-nums w-[72px] shrink-0">
              {formatTimecode(currentTime)}
            </span>

            <div
              ref={scrubberRef}
              role="slider"
              aria-label="Seek timeline"
              aria-valuemin={0}
              aria-valuemax={Math.round(durationSec)}
              aria-valuenow={Math.round(currentTime)}
              tabIndex={0}
              onClick={(e) => handleScrubClientX(e.clientX)}
              onMouseMove={(e) => {
                const bar = scrubberRef.current;
                if (!bar || durationSec <= 0) return;
                const rect = bar.getBoundingClientRect();
                const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
                setHoverTime({ pct: pct * 100, sec: pct * durationSec });
              }}
              onMouseLeave={() => setHoverTime(null)}
              className="relative flex-1 h-4 flex items-center cursor-pointer"
            >
              <div className="w-full h-1.5 bg-zinc-800 relative overflow-hidden">
                {durationSec > 0 && outPct > inPct && (
                  <div
                    className="absolute top-0 bottom-0 bg-amber-400/35"
                    style={{ left: `${inPct}%`, width: `${outPct - inPct}%` }}
                  />
                )}
                <div
                  className="h-full bg-rose-600 relative z-[1]"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div
                className="w-3 h-3 bg-white border border-rose-600 absolute top-1/2 -translate-y-1/2 -translate-x-1/2 pointer-events-none z-[2]"
                style={{ left: `${progressPct}%` }}
              />
              {hoverTime && (
                <div
                  className="absolute -top-6 -translate-x-1/2 px-1.5 py-0.5 bg-black border border-white/20 text-[10px] font-mono text-white tabular-nums pointer-events-none"
                  style={{ left: `${hoverTime.pct}%` }}
                >
                  {formatTimecode(hoverTime.sec)}
                </div>
              )}
            </div>

            <span className="text-[11px] font-mono text-zinc-400 tabular-nums w-[72px] text-right shrink-0">
              {formatTimecode(durationSec)}
            </span>
          </div>

          {/* Primary Transport + Fast Seek + Speeds */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                disabled={!hasPrev}
                onClick={playPrev}
                title={t.prevBtn}
                aria-label={t.prevBtn}
                className="h-8 w-8 border border-white/[0.12] bg-[#111115] disabled:opacity-35 text-zinc-200 hover:text-white cursor-pointer inline-flex items-center justify-center"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => seekBy(-60)}
                title="Rewind 60s"
                className="h-8 px-2 border border-white/[0.12] bg-[#111115] text-[11px] font-mono text-zinc-200 hover:text-white cursor-pointer tabular-nums"
              >
                -60s
              </button>
              <button
                type="button"
                onClick={() => seekBy(-10)}
                title="Rewind 10s"
                className="h-8 px-2 border border-white/[0.12] bg-[#111115] text-[11px] font-mono text-zinc-200 hover:text-white cursor-pointer tabular-nums"
              >
                -10s
              </button>

              <button
                type="button"
                onClick={togglePlay}
                title={isPlaying ? t.pauseBtn : t.playBtn}
                aria-label={isPlaying ? t.pauseBtn : t.playBtn}
                className="h-8 w-9 bg-rose-600 hover:bg-rose-500 text-white cursor-pointer inline-flex items-center justify-center"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={handleStop}
                title={t.stopBtn}
                aria-label={t.stopBtn}
                className="h-8 w-8 border border-white/[0.12] bg-[#111115] text-zinc-200 hover:text-white cursor-pointer inline-flex items-center justify-center"
              >
                <Square className="w-3 h-3" />
              </button>

              <button
                type="button"
                onClick={() => seekBy(10)}
                title="Forward 10s"
                className="h-8 px-2 border border-white/[0.12] bg-[#111115] text-[11px] font-mono text-zinc-200 hover:text-white cursor-pointer tabular-nums"
              >
                +10s
              </button>
              <button
                type="button"
                onClick={() => seekBy(60)}
                title="Forward 60s"
                className="h-8 px-2 border border-white/[0.12] bg-[#111115] text-[11px] font-mono text-zinc-200 hover:text-white cursor-pointer tabular-nums"
              >
                +60s
              </button>

              <button
                type="button"
                disabled={!hasNext}
                onClick={playNext}
                title={t.nextBtn}
                aria-label={t.nextBtn}
                className="h-8 w-8 border border-white/[0.12] bg-[#111115] disabled:opacity-35 text-zinc-200 hover:text-white cursor-pointer inline-flex items-center justify-center"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => stepFrame(-1)}
                title="-1 Frame"
                aria-label="-1 Frame"
                className="h-8 w-7 border border-white/[0.12] bg-[#111115] text-zinc-400 hover:text-white cursor-pointer inline-flex items-center justify-center"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => stepFrame(1)}
                title="+1 Frame"
                aria-label="+1 Frame"
                className="h-8 w-7 border border-white/[0.12] bg-[#111115] text-zinc-400 hover:text-white cursor-pointer inline-flex items-center justify-center"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {/* Volume */}
              <div className="flex items-center gap-1.5 border border-white/[0.12] bg-[#111115] px-2 h-8">
                <button
                  type="button"
                  onClick={() => setMuted((v) => !v)}
                  title={muted ? t.unmuteBtn : t.muteBtn}
                  aria-label={muted ? t.unmuteBtn : t.muteBtn}
                  className="text-zinc-300 hover:text-white cursor-pointer"
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setVolume(next);
                    if (next > 0 && muted) setMuted(false);
                  }}
                  aria-label="Volume"
                  className="w-14 accent-rose-600 cursor-pointer"
                />
              </div>

              {/* Loop Cut */}
              <button
                type="button"
                onClick={() => setLoopCut((v) => !v)}
                title="Loop IN/OUT Cut (L)"
                aria-label="Loop IN/OUT Cut"
                className={`h-8 w-8 border cursor-pointer inline-flex items-center justify-center ${
                  loopCut
                    ? 'bg-zinc-100 border-zinc-100 text-zinc-950'
                    : 'bg-[#111115] border-white/[0.12] text-zinc-300 hover:text-white'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
              </button>

              {/* Speeds 1x, 1.25x, 1.5x, 2x */}
              <div className="flex items-center border border-white/[0.12] bg-[#111115]">
                {SPEED_OPTIONS.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setPlaybackRate(spd)}
                    className={`h-8 px-2 text-[11px] font-mono cursor-pointer tabular-nums ${
                      playbackRate === spd
                        ? 'bg-zinc-100 text-zinc-950 font-semibold'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>

              {/* Contain / Fill */}
              <button
                type="button"
                onClick={() => setFitMode((m) => (m === 'contain' ? 'cover' : 'contain'))}
                className="h-8 px-2 border border-white/[0.12] bg-[#111115] text-[11px] font-mono text-zinc-300 hover:text-white cursor-pointer whitespace-nowrap"
              >
                {fitMode === 'contain' ? t.fitContain : t.fitCover}
              </button>

              <button
                type="button"
                onClick={togglePip}
                title={t.pipBtn}
                aria-label={t.pipBtn}
                className="h-8 w-8 border border-white/[0.12] bg-[#111115] text-zinc-300 hover:text-white cursor-pointer inline-flex items-center justify-center"
              >
                <PictureInPicture2 className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                title={t.fullscreenBtn}
                aria-label={t.fullscreenBtn}
                className="h-8 w-8 border border-white/[0.12] bg-[#111115] text-zinc-300 hover:text-white cursor-pointer inline-flex items-center justify-center"
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clip Markers (I/O) + Monetize Tags + One-Click HANDFILM JSON Handoff Bar */}
      <div className="border-t border-white/[0.08] bg-[#111115] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: I/O Clip Markers + Monetize Tags */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(item.isVideo || item.isAudio) && (
            <div className="flex items-center border border-white/[0.12] bg-[#09090B]">
              <button
                type="button"
                onClick={markInPoint}
                title="Mark Clip In (I)"
                className="h-7 px-2 text-[11px] font-mono text-amber-300 hover:bg-white/[0.06] cursor-pointer inline-flex items-center gap-1 tabular-nums"
              >
                <Scissors className="w-3 h-3" />
                <span>I {formatTimecode(startSec).slice(0, 8)}</span>
              </button>
              <span className="text-zinc-700">|</span>
              <button
                type="button"
                onClick={markOutPoint}
                title="Mark Clip Out (O)"
                className="h-7 px-2 text-[11px] font-mono text-amber-300 hover:bg-white/[0.06] cursor-pointer tabular-nums"
              >
                O {formatTimecode(endSec).slice(0, 8)}
              </button>
            </div>
          )}

          {/* Icon-first Monetize Tags */}
          <div className="flex items-center gap-1" role="group" aria-label="Monetize tags">
            {MONETIZE_TAG_LIST.map((tag) => {
              const meta = TAG_META[tag];
              const active = activeTags.includes(tag);
              const Icon = meta.Icon;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  title={tag}
                  aria-label={tag}
                  aria-pressed={active}
                  className={`h-7 px-2 border text-[11px] font-mono cursor-pointer inline-flex items-center gap-1 transition-colors ${
                    active
                      ? 'bg-emerald-600/25 border-emerald-500/60 text-emerald-200'
                      : 'bg-[#09090B] border-white/[0.1] text-zinc-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span className="hidden xl:inline">{meta.short}</span>
                </button>
              );
            })}
          </div>

          <input
            type="text"
            value={offerNote}
            onChange={(e) => onUpdateClipMeta?.(item.id, { targetOfferOrProject: e.target.value })}
            placeholder="Offer / Project"
            aria-label="Target Offer or Project"
            className="h-7 w-28 sm:w-36 px-2 bg-[#09090B] border border-white/[0.1] text-[11px] font-mono text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-rose-500"
          />
        </div>

        {/* Right: HANDFILM Target + 1-Click Dispatch + JSON */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center border border-white/[0.12] bg-[#09090B] p-0.5">
            {HANDFILM_MODULES.map((mod) => (
              <button
                key={mod}
                type="button"
                onClick={() => setTargetModule(mod)}
                className={`h-6 px-2 text-[11px] font-mono cursor-pointer whitespace-nowrap ${
                  targetModule === mod
                    ? 'bg-zinc-100 text-zinc-950 font-semibold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {mod}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleSendToHandfilm}
            disabled={dispatching}
            title={`Send to HANDFILM ${targetModule}`}
            className="h-7 px-3 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-[11px] font-mono font-semibold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Send className="w-3 h-3" />
            <span>{dispatching ? '...' : 'HANDFILM'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyJson}
            title="Copy HANDFILM JSON"
            aria-label="Copy HANDFILM JSON"
            className="h-7 w-7 border border-white/[0.12] bg-[#09090B] text-zinc-300 hover:text-white cursor-pointer inline-flex items-center justify-center"
          >
            {copiedJson ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={handleDownloadJson}
            title="Download HANDFILM JSON"
            aria-label="Download HANDFILM JSON"
            className="h-7 w-7 border border-white/[0.12] bg-[#09090B] text-zinc-300 hover:text-white cursor-pointer inline-flex items-center justify-center"
          >
            <Download className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowJsonTray((v) => !v)}
            title="Toggle JSON Payload"
            aria-label="Toggle JSON Payload"
            className={`h-7 w-7 border cursor-pointer inline-flex items-center justify-center ${
              showJsonTray
                ? 'border-rose-500 bg-rose-600/20 text-white'
                : 'border-white/[0.12] bg-[#09090B] text-zinc-300 hover:text-white'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
          </button>

          {handoffNotice && (
            <span className="text-[11px] font-mono text-emerald-400 whitespace-nowrap">
              {handoffNotice}
            </span>
          )}
        </div>
      </div>

      {/* Collapsible HANDFILM JSON Inspector */}
      {showJsonTray && (
        <div className="border-t border-white/[0.08] bg-[#09090B] p-3">
          <pre className="text-[11px] font-mono text-zinc-300 overflow-x-auto max-h-48 leading-relaxed">
            {JSON.stringify(handfilmPayload, null, 2)}
          </pre>
        </div>
      )}
    </section>
  );
};
