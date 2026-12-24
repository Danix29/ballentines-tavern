/** Decisiones de consumo: cuándo hace falta dibujar y cómo insertar sin reordenar todo. */
export interface BoardActivity { rolling: boolean; focusing: boolean; effect: boolean }

/** Fotogramas por segundo que necesita el tablero 3D; 0 = dormir hasta el próximo cambio. */
export function boardFps(a: BoardActivity, fpsCap: number): number {
  // Nada decorativo mantiene el bucle vivo: el vaivén de la bandejita solo ocurre mientras ya se está dibujando.
  return a.rolling || a.focusing || a.effect ? fpsCap : 0;
}

/** Inserta en una lista ya ordenada: lo normal es que lo nuevo vaya al final. */
export function insertByTime<T extends { createdAt: number }>(sorted: readonly T[], row: T): T[] {
  let i = sorted.length;
  while (i > 0 && sorted[i - 1]!.createdAt > row.createdAt) i--;
  return [...sorted.slice(0, i), row, ...sorted.slice(i)];
}

/** Mismos elementos y en el mismo orden (comparación barata por identidad). */
export const sameItems = <T>(a: readonly T[], b: readonly T[]): boolean => a === b || (a.length === b.length && a.every((x, i) => x === b[i]));
