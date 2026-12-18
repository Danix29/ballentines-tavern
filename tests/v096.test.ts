import fs from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHANGELOG } from '@/core/changelog';
import { DEFAULT_PROJECTION_SCALE, PROJECTION_SCALES, narrationSize, normalizeScale, optionSize, stepScale } from '@/core/projectionScale';
import { useSettings } from '@/store/settings';
import { nativeChunks, piperChunks, splitSpeech } from '@/services/tts/text';
import { beginFollow, endFollow, trackAudio, trackTimed, useFollow, webFollower } from '@/services/tts/follow';
import { countWords, estimateDuration, needsScroll, pauseWeight, schedule, tokenize, wordAtChar, wordAtTime, wordsOf } from '@/services/tts/wordSync';

const read = (p: string) => fs.readFileSync(p, 'utf8');
const TEXT = '«¡Acércate al fuego, viajero!» —dijo el posadero—. La noche es larga; el gran-duque no vendrá.\n\nNadie se mueve: ni el niño, ni la niña... Ya son las 12.30.';

describe('wordSync: tokenización', () => {
  it('conserva el texto original exacto (acentos, puntuación y saltos)', () => {
    const tokens = tokenize(TEXT);
    expect(tokens.map((t) => t.text).join('')).toBe(TEXT);
    expect(tokens.every((t) => TEXT.slice(t.start, t.end) === t.text)).toBe(true);
  });
  it('numera solo las palabras y mantiene unidas las compuestas', () => {
    const words = tokenize('Acércate al gran-duque, ¡ya!').filter((t) => t.word >= 0).map((t) => t.text);
    expect(words).toEqual(['Acércate', 'al', 'gran-duque', 'ya']);
    expect(tokenize('a  b\nc').map((t) => t.word)).toEqual([0, -1, 1, -1, 2]);
  });
  it('texto vacío o sin palabras', () => {
    expect(tokenize('')).toEqual([]);
    expect(countWords('... —')).toBe(0);
  });
  it('los fragmentos que reciben los motores suman las mismas palabras que el original', () => {
    const total = countWords(TEXT);
    const sum = (parts: string[]) => parts.reduce((n, p) => n + countWords(p), 0);
    expect(sum(piperChunks(TEXT))).toBe(total);
    expect(sum(nativeChunks(TEXT))).toBe(total);
    expect(sum(splitSpeech(TEXT).map((p) => p.text))).toBe(total);
  });
});

describe('wordSync: cronograma y búsqueda', () => {
  it('es determinista, creciente y empieza en 0', () => {
    const a = schedule(TEXT, 20);
    expect(schedule(TEXT, 20)).toEqual(a);
    expect(a[0]).toBe(0);
    expect(a.every((v, i) => i === 0 || v >= a[i - 1]!)).toBe(true);
    expect(a[a.length - 1]!).toBeLessThan(20);
  });
  it('reparte la duración con pausas en la puntuación', () => {
    const [x, y, z] = schedule('uno, dos tres', 10) as [number, number, number];
    // tras "uno," hay pausa: "dos" llega más tarde que sin coma
    const plain = schedule('uno dos tres', 10);
    expect(y).toBeGreaterThan(plain[1]!);
    expect(x).toBe(0);
    expect(z).toBeGreaterThan(y);
    expect(pauseWeight('. ')).toBeGreaterThan(pauseWeight(', '));
    expect(pauseWeight('\n\n')).toBeGreaterThan(pauseWeight(' '));
  });
  it('sin duración o sin palabras devuelve ceros', () => {
    expect(schedule('hola mundo', 0)).toEqual([0, 0]);
    expect(schedule('', 5)).toEqual([]);
  });
  it('la duración estimada baja al subir la velocidad', () => {
    expect(estimateDuration(TEXT, 1.2)).toBeLessThan(estimateDuration(TEXT, 0.8));
  });
  it('wordAtTime: búsqueda binaria por tiempo', () => {
    const starts = [0, 0.5, 1.2, 2, 3.4];
    expect(wordAtTime(starts, -1)).toBe(-1);
    expect(wordAtTime(starts, 0)).toBe(0);
    expect(wordAtTime(starts, 1.19)).toBe(1);
    expect(wordAtTime(starts, 1.2)).toBe(2);
    expect(wordAtTime(starts, 99)).toBe(4);
    expect(wordAtTime([], 5)).toBe(-1);
    const big = Array.from({ length: 200_000 }, (_, i) => i * 0.1);
    expect(wordAtTime(big, 12_345.67)).toBe(123_456);
  });
  it('wordAtChar: palabra de un charIndex de onboundary', () => {
    const words = wordsOf(tokenize('Hola, mundo cruel'));
    expect(wordAtChar(words, 0)).toBe(0);
    expect(wordAtChar(words, 3)).toBe(0);
    expect(wordAtChar(words, 4)).toBe(1); // la coma salta a la siguiente
    expect(wordAtChar(words, 6)).toBe(1);
    expect(wordAtChar(words, 12)).toBe(2);
    expect(wordAtChar(words, 999)).toBe(2);
    expect(wordAtChar([], 3)).toBe(-1);
  });
  it('needsScroll solo salta cuando la palabra sale de la banda central', () => {
    expect(needsScroll(400, 430, 0, 1000)).toBe(false);
    expect(needsScroll(100, 130, 0, 1000)).toBe(true);
    expect(needsScroll(900, 930, 0, 1000)).toBe(true);
  });
});

