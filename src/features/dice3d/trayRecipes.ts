/** Texturas y acabados de cada mesa. Una mesa nueva solo necesita añadir su receta aquí. */
import { blots, fill, glow, speckle, veins, type Ctx, type Painter, type Rng } from './paint';
import type { TrayId } from './sets';

export interface TrayRecipe {
  floor: Painter;
  floorBump: Painter;
  frame: Painter;
  floorRough: number;
  floorMetal: number;
  frameRough: number;
  frameMetal: number;
  /** Ribete interior. */
  trim: { color: number; metal: number; emissive?: number };
  /** Cantoneras y remaches. */
  studs: { color: number; metal: number; emissive?: number };
  floorEmissive?: Painter;
}

const grey = (v: number) => `rgb(${v},${v},${v})`;

function stroke(ctx: Ctx, color: string, width: number, pts: [number, number][]) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

/** Trama textil: hilos verticales y horizontales. */
function weave(ctx: Ctx, w: number, h: number, light: string, dark: string, step: number) {
  for (let x = 0; x < w; x += step) stroke(ctx, x % (step * 2) ? light : dark, 1, [[x, 0], [x, h]]);
  for (let y = 0; y < h; y += step) stroke(ctx, y % (step * 2) ? dark : light, 1, [[0, y], [w, y]]);
}

/** Veta de madera a lo largo del eje vertical. */
function grain(ctx: Ctx, x0: number, width: number, h: number, r: Rng, color: string, n: number) {
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * width;
    const phase = r() * 6;
    const amp = 1 + r() * 5;
    stroke(ctx, color, 0.5 + r() * 2, Array.from({ length: 24 }, (_, k) => [x + Math.sin(phase + k / 3) * amp, (k * h) / 23] as [number, number]));
  }
}

