/** Resumen estadístico de una tirada, agrupado por tipo de dado. Puro. */
export interface RolledTerm {
  sides: number;
  values: number[];
  /** Valores conservados (ventaja/desventaja, kh/kl). */
  kept: number[];
}
export interface StatDie {
  value: number;
  max: boolean;
  fumble: boolean;
  dropped: boolean;
}
export interface StatGroup {
  sides: number;
  dice: StatDie[];
}
export interface RollStats {
  groups: StatGroup[];
  modifier: number;
  total: number;
}

export function rollStats(terms: RolledTerm[], modifier: number, total: number): RollStats {
  const bySides = new Map<number, StatDie[]>();
  for (const t of terms) {
    const pending = [...t.kept];
    const list = bySides.get(t.sides) ?? [];
    for (const value of t.values) {
      const i = pending.indexOf(value);
      if (i >= 0) pending.splice(i, 1);
      list.push({ value, max: i >= 0 && value === t.sides, fumble: i >= 0 && value === 1, dropped: i < 0 });
    }
    bySides.set(t.sides, list);
  }
  return { groups: [...bySides].sort((a, b) => a[0] - b[0]).map(([sides, dice]) => ({ sides, dice })), modifier, total };
}

/** Términos a partir de los índices conservados (tiradas del motor de reglas). */
export const termsFromKept = (sides: number, values: number[], keptIndexes: number[]): RolledTerm[] => [
  { sides, values, kept: keptIndexes.map((i) => values[i] as number) },
];
