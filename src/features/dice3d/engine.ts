import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { combineD100, createDieShape, readTopValue, type DieShape, type DieType } from './geometry';
import { buildDie } from './dieMesh';
import { frameDice, overview, type Frame, type FrameMode, type Vec3 } from './framing';
import { ResourceBin } from './resources';
import { buildTable } from './table';
import { ResultFx } from './effects';
import { FOCUS_MS, MAX_ROLL_MS, SETTLE_MS, SIM_SPEED } from './timing';
import { easeOutCubic, type ResultKind } from './focus';
import { applyMoves, planDice, type CamState, type DieMove } from './focusAnim';
import { buildLights } from './lights';
import { createWorld, throwBody } from './physics';
import type { DiceSetId, TrayId } from './sets';

export type RollDie = DieType | 'd100';
export type HapticKind = 'bounce' | 'crit' | 'fumble';
export interface BoardOptions {
  fpsCap: number;
  set: DiceSetId;
  tray: TrayId;
  /** Modo ahorro: sin sombras ni barniz y texturas a media resolución. */
  saver?: boolean;
  onHaptic?: (k: HapticKind) => void;
  onFps?: (fps: number) => void;
  /** Color de acento (camaleónico) para el aro y las brasas del 20 natural. */
  accent?: number;
  /** Efecto especial que arranca: la UI añade viñeta y etiqueta. */
  onEffect?: (k: 'crit' | 'fumble') => void;
}
interface Live { shape: DieShape; mesh: THREE.Group; body: CANNON.Body; group: number; own: { dispose(): void }[] }
type Insets = { top?: number; bottom?: number };
const RADIUS = 0.9;
const vec = (v: Vec3) => new THREE.Vector3(...v);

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

/** Tablero 3D: Three.js (render) + cannon-es (física). Debe llamarse a dispose() al desmontar. */
export class DiceBoard {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
  private world: CANNON.World;
  private dieMaterial: CANNON.Material;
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
  private bin = new ResourceBin();
  private saver: boolean;
  private lookAt = new THREE.Vector3();
  /** Encuadre vigente: se recalcula si el lienzo cambia de tamaño. */
  private framed: { positions: [number, number][]; insets: Insets } | null = null;
  private settleResolve: (() => void) | null = null;
  private fx: ResultFx;
  private focusing = false;
  private focusAnim: { t0: number; dur: number; resolve: () => void; frames: DieMove[]; cam: { from: CamState; to: CamState } } | null = null;

  constructor(private readonly canvas: HTMLCanvasElement, private opts: BoardOptions) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' });
    this.saver = !!opts.saver;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.saver ? 1.5 : 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.frameMs = 1000 / opts.fpsCap;
    buildLights(this.scene, this.renderer, this.saver, this.bin);
    this.scene.add(buildTable(opts.tray, HALF_W, HALF_D, this.saver, this.bin));

    ({ world: this.world, dieMaterial: this.dieMaterial } = createWorld(HALF_W, HALF_D));

    this.fx = new ResultFx(this.scene, this.camera, opts.accent ?? 0xd9a441);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.resize();
    this.raf = requestAnimationFrame(this.loop);
  }

  private resize() {
    const w = this.canvas.clientWidth || 300;
    const h = this.canvas.clientHeight || 400;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    // Al aparecer el resultado cambia la altura del lienzo: se conserva el encuadre.
    if (this.framed) {
      const f = this.computeFrame(this.framed.positions, this.framed.insets);
      if (this.focusAnim) this.focusAnim.cam.to = { pos: vec(f.camera), target: vec(f.target) };
      else this.setCamera(vec(f.camera), vec(f.target));
    } else this.setOverview();
  }

  private setCamera(pos: THREE.Vector3, target: THREE.Vector3) {
    this.camera.position.copy(pos);
    this.lookAt.copy(target);
    this.camera.lookAt(target);
  }

  private setOverview() {
    const o = overview(this.canvas.clientWidth || 300, this.canvas.clientHeight || 400, this.camera.fov, HALF_W, HALF_D);
    this.setCamera(vec(o.camera), vec(o.target));
  }

  private computeFrame(positions: [number, number][], insets: Insets): Frame {
    return frameDice({ positions, radius: RADIUS, fov: this.camera.fov, width: this.canvas.clientWidth || 300, height: this.canvas.clientHeight || 400, insets, halfW: HALF_W, halfD: HALF_D });
  }

  private clearDice() {
    for (const d of this.dice) {
      this.scene.remove(d.mesh);
      this.world.removeBody(d.body);
      d.own.forEach((o) => o.dispose());
    }
    this.dice = [];
  }

  private spawn(type: DieType, index: number, total: number, power: number, tensSet: boolean): Live {
    const shape = createDieShape(type, RADIUS);
    const { group, own } = buildDie(shape, type, this.opts.set, tensSet, this.saver, this.bin);
    this.scene.add(group);

    const body = throwBody(shape, this.dieMaterial, index, total, power, HALF_D);
    body.addEventListener('collide', (e: { contact?: CANNON.ContactEquation }) => {
      const v = Math.abs(e.contact?.getImpactVelocityAlongNormal() ?? 0);
      const now = performance.now();
      if (v > 3 && now - this.lastBounce > 90) {
        this.lastBounce = now;
        this.opts.onHaptic?.('bounce');
      }
    });
    this.world.addBody(body);
    return { shape, mesh: group, body, group: index, own };
  }

  /** Lanza los dados y resuelve con los valores finales (d100 devuelve 1 valor combinado). `power` 0..1. */
  async roll(types: RollDie[], power = 0.6): Promise<number[]> {
    this.skip();
    this.fx.stop();
    this.focusing = false;
    this.framed = null;
    this.setOverview();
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
   * Tras asentarse: la cámara viaja al encuadre de todos los dados (ease-out) y cada cara ganadora queda mirando
   * a cámara y derecha. Devuelve 'stats' si no caben legibles: plano general y el panel lo pone la interfaz.
   */
  focus(winners: number[], effect: ResultKind = null, insets: Insets = {}): Promise<FrameMode> {
    if (this.disposed || this.dice.length === 0) return Promise.resolve('single');
    const positions = this.dice.map((d) => [d.body.position.x, d.body.position.z] as [number, number]);
    const frame = this.computeFrame(positions, insets);
    this.framed = { positions, insets };
    const to = { pos: vec(frame.camera), target: vec(frame.target) };
    this.focusing = true;
    const frames = planDice(
      this.dice.map((d) => ({ shape: d.shape, mesh: d.mesh, group: d.group, quaternion: new THREE.Quaternion(d.body.quaternion.x, d.body.quaternion.y, d.body.quaternion.z, d.body.quaternion.w) })),
      winners,
      frame,
      RADIUS,
    );
    const cam = { from: { pos: this.camera.position.clone(), target: this.lookAt.clone() }, to };
    return new Promise<FrameMode>((resolve) => {
      this.focusAnim = { t0: performance.now(), dur: FOCUS_MS, resolve: () => { resolve(frame.mode); if (!this.disposed && effect) this.playEffect(effect, winners[0]); }, frames, cam };
    });
  }

  private stepFocus(now: number): void {
    const a = this.focusAnim;
    if (!a) return;
    const k = easeOutCubic((now - a.t0) / a.dur);
    this.setCamera(a.cam.from.pos.clone().lerp(a.cam.to.pos, k), a.cam.from.target.clone().lerp(a.cam.to.target, k));
    applyMoves(this.dice.map((d) => d.mesh), a.frames, k);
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
    this.bin.dispose();
    this.settleResolve?.();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
