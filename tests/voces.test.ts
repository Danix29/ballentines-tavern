import { afterEach, describe, expect, it, vi } from 'vitest';
import { castSegments, voiceCue } from '@/core/voices';

const CAST = ['Marta la Tabernera', 'El Cuervo', 'Bruno'];
const who = (t: string) => castSegments(t, CAST).filter((s) => s.speaker).map((s) => [s.speaker, s.text.trim()]);

describe('reparto de voces', () => {
  it('los tramos reconstruyen el texto exacto', () => {
    for (const t of ['—Vete —dijo Marta—. Ya.\n\nLlueve. «Calla», gruñó Bruno. "¿Eh?"', '', '— —', 'Sin diálogo.']) expect(castSegments(t, CAST).map((s) => s.text).join('')).toBe(t);
  });
  it('raya: el inciso lo lee el narrador', () => {
    expect(who('—Vete —dijo Marta—. No vuelvas.')).toEqual([['Marta la Tabernera', '—Vete'], ['Marta la Tabernera', '—. No vuelvas.']]);
  });
  it('comillas, con el nombre antes o después', () => {
    expect(who('«Calla», gruñó Bruno.')).toEqual([['Bruno', '«Calla»']]);
    expect(who('Bruno golpea la mesa: «Calla».')).toEqual([['Bruno', '«Calla».']]);
  });
  it('dos personajes en el mismo párrafo', () => {
    expect(who('«Hola», dice Marta. «Fuera», responde el Cuervo.').map((x) => x[0])).toEqual(['Marta la Tabernera', 'El Cuervo']);
  });
  it('sin nombre claro lo lee el narrador; a quien se nombra dentro del diálogo no habla', () => {
    expect(who('«Bruno, corre».')).toEqual([]);
    expect(who('«Hola», dice alguien. Martana calla.')).toEqual([]);
  });
  it('un texto con mucho diálogo no dispara decenas de peticiones', () => {
    expect(castSegments('«Hola», dice Bruno. '.repeat(40), CAST).length).toBeLessThanOrEqual(12);
  });
  it('cada personaje conserva su voz y no usa la del narrador', () => {
    expect(voiceCue('Bruno', 'Charon')).toEqual(voiceCue('Bruno', 'Charon'));
    for (const n of CAST) for (const v of ['Charon', 'Kore', 'Aoede', 'Fenrir', 'Orus']) expect(voiceCue(n, v).gemini).not.toBe(v);
  });
});

describe('lectura con reparto', () => {
  afterEach(() => { vi.doUnmock('@capacitor/core'); vi.doUnmock('@capacitor-community/text-to-speech'); vi.resetModules(); });
  const setup = async (npcVoices: boolean, failAt = -1) => {
    vi.resetModules();
    const speak = vi.fn(async (_o: { text: string; pitch: number }) => { if (speak.mock.calls.length === failAt) throw new Error('motor'); });
    vi.doMock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true, isPluginAvailable: () => true } }));
    vi.doMock('@capacitor-community/text-to-speech', () => ({ TextToSpeech: { speak, stop: vi.fn(async () => undefined), getSupportedVoices: vi.fn(async () => ({ voices: [] })) } }));
    const { useSettings } = await import('@/store/settings');
    useSettings.setState({ ttsAi: false, ttsNpcVoices: npcVoices });
    return { speak, tts: await import('@/services/tts') };
  };
  const TEXT = 'Llueve. «Calla», gruñó Bruno. Fin.';
  it('cambia el tono solo en la frase del personaje y termina en reposo', async () => {
    const { speak, tts } = await setup(true);
    await tts.speakMessage('m', TEXT, vi.fn(), { cast: CAST });
    const p = speak.mock.calls.map((c) => c[0].pitch);
    expect(p).toHaveLength(3);
    expect(speak.mock.calls[2]![0].text).toBe('gruñó Bruno. Fin.');
    expect(p[0]).toBe(p[2]);
    expect(p[1]).not.toBe(p[0]);
    expect(tts.useTts.getState().speakingId).toBeNull();
  });
  it('apagado, lee todo seguido', async () => {
    const { speak, tts } = await setup(false);
    await tts.speakMessage('m', TEXT, vi.fn(), { cast: CAST });
    expect(speak).toHaveBeenCalledTimes(1);
  });
  it('si el motor falla, avisa una vez y no sigue', async () => {
    const { speak, tts } = await setup(true, 2);
    const problem = vi.fn();
    await tts.speakMessage('m', TEXT, problem, { cast: CAST });
    expect(speak).toHaveBeenCalledTimes(2);
    expect(problem).toHaveBeenCalledTimes(1);
    expect(tts.useTts.getState().speakingId).toBeNull();
  });
});
