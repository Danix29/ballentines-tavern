import * as THREE from 'three';

export const easeOutCubic = (t: number): number => 1 - (1 - Math.max(0, Math.min(1, t))) ** 3;

/**
 * Orientación que deja la cara ganadora perpendicular a la cámara (su normal apunta a la cámara) y con el
 * número derecho: el "arriba" del número queda alineado con el "arriba" de la cámara.
 */
export function faceUpright(normalLocal: THREE.Vector3, upLocal: THREE.Vector3, towardCamera: THREE.Vector3, cameraUp: THREE.Vector3): THREE.Quaternion {
  const toCam = towardCamera.clone().normalize();
  const q1 = new THREE.Quaternion().setFromUnitVectors(normalLocal.clone().normalize(), toCam);
  const u = upLocal.clone().normalize().applyQuaternion(q1);
  const flat = (v: THREE.Vector3) => v.clone().addScaledVector(toCam, -v.dot(toCam)).normalize();
  const uProj = flat(u);
  const want = flat(cameraUp);
  const angle = Math.atan2(new THREE.Vector3().crossVectors(uProj, want).dot(toCam), uProj.dot(want));
  return new THREE.Quaternion().setFromAxisAngle(toCam, angle).multiply(q1);
}

/** Rejilla centrada (hasta 4 columnas) para encuadrar varios dados. Devuelve desplazamientos [x, y]. */
export function gridLayout(n: number, spacing: number, maxCols = 4): [number, number][] {
  const cols = Math.min(n, maxCols);
  const rows = Math.ceil(n / cols);
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? n - row * cols : cols;
    const col = i % cols;
    return [(col - (inRow - 1) / 2) * spacing, ((rows - 1) / 2 - row) * spacing] as [number, number];
  });
}

export interface FocusLook {
  scale: number;
  opacity: number;
  /** Distancia extra a la cámara (el descartado queda ligeramente atrás). */
  back: number;
}

/** Encuadre según el nº de dados y quién gana: el elegido grande e iluminado, el descartado atrás y atenuado. */
export function focusLook(n: number, isWinner: boolean, hasLoser: boolean): FocusLook {
  const base = n === 1 ? 1.9 : n <= 3 ? 1.5 : 1.05;
  if (!hasLoser) return { scale: base, opacity: 1, back: 0 };
  return isWinner ? { scale: base * 1.1, opacity: 1, back: 0 } : { scale: base * 0.78, opacity: 0.5, back: 0.9 };
}

export type ResultKind = 'crit' | 'fumble' | null;

/** 20 natural / 1 natural: solo cuenta el d20 conservado (ventaja/desventaja incluidas). */
export function criticalKind(types: readonly string[], values: readonly number[], winners: readonly number[]): ResultKind {
  if (!types.length || !types.every((t) => t === 'd20')) return null;
  const kept = winners.length ? values[winners[0] as number] : values[0];
  return kept === 20 ? 'crit' : kept === 1 ? 'fumble' : null;
}

/** Índice del dado conservado según ventaja/desventaja (el primero en caso de empate). */
export function keptIndex(values: readonly number[], mode: 'none' | 'advantage' | 'disadvantage'): number {
  if (mode === 'none' || values.length < 2) return 0;
  const target = mode === 'advantage' ? Math.max(...values) : Math.min(...values);
  return values.indexOf(target);
}

export const degreeKind = (degree: string): ResultKind => (degree === 'critico' ? 'crit' : degree === 'pifia' ? 'fumble' : null);
