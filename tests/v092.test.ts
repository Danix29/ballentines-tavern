import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { MIN_DIE_PX, frameDice, overview, type Frame } from '@/features/dice3d/framing';
import { rollStats, termsFromKept } from '@/features/dice3d/stats';
import { MATERIAL_RECIPES } from '@/features/dice3d/materials';
import { TRAY_RECIPES } from '@/features/dice3d/trayRecipes';
import { clearPaintCache, paintCacheSize, rngFrom, type Painter } from '@/features/dice3d/paint';
import { ResourceBin } from '@/features/dice3d/resources';
import { buildDie } from '@/features/dice3d/dieMesh';
import { buildTable } from '@/features/dice3d/table';
import { createDieShape } from '@/features/dice3d/geometry';
import { DICE_SETS, TRAYS } from '@/features/dice3d/sets';

const phone = { radius: 0.9, fov: 42, width: 390, height: 560, halfW: 3.4, halfD: 4.4 };

/** Proyecta con la misma cámara que el tablero y devuelve píxeles. */
function project(f: Frame, x: number, y: number, z: number, width = phone.width, height = phone.height) {
  const cam = new THREE.PerspectiveCamera(phone.fov, width / height, 0.1, 60);
  cam.position.set(...f.camera);
  cam.lookAt(...f.target);
  cam.updateMatrixWorld();
  const p = new THREE.Vector3(x, y, z).project(cam);
  return { x: ((p.x + 1) / 2) * width, y: ((1 - p.y) / 2) * height };
}

function expectVisible(f: Frame, bottom: number, width = phone.width, height = phone.height) {
  for (const [x, z] of f.layout) {
    for (const [dx, dz] of [[-0.9, 0], [0.9, 0], [0, -0.9], [0, 0.9]] as const) {
      const p = project(f, x + dx, 0.9, z + dz, width, height);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(width);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(height - bottom + 2);
    }
  }
}

describe('v0.9.2 · encuadre', () => {
  it('1 dado: acercamiento centrado en ese dado, por encima de la tarjeta', () => {
    const f = frameDice({ ...phone, positions: [[2.4, -3.5]], insets: { bottom: 170 } });
    expect(f.mode).toBe('single');
    expect(f.diePx).toBeGreaterThan(120);
    const p = project(f, 2.4, 0.9, -3.5);
    expect(p.x).toBeCloseTo(phone.width / 2, -1);
    expect(p.y).toBeCloseTo((phone.height - 170) / 2, -2);
    expectVisible(f, 170);
  });

  it.each([2, 3, 4, 6])('%i dados dispersos se reúnen, se ven enteros y legibles', (n) => {
    const corners: [number, number][] = [[-2.5, -3.5], [2.5, 3.5], [2.5, -3.5], [-2.5, 3.5], [0, 0], [1, 2]];
    const f = frameDice({ ...phone, positions: corners.slice(0, n), insets: { bottom: 170 } });
    expect(f.mode).toBe('group');
    expect(f.diePx).toBeGreaterThanOrEqual(MIN_DIE_PX);
    expectVisible(f, 170);
    // Sin solapamientos ni dados fuera de la bandeja.
    f.layout.forEach(([x, z], i) => {
      expect(Math.abs(x) + 0.9).toBeLessThanOrEqual(phone.halfW + 1e-6);
      expect(Math.abs(z) + 0.9).toBeLessThanOrEqual(phone.halfD + 1e-6);
      f.layout.slice(i + 1).forEach(([a, b]) => expect(Math.hypot(x - a, z - b)).toBeGreaterThanOrEqual(1.8));
    });
  });

  it('también en apaisado', () => {
    const f = frameDice({ ...phone, width: 900, height: 420, positions: [[-3, -4], [3, 4], [-3, 4], [3, -4]] });
    expect(f.mode).toBe('group');
    expectVisible(f, 0, 900, 420);
  });

  it('más de 6 dados o ilegibles: plano general y modo estadístico sin mover nada', () => {
    const many = Array.from({ length: 10 }, (_, i) => [(i % 5) - 2, i < 5 ? -2 : 2] as [number, number]);
    const f = frameDice({ ...phone, positions: many });
    expect(f.mode).toBe('stats');
    expect(f.layout).toEqual(many);
    expect(f.camera).toEqual(overview(phone.width, phone.height, phone.fov, phone.halfW, phone.halfD).camera);
    const tiny = frameDice({ ...phone, width: 150, height: 200, positions: many.slice(0, 6) });
    expect(tiny.mode).toBe('stats');
  });
});

