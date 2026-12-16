import fs from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { blocksSwipe, neighbourTab, swipeStep, type GestureNode } from '@/ui/swipeTabs';
import { TABS } from '@/features/home/Shell';
import { characterTint, glowBackground } from '@/core/glow';
import { PARTICLES, resolveBackdrop } from '@/core/backdrop';
import { SCENES } from '@/services/ambient';
import { FOCUS_MS, MAX_ROLL_MS, QUICK_ROLL_MS, SETTLE_MS, SIM_SPEED } from '@/features/dice3d/timing';
import { CHANGELOG } from '@/core/changelog';

const node = (tagName: string, extra: Partial<GestureNode> & { role?: string } = {}): GestureNode => ({ tagName, scrollWidth: 300, clientWidth: 300, parentElement: null, getAttribute: (n) => (n === 'role' ? (extra.role ?? null) : null), ...extra });
const overflow = (value: string) => () => value;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('swipe entre pestañas', () => {
  it('solo un gesto horizontal claro cambia de pestaña', () => {
    expect([swipeStep(-80, 10), swipeStep(80, -10), swipeStep(-56, 0)]).toEqual([1, -1, 1]);
    expect([swipeStep(-55, 0), swipeStep(-80, 60), swipeStep(10, 200)]).toEqual([0, 0, 0]);
  });
  it('respeta los extremos de la lista', () => {
    expect(neighbourTab(TABS, 'Jugar', -1)).toBe('Jugar');
    expect(neighbourTab(TABS, 'Jugar', 1)).toBe('Historias');
    expect(neighbourTab(TABS, TABS.at(-1)!, 1)).toBe(TABS.at(-1));
  });
  it('ignora canvas, campos, modales y filas con scroll horizontal; no el texto truncado', () => {
    for (const tag of ['CANVAS', 'INPUT', 'TEXTAREA']) expect(blocksSwipe(node(tag), overflow('visible'))).toBe(true);
    expect(blocksSwipe(node('SPAN', { parentElement: node('DIV', { role: 'dialog' }) }), overflow('visible'))).toBe(true);
    const row = node('DIV', { scrollWidth: 800 });
    expect(blocksSwipe(node('BUTTON', { parentElement: row }), overflow('auto'))).toBe(true);
    expect(blocksSwipe(node('P', { scrollWidth: 800 }), overflow('hidden'))).toBe(false);
    expect(blocksSwipe(node('DIV'), overflow('auto'))).toBe(false);
  });
});

describe('luz del personaje y efecto de fondo', () => {
  it('el tono del personaje es estable y se combina con el acento del mundo', () => {
    const ch = { id: 'x', name: 'Elara' };
    expect(characterTint(ch)).toBe(characterTint({ ...ch }));
    expect(characterTint({ ...ch, portraitKey: 'arq:sombra' })).toBe('170 100 230');
    const css = glowBackground('1 2 3', { ...ch, portraitKey: 'arq:erudito' });
    expect(css).toContain('rgb(1 2 3 / 0.32)');
    expect(css).toContain('rgb(110 130 240 / 0.34)');
  });
  const base = { playing: false, scene: 0, reducedMotion: false };
  it('automático: manda el ambiente que suena y, si no, el mundo', () => {
    expect(resolveBackdrop({ ...base, playing: true, scene: 5, settingId: 'sci-fi' })).toBe('nieve');
    expect(resolveBackdrop({ ...base, settingId: 'cyberpunk' })).toBe('lluvia');
    expect(resolveBackdrop(base)).toBe('farolillos');
  });
  it('preferencia del usuario y movimiento reducido', () => {
    expect(resolveBackdrop({ ...base, pref: 'off' })).toBe('ninguno');
    expect(resolveBackdrop({ ...base, pref: 'nieve', playing: true })).toBe('nieve');
    expect(resolveBackdrop({ ...base, reducedMotion: true })).toBe('ninguno');
    expect(resolveBackdrop({ ...base, pref: 'lluvia', reducedMotion: true })).toBe('lluvia');
    for (const n of Object.values(PARTICLES)) expect(n >= 14 && n <= 26).toBe(true);
  });
});

describe('ambientes', () => {
  it('diez ambientes con nombres únicos en castellano, seis de ellos nuevos', () => {
    expect(new Set(SCENES).size).toBe(SCENES.length);
    expect(SCENES).toHaveLength(10);
    for (const n of ['Lluvia neón', 'Tormenta de nieve', 'Alta mar', 'Cripta y campanas', 'Deriva orbital']) expect(SCENES).toContain(n);
  });
  it('todos arrancan y paran sin errores ni temporizadores colgados', async () => {
    vi.useFakeTimers();
    const param = () => ({ value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() });
    const audioNode = () => ({ type: '', loop: false, buffer: null, frequency: param(), Q: param(), gain: param(), detune: param(), start: vi.fn(), stop: vi.fn(), disconnect: vi.fn(), connect: (to: unknown) => to });
    vi.stubGlobal('AudioContext', class {
      state = 'running';
      currentTime = 0;
      sampleRate = 100;
      destination = {};
      createBuffer = (_c: number, length: number) => ({ getChannelData: () => new Float32Array(length) });
      createBufferSource = audioNode;
      createBiquadFilter = audioNode;
      createGain = audioNode;
      createOscillator = audioNode;
      resume = async () => undefined;
      suspend = async () => undefined;
    });
    const audio = await import('@/services/ambient');
    for (let i = 0; i < audio.SCENES.length; i++) {
      audio.playAmbient(i);
      expect(audio.ambientState()).toEqual({ playing: true, scene: i });
      vi.advanceTimersByTime(10_000);
      audio.stopAmbient();
      expect(vi.getTimerCount()).toBe(0);
    }
    vi.useRealTimers();
  });
});

describe('dados más ágiles', () => {
  it('la física va un 25-40 % más rápida y los tiempos muertos bajan al menos un 25 %', () => {
    expect(SIM_SPEED).toBeGreaterThanOrEqual(1.25);
    expect(SIM_SPEED).toBeLessThanOrEqual(1.4);
    expect(SETTLE_MS).toBeLessThanOrEqual(450 * 0.75);
    expect(FOCUS_MS).toBeLessThanOrEqual(650 * 0.75);
    expect(QUICK_ROLL_MS).toBeLessThanOrEqual(650 * 0.75);
    expect(MAX_ROLL_MS).toBeLessThanOrEqual(5000);
    expect(FOCUS_MS).toBeGreaterThanOrEqual(350); // el giro se sigue viendo
  });
});

describe('estilo y versión', () => {
  it('chips y tarjetas son rectángulos redondeados y la cabecera lleva el logo', () => {
    const css = fs.readFileSync('src/index.css', 'utf8');
    expect(css).toContain('.chip { @apply rounded-xl ');
    expect(css).toContain('.card { @apply rounded-2xl ');
    expect(fs.readFileSync('src/features/home/Shell.tsx', 'utf8')).toContain('./favicon.svg');
  });
  it('0.6.5', () => expect(CHANGELOG.some((c) => c.version === '0.6.5')).toBe(true));
});
