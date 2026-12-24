import { create } from 'zustand';
import { log } from '@/core/logger';
import { geminiProvider } from './geminiTts';
import { unlockAudio } from './player';
import { useSettings } from '@/store/settings';
import { speakDevice, stopDevice } from './nativeTts';
import { beginFollow, endFollow } from './follow';
import { castSegments, voiceCue } from '@/core/voices';
import { countWords } from './wordSync';
import type { TtsContext, TtsProvider, TtsRequest } from './types';

export { NO_VOICE_MESSAGE, listSpanishVoices, ttsAvailable } from './nativeTts';
export { chunkText, nativeChunks, piperChunks, splitSpeech } from './text';

export type TtsPhase = 'idle' | 'loading' | 'playing';
export const useTts = create<{ speakingId: string | null; phase: TtsPhase }>(() => ({ speakingId: null, phase: 'idle' }));

/** La voz sin conexión se carga solo al usarla: su código no entra en el arranque. */
let loaded: TtsProvider | null = null;
const offlineProvider: TtsProvider = {
  id: 'piper',
  isAvailable: () => !!useSettings.getState().ttsPiperVoice && typeof Audio !== 'undefined',
  prime: unlockAudio,
  async speak(req, ctx) {
    loaded ??= (await import('./piperTts')).piper;
    if (ctx.isStale()) return;
    await loaded.speak(req, ctx);
  },
  stop: () => loaded?.stop(),
};

/** Capas con audio propio, en orden de preferencia. La del dispositivo es siempre el último recurso. */
const PROVIDERS: TtsProvider[] = [geminiProvider, offlineProvider];
let runId = 0;

const idle = () => {
  endFollow();
  useTts.setState({ speakingId: null, phase: 'idle' });
};

export function stopSpeaking(): void {
  runId++; // invalida lecturas en curso, incluidas las que aún esperan red o voces
  PROVIDERS.forEach((p) => p.stop());
  stopDevice();
  idle();
}

/** Tramos de lectura: uno solo, o uno por voz si el reparto está activado. */
function requestsFor(text: string, opts: { style?: string; cast?: readonly string[] }): TtsRequest[] {
  const s = useSettings.getState();
  if (!s.ttsNpcVoices || !opts.cast?.length) return [{ text, style: opts.style }];
  let wordOffset = 0;
  return castSegments(text, opts.cast).map((seg) => {
    const req: TtsRequest = { text: seg.text.replace(/^[^\p{L}\p{N}«"“¿¡]+/u, ''), style: opts.style, wordOffset, cue: seg.speaker ? voiceCue(seg.speaker, s.ttsGeminiVoice || 'Charon') : undefined };
    wordOffset += countWords(seg.text);
    return req;
  }).filter((r) => r.text.trim());
}

/** Lee un tramo con la primera capa disponible; `false` si no se debe seguir. */
async function readWithAudio(req: TtsRequest, next: TtsRequest | undefined, ctx: TtsContext): Promise<boolean> {
  for (const provider of PROVIDERS.filter((p) => p.isAvailable())) {
    try {
      const reading = provider.speak(req, ctx);
      if (next) provider.prepare?.(next);
      await reading;
      return true;
    } catch (e) {
      if (ctx.isStale()) return false;
      log.warn('tts', `Capa ${provider.id} no disponible, se prueba la siguiente voz`, (e as Error).message);
    }
  }
  return false;
}

/** Lee (o detiene, con un segundo toque) un mensaje. Nunca falla en silencio: en último término llama a `onProblem`. */
export async function speakMessage(id: string, text: string, onProblem: (msg: string) => void, opts: { style?: string; /** Nombres que pueden hablar con voz propia. */ cast?: readonly string[] } = {}): Promise<void> {
  if (useTts.getState().speakingId === id) return stopSpeaking();
  stopSpeaking();
  if (!text.trim()) return;
  const myRun = ++runId;
  const isStale = () => myRun !== runId;
  const ctx = { isStale, onPlaying: () => !isStale() && useTts.setState({ phase: 'playing' }) };
  const done = () => !isStale() && idle();
  useTts.setState({ speakingId: id, phase: 'loading' });
  beginFollow(id, text);
  PROVIDERS.forEach((p) => p.isAvailable() && p.prime?.());
  const reqs = requestsFor(text, opts);
  for (const [i, req] of reqs.entries()) {
    const last = i === reqs.length - 1;
    const read = await readWithAudio(req, reqs[i + 1], ctx);
    if (isStale()) return;
    if (read) continue;
    if (last) return speakDevice(req, ctx, done, onProblem);
    let failed = false;
    await new Promise<void>((resolve) => {
      // `onProblem` llega justo después de `onDone`: se resuelve en la siguiente vuelta para verlo.
      void speakDevice(req, ctx, () => setTimeout(resolve, 0), (m) => { failed = true; onProblem(m); setTimeout(resolve, 0); });
    });
    if (isStale()) return;
    if (failed) break;
  }
  done();
}
