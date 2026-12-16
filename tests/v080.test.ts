import fs from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { castVote, cleanRoomUrl, leaders, parseRoomLink, pickWinner, randomCode, roomQrUrl, tally, toggleMode, type Votes } from '@/core/presentation';
import { keepScreenOn } from '@/services/wakeLock';
import { qrSvg } from '@/services/share';
import { parseJoinCode } from '@/features/multiplayer/QrScanner';
import { usePresentation, closeProjection, openProjection } from '@/features/presentation/store';
import { EXTRA_RIDDLES } from '@/core/riddlesExtra';
import { CHANGELOG } from '@/core/changelog';

describe('tema gótico', () => {
  it('ninguna aparición sin tilde', () => {
    for (const f of ['src/core/riddles.ts', 'src/core/riddlesExtra.ts']) expect(fs.readFileSync(f, 'utf8')).not.toMatch(/'gotico'/);
    expect(EXTRA_RIDDLES.filter((r) => r.theme === 'gótico').length).toBeGreaterThan(0);
  });
});

describe('enlace de sala', () => {
  it('lee ?sala= y ?join=, normaliza y rechaza lo inválido', () => {
    expect(parseRoomLink('?sala=abc23')).toBe('ABC23');
    expect(parseRoomLink('?x=1&join=ZZ99QQ')).toBe('ZZ99QQ');
    expect(parseRoomLink('https://danix29.github.io/ballentines-tavern/?sala=ABCDE')).toBe('ABCDE');
    for (const bad of ['', '?sala=', '?sala=ab', '?sala=<script>', '?sala=ABCDEFGHIJ', '?otra=ABCDE']) expect(parseRoomLink(bad)).toBeNull();
  });
  it('limpia solo los parámetros de sala y construye la URL del QR', async () => {
    expect(cleanRoomUrl('https://x.test/app/?sala=ABCDE&v=2#a')).toBe('https://x.test/app/?v=2#a');
    expect(cleanRoomUrl('https://x.test/app/?join=ABCDE')).toBe('https://x.test/app/');
    const url = roomQrUrl('ABCDE');
    expect(url).toBe('https://danix29.github.io/ballentines-tavern/?sala=ABCDE');
    expect((await qrSvg(url)).startsWith('<svg')).toBe(true);
    expect(parseJoinCode(url)).toBe('ABCDE');
    expect(parseJoinCode('bt://join/ABCDE')).toBe('ABCDE');
    expect(parseRoomLink(`?sala=${randomCode()}`)).not.toBeNull();
  });
});

describe('votaciones y modo', () => {
  it('un voto por jugador, que puede cambiar, e ignora índices fuera de rango', () => {
    let v: Votes = {};
    v = castVote(v, 'a', 0, 3);
    v = castVote(v, 'b', 1, 3);
    v = castVote(v, 'a', 1, 3);
    v = castVote(v, 'c', 7, 3);
    v = castVote(v, 'c', -1, 3);
    expect(tally(v, 3)).toEqual([0, 2, 0]);
    expect(pickWinner(tally(v, 3))).toBe(1);
  });
  it('detecta empates y los deshace; sin votos no hay ganador', () => {
    expect(leaders([2, 0, 2])).toEqual([0, 2]);
    expect(pickWinner([2, 0, 2], () => 0)).toBe(0);
    expect(pickWinner([2, 0, 2], () => 0.99)).toBe(2);
    expect(leaders([0, 0])).toEqual([]);
    expect(pickWinner([0, 0])).toBeNull();
  });
  it('alterna conjunta y móviles; abrir y cerrar conserva el modo', () => {
    expect([toggleMode('conjunta'), toggleMode('moviles')]).toEqual(['moviles', 'conjunta']);
    usePresentation.setState({ mode: 'moviles' });
    openProjection();
    closeProjection();
    expect(usePresentation.getState()).toEqual({ open: false, mode: 'moviles' });
  });
});

describe('wake lock', () => {
  const doc = () => ({ visibilityState: 'visible', addEventListener: vi.fn(), removeEventListener: vi.fn() });
  it('sin soporte o si el navegador lo deniega no lanza', async () => {
    expect(() => keepScreenOn({}, doc())()).not.toThrow();
    const release = keepScreenOn({ wakeLock: { request: () => Promise.reject(new Error('denegado')) } }, doc());
    await Promise.resolve();
    expect(release).not.toThrow();
  });
  it('lo pide, lo recupera al volver y lo suelta al salir', async () => {
    const sentinel = { release: vi.fn(async () => undefined) };
    const request = vi.fn(async () => sentinel);
    const d = doc();
    const release = keepScreenOn({ wakeLock: { request } }, d);
    await Promise.resolve();
    (d.addEventListener.mock.calls[0]![1] as () => void)();
    await Promise.resolve();
    expect(request).toHaveBeenCalledTimes(2);
    release();
    expect(sentinel.release).toHaveBeenCalled();
    expect(d.removeEventListener).toHaveBeenCalled();
  });
});

describe('versión', () => {
  it('0.8.0', () => expect(CHANGELOG.some((c) => c.version === '0.8.0')).toBe(true));
});
