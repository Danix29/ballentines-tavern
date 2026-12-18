/** Escala tipográfica de la proyección: legible desde el sofá, en TV, proyector o monitor. */
export type ProjectionScale = 'estandar' | 'grande' | 'muy-grande' | 'enorme';

export const PROJECTION_SCALES: readonly ProjectionScale[] = ['estandar', 'grande', 'muy-grande', 'enorme'];
export const DEFAULT_PROJECTION_SCALE: ProjectionScale = 'grande';

export const SCALE_LABEL: Record<ProjectionScale, string> = { estandar: 'Estándar', grande: 'Grande', 'muy-grande': 'Muy grande', enorme: 'Enorme' };

/** Fluida con el ancho: mínimo para móvil, máximo para pantallas de 4K. */
const NARRATION: Record<ProjectionScale, string> = {
  estandar: 'clamp(1.2rem, 2.4vw, 2.6rem)',
  grande: 'clamp(1.6rem, 3.4vw, 3.8rem)',
  'muy-grande': 'clamp(2rem, 4.4vw, 4.8rem)',
  enorme: 'clamp(2.4rem, 5.4vw, 6rem)',
};
const OPTIONS: Record<ProjectionScale, string> = {
  estandar: 'clamp(1rem, 1.6vw, 1.4rem)',
  grande: 'clamp(1.15rem, 2.2vw, 2.1rem)',
  'muy-grande': 'clamp(1.3rem, 2.8vw, 2.7rem)',
  enorme: 'clamp(1.5rem, 3.4vw, 3.3rem)',
};

export const isScale = (v: unknown): v is ProjectionScale => PROJECTION_SCALES.includes(v as ProjectionScale);
/** Valor seguro: instalaciones anteriores o datos corruptos vuelven al predeterminado. */
export const normalizeScale = (v: unknown): ProjectionScale => (isScale(v) ? v : DEFAULT_PROJECTION_SCALE);

export const narrationSize = (s: ProjectionScale): string => NARRATION[s];
export const optionSize = (s: ProjectionScale): string => OPTIONS[s];
/** Interlineado holgado para leer a distancia. */
export const PROJECTION_LINE_HEIGHT = 1.6;

/** Un nivel más grande (+1) o más pequeño (-1), sin salirse de los extremos. */
export function stepScale(s: ProjectionScale, dir: 1 | -1): ProjectionScale {
  const i = PROJECTION_SCALES.indexOf(normalizeScale(s)) + dir;
  return PROJECTION_SCALES[Math.min(PROJECTION_SCALES.length - 1, Math.max(0, i))]!;
}
