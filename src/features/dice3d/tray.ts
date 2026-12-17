/** Bandeja de selección de la mesa libre. Puro (sin three ni DOM). */
import type { Expression } from '@/core/rules/formula';

export const BASIC_DICE = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100'] as const;
export type BasicDie = (typeof BASIC_DICE)[number];
export const MAX_TRAY = 20;
/** Hasta aquí se dibuja un poliedro por dado; a partir de ahí, uno por tipo con su cantidad. */
export const MAX_LOOSE = 8;
export type Advantage = 'none' | 'kh' | 'kl';

export const sidesOf = (die: BasicDie): number => Number(die.slice(1));
export const addDie = (tray: readonly BasicDie[], die: BasicDie): BasicDie[] => (tray.length >= MAX_TRAY ? [...tray] : [...tray, die]);
export const removeAt = (tray: readonly BasicDie[], index: number): BasicDie[] => tray.filter((_, i) => i !== index);
export const countOf = (tray: readonly BasicDie[], die: BasicDie): number => tray.filter((d) => d === die).length;

export interface TrayItem { die: BasicDie; count: number; /** Posición en la bandeja de la unidad que se quita al tocar. */ index: number }

export function trayItems(tray: readonly BasicDie[]): TrayItem[] {
  if (tray.length <= MAX_LOOSE) return tray.map((die, index) => ({ die, count: 1, index }));
  return BASIC_DICE.flatMap((die) => {
    const count = countOf(tray, die);
    return count ? [{ die, count, index: tray.lastIndexOf(die) }] : [];
  });
}

/** La ventaja solo tiene sentido con exactamente dos d20. */
export const canAdvantage = (tray: readonly BasicDie[]): boolean => countOf(tray, 'd20') === 2;

/** Especificación de tirada: un término por tipo de dado, en orden de caras. */
export function toExpression(tray: readonly BasicDie[], modifier = 0, advantage: Advantage = 'none'): Expression {
  const terms = BASIC_DICE.flatMap((die) => {
    const count = countOf(tray, die);
    if (!count) return [];
    const keep = die === 'd20' && advantage !== 'none' && canAdvantage(tray) ? { mode: advantage, n: 1 } : undefined;
    return [{ sign: 1 as const, count, sides: sidesOf(die), keep, explode: false, symbolic: false }];
  });
  return { terms, constant: modifier };
}

export function describeTray(tray: readonly BasicDie[], modifier = 0, advantage: Advantage = 'none'): string {
  const dice = toExpression(tray, modifier, advantage).terms.map((t) => `${t.count}d${t.sides}${t.keep ? (t.keep.mode === 'kh' ? ' (ventaja)' : ' (desventaja)') : ''}`);
  return `${dice.join(' + ')}${modifier ? ` ${modifier > 0 ? '+' : ''}${modifier}` : ''}`;
}

/** Alto en píxeles de la franja inferior del visor reservada a la bandejita. */
export const SHELF_PX = 96;
/** Ancho de cada hueco en unidades del mundo (dados de radio 0,9). */
export const SLOT = 2.2;
const LABEL_PX = 16;

/** Escala (px por unidad) y centros horizontales en píxeles: los comparten la escena 3D y las etiquetas. */
export function shelfSlots(n: number, width: number, height: number = SHELF_PX): { scale: number; centers: number[] } {
  const scale = Math.max(1, Math.min(width / (Math.max(n, 1) * SLOT), (height - LABEL_PX) / SLOT));
  return { scale, centers: Array.from({ length: n }, (_, i) => width / 2 + (i - (n - 1) / 2) * SLOT * scale) };
}
