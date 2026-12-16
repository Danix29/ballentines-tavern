import { useSettings } from '@/store/settings';

let ctx: AudioContext | null = null;

/** Efectos sutiles sintetizados (sin assets): desactivados por defecto. */
export function beep(kind: 'dice' | 'crit' | 'fumble' | 'turn'): void {
  if (!useSettings.getState().sound) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const f = { dice: 220, crit: 880, fumble: 110, turn: 520 }[kind];
    o.frequency.value = f;
    o.type = kind === 'fumble' ? 'sawtooth' : 'sine';
    g.gain.setValueAtTime(0.06, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.26);
  } catch {
    /* audio no disponible */
  }
}
