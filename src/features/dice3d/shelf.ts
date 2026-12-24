/** Bandejita de selección: escena ligera que el tablero dibuja en su mismo renderer (sin otro contexto WebGL). */
import * as THREE from 'three';
import { buildDie } from './dieMesh';
import { faceUpright } from './focus';
import { createDieShape, faceUpAxis } from './geometry';
import type { ResourceBin } from './resources';
import { TRAYS, type DiceSetId, type TrayId } from './sets';
import { SLOT, shelfSlots, type TrayItem } from './tray';

const RADIUS = 0.9;
const PITCH = (38 * Math.PI) / 180;
const UP = new THREE.Vector3(0, 1, 0);

interface Slot { group: THREE.Group; base: THREE.Quaternion; hit: THREE.Mesh; own: { dispose(): void }[] }

export class DiceShelf {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 40);
  private slots: Slot[] = [];
  private items: TrayItem[] = [];
  private ledge: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
  private hitGeometry = new THREE.BoxGeometry(SLOT, SLOT, SLOT);
  private hitMaterial = new THREE.MeshBasicMaterial({ visible: false });
  private ray = new THREE.Raycaster();
  private width = 300;
  private height = 96;

  constructor(private readonly set: DiceSetId, tray: TrayId, private readonly saver: boolean, private readonly bin: ResourceBin, environment: THREE.Texture | null, private readonly tint = '') {
    this.scene.environment = environment;
    this.scene.environmentIntensity = 0.55;
    const sun = new THREE.DirectionalLight(0xfff0d8, 1.8);
    sun.position.set(2, 6, 4);
    this.scene.add(new THREE.HemisphereLight(0xfff1dd, 0x20222c, 0.9), sun);
    const look = TRAYS.find((t) => t.id === tray) ?? TRAYS[0]!;
    this.ledge = new THREE.Mesh(new THREE.BoxGeometry(1, 0.3, 2.4), new THREE.MeshStandardMaterial({ color: look.wall, roughness: 0.7, metalness: 0.2 }));
    this.ledge.position.y = -RADIUS - 0.2;
    this.scene.add(this.ledge);
    this.camera.position.set(0, Math.sin(PITCH) * 12, Math.cos(PITCH) * 12);
    this.camera.lookAt(0, 0, 0);
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.layout();
  }

  setItems(items: TrayItem[]): void {
    this.clear();
    this.items = items;
    const toCam = this.camera.position.clone().normalize();
    const camUp = UP.clone().applyQuaternion(this.camera.quaternion);
    for (const item of items) {
      const type = item.die === 'd100' ? 'd10' : item.die;
      const shape = createDieShape(type, RADIUS);
      const { group, own } = buildDie(shape, type, this.set, item.die === 'd100', this.saver, this.bin, this.tint);
      const face = shape.faces.reduce((a, b) => (b.value > a.value ? b : a));
      // Ligeramente girado respecto a la cámara para que se lea el número y se vea el volumen.
      const base = new THREE.Quaternion().setFromAxisAngle(camUp, 0.28).multiply(faceUpright(face.normal, faceUpAxis(face), toCam, camUp));
      group.quaternion.copy(base);
      const hit = new THREE.Mesh(this.hitGeometry, this.hitMaterial);
      this.scene.add(group, hit);
      this.slots.push({ group, base, hit, own: [...own, shape.geometry] });
    }
    this.layout();
  }

  private layout(): void {
    const { scale } = shelfSlots(this.items.length, this.width, this.height);
    const halfW = this.width / 2 / scale;
    const halfH = this.height / 2 / scale;
    const lift = 7 / scale; // deja sitio a la etiqueta bajo cada dado
    Object.assign(this.camera, { left: -halfW, right: halfW, top: halfH - lift, bottom: -halfH - lift });
    this.camera.updateProjectionMatrix();
    this.ledge.scale.x = Math.max(1, halfW * 2 - 0.3);
    this.slots.forEach((s, i) => {
      const x = (i - (this.slots.length - 1) / 2) * SLOT;
      s.group.position.x = x;
      s.hit.position.x = x;
    });
    this.scene.updateMatrixWorld(true);
    this.camera.updateMatrixWorld(true);
  }

  /** Vaivén suave; `still` lo detiene (movimiento reducido). */
  update(now: number, still: boolean): void {
    if (still) return;
    this.slots.forEach((s, i) => s.group.quaternion.setFromAxisAngle(UP, Math.sin(now / 900 + i) * 0.22).multiply(s.base));
  }

  /** `x`, `y` en píxeles relativos a la esquina superior izquierda de la franja. */
  pick(x: number, y: number): TrayItem | null {
    this.ray.setFromCamera(new THREE.Vector2((x / this.width) * 2 - 1, 1 - (y / this.height) * 2), this.camera);
    const hit = this.ray.intersectObjects(this.slots.map((s) => s.hit), false)[0];
    return hit ? (this.items[this.slots.findIndex((s) => s.hit === hit.object)] ?? null) : null;
  }

  private clear(): void {
    for (const s of this.slots) {
      this.scene.remove(s.group, s.hit);
      s.own.forEach((o) => o.dispose());
    }
    this.slots = [];
    this.items = [];
  }

  dispose(): void {
    this.clear();
    this.scene.remove(this.ledge);
    this.ledge.geometry.dispose();
    this.ledge.material.dispose();
    this.hitGeometry.dispose();
    this.hitMaterial.dispose();
  }
}

/** Un fotograma: la mesa arriba y, si hay bandejita, su franja inferior en el mismo renderer. */
export function drawFrame(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, shelf: DiceShelf | null, view: { w: number; h: number; shelf: number }, now: number, still: boolean): void {
  if (!shelf) return void r.render(scene, camera);
  r.setScissorTest(true);
  r.setViewport(0, view.shelf, view.w, view.h);
  r.setScissor(0, view.shelf, view.w, view.h);
  r.render(scene, camera);
  shelf.update(now, still);
  r.setViewport(0, 0, view.w, view.shelf);
  r.setScissor(0, 0, view.w, view.shelf);
  r.render(shelf.scene, shelf.camera);
}
