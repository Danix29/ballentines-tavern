import { boardFps, nextPixelRatio } from '@/core/perf';
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { createDieShape, readTopValue, type DieShape, type DieType } from './geometry';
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
import { DiceShelf, drawFrame } from './shelf';
import { collectResults, expandDice, type RollDie } from './rollMap';
import { SHELF_PX, type TrayItem } from './tray';
export { webglAvailable } from './webgl';

import type { BoardOptions } from './boardOptions';
export type { RollDie } from './rollMap';
export type { BoardOptions, HapticKind } from './boardOptions';
interface Live { shape: DieShape; mesh: THREE.Group; body: CANNON.Body; group: number; own: { dispose(): void }[] }
type Insets = { top?: number; bottom?: number };
const RADIUS = 0.9;
const vec = (v: Vec3) => new THREE.Vector3(...v);

const HALF_W = 3.4;
const HALF_D = 4.4;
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
  private shelf: DiceShelf | null = null;
  private still = false;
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

    if (opts.shelf) {
      this.shelf = new DiceShelf(opts.set, opts.tray, this.saver, this.bin, this.scene.environment, opts.tint);
      this.still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    }
    this.fx = new ResultFx(this.scene, this.camera, opts.accent ?? 0xd9a441);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.resize();
    canvas.addEventListener?.('webglcontextrestored', this.onRestored);
    this.wake();
  }

  /** Reanuda el dibujo; el bucle se vuelve a dormir solo cuando no queda nada que mover. */
  private wake() {
    if (!this.raf && !this.disposed) this.raf = requestAnimationFrame(this.loop);
  }

  private onRestored = () => this.wake();

  private fps(): number {
    return boardFps({ rolling: !!this.settleResolve, focusing: !!this.focusAnim, effect: this.fx.active }, 1000 / this.frameMs);
  }

  /** Tamaño de la mesa principal: el lienzo menos la franja de la bandejita. */
  private view = { w: 300, h: 400, shelf: 0 };
  private measure(): { w: number; h: number; shelf: number } {
    const w = this.canvas.clientWidth || 300;
    const total = this.canvas.clientHeight || 400;
    const shelf = this.shelf ? SHELF_PX : 0;
    return { w, h: Math.max(1, total - shelf), shelf };
  }

  private resize() {
    const { w, h, shelf } = (this.view = this.measure());
    this.renderer.setSize(w, h + shelf, false);
    this.shelf?.resize(w, shelf);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    // Al aparecer el resultado cambia la altura del lienzo: se conserva el encuadre.
    if (this.framed) {
      const f = this.computeFrame(this.framed.positions, this.framed.insets);
      if (this.focusAnim) this.focusAnim.cam.to = { pos: vec(f.camera), target: vec(f.target) };
      else this.setCamera(vec(f.camera), vec(f.target));
    } else this.setOverview();
    this.wake(); // redimensionar borra el lienzo
  }

  private setCamera(pos: THREE.Vector3, target: THREE.Vector3) {
    this.camera.position.copy(pos);
    this.lookAt.copy(target);
    this.camera.lookAt(target);
  }

  private setOverview() {
    const { w, h } = this.view;
    const o = overview(w, h, this.camera.fov, HALF_W, HALF_D);
    this.setCamera(vec(o.camera), vec(o.target));
  }

  private computeFrame(positions: [number, number][], insets: Insets): Frame {
    const { w, h } = this.view;
    return frameDice({ positions, radius: RADIUS, fov: this.camera.fov, width: w, height: h, insets, halfW: HALF_W, halfD: HALF_D });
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
    const { group, own } = buildDie(shape, type, this.opts.set, tensSet, this.saver, this.bin, this.opts.tint);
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
    const expanded = expandDice(types);
    expanded.forEach((e, i) => {
      const live = this.spawn(e.type, i, expanded.length, Math.max(0, Math.min(1, power)), e.tens);
      live.group = e.owner;
      this.dice.push(live);
    });
    await new Promise<void>((resolve) => {
      this.settleResolve = resolve;
      this.rollStart = performance.now();
      this.stillSince = 0;
      this.wake();
    });
    if (this.disposed || this.dice.length === 0) return []; // cancelado a mitad de tirada
    const raw = this.dice.map((d) => readTopValue(d.shape, new THREE.Quaternion(d.body.quaternion.x, d.body.quaternion.y, d.body.quaternion.z, d.body.quaternion.w)));
    // Crítico y pifia: háptica y sonido los gestiona la interfaz según el grado.
    return collectResults(types, this.dice.map((d) => d.group), raw);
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
    this.raf = 0;
    const fps = this.fps();
    const dt = t - this.last;
    if (fps && dt < 1000 / fps - 1) return this.wake();
    this.last = t;
    if (dt > 500) { this.fpsCount = 0; this.fpsT = performance.now(); } // recién despierto: la pausa no cuenta como lentitud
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
    drawFrame(this.renderer, this.scene, this.camera, this.shelf, this.view, t, this.still);
    this.fpsCount++;
    const now = performance.now();
    if (now - this.fpsT >= 1000) {
      this.opts.onFps?.(this.fpsCount);
      this.adapt(this.fpsCount);
      this.fpsCount = 0;
      this.fpsT = now;
    }
    if (this.fps()) this.wake();
  };

  /** Un móvil que no llega a los fotogramas pedidos dibuja menos píxeles; no vuelve a subir en este tablero. */
  private adapt(fps: number) {
    const now = this.renderer.getPixelRatio();
    const next = nextPixelRatio(now, fps, 1000 / this.frameMs);
    if (next >= now) return;
    this.renderer.setPixelRatio(next);
    this.wake(); // cambiar la resolución borra el lienzo
  }

  setShelf(items: TrayItem[]): void {
    this.shelf?.setItems(items);
    this.wake();
  }

  /** `x`, `y` relativos al lienzo. `undefined` si el toque no cae en la franja de la bandejita. */
  pickShelf(x: number, y: number): TrayItem | null | undefined {
    if (!this.shelf) return undefined;
    const { h } = this.view;
    return y < h ? undefined : this.shelf.pick(x, y - h);
  }

  isFocusing(): boolean {
    return this.focusing && this.focusAnim !== null;
  }

  /** Salta la animación de acercamiento (toque del usuario). */
  skip(): void {
    if (this.focusAnim) this.focusAnim.t0 = -1e9;
    this.wake();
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
      this.wake();
    });
  }

  private stepFocus(now: number): void {
    const a = this.focusAnim;
    if (!a) return;
    const k = easeOutCubic((now - a.t0) / a.dur);
    this.camera.position.lerpVectors(a.cam.from.pos, a.cam.to.pos, k);
    this.camera.lookAt(this.lookAt.lerpVectors(a.cam.from.target, a.cam.to.target, k));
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
    this.wake();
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
    this.canvas.removeEventListener?.('webglcontextrestored', this.onRestored);
    this.ro.disconnect();
    this.clearDice();
    this.shelf?.dispose();
    this.bin.dispose();
    this.settleResolve?.();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
