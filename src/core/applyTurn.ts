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

  const characters = state.characters.map((c) => ({ ...c, bonds: c.bonds.map((b) => ({ ...b })), compass: { ...c.compass }, scars: [...c.scars], milestones: [...c.milestones], titles: [...c.titles] }));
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

  for (const s of turn.scars) {
    const ch = find(s.character);
    if (ch && !ch.scars.includes(s.text)) ch.scars = [...ch.scars, s.text];
  }
  for (const s of turn.milestones) {
    const ch = find(s.character);
    if (ch && !ch.milestones.includes(s.text)) ch.milestones = [...ch.milestones, s.text];
  }
  for (const s of turn.titles) {
    const ch = find(s.character);
    if (ch && !ch.titles.includes(s.title)) ch.titles = [...ch.titles, s.title];
  }

  const entities = state.entities.map((e) => (e.kind === 'hilo' && turn.resolvedThreads.some((t) => same(t, e.name)) ? { ...e, active: false } : e));
  for (const ne of turn.newEntities) {
    const idx = entities.findIndex((e) => e.kind === ne.kind && same(e.name, ne.name));
    if (idx >= 0) entities[idx] = { ...(entities[idx] as WorldEntity), summary: ne.summary };
    else entities.push({ id: newId(), kind: ne.kind, name: ne.name, summary: ne.summary, active: true });
  }
  return { characters, clocks, entities };
}

/** Líneas legibles con los cambios de relojes y vínculos de un turno (para el registro de la partida). */
export function describeChanges(before: WorldState, after: WorldState): string[] {
  const lines: string[] = [];
  for (const c of after.clocks) {
    const prev = before.clocks.find((x) => x.id === c.id);
    if (!prev) lines.push(`Nuevo reloj «${c.name}» (${c.filled}/${c.segments})`);
    else if (prev.filled !== c.filled) lines.push(`Reloj «${c.name}»: ${prev.filled}/${c.segments} → ${c.filled}/${c.segments}`);
  }
  for (const ch of after.characters) {
    const prev = before.characters.find((x) => x.id === ch.id);
    for (const b of ch.bonds) {
      const p = prev?.bonds.find((x) => x.name.toLowerCase() === b.name.toLowerCase());
      if (!p) lines.push(`${ch.name} y ${b.name}: nuevo vínculo`);
      else if (p.trust !== b.trust || p.affection !== b.affection || p.fear !== b.fear) {
        const d = (k: 'trust' | 'affection' | 'fear', label: string) => (p[k] !== b[k] ? `${label} ${b[k] > p[k] ? '+' : ''}${b[k] - p[k]}` : '');
        lines.push(`${ch.name} y ${b.name}: ${[d('trust', 'confianza'), d('affection', 'afecto'), d('fear', 'temor')].filter(Boolean).join(', ')}`);
      }
    }
  }
  for (const ch of after.characters) {
    const prev = before.characters.find((x) => x.id === ch.id);
    for (const s of ch.scars.filter((x) => !prev?.scars.includes(x))) lines.push(`${ch.name} sufre una cicatriz: ${s}`);
    for (const s of ch.milestones.filter((x) => !prev?.milestones.includes(x))) lines.push(`Hito de ${ch.name}: ${s}`);
    for (const s of ch.titles.filter((x) => !prev?.titles.includes(x))) lines.push(`${ch.name} obtiene el título «${s}»`);
  }
  for (const e of before.entities.filter((x) => x.kind === 'hilo' && x.active)) {
    if (after.entities.find((x) => x.id === e.id && !x.active)) lines.push(`Hilo resuelto: ${e.name}`);
  }
  return lines;
}
