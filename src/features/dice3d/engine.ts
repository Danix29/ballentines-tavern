import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { combineD100, createDieShape, readTopFace, readTopValue, type DieShape, type DieType } from './geometry';
import { ResultFx } from './effects';
import { FOCUS_MS, MAX_ROLL_MS, SETTLE_MS, SIM_SPEED } from './timing';
import { easeOutCubic, faceUpright, focusLook, gridLayout, type ResultKind } from './focus';
import { DICE_SETS, TRAYS, type DiceSetId, type TrayId } from './sets';

export type RollDie = DieType | 'd100';
export type HapticKind = 'bounce' | 'crit' | 'fumble';
export interface BoardOptions {
  fpsCap: number;
  set: DiceSetId;
  tray: TrayId;
  onHaptic?: (k: HapticKind) => void;
  onFps?: (fps: number) => void;
  /** Color de acento (camaleónico) para el aro y las brasas del 20 natural. */
  accent?: number;
  /** Efecto especial que arranca: la UI añade viñeta y etiqueta. */
  onEffect?: (k: 'crit' | 'fumble') => void;
}
interface Live { shape: DieShape; mesh: THREE.Group; body: CANNON.Body; group: number }

const HALF_W = 3.4;
const HALF_D = 4.4;
let webglProbe: boolean | null = null;
/** WebGL puede no estar disponible (emuladores, WebView sin GPU): en ese caso se usa la tirada rápida 2D. */
export function webglAvailable(): boolean {
  if (webglProbe === null) {
    try {
      const c = document.createElement('canvas');
      const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
      webglProbe = !!gl;
      gl?.getExtension('WEBGL_lose_context')?.loseContext(); // no dejar el contexto de prueba vivo
    } catch {
      webglProbe = false;
    }
  }
  return webglProbe;
}

const textureCache = new Map<string, THREE.CanvasTexture>();

function numberTexture(text: string, color: string): THREE.CanvasTexture {
  const k = `${text}|${color}`;
  const cached = textureCache.get(k);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  ctx.fillStyle = color;
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 64, 68);
  if (text === '6' || text === '9') ctx.fillRect(44, 112, 40, 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(k, t);
  return t;
}

/** Tablero 3D: Three.js (render) + cannon-es (física). Debe llamarse a dispose() al desmontar. */
export class DiceBoard {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
  private world = new CANNON.World({ gravity: new CANNON.Vec3(0, -45, 0) });
  private dice: Live[] = [];
  private raf = 0;
  private last = 0;
  private acc = 0;
  private frameMs: number;
  private lastBounce = 0;
  private disposed = false;
  private ro: ResizeObserver;
  private fpsCount = 0;
  private fpsT = performance.now();
  private floorMat: THREE.MeshStandardMaterial;
  private disposables: { dispose(): void }[] = [];
  private settleResolve: (() => void) | null = null;
  private fx: ResultFx;
  private focusing = false;
  private focusAnim: { t0: number; dur: number; resolve: () => void; frames: { from: THREE.Vector3; to: THREE.Vector3; qFrom: THREE.Quaternion; qTo: THREE.Quaternion; s0: number; s1: number; o: number; mats: THREE.Material[] }[] } | null = null;

  constructor(private readonly canvas: HTMLCanvasElement, private opts: BoardOptions) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.frameMs = 1000 / opts.fpsCap;
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(3, 10, 4);
    this.scene.add(sun);

