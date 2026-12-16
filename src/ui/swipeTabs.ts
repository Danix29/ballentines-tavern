export const SWIPE_MIN_PX = 56;
export const SWIPE_DOMINANCE = 1.5;
export const EDGE_PX = 24;

/** Los bordes laterales pertenecen al gesto nativo de "atrás" de Android e iOS. */
export const startsAtEdge = (x: number, width: number): boolean => x < EDGE_PX || x > width - EDGE_PX;

/** Deslizar a la izquierda avanza; a la derecha retrocede. Los gestos cortos o verticales se ignoran. */
export function swipeStep(dx: number, dy: number): -1 | 0 | 1 {
  if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) <= Math.abs(dy) * SWIPE_DOMINANCE) return 0;
  return dx < 0 ? 1 : -1;
}

/** Pestaña vecina, sin dar la vuelta en los extremos. */
export const neighbourTab = <T>(tabs: readonly T[], current: T, step: -1 | 0 | 1): T => tabs[Math.max(0, Math.min(tabs.length - 1, tabs.indexOf(current) + step))] ?? current;

export interface GestureNode {
  tagName: string;
  scrollWidth: number;
  clientWidth: number;
  parentElement: GestureNode | null;
  getAttribute(name: string): string | null;
}

const BLOCKED_TAGS = new Set(['CANVAS', 'INPUT', 'TEXTAREA', 'SELECT']);

/** ¿Empieza el gesto en un control que ya usa el arrastre (3D, campos, filas con scroll horizontal o un modal)? */
export function blocksSwipe(start: GestureNode | null, overflowX: (n: GestureNode) => string): boolean {
  for (let n = start; n; n = n.parentElement) {
    if (BLOCKED_TAGS.has(n.tagName) || n.getAttribute('role') === 'dialog') return true;
    if (n.scrollWidth > n.clientWidth + 1 && /auto|scroll/.test(overflowX(n))) return true;
  }
  return false;
}