describe('ajustes: seguimiento y escala de proyección', () => {
  it('valores por defecto seguros', () => {
    const s = useSettings.getState();
    expect(s.ttsFollow ?? false).toBe(false);
    expect(normalizeScale(s.projectionScale)).toBe(DEFAULT_PROJECTION_SCALE);
    expect(DEFAULT_PROJECTION_SCALE).toBe('grande');
  });
  it('valores corruptos o de instalaciones previas vuelven a Grande', () => {
    for (const v of [undefined, null, '', 'gigante', 3]) expect(normalizeScale(v)).toBe('grande');
    expect(PROJECTION_SCALES).toEqual(['estandar', 'grande', 'muy-grande', 'enorme']);
  });
  it('A- y A+ recorren los cuatro niveles sin salirse', () => {
    expect(stepScale('grande', 1)).toBe('muy-grande');
    expect(stepScale('enorme', 1)).toBe('enorme');
    expect(stepScale('estandar', -1)).toBe('estandar');
    expect(stepScale('muy-grande', -1)).toBe('grande');
  });
  it('cada nivel es una escala fluida y crece de verdad', () => {
    const px = (v: string) => Number(/clamp\(([\d.]+)rem/.exec(v)![1]);
    const sizes = PROJECTION_SCALES.map((s) => narrationSize(s));
    sizes.forEach((v) => expect(v).toMatch(/^clamp\(.+vw.+\)$/));
    expect(sizes.map(px)).toEqual([...sizes.map(px)].sort((a, b) => a - b));
    expect(px(narrationSize('grande'))).toBeGreaterThan(px('clamp(1.2rem, 2.4vw, 2.6rem)'));
    expect(optionSize('enorme')).not.toBe(optionSize('estandar'));
  });
  it('se persisten en el almacén y se recuperan tras recargar', async () => {
    useSettings.getState().set({ ttsFollow: true, projectionScale: 'enorme' });
    const { kv } = await import('@/services/storage/prefs');
    expect(JSON.parse(kv.getItem('bt.settings')!)).toMatchObject({ ttsFollow: true, projectionScale: 'enorme' });
    useSettings.getState().set({ ttsFollow: false, projectionScale: 'grande' });
  });
  it('instalaciones previas (sin los campos nuevos) arrancan con los valores por defecto', async () => {
    vi.resetModules();
    const { kv } = await import('@/services/storage/prefs');
    kv.setItem('bt.settings', JSON.stringify({ nickname: 'Dani', fontSize: 20 }));
    const fresh = (await import('@/store/settings')).useSettings.getState();
    expect(fresh).toMatchObject({ nickname: 'Dani', fontSize: 20, ttsFollow: false, projectionScale: 'grande' });
  });
  it('una escala guardada no válida se corrige al cargar', async () => {
    vi.resetModules();
    const { kv } = await import('@/services/storage/prefs');
    kv.setItem('bt.settings', JSON.stringify({ projectionScale: 'gigante', ttsFollow: true }));
    const fresh = (await import('@/store/settings')).useSettings.getState();
    expect(fresh).toMatchObject({ projectionScale: 'grande', ttsFollow: true });
    expect(JSON.parse(kv.getItem('bt.settings')!).projectionScale).toBe('grande');
  });
});

describe('seguimiento: limpieza del resaltado', () => {
  let frames: Map<number, () => void>;
  let next: number;
  let now: number;
  beforeEach(() => {
    frames = new Map();
    next = 0;
    now = 0;
    vi.stubGlobal('requestAnimationFrame', (cb: () => void) => { frames.set(++next, cb); return next; });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => { frames.delete(id); });
    useSettings.getState().set({ ttsFollow: true });
  });
  afterEach(() => {
    endFollow();
    useSettings.getState().set({ ttsFollow: false });
    vi.unstubAllGlobals();
  });
  const step = () => { const [id, cb] = [...frames.entries()][0] ?? []; if (id !== undefined) { frames.delete(id); cb!(); } };

  it('el estimador avanza con el reloj y endFollow lo deja todo limpio', () => {
    beginFollow('m1', 'uno dos tres cuatro');
    expect(useFollow.getState()).toMatchObject({ id: 'm1', word: -1, total: 4 });
    trackTimed('uno dos tres cuatro', 0, 4, () => now);
    step();
    expect(useFollow.getState().word).toBe(0);
    now = 3500;
    step();
    expect(useFollow.getState().word).toBeGreaterThanOrEqual(2);
    endFollow();
    expect(useFollow.getState()).toMatchObject({ id: null, word: -1, total: 0 });
    expect(frames.size).toBe(0);
  });
  it('con audio real sigue su currentTime y su duración', () => {
    beginFollow('m2', 'a b c d');
    const audio = { currentTime: 0, duration: 4 };
    trackAudio(audio, 'a b c d', 0);
    step();
    expect(useFollow.getState().word).toBe(0);
    audio.currentTime = 3.9;
    step();
    expect(useFollow.getState().word).toBe(3);
  });
  it('un fragmento nuevo cancela el reloj anterior (un solo bucle activo)', () => {
    beginFollow('m3', 'a b');
    trackTimed('a b', 0, 1, () => now);
    trackTimed('a b', 0, 1, () => now);
    expect(frames.size).toBe(1);
  });
  it('si el ajuste está apagado no se marca nada', () => {
    useSettings.getState().set({ ttsFollow: false });
    beginFollow('m4', 'a b c');
    trackTimed('a b c', 0, 3, () => 5000);
    step();
    expect(useFollow.getState().word).toBe(-1);
  });
  it('voz del sistema: onboundary manda sobre el estimador y respeta el desplazamiento de cada tramo', () => {
    beginFollow('m5', 'Hola amigo. Buenas noches a todos');
    const f = webFollower(['Hola amigo.', 'Buenas noches a todos'], 1);
    f.start(0);
    expect(frames.size).toBe(1); // sin boundary: estimador activo
    f.boundary(0, 5);
    expect(useFollow.getState().word).toBe(1);
    expect(frames.size).toBe(0); // con boundary el estimador se apaga
    f.start(1);
    expect(useFollow.getState().word).toBe(2);
    f.boundary(1, 8);
    expect(useFollow.getState().word).toBe(3);
  });
  it('nunca pasa del total de palabras', () => {
    beginFollow('m6', 'a b');
    const f = webFollower(['a b'], 1, 0);
    f.boundary(0, 500);
    expect(useFollow.getState().word).toBe(1);
  });
  it('stopSpeaking limpia el resaltado', async () => {
    vi.resetModules();
    const follow = await import('@/services/tts/follow');
    const tts = await import('@/services/tts');
    follow.beginFollow('m7', 'a b c');
    follow.useFollow.setState({ word: 1 });
    tts.stopSpeaking();
    expect(follow.useFollow.getState()).toMatchObject({ id: null, word: -1 });
  });
});

