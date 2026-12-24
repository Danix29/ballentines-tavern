import { create } from 'zustand';
import { useSettings } from '@/store/settings';
import { countWords, estimateDuration, followDelay, schedule, tokenize, wordAtChar, wordAtTime, wordsOf } from './wordSync';

/** Palabra que se está narrando ahora. Solo el bloque con ese `id` se vuelve a pintar; el resto del historial no se entera. */
export const useFollow = create<{ id: string | null; word: number; total: number }>(() => ({ id: null, word: -1, total: 0 }));

export const followEnabled = (): boolean => useSettings.getState().ttsFollow ?? false;

let timer: ReturnType<typeof setTimeout> | undefined;
/** Despierta en la palabra siguiente, no en cada fotograma; con el resaltado apagado solo comprueba si se enciende. */
const OFF_MS = 500;
const later = (fn: () => void, ms: number): void => { timer = setTimeout(fn, ms); };
const unframe = (): void => { clearTimeout(timer); timer = undefined; };

/** Detiene el reloj de seguimiento en curso (cada fragmento nuevo lo sustituye). */
export const cancelLoop = unframe;

function emit(word: number): void {
  const s = useFollow.getState();
  if (s.id === null || !followEnabled()) return;
  const next = Math.max(-1, Math.min(word, s.total - 1));
  if (next !== s.word) useFollow.setState({ word: next });
}

/** Marca el bloque que va a leerse. */
export function beginFollow(id: string, text: string): void {
  unframe();
  useFollow.setState({ id, word: -1, total: countWords(text) });
}

/** Limpia el resaltado y libera el reloj: se llama al detener, terminar o sustituir la lectura. */
export function endFollow(): void {
  unframe();
  if (useFollow.getState().id !== null) useFollow.setState({ id: null, word: -1, total: 0 });
}

/** Voces con fichero de audio (Gemini, Piper): el reloj es el del propio elemento de audio. `base` = palabras previas del texto. */
export function trackAudio(audio: Pick<HTMLAudioElement, 'currentTime' | 'duration'>, text: string, base: number): void {
  unframe();
  const fallback = estimateDuration(text, 1);
  let known = 0;
  let starts: number[] = [];
  const tick = () => {
    let wait = OFF_MS;
    if (followEnabled()) {
      const d = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : fallback;
      if (d !== known) {
        known = d;
        starts = schedule(text, d);
      }
      const at = audio.currentTime;
      emit(base + wordAtTime(starts, at));
      wait = followDelay(starts, at);
    }
    later(tick, wait);
  };
  tick();
}

/** Voces sin reloj propio: estimación a partir de la velocidad. */
export function trackTimed(text: string, base: number, durationSec: number, now: () => number = () => performance.now()): void {
  unframe();
  const starts = schedule(text, durationSec);
  const t0 = now();
  const tick = () => {
    const at = (now() - t0) / 1000;
    if (followEnabled()) emit(base + wordAtTime(starts, at));
    later(tick, followEnabled() ? followDelay(starts, at) : OFF_MS);
  };
  tick();
}

/** Voz del sistema: usa `onboundary` y, si el motor no lo emite, cae al estimador de ritmo. */
export function webFollower(parts: string[], rate: number, base = 0) {
  const bases: number[] = [];
  let acc = base;
  for (const p of parts) {
    bases.push(acc);
    acc += countWords(p);
  }
  const lists = parts.map((p) => wordsOf(tokenize(p)));
  let boundary = false;
  return {
    start(i: number): void {
      unframe();
      emit(bases[i] ?? 0);
      if (!boundary) trackTimed(parts[i] ?? '', bases[i] ?? 0, estimateDuration(parts[i] ?? '', rate));
    },
    boundary(i: number, charIndex: number): void {
      boundary = true;
      unframe();
      emit((bases[i] ?? 0) + wordAtChar(lists[i] ?? [], charIndex));
    },
  };
}
