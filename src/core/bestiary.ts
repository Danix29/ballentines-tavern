/** Criaturas guardadas y encuentros preparados para cargar en el combate. */
import { addFighter, type Combat } from './initiative';

export interface Creature { name: string; hp: number; bonus: number }
export interface Encounter { name: string; creatures: Creature[] }
export interface Bestiary { creatures: Creature[]; encounters: Encounter[] }
export const EMPTY_BESTIARY: Bestiary = { creatures: [], encounters: [] };

const lower = (s: string) => s.toLowerCase();

export function saveCreature(b: Bestiary, c: Creature): Bestiary {
  const name = c.name.trim().slice(0, 40);
  if (!name) return b;
  return { ...b, creatures: [{ ...c, name }, ...b.creatures.filter((x) => lower(x.name) !== lower(name))].slice(0, 80) };
}

/** Guarda como encuentro a quienes no son personajes jugadores. */
export function saveEncounter(b: Bestiary, raw: string, combat: Combat, players: readonly string[]): Bestiary {
  const name = raw.trim().slice(0, 40);
  const creatures = combat.fighters.filter((f) => !players.includes(f.name)).map((f) => ({ name: f.name, hp: f.maxHp, bonus: 0 }));
  if (!name || !creatures.length) return b;
  return { ...b, encounters: [{ name, creatures }, ...b.encounters.filter((e) => lower(e.name) !== lower(name))].slice(0, 30) };
}

/** Cada criatura tira su propia iniciativa (d20 + bono). */
export function joinCombat(combat: Combat, creatures: readonly Creature[], newId: () => string, random: () => number = Math.random): Combat {
  return creatures.reduce((c, m) => addFighter(c, { id: newId(), name: m.name, initiative: 1 + Math.floor(random() * 20) + m.bonus, maxHp: m.hp }), combat);
}
