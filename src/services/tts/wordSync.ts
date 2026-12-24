/**
 * Alineación palabra a palabra entre un texto y su lectura en voz alta. Módulo puro (sin DOM ni audio):
 * tokeniza, calcula el cronograma de cada palabra y localiza la activa en O(log n).
 */

export interface Token {
  text: string;
  /** Índice de palabra (0..n-1) o -1 si es separador (espacios, saltos, puntuación). */
  word: number;
  start: number;
  end: number;
}

export interface Word { start: number; end: number; text: string }

/** Palabra = letras/dígitos, con guiones o apóstrofos internos ("gran-duque", "d'Artagnan"). */
const WORD = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;

/** Divide en palabras y separadores; unir `text` de todos los tokens reproduce el original exacto. */
export function tokenize(text: string): Token[] {
  const out: Token[] = [];
  let at = 0;
  let word = 0;
  for (const m of text.matchAll(WORD)) {
    const s = m.index ?? 0;
    if (s > at) out.push({ text: text.slice(at, s), word: -1, start: at, end: s });
    out.push({ text: m[0], word: word++, start: s, end: s + m[0].length });
    at = s + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at), word: -1, start: at, end: text.length });
  return out;
}

export const wordsOf = (tokens: Token[]): Word[] => tokens.filter((t) => t.word >= 0).map((t) => ({ start: t.start, end: t.end, text: t.text }));

/** Nº de palabras de un fragmento (los motores reciben el texto limpio de comillas y rayas: las palabras coinciden). */
export const countWords = (text: string): number => (text.match(WORD) ?? []).length;

/** Peso de la pausa que sigue a una palabra, en "caracteres equivalentes". */
export function pauseWeight(separator: string): number {
  let w = 0;
  if (/\n/.test(separator)) w += 8;
  if (/[.!?…]/.test(separator)) w += 6;
  else if (/[;:]/.test(separator)) w += 4;
  else if (/[,—–]/.test(separator)) w += 3;
  return w;
}

/** Peso de una palabra: sílabas aproximadas por grupos vocálicos (mínimo, la longitud en letras). */
export function wordWeight(word: string): number {
  const vowels = (word.match(/[aeiouáéíóúüAEIOUÁÉÍÓÚÜ]+/g) ?? []).length;
  return Math.max(2, word.length * 0.6 + vowels * 1.4);
}

/** Pesos con pausa incluida, uno por palabra, a partir del texto original. */
export function weightsOf(text: string): number[] {
  const tokens = tokenize(text);
  const out: number[] = [];
  tokens.forEach((t, i) => {
    if (t.word < 0) return;
    const next = tokens[i + 1];
    out.push(wordWeight(t.text) + (next && next.word < 0 ? pauseWeight(next.text) : 0));
  });
  return out;
}

/** Instante de inicio de cada palabra (s) repartiendo `durationSec` según los pesos. Determinista y creciente. */
export function schedule(text: string, durationSec: number): number[] {
  const w = weightsOf(text);
  const total = w.reduce((a, b) => a + b, 0);
  if (w.length === 0 || !(durationSec > 0) || total <= 0) return w.map(() => 0);
  let acc = 0;
  return w.map((x) => {
    const start = (acc / total) * durationSec;
    acc += x;
    return start;
  });
}

/** Duración estimada (s) de un fragmento a una velocidad dada (1 = normal): unos 15 caracteres/s a velocidad 1. */
export function estimateDuration(text: string, rate = 1): number {
  const weight = weightsOf(text).reduce((a, b) => a + b, 0);
  return weight / (13 * Math.max(0.5, rate));
}

/** Última palabra cuyo inicio ya pasó (búsqueda binaria). -1 antes de la primera. */
export function wordAtTime(starts: readonly number[], elapsedSec: number): number {
  let lo = 0;
  let hi = starts.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (starts[mid]! <= elapsedSec) {
      found = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return found;
}

/** Palabra que contiene el carácter `charIndex` (o la siguiente si cae en un separador). -1 si no hay. */
export function wordAtChar(words: readonly { start: number; end: number }[], charIndex: number): number {
  let lo = 0;
  let hi = words.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (words[mid]!.start <= charIndex) {
      found = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  if (found < 0) return words.length ? 0 : -1;
  return charIndex >= words[found]!.end && found + 1 < words.length ? found + 1 : found;
}

/** ¿Hay que desplazar? Solo si la palabra sale de la banda central del visor (evita temblores en cada palabra). */
export function needsScroll(top: number, bottom: number, viewTop: number, viewBottom: number, band = 0.28): boolean {
  const h = viewBottom - viewTop;
  return top < viewTop + h * band || bottom > viewBottom - h * band;
}

/** Milisegundos hasta volver a mirar el reloj: justo al empezar la palabra siguiente, como mucho 250. */
export const followDelay = (starts: readonly number[], elapsedSec: number): number => {
  const next = starts[wordAtTime(starts, elapsedSec) + 1];
  return next === undefined ? 250 : Math.max(24, Math.min(250, Math.round((next - elapsedSec) * 1000)));
};
