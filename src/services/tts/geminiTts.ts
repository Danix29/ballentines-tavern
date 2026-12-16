import { TTS_MODELS, isModelCoolingDown, markModelCooldown } from '@/core/models';
import { log } from '@/core/logger';
import { keyRing } from '@/store/runtime';
import { useSettings } from '@/store/settings';
import { cacheKey, getCached, putCached } from './cache';
import { toAudioBlob } from './wav';
import type { TtsContext, TtsProvider, TtsRequest } from './types';

const endpoint = (model: string) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
const TIMEOUT_MS = 30_000;
const MAX_DETAIL = 160;

/** Gemini 3.8 TTS lee `text` al pie de la letra: la interpretación va aparte, en `speechMetadata.style`. */
export const styleFor = (style?: string): string =>
  `narrador de rol en castellano de España, dicción clara y pausas naturales${style ? `; ambientación: ${style}` : ''}`;

interface AudioPayload { candidates?: { finishReason?: string; content?: { parts?: { inlineData?: { data?: string; mimeType?: string } }[] } }[] }

/** Detalle del error para el diagnóstico, sin claves ni URLs (acepta cuerpos que no sean JSON). */
async function errorDetail(res: Response, key: string): Promise<string> {
  let detail = '';
  try {
    const body = await res.text();
    detail = body;
    detail = (JSON.parse(body) as { error?: { message?: string } }).error?.message ?? body;
  } catch {
    /* cuerpo ilegible o no JSON: se usa lo leído */
  }
  const clean = detail.split(key).join('[clave]').replace(/https?:\/\/\S+/g, '[url]').replace(/AIza[\w-]+/g, '[clave]').replace(/\s+/g, ' ').trim();
  return clean.slice(0, MAX_DETAIL) || 'sin detalle';
}

/** Síntesis en cascada de modelos con rotación de claves BYOK. La clave viaja en cabecera, nunca en la URL ni en los registros. */
export async function synthesize(req: TtsRequest, voiceName: string, signal: AbortSignal): Promise<Blob> {
  const keys = keyRing.available('tts');
  const invalid = new Set<string>();
  const limited = new Set<string>();
  let succeededWith = '';
  let lastError = new Error(keys.length ? 'Los modelos de voz están en pausa' : 'No hay ninguna clave disponible para la voz');
  try {
    for (const model of TTS_MODELS) {
      if (isModelCoolingDown(model)) continue;
      for (const k of keys.filter((x) => !invalid.has(x.id))) {
        const res = await fetch(endpoint(model), {
          method: 'POST',
          signal,
          headers: { 'content-type': 'application/json', 'x-goog-api-key': k.key },
          body: JSON.stringify({
            contents: [{ parts: [{ text: req.text, speechMetadata: { style: styleFor(req.style) } }] }],
            generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } } },
          }),
        });
        if (res.ok) {
          const candidate = ((await res.json()) as AudioPayload).candidates?.[0];
          const part = candidate?.content?.parts?.find((p) => p.inlineData?.data);
          if (!part?.inlineData?.data) throw new Error(`[${model}] Sin audio (${candidate?.finishReason ?? 'sin motivo'})`);
          succeededWith = k.id;
          return toAudioBlob(part.inlineData.data, part.inlineData.mimeType ?? 'audio/wav');
        }
        lastError = new Error(`[${model}] ${res.status}: ${await errorDetail(res, k.key)}`);
        if (res.status === 429) limited.add(k.id);
        else if (res.status === 401) {
          invalid.add(k.id);
          keyRing.markInvalid(k.id);
        } else if (res.status === 403) {
          // Puede ser solo falta de permiso para el modelo de voz: no invalida la clave para el Director.
          invalid.add(k.id);
          keyRing.markExhausted(k.id, 60 * 60_000, 'tts');
        } else if (res.status === 404 || res.status === 410 || res.status === 503) {
          markModelCooldown(model);
          break; // siguiente modelo
        } else throw lastError;
      }
    }
    throw lastError;
  } finally {
    // La cuota es por modelo: solo se pausa una clave que no haya servido en ninguno.
    limited.forEach((id) => id !== succeededWith && keyRing.markExhausted(id, undefined, 'tts'));
  }
}

let controller: AbortController | null = null;
let release: (() => void) | null = null;

/** WAV mudo mínimo: reproducirlo dentro del gesto deja el elemento autorizado para el audio que llega tras la red. */
const SILENCE = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAwF0AAIC7AAACABAAZGF0YQIAAAAAAA==';
let player: HTMLAudioElement | null = null;
const element = (): HTMLAudioElement => (player instanceof Audio ? player : (player = new Audio()));

function unlockAudio(): void {
  const audio = element();
  audio.src = SILENCE;
  void audio.play()?.catch(() => undefined);
}

function play(blob: Blob, ctx: TtsContext): Promise<void> {
  const url = URL.createObjectURL(blob);
  const audio = element();
  audio.src = url;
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
  prime: unlockAudio,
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
        if (controller === own) controller = null;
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
