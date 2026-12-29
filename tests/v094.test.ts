import fs from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StoryCatalogSchema, type StoryCatalogEntry } from '@/core/schemas/story';
import { offlineCatalog, parseFullCatalog, refreshCatalog } from '@/features/stories/library';
import { PacksSection } from '@/features/stories/PacksSection';
import { OFFICIAL_SOURCE, activeSources, isOfficial, userSources } from '@/features/stories/sources';
import { DEFAULT_SETTINGS } from '@/store/settings';
import { loadJson, saveJson } from '@/services/storage/prefs';
import { CHANGELOG } from '@/core/changelog';
import { signCatalog } from './helpers/signing';

vi.mock('@/core/publicKeys', async () => (await import('./helpers/signing')).testPublicKeys);

const read = (p: string) => fs.readFileSync(p, 'utf8');
const URL_ = OFFICIAL_SOURCE.url;
const OFFICIAL_IDS = ['el-corazon-de-ceniza', 'el-farol-que-marca', 'el-inquilino-del-numero-trece', 'el-reflejo-prestado', 'el-ultimo-vagon', 'la-barrica-numero-siete', 'la-capsula-nueve', 'la-carta-del-faro-ciego', 'la-estrella-que-falta', 'la-ultima-semilla', 'recuerdos-de-segunda-mano', 'turno-de-noche'];
const entry = (id: string): StoryCatalogEntry => ({ id, title: id, summary: 's', settingId: 'sci-fi', estimatedMinutes: 5, credits: { author: 'A', license: 'CC BY 4.0', sourceName: 'S' }, cartridgeUrl: `https://ejemplo.com/${id}.json` });
const catalog = (ids: string[]) => JSON.stringify({ schemaVersion: 1, entries: ids.map(entry) });
const local = () => new Response(read('public/stories/catalog.json'));
const offline = () => vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.startsWith('./') ? local() : Promise.reject(new Error('sin red')))));

afterEach(() => vi.unstubAllGlobals());

describe('0.9.4 · catálogo oficial', () => {
  it('viene activo en una instalación nueva y al actualizar desde 0.9.3', () => {
    expect(URL_).toBe('https://raw.githubusercontent.com/Danix29/ballentines-stories/main/catalog.json');
    expect(activeSources(DEFAULT_SETTINGS.customCatalogUrls, DEFAULT_SETTINGS.officialCatalogOff)).toEqual([URL_]);
    saveJson('v094.settings', { customCatalogUrls: ['https://otra.test/catalog.json'] }); // ajustes guardados por 0.9.3
    const upgraded = loadJson('v094.settings', DEFAULT_SETTINGS);
    expect(activeSources(upgraded.customCatalogUrls, upgraded.officialCatalogOff)).toEqual([URL_, 'https://otra.test/catalog.json']);
  });
  it('funde la dirección que el usuario había pegado a mano', () => {
    const custom = [` ${URL_} `, 'https://RAW.githubusercontent.com/Danix29/ballentines-stories/main/catalog.json', 'https://otra.test/c.json'];
    expect(custom.slice(0, 2).every(isOfficial)).toBe(true);
    expect(userSources(custom)).toEqual(['https://otra.test/c.json']);
    expect(activeSources(custom, false).filter(isOfficial)).toHaveLength(1);
  });
  it('desactivada no vuelve, ni siquiera por la copia pegada a mano', () => {
    expect(activeSources([URL_], true)).toEqual([]);
  });
});

describe('0.9.4 · sin conexión', () => {
  it('sin copia guardada quedan las cuatro historias base, sin esperar a la red', async () => {
    offline();
    const c = await offlineCatalog([URL_]);
    expect(c.entries).toHaveLength(4);
    const fetched = vi.mocked(fetch).mock.calls.map((x) => String(x[0]));
    expect(fetched.every((u) => u.startsWith('./'))).toBe(true);
  });
  it('lo descargado una vez sigue visible si la fuente falla', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.startsWith('./') ? local() : new Response(url === URL_ ? signCatalog(catalog(['remota'])) : catalog([])))));
    expect((await refreshCatalog([URL_])).entries.map((e) => e.id)).toContain('remota');
    offline();
    const r = await refreshCatalog([URL_]);
    expect([r.remote, r.failedSources]).toEqual([false, 1]);
    expect(r.entries).toHaveLength(5);
    expect((await offlineCatalog([URL_])).entries).toHaveLength(5);
    expect((await offlineCatalog([])).entries).toHaveLength(4);
  });
});

describe('0.9.4 · packs', () => {
  it('el catálogo incluido es válido, sin packs y sin ids del oficial', () => {
    const data = JSON.parse(read('public/stories/catalog.json')) as unknown;
    expect(StoryCatalogSchema.parse(data).packs).toEqual([]);
    const ids = parseFullCatalog(read('public/stories/catalog.json')).entries.map((e) => e.id);
    expect(ids).toHaveLength(4);
    expect(ids.filter((id) => OFFICIAL_IDS.includes(id))).toEqual([]);
  });
  it('el carrusel no aparece si no hay packs de varias historias', () => {
    const render = (storyIds: string[]) => renderToStaticMarkup(createElement(PacksSection, { packs: [{ id: 'p', title: 'Uno', description: 'd', storyIds }], entries: [], have: new Set<string>(), onChange: () => undefined }));
    expect(render(['a'])).toBe('');
    expect(render(['a', 'b'])).toContain('Packs offline');
  });
});

describe('0.9.4 · licencia y versión', () => {
  it('GPL-3.0 con atribuciones enlazadas', () => {
    const license = read('LICENSE');
    expect(license).toContain('GNU GENERAL PUBLIC LICENSE');
    expect(license).toContain('Version 3, 29 June 2007');
    expect(license).toContain('END OF TERMS AND CONDITIONS');
    const third = read('THIRD_PARTY_LICENSES.md');
    for (const s of ['espeak-ng', 'onnxruntime-web', 'es_ES-carlfm-x_low', 'es_ES-davefx-medium', 'huggingface.co/rhasspy', 'CC BY 4.0']) expect(third).toContain(s);
    expect(read('README.md')).toContain('THIRD_PARTY_LICENSES.md');
    expect((JSON.parse(read('package.json')) as { license: string }).license).toBe('GPL-3.0-only');
  });
  it('0.9.4', () => expect(CHANGELOG.some((c) => c.version === '0.9.4')).toBe(true));
});
