/** Rastreador de combate: orden de iniciativa, asaltos y puntos de golpe. Funciones puras. */
export interface Fighter { id: string; name: string; initiative: number; hp: number; maxHp: number; note: string; effects?: Effect[] }
/** Estado temporal que caduca solo al cabo de `rounds` asaltos. */
export interface Effect { name: string; rounds: number }
export interface Combat { fighters: Fighter[]; turn: number; round: number }

export const EMPTY_COMBAT: Combat = { fighters: [], turn: 0, round: 1 };

const order = (list: Fighter[]) => [...list].sort((a, b) => b.initiative - a.initiative);
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, Math.trunc(n) || 0));
export const isDown = (f: Fighter): boolean => f.maxHp > 0 && f.hp <= 0;
export const activeFighter = (c: Combat): Fighter | undefined => c.fighters[c.turn];

/** Añade respetando el orden de iniciativa. */
export function addFighter(c: Combat, f: { id: string; name: string; initiative: number; maxHp?: number }): Combat {
  const name = f.name.trim().slice(0, 40);
  if (!name) return c;
  const maxHp = clamp(f.maxHp ?? 0, 0, 9999);
  const fighters = order([...c.fighters, { id: f.id, name, initiative: clamp(f.initiative, -99, 999), hp: maxHp, maxHp, note: '' }]);
  // Antes de que nadie actúe manda el orden; en pleno combate, el turno no cambia de manos.
  const current = c.turn === 0 && c.round === 1 ? undefined : activeFighter(c)?.id;
  return { ...c, fighters, turn: current ? fighters.findIndex((x) => x.id === current) : 0 };
}

export function removeFighter(c: Combat, id: string): Combat {
  const i = c.fighters.findIndex((f) => f.id === id);
  if (i < 0) return c;
  const fighters = c.fighters.filter((f) => f.id !== id);
  const turn = i < c.turn ? c.turn - 1 : c.turn;
  return { ...c, fighters, turn: turn >= fighters.length ? 0 : turn };
}

/** Pasa al siguiente que siga en pie; al dar la vuelta empieza un asalto nuevo. */
export function nextTurn(c: Combat): Combat {
  let { turn, round } = c;
  for (let step = 0; step < c.fighters.length; step++) {
    turn = (turn + 1) % c.fighters.length;
    if (turn === 0) round++;
    if (!isDown(c.fighters[turn]!)) return { ...c, turn, round, fighters: round > c.round ? c.fighters.map(tick) : c.fighters };
  }
  return c;
}

const tick = (f: Fighter): Fighter => (f.effects?.length ? { ...f, effects: f.effects.map((e) => ({ ...e, rounds: e.rounds - 1 })).filter((e) => e.rounds > 0) } : f);

export function addEffect(c: Combat, id: string, raw: string, rounds: number): Combat {
  const name = raw.trim().slice(0, 30);
  if (!name) return c;
  const effect = { name, rounds: clamp(rounds, 1, 99) };
  return { ...c, fighters: c.fighters.map((f) => (f.id === id ? { ...f, effects: [...(f.effects ?? []).filter((e) => e.name !== name), effect] } : f)) };
}

/** Descanso: corto recupera la mitad de los puntos de golpe máximos; largo, todos. Limpia los estados temporales. */
export const rest = (c: Combat, kind: 'corto' | 'largo'): Combat => ({
  ...c,
  fighters: c.fighters.map((f) => ({ ...f, hp: kind === 'largo' ? f.maxHp : Math.min(f.maxHp, f.hp + Math.ceil(f.maxHp / 2)), effects: [] })),
});

export const damage = (c: Combat, id: string, amount: number): Combat => ({
  ...c,
  fighters: c.fighters.map((f) => (f.id === id && f.maxHp > 0 ? { ...f, hp: clamp(f.hp - amount, 0, f.maxHp) } : f)),
});
export const annotate = (c: Combat, id: string, note: string): Combat => ({ ...c, fighters: c.fighters.map((f) => (f.id === id ? { ...f, note: note.slice(0, 80) } : f)) });

/** Frase para contarle al Director cómo va el combate. */
export function describeCombat(c: Combat): string {
  if (!c.fighters.length) return 'No hay combate en curso.';
  const list = c.fighters.map((f) => `${f.name}${f.maxHp ? ` ${f.hp}/${f.maxHp}` : ''}${isDown(f) ? ' (fuera de combate)' : ''}${f.note ? ` [${f.note}]` : ''}${f.effects?.length ? ` {${f.effects.map((e) => `${e.name} ${e.rounds}`).join(', ')}}` : ''}`);
  return `Asalto ${c.round}. Turno de ${activeFighter(c)?.name}. Orden: ${list.join(', ')}.`;
}
