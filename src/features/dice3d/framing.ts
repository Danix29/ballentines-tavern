/** Encuadre de cámara de la tirada resuelta. Puro (sin three ni DOM). */
export type FrameMode = 'single' | 'group' | 'stats';
export type Vec3 = [number, number, number];

export interface FrameInput {
  /** Posición (x, z) de cada dado sobre la mesa. */
  positions: [number, number][];
  radius: number;
  /** Campo de visión vertical en grados. */
  fov: number;
  width: number;
  height: number;
  /** Franjas en píxeles ocupadas por la interfaz superpuesta. */
  insets?: { top?: number; bottom?: number };
  halfW: number;
  halfD: number;
}
export interface Frame {
  mode: FrameMode;
  camera: Vec3;
  target: Vec3;
  /** Posición final de cada dado (en modo estadístico no se mueven). */
  layout: [number, number][];
  /** Diámetro proyectado de un dado, en píxeles. */
  diePx: number;
}

export const MAX_FRAMED_DICE = 6;
/** Por debajo de este diámetro los números dejan de leerse en un móvil. */
export const MIN_DIE_PX = 56;
/** Inclinación respecto a la vertical. */
export const TILT = (16 * Math.PI) / 180;
const MARGIN = 1.14;
const SPACING = 2.35;

const clamp = (v: number, lo: number, hi: number) => (hi < lo ? 0 : Math.max(lo, Math.min(hi, v)));

/** Rejilla compacta centrada en (cx, cz) con `cols` columnas. */
function grid(n: number, cols: number, spacing: number, cx: number, cz: number): [number, number][] {
  const rows = Math.ceil(n / cols);
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? n - row * cols : cols;
    return [cx + ((i % cols) - (inRow - 1) / 2) * spacing, cz + (row - (rows - 1) / 2) * spacing];
  });
}

/** Cámara cenital ligeramente inclinada a `dist` del punto mirado. */
const cameraAt = (target: Vec3, dist: number): Vec3 => [target[0], target[1] + dist * Math.cos(TILT), target[2] + dist * Math.sin(TILT)];

/** Plano general de la mesa completa. */
export function overview(width: number, height: number, fov: number, halfW: number, halfD: number): { camera: Vec3; target: Vec3 } {
  const t = Math.tan((fov * Math.PI) / 360);
  const dist = Math.max((halfD + 0.75) / t, (halfW + 0.75) / (t * (width / height)));
  return { camera: cameraAt([0, 0, 0], dist), target: [0, 0, 0] };
}

/** Distancia y punto de mira para que las posiciones quepan en la franja libre de la pantalla. */
function fit(layout: [number, number][], i: Required<Pick<FrameInput, 'radius' | 'fov' | 'width' | 'height'>>, top: number, bottom: number) {
  const { radius, fov, width, height } = i;
  const t = Math.tan((fov * Math.PI) / 360);
  const xs = layout.map((p) => p[0]);
  const zs = layout.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const halfX = (Math.max(...xs) - Math.min(...xs)) / 2 + radius;
  const halfZ = ((Math.max(...zs) - Math.min(...zs)) / 2 + radius) * Math.cos(TILT) + radius * Math.sin(TILT);
  const usable = Math.max(120, height - top - bottom);
  // Un dado nunca ocupa más de la mitad del lado corto libre.
  const closest = (radius * height) / (t * 0.5 * Math.min(width, usable));
  // La cara superior está a ~2·radio sobre la mesa: se suma para medir la distancia desde ella.
  const dist = Math.max(closest, ((halfZ * MARGIN) / t) * (height / usable), (halfX * MARGIN) / (t * (width / height))) + radius * 2;
  const worldPerPx = (2 * (dist - radius) * t) / height;
  const lift = ((bottom - top) / 2) * worldPerPx / Math.cos(TILT);
  const target: Vec3 = [cx, radius, cz + lift];
  const diePx = (radius * height) / ((dist - radius * 2) * t);
  return { camera: cameraAt(target, dist - radius), target, diePx };
}

/**
 * 1 dado: acercamiento. 2..6 dados legibles: se reúnen en rejilla y se encuadra el grupo.
 * Más dados, o demasiado pequeños para leerse: plano general + panel estadístico.
 */
export function frameDice(input: FrameInput): Frame {
  const { positions, radius, fov, width, height, halfW, halfD } = input;
  const top = input.insets?.top ?? 0;
  const bottom = input.insets?.bottom ?? 0;
  const stats = (diePx: number): Frame => ({ mode: 'stats', ...overview(width, height, fov, halfW, halfD), layout: positions, diePx });
  const n = positions.length;
  if (n === 0 || n > MAX_FRAMED_DICE) return stats(0);
  const dims = { radius, fov, width, height };
  if (n === 1) return { mode: 'single', layout: positions, ...fit(positions, dims, top, bottom) };

  const cx = positions.reduce((a, p) => a + p[0], 0) / n;
  const cz = positions.reduce((a, p) => a + p[1], 0) / n;
  const spacing = radius * SPACING;
  let best: Frame | null = null;
  for (let cols = 1; cols <= n; cols++) {
    const gw = ((cols - 1) * spacing) / 2 + radius;
    const gd = ((Math.ceil(n / cols) - 1) * spacing) / 2 + radius;
    if (gw > halfW || gd > halfD) continue;
    const layout = grid(n, cols, spacing, clamp(cx, -halfW + gw, halfW - gw), clamp(cz, -halfD + gd, halfD - gd));
    const f = fit(layout, dims, top, bottom);
    if (!best || f.diePx > best.diePx) best = { mode: 'group', layout, ...f };
  }
  return best && best.diePx >= MIN_DIE_PX ? best : stats(best?.diePx ?? 0);
}
