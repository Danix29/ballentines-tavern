import type { Advantage, Difficulty } from '../schemas/state';

export type Degree = 'pifia' | 'fallo' | 'exito_coste' | 'exito' | 'critico';

export const DEGREE_LABEL: Record<Degree, string> = {
  pifia: 'Pifia',
  fallo: 'Fallo',
  exito_coste: 'Éxito con coste',
  exito: 'Éxito',
  critico: 'Crítico',
};

const DIFFICULTY_SHIFT: Record<Difficulty, number> = { facil: -3, normal: 0, dificil: 3 };
/** Umbrales base (dificultad normal): ≥15 éxito, 10–14 éxito con coste, <10 fallo. */
const BASE_SUCCESS = 15;
const BASE_COST = 10;

export interface RollOutcome {
  dice: number[];
  kept: number;
  modifier: number;
  total: number;
  degree: Degree;
  advantage: Advantage;
}

/** Elige el dado conservado según ventaja/desventaja. */
/** Etiqueta de una tirada contra CD fija: el crítico y la pifia naturales se anuncian antes que superada/no superada. */
export function dcLabel(degree: Degree | undefined, total: number, dc: number): string {
  if (degree === 'critico') return `Crítico natural (CD ${dc})`;
  if (degree === 'pifia') return `Pifia natural (CD ${dc})`;
  return total >= dc ? `Superada (CD ${dc})` : `No superada (CD ${dc})`;
}

export function keepDie(dice: readonly number[], advantage: Advantage): number {
  if (dice.length === 0) throw new Error('Se necesita al menos un dado');
  if (advantage === 'advantage') return Math.max(...dice);
  if (advantage === 'disadvantage') return Math.min(...dice);
  return dice[0] as number;
}

export function resolveDegree(kept: number, total: number, difficulty: Difficulty = 'normal'): Degree {
  if (kept === 1) return 'pifia';
  if (kept === 20) return 'critico';
  const shift = DIFFICULTY_SHIFT[difficulty];
  if (total >= BASE_SUCCESS + shift) return 'exito';
  if (total >= BASE_COST + shift) return 'exito_coste';
  return 'fallo';
}

export function resolveRoll(dice: readonly number[], modifier: number, advantage: Advantage, difficulty: Difficulty = 'normal'): RollOutcome {
  for (const d of dice) {
    if (!Number.isInteger(d) || d < 1 || d > 20) throw new RangeError(`Valor de d20 inválido: ${d}`);
  }
  const expected = advantage === 'none' ? 1 : 2;
  if (dice.length !== expected) throw new RangeError(`Se esperaban ${expected} dado(s), llegaron ${dice.length}`);
  const kept = keepDie(dice, advantage);
  const total = kept + modifier;
  return { dice: [...dice], kept, modifier, total, degree: resolveDegree(kept, total, difficulty), advantage };
}

/** Combina fuentes de ventaja/desventaja: se anulan entre sí (estilo 5e). */
export function combineAdvantage(sources: readonly Advantage[]): Advantage {
  const adv = sources.includes('advantage');
  const dis = sources.includes('disadvantage');
  if (adv && dis) return 'none';
  return adv ? 'advantage' : dis ? 'disadvantage' : 'none';
}

export function formatFormula(modifier: number, advantage: Advantage): string {
  const dice = advantage === 'none' ? '1d20' : advantage === 'advantage' ? '2d20kh1' : '2d20kl1';
  return modifier === 0 ? dice : `${dice}${modifier > 0 ? '+' : ''}${modifier}`;
}

export function rollRandomD20(rng: () => number = Math.random): number {
  return Math.floor(rng() * 20) + 1;
}

export function rollQuick(modifier: number, advantage: Advantage, difficulty: Difficulty = 'normal', rng: () => number = Math.random): RollOutcome {
  const n = advantage === 'none' ? 1 : 2;
  return resolveRoll(Array.from({ length: n }, () => rollRandomD20(rng)), modifier, advantage, difficulty);
}
