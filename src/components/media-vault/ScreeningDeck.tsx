import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  CloudLightning,
  Film,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  Send,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  DriveVaultItem,
  HandfilmMarker,
  R2ManifestRecord,
} from '../../types/mediaVault';
import { createMediaStreamTicket } from '../../services/mediaVaultApi';
import { formatBytesCompact, formatTimecode } from '../../utils/subdomainRouter';

interface ScreeningDeckProps {
  selectedItem: DriveVaultItem | null;
  r2Manifest?: R2ManifestRecord | null;
  promoting: boolean;
  inPointSec: number;
  outPointSec: number;
  markers: HandfilmMarker[];
  onChangeRange: (inSec: number, outSec: number) => void;
  onAddMarker: (marker: HandfilmMarker) => void;
  onRemoveMarker: (markerId: string) => void;
  onPromoteToR2: (item: DriveVaultItem) => void;
  onOpenBridge: (durationSec: number, streamUrl: string) => void;
  onBrowseVault?: () => void;
}

export const ScreeningDeck: React.FC<ScreeningDeckProps> = ({
  selectedItem,
  r2Manifest,
  promoting,
  inPointSec,
  outPointSec,
  markers,
  onChangeRange,
  onAddMarker,
  onRemoveMarker,
  onPromoteToR2,
  onOpenBridge,
  onBrowseVault,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [streamUrl, setStreamUrl] = useState<string>('');
  const [ticketLoading, setTicketLoading] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [loopSelection, setLoopSelection] = useState(false);
  const [markerLabel, setMarkerLabel] = useState('');

  useEffect(() => {
    let active = true;
    if (!selectedItem) {
      setStreamUrl('');
      setStreamError(null);
      return;
    }

    setTicketLoading(true);
    setStreamError(null);
    setCurrentTime(0);
    setIsPlaying(false);

    const metaDuration = selectedItem.videoMediaMetadata?.durationMillis
      ? Number(selectedItem.videoMediaMetadata.durationMillis) / 1000
      : 0;
    if (metaDuration > 0) {
      setDuration(metaDuration);
      if (outPointSec <= 0) {
        onChangeRange(0, metaDuration);
      }
    }

    createMediaStreamTicket(selectedItem.id, r2Manifest?.r2Key)
      .then((res) => {
        if (!active) return;
        setStreamUrl(res.streamUrl);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setStreamError(err instanceof Error ? err.message : 'Unable to prepare range stream.');
      })
      .finally(() => {
        if (active) setTicketLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedItem?.id, r2Manifest?.r2Key]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.playbackRate = playbackRate;
  }, [playbackRate]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (!selectedItem || !videoRef.current) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'i' || e.key === 'I') {
        e.preventDefault();
        const t = videoRef.current.currentTime;
        onChangeRange(t, Math.max(t + 0.5, outPointSec || duration || t + 1));
      } else if (e.key === 'o' || e.key === 'O') {
        e.preventDefault();
        const t = videoRef.current.currentTime;
        onChangeRange(Math.min(inPointSec, t), t);
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        handleLogMarker();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const togglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  };

  const seekTo = (sec: number) => {
    const vid = videoRef.current;
    if (!vid) return;
    const clamped = Math.max(0, Math.min(sec, duration || vid.duration || sec));
    vid.currentTime = clamped;
    setCurrentTime(clamped);
  };

  const handleLogMarker = () => {
    const t = videoRef.current ? videoRef.current.currentTime : currentTime;
    const label = markerLabel.trim() || `Cue ${markers.length + 1}`;
    onAddMarker({
      id: `mk-${Date.now().toString(36)}`,
      timeSec: Number(t.toFixed(2)),
      label,
    });
    setMarkerLabel('');
  };

  if (!selectedItem) {
    return (
      <div className="border border-white/[0.1] bg-[#111115] p-8 flex flex-col items-start justify-between gap-5 min-h-[420px]">
        <div className="space-y-2 max-w-lg">
          <div className="text-xs font-mono text-zinc-400">
            stream.xvideos.handsandhead.com · Hybrid 206 Range Deck
          </div>
          <h2 className="font-display text-2xl font-bold text-white">
            Select a Video Master to Stream
          </h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Pick any MP4, MOV, or WebM master from the 5 TB Drive Explorer to start instant byte-range playback, mark IN/OUT clip boundaries, and dispatch cuts to HANDFILM.
          </p>
        </div>
        {onBrowseVault && (
          <button
            type="button"
            onClick={onBrowseVault}
            className="px-4 py-2.5 text-xs font-semibold bg-zinc-100 text-zinc-950 hover:bg-white cursor-pointer"
          >
            Open 5 TB Drive Explorer
          </button>
        )}
      </div>
    );
  }

  const effectiveDuration = duration || outPointSec || 1;
  const inPct = Math.min(100, Math.max(0, (inPointSec / effectiveDuration) * 100));
  const outPct = Math.min(100, Math.max(inPct, ((outPointSec || effectiveDuration) / effectiveDuration) * 100));
  const playPct = Math.min(100, Math.max(0, (currentTime / effectiveDuration) * 100));

  return (
    <div className="border border-white/[0.1] bg-[#111115] flex flex-col">
      {/* Deck Header */}
      <div className="p-4 border-b border-white/[0.09] bg-[#0D0D12] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
            <Film className="w-3.5 h-3.5 text-rose-500 shrink-0" />
            <span>{r2Manifest ? 'Origin: xvideos-r2 Hot Cache' : 'Origin: Drive 206 Range Proxy'}</span>
            <span>·</span>
            <span className="tabular-nums">{formatBytesCompact(selectedItem.size)}</span>
            {selectedItem.videoMediaMetadata?.width && selectedItem.videoMediaMetadata?.height && (
              <>
                <span>·</span>
                <span className="tabular-nums">
                  {selectedItem.videoMediaMetadata.width}×{selectedItem.videoMediaMetadata.height}
                </span>
              </>
            )}
          </div>
          <h2 className="font-display text-xl font-bold text-white truncate">
            {selectedItem.name}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onPromoteToR2(selectedItem)}
            disabled={promoting}
            className="px-3.5 py-2 text-xs font-mono text-zinc-100 bg-[#09090B] border border-white/[0.14] hover:border-amber-400/60 disabled:opacity-50 cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <CloudLightning className="w-3.5 h-3.5 text-amber-400" />
            <span>
              {promoting
                ? 'Promoting to R2…'
                : r2Manifest
                  ? 'Re-Sync xvideos-r2'
                  : 'Promote to xvideos-r2'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenBridge(effectiveDuration, r2Manifest?.r2Url || streamUrl)}
            className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send to HANDFILM</span>
          </button>
        </div>
      </div>

      {/* Video Viewport */}
      <div className="relative bg-black aspect-video w-full border-b border-white/[0.09] flex items-center justify-center overflow-hidden">
        {ticketLoading && (
          <div className="text-xs font-mono text-zinc-400">
            Issuing scoped 206 Range stream ticket…
          </div>
        )}
        {streamError && !ticketLoading && (
          <div className="p-4 max-w-md text-center space-y-2">
            <div className="text-xs font-mono text-rose-400">{streamError}</div>
          </div>
        )}
        {streamUrl && !ticketLoading && (
          <video
            ref={videoRef}
            src={streamUrl}
            controls
            muted={muted}
            playsInline
            {...({
              'webkit-playsinline': 'true',
              'x5-playsinline': 'true',
            } as React.VideoHTMLAttributes<HTMLVideoElement>)}
            preload="metadata"
            onLoadedMetadata={(e) => {
              const d = e.currentTarget.duration;
              if (Number.isFinite(d) && d > 0) {
                setDuration(d);
                if (outPointSec <= 0 || outPointSec > d) {
                  onChangeRange(Math.min(inPointSec, d), d);
                }
              }
            }}
            onTimeUpdate={(e) => {
              const t = e.currentTarget.currentTime;
              setCurrentTime(t);
              if (loopSelection && outPointSec > inPointSec && t >= outPointSec) {
                e.currentTarget.currentTime = inPointSec;
              }
            }}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onError={() =>
              setStreamError(
                'Browser could not decode this container directly or stream ticket expired. Try promoting to xvideos-r2 or verify Drive permissions.'
              )
            }
            className="w-full h-full object-contain cursor-pointer"
          />
        )}
      </div>

      {/* Scrubber & Trim Range Bar */}
      <div className="p-4 bg-[#0B0B0F] border-b border-white/[0.09] space-y-3">
        <div className="flex items-center justify-between text-xs font-mono tabular-nums">
          <span className="text-white">{formatTimecode(currentTime)}</span>
          <span className="text-zinc-400">
            IN {formatTimecode(inPointSec)} · OUT {formatTimecode(outPointSec || effectiveDuration)} · CUT {formatTimecode(Math.max(0, (outPointSec || effectiveDuration) - inPointSec))}
          </span>
          <span className="text-zinc-500">{formatTimecode(effectiveDuration)}</span>
        </div>

        {/* Interactive Scrubber Track */}
        <div
          className="relative h-8 bg-[#09090B] border border-white/[0.12] cursor-pointer select-none"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            seekTo(ratio * effectiveDuration);
          }}
        >
          {/* Selected IN-OUT Zone */}
          <div
            className="absolute top-0 bottom-0 bg-rose-600/25 border-x border-rose-500/80"
            style={{ left: `${inPct}%`, width: `${Math.max(0.5, outPct - inPct)}%` }}
          />
          {/* Cue Marker Ticks */}
          {markers.map((mk) => {
            const left = Math.min(100, Math.max(0, (mk.timeSec / effectiveDuration) * 100));
            return (
              <div
                key={mk.id}
                title={`${mk.label} (${formatTimecode(mk.timeSec)})`}
                style={{ left: `${left}%` }}
                className="absolute top-0 bottom-0 w-0.5 bg-amber-400 z-10"
              />
            );
          })}
          {/* Playhead */}
          <div
            style={{ left: `${playPct}%` }}
            className="absolute top-0 bottom-0 w-0.5 bg-white z-20"
          />
        </div>

        {/* Transport & Trim Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={togglePlay}
              className="px-3.5 py-2 bg-zinc-100 text-zinc-950 hover:bg-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              onClick={() => seekTo(currentTime - 5)}
              title="Back 5 seconds"
              className="px-2.5 py-2 bg-[#16161D] border border-white/[0.1] text-zinc-200 hover:border-white/[0.25] text-xs font-mono cursor-pointer inline-flex items-center gap-1"
            >
              <SkipBack className="w-3.5 h-3.5" />
              <span>-5s</span>
            </button>
            <button
              type="button"
              onClick={() => seekTo(currentTime + 5)}
              title="Forward 5 seconds"
              className="px-2.5 py-2 bg-[#16161D] border border-white/[0.1] text-zinc-200 hover:border-white/[0.25] text-xs font-mono cursor-pointer inline-flex items-center gap-1"
            >
              <span>+5s</span>
              <SkipForward className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Unmute' : 'Mute'}
              className="p-2 bg-[#16161D] border border-white/[0.1] text-zinc-200 hover:border-white/[0.25] cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            <select
              value={playbackRate}
              onChange={(e) => setPlaybackRate(Number(e.target.value))}
              aria-label="Playback speed"
              className="h-8 px-2 bg-[#16161D] border border-white/[0.1] text-xs font-mono text-zinc-200"
            >
              <option value={0.5}>0.5x</option>
              <option value={1}>1.0x</option>
              <option value={1.5}>1.5x</option>
              <option value={2}>2.0x</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChangeRange(currentTime, Math.max(currentTime + 0.5, outPointSec || effectiveDuration))}
              className="px-2.5 py-2 bg-[#16161D] border border-white/[0.1] hover:border-rose-500/60 text-xs font-mono text-zinc-200 cursor-pointer inline-flex items-center gap-1"
            >
              <Scissors className="w-3 h-3 text-rose-400" />
              <span>Set In [I]</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeRange(Math.min(inPointSec, currentTime), currentTime)}
              className="px-2.5 py-2 bg-[#16161D] border border-white/[0.1] hover:border-rose-500/60 text-xs font-mono text-zinc-200 cursor-pointer inline-flex items-center gap-1"
            >
              <Scissors className="w-3 h-3 text-rose-400" />
              <span>Set Out [O]</span>
            </button>
            <button
              type="button"
              onClick={() => setLoopSelection((v) => !v)}
              className={`px-2.5 py-2 border text-xs font-mono cursor-pointer ${
                loopSelection
                  ? 'bg-rose-600/20 border-rose-500/50 text-rose-200'
                  : 'bg-[#16161D] border-white/[0.1] text-zinc-300'
              }`}
            >
              Loop Cut
            </button>
            <button
              type="button"
              onClick={() => onChangeRange(0, effectiveDuration)}
              title="Reset trim range"
              className="p-2 bg-[#16161D] border border-white/[0.1] text-zinc-400 hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Cue Markers Bar */}
      <div className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-mono text-zinc-400">
            Cue Markers ({markers.length}) · Press M at any frame to pin a marker
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleLogMarker();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={markerLabel}
              onChange={(e) => setMarkerLabel(e.target.value)}
              placeholder="Marker label (e.g. Hero Stitch Hook)…"
              className="h-8 w-56 px-2.5 bg-[#09090B] border border-white/[0.1] text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              className="h-8 px-3 bg-[#16161D] border border-white/[0.12] hover:border-amber-400/60 text-xs font-mono text-zinc-200 cursor-pointer inline-flex items-center gap-1.5"
            >
              <BookmarkPlus className="w-3.5 h-3.5 text-amber-400" />
              <span>Pin Cue</span>
            </button>
          </form>
        </div>

        {markers.length > 0 && (
          <div className="divide-y divide-white/[0.06] border border-white/[0.08] bg-[#09090B]">
            {markers.map((mk) => (
              <div
                key={mk.id}
                className="flex items-center justify-between gap-3 px-3 py-2 text-xs hover:bg-white/[0.03]"
              >
                <button
                  type="button"
                  onClick={() => seekTo(mk.timeSec)}
                  className="flex items-center gap-3 text-left cursor-pointer min-w-0 flex-1"
                >
                  <span className="font-mono text-amber-400 tabular-nums shrink-0">
                    {formatTimecode(mk.timeSec)}
                  </span>
                  <span className="text-zinc-200 truncate">{mk.label}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveMarker(mk.id)}
                  aria-label="Remove cue marker"
                  className="text-zinc-500 hover:text-rose-400 cursor-pointer p-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
