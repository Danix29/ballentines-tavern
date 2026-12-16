import 'fake-indexeddb/auto';
import fs from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handoffOfflineRunToAI, settingsActionFor } from '@/features/stories/aiAdapter';
import { choose, createRun } from '@/features/stories/offlineEngine';
import { pregen } from '@/features/stories/pregen';
import { parseAndValidateCartridge } from '@/core/schemas/story';
import { needsOpening } from '@/core/opening';
import { pcm16ToWav, toAudioBlob } from '@/services/tts/wav';
import { cacheKey, getCached, putCached, ttsCacheBytes } from '@/services/tts/cache';
import { nativeChunks, speakMessage, stopSpeaking, useTts } from '@/services/tts';
import { db } from '@/services/storage/db';
import { exportBackup } from '@/services/storage/backup';
import { keyRing } from '@/store/runtime';
import { useSettings } from '@/store/settings';
import { triggerDirector } from '@/features/session/turnService';
import { CHANGELOG } from '@/core/changelog';

vi.mock('@/features/session/turnService', () => ({ triggerDirector: vi.fn(async () => 'done'), collectPendingInput: vi.fn(), directorDeps: vi.fn(), cancelTurn: vi.fn() }));

const cart = () => parseAndValidateCartridge(fs.readFileSync('public/stories/la-ultima-ronda.json', 'utf8'));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('handoff sin turno automático', () => {
  it('las opciones filtradas del nodo son sugerencias de la última escena del Director', async () => {
    vi.spyOn(keyRing, 'hasAny').mockReturnValue(true);
    const c = cart();
    let run = createRun(c, pregen('d', 'Ana'));
    run = choose(c, run, 'sala'); // nodo con opciones condicionadas por marcas
    const id = await handoffOfflineRunToAI({ ...run, flags: ['testigo'] }, c);
    const messages = await db.messages.where('campaignId').equals(id).sortBy('createdAt');
    const last = messages.filter((m) => m.role === 'narrator').at(-1)!;
    const labels = c.nodes.sala!.choices.filter((x) => x.id !== 'barra').map((x) => x.label);
    expect(last.meta?.suggestedActions).toEqual(labels);
    expect(needsOpening(messages)).toBe(false);
    expect(triggerDirector).not.toHaveBeenCalled();
  });
  it('solo una campaña sin narración regenera la apertura', () => {
    expect(needsOpening([])).toBe(true);
    expect(needsOpening([{ role: 'player', visibility: 'public' }])).toBe(true);
    expect(needsOpening([{ role: 'narrator', visibility: 'public' }, { role: 'player', visibility: 'public' }])).toBe(false);
  });
});

describe('Ir a Ajustes solo con red y sin clave', () => {
  it('sin red nunca se adjunta, aunque falte la clave', () => {
    vi.spyOn(keyRing, 'hasAny').mockReturnValue(false);
    vi.stubGlobal('navigator', { onLine: false });
    expect(settingsActionFor(() => undefined)).toBeUndefined();
    vi.stubGlobal('navigator', { onLine: true });
    expect(settingsActionFor(() => undefined)?.label).toBe('Ir a Ajustes');
    vi.spyOn(keyRing, 'hasAny').mockReturnValue(true);
    expect(settingsActionFor(() => undefined)).toBeUndefined();
    expect(fs.readFileSync('src/features/stories/StoryPlayer.tsx', 'utf8')).toContain('settingsActionFor(onOpenSettings)');
  });
});

describe('PCM a WAV', () => {
  it('cabecera RIFF/WAVE de 44 bytes, 24000 Hz, mono 16 bits', () => {
    const wav = pcm16ToWav(new Uint8Array([1, 2, 3, 4]));
    const v = new DataView(wav.buffer);
    const tag = (at: number) => String.fromCharCode(...wav.slice(at, at + 4));
    expect(wav.length).toBe(48);
    expect([tag(0), tag(8), tag(36)]).toEqual(['RIFF', 'WAVE', 'data']);
    expect(v.getUint16(22, true)).toBe(1);
    expect(v.getUint32(24, true)).toBe(24000);
    expect(v.getUint16(34, true)).toBe(16);
    expect(v.getUint32(40, true)).toBe(4);
    expect([...wav.slice(44)]).toEqual([1, 2, 3, 4]);
  });
  it('respeta formatos reproducibles y rechaza los desconocidos', () => {
    expect(toAudioBlob('AAAA', 'audio/mpeg').type).toBe('audio/mpeg');
    expect(toAudioBlob('AAAA', 'audio/L16;codec=pcm;rate=24000').size).toBe(47);
    expect(() => toAudioBlob('AAAA', 'video/mp4')).toThrow(/no admitido/);
  });
});

