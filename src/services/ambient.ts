/** Paisajes sonoros sintetizados con Web Audio (sin archivos). El orden lo usa también core/backdrop. */
export const SCENES = ['Lluvia en la taberna', 'Chimenea', 'Bosque nocturno', 'Tensión', 'Lluvia neón', 'Tormenta de nieve', 'Alta mar', 'Cripta y campanas', 'Deriva orbital', 'Yermo de sal'] as const;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let nodes: AudioNode[] = [];
let timers: ReturnType<typeof setInterval>[] = [];
let current = -1;
/** Capas que suenan: volumen propio de cada ambiente. */
let layers = new Map<number, GainNode>();
let mix: Record<number, number> = {};
const TENSION_SCENE = 3;
let tension: GainNode | null = null;
let tensionLevel = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
export const subscribeAmbient = (fn: () => void) => (listeners.add(fn), () => void listeners.delete(fn));
export const ambientState = () => ({ playing: current >= 0, scene: Math.max(0, lastScene) });
let lastScene = 0;
export const ambientMix = (): Readonly<Record<number, number>> => mix;

const noise = new Map<string, AudioBuffer>();
function noiseBuffer(c: AudioContext, kind: 'white' | 'brown'): AudioBuffer {
  const cached = noise.get(kind);
  if (cached) return cached;
  const buf = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'white') d[i] = w;
    else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
  }
  noise.set(kind, buf);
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

/** Ruido en bucle filtrado, con vaivén opcional de volumen (viento, oleaje). */
function bed(c: AudioContext, out: GainNode, kind: 'white' | 'brown', type: BiquadFilterType, freq: number, gain: number, swell?: { rate: number; depth: number }, q = 0.7) {
  const f = add(c.createBiquadFilter()); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = add(c.createGain()); g.gain.value = gain;
  if (swell) {
    const lfo = add(c.createOscillator()); lfo.frequency.value = swell.rate;
    const depth = add(c.createGain()); depth.gain.value = swell.depth;
    lfo.connect(depth).connect(g.gain); lfo.start();
  }
  loop(c, kind).connect(f); f.connect(g).connect(out);
}

/** Nota con caída suave (campanas, pitidos lejanos). */
function chime(out: GainNode, freq: number, level: number, seconds: number, type: OscillatorType = 'sine') {
  if (!ctx || ctx.state !== 'running') return;
  const o = ctx.createOscillator(); const e = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  e.gain.setValueAtTime(level, ctx.currentTime); e.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
  o.connect(e).connect(out); o.start(); o.stop(ctx.currentTime + seconds + 0.05);
}

const every = (ms: number, fn: () => void) => void timers.push(setInterval(fn, ms));

function drone(c: AudioContext, out: GainNode, freqs: number[], level: number) {
  for (const freq of freqs) {
    const o = add(c.createOscillator()); o.frequency.value = freq;
    const g = add(c.createGain()); g.gain.value = level;
    o.connect(g).connect(out); o.start();
  }
}

function buildExtra(c: AudioContext, out: GainNode, scene: number) {
  if (scene === 4) { // lluvia neón: lluvia fina + zumbido eléctrico
    bed(c, out, 'white', 'highpass', 2200, 0.22);
    drone(c, out, [50, 100.4], 0.035);
    every(2600, () => Math.random() < 0.5 && chime(out, 900 + Math.random() * 900, 0.012, 0.18, 'square'));
  } else if (scene === 5) { // tormenta de nieve: ventisca
    bed(c, out, 'white', 'bandpass', 650, 0.3, { rate: 0.11, depth: 0.22 }, 1.4);
    bed(c, out, 'brown', 'lowpass', 260, 0.7, { rate: 0.07, depth: 0.3 });
  } else if (scene === 6) { // alta mar: oleaje
    bed(c, out, 'brown', 'lowpass', 420, 0.75, { rate: 0.12, depth: 0.55 });
    bed(c, out, 'white', 'bandpass', 1500, 0.07, { rate: 0.12, depth: 0.06 });
  } else if (scene === 7) { // cripta: goteo, eco grave y campanas
    drone(c, out, [65.4, 98], 0.05);
    every(9000, () => { chime(out, 392, 0.09, 4); chime(out, 587.3, 0.04, 3); });
    every(1900, () => Math.random() < 0.4 && chime(out, 1400 + Math.random() * 500, 0.02, 0.25));
  } else if (scene === 8) { // deriva orbital: casco y pitidos
    drone(c, out, [41.2, 61.9, 82.9], 0.07);
    bed(c, out, 'brown', 'lowpass', 160, 0.5);
    every(5200, () => chime(out, 1046.5, 0.025, 0.5));
  } else { // yermo de sal: viento seco
    bed(c, out, 'brown', 'bandpass', 500, 0.9, { rate: 0.09, depth: 0.5 }, 0.9);
  }
}

