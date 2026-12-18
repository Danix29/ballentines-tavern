import { log } from '@/core/logger';
import { useSettings } from '@/store/settings';
import { cacheKey, getCached, putCached } from './cache';
import { playBlob, stopPlayer } from './player';
import { isDownloaded } from './piper/store';
import type { SynthRequest, SynthResponse } from './piper/worker';
import { piperChunks } from './text';
import { cancelLoop, trackAudio } from './follow';
import { countWords } from './wordSync';
import type { TtsContext, TtsProvider, TtsRequest } from './types';

const CHUNK_TIMEOUT_MS = 90_000;

export type SynthWorker = Pick<Worker, 'postMessage' | 'terminate' | 'onmessage' | 'onerror'>;
const createWorker = (): SynthWorker => new Worker(new URL('./piper/worker.ts', import.meta.url), { type: 'module' });

let factory = createWorker;
let worker: SynthWorker | null = null;
let nextId = 0;
const pending = new Map<number, { resolve: (wav: ArrayBuffer) => void; reject: (e: Error) => void }>();

/** Para pruebas: sustituye el Web Worker. */
export const setWorkerFactory = (make: () => SynthWorker): void => {
  factory = make;
  worker = null;
};

/** La inferencia no se puede interrumpir: cancelar es terminar el Worker (se recrea en la siguiente lectura). */
function reset(reason: string): void {
  worker?.terminate();
  worker = null;
  pending.forEach((p) => p.reject(new Error(reason)));
  pending.clear();
}

function synthesize(voiceId: string, text: string): Promise<ArrayBuffer> {
  if (!worker) {
    worker = factory();
    worker.onmessage = ({ data }: MessageEvent<SynthResponse>) => {
      const p = pending.get(data.id);
      pending.delete(data.id);
      if (!p) return;
      if ('wav' in data) p.resolve(data.wav);
      else p.reject(new Error(data.error));
    };
    worker.onerror = (e) => reset((e as ErrorEvent).message || 'El motor de voz se ha detenido');
  }
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reset('La voz sin conexión ha tardado demasiado'), CHUNK_TIMEOUT_MS);
    pending.set(id, { resolve: (w) => (clearTimeout(timeout), resolve(w)), reject: (e) => (clearTimeout(timeout), reject(e)) });
    worker!.postMessage({ id, voiceId, text } satisfies SynthRequest);
  });
}

async function fragment(voiceId: string, text: string): Promise<Blob> {
  const key = await cacheKey(`piper:${voiceId}`, '', text);
  const hit = await getCached(key);
  if (hit) return hit;
  const blob = new Blob([await synthesize(voiceId, text)], { type: 'audio/wav' });
  await putCached(key, blob).catch((e: Error) => log.warn('tts', 'No se pudo guardar el audio en caché', e.message));
  return blob;
}

async function speak(req: TtsRequest, ctx: TtsContext): Promise<void> {
  const voiceId = useSettings.getState().ttsPiperVoice ?? '';
  if (!(await isDownloaded(voiceId))) throw new Error('La voz sin conexión no está descargada');
  const chunks = piperChunks(req.text);
  if (chunks.length === 0 || ctx.isStale()) return;
  let current = fragment(voiceId, chunks[0]!);
  let base = req.wordOffset ?? 0; // palabras del texto original ya leídas antes de este fragmento
  for (let i = 0; i < chunks.length; i++) {
    try {
      const blob = await current;
      if (ctx.isStale()) return;
      // El siguiente fragmento se prepara mientras suena este.
      const next = i + 1 < chunks.length ? fragment(voiceId, chunks[i + 1]!) : null;
      next?.catch(() => undefined);
      const from = base;
      await playBlob(blob, ctx.onPlaying, (audio) => trackAudio(audio, chunks[i]!, from));
      cancelLoop();
      base += countWords(chunks[i]!);
      if (ctx.isStale()) return;
      if (next) current = next;
    } catch (e) {
      if (ctx.isStale()) return;
      req.text = chunks.slice(i).join(' '); // la voz del sistema continúa donde se quedó
      req.wordOffset = base;
      throw e;
    }
  }
}

/** Cierra el Worker aunque esté ocioso, para soltar el modelo de una voz borrada. */
export const disposePiper = (): void => reset('Voz eliminada');

export const piper: TtsProvider = {
  id: 'piper',
  isAvailable: () => !!useSettings.getState().ttsPiperVoice,
  speak,
  stop() {
    if (pending.size) reset('Lectura detenida');
    stopPlayer();
  },
};
