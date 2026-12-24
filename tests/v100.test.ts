import fs from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type * as THREE from 'three';
import { CHANGELOG } from '@/core/changelog';
import { SET_RULES, isSetUnlocked } from '@/core/unlocks';
import { buildDie } from '@/features/dice3d/dieMesh';
import { createDieShape } from '@/features/dice3d/geometry';
import { MATERIAL_RECIPES } from '@/features/dice3d/materials';
import { clearPaintCache, rngFrom, type Painter } from '@/features/dice3d/paint';
import { ResourceBin } from '@/features/dice3d/resources';
import { DICE_SETS, TRAYS } from '@/features/dice3d/sets';
import { buildTable } from '@/features/dice3d/table';
import { TRAY_RECIPES } from '@/features/dice3d/trayRecipes';

const NEW_DICE = ['obsidiana-carmesi', 'hielo-abisal', 'jade-imperial', 'laton-relojero', 'nebulosa-astral', 'hueso-dorado'] as const;
const NEW_TABLES = ['mesa-cartografo', 'altar-obsidiana', 'cubierta-galeon', 'tatami-laca', 'consola-neon'] as const;
const count = (d: string) => fs.readdirSync(`public/art/${d}`).filter((f) => f.endsWith('.webp')).length;
const url = (u: string) => u.replace('./', 'public/');

function fakeCanvas(): HTMLCanvasElement {
  const gradient = { addColorStop: () => {} };
  const ctx = new Proxy({} as Record<string | symbol, unknown>, {
    get: (t, k) => (k in t ? t[k] : String(k).startsWith('create') ? () => gradient : () => {}),
    set: (t, k, v) => ((t[k] = v), true),
  });
  return { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement;
}

describe('1.0.0 · catálogo de arte', () => {
  it('48 WebP: 12 dados, 9 mesas, 13 mundos y 14 avatares', () => {
    expect([count('dice'), count('tables'), count('worlds'), count('avatars')]).toEqual([12, 9, 13, 14]);
  });
  it('cada dado y cada mesa tiene ilustración, receta y ruta .webp propias', () => {
    expect(DICE_SETS).toHaveLength(12);
    expect(TRAYS).toHaveLength(9);
    for (const s of DICE_SETS) {
      expect(s.art).toBe(`./art/dice/${s.id}.webp`);
      expect(fs.statSync(url(s.art!)).size).toBeGreaterThan(0);
      expect(MATERIAL_RECIPES[s.id]).toBeDefined();
      expect(SET_RULES[s.id]).toBeDefined();
    }
    for (const t of TRAYS) {
      expect(t.art).toBe(`./art/tables/${t.id}.webp`);
      expect(fs.statSync(url(t.art!)).size).toBeGreaterThan(0);
      expect(TRAY_RECIPES[t.id]).toBeDefined();
    }
    expect(new Set(DICE_SETS.map((s) => s.id)).size).toBe(12);
    expect(new Set(TRAYS.map((t) => t.id)).size).toBe(9);
  });
  it('los dados nuevos son alcanzables jugando y los antiguos siguen desbloqueados', () => {
    const none = { crits: 0, riddlesSolved: 0, chapters: 0 };
    expect(DICE_SETS.filter((s) => isSetUnlocked(s.id, none)).map((s) => s.id).sort()).toEqual(['ambar', 'hueso', 'obsidiana']);
    const lots = { crits: 3, riddlesSolved: 8, chapters: 3 };
    for (const id of NEW_DICE) expect(isSetUnlocked(id, lots)).toBe(true);
  });
});

describe('1.0.0 · recetas 3D nuevas', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    clearPaintCache();
  });
  const run = (p: Painter) => p(fakeCanvas().getContext('2d') as CanvasRenderingContext2D, 64, 64, rngFrom('x'));

  it('cada receta pinta sin errores y respeta sus rasgos', () => {
    for (const id of NEW_DICE) for (const p of [MATERIAL_RECIPES[id].map, MATERIAL_RECIPES[id].bump, MATERIAL_RECIPES[id].rough, MATERIAL_RECIPES[id].emissive]) if (p) run(p);
    for (const id of NEW_TABLES) for (const p of [TRAY_RECIPES[id].floor, TRAY_RECIPES[id].floorBump, TRAY_RECIPES[id].frame, TRAY_RECIPES[id].floorEmissive]) if (p) run(p);
    for (const id of ['obsidiana-carmesi', 'hielo-abisal', 'nebulosa-astral'] as const) expect(MATERIAL_RECIPES[id].emissive).toBeDefined();
    expect(MATERIAL_RECIPES['laton-relojero'].metalness).toBeGreaterThan(0.85);
    expect(MATERIAL_RECIPES['obsidiana-carmesi'].clearcoat).toBe(1);
    expect(TRAY_RECIPES['altar-obsidiana'].floorEmissive).toBeDefined();
    expect(TRAY_RECIPES['consola-neon'].floorEmissive).toBeDefined();
    expect(TRAY_RECIPES['tatami-laca'].floorRough).toBeLessThan(0.25);
  });

  it.each([false, true])('dados y mesas nuevos (ahorro=%s) liberan todo lo que crean', (saver) => {
    vi.stubGlobal('document', { createElement: fakeCanvas });
    const bin = new ResourceBin();
    const roots: THREE.Object3D[] = [];
    const own: { dispose(): void }[] = [];
    for (const id of NEW_DICE) {
      const d = buildDie(createDieShape('d20', 0.9), 'd20', id, false, saver, bin);
      roots.push(d.group);
      own.push(...d.own);
    }
    for (const id of NEW_TABLES) roots.push(buildTable(id, 3.4, 4.4, saver, bin));
    const freed = new Set<object>();
    const all: object[] = [];
    for (const root of roots) {
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.material) return;
        for (const r of [m.geometry, m.material as THREE.Material]) {
          (r as THREE.BufferGeometry).addEventListener('dispose', () => freed.add(r));
          all.push(r);
        }
      });
    }
    own.forEach((o) => o.dispose());
    bin.dispose();
    for (const r of all) expect(freed.has(r)).toBe(true);
    expect(bin.size).toBe(0);
  });
});

describe('1.0.0 · reproductor y versión', () => {
  it('player.ts no arranca el seguimiento si ya se detuvo', () => {
    const src = fs.readFileSync('src/services/tts/player.ts', 'utf8');
    expect(src).toMatch(/\.then\(\(\) => \{ if \(!release\) return; onPlaying\(\); onAudio\?\.\(audio\); \}\)/);
  });
  it('la guarda funciona: una detención en el mismo microtask no dispara onPlaying', async () => {
    vi.resetModules();
    class FakeAudio {
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(public src: string) {}
      play = () => Promise.resolve();
      pause = () => {};
    }
    vi.stubGlobal('Audio', FakeAudio);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const { playBlob, stopPlayer } = await import('@/services/tts/player');
    const onPlaying = vi.fn();
    const onAudio = vi.fn();
    const done = playBlob(new Blob(['x']), onPlaying, onAudio);
    stopPlayer();
    await done;
    expect(onPlaying).not.toHaveBeenCalled();
    expect(onAudio).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
  it('versión 1.0.0 coherente', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    const lock = JSON.parse(fs.readFileSync('package-lock.json', 'utf8'));
    expect(pkg.version).toMatch(/^1\.\d+\./);
    expect(lock.version).toBe(pkg.version);
    expect(lock.packages[''].version).toBe(pkg.version);
    expect(CHANGELOG.some((c) => c.version === '1.0.0')).toBe(true);
  });
});
