import React, { useEffect, useRef, useState } from 'react';

interface LiveLoopVideoLayerProps {
  posterUrl: string;
  alt: string;
  accentHex?: string;
  className?: string;
  opacityClassName?: string;
}

const synthesizedVideoCache = new Map<string, string>();
const inFlightSynthesis = new Map<string, Promise<string | null>>();

let synthesisQueue: Promise<void> = Promise.resolve();

function enqueueSynthesis(task: () => Promise<void>): void {
  synthesisQueue = synthesisQueue.then(task).catch(() => {});
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function getSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4',
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

function createLoopingVideoFromPoster(
  posterUrl: string,
  accentHex: string
): Promise<string | null> {
  const cacheKey = `${posterUrl}::${accentHex}`;
  const cached = synthesizedVideoCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);

  const pending = inFlightSynthesis.get(cacheKey);
  if (pending) return pending;

  const promise = new Promise<string | null>((resolve) => {
    if (
      typeof document === 'undefined' ||
      typeof MediaRecorder === 'undefined' ||
      !HTMLCanvasElement.prototype.captureStream
    ) {
      resolve(null);
      return;
    }

    const mimeType = getSupportedMimeType();
    if (!mimeType) {
      resolve(null);
      return;
    }

    enqueueSynthesis(
      () =>
        new Promise<void>((releaseQueue) => {
          let settled = false;
          const finish = (val: string | null) => {
            if (settled) return;
            settled = true;
            if (val) synthesizedVideoCache.set(cacheKey, val);
            resolve(val);
            releaseQueue();
          };

          loadImage(posterUrl)
            .then((img) => {
              const width = 320;
              const height = 400;
              const canvas = document.createElement('canvas');
              canvas.width = width;
              canvas.height = height;
              const ctx = canvas.getContext('2d');
              if (!ctx) {
                finish(null);
                return;
              }

              const stream = canvas.captureStream(18);
              let recorder: MediaRecorder;
              try {
                recorder = new MediaRecorder(stream, {
                  mimeType,
                  videoBitsPerSecond: 380_000,
                });
              } catch {
                finish(null);
                return;
              }

              const chunks: BlobPart[] = [];
              recorder.ondataavailable = (e) => {
                if (e.data && e.data.size > 0) chunks.push(e.data);
              };
              recorder.onstop = () => {
                stream.getTracks().forEach((t) => t.stop());
                if (chunks.length === 0) {
                  finish(null);
                  return;
                }
                const blob = new Blob(chunks, { type: mimeType });
                const blobUrl = URL.createObjectURL(blob);
                finish(blobUrl);
              };
              recorder.onerror = () => finish(null);

              const imgAspect = img.width / Math.max(1, img.height);
              const canvasAspect = width / height;

              const drawFrame = (progress: number) => {
                const wave = Math.sin(progress * Math.PI * 2);
                const zoom = 1.08 + 0.06 * (0.5 - 0.5 * Math.cos(progress * Math.PI * 2));
                const panX = wave * 8;
                const panY = Math.cos(progress * Math.PI * 2) * 6;

                ctx.fillStyle = '#07070c';
                ctx.fillRect(0, 0, width, height);

                let drawW = width * zoom;
                let drawH = height * zoom;
                if (imgAspect > canvasAspect) {
                  drawH = height * zoom;
                  drawW = drawH * imgAspect;
                } else {
                  drawW = width * zoom;
                  drawH = drawW / imgAspect;
                }

                const dx = (width - drawW) / 2 + panX;
                const dy = (height - drawH) / 2 + panY;

                ctx.save();
                ctx.globalAlpha = 0.92;
                ctx.drawImage(img, dx, dy, drawW, drawH);
                ctx.restore();

                // Subtle atelier vignette & live accent telemetry glint
                const grad = ctx.createLinearGradient(0, 0, 0, height);
                grad.addColorStop(0, 'rgba(9, 9, 16, 0.28)');
                grad.addColorStop(0.55, 'rgba(9, 9, 16, 0.14)');
                grad.addColorStop(1, 'rgba(9, 9, 16, 0.88)');
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, width, height);

                const scanY = ((progress * 1.4) % 1) * height;
                ctx.fillStyle = accentHex;
                ctx.globalAlpha = 0.16;
                ctx.fillRect(0, scanY, width, 2);
                ctx.globalAlpha = 1;
              };

              const durationMs = 1500;
              const startTs = performance.now();
              drawFrame(0);
              recorder.start();

              const step = (now: number) => {
                const elapsed = now - startTs;
                const progress = Math.min(1, elapsed / durationMs);
                drawFrame(progress);
                if (elapsed < durationMs) {
                  requestAnimationFrame(step);
                } else {
                  try {
                    recorder.stop();
                  } catch {
                    finish(null);
                  }
                }
              };

              requestAnimationFrame(step);
            })
            .catch(() => finish(null));
        })
    );
  });

  inFlightSynthesis.set(cacheKey, promise);
  return promise;
}

export const LiveLoopVideoLayer: React.FC<LiveLoopVideoLayerProps> = ({
  posterUrl,
  alt,
  accentHex = '#e11d48',
  className = '',
  opacityClassName = 'opacity-80 group-hover:opacity-100',
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoSrc, setVideoSrc] = useState<string | null>(() => {
    return synthesizedVideoCache.get(`${posterUrl}::${accentHex}`) || null;
  });

  useEffect(() => {
    let active = true;
    const cached = synthesizedVideoCache.get(`${posterUrl}::${accentHex}`);
    if (cached) {
      setVideoSrc(cached);
      return;
    }

    createLoopingVideoFromPoster(posterUrl, accentHex).then((url) => {
      if (active && url) {
        setVideoSrc(url);
      }
    });

    return () => {
      active = false;
    };
  }, [posterUrl, accentHex]);

  useEffect(() => {
    if (videoSrc && videoRef.current) {
      videoRef.current.muted = true;
      videoRef.current.play().catch(() => {});
    }
  }, [videoSrc]);

  return (
    <div className={`relative w-full h-full overflow-hidden bg-black ${className}`}>
      {/* Fallback live photo layer behind video so frame is never blank */}
      <img
        src={posterUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        className={`w-full h-full object-cover hh-ken-burns transition-all duration-300 group-hover:scale-105 ${opacityClassName}`}
      />
      {/* Real HTML5 looping video playback layer */}
      <video
        ref={videoRef}
        src={videoSrc || undefined}
        poster={posterUrl}
        autoPlay
        muted
        loop
        playsInline
        aria-label={alt}
        className={`absolute inset-0 w-full h-full object-cover transition-all duration-300 group-hover:scale-105 pointer-events-none ${
          videoSrc ? opacityClassName : 'opacity-0'
        }`}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#090910] via-[#090910]/25 to-transparent pointer-events-none" />
    </div>
  );
};