describe('caché de voz LRU', () => {
  beforeEach(() => db.ttsCache.clear());
  it('purga lo más antiguo al superar el tope', async () => {
    const blob = () => new Blob([new Uint8Array(40)]);
    let now = 1000;
    vi.spyOn(Date, 'now').mockImplementation(() => ++now);
    await putCached('a', blob(), 100);
    await putCached('b', blob(), 100);
    await getCached('a'); // 'a' pasa a ser la más reciente
    await putCached('c', blob(), 100);
    expect((await db.ttsCache.toArray()).map((r) => r.key).sort()).toEqual(['a', 'c']);
    expect(await ttsCacheBytes()).toBe(80);
  });
  it('no entra en las copias de seguridad', async () => {
    expect(Object.keys((JSON.parse(await exportBackup()) as { data: object }).data)).not.toContain('ttsCache');
  });
});

describe('cascada: caché, Gemini, voz del dispositivo', () => {
  const spoken: string[] = [];
  const played: string[] = [];
  beforeEach(async () => {
    await db.ttsCache.clear();
    spoken.length = 0;
    played.length = 0;
    useSettings.setState({ ttsAi: true, ttsGeminiVoice: 'Charon' });
    vi.spyOn(keyRing, 'hasAny').mockReturnValue(true);
    vi.spyOn(keyRing, 'available').mockReturnValue([{ id: 'k', label: 'k', key: 'clave-de-prueba' }]);
    vi.stubGlobal('Audio', class {
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      src = '';
      play() {
        if (!this.src.startsWith('data:')) played.push(this.src);
        else return Promise.resolve();
        setTimeout(() => this.onended?.(), 0);
        return Promise.resolve();
      }
      pause() {}
    });
    const synth = { getVoices: () => [{ lang: 'es-ES', voiceURI: 'v', name: 'v' }], cancel: vi.fn(), speak: (u: { text: string; onstart?: () => void; onend?: () => void }) => { spoken.push(u.text); u.onstart?.(); u.onend?.(); } };
    vi.stubGlobal('window', { speechSynthesis: synth });
    vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(readonly text: string) {} });
  });
  const audioResponse = () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/L16;rate=24000', data: 'AAAA' } }] } }] }));

  it('llama a Gemini con la voz elegida, cachea y repite sin red', async () => {
    const fetchSpy = vi.fn(async (_url: string, _init?: RequestInit) => audioResponse());
    vi.stubGlobal('fetch', fetchSpy);
    await speakMessage('m', 'La noche es larga.', () => undefined);
    expect(fetchSpy.mock.calls[0]![0]).not.toContain('clave-de-prueba');
    expect(String(fetchSpy.mock.calls[0]![1]!.body)).toContain('Charon');
    expect(await db.ttsCache.get(await cacheKey('Charon', '', 'La noche es larga.'))).toBeDefined();
    vi.stubGlobal('navigator', { onLine: false });
    await speakMessage('m', 'La noche es larga.', () => undefined);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(played).toHaveLength(2);
    expect(spoken).toHaveLength(0);
    expect(useTts.getState()).toMatchObject({ speakingId: null, phase: 'idle' });
  });
  it('ante cuota agotada cae a la voz del dispositivo sin avisar de error', async () => {
    const exhausted = vi.spyOn(keyRing, 'markExhausted').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 429 })));
    const problem = vi.fn();
    await speakMessage('m', 'Texto sin audio.', problem);
    expect(exhausted).toHaveBeenCalledWith('k', undefined, 'tts');
    expect(spoken).toEqual(['Texto sin audio.']);
    expect(problem).not.toHaveBeenCalled();
  });
  it('detener mientras se prepara cancela la petición y no suena nada', async () => {
    vi.stubGlobal('fetch', vi.fn((_u: string, init: RequestInit) => new Promise((_r, reject) => init.signal!.addEventListener('abort', () => reject(new Error('abortado'))))));
    const p = speakMessage('m', 'Algo largo.', () => undefined);
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(useTts.getState().phase).toBe('loading');
    stopSpeaking();
    await p;
    expect([...played, ...spoken]).toHaveLength(0);
  });
});

describe('troceado nativo y versión', () => {
  it('mantiene párrafos completos y solo parte los desmesurados', () => {
    const paragraph = 'Una frase de taberna bastante normal. '.repeat(20).trim();
    expect(nativeChunks(paragraph)).toEqual([paragraph]);
    expect(nativeChunks(`${paragraph}\n\n${paragraph}`)).toHaveLength(1);
    const huge = 'Otra frase más. '.repeat(400);
    const parts = nativeChunks(huge);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.every((p) => p.length <= 2400 && p.endsWith('.'))).toBe(true);
  });
  it('0.4.2 en el changelog', () => expect(CHANGELOG.some((c) => c.version === '0.4.2')).toBe(true));
});
