import 'fake-indexeddb/auto';
import fs from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchText, saveStory } from '@/features/stories/library';
import { OfflineStoryBackend } from '@/features/stories/offlineEngine';
import { pregen } from '@/features/stories/pregen';
import { MAX_CARTRIDGE_BYTES, parseAndValidateCartridge } from '@/core/schemas/story';
import { dcLabel } from '@/core/rules/d20';
import { importBackup } from '@/services/storage/backup';
import { db } from '@/services/storage/db';
import { CHANGELOG } from '@/core/changelog';

const cartridge = JSON.parse(fs.readFileSync('public/stories/la-ultima-ronda.json', 'utf8')) as { id: string };

/** Respuesta en streaming sin `content-length`. */
function streamResponse(chunks: Uint8Array[], onCancel = vi.fn()) {
  let i = 0;
  const body = new ReadableStream<Uint8Array>({
    pull: (c) => {
      const next = chunks[i++];
      if (next) c.enqueue(next);
      else c.close();
    },
    cancel: onCancel,
  });
  vi.stubGlobal('fetch', vi.fn(async () => new Response(body)));
  return onCancel;
}

afterEach(() => vi.unstubAllGlobals());

describe('fetchText con tope en streaming', () => {
  it('cancela el flujo al superar 512 KB sin content-length', async () => {
    const chunk = new Uint8Array(100 * 1024).fill(97);
    const cancel = streamResponse(Array.from({ length: 50 }, () => chunk));
    await expect(fetchText('https://ejemplo.com/x.json')).rejects.toThrow(/512 KB/);
    expect(cancel).toHaveBeenCalled();
  });
  it('acepta justo hasta el límite', async () => {
    streamResponse([new Uint8Array(MAX_CARTRIDGE_BYTES).fill(97)]);
    expect((await fetchText('x')).length).toBe(MAX_CARTRIDGE_BYTES);
  });
  it('decodifica UTF-8 partido entre fragmentos', async () => {
    const bytes = new TextEncoder().encode('señal — cañón');
    streamResponse(Array.from(bytes, (b) => new Uint8Array([b])));
    expect(await fetchText('x')).toBe('señal — cañón');
  });
  it('sin body usa text() y mide en bytes', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, headers: new Headers(), body: null, text: async () => 'ñ'.repeat(MAX_CARTRIDGE_BYTES / 2 + 1) })));
    await expect(fetchText('x')).rejects.toThrow(/512 KB/);
  });
});

describe('cancelCheck idempotente', () => {
  it('sin tirada pendiente no recorta el historial', async () => {
    const cart = parseAndValidateCartridge(JSON.stringify(cartridge));
    await saveStory(cart, 'imported');
    const backend = await OfflineStoryBackend.open(await OfflineStoryBackend.start(cart, pregen('d', 'Ana')));
    const before = backend.run.history.length;
    await backend.cancelCheck();
    await backend.cancelCheck();
    expect(backend.run.history).toHaveLength(before);
  });
});

describe('importBackup filtra historias manipuladas', () => {
  it('descarta id distinto del cartucho y source inválido', async () => {
    await db.stories.clear();
    const row = (id: string, source: string) => ({ id, source, cartridge, downloadedAt: 1 });
    await importBackup(JSON.stringify({ app: 'ballentines-tavern', version: 1, exportedAt: 1, data: { stories: [row('otro-id', 'imported'), row(cartridge.id, 'pirata')] } }));
    expect(await db.stories.count()).toBe(0);
    await importBackup(JSON.stringify({ app: 'ballentines-tavern', version: 1, exportedAt: 1, data: { stories: [row(cartridge.id, 'catalog')] } }));
    expect(await db.stories.count()).toBe(1);
  });
});

describe('etiqueta con CD fija y versión', () => {
  it('crítico y pifia naturales se anuncian antes que superada/no superada', () => {
    expect(dcLabel('critico', 5, 12)).toBe('Crítico natural (CD 12)');
    expect(dcLabel('pifia', 30, 12)).toBe('Pifia natural (CD 12)');
    expect(dcLabel('exito', 12, 12)).toBe('Superada (CD 12)');
    expect(dcLabel('fallo', 11, 12)).toBe('No superada (CD 12)');
  });
  it('0.4.1 en el changelog', () => expect(CHANGELOG.some((c) => c.version === '0.4.1')).toBe(true));
});
