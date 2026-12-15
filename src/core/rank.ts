export const RANK_NAMES = ['Forastero', 'Parroquiano', 'Buscador', 'Mercenario', 'Cronista', 'Leyenda'] as const;
/** XP mínima para cada uno de los 10 rangos. */
export const RANK_XP = [0, 20, 50, 90, 140, 200, 280, 380, 500, 650] as const;

export interface RankInfo {
  rank: number; // 1..10
  name: string;
  /** XP acumulada dentro del rango actual y la necesaria para el siguiente (null en el máximo). */
  into: number;
  need: number | null;
}

export function rankFor(xp: number): RankInfo {
  const x = Math.max(0, Math.floor(xp));
  let idx = 0;
  RANK_XP.forEach((t, i) => {
    if (x >= t) idx = i;
  });
  const rank = idx + 1;
  const name = RANK_NAMES[Math.min(RANK_NAMES.length - 1, Math.floor((idx * RANK_NAMES.length) / RANK_XP.length))] as string;
  const next = RANK_XP[idx + 1];
  return { rank, name, into: x - (RANK_XP[idx] as number), need: next === undefined ? null : next - (RANK_XP[idx] as number) };
}
