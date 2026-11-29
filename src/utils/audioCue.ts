/**
 * Zero-dependency Web Audio API tone generator for interval & plyometric timers.
 * Works 100% offline with zero external audio assets.
 */

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {
      // ignore autoplay restriction until user gesture
    });
  }
  return sharedCtx;
}

function playTone(
  frequency: number,
  durationSec: number,
  volume = 0.16,
  delaySec = 0,
  type: OscillatorType = 'sine'
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const startTime = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(frequency, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.02);
  } catch {
    // Ignore audio context edge errors
  }
}

export const audioCue = {
  /** Short soft countdown tick (3, 2, 1) */
  tick(): void {
    playTone(620, 0.08, 0.11, 0, 'sine');
  },
  /** Crisp high tone when a WORK interval starts */
  workStart(): void {
    playTone(880, 0.14, 0.18, 0, 'triangle');
    playTone(1174.66, 0.18, 0.16, 0.12, 'triangle');
  },
  /** Lower calming double-beep when REST starts */
  restStart(): void {
    playTone(523.25, 0.13, 0.14, 0, 'sine');
    playTone(392.0, 0.18, 0.13, 0.13, 'sine');
  },
  /** Clean 3-note triad on routine completion */
  complete(): void {
    playTone(587.33, 0.15, 0.15, 0, 'triangle');
    playTone(880.0, 0.15, 0.15, 0.14, 'triangle');
    playTone(1174.66, 0.32, 0.17, 0.28, 'triangle');
  },
};
