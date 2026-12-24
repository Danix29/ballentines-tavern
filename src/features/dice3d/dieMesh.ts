/** Malla visual de un dado: cuerpo PBR, aristas biseladas y numerales grabados. */
import * as THREE from 'three';
import { faceUpAxis, type DieShape, type DieType } from './geometry';
import { materialRecipe, tintedRecipe, type MaterialRecipe } from './materials';
import type { Painter } from './paint';
import type { ResourceBin } from './resources';
import type { DiceSetId } from './sets';

function numeral(label: string, r: MaterialRecipe): Painter {
  return (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const x = w / 2;
    const y = h * 0.53;
    ctx.font = `bold ${Math.round(w * 0.66)}px 'Times New Roman', 'Noto Serif', serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const draw = (color: string, d: number) => {
      ctx.fillStyle = color;
      ctx.fillText(label, x + d, y + d);
      if (label === '6' || label === '9') ctx.fillRect(x - w * 0.16 + d, h * 0.88 + d, w * 0.32, h * 0.05);
    };
    if (r.halo) {
      ctx.shadowColor = r.halo;
      ctx.shadowBlur = w * 0.14;
      draw(r.halo, 0);
      ctx.shadowBlur = 0;
    }
    draw(r.bevel, w * 0.03);
    draw(r.ink, 0);
  };
}

export function buildDie(shape: DieShape, type: DieType, setId: DiceSetId, tens: boolean, saver: boolean, bin: ResourceBin, tint = ''): { group: THREE.Group; own: { dispose(): void }[] } {
  const r = tint ? tintedRecipe(materialRecipe(setId), tint) : materialRecipe(setId);
  const look = setId + tint; // las texturas se guardan por aspecto
  const size = saver ? 128 : 256;
  const tex = (kind: 'map' | 'bump' | 'rough' | 'emissive', paint: Painter) => bin.texture(`${look}:${kind}`, size, size, paint, kind === 'map' || kind === 'emissive');
  const params: THREE.MeshStandardMaterialParameters = {
    map: tex('map', r.map),
    color: tens ? 0xa8a8b4 : 0xffffff,
    metalness: r.metalness,
    roughness: r.roughness,
    roughnessMap: tex('rough', r.rough),
    bumpMap: tex('bump', r.bump),
    bumpScale: r.bumpScale,
    envMapIntensity: r.envIntensity,
    flatShading: true,
  };
  if (r.emissive) Object.assign(params, { emissive: 0xffffff, emissiveMap: tex('emissive', r.emissive), emissiveIntensity: r.emissiveIntensity ?? 0.5 });
  const body = saver ? new THREE.MeshStandardMaterial(params) : new THREE.MeshPhysicalMaterial({ ...params, clearcoat: r.clearcoat, clearcoatRoughness: 0.12 });

  const geometry = shape.geometry;
  const edges = new THREE.EdgesGeometry(geometry, 12);
  const edgeMat = new THREE.LineBasicMaterial({ color: r.edge, transparent: true, opacity: r.edgeOpacity });
  edgeMat.userData.opacity = r.edgeOpacity;
  const own: { dispose(): void }[] = [geometry, body, edges, edgeMat];

  const group = new THREE.Group();
  const mesh = new THREE.Mesh(geometry, body);
  mesh.castShadow = !saver;
  group.add(mesh, new THREE.LineSegments(edges, edgeMat));

  for (const f of shape.faces) {
    const label = type === 'd10' && f.value === 10 ? '0' : String(f.value);
    const plane = new THREE.PlaneGeometry(f.size * 1.05, f.size * 1.05);
    const mat = new THREE.MeshBasicMaterial({ map: bin.texture(`${look}:n${label}`, 128, 128, numeral(label, r), true), transparent: true, depthWrite: false, toneMapped: false });
    own.push(plane, mat);
    const m = new THREE.Mesh(plane, mat);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), f.normal);
    m.quaternion.copy(q);
    const upLocal = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    const want = faceUpAxis(f);
    m.rotateZ(Math.atan2(new THREE.Vector3().crossVectors(upLocal, want).dot(f.normal), upLocal.dot(want)));
    m.position.copy(f.center).addScaledVector(f.normal, 0.006);
    group.add(m);
  }
  return { group, own };
}
