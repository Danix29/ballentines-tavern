/** Bandeja física: suelo, marco biselado con pared interior, ribete y cantoneras. */
import * as THREE from 'three';
import type { Painter } from './paint';
import type { ResourceBin } from './resources';
import type { TrayId } from './sets';
import { TRAY_RECIPES } from './trayRecipes';

export const FRAME_WIDTH = 0.62;
const FRAME_HEIGHT = 0.55;

function rectPath<T extends THREE.Path>(p: T, hw: number, hd: number, radius: number): T {
  p.moveTo(-hw + radius, -hd);
  p.lineTo(hw - radius, -hd);
  p.quadraticCurveTo(hw, -hd, hw, -hd + radius);
  p.lineTo(hw, hd - radius);
  p.quadraticCurveTo(hw, hd, hw - radius, hd);
  p.lineTo(-hw + radius, hd);
  p.quadraticCurveTo(-hw, hd, -hw, hd - radius);
  p.lineTo(-hw, -hd + radius);
  p.quadraticCurveTo(-hw, -hd, -hw + radius, -hd);
  return p;
}

/** Anillo rectangular extruido con bisel; la cara interior queda en (hw, hd). */
function ring(hw: number, hd: number, width: number, height: number, bevel: number, radius: number): THREE.ExtrudeGeometry {
  const shape = rectPath(new THREE.Shape(), hw + width - bevel, hd + width - bevel, radius * 2);
  shape.holes.push(rectPath(new THREE.Path(), hw + bevel, hd + bevel, radius));
  const g = new THREE.ExtrudeGeometry(shape, { depth: height - bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 6 });
  g.rotateX(-Math.PI / 2);
  return g;
}

export function buildTable(id: TrayId, halfW: number, halfD: number, saver: boolean, bin: ResourceBin): THREE.Group {
  const r = TRAY_RECIPES[id] ?? TRAY_RECIPES.terciopelo;
  const group = new THREE.Group();
  const fw = saver ? 384 : 768;
  const fh = Math.round((fw * halfD) / halfW);
  const tex = (kind: string, w: number, h: number, paint: Painter, color: boolean) => bin.texture(`tray:${id}:${kind}`, w, h, paint, color);
  const std = (p: THREE.MeshStandardMaterialParameters) => bin.track(new THREE.MeshStandardMaterial(p));
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(bin.track(geometry), material);
    m.position.set(x, y, z);
    m.receiveShadow = !saver;
    m.castShadow = !saver && y > 0;
    group.add(m);
    return m;
  };

  const floorMat = std({
    map: tex('floor', fw, fh, r.floor, true),
    bumpMap: tex('floorBump', fw, fh, r.floorBump, false),
    bumpScale: 2,
    roughness: r.floorRough,
    metalness: r.floorMetal,
    ...(r.floorEmissive ? { emissive: 0xffffff, emissiveMap: tex('glow', fw, fh, r.floorEmissive, true) } : {}),
  });
  add(new THREE.PlaneGeometry(halfW * 2, halfD * 2), floorMat).rotation.x = -Math.PI / 2;

  // UV del extruido en unidades del mundo: se repite la textura del marco.
  const frameTex = tex('frame', saver ? 128 : 256, saver ? 128 : 256, r.frame, true);
  frameTex.wrapS = frameTex.wrapT = THREE.RepeatWrapping;
  frameTex.repeat.set(0.45, 0.45);
  const frameMat = std({ map: frameTex, roughness: r.frameRough, metalness: r.frameMetal });
  add(ring(halfW, halfD, FRAME_WIDTH, FRAME_HEIGHT, 0.09, 0.12), frameMat);
  // Moldura superior exterior.
  add(ring(halfW + FRAME_WIDTH * 0.55, halfD + FRAME_WIDTH * 0.55, FRAME_WIDTH * 0.45, 0.16, 0.05, 0.14), frameMat, 0, FRAME_HEIGHT);

  const metal = (s: { color: number; metal: number; emissive?: number }) => std({ color: s.color, metalness: s.metal, roughness: 0.35, emissive: s.emissive ?? 0, emissiveIntensity: 1 });
  add(ring(halfW - 0.14, halfD - 0.14, 0.05, 0.03, 0.008, 0.08), metal(r.trim), 0, 0.004);

  const studMat = metal(r.studs);
  const cornerX = halfW + FRAME_WIDTH * 0.34;
  const cornerZ = halfD + FRAME_WIDTH * 0.34;
  const plate = bin.track(new THREE.BoxGeometry(0.56, 0.07, 0.56));
  const rivet = bin.track(new THREE.SphereGeometry(0.075, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      add(plate, studMat, sx * cornerX, FRAME_HEIGHT + 0.02, sz * cornerZ);
      add(rivet, studMat, sx * cornerX, FRAME_HEIGHT + 0.06, sz * cornerZ);
    }
    add(rivet, studMat, sx * cornerX, FRAME_HEIGHT + 0.01, 0);
    add(rivet, studMat, 0, FRAME_HEIGHT + 0.01, sx * cornerZ);
  }
  return group;
}
