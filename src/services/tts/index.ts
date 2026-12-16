import { create } from 'zustand';
import { log } from '@/core/logger';
import { geminiProvider } from './geminiTts';
import { speakDevice, stopDevice } from './nativeTts';
import type { TtsProvider, TtsRequest } from './types';

export { NO_VOICE_MESSAGE, listSpanishVoices, ttsAvailable } from './nativeTts';
export { chunkText, nativeChunks, splitSpeech } from './text';

export type TtsPhase = 'idle' | 'loading' | 'playing';
export const useTts = create<{ speakingId: string | null; phase: TtsPhase }>(() => ({ speakingId: null, phase: 'idle' }));

/** Capas con audio propio, en orden de preferencia (aquí entrará la voz offline). La del dispositivo es siempre el último recurso. */
const PROVIDERS: TtsProvider[] = [geminiProvider];
let runId = 0;

const idle = () => useTts.setState({ speakingId: null, phase: 'idle' });

export function stopSpeaking(): void {
  runId++; // invalida lecturas en curso, incluidas las que aún esperan red o voces
  PROVIDERS.forEach((p) => p.stop());
  stopDevice();
  idle();
}

/** Lee (o detiene, con un segundo toque) un mensaje. Nunca falla en silencio: en último término llama a `onProblem`. */
export async function speakMessage(id: string, text: string, onProblem: (msg: string) => void, opts: { style?: string } = {}): Promise<void> {
  if (useTts.getState().speakingId === id) return stopSpeaking();
  stopSpeaking();
  if (!text.trim()) return;
  const myRun = ++runId;
  const req: TtsRequest = { text, style: opts.style };
  const isStale = () => myRun !== runId;
  const ctx = { isStale, onPlaying: () => !isStale() && useTts.setState({ phase: 'playing' }) };
  const done = () => !isStale() && idle();
  useTts.setState({ speakingId: id, phase: 'loading' });
  PROVIDERS.forEach((p) => p.isAvailable() && p.prime?.());
  for (const provider of PROVIDERS.filter((p) => p.isAvailable())) {
    try {
      await provider.speak(req, ctx);
      return done() as void;
    } catch (e) {
      if (isStale()) return;
      log.warn('tts', `Capa ${provider.id} no disponible, se usa la voz del dispositivo`, (e as Error).message);
    }
  }
  if (isStale()) return;
  await speakDevice(req, ctx, done, onProblem);
}
