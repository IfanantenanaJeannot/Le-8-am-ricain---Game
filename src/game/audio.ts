export type SoundKind = 'card' | 'draw' | 'special' | 'carte' | 'penalty' | 'victory';

let audioCtx: AudioContext | null = null;
let unlocked = false;

if (typeof window !== 'undefined') {
  const unlock = () => {
    unlocked = true;
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined' || !unlocked) return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(
  ctx: AudioContext,
  freq: number,
  duration: number,
  startOffset = 0,
  type: OscillatorType = 'triangle',
  gainPeak = 0.08,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
  gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffset);
  gain.gain.exponentialRampToValueAtTime(gainPeak, ctx.currentTime + startOffset + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startOffset + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffset);
  osc.stop(ctx.currentTime + startOffset + duration + 0.02);
}

export function playSound(kind: SoundKind, muted: boolean): void {
  if (muted) return;
  const ctx = getCtx();
  if (!ctx) return;

  switch (kind) {
    case 'card':
      tone(ctx, 260 + Math.random() * 40, 0.07, 0, 'sine', 0.07);
      tone(ctx, 180, 0.05, 0.02, 'triangle', 0.04);
      break;
    case 'draw':
      tone(ctx, 320, 0.06, 0, 'triangle', 0.05);
      tone(ctx, 410, 0.07, 0.04, 'sine', 0.05);
      break;
    case 'special':
      tone(ctx, 440, 0.12, 0, 'triangle', 0.08);
      tone(ctx, 554, 0.12, 0.06, 'triangle', 0.08);
      tone(ctx, 659, 0.18, 0.12, 'sine', 0.09);
      break;
    case 'carte':
      tone(ctx, 523, 0.1, 0, 'triangle', 0.09);
      tone(ctx, 784, 0.22, 0.09, 'sine', 0.11);
      break;
    case 'penalty':
      tone(ctx, 220, 0.16, 0, 'sawtooth', 0.06);
      tone(ctx, 165, 0.22, 0.1, 'sawtooth', 0.06);
      break;
    case 'victory':
      tone(ctx, 523.25, 0.16, 0, 'triangle', 0.09);
      tone(ctx, 659.25, 0.16, 0.11, 'triangle', 0.09);
      tone(ctx, 783.99, 0.18, 0.22, 'triangle', 0.1);
      tone(ctx, 1046.5, 0.42, 0.34, 'sine', 0.12);
      break;
  }
}
