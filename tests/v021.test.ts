import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as CANNON from 'cannon-es';
import * as THREE from 'three';
import { decryptText, encryptText } from '@/services/storage/crypto';
import { checkForUpdate, resetOtaCache } from '@/features/ota/updater';
import type { HttpGet } from '@/features/ota/manifest';
import { withAbortTimeout } from '@/core/gemini/client';
import { armBudget } from '@/features/session/turnService';
import { createDieShape } from '@/features/dice3d/geometry';
import { signManifest } from './helpers/signing';

vi.mock('@/core/publicKeys', async () => (await import('./helpers/signing')).testPublicKeys);

vi.mock('three', async (orig) => {
  const actual = await orig<typeof import('three')>(); // eslint-disable-line @typescript-eslint/consistent-type-imports
  class FakeRenderer {
    setPixelRatio() {}
    setSize() {}
    render() {}
    dispose() {}
    forceContextLoss() {}
  }
  return { ...actual, WebGLRenderer: FakeRenderer };
});
// Luces y mesa necesitan un renderer y un lienzo reales; aquí solo se prueban foco y efectos.
vi.mock('@/features/dice3d/lights', () => ({ buildLights: () => {} }));
vi.mock('@/features/dice3d/table', async () => {
  const { Group } = await import('three');
  return { buildTable: () => new Group() };
});

const envelope = async (over: Record<string, unknown>) => JSON.stringify({ ...(JSON.parse(await encryptText('hola', 'secreto-largo', 100_000)) as object), ...over });

describe('crypto: validación del sobre antes de derivar la clave', () => {
  it('rechaza iterations fuera de [100 000, 2 000 000] o no numérico, sin intentar descifrar', async () => {
    const bad = await Promise.all([1, 99_999, 2_000_001, 1e12, '310000', null, undefined].map((iterations) => envelope({ iterations })));
    const derive = vi.spyOn(crypto.subtle, 'deriveKey'); // se espía después de preparar los sobres
    for (const e of bad) await expect(decryptText(e, 'secreto-largo')).rejects.toThrow('El archivo no es una copia cifrada válida.');
    expect(derive).not.toHaveBeenCalled(); // ni un ciclo de PBKDF2 con parámetros hostiles
    derive.mockRestore();
  });
  it('rechaza salt, iv o data ausentes, vacíos o que no sean texto', async () => {
    for (const k of ['salt', 'iv', 'data']) {
      for (const v of ['', 42, null, undefined, {}]) await expect(decryptText(await envelope({ [k]: v }), 'secreto-largo')).rejects.toThrow('El archivo no es una copia cifrada válida.');
    }
  });
  it('acepta los extremos del rango y cifra y descifra cargas grandes (> 64 KB) sin desbordar la pila', async () => {
    expect(await decryptText(await encryptText('x', 'secreto-largo', 100_000), 'secreto-largo')).toBe('x');
    const big = 'Ñandú «copia» ✓ '.repeat(20_000); // ~320 KB
    expect(big.length).toBeGreaterThan(64 * 1024);
    const env = await encryptText(big, 'secreto-largo', 100_000);
    expect(await decryptText(env, 'secreto-largo')).toBe(big);
  });
});

describe('OTA: deduplicación por canal y bypass de caché', () => {
  const manifest = signManifest({ version: '9.9.9', channel: 'stable', url: 'https://github.com/o/r/releases/download/ota-v9.9.9/dist.zip', sha256: 'a'.repeat(64), notes: '' });
  beforeEach(() => resetOtaCache());
  it('stable y beta no se bloquean entre sí; el mismo canal comparte una sola petición', async () => {
    const urls: string[] = [];
    const get: HttpGet = async (url) => {
      urls.push(url);
      await new Promise((r) => setTimeout(r, 5));
      return { status: 200, data: manifest };
    };
    await Promise.all([checkForUpdate('stable', '0.1.0', get), checkForUpdate('stable', '0.1.0', get), checkForUpdate('beta', '0.1.0', get), checkForUpdate('beta', '0.1.0', get)]);
    expect(urls.filter((u) => u.includes('releases/latest'))).toHaveLength(1);
    expect(urls.filter((u) => u.includes('ota-beta-latest'))).toHaveLength(1);
  });
  it('force = true salta la caché de 20 s; sin force se sirve de caché', async () => {
    const get = vi.fn<HttpGet>(async () => ({ status: 200, data: manifest }));
    await checkForUpdate('stable', '0.1.0', get);
    await checkForUpdate('stable', '0.1.0', get);
    expect(get).toHaveBeenCalledTimes(1);
    await checkForUpdate('stable', '0.1.0', get, true);
    expect(get).toHaveBeenCalledTimes(2);
  });
});

