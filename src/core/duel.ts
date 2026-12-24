/** Tiradas enfrentadas y secretas. */
const d = (sides: number, random: () => number) => 1 + Math.min(sides - 1, Math.floor(random() * sides));

export interface Side { name: string; modifier: number }
export interface DuelResult { text: string; winner: string | null }

export function duel(a: Side, b: Side, random: () => number = Math.random): DuelResult {
  const roll = (s: Side) => {
    const die = d(20, random);
    return { die, total: die + s.modifier, label: `${s.name} ${die}${s.modifier ? (s.modifier > 0 ? `+${s.modifier}` : s.modifier) : ''} = ${die + s.modifier}` };
  };
  const x = roll(a);
  const y = roll(b);
  const winner = x.total === y.total ? null : x.total > y.total ? a.name : b.name;
  return { winner, text: `${x.label} contra ${y.label}. ${winner ? `Gana ${winner}.` : 'Empate.'}` };
}

/** Fórmula simple NdC+M; null si no se entiende. */
export function secretRoll(formula: string, random: () => number = Math.random): string | null {
  const m = /^\s*(\d{0,2})\s*d\s*(\d{1,3})\s*(?:([+-])\s*(\d{1,3}))?\s*$/i.exec(formula);
  if (!m) return null;
  const count = Number(m[1] || 1);
  const sides = Number(m[2]);
  if (count < 1 || count > 20 || sides < 2) return null;
  const dice = Array.from({ length: count }, () => d(sides, random));
  const mod = m[3] ? Number(m[3] + m[4]) : 0;
  return `${count}d${sides}${mod ? (mod > 0 ? `+${mod}` : mod) : ''}: [${dice.join(', ')}] = ${dice.reduce((s, n) => s + n, mod)}`;
}
