/** Trazos 2D compartidos por las recetas de mesa. */
import type { Ctx, Rng } from './paint';

export const grey = (v: number) => `rgb(${v},${v},${v})`;

export function stroke(ctx: Ctx, color: string, width: number, pts: [number, number][]) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

/** Trama textil: hilos verticales y horizontales. */
export function weave(ctx: Ctx, w: number, h: number, light: string, dark: string, step: number) {
  for (let x = 0; x < w; x += step) stroke(ctx, x % (step * 2) ? light : dark, 1, [[x, 0], [x, h]]);
  for (let y = 0; y < h; y += step) stroke(ctx, y % (step * 2) ? dark : light, 1, [[0, y], [w, y]]);
}

/** Veta de madera a lo largo del eje vertical. */
export function grain(ctx: Ctx, x0: number, width: number, h: number, r: Rng, color: string, n: number) {
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * width;
    const phase = r() * 6;
    const amp = 1 + r() * 5;
    stroke(ctx, color, 0.5 + r() * 2, Array.from({ length: 24 }, (_, k) => [x + Math.sin(phase + k / 3) * amp, (k * h) / 23] as [number, number]));
  }
}

