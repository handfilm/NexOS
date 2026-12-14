import { useCallback, useEffect, useRef, useState } from 'react';
import { auth } from '../lib/firebase';

export interface LiveVoiceTranscriptEntry {
  id: string;
  speaker: 'user' | 'assistant' | 'tool';
  text: string;
  timestamp: string;
}

export interface LiveVoiceToolAction {
  name: string;
  args: Record<string, unknown>;
  result: Record<string, unknown>;
}

export interface LiveVoiceOptions {
  mode?: 'copilot' | 'translate';
  targetLang?: 'en' | 'bn';
  surface?: 'storefront' | 'admin';
  voiceName?: string;
  catalogItems?: Array<Record<string, unknown>>;
  onToolAction?: (action: LiveVoiceToolAction) => void;
}

function pcmFloat32ToBase64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64PcmToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 0x8000;
  }
  return float32;
}

export function useLiveVoiceSession(options: LiveVoiceOptions = {}) {
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<LiveVoiceTranscriptEntry[]>([]);
  const [cameraStreaming, setCameraStreaming] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const camTimerRef = useRef<number | null>(null);
  const nextPlaybackTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const onToolActionRef = useRef(options.onToolAction);
  onToolActionRef.current = options.onToolAction;

  const stopPlaybackQueue = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // ignore already-stopped nodes
      }
    }
    activeSourcesRef.current.clear();
    if (outputCtxRef.current) {
      nextPlaybackTimeRef.current = outputCtxRef.current.currentTime;
    } else {
      nextPlaybackTimeRef.current = 0;
    }
  }, []);

  const scheduleAudioChunk = useCallback((base64Audio: string) => {
    const ctx = outputCtxRef.current;
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const samples = base64PcmToFloat32(base64Audio);
    const buffer = ctx.createBuffer(1, samples.length, 24000);
    buffer.getChannelData(0).set(samples);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);

    const startTime = Math.max(ctx.currentTime + 0.015, nextPlaybackTimeRef.current);
    nextPlaybackTimeRef.current = startTime + buffer.duration;
    activeSourcesRef.current.add(src);
    src.onended = () => {
      activeSourcesRef.current.delete(src);
    };
    src.start(startTime);
  }, []);

  const appendTranscript = useCallback((speaker: 'user' | 'assistant' | 'tool', text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setTranscripts((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.speaker === speaker && Date.now() - Date.parse(last.timestamp) < 4000) {
        const merged = [...prev];
        merged[merged.length - 1] = {
          ...last,
          text: `${last.text} ${clean}`.trim(),
          timestamp: new Date().toISOString(),
        };
        return merged.slice(-24);
      }
      return [
        ...prev.slice(-23),
        {
          id: `vt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          speaker,
          text: clean,
          timestamp: new Date().toISOString(),
        },
      ];
    });
  }, []);

  const stopCameraStream = useCallback(() => {
    if (camTimerRef.current !== null) {
      window.clearInterval(camTimerRef.current);
      camTimerRef.current = null;
    }
    if (camStreamRef.current) {
      camStreamRef.current.getTracks().forEach((t) => t.stop());
      camStreamRef.current = null;
    }
    setCameraStreaming(false);
  }, []);

  const stop = useCallback(() => {
    stopCameraStream();
    stopPlaybackQueue();
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (inputCtxRef.current) {
      void inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      void outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    setStatus('idle');
  }, [stopCameraStream, stopPlaybackQueue]);

  const start = useCallback(async () => {
    if (status === 'connecting' || status === 'live') return;
    setStatus('connecting');
    setError(null);

    try {
      const token = auth?.currentUser ? await auth.currentUser.getIdToken().catch(() => '') : '';
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const qs = new URLSearchParams({
        mode: options.mode || 'copilot',
        targetLang: options.targetLang || 'bn',
        surface: options.surface || 'storefront',
        voiceName: options.voiceName || 'Zephyr',
      });
      if (token) qs.set('token', token);

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;
      nextPlaybackTimeRef.current = outputCtx.currentTime;

      const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = micStream;

      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/live-voice?${qs.toString()}`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (options.catalogItems && options.catalogItems.length > 0) {
          ws.send(JSON.stringify({ type: 'catalog_context', items: options.catalogItems.slice(0, 50) }));
        }
        const source = inputCtx.createMediaStreamSource(micStream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;
        processor.onaudioprocess = (ev) => {
          const activeWs = wsRef.current;
          if (!activeWs || activeWs.readyState !== WebSocket.OPEN) return;
          const base64 = pcmFloat32ToBase64(ev.inputBuffer.getChannelData(0));
          activeWs.send(JSON.stringify({ type: 'audio', data: base64 }));
        };
        source.connect(processor);
        processor.connect(inputCtx.destination);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as Record<string, any>;
          if (msg['type'] === 'ready') {
            setStatus('live');
          } else if (msg['type'] === 'audio' && typeof msg['data'] === 'string') {
            scheduleAudioChunk(msg['data']);
          } else if (msg['type'] === 'input_transcript' && typeof msg['text'] === 'string') {
            appendTranscript('user', msg['text']);
          } else if (msg['type'] === 'output_transcript' && typeof msg['text'] === 'string') {
            appendTranscript('assistant', msg['text']);
          } else if (msg['type'] === 'text' && typeof msg['text'] === 'string') {
            appendTranscript('assistant', msg['text']);
          } else if (msg['type'] === 'interrupted') {
            stopPlaybackQueue();
          } else if (msg['type'] === 'tool_result') {
            const action: LiveVoiceToolAction = {
              name: String(msg['name'] || ''),
              args: (msg['args'] || {}) as Record<string, unknown>,
              result: (msg['result'] || {}) as Record<string, unknown>,
            };
            appendTranscript('tool', `Tool: ${action.name}`);
            onToolActionRef.current?.(action);
          } else if (msg['type'] === 'error') {
            setError(String(msg['error'] || 'Voice stream failed'));
            setStatus('error');
          }
        } catch {
          // ignore invalid message
        }
      };

      ws.onerror = () => {
        setError('WebSocket connection interrupted.');
        setStatus('error');
      };

      ws.onclose = () => {
        setStatus((prev) => (prev === 'error' ? 'error' : 'idle'));
      };
    } catch (err) {
      stop();
      setError(err instanceof Error ? err.message : 'Microphone permission or voice connection failed.');
      setStatus('error');
    }
  }, [appendTranscript, options.catalogItems, options.mode, options.surface, options.targetLang, options.voiceName, scheduleAudioChunk, status, stop, stopPlaybackQueue]);

  const sendTextTurn = useCallback((text: string) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || !text.trim()) return;
    appendTranscript('user', text.trim());
    ws.send(JSON.stringify({ type: 'text', text: text.trim() }));
  }, [appendTranscript]);

  const startCameraFrames = useCallback(
    async (videoEl?: HTMLVideoElement | null) => {
      if (cameraStreaming) {
        stopCameraStream();
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) return;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        camStreamRef.current = stream;
        if (videoEl) {
          videoEl.srcObject = stream;
          await videoEl.play().catch(() => {});
        }
        const captureVideo = videoEl || document.createElement('video');
        if (!videoEl) {
          captureVideo.srcObject = stream;
          captureVideo.muted = true;
          await captureVideo.play().catch(() => {});
        }
        const canvas = document.createElement('canvas');
        canvas.width = 480;
        canvas.height = 360;
        const ctx = canvas.getContext('2d');
        setCameraStreaming(true);

        camTimerRef.current = window.setInterval(() => {
          const ws = wsRef.current;
          if (!ws || ws.readyState !== WebSocket.OPEN || !ctx) return;
          if (captureVideo.readyState < 2) return;
          ctx.drawImage(captureVideo, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
          const b64 = dataUrl.split(',')[1];
          if (b64) {
            ws.send(JSON.stringify({ type: 'video', data: b64 }));
          }
        }, 1000); // Strictly <= 1 FPS per Live API rule
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Camera stream failed');
      }
    },
    [cameraStreaming, stopCameraStream]
  );

  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  return {
    status,
    error,
    transcripts,
    cameraStreaming,
    start,
    stop,
    sendTextTurn,
    startCameraFrames,
    stopCameraStream,
  };
}

