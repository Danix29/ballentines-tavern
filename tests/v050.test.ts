import 'fake-indexeddb/auto';
import fs from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KeyRing, type KV } from '@/core/gemini/keys';
import { parseAndValidateCartridge, type StoryCatalogEntry, type StoryPack } from '@/core/schemas/story';
import { analyzeStory } from '@/core/stories/analyze';
import { downloadPack, mergeCatalogs, parseFullCatalog, refreshCatalog, saveStory } from '@/features/stories/library';
import { PAGE_SIZE, filterStories, paginate, type StoryMeta } from '@/features/stories/filter';
import { db } from '@/services/storage/db';
import { CHANGELOG } from '@/core/changelog';

const read = (p: string) => fs.readFileSync(p, 'utf8');
const base = JSON.parse(read('public/stories/la-ultima-ronda.json')) as Record<string, unknown>;
const story = (id: string) => JSON.stringify({ ...base, id });
const entry = (id: string, url = `https://ejemplo.com/${id}.json`): StoryCatalogEntry => ({ id, title: id, summary: 's', settingId: 'sci-fi', estimatedMinutes: 5, credits: { author: 'A', license: 'CC BY 4.0', sourceName: 'S' }, cartridgeUrl: url });
const catalog = (entries: StoryCatalogEntry[], extra: object = {}) => JSON.stringify({ schemaVersion: 1, entries, ...extra });
const pack = (ids: string[]): StoryPack => ({ id: 'p', title: 'P', description: 'd', storyIds: ids });

afterEach(() => vi.unstubAllGlobals());

describe('cuota TTS aislada', () => {
  it('agotar tts no pausa la clave para texto ni imágenes, y caduca sola', () => {
    const store = new Map<string, string>();
    const kv: KV = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v) };
    let now = 1000;
    const ring = new KeyRing(kv, () => now);
    const k = ring.add('clave-de-prueba-aaaaaaaaaaaaaaaa');
    ring.markExhausted(k.id, 5000, 'tts');
    expect(ring.available('tts')).toHaveLength(0);
    expect(ring.available('text')).toHaveLength(1);
    expect(ring.available('image')).toHaveLength(1);
    expect(ring.status(k.id)).toBe('activa');
    now += 6000;
    expect(ring.available('tts')).toHaveLength(1);
    ring.markExhausted(k.id);
    expect(ring.available('text')).toHaveLength(0);
    expect(ring.available('tts')).toHaveLength(1);
  });
});

describe('catálogo v1/v2 y fuentes', () => {
  it('acepta el formato anterior y el nuevo con tags y packs', () => {
    expect(parseFullCatalog(catalog([entry('a')])).packs).toEqual([]);
    const v2 = parseFullCatalog(catalog([{ ...entry('a'), tags: ['terror'] }], { schemaVersion: 2, packs: [pack(['a'])] }));
    expect([v2.entries[0]!.tags, v2.packs.length]).toEqual([['terror'], 1]);
  });
  it('fusiona y deduplica: gana el primero', () => {
    const merged = mergeCatalogs([parseFullCatalog(catalog([entry('a')])), parseFullCatalog(catalog([{ ...entry('a'), title: 'otro' }, entry('b')], { packs: [pack(['b'])] }))]);
    expect(merged.entries.map((e) => e.title)).toEqual(['a', 'b']);
    expect(merged.packs).toHaveLength(1);
  });
  it('suma fuentes externas, resuelve sus rutas relativas e ignora las que fallan o no son https', async () => {
    const calls: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      calls.push(url);
      if (url.includes('comunidad')) return new Response(catalog([entry('externa', './stories/externa.json')]));
      if (url.includes('rota')) return new Response('no', { status: 500 });
      return new Response(catalog([entry('principal')]));
    }));
    const r = await refreshCatalog(['https://comunidad.test/repo/catalog.json', 'https://rota.test/c.json', 'http://insegura.test/c.json']);
    expect(r.entries.map((e) => e.id).sort()).toEqual(['externa', 'principal']);
    expect(r.entries.find((e) => e.id === 'externa')!.cartridgeUrl).toBe('https://comunidad.test/repo/externa.json');
    expect([r.remote, r.failedSources]).toEqual([true, 1]);
    expect(calls.some((u) => u.startsWith('http://'))).toBe(false);
  });
  it('sin red cae al catálogo incluido', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.startsWith('./') ? new Response(read('public/stories/catalog.json')) : Promise.reject(new Error('sin red')))));
    const r = await refreshCatalog();
    expect([r.remote, r.entries.length]).toEqual([false, 4]);
  });
});