function build(c: AudioContext, out: GainNode, scene: number) {
  if (scene >= 4) return buildExtra(c, out, scene);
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
  layers = new Map();
  tension = null;
  master?.disconnect(); master = null;
  current = -1;
  void ctx?.suspend(); // sin sonido no hay motivo para mantener activo el hilo de audio
  emit();
}

const wrapScene = (i: number) => ((i % SCENES.length) + SCENES.length) % SCENES.length;

function addLayer(c: AudioContext, out: GainNode, scene: number, level: number): GainNode {
  const g = add(c.createGain());
  g.gain.value = level;
  g.connect(out);
  build(c, g, scene);
  return g;
}

/** Arranca una mezcla: volumen 0..1 por ambiente. La capa más alta da nombre a la escena. */
function start(levels: Record<number, number>, volume: number): void {
  stopAmbient();
  const on = Object.entries(levels).map(([k, v]) => [Number(k), v] as const).filter(([, v]) => v > 0);
  mix = Object.fromEntries(on);
  if (!on.length) return emit();
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    master = ctx.createGain();
    master.gain.value = volume * 0.5;
    master.connect(ctx.destination);
    for (const [scene, level] of on) layers.set(scene, addLayer(ctx, master, scene, level));
    current = lastScene = on.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    applyTension();
  } catch {
    current = -1;
  }
  emit();
}

export const playAmbient = (scene: number, volume = 0.5): void => start({ [wrapScene(scene)]: 1 }, volume);

/** Cambia una capa sin cortar las demás; a cero, desaparece y deja de consumir. */
export function setAmbientLayer(scene: number, level: number): void {
  const next = { ...(current >= 0 ? mix : {}), [scene]: Math.max(0, Math.min(1, level)) };
  const live = layers.get(scene);
  if (live && level > 0) {
    live.gain.value = next[scene]!;
    mix = next;
    return emit();
  }
  if (ctx && master && level > 0) {
    layers.set(scene, addLayer(ctx, master, scene, next[scene]!));
    mix = next;
    return emit();
  }
  start(next, 0.5);
}

function applyTension(): void {
  if (!ctx || !master || mix[TENSION_SCENE]) return;
  if (tension) tension.gain.value = tensionLevel;
  else if (tensionLevel > 0) tension = addLayer(ctx, master, TENSION_SCENE, tensionLevel);
}
/** Capa de tensión que sigue a la partida; solo si ya hay ambiente sonando. */
export function setTension(level: number): void {
  if (level === tensionLevel) return;
  tensionLevel = level;
  applyTension();
}
/** El mundo abierto propone su ambiente: solo cambia la selección si no hay nada sonando. */
export function suggestAmbient(scene: number): void {
  if (current >= 0 || scene === lastScene || scene < 0 || scene >= SCENES.length) return;
  lastScene = scene;
  emit();
}
export const toggleAmbient = () => (current >= 0 ? stopAmbient() : Object.keys(mix).length > 1 ? start(mix, 0.5) : playAmbient(lastScene));
export const stepAmbient = (dir: 1 | -1) => {
  lastScene = (lastScene + dir + SCENES.length) % SCENES.length;
  if (current >= 0) playAmbient(lastScene);
  else emit();
};
