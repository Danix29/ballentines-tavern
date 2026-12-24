/** Efectos puntuales sintetizados: sin archivos ni descargas. */
export const SFX = ['Trueno', 'Campana', 'Portazo', 'Espada', 'Latido', 'Aullido'] as const;
export type Sfx = (typeof SFX)[number];
let ctx: AudioContext | null = null;
let sleep: ReturnType<typeof setTimeout> | undefined;

function hiss(c: AudioContext, seconds: number, type: BiquadFilterType, freq: number, level: number, at = 0) {
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = c.createBufferSource(); const f = c.createBiquadFilter(); const g = c.createGain();
  s.buffer = buf; f.type = type; f.frequency.value = freq; g.gain.value = level;
  s.connect(f).connect(g).connect(c.destination); s.start(c.currentTime + at);
}
function tone(c: AudioContext, from: number, to: number, seconds: number, level: number, at = 0, type: OscillatorType = 'sine') {
  const o = c.createOscillator(); const g = c.createGain(); const t = c.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + seconds);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(level, t + Math.min(0.03, seconds / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + seconds + 0.05);
}
const PLAY: Record<Sfx, (c: AudioContext) => void> = {
  Trueno: (c) => { hiss(c, 0.4, 'lowpass', 900, 0.7); hiss(c, 3, 'lowpass', 160, 1.4, 0.15); },
  Campana: (c) => { for (const [f, l] of [[392, 0.2], [784, 0.09], [1097, 0.05]] as const) tone(c, f, f * 0.998, 3.5, l); },
  Portazo: (c) => { hiss(c, 0.35, 'lowpass', 320, 1.5); tone(c, 90, 38, 0.3, 0.5); },
  Espada: (c) => { hiss(c, 0.12, 'highpass', 3500, 0.4); tone(c, 2600, 2350, 0.9, 0.08, 0.02, 'triangle'); tone(c, 3900, 3700, 0.6, 0.05, 0.02); },
  Latido: (c) => { for (const t of [0, 0.28, 1, 1.28, 2, 2.28]) tone(c, 62, 40, 0.2, 0.6, t); },
  Aullido: (c) => { tone(c, 320, 640, 0.7, 0.14); tone(c, 640, 380, 1.6, 0.14, 0.65); },
};

export const isSfx = (s: unknown): s is Sfx => SFX.includes(s as Sfx);
export function playSfx(name: Sfx): void {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    PLAY[name](ctx);
    clearTimeout(sleep);
    sleep = setTimeout(() => void ctx?.suspend(), 5000); // sin sonido, el hilo de audio duerme
  } catch {
    /* audio no disponible */
  }
}