describe('estructura', () => {
  it('el resaltado se pinta solo en el bloque narrado, sin re-renderizar el resto', () => {
    const src = read('src/ui/FollowText.tsx');
    expect(src).toContain('useFollow((s) => s.id === id)');
    expect(src).toContain('classList');
    expect(src).toContain('removeEventListener');
    expect(src).toContain("'wheel'");
    expect(src).toContain('touchmove');
  });
  it('la barra de proyección ofrece A-, A+ y el seguimiento', () => {
    const src = read('src/features/presentation/PresentationScreen.tsx');
    expect(src).toContain('A-');
    expect(src).toContain('A+');
    expect(src).toContain('Seguir texto');
    expect(read('src/features/settings/NarratorVoice.tsx')).toContain('Seguir texto al narrar');
  });
  it('los tres motores informan al seguimiento', () => {
    expect(read('src/services/tts/geminiTts.ts')).toContain('trackAudio');
    expect(read('src/services/tts/piperTts.ts')).toContain('trackAudio');
    const device = read('src/services/tts/nativeTts.ts');
    expect(device).toContain('onboundary');
    expect(device).toContain('trackTimed');
  });
  it('contenedores por dispositivo', () => {
    const css = read('src/index.css');
    expect(css).toMatch(/\.page[^{]*\{[^}]*max-width: 28rem/);
    expect(css).toContain('min-width: 768px');
    expect(css).toContain('min-width: 1200px');
    expect(css).toMatch(/\.cards-grid[^}]*repeat\(3/s);
    for (const f of ['StoriesTab', 'PlayTab', 'WorldsTab'].map((n) => (n === 'StoriesTab' ? 'stories' : 'home') + '/' + n)) expect(read(`src/features/${f}.tsx`)).toMatch(/className="page"/);
    expect(read('src/features/settings/SettingsScreen.tsx')).toContain('wide');
  });
  it('registra la versión 0.9.6', () => {
    expect(CHANGELOG[0]!.version).toBe('0.9.6');
    expect(JSON.parse(read('package.json')).version).toBe('0.9.6');
  });
});
