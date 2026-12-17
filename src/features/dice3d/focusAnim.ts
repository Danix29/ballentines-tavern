/** Animación de enfoque: la cámara viaja al encuadre y cada dado presenta su cara ganadora. */
import * as THREE from 'three';
import { faceUpright, focusLook } from './focus';
import type { Frame } from './framing';
import { faceUpAxis, readTopFace, type DieShape } from './geometry';

export interface FocusDie {
  shape: DieShape;
  mesh: THREE.Group;
  quaternion: THREE.Quaternion;
  group: number;
}
export interface DieMove { from: THREE.Vector3; to: THREE.Vector3; qFrom: THREE.Quaternion; qTo: THREE.Quaternion; s0: number; s1: number; o: number; mats: THREE.Material[] }
export interface CamState { pos: THREE.Vector3; target: THREE.Vector3 }

export function planDice(dice: FocusDie[], winners: number[], frame: Frame, radius: number): DieMove[] {
  const pos = new THREE.Vector3(...frame.camera);
  const target = new THREE.Vector3(...frame.target);
  const toCam = pos.clone().sub(target).normalize();
  const look = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, target, new THREE.Vector3(0, 1, 0)));
  const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(look);
  const n = dice.length;
  const hasLoser = winners.length > 0 && winners.length < new Set(dice.map((d) => d.group)).size;
  return dice.map((d, i) => {
    const rest = { from: d.mesh.position.clone(), qFrom: d.mesh.quaternion.clone(), s0: d.mesh.scale.x };
    // Demasiados dados: se quedan donde han caído.
    if (frame.mode === 'stats') return { ...rest, to: rest.from, qTo: rest.qFrom, s1: 1, o: 1, mats: [] };
    const face = readTopFace(d.shape, d.quaternion);
    const style = focusLook(n, winners.includes(d.group), hasLoser);
    const [x, z] = frame.layout[i] as [number, number];
    const qTo = faceUpright(face.normal, faceUpAxis(face), toCam, camUp);
    // Materiales a atenuar (solo el dado descartado): se marcan como transparentes una única vez.
    const mats: THREE.Material[] = [];
    if (style.opacity < 1) {
      d.mesh.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.material) for (const mt of Array.isArray(m.material) ? m.material : [m.material]) { mt.transparent = true; mats.push(mt); }
      });
    }
    return { ...rest, to: new THREE.Vector3(x, radius, z), qTo, s1: style.scale / focusLook(n, true, false).scale, o: style.opacity, mats };
  });
}

export function applyMoves(meshes: THREE.Group[], moves: DieMove[], k: number): void {
  meshes.forEach((mesh, i) => {
    const f = moves[i];
    if (!f) return;
    mesh.position.lerpVectors(f.from, f.to, k);
    mesh.quaternion.slerpQuaternions(f.qFrom, f.qTo, k);
    mesh.scale.setScalar(f.s0 + (f.s1 - f.s0) * k);
    for (const mt of f.mats) mt.opacity = (mt.userData.opacity ?? 1) * (1 + (f.o - 1) * k);
  });
}
