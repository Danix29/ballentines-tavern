import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { evalExpression } from '@/core/rules/formula';
import { CHANGELOG } from '@/core/changelog';
import { collectResults, expandDice } from '@/features/dice3d/rollMap';
import { ResourceBin } from '@/features/dice3d/resources';
import { clearPaintCache } from '@/features/dice3d/paint';
import { DiceShelf } from '@/features/dice3d/shelf';
import { BASIC_DICE, MAX_LOOSE, MAX_TRAY, addDie, canAdvantage, describeTray, removeAt, shelfSlots, toExpression, trayItems, type BasicDie } from '@/features/dice3d/tray';
import { CatalogStatus } from '@/features/stories/CatalogStatus';
import { offlineCatalog, refreshCatalog } from '@/features/stories/library';
import { PacksSection } from '@/features/stories/PacksSection';
import { OFFICIAL_SOURCE, activeSources } from '@/features/stories/sources';
import { DEFAULT_SETTINGS } from '@/store/settings';
import { loadJson, saveJson } from '@/services/storage/prefs';
import { signCatalog } from './helpers/signing';

vi.mock('@/core/publicKeys', async () => (await import('./helpers/signing')).testPublicKeys);

const read = (p: string) => fs.readFileSync(p, 'utf8');
const local = () => new Response(read('public/stories/catalog.json'));
const entry = (id: string) => ({ id, title: id, summary: 's', settingId: 'sci-fi', estimatedMinutes: 5, credits: { author: 'A', license: 'CC BY 4.0', sourceName: 'S' }, cartridgeUrl: `https://ejemplo.com/${id}.json` });
const ids = Array.from({ length: 12 }, (_, i) => `h${i}`);
const official = JSON.stringify({ schemaVersion: 1, entries: ids.map(entry), packs: ['Travesías y Fronteras', 'Sombras y Misterio', 'Mundos Lejanos'].map((title, n) => ({ id: `p${n}`, title, description: 'd', storyIds: ids.slice(n * 4, n * 4 + 4) })) });

afterEach(() => {
  vi.unstubAllGlobals();
  clearPaintCache();
});

describe('0.9.5 · catálogo oficial', () => {
  const upgraded = () => {
    saveJson('v095.settings', { nickname: 'x', customCatalogUrls: [] }); // ajustes tal como los guardaba 0.9.3
    const s = loadJson('v095.settings', DEFAULT_SETTINGS);
    return activeSources(s.customCatalogUrls, s.officialCatalogOff);
  };

  it('sin red y sin copia avisa de lo que falta y conserva las cuatro incluidas', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.startsWith('./') ? local() : Promise.reject(new Error('sin red')))));
    const r = await refreshCatalog(upgraded());
    expect(r.missing).toEqual([OFFICIAL_SOURCE.url]);
    expect(r.entries).toHaveLength(4);
    const html = renderToStaticMarkup(createElement(CatalogStatus, { state: 'failed', onRetry: () => undefined }));
    expect(html).toContain('Reintentar');
  });
  it('al reintentar con red, quien viene de 0.9.3 recibe 16 historias y los 3 packs', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.startsWith('./') ? local() : new Response(url === OFFICIAL_SOURCE.url ? signCatalog(official) : '{"schemaVersion":1,"entries":[]}'))));
    const r = await refreshCatalog(upgraded());
    expect([r.missing, r.entries.length, r.packs.length]).toEqual([[], 16, 3]);
    const html = renderToStaticMarkup(createElement(PacksSection, { packs: r.packs, entries: r.entries, have: new Set<string>(), onChange: () => undefined }));
    for (const title of ['Travesías y Fronteras', 'Sombras y Misterio', 'Mundos Lejanos']) expect(html).toContain(title);
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.startsWith('./') ? local() : Promise.reject(new Error('avión')))));
    expect((await refreshCatalog(upgraded())).missing).toEqual([]); // hay copia: no molesta
    expect((await offlineCatalog(upgraded())).entries).toHaveLength(16);
  });
  it('Historias abre en Biblioteca, con Fuentes y packs por encima de las pestañas', () => {
    const src = read('src/features/stories/StoriesTab.tsx');
    expect(src).toContain("useState<'mine' | 'library'>('library')");
    expect(src.indexOf('<PacksSection')).toBeLessThan(src.indexOf('role="tablist"'));
    expect(src.indexOf('>Fuentes</button>')).toBeLessThan(src.indexOf('role="tablist"'));
  });
});

