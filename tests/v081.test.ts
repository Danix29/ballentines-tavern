import fs from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { fitState, parseProjectedState } from '@/features/presentation/channel';
import { onEscape, typing } from '@/features/presentation/keys';
import { CHANGELOG } from '@/core/changelog';

const state = { kind: 'historia', title: 'T', excerpt: 'E', sceneId: 's:1', options: ['a', 'b'], characters: [] };

describe('parseProjectedState', () => {
  it('acepta un estado válido y descarta campos desconocidos', () => {
    expect(parseProjectedState({ ...state, extra: '<img>' })).toEqual(state);
    expect(parseProjectedState({ ...state, kind: 'ia', characters: ['Ana'] })?.kind).toBe('ia');
  });
  it('recorta los textos demasiado largos', () => {
    const r = parseProjectedState({ ...state, title: 'x'.repeat(500), excerpt: 'y'.repeat(5000), sceneId: 'z'.repeat(500) })!;
    expect([r.title.length, r.excerpt.length, r.sceneId.length]).toEqual([200, 1000, 120]);
  });
  it('devuelve null ante payloads nulos, tipos erróneos o listas malformadas', () => {
    const bad: unknown[] = [null, undefined, 'x', 7, [], { ...state, kind: 'otro' }, { ...state, title: 3 }, { ...state, excerpt: undefined }, { ...state, sceneId: {} },
      { ...state, options: 'a' }, { ...state, options: [1] }, { ...state, options: Array(21).fill('a') }, { ...state, options: ['x'.repeat(301)] }, { ...state, characters: null }, { ...state, characters: [{}] }];
    for (const b of bad) expect(parseProjectedState(b)).toBeNull();
  });
  it('lo que envía la pantalla grande siempre pasa la validación', () => {
    const huge = { ...state, kind: 'ia' as const, options: Array(30).fill('o'.repeat(900)), characters: ['n'.repeat(900)] };
    expect(parseProjectedState(fitState(huge))).not.toBeNull();
  });
  it('el canal valida antes de entregar y el anfitrión limita el identificador del votante', () => {
    const src = fs.readFileSync('src/features/presentation/channel.ts', 'utf8');
    expect(src).toContain('if (state) onState(state);');
    expect(src).toContain('v.voter.length <= 64');
  });
});

describe('atajos', () => {
  it('no actúan al escribir, tampoco en contentEditable', () => {
    expect(typing({ tagName: 'INPUT' })).toBe(true);
    expect(typing({ tagName: 'DIV', isContentEditable: true })).toBe(true);
    expect(typing({ tagName: 'BUTTON', isContentEditable: false })).toBe(false);
    expect(typing(null)).toBe(false);
  });
  it('Esc en pantalla completa solo sale de ella', () => {
    const exit = vi.fn();
    const exitFullscreen = vi.fn(async () => undefined);
    onEscape({ fullscreenElement: {}, exitFullscreen }, exit);
    expect([exitFullscreen.mock.calls.length, exit.mock.calls.length]).toEqual([1, 0]);
    onEscape({ fullscreenElement: null, exitFullscreen }, exit);
    expect(exit).toHaveBeenCalledTimes(1);
  });
});

describe('versión', () => {
  it('0.8.1', () => expect(CHANGELOG.some((c) => c.version === '0.8.1')).toBe(true));
});