const PLANKS = 5;
const planks: Painter = (ctx, w, h, r) => {
  const pw = w / PLANKS;
  for (let i = 0; i < PLANKS; i++) {
    const tone = 70 + Math.floor(r() * 26);
    ctx.fillStyle = `rgb(${tone + 22},${tone - 14},${tone - 46})`;
    ctx.fillRect(i * pw, 0, pw, h);
    grain(ctx, i * pw, pw, h, r, 'rgba(40,18,4,0.45)', 14);
    grain(ctx, i * pw, pw, h, r, 'rgba(210,150,90,0.18)', 5);
    const [kx, ky] = [i * pw + pw * (0.2 + r() * 0.6), r() * h];
    for (let k = 4; k > 0; k--) {
      ctx.strokeStyle = `rgba(35,16,3,${0.75 - k * 0.12})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(kx, ky, k * 3, k * 6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    stroke(ctx, '#170a02', w / 110, [[i * pw, 0], [i * pw, h]]);
  }
  veins(ctx, w, h, r, 14, 'rgba(230,190,140,0.12)', 1, 0.2);
};

/** Losas irregulares en rejilla desplazada; devuelve las juntas al pintor. */
function slabs(ctx: Ctx, w: number, h: number, r: Rng, joint: string, light: string) {
  const rows = 5;
  const sh = h / rows;
  for (let row = 0; row < rows; row++) {
    const y = row * sh;
    stroke(ctx, joint, w / 70, [[0, y], [w, y]]);
    stroke(ctx, light, w / 300, [[0, y + w / 80], [w, y + w / 80]]);
    for (let x = (row % 2 ? 0.18 : 0.42) * w; x < w; x += w * (0.4 + r() * 0.15)) {
      stroke(ctx, joint, w / 80, [[x, y], [x + (r() - 0.5) * 14, y + sh]]);
      stroke(ctx, light, w / 300, [[x + w / 90, y], [x + w / 90, y + sh]]);
    }
  }
}

const stoneBase: Painter = (ctx, w, h, r) => {
  fill(ctx, w, h, '#4a4d54');
  blots(ctx, w, h, r, 40, 'rgba(120,122,128,0.35)', w / 7);
  blots(ctx, w, h, r, 30, 'rgba(15,16,20,0.4)', w / 8);
  speckle(ctx, w, h, r, Math.floor((w * h) / 140), ['rgba(200,200,205,0.25)', 'rgba(0,0,0,0.35)'], 0.5, 1.8);
};

/** Retícula del neón sobre fondo transparente u oscuro. */
function neonLines(ctx: Ctx, w: number, h: number, alpha: number) {
  const step = w / 8;
  for (let x = step; x < w; x += step) stroke(ctx, `rgba(0,229,255,${alpha})`, 1.5, [[x, 0], [x, h]]);
  for (let y = step; y < h; y += step) stroke(ctx, `rgba(0,229,255,${alpha})`, 1.5, [[0, y], [w, y]]);
  stroke(ctx, `rgba(0,229,255,${alpha * 3})`, 3, [[step, step], [step * 3, step], [step * 4, step * 2]]);
  stroke(ctx, `rgba(0,229,255,${alpha * 3})`, 3, [[w - step, h - step], [w - step * 3, h - step], [w - step * 4, h - step * 2]]);
}

export const TRAY_RECIPES: Record<TrayId, TrayRecipe> = {
  terciopelo: {
    floor: (ctx, w, h, r) => {
      fill(ctx, w, h, '#1a2238');
      weave(ctx, w, h, 'rgba(120,140,200,0.10)', 'rgba(0,0,0,0.20)', 3);
      speckle(ctx, w, h, r, Math.floor((w * h) / 90), ['rgba(150,170,230,0.14)', 'rgba(0,0,0,0.22)'], 0.5, 1.2);
      glow(ctx, w / 2, h / 2, w * 0.55, 'rgba(120,135,180,0.17)');
      blots(ctx, w, h, r, 10, 'rgba(0,0,0,0.18)', w / 6);
    },
    floorBump: (ctx, w, h) => {
      fill(ctx, w, h, grey(128));
      weave(ctx, w, h, grey(170), grey(90), 3);
    },
    frame: (ctx, w, h, r) => {
      fill(ctx, w, h, '#4a2813');
      grain(ctx, 0, w, h, r, 'rgba(25,10,2,0.55)', 40);
      grain(ctx, 0, w, h, r, 'rgba(190,120,60,0.25)', 16);
    },
    floorRough: 1, floorMetal: 0, frameRough: 0.32, frameMetal: 0.05,
    trim: { color: 0xc9a24a, metal: 0.9 }, studs: { color: 0xc9a24a, metal: 0.9 },
  },
  madera: {
    floor: planks,
    floorBump: (ctx, w, h, r) => {
      fill(ctx, w, h, grey(150));
      const pw = w / PLANKS;
      for (let i = 0; i < PLANKS; i++) {
        grain(ctx, i * pw, pw, h, r, grey(115), 14);
        stroke(ctx, grey(20), w / 90, [[i * pw, 0], [i * pw, h]]);
      }
    },
    frame: (ctx, w, h, r) => {
      fill(ctx, w, h, '#33200f');
      grain(ctx, 0, w, h, r, 'rgba(12,5,0,0.6)', 44);
      grain(ctx, 0, w, h, r, 'rgba(160,100,50,0.22)', 14);
    },
    floorRough: 0.62, floorMetal: 0, frameRough: 0.55, frameMetal: 0,
    trim: { color: 0x2c2c30, metal: 0.85 }, studs: { color: 0x4b4b52, metal: 0.9 },
  },
  piedra: {
    floor: (ctx, w, h, r) => {
      stoneBase(ctx, w, h, r);
      slabs(ctx, w, h, r, '#14151a', 'rgba(190,192,200,0.22)');
      veins(ctx, w, h, r, 12, 'rgba(10,10,14,0.7)', 1.2, 0.8);
      for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]] as const) glow(ctx, x, y, w * 0.32, 'rgba(70,110,50,0.45)');
      speckle(ctx, w, h * 0.08, r, 220, ['rgba(95,135,60,0.55)'], 0.8, 3);
    },
    floorBump: (ctx, w, h, r) => {
      fill(ctx, w, h, grey(160));
      blots(ctx, w, h, r, 40, 'rgba(60,60,60,0.6)', w / 9);
      slabs(ctx, w, h, r, grey(20), grey(220));
      veins(ctx, w, h, r, 12, grey(50), 2, 0.8);
    },
    frame: stoneBase,
    floorRough: 0.88, floorMetal: 0.05, frameRough: 0.8, frameMetal: 0.05,
    trim: { color: 0x6d7078, metal: 0.2 }, studs: { color: 0x7d808a, metal: 0.25 },
  },
  neon: {
    floor: (ctx, w, h, r) => {
      fill(ctx, w, h, '#0a0f17');
      speckle(ctx, w, h, r, Math.floor((w * h) / 120), ['rgba(120,160,190,0.12)', 'rgba(0,0,0,0.3)'], 0.5, 1.2);
      neonLines(ctx, w, h, 0.14);
    },
    floorBump: (ctx, w, h, r) => {
      fill(ctx, w, h, grey(128));
      speckle(ctx, w, h, r, Math.floor((w * h) / 120), [grey(155), grey(100)], 0.5, 1.4);
    },
    floorEmissive: (ctx, w, h) => {
      fill(ctx, w, h, '#000000');
      neonLines(ctx, w, h, 0.22);
    },
    frame: (ctx, w, h, r) => {
      fill(ctx, w, h, '#1b242f');
      for (let y = 0; y < h; y += 3) stroke(ctx, `rgba(150,180,200,${0.04 + r() * 0.1})`, 1, [[0, y], [w, y]]);
    },
    floorRough: 0.45, floorMetal: 0.65, frameRough: 0.38, frameMetal: 0.8,
    trim: { color: 0x00e5ff, metal: 0, emissive: 0x00b8cc }, studs: { color: 0x2b3b49, metal: 0.85, emissive: 0x003a44 },
  },
};
