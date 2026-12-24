import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { classifyError, geminiGenerate, geminiImage } from '@/core/gemini/client';
import { indexMessages } from '@/core/sessionIndex';
import { findLast } from '@/core/findLast';
import { nextPixelRatio } from '@/core/perf';
import { followDelay } from '@/services/tts/wordSync';
import { trackAudio, cancelLoop } from '@/services/tts/follow';
import { useSettings } from '@/store/settings';
import { countScenes } from '@/services/storage/scenes';
import { db } from '@/services/storage/db';
import { sizesOf } from '@/services/storage/sizes';
import { storageUsage } from '@/services/storage/usage';
import { putCached } from '@/services/tts/cache';
import { LocalBackend } from '@/features/session/localBackend';
import { newMessages } from './helpers/bigCampaign';

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
const URL_BASE = 'https://generativelanguage.googleapis.com/v1/models/';

describe('cliente de Gemini sin SDK: mismas peticiones que hacía el SDK oficial 3.10', () => {
  const reply = (parts: object[]) => new Response(JSON.stringify({ candidates: [{ content: { parts } }], usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 7 } }));
  it('texto completo: dirección, cabeceras, cuerpo y descarte de los pensamientos', async () => {
    const f = vi.fn(async (_u: string, _i: RequestInit) => reply([{ thought: true, text: 'pienso' }, { text: 'a' }, { text: 'b' }]));
    vi.stubGlobal('fetch', f);
    expect(await geminiGenerate('K', { model: 'gemini-4-hydrogen', system: 'sys', prompt: 'hola', json: true })).toEqual({ text: 'ab', tokensIn: 5, tokensOut: 7 });
    const [url, init] = f.mock.calls[0]!;
    expect(url).toBe(`${URL_BASE}gemini-4-hydrogen:generateContent`);
    expect(init.method).toBe('POST');
    expect(new Headers(init.headers).get('x-goog-api-key')).toBe('K');
    expect(JSON.parse(init.body as string)).toEqual({ contents: [{ parts: [{ text: 'hola' }], role: 'user' }], systemInstruction: { parts: [{ text: 'sys' }], role: 'user' }, generationConfig: { temperature: 0.9, responseMimeType: 'application/json' } });
  });
  it('imagen', async () => {
    const f = vi.fn(async (_u: string, _i: RequestInit) => reply([{ text: 'x' }, { inlineData: { data: 'AAAA', mimeType: 'image/webp' } }]));
    vi.stubGlobal('fetch', f);
    expect(await geminiImage('K', 'm', 'dibuja')).toEqual({ mime: 'image/webp', base64: 'AAAA' });
    expect(JSON.parse(f.mock.calls[0]![1].body as string)).toEqual({ contents: [{ parts: [{ text: 'dibuja' }], role: 'user' }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } });
  });
  it('por partes: cualquier troceo de la red, con acentos partidos por la mitad', async () => {
    const event = (o: object) => `data: ${JSON.stringify(o)}\r\n\r\n`;
    const bytes = new TextEncoder().encode(event({ candidates: [{ content: { parts: [{ text: 'ñan' }] } }] }) + event({ candidates: [{ content: { parts: [{ text: 'dú 🎲' }] } }], usageMetadata: { promptTokenCount: 1, candidatesTokenCount: 2 } }).trimEnd());
    for (const size of [1, 3, 7, 1000]) {
      const f = vi.fn(async (_u: string, _i: RequestInit) => new Response(new ReadableStream({ start(c) { for (let i = 0; i < bytes.length; i += size) c.enqueue(bytes.slice(i, i + size)); c.close(); } })));
      vi.stubGlobal('fetch', f);
      const seen: string[] = [];
      expect(await geminiGenerate('K', { model: 'm', prompt: 'p', onText: (t) => seen.push(t) })).toEqual({ text: 'ñandú 🎲', tokensIn: 1, tokensOut: 2 });
      expect(seen).toEqual(['ñan', 'ñandú 🎲']);
      expect(f.mock.calls[0]![0]).toBe(`${URL_BASE}m:streamGenerateContent?alt=sse`);
    }
  });
  it.each([[429, 'quota'], [503, 'overload'], [404, 'notfound'], [403, 'auth']])('un %i se clasifica como %s, sin clave en el mensaje', async (status, kind) => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: { message: 'detalle', status: 'X' } }), { status })));
    for (const onText of [undefined, () => undefined]) {
      const e = await geminiGenerate('CLAVE', { model: 'm', prompt: 'p', onText }).catch((x: Error) => x);
      expect(classifyError(e)).toBe(kind);
      expect((e as Error).message).toContain('detalle');
      expect((e as Error).message).not.toContain('CLAVE');
    }
  });
  it('un 400 por clave no válida sigue siendo un problema de clave', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: { message: 'API key not valid. Please pass a valid API key.' } }), { status: 400 })));
    expect(classifyError(await geminiGenerate('K', { model: 'm', prompt: 'p' }).catch((x) => x))).toBe('auth');
  });
  it('un aviso de error dentro del flujo no se confunde con una escena', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('data: {"error":{"code":503,"message":"overloaded"}}\n\n')));
    expect(classifyError(await geminiGenerate('K', { model: 'm', prompt: 'p', onText: () => undefined }).catch((x) => x))).toBe('overload');
  });
});

