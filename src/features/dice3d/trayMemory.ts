import { BASIC_DICE, MAX_TRAY, type BasicDie } from './tray';

/** Recupera la bandeja guardada; ante datos raros o vacíos vuelve al d20 de siempre. */
export function restoreTray(raw: string | null): BasicDie[] {
  try {
    const list: unknown = JSON.parse(raw ?? '');
    const dice = Array.isArray(list) ? list.filter((d): d is BasicDie => BASIC_DICE.includes(d as BasicDie)).slice(0, MAX_TRAY) : [];
    return dice.length ? dice : ['d20'];
  } catch {
    return ['d20'];
  }
}
