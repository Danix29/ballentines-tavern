/** Siguiente foco dentro de un diálogo. null = dejar que el navegador mueva el foco. */
export function nextFocusIndex(current: number, total: number, backwards: boolean): number | null {
  if (total === 0) return null;
  if (current === -1) return backwards ? total - 1 : 0;
  if (backwards && current === 0) return total - 1;
  if (!backwards && current === total - 1) return 0;
  return null;
}
