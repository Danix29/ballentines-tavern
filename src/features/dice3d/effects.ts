import * as THREE from 'three';
import type { ResultKind } from './focus';

const N = 70;

/**
 * Efectos del 20 natural (aro dorado/camaleónico, brasas, pulso de cámara) y del 1 natural (sacudida de cámara).
 * Pool único de partículas reutilizado entre tiradas; dispose() libera geometrías y materiales.
 */
export class ResultFx {
  private ring: THREE.Mesh | null = null;
  private points: THREE.Points | null = null;
  private vel = new Float32Array(N * 3);
  private kind: ResultKind = null;
  private t0 = 0;
  private base = new THREE.Vector3();
  private baseFov = 42;
  private anchor = new THREE.Vector3();
  active = false;

  constructor(
    private scene: THREE.Scene,
    private camera: THREE.PerspectiveCamera,
    private accent: number,
  ) {}

  private ensure() {
    if (this.points) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ color: this.accent, size: 0.14, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.points.frustumCulled = false;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 64), new THREE.MeshBasicMaterial({ color: this.accent, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    this.scene.add(this.points, this.ring);
  }

  start(kind: ResultKind, anchor: THREE.Vector3, now: number): void {
    this.stop();
    if (!kind) return;
    this.ensure();
    this.kind = kind;
    this.t0 = now;
    this.active = true;
    this.base.copy(this.camera.position);
    this.baseFov = this.camera.fov;
    this.anchor.copy(anchor);
    if (kind === 'crit' && this.points && this.ring) {
      const pos = this.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < N; i++) {
        pos.setXYZ(i, anchor.x, anchor.y, anchor.z);
        const a = Math.random() * Math.PI * 2;
        const s = 1.2 + Math.random() * 2.4;
        this.vel.set([Math.cos(a) * s, 1.5 + Math.random() * 2.5, Math.sin(a) * s * 0.4], i * 3);
      }
      pos.needsUpdate = true;
      this.ring.position.copy(anchor);
      this.ring.quaternion.copy(this.camera.quaternion);
    }
  }

  update(now: number, dt: number): void {
    if (!this.active || !this.kind) return;
    const t = (now - this.t0) / 1000;
    if (this.kind === 'fumble') {
      // sacudida corta y pesada con decaimiento rápido
      const k = Math.max(0, 1 - t / 0.45);
      this.camera.position.set(this.base.x + (Math.random() - 0.5) * 0.5 * k, this.base.y + (Math.random() - 0.5) * 0.35 * k, this.base.z + (Math.random() - 0.5) * 0.3 * k);
      if (t > 0.5) this.stop();
      return;
    }
    // crítico: pulso épico de cámara + aro + brasas
    const pulse = Math.sin(Math.min(1, t / 0.7) * Math.PI);
    this.camera.fov = this.baseFov * (1 - 0.07 * pulse);
    this.camera.updateProjectionMatrix();
    if (this.ring) {
      const s = 1.2 + t * 2.2;
      this.ring.scale.setScalar(s);
      (this.ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.9 - t * 0.9);
    }
    if (this.points) {
      const pos = this.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < N; i++) pos.setXYZ(i, pos.getX(i) + (this.vel[i * 3] as number) * dt, pos.getY(i) + (this.vel[i * 3 + 1] as number) * dt, pos.getZ(i) + (this.vel[i * 3 + 2] as number) * dt);
      pos.needsUpdate = true;
      (this.points.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - t / 1.8);
    }
    if (t > 1.9) this.stop();
  }

  stop(): void {
    if (this.active) {
      this.camera.position.copy(this.base);
      this.camera.fov = this.baseFov;
      this.camera.updateProjectionMatrix();
    }
    this.active = false;
    this.kind = null;
    if (this.points) (this.points.material as THREE.PointsMaterial).opacity = 0;
    if (this.ring) (this.ring.material as THREE.MeshBasicMaterial).opacity = 0;
  }

  dispose(): void {
    this.stop();
    for (const o of [this.points, this.ring]) {
      if (!o) continue;
      this.scene.remove(o);
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
    this.points = null;
    this.ring = null;
  }
}
