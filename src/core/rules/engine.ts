import type { Character, TraitKey, Advantage } from '../schemas/state';
import { combineAdvantage } from './d20';

/** Interfaz de motor de reglas: permite añadir 2d6 narrativo, sistema libre, etc. */
export interface RulesEngine {
  id: string;
  label: string;
  diceNotation: string;
  modifierFor(character: Character, trait: TraitKey): number;
  advantageFor(character: Character, trait: TraitKey, situationText: string): Advantage;
}

export const d20Light: RulesEngine = {
  id: 'd20-ligero',
  label: 'd20 ligero narrativo',
  diceNotation: '1d20',
  modifierFor: (c, t) => c.traits[t] ?? 0,
  advantageFor(c, t, situation) {
    const lower = situation.toLowerCase();
    const sources: Advantage[] = [];
    for (const q of c.quirks) {
      if (q.trait !== t) continue;
      const hit = q.name.toLowerCase().split(/\s+/).some((w) => w.length > 3 && lower.includes(w));
      if (hit) sources.push(q.kind === 'virtud' ? 'advantage' : 'disadvantage');
    }
    return combineAdvantage(sources);
  },
};

export const RULE_ENGINES: Record<string, RulesEngine> = { [d20Light.id]: d20Light };
export const getEngine = (id: string): RulesEngine => RULE_ENGINES[id] ?? d20Light;