describe('0.9.5 · bandeja de dados', () => {
  it('admite los siete básicos, quita el dado concreto y respeta el tope', () => {
    let tray: BasicDie[] = [];
    for (const d of BASIC_DICE) tray = addDie(tray, d);
    expect(tray).toEqual([...BASIC_DICE]);
    expect(removeAt(tray, 2)).not.toContain('d8');
    for (let i = 0; i < 40; i++) tray = addDie(tray, 'd6');
    expect(tray).toHaveLength(MAX_TRAY);
  });
  it('agrupa a partir de nueve y al tocar quita una unidad de ese tipo', () => {
    const loose: BasicDie[] = Array(MAX_LOOSE).fill('d6');
    expect(trayItems(loose)).toHaveLength(8);
    const many: BasicDie[] = [...loose, 'd20'];
    expect(trayItems(many).map((i) => [i.die, i.count])).toEqual([['d6', 8], ['d20', 1]]);
    expect(removeAt(many, trayItems(many)[0]!.index).filter((d) => d === 'd6')).toHaveLength(7);
    expect(trayItems([])).toEqual([]);
  });
  it('convierte la bandeja en la tirada exacta, con ventaja solo con 2d20', () => {
    const tray: BasicDie[] = ['d6', 'd20', 'd8', 'd6', 'd20', 'd6'];
    const expr = toExpression(tray, 2, 'kh');
    expect(expr.terms.map((t) => [t.count, t.sides, t.keep?.mode])).toEqual([[3, 6, undefined], [1, 8, undefined], [2, 20, 'kh']]);
    expect(evalExpression(expr, [[1, 2, 3], [4], [5, 17]]).total).toBe(6 + 4 + 17 + 2);
    expect(describeTray(tray, -1, 'kl')).toBe('3d6 + 1d8 + 2d20 (desventaja) -1');
    expect(canAdvantage(['d20'])).toBe(false);
    expect(toExpression(['d20'], 0, 'kh').terms[0]!.keep).toBeUndefined();
  });
  it('un d100 se tira con dos cuerpos y devuelve un solo valor', () => {
    const spawns = expandDice(['d6', 'd100']);
    expect(spawns.map((s) => [s.type, s.tens, s.owner])).toEqual([['d6', false, 0], ['d10', true, 1], ['d10', false, 1]]);
    expect(collectResults(['d6', 'd100'], [0, 1, 1], [4, 3, 7])).toEqual([4, 37]);
  });
  it('los huecos caben en 320 px', () => {
    const { centers, scale } = shelfSlots(8, 320);
    expect(centers).toHaveLength(8);
    expect(centers[0]).toBeGreaterThan(0);
    expect(centers[7]).toBeLessThan(320);
    expect(scale * 1.8).toBeGreaterThan(28);
  });
});

describe('0.9.5 · bandejita 3D', () => {
  const stubCanvas = () => {
    const gradient = { addColorStop: () => {} };
    const context = () => new Proxy({} as Record<string, unknown>, { get: (t, k) => (k in t ? t[k as string] : String(k).startsWith('create') ? () => gradient : () => {}), set: (t, k, v) => ((t[k as string] = v), true) });
    vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: context }) });
  };

  it('el raycaster devuelve el dado tocado y dispose libera todo', () => {
    stubCanvas();
    const bin = new ResourceBin();
    const shelf = new DiceShelf('ambar', 'madera', false, bin, null);
    shelf.resize(330, 96);
    const items = trayItems(['d20', 'd6', 'd100']);
    shelf.setItems(items);
    const { centers } = shelfSlots(items.length, 330);
    expect(centers.map((x) => shelf.pick(x, 42)?.die)).toEqual(['d20', 'd6', 'd100']);
    expect(shelf.pick(3, 42)).toBeNull();
    const spy = vi.spyOn(THREE.BufferGeometry.prototype, 'dispose');
    shelf.dispose();
    expect(spy.mock.calls.length).toBeGreaterThan(items.length);
    expect(shelf.scene.children.filter((c) => c.type === 'Group' || c.type === 'Mesh')).toEqual([]);
    spy.mockRestore();
    bin.dispose();
    expect(bin.size).toBe(0);
  });
  it('hay un único WebGLRenderer en toda la app', () => {
    const uses = fs.readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f)).flatMap((f) => read(path.join('src', f)).match(/new THREE\.WebGLRenderer/g) ?? []);
    expect(uses).toHaveLength(1);
  });
  it('0.9.5', () => expect(CHANGELOG.some((c) => c.version === '0.9.5')).toBe(true));
});
