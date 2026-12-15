import type { Character, Clock, WorldEntity } from './schemas/state';
import type { GeminiTurn } from './schemas/gemini';

export interface WorldState {
  characters: Character[];
  clocks: Clock[];
  entities: WorldEntity[];
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Aplica las mutaciones de estado de un turno de Gemini. Pura: no modifica la entrada. */
export function applyTurn(state: WorldState, turn: GeminiTurn, activeCharacterName?: string, newId: () => string = () => crypto.randomUUID()): WorldState {
  const clocks = state.clocks.map((c) => ({ ...c }));
  for (const ch of turn.clockChanges) {
    let clock = clocks.find((c) => same(c.name, ch.name));
    if (!clock && ch.create) {
      clock = { id: newId(), name: ch.name, kind: ch.create.kind, segments: ch.create.segments, filled: 0 };
      clocks.push(clock);
    }
    if (clock) clock.filled = clamp(clock.filled + ch.delta, 0, clock.segments);
  }

  const characters = state.characters.map((c) => ({ ...c, bonds: c.bonds.map((b) => ({ ...b })), compass: { ...c.compass } }));
  const find = (name?: string) => characters.find((c) => (name ? same(c.name, name) : activeCharacterName ? same(c.name, activeCharacterName) : false));

  for (const bc of turn.bondChanges) {
    const ch = find(bc.character);
    if (!ch) continue;
    let bond = ch.bonds.find((b) => same(b.name, bc.npc));
    if (!bond) {
      bond = { npcId: newId(), name: bc.npc, role: 'otro', trust: 3, affection: 3, fear: 0 };
      ch.bonds.push(bond);
    }
    bond.trust = clamp(bond.trust + (bc.trust ?? 0), 0, 10);
    bond.affection = clamp(bond.affection + (bc.affection ?? 0), 0, 10);
    bond.fear = clamp(bond.fear + (bc.fear ?? 0), 0, 10);
  }
  if (turn.compassShift) {
    const ch = find(turn.compassShift.character);
    if (ch) {
      ch.compass.x = clamp(ch.compass.x + turn.compassShift.x, -100, 100);
      ch.compass.y = clamp(ch.compass.y + turn.compassShift.y, -100, 100);
    }
  }
  for (const sc of turn.stressChanges) {
    const ch = find(sc.character);
    if (ch) ch.stress = clamp(ch.stress + sc.delta, 0, 10);
  }

  const entities = [...state.entities];
  for (const ne of turn.newEntities) {
    const idx = entities.findIndex((e) => e.kind === ne.kind && same(e.name, ne.name));
    if (idx >= 0) entities[idx] = { ...(entities[idx] as WorldEntity), summary: ne.summary };
    else entities.push({ id: newId(), kind: ne.kind, name: ne.name, summary: ne.summary, active: true });
  }
  return { characters, clocks, entities };
}