describe('downloadPack', () => {
  beforeEach(() => db.stories.clear());
  const serve = (broken: string[] = []) => {
    const seen: string[] = [];
    let active = 0;
    let peak = 0;
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      const id = url.split('/').at(-1)!.replace('.json', '');
      seen.push(id);
      peak = Math.max(peak, ++active);
      await new Promise((r) => setTimeout(r, 5));
      active--;
      return broken.includes(id) ? new Response('no', { status: 404 }) : new Response(story(id));
    }));
    return { seen, peak: () => peak };
  };
  const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

  it('omite las descargadas, limita a 3 y un fallo no aborta el resto', async () => {
    await saveStory(parseAndValidateCartridge(story('a')), 'imported');
    const net = serve(['c']);
    const progress: number[] = [];
    const r = await downloadPack(pack([...ids, 'fantasma']), ids.map((i) => entry(i)), { onProgress: (p) => progress.push(p.done) });
    expect(r).toEqual({ done: 9, total: 9, saved: 6, skipped: 1, failed: 2 });
    expect(net.seen).not.toContain('a');
    expect(net.peak()).toBeLessThanOrEqual(3);
    expect(progress.at(-1)).toBe(9);
    expect(await db.stories.count()).toBe(7);
  });
  it('cancelar detiene la cola sin contar fallos', async () => {
    const net = serve();
    const controller = new AbortController();
    const r = await downloadPack(pack(ids), ids.map((i) => entry(i)), { signal: controller.signal, onProgress: (p) => p.saved >= 1 && controller.abort() });
    expect(r.failed).toBe(0);
    expect(r.saved).toBeLessThan(ids.length);
    expect(net.seen.length).toBeLessThan(ids.length);
  });
});

describe('filtrado y paginación con 300 entradas', () => {
  const items: StoryMeta[] = Array.from({ length: 300 }, (_, i) => ({ id: `s${i}`, title: `Historia ${i}`, summary: '', settingId: i % 2 ? 'sci-fi' : 'cyberpunk', author: i % 10 === 0 ? 'Andrés' : 'Otro', tags: i % 3 === 0 ? ['Investigación'] : [] }));
  const have = new Set(items.slice(0, 50).map((i) => i.id));
  const f = (query = '', settingId = '', status: 'todas' | 'descargadas' | 'pendientes' = 'todas') => filterStories(items, { query, settingId, status }, have);
  it('texto sin acentos por título, autor o etiqueta, mundo y estado', () => {
    expect(f('andres')).toHaveLength(30);
    expect(f('investigacion')).toHaveLength(100);
    expect(f('historia 299')).toHaveLength(1);
    expect(f('', 'sci-fi')).toHaveLength(150);
    expect(f('', '', 'descargadas')).toHaveLength(50);
    expect(f('', '', 'pendientes')).toHaveLength(250);
  });
  it('pagina de 20 en 20', () => {
    expect(paginate(items, 1).visible).toHaveLength(PAGE_SIZE);
    expect(paginate(items, 1).hasMore).toBe(true);
    expect(paginate(items, 15)).toMatchObject({ hasMore: false });
  });
});

describe('historias incluidas y versión', () => {
  const files = fs.readdirSync('public/stories').filter((f) => f !== 'catalog.json');
  it('son 4, el catálogo las indexa con tags y packs, y todo pesa menos de 120 KB', () => {
    const c = parseFullCatalog(read('public/stories/catalog.json'));
    expect(files).toHaveLength(4);
    expect(c.entries.map((e) => `${e.id}.json`).sort()).toEqual([...files].sort());
    expect(c.entries.every((e) => e.tags?.length)).toBe(true);
    expect(new Set(c.packs.flatMap((p) => p.storyIds)).size).toBe(4);
    expect(fs.readdirSync('public/stories').reduce((n, f) => n + fs.statSync(`public/stories/${f}`).size, 0)).toBeLessThan(120 * 1024);
  });
  it.each(files)('%s: sin nodos inalcanzables ni callejones sin salida', (file) => {
    const a = analyzeStory(parseAndValidateCartridge(read(`public/stories/${file}`)));
    expect([a.unreachable, a.deadEnds, a.truncated]).toEqual([[], [], false]);
    expect(a.endings.length).toBeGreaterThanOrEqual(2);
  });
  it('detecta nodos inalcanzables y callejones sin salida', () => {
    const a = analyzeStory({ startNodeId: 'a', nodes: { a: { id: 'a', text: 't', choices: [{ id: 'x', label: 'x', next: 'b', requireFlag: 'nunca' }] }, b: { id: 'b', text: 't', choices: [], ending: 'neutral' } } } as never);
    expect([a.unreachable, a.deadEnds]).toEqual([['b'], ['a']]);
  });
  it('0.5.0', () => expect(CHANGELOG.some((c) => c.version === '0.5.0')).toBe(true));
});