    const tray = TRAYS.find((t) => t.id === opts.tray) ?? TRAYS[0]!;
    this.floorMat = new THREE.MeshStandardMaterial({ color: tray.floor, roughness: 0.95 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALF_W * 2, HALF_D * 2), this.floorMat);
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);
    this.disposables.push(floor.geometry, this.floorMat);
    this.buildWalls(tray.wall);

    this.world.allowSleep = true;
    const dm = new CANNON.Material('die');
    const tm = new CANNON.Material('tray');
    this.world.addContactMaterial(new CANNON.ContactMaterial(dm, tm, { friction: 0.35, restitution: 0.32 }));
    this.world.addContactMaterial(new CANNON.ContactMaterial(dm, dm, { friction: 0.2, restitution: 0.3 }));
    this.dieMaterial = dm;
    this.addStatic(new CANNON.Vec3(0, 0, 0), new CANNON.Quaternion().setFromEuler(-Math.PI / 2, 0, 0), tm);
    this.addStatic(new CANNON.Vec3(0, 8, 0), new CANNON.Quaternion().setFromEuler(Math.PI / 2, 0, 0), tm);
    this.addStatic(new CANNON.Vec3(-HALF_W, 0, 0), new CANNON.Quaternion().setFromEuler(0, Math.PI / 2, 0), tm);
    this.addStatic(new CANNON.Vec3(HALF_W, 0, 0), new CANNON.Quaternion().setFromEuler(0, -Math.PI / 2, 0), tm);
    this.addStatic(new CANNON.Vec3(0, 0, -HALF_D), new CANNON.Quaternion(), tm);
    this.addStatic(new CANNON.Vec3(0, 0, HALF_D), new CANNON.Quaternion().setFromEuler(0, Math.PI, 0), tm);

    this.fx = new ResultFx(this.scene, this.camera, opts.accent ?? 0xd9a441);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.resize();
    this.raf = requestAnimationFrame(this.loop);
  }

  private dieMaterial: CANNON.Material;

  private addStatic(pos: CANNON.Vec3, q: CANNON.Quaternion, mat: CANNON.Material) {
    const b = new CANNON.Body({ mass: 0, shape: new CANNON.Plane(), material: mat });
    b.position.copy(pos);
    b.quaternion.copy(q);
    this.world.addBody(b);
  }

  private buildWalls(color: number) {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
    this.disposables.push(mat);
    const mk = (w: number, x: number, z: number) => {
      const g = new THREE.BoxGeometry(w, 0.6, 0.3);
      this.disposables.push(g);
      const m = new THREE.Mesh(g, mat);
      m.position.set(x, 0.3, z);
      return m;
    };
    const n = mk(HALF_W * 2, 0, -HALF_D);
    const s = mk(HALF_W * 2, 0, HALF_D);
    const e = mk(HALF_D * 2, HALF_W, 0);
    e.rotation.y = Math.PI / 2;
    const w = mk(HALF_D * 2, -HALF_W, 0);
    w.rotation.y = Math.PI / 2;
    this.scene.add(n, s, e, w);
  }

  setFpsCap(fps: number) {
    this.opts.fpsCap = fps;
    this.frameMs = 1000 / fps;
  }

  private resize() {
    const w = this.canvas.clientWidth || 300;
    const h = this.canvas.clientHeight || 400;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    const fov = THREE.MathUtils.degToRad(this.camera.fov);
    const needW = HALF_W + 0.6;
    const needH = HALF_D + 0.6;
    const dist = Math.max(needH / Math.tan(fov / 2), needW / (Math.tan(fov / 2) * this.camera.aspect));
    this.camera.position.set(0, dist * 0.96, dist * 0.28);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateProjectionMatrix();
  }

  private clearDice() {
    for (const d of this.dice) {
      this.scene.remove(d.mesh);
      this.world.removeBody(d.body);
      d.mesh.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          (Array.isArray(m.material) ? m.material : [m.material]).forEach((mt) => mt.dispose());
        }
      });
    }
    this.dice = [];
  }

  private spawn(type: DieType, index: number, total: number, power: number, tensSet: boolean): Live {
    const set = DICE_SETS.find((s) => s.id === this.opts.set) ?? DICE_SETS[0]!;
    const shape = createDieShape(type, 0.9);
    const mat = new THREE.MeshStandardMaterial({ color: tensSet ? set.tens : set.body, metalness: set.metalness, roughness: set.roughness, flatShading: true });
    const group = new THREE.Group();
    group.add(new THREE.Mesh(shape.geometry, mat));
    for (const f of shape.faces) {
      const label = type === 'd10' && f.value === 10 ? '0' : String(f.value);
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(f.size * 1.05, f.size * 1.05), new THREE.MeshBasicMaterial({ map: numberTexture(label, set.number), transparent: true, depthWrite: false }));
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), f.normal);
      plane.quaternion.copy(q);
      const upLocal = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
      const want = f.verts[0]!.clone().sub(f.center).normalize();
      const ang = Math.atan2(new THREE.Vector3().crossVectors(upLocal, want).dot(f.normal), upLocal.dot(want));
      plane.rotateZ(ang);
      plane.position.copy(f.center).addScaledVector(f.normal, 0.004);
      group.add(plane);
    }
    this.scene.add(group);

    const verts: CANNON.Vec3[] = [];
    const idx = new Map<string, number>();
    const faces: number[][] = shape.faces.map((f) =>
      f.verts.map((v) => {
        const k = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
        if (!idx.has(k)) {
          idx.set(k, verts.length);
          verts.push(new CANNON.Vec3(v.x, v.y, v.z));
        }
        return idx.get(k) as number;
      }),
    );
    const body = new CANNON.Body({ mass: 1, material: this.dieMaterial, sleepSpeedLimit: 0.15, sleepTimeLimit: 0.4, angularDamping: 0.15, linearDamping: 0.05 });
    body.addShape(new CANNON.ConvexPolyhedron({ vertices: verts, faces }));
    const spread = (index - (total - 1) / 2) * 1.7;
    body.position.set(spread + (Math.random() - 0.5), 3.5 + index * 0.4, HALF_D - 1.2);
    body.quaternion.setFromEuler(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
    const sp = 8 + 8 * power;
    body.velocity.set((Math.random() - 0.5) * 5, -2 - 4 * power, -sp);
    body.angularVelocity.set((Math.random() - 0.5) * 30 * (0.6 + power), (Math.random() - 0.5) * 30 * (0.6 + power), (Math.random() - 0.5) * 30 * (0.6 + power));
    body.addEventListener('collide', (e: { contact?: CANNON.ContactEquation }) => {
      const v = Math.abs(e.contact?.getImpactVelocityAlongNormal() ?? 0);
      const now = performance.now();
      if (v > 3 && now - this.lastBounce > 90) {
        this.lastBounce = now;
        this.opts.onHaptic?.('bounce');
      }
    });
    this.world.addBody(body);
    return { shape, mesh: group, body, group: index };
  }

  /** Lanza los dados y resuelve con los valores finales (d100 devuelve 1 valor combinado). `power` 0..1. */
  async roll(types: RollDie[], power = 0.6): Promise<number[]> {
    this.skip();
    this.fx.stop();
    this.focusing = false;
    this.clearDice();
    const expanded: { type: DieType; tens: boolean; owner: number }[] = [];
    types.forEach((t, i) => {
      if (t === 'd100') {
        expanded.push({ type: 'd10', tens: true, owner: i }, { type: 'd10', tens: false, owner: i });
      } else expanded.push({ type: t, tens: false, owner: i });
    });
    expanded.forEach((e, i) => {
      const live = this.spawn(e.type, i, expanded.length, Math.max(0, Math.min(1, power)), e.tens);
      live.group = e.owner;
      this.dice.push(live);
    });
    await new Promise<void>((resolve) => {
      this.settleResolve = resolve;
      this.rollStart = performance.now();
      this.stillSince = 0;
    });
    if (this.disposed || this.dice.length === 0) return []; // cancelado a mitad de tirada
    const raw = this.dice.map((d) => readTopValue(d.shape, new THREE.Quaternion(d.body.quaternion.x, d.body.quaternion.y, d.body.quaternion.z, d.body.quaternion.w)));
    const results: number[] = [];
    types.forEach((t, i) => {
      const mine = this.dice.map((d, k) => ({ d, v: raw[k] as number })).filter((x) => x.d.group === i);
      results.push(t === 'd100' ? combineD100(mine[0]!.v, mine[1]!.v) : (mine[0]!.v as number));
    });
    return results; // crítico/pifia: háptica y sonido los gestiona RollOverlay según el grado
  }

  private rollStart = 0;
  private stillSince = 0;

  /** Resalta (escala + brillo) los dados cuyos índices de tirada se indican. */
  highlight(winners: number[]) {
    this.dice.forEach((d) => {
      const win = winners.includes(d.group);
      d.mesh.scale.setScalar(win ? 1.18 : 0.88);
    });
  }

  private checkSettled(now: number) {
    if (!this.settleResolve || this.dice.length === 0) return;
    const still = this.dice.every((d) => d.body.sleepState === CANNON.Body.SLEEPING || (d.body.velocity.lengthSquared() < 0.02 && d.body.angularVelocity.lengthSquared() < 0.02));
    if (still) this.stillSince ||= now;
    else this.stillSince = 0;
    if ((this.stillSince && now - this.stillSince > SETTLE_MS) || now - this.rollStart > MAX_ROLL_MS) {
      const r = this.settleResolve;
      this.settleResolve = null;
      r();
    }
  }

  private loop = (t: number) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = t - this.last;
    if (dt < this.frameMs - 1) return;
    this.last = t;
    this.acc = Math.min(dt / 1000, 0.05);
    this.world.step(1 / 60, this.acc * SIM_SPEED, 5);
    if (!this.focusing) {
      for (const d of this.dice) {
        d.mesh.position.set(d.body.position.x, d.body.position.y, d.body.position.z);
        d.mesh.quaternion.set(d.body.quaternion.x, d.body.quaternion.y, d.body.quaternion.z, d.body.quaternion.w);
      }
    }
    this.stepFocus(performance.now());
    this.fx.update(performance.now(), this.acc);
    this.checkSettled(performance.now());
    this.renderer.render(this.scene, this.camera);
    this.fpsCount++;
    const now = performance.now();
    if (now - this.fpsT >= 1000) {
      this.opts.onFps?.(this.fpsCount);
      this.fpsCount = 0;
      this.fpsT = now;
    }
  };

  isFocusing(): boolean {
    return this.focusing && this.focusAnim !== null;
  }

  /** Salta la animación de acercamiento (toque del usuario). */
  skip(): void {
    if (this.focusAnim) this.focusAnim.t0 = -1e9;
  }

  /**
   * Tras asentarse: acerca el resultado a cámara (~650 ms, ease-out). La cara ganadora queda perpendicular a la
   * cámara y con el número derecho; el dado descartado (ventaja/desventaja) queda atrás y atenuado.
   */
  focus(winners: number[], effect: ResultKind = null): Promise<void> {
    if (this.disposed || this.dice.length === 0) return Promise.resolve();
    this.camera.updateMatrixWorld();
    const camPos = this.camera.position.clone();
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    const n = this.dice.length;
    const hasLoser = winners.length > 0 && winners.length < new Set(this.dice.map((d) => d.group)).size;
    const base = focusLook(n, true, false).scale;
    const grid = gridLayout(n, 2 * 0.9 * base * 1.08);
    this.focusing = true;
    const frames = this.dice.map((d, i) => {
      const q = new THREE.Quaternion(d.body.quaternion.x, d.body.quaternion.y, d.body.quaternion.z, d.body.quaternion.w);
      const face = readTopFace(d.shape, q);
      const look = focusLook(n, winners.includes(d.group), hasLoser);
      const [gx, gy] = grid[i] as [number, number];
      const to = camPos.clone().addScaledVector(fwd, 7 + look.back).addScaledVector(right, gx).addScaledVector(up, gy - 0.1);
      const qTo = faceUpright(face.normal, face.verts[0]!.clone().sub(face.center), fwd.clone().negate(), up);
      // Materiales a atenuar (solo el dado descartado): se recogen y se marcan como transparentes una única vez.
      const mats: THREE.Material[] = [];
      if (look.opacity < 1) {
        d.mesh.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) for (const mt of Array.isArray(m.material) ? m.material : [m.material]) { mt.transparent = true; mats.push(mt); }
        });
      }
      return { from: d.mesh.position.clone(), to, qFrom: d.mesh.quaternion.clone(), qTo, s0: d.mesh.scale.x, s1: look.scale, o: look.opacity, mats };
    });
    return new Promise<void>((resolve) => {
      this.focusAnim = { t0: performance.now(), dur: FOCUS_MS, resolve: () => { resolve(); if (!this.disposed && effect) this.playEffect(effect, winners[0]); }, frames };
    });
  }

  private stepFocus(now: number): void {
    const a = this.focusAnim;
    if (!a) return;
    const k = easeOutCubic((now - a.t0) / a.dur);
    this.dice.forEach((d, i) => {
      const f = a.frames[i];
      if (!f) return;
      d.mesh.position.lerpVectors(f.from, f.to, k);
      d.mesh.quaternion.slerpQuaternions(f.qFrom, f.qTo, k);
      d.mesh.scale.setScalar(f.s0 + (f.s1 - f.s0) * k);
      for (const mt of f.mats) mt.opacity = 1 + (f.o - 1) * k;
    });
    if (k >= 1) {
      this.focusAnim = null;
      a.resolve();
    }
  }

  /** Efectos del 20 natural y del 1 natural (háptica y UI incluidas). */
  playEffect(kind: 'crit' | 'fumble', winnerGroup?: number): void {
    if (this.disposed) return;
    // El aro y las brasas salen del dado ganador, no del primero de la lista.
    const winner = (winnerGroup !== undefined ? this.dice.find((d) => d.group === winnerGroup) : undefined) ?? this.dice[0];
    const anchor = winner?.mesh.position.clone() ?? new THREE.Vector3();
    this.fx.start(kind, anchor, performance.now());
    this.opts.onHaptic?.(kind);
    this.opts.onEffect?.(kind);
  }

  /** Libera WebGL, geometrías, materiales y observadores. Imprescindible al desmontar. */
  dispose() {
    this.disposed = true;
    this.focusAnim?.resolve();
    this.focusAnim = null;
    this.fx.dispose();
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.clearDice();
    this.disposables.forEach((d) => d.dispose());
    this.settleResolve?.();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
