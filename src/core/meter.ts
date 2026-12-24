/** Anchura de una barra en porcentaje, siempre entre 0 y 100 aunque lleguen datos raros. */
export function meterPercent(value: number, max: number): number {
  if (!(max > 0) || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, (value / max) * 100));
}
