import type { Character, TraitKey, Advantage, Difficulty } from '../schemas/state';
import { combineAdvantage, formatFormula, keepDie, resolveDegree, resolveRoll, type Degree, type RollOutcome } from './d20';

export type SystemId = 'd20-ligero' | 'pbta-2d6' | 'narrativo';
export type RuleDie = 'd20' | 'd6';

/** Motor de reglas intercambiable por campaña. */
export interface RulesEngine {
  id: SystemId;
  label: string;
  summary: string;
  diceNotation: string;
  /** Texto de reglas que se inyecta en el prompt del Director. */
  promptRules: string;
  /** ¿El sistema usa dados? (narrativo puro: nunca se piden tiradas). */
  usesDice: boolean;
  diceTypes(advantage: Advantage): RuleDie[];
  /** Índices de los dados que cuentan (para resaltarlos). */
  keptIndexes(dice: readonly number[], advantage: Advantage): number[];
  resolve(dice: readonly number[], modifier: number, advantage: Advantage, difficulty?: Difficulty): RollOutcome;
  formula(modifier: number, advantage: Advantage): string;
  modifierFor(character: Character, trait: TraitKey): number;
  advantageFor(character: Character, trait: TraitKey, situationText: string): Advantage;
}

const quirkAdvantage = (c: Character, t: TraitKey, situation: string): Advantage => {
  const lower = situation.toLowerCase();
  const sources: Advantage[] = [];
  for (const q of c.quirks) {
    if (q.trait !== t) continue;
    const hit = q.name.toLowerCase().split(/\s+/).some((w) => w.length > 3 && lower.includes(w));
    if (hit) sources.push(q.kind === 'virtud' ? 'advantage' : 'disadvantage');
  }
  return combineAdvantage(sources);
};
const trait = (c: Character, t: TraitKey) => c.traits[t] ?? 0;

export const d20Light: RulesEngine = {
  id: 'd20-ligero',
  label: 'd20 ligero narrativo',
  summary: '1d20 + rasgo; ventaja y desventaja con 2d20.',
  diceNotation: '1d20',
  promptRules: 'REGLAS (d20 ligero): tirada = 1d20 + rasgo (-1..+4). Ventaja/Desventaja = 2d20. Grados: Pifia (1), Fallo, Éxito con coste (el jugador sufre una complicación que TÚ describes tras la tirada), Éxito, Crítico (20).',
  usesDice: true,
  diceTypes: (adv) => (adv === 'none' ? ['d20'] : ['d20', 'd20']),
  keptIndexes: (dice, adv) => (adv === 'none' ? [0] : [dice.indexOf(keepDie(dice, adv))]),
  resolve: (dice, mod, adv, diff = 'normal') => resolveRoll(dice, mod, adv, diff),
  formula: formatFormula,
  modifierFor: trait,
  advantageFor: quirkAdvantage,
};

const PBTA_SHIFT: Record<Difficulty, number> = { facil: 1, normal: 0, dificil: -1 };

/** PbtA 2d6: 10+ éxito, 7–9 éxito con coste, 6- fallo. Ventaja = 3d6 y cuentan los dos mejores; desventaja, los dos peores. */
export const pbta2d6: RulesEngine = {
  id: 'pbta-2d6',
  label: 'PbtA 2d6 narrativo',
  summary: '2d6 + rasgo: 10+ éxito, 7–9 éxito con coste, 6- fallo. Ventaja/desventaja con 3d6.',
  diceNotation: '2d6',
  promptRules: 'REGLAS (PbtA 2d6): tirada = 2d6 + rasgo (-1..+3). 10+ Éxito, 7-9 Éxito con coste (describe una complicación o una elección difícil), 6- Fallo (el Director hace un movimiento duro). Doble 6 = Crítico; doble 1 = Pifia. Ventaja/Desventaja = 3d6 (cuentan los dos mejores o peores).',
  usesDice: true,
  diceTypes: (adv) => (adv === 'none' ? ['d6', 'd6'] : ['d6', 'd6', 'd6']),
  keptIndexes(dice, adv) {
    if (adv === 'none') return [0, 1];
    const order = dice.map((v, i) => ({ v, i })).sort((a, b) => (adv === 'advantage' ? b.v - a.v : a.v - b.v));
    return order.slice(0, 2).map((x) => x.i);
  },
  resolve(dice, modifier, advantage, difficulty = 'normal') {
    const need = advantage === 'none' ? 2 : 3;
    if (dice.length !== need) throw new RangeError(`Se esperaban ${need} dados, llegaron ${dice.length}`);
    for (const d of dice) if (!Number.isInteger(d) || d < 1 || d > 6) throw new RangeError(`Valor de d6 inválido: ${d}`);
    const keptDice = this.keptIndexes(dice, advantage).map((i) => dice[i] as number);
    const kept = keptDice[0]! + keptDice[1]!;
    const total = kept + modifier;
    const s = PBTA_SHIFT[difficulty];
    const degree: Degree = keptDice[0] === 6 && keptDice[1] === 6 ? 'critico' : keptDice[0] === 1 && keptDice[1] === 1 ? 'pifia' : total + s >= 10 ? 'exito' : total + s >= 7 ? 'exito_coste' : 'fallo';
    return { dice: [...dice], kept, modifier, total, degree, advantage };
  },
  formula: (mod, adv) => `${adv === 'none' ? '2d6' : adv === 'advantage' ? '3d6kh2' : '3d6kl2'}${mod === 0 ? '' : mod > 0 ? `+${mod}` : mod}`,
  modifierFor: (c, t) => Math.min(3, trait(c, t)),
  advantageFor: quirkAdvantage,
};

/** Narrativo puro: sin dados. El Director resuelve todo por narración y los rasgos solo dan color. */
export const narrativo: RulesEngine = {
  id: 'narrativo',
  label: 'Narrativo puro',
  summary: 'Sin dados: el Director resuelve por narración, rasgos y decisiones.',
  diceNotation: '—',
  promptRules: 'REGLAS (narrativo puro): NO hay dados. NUNCA incluyas rollRequest. Resuelve las acciones por narración, coherencia, los rasgos del personaje y el riesgo dramático; si algo es arriesgado, ofrece una complicación o una elección difícil.',
  usesDice: false,
  diceTypes: () => [],
  keptIndexes: () => [],
  resolve: (dice, modifier, advantage, difficulty = 'normal') => ({ dice: [...dice], kept: 0, modifier, total: modifier, degree: resolveDegree(10, 10 + modifier, difficulty), advantage }),
  formula: () => 'sin dados',
  modifierFor: trait,
  advantageFor: () => 'none',
};

export const RULE_ENGINES: Record<string, RulesEngine> = { [d20Light.id]: d20Light, [pbta2d6.id]: pbta2d6, [narrativo.id]: narrativo };
export const getEngine = (id: string): RulesEngine => RULE_ENGINES[id] ?? d20Light;
