import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Image as ImageIcon,
  ListMusic,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  PictureInPicture2,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  Square,
  Video as VideoIcon,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DriveVaultItem } from '../../types/mediaVault';
import { formatBytesCompact, formatTimecode } from '../../utils/subdomainRouter';
import { VaultStrings } from './vaultI18n';

export type VlcPlayableItem = DriveVaultItem & { directStreamUrl?: string };

const SPEED_OPTIONS = [1, 1.25, 1.5, 2] as const;

export interface VlcPlayerDeckProps {
  item: VlcPlayableItem;
  playlist: VlcPlayableItem[];
  t: VaultStrings;
  streamUrl: string;
  thumbUrl: string | null;
  onSelectItem: (item: VlcPlayableItem) => void;
  onClose: () => void;
}

export const VlcPlayerDeck: React.FC<VlcPlayerDeckProps> = ({
  item,
  playlist,
  t,
  streamUrl,
  thumbUrl,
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
  const [loopEnabled, setLoopEnabled] = useState(false);
  const [fitMode, setFitMode] = useState<'contain' | 'cover'>('contain');
  const [showPlaylist, setShowPlaylist] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mediaError, setMediaError] = useState(false);
  const [hoverTime, setHoverTime] = useState<{ pct: number; sec: number } | null>(null);

  const currentIdx = playlist.findIndex((p) => p.id === item.id);
  const hasPrev = currentIdx > 0;
  const hasNext = currentIdx >= 0 && currentIdx < playlist.length - 1;

  // Reset per-item playback telemetry cleanly
  useEffect(() => {
    setMediaError(false);
    setCurrentTime(0);
    const ms = Number(item.videoMediaMetadata?.durationMillis || 0);
    setDurationSec(ms > 0 ? ms / 1000 : 0);
    setIsPlaying(false);
  }, [item.id, item.videoMediaMetadata?.durationMillis]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.playbackRate = playbackRate;
  }, [playbackRate, item.id]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.volume = volume;
    vid.muted = muted;
  }, [volume, muted, item.id]);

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
    if (hasPrev) {
      onSelectItem(playlist[currentIdx - 1]);
    }
  }, [hasPrev, playlist, currentIdx, onSelectItem]);

  const playNext = useCallback(() => {
    if (hasNext) {
      onSelectItem(playlist[currentIdx + 1]);
    }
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
    } catch {
      // Ignore unsupported PiP errors
    }
  }, []);

  const stepFrame = useCallback((frames: number) => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.pause();
    vid.currentTime = Math.max(0, vid.currentTime + frames / 30);
    setCurrentTime(vid.currentTime);
  }, []);

  // VLC keyboard shortcuts when focus is outside form inputs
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
        setLoopEnabled((v) => !v);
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

  const progressPct =
    durationSec > 0 ? Math.min(100, Math.max(0, (currentTime / durationSec) * 100)) : 0;

  return (
    <section
      ref={stageRef}
      aria-label={t.vlcStageTitle}
      className="border border-white/[0.14] bg-[#0B0B0F] flex flex-col"
    >
      {/* VLC Title Bar */}
      <div className="px-3.5 py-2 border-b border-white/[0.08] bg-[#111115] flex items-center justify-between gap-3">
        <div className="min-w-0 flex items-center gap-2.5">
          <span className="text-[11px] font-mono font-semibold text-rose-400 shrink-0">
            {t.vlcStageTitle}
          </span>
          <span className="text-zinc-600" aria-hidden="true">
            ·
          </span>
          <span className="text-xs font-medium text-white truncate">{item.name}</span>
          {currentIdx >= 0 && (
            <span className="text-[11px] font-mono text-zinc-400 tabular-nums shrink-0">
              [{currentIdx + 1}/{playlist.length}]
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowPlaylist((v) => !v)}
            className={`h-7 px-2.5 border text-[11px] font-mono cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              showPlaylist
                ? 'bg-rose-600 border-rose-600 text-white font-semibold'
                : 'bg-[#09090B] border-white/[0.12] text-zinc-300 hover:text-white'
            }`}
          >
            <ListMusic className="w-3.5 h-3.5" />
            <span>{t.playlistBtn}</span>
          </button>

          {item.webViewLink && (
            <a
              href={item.webViewLink}
              target="_blank"
              rel="noopener noreferrer"
              className="h-7 px-2.5 border border-white/[0.12] bg-[#09090B] text-[11px] font-mono text-zinc-300 hover:text-white inline-flex items-center gap-1 whitespace-nowrap shrink-0"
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

      {/* Main Viewport + Optional Playlist Drawer */}
      <div className="flex flex-col lg:flex-row bg-black min-h-0">
        <div className="relative flex-1 aspect-video max-h-[62vh] w-full bg-black flex items-center justify-center overflow-hidden">
          {item.isImage ? (
            <img
              src={streamUrl}
              alt={item.name}
              referrerPolicy="no-referrer"
              className={`w-full h-full ${
                fitMode === 'cover' ? 'object-cover' : 'object-contain'
              } bg-black`}
            />
          ) : (
            <video
              ref={videoRef}
              key={item.id}
              src={streamUrl}
              poster={thumbUrl || undefined}
              preload="metadata"
              playsInline
              loop={loopEnabled}
              onClick={togglePlay}
              onDoubleClick={toggleFullscreen}
              onLoadedMetadata={(e) => {
                setDurationSec(e.currentTarget.duration || durationSec || 0);
                e.currentTarget.playbackRate = playbackRate;
                e.currentTarget.volume = volume;
                e.currentTarget.muted = muted;
              }}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onPlay={() => {
                setIsPlaying(true);
                setMediaError(false);
              }}
              onPause={() => setIsPlaying(false)}
              onEnded={() => {
                setIsPlaying(false);
                if (!loopEnabled && hasNext) playNext();
              }}
              onError={() => setMediaError(true)}
              className={`w-full h-full ${
                fitMode === 'cover' ? 'object-cover' : 'object-contain'
              } bg-black cursor-pointer`}
            />
          )}

          {mediaError && (
            <div className="absolute inset-0 bg-black/85 flex items-center justify-center p-4">
              <div className="max-w-md border border-amber-500/40 bg-[#111115] p-4 text-center space-y-3">
                <p className="text-xs text-amber-200 leading-relaxed">{t.videoPlaybackWarn}</p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {item.webViewLink && (
                    <a
                      href={item.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-8 px-3 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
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

        {/* VLC Playlist Sidebar */}
        {showPlaylist && (
          <aside className="w-full lg:w-72 border-t lg:border-t-0 lg:border-l border-white/[0.08] bg-[#0D0D12] flex flex-col max-h-[62vh]">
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
                      key={entry.id}
                      type="button"
                      onClick={() => onSelectItem(entry)}
                      className={`w-full px-3 py-2 text-left cursor-pointer flex items-center gap-2 transition-colors ${
                        active
                          ? 'bg-rose-600/20 text-white'
                          : 'text-zinc-300 hover:bg-white/[0.04]'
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

      {/* VLC Scrubber & Full Transport Controls */}
      {(item.isVideo || item.isAudio) && (
        <div className="border-t border-white/[0.08] bg-[#0D0D12] px-3.5 py-2.5 space-y-2">
          {/* Interactive VLC Scrubber Bar */}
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
              className="relative flex-1 h-4 flex items-center cursor-pointer group"
            >
              <div className="w-full h-1.5 bg-zinc-800 relative overflow-hidden">
                <div
                  className="h-full bg-rose-600 transition-[width] duration-75"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div
                className="w-3 h-3 bg-white border border-rose-600 absolute top-1/2 -translate-y-1/2 -translate-x-1/2 pointer-events-none"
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

          {/* Transport Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                disabled={!hasPrev}
                onClick={playPrev}
                title={t.prevBtn}
                className="h-8 w-8 border border-white/[0.12] bg-[#111115] disabled:opacity-35 text-zinc-200 hover:text-white cursor-pointer inline-flex items-center justify-center"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => seekBy(-60)}
                className="h-8 px-2 border border-white/[0.12] bg-[#111115] text-[11px] font-mono text-zinc-200 hover:text-white cursor-pointer"
              >
                -60s
              </button>
              <button
                type="button"
                onClick={() => seekBy(-10)}
                className="h-8 px-2 border border-white/[0.12] bg-[#111115] text-[11px] font-mono text-zinc-200 hover:text-white cursor-pointer"
              >
                -10s
              </button>

              <button
                type="button"
                onClick={togglePlay}
                title={isPlaying ? t.pauseBtn : t.playBtn}
                aria-label={isPlaying ? t.pauseBtn : t.playBtn}
                className="h-8 px-3 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? t.pauseBtn : t.playBtn}</span>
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
                className="h-8 px-2 border border-white/[0.12] bg-[#111115] text-[11px] font-mono text-zinc-200 hover:text-white cursor-pointer"
              >
                +10s
              </button>
              <button
                type="button"
                onClick={() => seekBy(60)}
                className="h-8 px-2 border border-white/[0.12] bg-[#111115] text-[11px] font-mono text-zinc-200 hover:text-white cursor-pointer"
              >
                +60s
              </button>

              <button
                type="button"
                disabled={!hasNext}
                onClick={playNext}
                title={t.nextBtn}
                className="h-8 w-8 border border-white/[0.12] bg-[#111115] disabled:opacity-35 text-zinc-200 hover:text-white cursor-pointer inline-flex items-center justify-center"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => stepFrame(-1)}
                title="-1 Frame"
                className="h-8 w-7 border border-white/[0.12] bg-[#111115] text-zinc-400 hover:text-white cursor-pointer inline-flex items-center justify-center"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => stepFrame(1)}
                title="+1 Frame"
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
                  className="w-16 accent-rose-600 cursor-pointer"
                />
              </div>

              {/* Loop */}
              <button
                type="button"
                onClick={() => setLoopEnabled((v) => !v)}
                title={t.loopBtn}
                className={`h-8 px-2 border text-[11px] font-mono cursor-pointer inline-flex items-center gap-1 ${
                  loopEnabled
                    ? 'bg-zinc-100 border-zinc-100 text-zinc-950 font-semibold'
                    : 'bg-[#111115] border-white/[0.12] text-zinc-300 hover:text-white'
                }`}
              >
                <Repeat className="w-3 h-3" />
                <span>{t.loopBtn}</span>
              </button>

              {/* Speed */}
              <div className="flex items-center border border-white/[0.12] bg-[#111115]">
                {SPEED_OPTIONS.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setPlaybackRate(spd)}
                    className={`h-8 px-2 text-[11px] font-mono cursor-pointer ${
                      playbackRate === spd
                        ? 'bg-zinc-100 text-zinc-950 font-semibold'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>

              {/* Fit / Fill */}
              <button
                type="button"
                onClick={() => setFitMode((m) => (m === 'contain' ? 'cover' : 'contain'))}
                className="h-8 px-2 border border-white/[0.12] bg-[#111115] text-[11px] font-mono text-zinc-300 hover:text-white cursor-pointer whitespace-nowrap"
              >
                {fitMode === 'contain' ? t.fitContain : t.fitCover}
              </button>

              {/* PiP */}
              <button
                type="button"
                onClick={togglePip}
                title={t.pipBtn}
                className="h-8 w-8 border border-white/[0.12] bg-[#111115] text-zinc-300 hover:text-white cursor-pointer inline-flex items-center justify-center"
              >
                <PictureInPicture2 className="w-3.5 h-3.5" />
              </button>

              {/* Fullscreen */}
              <button
                type="button"
                onClick={toggleFullscreen}
                title={t.fullscreenBtn}
                className="h-8 w-8 border border-white/[0.12] bg-[#111115] text-zinc-300 hover:text-white cursor-pointer inline-flex items-center justify-center"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          <div className="text-[10px] font-mono text-zinc-500 truncate">{t.shortcutsHint}</div>
        </div>
      )}
    </section>
  );
};
