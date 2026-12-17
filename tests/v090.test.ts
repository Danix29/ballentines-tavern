import 'fake-indexeddb/auto';
import fs from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { piperChunks, speakMessage, stopSpeaking, useTts } from '@/services/tts';
import { setWorkerFactory, type SynthWorker } from '@/services/tts/piperTts';
import { ENGINE, VOICES } from '@/services/tts/piper/assets';
import { deleteVoice, downloadVoice, isDownloaded, pendingBytes, usedBytes, VOICE_CACHE } from '@/services/tts/piper/store';
import { db } from '@/services/storage/db';
import { keyRing } from '@/store/runtime';
import { useSettings } from '@/store/settings';
import { exportBackup } from '@/services/storage/backup';
import { CHANGELOG } from '@/core/changelog';

const LIGHT = VOICES[0]!;

/** Cache Storage en memoria. */
function memoryCaches() {
  const store = new Map<string, unknown>();
  const cache = { match: async (u: string) => (store.has(u) ? {} : undefined), put: async (u: string, r: unknown) => void store.set(u, r), delete: async (u: string) => store.delete(u) };
  return { store, api: { open: async () => cache, keys: async () => [VOICE_CACHE] } };
}
const downloaded = (store: Map<string, unknown>) => [...Object.values(ENGINE), LIGHT.model, LIGHT.config].forEach((a) => store.set(a.url, {}));

describe('cadena Gemini, Piper y voz del sistema', () => {
  const played: string[] = [];
  const spoken: string[] = [];
  let synth: string[] = [];
  let fail = false;
  let playMs = 1;
  let store: Map<string, unknown>;
  const worker = (): SynthWorker => {
    const w: SynthWorker = {
      onmessage: null,
      onerror: null,
      terminate: vi.fn(),
      postMessage: (m: unknown) => {
        const { id, text } = m as { id: number; text: string };
        synth.push(text);
        setTimeout(() => w.onmessage?.call(w as Worker, { data: fail ? { id, error: 'sin memoria' } : { id, wav: new ArrayBuffer(48) } } as MessageEvent), 1);
      },
    };
    return w;
  };
  let onLine = true;

  beforeEach(async () => {
    await db.ttsCache.clear();
    played.length = spoken.length = 0;
    synth = [];
    fail = false;
    onLine = true;
    playMs = 1;
    const mem = memoryCaches();
    store = mem.store;
    vi.stubGlobal('caches', mem.api);
    vi.stubGlobal('navigator', { get onLine() { return onLine; } });
    vi.stubGlobal('Audio', class {
      src = '';
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      play() {
        if (!this.src.startsWith('data:')) {
          played.push(this.src);
          setTimeout(() => this.onended?.(), playMs);
        }
        return Promise.resolve();
      }
      pause() {}
    });
    const speech = { getVoices: () => [{ lang: 'es-ES', voiceURI: 'v', name: 'v' }], cancel: vi.fn(), speak: (u: { text: string; onstart?: () => void; onend?: () => void }) => { spoken.push(u.text); u.onstart?.(); u.onend?.(); } };
    vi.stubGlobal('window', { speechSynthesis: speech });
    vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(readonly text: string) {} });
    vi.stubGlobal('Worker', class {});
    useSettings.setState({ ttsAi: true, ttsPiperVoice: LIGHT.id });
    vi.spyOn(keyRing, 'hasAny').mockReturnValue(true);
    vi.spyOn(keyRing, 'available').mockReturnValue([{ id: 'k', label: 'k', key: 'clave' }]);
    setWorkerFactory(worker);
  });
  afterEach(() => {
    stopSpeaking();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const gemini = () => vi.fn(async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/wav', data: 'UklGRg==' } }] } }] })));

  it('con red y clave habla Gemini', async () => {
    downloaded(store);
    const fetchSpy = gemini();
    vi.stubGlobal('fetch', fetchSpy);
    await speakMessage('m', 'Con red.', () => undefined);
    expect(fetchSpy).toHaveBeenCalled();
    expect(synth).toEqual([]);
    expect(spoken).toEqual([]);
  });
  it('en modo avión con la voz descargada habla Piper, y repetir usa la caché', async () => {
    downloaded(store);
    onLine = false;
    await speakMessage('m', 'En modo avión.', () => undefined);
    await speakMessage('m', 'En modo avión.', () => undefined);
    expect(synth).toEqual(['En modo avión.']);
    expect(played).toHaveLength(2);
    expect(spoken).toEqual([]);
    expect(useTts.getState()).toMatchObject({ speakingId: null, phase: 'idle' });
  });
  it('en modo avión sin Piper habla la voz del sistema', async () => {
    useSettings.setState({ ttsPiperVoice: '' });
    onLine = false;
    await speakMessage('m', 'Sin voz descargada.', () => undefined);
    expect(spoken).toEqual(['Sin voz descargada.']);
    expect(synth).toEqual([]);
  });
  it('un error del motor cae a la voz del sistema sin avisar de error', async () => {
    downloaded(store);
    onLine = false;
    fail = true;
    const problem = vi.fn();
    await speakMessage('m', 'El motor falla.', problem);
    expect(spoken).toEqual(['El motor falla.']);
    expect(problem).not.toHaveBeenCalled();
  });
  it('detener a mitad de la cola no reproduce lo pendiente', async () => {
    downloaded(store);
    onLine = false;
    const long = 'Una frase de la taberna bastante larga para llenar un bloque entero de narración. '.repeat(12);
    const total = piperChunks(long).length;
    playMs = 200; // da tiempo a detener mientras suena el primero
    const reading = speakMessage('m', long, () => undefined);
    await vi.waitFor(() => expect(played.length).toBeGreaterThan(0));
    stopSpeaking();
    await reading;
    const afterStop = played.length;
    await new Promise((r) => setTimeout(r, 30));
    expect(played.length).toBe(afterStop);
    expect(afterStop).toBeLessThan(total);
    expect(spoken).toEqual([]);
  });
});

describe('troceado de Piper', () => {
  it('bloques de como mucho 260 caracteres, sin perder texto', () => {
    const text = 'La niebla se pega a los cristales y nadie quiere salir. '.repeat(20) + 'palabra '.repeat(80);
    const parts = piperChunks(text);
    expect(parts.length).toBeGreaterThan(4);
    expect(parts.every((p) => p.length <= 260)).toBe(true);
    expect(parts.join(' ').replace(/\s+/g, '')).toBe(text.replace(/\s+/g, ''));
  });
});

describe('descarga y borrado de voces', () => {
  const body = new TextEncoder().encode('modelo');
  const digest = async () => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', body)), (b) => b.toString(16).padStart(2, '0')).join('');
  const originals = [...Object.values(ENGINE), LIGHT.model, LIGHT.config].map((a) => ({ a, bytes: a.bytes, sha256: a.sha256 }));
  let store: Map<string, unknown>;

  beforeEach(async () => {
    const mem = memoryCaches();
    store = mem.store;
    vi.stubGlobal('caches', mem.api);
    const sha = await digest();
    for (const { a } of originals) Object.assign(a, { bytes: body.length, sha256: sha });
  });
  afterEach(() => {
    for (const { a, bytes, sha256 } of originals) Object.assign(a, { bytes, sha256 });
    vi.unstubAllGlobals();
  });

  it('descarga con progreso, verifica, cuenta el espacio y borra', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(body)));
    const progress: [number, number][] = [];
    expect(await pendingBytes(LIGHT.id)).toBe(body.length * 6);
    await downloadVoice(LIGHT.id, new AbortController().signal, (d, t) => progress.push([d, t]));
    expect(await isDownloaded(LIGHT.id)).toBe(true);
    expect(progress.at(-1)).toEqual([body.length * 6, body.length * 6]);
    expect(await usedBytes()).toBe(body.length * 6);
    await deleteVoice(LIGHT.id);
    expect(store.size).toBe(0);
  });
  it('rechaza un archivo que no coincide y respeta la cancelación', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(new TextEncoder().encode('otro!!'))));
    await expect(downloadVoice(LIGHT.id, new AbortController().signal, () => undefined)).rejects.toThrow(/dañada/);
    expect(store.size).toBe(0);
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: RequestInit) => {
      init.signal!.throwIfAborted();
      return new Response(body);
    }));
    const c = new AbortController();
    c.abort();
    await expect(downloadVoice(LIGHT.id, c.signal, () => undefined)).rejects.toThrow();
    expect(await isDownloaded(LIGHT.id)).toBe(false);
  });
});

