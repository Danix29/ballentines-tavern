import { TTS_MODEL, isModelCoolingDown, markModelCooldown } from '@/core/models';
import { log } from '@/core/logger';
import { keyRing } from '@/store/runtime';
import { useSettings } from '@/store/settings';
import { cacheKey, getCached, putCached } from './cache';
import { toAudioBlob } from './wav';
import type { TtsContext, TtsProvider, TtsRequest } from './types';

const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${TTS_MODEL}:generateContent`;
const TIMEOUT_MS = 30_000;

export const directive = (style?: string): string =>
  `Lee en castellano de España como narrador de una partida de rol: dicción clara, pausas naturales${style ? ` y un tono acorde a esta ambientación: ${style}` : ''}. Di solo el texto siguiente.\n\n`;

interface AudioPayload { candidates?: { content?: { parts?: { inlineData?: { data?: string; mimeType?: string } }[] } }[] }

/** Síntesis con rotación de claves BYOK. La clave viaja en cabecera, nunca en la URL ni en los registros. */
export async function synthesize(req: TtsRequest, voiceName: string, signal: AbortSignal): Promise<Blob> {
  if (isModelCoolingDown(TTS_MODEL)) throw new Error('El modelo de voz está en pausa');
  let lastError = new Error('No hay ninguna clave disponible para la voz');
  for (const k of keyRing.available('text')) {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      signal,
      headers: { 'content-type': 'application/json', 'x-goog-api-key': k.key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: directive(req.style) + req.text }] }],
        generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } } },
      }),
    });
    if (res.ok) {
      const part = ((await res.json()) as AudioPayload).candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      if (!part?.inlineData?.data) throw new Error('Gemini no devolvió audio');
      return toAudioBlob(part.inlineData.data, part.inlineData.mimeType ?? 'audio/L16;rate=24000');
    }
    lastError = new Error(`Voz de Gemini no disponible (${res.status})`);
    if (res.status === 429) keyRing.markExhausted(k.id);
    else if (res.status === 401 || res.status === 403) keyRing.markInvalid(k.id);
    else {
      if (res.status === 503) markModelCooldown(TTS_MODEL);
      break;
    }
  }
  throw lastError;
}

let controller: AbortController | null = null;
let release: (() => void) | null = null;

function play(blob: Blob, ctx: TtsContext): Promise<void> {
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  return new Promise<void>((resolve, reject) => {
    const finish = (error?: Error) => {
      release = null;
      audio.onended = audio.onerror = null;
      audio.pause();
      URL.revokeObjectURL(url);
      if (error) reject(error);
      else resolve();
    };
    release = () => finish();
    audio.onended = () => finish();
    audio.onerror = () => finish(new Error('No se pudo reproducir el audio'));
    audio.play().then(ctx.onPlaying).catch((e: Error) => release && finish(e));
  });
}

/** Capa 1: caché local y, si hace falta, Gemini TTS. Lanza para que la cascada pase a la voz del dispositivo. */
export const geminiProvider: TtsProvider = {
  id: 'gemini',
  isAvailable: () => (useSettings.getState().ttsAi ?? true) && typeof Audio !== 'undefined',
  async speak(req, ctx) {
    const voice = useSettings.getState().ttsGeminiVoice || 'Charon';
    const key = await cacheKey(voice, req.style ?? '', req.text);
    let blob = await getCached(key);
    if (ctx.isStale()) return;
    if (!blob) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new Error('Sin conexión');
      if (!keyRing.hasAny()) throw new Error('Sin API Key');
      const own = new AbortController();
      controller = own;
      const timeout = setTimeout(() => own.abort(), TIMEOUT_MS);
      try {
        blob = await synthesize(req, voice, own.signal);
      } finally {
        clearTimeout(timeout);
      }
      await putCached(key, blob).catch((e: Error) => log.warn('tts', 'No se pudo guardar el audio en caché', e.message));
      if (ctx.isStale()) return;
    }
    await play(blob, ctx);
  },
  stop() {
    controller?.abort();
    controller = null;
    release?.();
  },
};