export interface SyncHubOperator {
  uid: string;
  email: string;
  displayName: string;
  activeSurface: string;
  connectedAt: string;
  locks: string[];
}

export interface SyncHubDelta {
  id: string;
  tenantId: string;
  entityType: string;
  entityId: string;
  operation: string;
  sourceTier: string;
  payload?: Record<string, unknown>;
  actorEmail?: string;
  timestamp: string;
}

export function useRealtimeSyncHub(tenantId = 'hh-flagship', surface = 'admin', enabled = true) {
  const [connected, setConnected] = useState(false);
  const [operators, setOperators] = useState<SyncHubOperator[]>([]);
  const [locks, setLocks] = useState<Array<{ resourceKey: string; holderEmail: string; lockedAt: string }>>([]);
  const [deltas, setDeltas] = useState<SyncHubDelta[]>([]);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let reconnectTimer: number | null = null;

    const connect = async () => {
      if (cancelled || !auth?.currentUser) return;
      try {
        const token = await auth.currentUser.getIdToken();
        if (cancelled) return;
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const ws = new WebSocket(`${protocol}//${window.location.host}/ws/sync-hub`);
        wsRef.current = ws;

        ws.onopen = () => {
          ws.send(
            JSON.stringify({
              type: 'auth',
              token,
              tenantId,
              surface,
              displayName: auth?.currentUser?.displayName || auth?.currentUser?.email || 'Operator',
            })
          );
        };

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data) as Record<string, any>;
            if (msg['type'] === 'sync:init') {
              setConnected(true);
              if (Array.isArray(msg['recentDeltas'])) {
                setDeltas(msg['recentDeltas'] as SyncHubDelta[]);
              }
            } else if (msg['type'] === 'presence:update') {
              setOperators(Array.isArray(msg['operators']) ? msg['operators'] : []);
              setLocks(Array.isArray(msg['locks']) ? msg['locks'] : []);
            } else if (msg['type'] === 'delta' && msg['delta']) {
              const incoming = msg['delta'] as SyncHubDelta;
              setDeltas((prev) => {
                if (prev.some((d) => d.id === incoming.id)) return prev;
                return [incoming, ...prev].slice(0, 50);
              });
            }
          } catch {
            // ignore
          }
        };

        ws.onclose = () => {
          setConnected(false);
          if (!cancelled) {
            reconnectTimer = window.setTimeout(() => {
              void connect();
            }, 4000);
          }
        };
      } catch {
        setConnected(false);
      }
    };

    void connect();

    return () => {
      cancelled = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      try {
        wsRef.current?.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    };
  }, [enabled, surface, tenantId]);

  const claimLock = useCallback((resourceKey: string) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'lock:claim', resourceKey }));
    }
  }, []);

  const releaseLock = useCallback((resourceKey: string) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'lock:release', resourceKey }));
    }
  }, []);

  return { connected, operators, locks, deltas, claimLock, releaseLock };
}
