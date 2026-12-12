/**
 * Web Audio API Dopamine Order & Webhook Ring Synthesizer
 * Zero external audio assets required; plays crisp dual-harmonic chimes
 * on new orders, webhook arrivals, and swipe-to-dispatch actions.
 */

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function playOrderDopamineRing(kind: 'order' | 'webhook' | 'dispatch' = 'order'): {
  played: boolean;
  latencyMs: number;
} {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(kind === 'webhook' ? [28, 25, 45] : [35, 25, 65]);
    } catch {
      // Ignore vibration permission block
    }
  }

  const ctx = getAudioContext();
  if (!ctx) return { played: false, latencyMs: 0 };

  const start = ctx.currentTime;
  const notes =
    kind === 'dispatch'
      ? [659.25, 880, 1174.66] // E5 -> A5 -> D6 crisp dispatch chord
      : kind === 'webhook'
        ? [783.99, 1046.5, 1318.51] // G5 -> C6 -> E6 instant webhook chime
        : [587.33, 880, 1174.66, 1567.98]; // D5 -> A5 -> D6 -> G6 Shopify-style register chime

  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t0 = start + idx * 0.065;
    const duration = idx === notes.length - 1 ? 0.34 : 0.19;

    osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, t0);

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.14, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  });

  return { played: true, latencyMs: 12 };
}
