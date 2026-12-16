/** Paisajes sonoros sintetizados con Web Audio (sin archivos): lluvia, chimenea, bosque nocturno y tensión. */
export const SCENES = ['Lluvia en la taberna', 'Chimenea', 'Bosque nocturno', 'Tensión'] as const;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let nodes: AudioNode[] = [];
let timers: ReturnType<typeof setInterval>[] = [];
let current = -1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
export const subscribeAmbient = (fn: () => void) => (listeners.add(fn), () => void listeners.delete(fn));
export const ambientState = () => ({ playing: current >= 0, scene: Math.max(0, lastScene) });
let lastScene = 0;

function noiseBuffer(c: AudioContext, kind: 'white' | 'brown'): AudioBuffer {
  const buf = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'white') d[i] = w;
    else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
  }
  return buf;
}
function loop(c: AudioContext, kind: 'white' | 'brown'): AudioBufferSourceNode {
  const s = c.createBufferSource();
  s.buffer = noiseBuffer(c, kind);
  s.loop = true;
  s.start();
  nodes.push(s);
  return s;
}
const add = <T extends AudioNode>(n: T): T => (nodes.push(n), n);

function build(c: AudioContext, out: GainNode, scene: number) {
  if (scene === 0) { // lluvia
    const f = add(c.createBiquadFilter()); f.type = 'highpass'; f.frequency.value = 900;
    const g = add(c.createGain()); g.gain.value = 0.35;
    loop(c, 'white').connect(f); f.connect(g).connect(out);
  } else if (scene === 1) { // chimenea: ruido marrón + chasquidos
    const f = add(c.createBiquadFilter()); f.type = 'lowpass'; f.frequency.value = 500;
    const g = add(c.createGain()); g.gain.value = 0.9;
    loop(c, 'brown').connect(f); f.connect(g).connect(out);
    timers.push(setInterval(() => {
      if (!ctx || ctx.state !== 'running') return;
      if (Math.random() > 0.6) return;
      const o = ctx.createOscillator(); const e = ctx.createGain();
      o.type = 'square'; o.frequency.value = 800 + Math.random() * 1800;
      e.gain.setValueAtTime(0.04, ctx.currentTime); e.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.04);
      o.connect(e).connect(out); o.start(); o.stop(ctx.currentTime + 0.05);
    }, 220));
  } else if (scene === 2) { // bosque nocturno: viento grave + grillos
    const f = add(c.createBiquadFilter()); f.type = 'bandpass'; f.frequency.value = 350; f.Q.value = 0.6;
    const g = add(c.createGain()); g.gain.value = 0.5;
    loop(c, 'brown').connect(f); f.connect(g).connect(out);
    timers.push(setInterval(() => {
      if (!ctx || ctx.state !== 'running') return;
      for (let i = 0; i < 3; i++) {
        const o = ctx.createOscillator(); const e = ctx.createGain();
        o.frequency.value = 4300 + Math.random() * 300;
        const t = ctx.currentTime + i * 0.09;
        e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(0.012, t + 0.02); e.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
        o.connect(e).connect(out); o.start(t); o.stop(t + 0.08);
      }
    }, 1700));
  } else { // tensión: zumbido grave desafinado
    for (const [freq, det] of [[55, 0], [55.7, 0], [82.4, 4]] as const) {
      const o = add(c.createOscillator()); o.type = 'sawtooth'; o.frequency.value = freq; o.detune.value = det;
      const f = add(c.createBiquadFilter()); f.type = 'lowpass'; f.frequency.value = 220;
      const g = add(c.createGain()); g.gain.value = 0.12;
      const lfo = add(c.createOscillator()); lfo.frequency.value = 0.15; const lg = add(c.createGain()); lg.gain.value = 0.08;
      lfo.connect(lg).connect(g.gain); lfo.start();
      o.connect(f).connect(g).connect(out); o.start();
    }
  }
}

// En segundo plano el audio se suspende (ahorra batería y evita acumular sonidos); al volver se reanuda.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.visibilityState === 'hidden') void ctx.suspend();
    else if (current >= 0) void ctx.resume();
  });
}

export function stopAmbient(): void {
  timers.forEach(clearInterval); timers = [];
  nodes.forEach((n) => { try { (n as AudioScheduledSourceNode).stop?.(); } catch { /* ya detenido */ } n.disconnect(); });
  nodes = [];
  master?.disconnect(); master = null;
  current = -1;
  emit();
}

export function playAmbient(scene: number, volume = 0.5): void {
  stopAmbient();
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    master = ctx.createGain();
    master.gain.value = volume * 0.5;
    master.connect(ctx.destination);
    build(ctx, master, ((scene % SCENES.length) + SCENES.length) % SCENES.length);
    current = lastScene = ((scene % SCENES.length) + SCENES.length) % SCENES.length;
  } catch {
    current = -1;
  }
  emit();
}
export const toggleAmbient = () => (current >= 0 ? stopAmbient() : playAmbient(lastScene));
export const stepAmbient = (dir: 1 | -1) => {
  lastScene = (lastScene + dir + SCENES.length) % SCENES.length;
  if (current >= 0) playAmbient(lastScene);
  else emit();
};