describe('ajustes, caché y versión', () => {
  it('las voces están fijadas, no se empaquetan y la interfaz no usa jerga', async () => {
    for (const a of [...Object.values(ENGINE), ...VOICES.flatMap((v) => [v.model, v.config])]) {
      expect(a.url).toMatch(/^https:\/\//);
      expect(a.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
    expect(fs.readdirSync('public', { recursive: true }).some((f) => String(f).endsWith('.onnx'))).toBe(false);
    vi.stubGlobal('caches', memoryCaches().api);
    vi.stubGlobal('Worker', class {});
    const { OfflineVoice } = await import('@/features/settings/OfflineVoice');
    const visible = renderToStaticMarkup(createElement(OfflineVoice)).replace(/<[^>]*>/g, ' ');
    expect(visible).toMatch(/Voz sin conexión[\s\S]*Voz rápida[\s\S]*28 MB[\s\S]*Voz natural[\s\S]*63 MB/);
    expect(visible).not.toMatch(/wasm|onnx|piper|worker|modelo/i);
    vi.unstubAllGlobals();
  });
  it('el Service Worker no borra las voces al actualizar y la copia no las incluye', async () => {
    expect(fs.readFileSync('public/sw.js', 'utf8')).toContain('/^bt-\\d/.test(k)');
    expect(/^bt-\d/.test(VOICE_CACHE)).toBe(false);
    expect(await exportBackup()).not.toContain(VOICE_CACHE);
  });
  it('0.9.0', () => expect(CHANGELOG.some((c) => c.version === '0.9.0')).toBe(true));
});
