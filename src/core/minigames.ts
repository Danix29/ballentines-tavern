import type { Degree } from './rules/d20';

export type MiniResult = 'perfecto' | 'bien' | 'fallo';
export const miniToDegree = (r: MiniResult): Degree => (r === 'perfecto' ? 'exito' : r === 'bien' ? 'exito_coste' : 'fallo');

/** Posición 0..1 de un marcador que va y viene (onda triangular) a velocidad `cyclesPerSec`. */
export const markerAt = (tMs: number, cyclesPerSec = 0.55): number => {
  const p = ((tMs / 1000) * cyclesPerSec) % 1;
  return p < 0.5 ? p * 2 : (1 - p) * 2;
};

/** Cerradura: el toque debe caer dentro de la zona (centro ± ancho/2); en el centro exacto ±10 % de la zona es perfecto. */
export function lockpick(pos: number, zoneCenter: number, zoneWidth: number): MiniResult {
  const d = Math.abs(pos - zoneCenter);
  if (d <= zoneWidth * 0.1) return 'perfecto';
  return d <= zoneWidth / 2 ? 'bien' : 'fallo';
}

export const CIPHER_SYMBOLS = ['Luna', 'Llave', 'Cuervo', 'Espiral', 'Daga', 'Vela'] as const;
export function cipherSequence(len: number, rng: () => number = Math.random): number[] {
  return Array.from({ length: len }, () => Math.floor(rng() * CIPHER_SYMBOLS.length));
}
/** Descifrado: repetir la secuencia; un error tolerado = bien, ninguno = perfecto. */
export function cipherCheck(seq: readonly number[], input: readonly number[]): MiniResult {
  if (input.length !== seq.length) return 'fallo';
  const errors = seq.filter((s, i) => s !== input[i]).length;
  return errors === 0 ? 'perfecto' : errors === 1 ? 'bien' : 'fallo';
}

/** Respiración: fase 0..1 de un ciclo (0–0.5 inhalar, 0.5–1 exhalar). */
export const breathPhase = (tMs: number, cycleMs = 6000): number => (tMs % cycleMs) / cycleMs;
/** Puntuación del ritmo: los toques deben caer cerca del final de cada inhalación (fase 0.5). */
export function breathScore(tapTimesMs: readonly number[], cycleMs = 6000, tolerance = 0.12): MiniResult {
  if (tapTimesMs.length < 3) return 'fallo';
  const good = tapTimesMs.filter((t) => Math.abs(breathPhase(t, cycleMs) - 0.5) <= tolerance).length;
  const ratio = good / tapTimesMs.length;
  return ratio >= 0.8 ? 'perfecto' : ratio >= 0.5 ? 'bien' : 'fallo';
}
/** Estrés que se alivia al terminar la respiración. */
export const calmRelief = (r: MiniResult): number => (r === 'perfecto' ? 3 : r === 'bien' ? 2 : 0);