describe('v0.9.2 · estadística', () => {
  it('agrupa por dado y marca máximos, pifias y modificador', () => {
    const s = rollStats(
      [
        { sides: 6, values: [6, 1, 3], kept: [6, 1, 3] },
        { sides: 4, values: [4], kept: [4] },
        { sides: 6, values: [2], kept: [2] },
      ],
      3,
      19,
    );
    expect(s.groups.map((g) => [g.sides, g.dice.length])).toEqual([[4, 1], [6, 4]]);
    expect(s.groups[1]!.dice.filter((d) => d.max).map((d) => d.value)).toEqual([6]);
    expect(s.groups[1]!.dice.filter((d) => d.fumble).map((d) => d.value)).toEqual([1]);
    expect([s.modifier, s.total]).toEqual([3, 19]);
  });

  it('ventaja y desventaja: el descartado no cuenta como crítico ni pifia', () => {
    const adv = rollStats(termsFromKept(20, [1, 20], [1]), 0, 20).groups[0]!.dice;
    expect(adv[0]).toMatchObject({ dropped: true, fumble: false });
    expect(adv[1]).toMatchObject({ dropped: false, max: true });
    const tie = rollStats(termsFromKept(20, [20, 20], [0]), 0, 20).groups[0]!.dice;
    expect(tie.map((d) => d.dropped)).toEqual([false, true]);
  });
});

/** Contexto 2D que acepta cualquier llamada. */
function fakeCanvas(): HTMLCanvasElement {
  const gradient = { addColorStop: () => {} };
  const ctx = new Proxy({} as Record<string | symbol, unknown>, {
    get: (t, k) => (k in t ? t[k] : String(k).startsWith('create') ? () => gradient : () => {}),
    set: (t, k, v) => ((t[k] = v), true),
  });
  return { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement;
}

describe('v0.9.2 · materiales y recursos', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    clearPaintCache();
  });
  const run = (p: Painter) => p(fakeCanvas().getContext('2d') as CanvasRenderingContext2D, 64, 64, rngFrom('x'));

  it('hay receta completa para cada set y cada mesa', () => {
    expect(Object.keys(MATERIAL_RECIPES).sort()).toEqual(DICE_SETS.map((s) => s.id).sort());
    expect(Object.keys(TRAY_RECIPES).sort()).toEqual(TRAYS.map((t) => t.id).sort());
    for (const r of Object.values(MATERIAL_RECIPES)) for (const p of [r.map, r.bump, r.rough, r.emissive]) if (p) run(p);
    for (const r of Object.values(TRAY_RECIPES)) for (const p of [r.floor, r.floorBump, r.frame, r.floorEmissive]) if (p) run(p);
    expect(MATERIAL_RECIPES.espectro.emissive).toBeDefined();
    expect(MATERIAL_RECIPES.bronce.metalness).toBeGreaterThan(0.8);
  });

  it('el generador es determinista', () => {
    const a = rngFrom('ambar');
    const b = rngFrom('ambar');
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('el lienzo se reutiliza entre tiradas y la textura GPU se libera al desmontar', () => {
    const create = vi.fn(fakeCanvas);
    const paint = vi.fn();
    const first = new ResourceBin();
    const t1 = first.texture('k', 32, 32, paint, true, create);
    expect(first.texture('k', 32, 32, paint, true, create)).toBe(t1);
    const freed = vi.fn();
    t1.addEventListener('dispose', freed);
    first.dispose();
    expect(freed).toHaveBeenCalledOnce();
    expect(first.size).toBe(0);
    const second = new ResourceBin();
    expect(second.texture('k', 32, 32, paint, true, create)).not.toBe(t1);
    expect(paint).toHaveBeenCalledOnce();
    expect(paintCacheSize()).toBe(1);
  });

  it.each([false, true])('dado y mesa (ahorro=%s) liberan todo lo que crean', (saver) => {
    vi.stubGlobal('document', { createElement: fakeCanvas });
    const bin = new ResourceBin();
    const die = buildDie(createDieShape('d20', 0.9), 'd20', 'bronce', false, saver, bin);
    const table = buildTable('neon', 3.4, 4.4, saver, bin);
    const body = (die.group.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial;
    expect(body instanceof THREE.MeshPhysicalMaterial).toBe(!saver);
    expect((die.group.children[0] as THREE.Mesh).castShadow).toBe(!saver);
    expect((body.map!.image as HTMLCanvasElement).width).toBe(saver ? 128 : 256);

    const freed = new Set<object>();
    const watch = (o: THREE.EventDispatcher<{ dispose: object }> & object) => o.addEventListener('dispose', () => freed.add(o));
    const all: object[] = [];
    for (const root of [die.group, table]) {
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.material) return;
        for (const r of [m.geometry, m.material as THREE.Material]) {
          watch(r as never);
          all.push(r);
        }
      });
    }
    die.own.forEach((o) => o.dispose());
    bin.dispose();
    for (const r of all) expect(freed.has(r)).toBe(true);
  });
});
