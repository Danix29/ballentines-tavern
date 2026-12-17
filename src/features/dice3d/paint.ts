/** Primitivas de pintura 2D procedural y caché de lienzos (solo CPU; las texturas GPU las posee cada tablero). */
export type Ctx = CanvasRenderingContext2D;
export type Rng = () => number;
export type Painter = (ctx: Ctx, w: number, h: number, r: Rng) => void;

/** Generador determinista: la misma receta produce siempre el mismo dado. */
export function rngFrom(seed: string): Rng {
  let a = 0;
  for (const c of seed) a = (Math.imul(a, 31) + c.charCodeAt(0)) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function fill(ctx: Ctx, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
}

/** Motas/poros repartidos al azar. */
export function speckle(ctx: Ctx, w: number, h: number, r: Rng, n: number, colors: string[], min: number, max: number): void {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = colors[Math.floor(r() * colors.length)] as string;
    ctx.beginPath();
    ctx.arc(r() * w, r() * h, min + r() * (max - min), 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Vetas y grietas: paseos aleatorios con deriva. */
export function veins(ctx: Ctx, w: number, h: number, r: Rng, n: number, color: string, width: number, jitter = 0.6): void {
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    let x = r() * w;
    let y = r() * h;
    let a = r() * Math.PI * 2;
    ctx.lineWidth = width * (0.4 + r());
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 8; s++) {
      a += (r() - 0.5) * jitter * 2;
      x += Math.cos(a) * (w / 18);
      y += Math.sin(a) * (h / 18);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

/** Mancha radial suave (brillo interior, pátina, desgaste). */
export function glow(ctx: Ctx, x: number, y: number, radius: number, inner: string, outer = 'rgba(0,0,0,0)'): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

export function blots(ctx: Ctx, w: number, h: number, r: Rng, n: number, color: string, radius: number): void {
  for (let i = 0; i < n; i++) glow(ctx, r() * w, r() * h, radius * (0.4 + r()), color);
}

const canvases = new Map<string, HTMLCanvasElement>();
const LIMIT = 40;

export function paintCanvas(key: string, w: number, h: number, paint: Painter, create = () => document.createElement('canvas')): HTMLCanvasElement {
  const k = `${key}@${w}x${h}`;
  const hit = canvases.get(k);
  if (hit) return hit;
  const c = create();
  c.width = w;
  c.height = h;
  paint(c.getContext('2d') as Ctx, w, h, rngFrom(key));
  if (canvases.size >= LIMIT) canvases.delete(canvases.keys().next().value as string);
  canvases.set(k, c);
  return c;
}

export const clearPaintCache = (): void => canvases.clear();
export const paintCacheSize = (): number => canvases.size;