describe('índice de la partida', () => {
  const ms = newMessages(1234);
  it('coincide con recorrer la lista para cada dato', () => {
    for (const messages of [ms, ms.slice(0, 5), ms.slice(0, 1), []]) {
      const x = indexMessages(messages);
      const pub = messages.filter((m) => m.role === 'narrator' && m.visibility === 'public');
      expect(x.lastScene).toBe(pub.filter((m) => m.kind === 'msg').at(-1));
      expect(x.lastNarration).toBe(pub.at(-1));
      expect(x.lastIc).toBe(messages.filter((m) => m.channel === 'ic' && m.visibility === 'public' && m.kind === 'msg').at(-1));
      expect(x.sceneCount).toBe(pub.filter((m) => m.kind === 'msg').length);
      expect(x.scenesIn(2)).toBe(pub.filter((m) => m.chapter === 2).length);
      expect(x.rolledSinceScene).toBe(messages.some((m) => m.kind === 'roll' && m.createdAt > (x.lastScene?.createdAt ?? 0)));
    }
  });
  it('no se recalcula para la misma lista', () => expect(indexMessages(ms)).toBe(indexMessages(ms)));
  it('findLast equivale a buscar al revés', () => {
    expect(findLast([1, 2, 3, 4], (n) => n % 2 === 1)).toBe(3);
    expect(findLast([], () => true)).toBeUndefined();
  });
});

describe('contador de escenas de la portada', () => {
  it('cuenta con el índice, sin leer mensajes, y no mezcla campañas ni privados', async () => {
    const rows = newMessages(100);
    await db.messages.bulkPut([...rows, { ...rows[1]!, id: 'otra', campaignId: 'z' }, { ...rows[1]!, id: 'priv', visibility: 'private' }]);
    expect(await countScenes('c')).toBe(50);
    expect(await countScenes('nada')).toBe(0);
  });
});

describe('resaltado al narrar', () => {
  it('despierta en la palabra siguiente, dentro de unos márgenes', () => {
    expect(followDelay([0, 1, 2], 0.9)).toBe(100);
    expect(followDelay([0, 1, 2], 0.9999)).toBe(24);
    expect(followDelay([0, 1, 9], 1.5)).toBe(250);
    expect(followDelay([0, 1], 5)).toBe(250);
  });
  it('apagado, casi no trabaja mientras suena la voz', () => {
    vi.useFakeTimers();
    const raf = vi.fn();
    vi.stubGlobal('requestAnimationFrame', raf);
    useSettings.setState({ ttsFollow: false });
    let reads = 0;
    trackAudio({ duration: 10, get currentTime() { reads++; return 1; } }, 'una dos tres', 0);
    vi.advanceTimersByTime(5000);
    cancelLoop();
    expect(raf).not.toHaveBeenCalled();
    expect(reads).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('resolución del tablero 3D', () => {
  it('baja si el móvil no llega y nunca de 1', () => {
    expect(nextPixelRatio(2, 58, 60)).toBe(2);
    expect(nextPixelRatio(2, 30, 60)).toBe(1.5);
    expect(nextPixelRatio(1.1, 10, 60)).toBe(1);
    expect(nextPixelRatio(1.5, 28, 30)).toBe(1.5);
  });
});

describe('espacio ocupado', () => {
  it('se calcula con el índice, en orden y sin abrir las imágenes ni el audio', async () => {
    await db.images.clear();
    await db.images.bulkPut([{ key: 'scene:b', blob: 'xx', bytes: 20, createdAt: 2 }, { key: 'scene:a', blob: 'x', bytes: 10, createdAt: 1 }]);
    const read = vi.fn((r: unknown) => r);
    db.images.hook('reading', read);
    expect(await sizesOf(db.images, 'createdAt')).toEqual([{ key: 'scene:a', at: 1, bytes: 10 }, { key: 'scene:b', at: 2, bytes: 20 }]);
    expect((await storageUsage()).find((u) => u.id === 'imagenes')?.bytes).toBe(30);
    expect(read).not.toHaveBeenCalled();
    db.images.hook('reading').unsubscribe(read);
  });
  it('la caché de audio purga lo más antiguo sin leer los demás audios', async () => {
    await db.ttsCache.clear();
    for (const [key, at] of [['viejo', 1], ['medio', 2]] as const) await db.ttsCache.put({ key, blob: new Blob(['12345']), bytes: 5, updatedAt: at });
    const read = vi.fn((r: unknown) => r);
    db.ttsCache.hook('reading', read);
    await putCached('nuevo', new Blob(['12345']), 10);
    expect(read).not.toHaveBeenCalled();
    db.ttsCache.hook('reading').unsubscribe(read);
    expect((await db.ttsCache.toCollection().primaryKeys()).sort()).toEqual(['medio', 'nuevo']);
  });
});

describe('guardar un mensaje en local', () => {
  it('usa una sola transacción y actualiza la campaña', async () => {
    await db.campaigns.put({ id: 'tx', config: {} as never, mode: 'solo', playerIds: [], updatedAt: 1 });
    const tx = vi.spyOn(db, 'transaction');
    const m = await new LocalBackend('tx', 'yo').postMessage({ campaignId: 'tx', channel: 'ic', role: 'player', kind: 'msg', authorId: 'yo', authorName: 'Yo', text: 'hola', visibility: 'public', recipientId: null, chapter: 1 });
    expect(tx).toHaveBeenCalledTimes(1);
    tx.mockRestore();
    expect((await db.messages.get(m.id))?.text).toBe('hola');
    expect((await db.campaigns.get('tx'))!.updatedAt).toBeGreaterThan(1);
  });
});