describe('aborto por timeout y por presupuesto del turno', () => {
  afterEach(() => vi.useRealTimers());
  it('al vencer el timeout aborta la señal del intento, rechaza con "timeout" y no deja timers', async () => {
    vi.useFakeTimers();
    let sig!: AbortSignal;
    const p = withAbortTimeout((s) => ((sig = s), new Promise<string>(() => {})), 40_000);
    const assertion = expect(p).rejects.toThrow('timeout');
    await vi.advanceTimersByTimeAsync(40_001);
    await assertion;
    expect(sig.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('si aborta la señal externa (cancelar o presupuesto) aborta el intento con AbortError y limpia', async () => {
    const outer = new AbortController();
    let sig!: AbortSignal;
    const p = withAbortTimeout((s) => ((sig = s), new Promise<string>(() => {})), 60_000, outer.signal);
    outer.abort();
    await expect(p).rejects.toMatchObject({ name: 'AbortError' });
    expect(sig.aborted).toBe(true);
    await expect(withAbortTimeout(async () => 'x', 1000, outer.signal)).rejects.toMatchObject({ name: 'AbortError' }); // ya abortada
  });
  it('una respuesta a tiempo se devuelve y limpia el timer', async () => {
    vi.useFakeTimers();
    expect(await withAbortTimeout(async () => 'ok', 40_000)).toBe('ok');
    expect(vi.getTimerCount()).toBe(0);
  });
  it('armBudget aborta el controlador del turno al vencer (80 s) y se puede desarmar', () => {
    vi.useFakeTimers();
    const ac = new AbortController();
    armBudget(ac, 80_000);
    vi.advanceTimersByTime(79_999);
    expect(ac.signal.aborted).toBe(false);
    vi.advanceTimersByTime(2);
    expect(ac.signal.aborted).toBe(true);
    const ac2 = new AbortController();
    armBudget(ac2, 80_000)();
    vi.advanceTimersByTime(100_000);
    expect(ac2.signal.aborted).toBe(false);
  });
});

describe('dados: focus() y playEffect() con el tablero descartado', () => {
  const boardWith = async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    vi.stubGlobal('requestAnimationFrame', () => 1);
    vi.stubGlobal('cancelAnimationFrame', () => {});
    vi.stubGlobal('window', { devicePixelRatio: 1 });
    const { DiceBoard } = await import('@/features/dice3d/engine');
    const onEffect = vi.fn();
    const onHaptic = vi.fn();
    const board = new DiceBoard({ clientWidth: 300, clientHeight: 400 } as unknown as HTMLCanvasElement, { fpsCap: 60, set: 'obsidiana', tray: 'terciopelo', onEffect, onHaptic });
    const mk = (group: number, x: number) => ({ shape: createDieShape('d20'), mesh: (() => { const g = new THREE.Group(); g.position.set(x, 0, 0); return g; })(), body: new CANNON.Body(), group, own: [] });
    (board as unknown as { dice: unknown[] }).dice = [mk(0, -2), mk(1, 5)];
    return { board, onEffect, onHaptic };
  };
  afterEach(() => vi.unstubAllGlobals());

  it('si se descarta a mitad de la animación, el foco se resuelve sin disparar háptica ni efecto', async () => {
    const { board, onEffect, onHaptic } = await boardWith();
    const done = board.focus([0], 'crit');
    board.dispose();
    await expect(done).resolves.toBeTruthy();
    expect(onEffect).not.toHaveBeenCalled();
    expect(onHaptic).not.toHaveBeenCalled();
  });
  it('focus() y playEffect() sobre un tablero ya descartado no lanzan ni disparan nada', async () => {
    const { board, onEffect, onHaptic } = await boardWith();
    board.dispose();
    await expect(board.focus([0], 'fumble')).resolves.toBeTruthy();
    expect(() => board.playEffect('crit', 1)).not.toThrow();
    expect(onEffect).not.toHaveBeenCalled();
    expect(onHaptic).not.toHaveBeenCalled();
  });
  it('en uso normal el efecto se dispara una vez, anclado al dado ganador, y se puede saltar con un toque', async () => {
    const { board, onEffect, onHaptic } = await boardWith();
    const done = board.focus([1], 'crit'); // el ganador es el grupo 1 (x = 5)
    expect(board.isFocusing()).toBe(true);
    board.skip();
    (board as unknown as { stepFocus(t: number): void }).stepFocus(performance.now() + 1);
    await done;
    expect(onEffect).toHaveBeenCalledTimes(1);
    expect(onEffect).toHaveBeenCalledWith('crit');
    expect(onHaptic).toHaveBeenCalledWith('crit');
    const anchor = (board as unknown as { fx: { anchor: THREE.Vector3 } }).fx.anchor;
    const dice = (board as unknown as { dice: { mesh: THREE.Group }[] }).dice;
    expect(anchor.x).toBeCloseTo(dice[1]!.mesh.position.x, 5); // el dado ganador (grupo 1), no dice[0]
    expect(anchor.distanceTo(dice[0]!.mesh.position)).toBeGreaterThan(1); // en pantalla vertical se apilan
    board.dispose();
  });
  it('solo el dado descartado se vuelve transparente (los ganadores no recorren materiales)', async () => {
    const { board } = await boardWith();
    const dice = (board as unknown as { dice: { mesh: THREE.Group }[] }).dice;
    const mat = (g: THREE.Group) => { const m = new THREE.MeshBasicMaterial(); g.add(new THREE.Mesh(new THREE.BoxGeometry(), m)); return m; };
    const winner = mat(dice[0]!.mesh);
    const loser = mat(dice[1]!.mesh);
    const done = board.focus([0], null);
    expect(loser.transparent).toBe(true);
    expect(winner.transparent).toBe(false);
    board.skip();
    (board as unknown as { stepFocus(t: number): void }).stepFocus(performance.now() + 1);
    await done;
    expect(loser.opacity).toBeLessThan(1);
    expect(winner.opacity).toBe(1);
    board.dispose();
  });
});
