import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TTS_MODEL, resetModelCooldowns } from '@/core/models';
import { synthesize } from '@/services/tts/geminiTts';
import { keyRing } from '@/store/runtime';
import { CHANGELOG } from '@/core/changelog';

const KEY = 'AIzaClaveDePrueba_0123456789';
const signal = new AbortController().signal;
const wav = () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/wav', data: 'UklGRg==' } }] } }] }));
const run = () => synthesize({ text: 'Hola.', style: 'taberna' }, 'Charon', signal);

beforeEach(() => {
  resetModelCooldowns();
  vi.spyOn(keyRing, 'available').mockReturnValue([{ id: 'k', label: 'k', key: KEY }]);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('cascada de modelos TTS', () => {
  it('el modelo principal es 3.8 y el texto viaja sin directivas que se leerían en voz alta', async () => {
    expect(TTS_MODEL).toBe('gemini-3.8-flash-tts');
    const spy = vi.fn(async (_u: string, _i?: RequestInit) => wav());
    vi.stubGlobal('fetch', spy);
    await run();
    const body = JSON.parse(String(spy.mock.calls[0]![1]!.body)) as { contents: { parts: { text: string; speechMetadata: { style: string } }[] }[] };
    expect(body.contents[0]!.parts[0]!.text).toBe('Hola.');
    expect(body.contents[0]!.parts[0]!.speechMetadata.style).toContain('taberna');
  });
  it.each([503, 404])('ante %i salta a flash-lite, acepta WAV directo y deja el primero en pausa', async (status) => {
    const spy = vi.fn(async (url: string) => (url.includes('lite') ? wav() : new Response('no', { status })));
    vi.stubGlobal('fetch', spy);
    const blob = await run();
    expect(blob.type).toBe('audio/wav');
    expect(blob.size).toBe(4);
    await run();
    expect(spy.mock.calls.map((c) => c[0].includes('lite'))).toEqual([false, true, true]);
  });
  it('ante 429 prueba el otro modelo y no pausa una clave que ha servido', async () => {
    const exhausted = vi.spyOn(keyRing, 'markExhausted').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.includes('lite') ? wav() : new Response('{}', { status: 429 }))));
    await expect(run()).resolves.toBeInstanceOf(Blob);
    expect(exhausted).not.toHaveBeenCalled();
  });
});

describe('diagnóstico de fallos', () => {
  const failWith = async (res: () => Response) => {
    vi.stubGlobal('fetch', vi.fn(async () => res()));
    return run().then(() => '', (e: Error) => e.message);
  };
  it('incluye modelo y detalle de un error JSON sin exponer clave ni URL', async () => {
    const message = await failWith(() => new Response(JSON.stringify({ error: { message: `Bad key ${KEY} at https://x.test/?key=1 ${'z'.repeat(300)}` } }), { status: 400 }));
    expect(message).toMatch(/^\[gemini-3\.8-flash-tts\] 400: Bad key/);
    expect(message).not.toContain(KEY);
    expect(message).not.toContain('https://');
    expect(message.length).toBeLessThanOrEqual('[gemini-3.8-flash-tts] 400: '.length + 160);
  });
  it('acepta un cuerpo de texto plano', async () => {
    expect(await failWith(() => new Response('Internal boom', { status: 500 }))).toBe('[gemini-3.8-flash-tts] 500: Internal boom');
  });
  it('200 sin audio informa el finishReason', async () => {
    expect(await failWith(() => new Response(JSON.stringify({ candidates: [{ finishReason: 'SAFETY' }] })))).toBe('[gemini-3.8-flash-tts] Sin audio (SAFETY)');
    expect(await failWith(() => new Response('{}'))).toBe('[gemini-3.8-flash-tts] Sin audio (sin motivo)');
  });
});

describe('voz nativa sin lista de voces', () => {
  it('lee con la voz por defecto si getSupportedVoices() rechaza', async () => {
    vi.resetModules();
    const speak = vi.fn(async (_o: Record<string, unknown>) => undefined);
    vi.doMock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true, isPluginAvailable: () => true } }));
    vi.doMock('@capacitor-community/text-to-speech', () => ({ TextToSpeech: { speak, stop: vi.fn(async () => undefined), getSupportedVoices: vi.fn(async () => Promise.reject(new Error('sin voces'))) } }));
    const { useSettings } = await import('@/store/settings');
    useSettings.setState({ ttsAi: false, ttsDeviceVoice: 'voz-guardada' });
    const tts = await import('@/services/tts');
    const problem = vi.fn();
    await tts.speakMessage('m', 'Texto de prueba.', problem);
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak.mock.calls[0]![0]).not.toHaveProperty('voice');
    expect(problem).not.toHaveBeenCalled();
    vi.doUnmock('@capacitor/core');
    vi.doUnmock('@capacitor-community/text-to-speech');
  });
});

describe('versión', () => {
  it('0.4.3 en el changelog', () => expect(CHANGELOG.some((c) => c.version === '0.4.3')).toBe(true));
});
