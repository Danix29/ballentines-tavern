/** Mesas de la 1.0.0: cartógrafo, altar de obsidiana, cubierta de galeón, tatami de laca y consola neón. */
import { blots, fill, glow, rngFrom, speckle, veins, type Ctx, type Painter } from './paint';
import { grain, grey, stroke } from './trayDraw';
import type { TrayRecipe } from './trayRecipes';

type NewTray = 'mesa-cartografo' | 'altar-obsidiana' | 'cubierta-galeon' | 'tatami-laca' | 'consola-neon';

const ring = (ctx: Ctx, x: number, y: number, rad: number, color: string, width: number) => {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(x, y, rad, 0, Math.PI * 2);
  ctx.stroke();
};

/** Rosa de los vientos con líneas de rumbo (carta náutica). */
function compass(ctx: Ctx, w: number, h: number, color: string) {
  const [cx, cy, rad] = [w * 0.68, h * 0.36, h * 0.26];
  ring(ctx, cx, cy, rad, color, 1.4);
  ring(ctx, cx, cy, rad * 0.62, color, 1);
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    const len = i % 4 === 0 ? 2.6 : i % 2 === 0 ? 1.8 : 1.2;
    stroke(ctx, color, i % 4 === 0 ? 1.6 : 0.8, [[cx, cy], [cx + Math.cos(a) * rad * len * 0.7, cy + Math.sin(a) * rad * len * 0.7]]);
  }
}

/** Grietas con una semilla fija: el color y el brillo comparten el mismo trazado. */
const cracks = (seed: string, n: number, color: string, width: number, jitter: number): Painter => (ctx, w, h) => veins(ctx, w, h, rngFrom(seed), n, color, width, jitter);

function runes(ctx: Ctx, w: number, h: number, color: string) {
  const r = rngFrom('altar-runas');
  for (let i = 0; i < 14; i++) {
    const [x, y, s] = [w * (0.08 + r() * 0.84), h * (0.1 + r() * 0.8), w / 34];
    stroke(ctx, color, 1.4, [[x, y - s], [x, y + s]]);
    stroke(ctx, color, 1.4, [[x, y - s], [x + s * 0.8, y - s * 0.3], [x, y + s * 0.2]]);
    if (r() > 0.5) stroke(ctx, color, 1.4, [[x - s * 0.7, y + s * 0.5], [x + s * 0.7, y - s * 0.1]]);
  }
}

/** Retícula táctica con anillos y trazos holográficos cian y ámbar. */
function hud(ctx: Ctx, w: number, h: number, a: number) {
  const step = w / 10;
  for (let x = step; x < w; x += step) stroke(ctx, `rgba(0,229,255,${a * 0.5})`, 1, [[x, 0], [x, h]]);
  for (let y = step; y < h; y += step) stroke(ctx, `rgba(0,229,255,${a * 0.5})`, 1, [[0, y], [w, y]]);
  ring(ctx, w * 0.5, h * 0.5, h * 0.3, `rgba(255,176,0,${a * 2})`, 2);
  ring(ctx, w * 0.5, h * 0.5, h * 0.18, `rgba(0,229,255,${a * 2})`, 1.6);
  stroke(ctx, `rgba(255,176,0,${a * 2.4})`, 2.4, [[step, h - step], [step * 2.5, h - step], [step * 3, h - step * 1.6]]);
  stroke(ctx, `rgba(0,229,255,${a * 2.4})`, 2.4, [[w - step, step], [w - step * 2.5, step], [w - step * 3, step * 1.6]]);
}

export const NEW_TRAY_RECIPES: Record<NewTray, TrayRecipe> = {
  'mesa-cartografo': {
    floor: (ctx, w, h, r) => {
      fill(ctx, w, h, '#624d2a');
      blots(ctx, w, h, r, 26, 'rgba(70,45,18,0.28)', w / 6);
      blots(ctx, w, h, r, 14, 'rgba(220,185,120,0.2)', w / 7);
      veins(ctx, w, h, r, 8, 'rgba(60,40,20,0.5)', 1.6, 0.9);
      compass(ctx, w, h, 'rgba(58,34,14,0.6)');
      for (let i = 0; i < 6; i++) stroke(ctx, 'rgba(58,34,14,0.3)', 1, [[0, r() * h], [w, r() * h]]);
      speckle(ctx, w, h, r, Math.floor((w * h) / 400), ['rgba(60,40,20,0.25)'], 0.4, 1.4);
    },
    floorBump: (ctx, w, h, r) => {
      fill(ctx, w, h, grey(140));
      blots(ctx, w, h, r, 30, 'rgba(90,90,90,0.5)', w / 8);
      compass(ctx, w, h, grey(95));
    },
    frame: (ctx, w, h, r) => {
      fill(ctx, w, h, '#3b2415');
      grain(ctx, 0, w, h, r, 'rgba(18,8,2,0.55)', 40);
      grain(ctx, 0, w, h, r, 'rgba(200,130,70,0.2)', 14);
    },
    floorRough: 0.9, floorMetal: 0, frameRough: 0.4, frameMetal: 0.05,
    trim: { color: 0xb08a3a, metal: 0.9 }, studs: { color: 0xa87f2e, metal: 0.92 },
  },
  'altar-obsidiana': {
    floor: (ctx, w, h, r) => {
      fill(ctx, w, h, '#09090d');
      blots(ctx, w, h, r, 22, 'rgba(60,58,76,0.3)', w / 7);
      speckle(ctx, w, h, r, Math.floor((w * h) / 200), ['rgba(190,190,215,0.18)'], 0.4, 1.2);
      cracks('altar-grietas', 12, 'rgba(0,0,0,0.9)', w / 140, 0.9)(ctx, w, h, r);
      cracks('altar-grietas', 12, 'rgba(120,28,22,0.55)', w / 420, 0.9)(ctx, w, h, r);
      runes(ctx, w, h, 'rgba(160,160,185,0.16)');
    },
    floorBump: (ctx, w, h, r) => {
      fill(ctx, w, h, grey(138));
      cracks('altar-grietas', 12, grey(40), w / 130, 0.9)(ctx, w, h, r);
      runes(ctx, w, h, grey(95));
    },
    floorEmissive: (ctx, w, h, r) => {
      fill(ctx, w, h, '#000000');
      cracks('altar-grietas', 12, 'rgba(255,60,34,0.65)', w / 420, 0.9)(ctx, w, h, r);
      runes(ctx, w, h, 'rgba(255,70,40,0.22)');
    },
    frame: (ctx, w, h, r) => {
      fill(ctx, w, h, '#1b1b22');
      blots(ctx, w, h, r, 30, 'rgba(70,70,86,0.35)', w / 7);
      veins(ctx, w, h, r, 10, 'rgba(0,0,0,0.7)', 1.4, 0.8);
      speckle(ctx, w, h, r, 300, ['rgba(180,180,200,0.2)'], 0.4, 1.4);
    },
    floorRough: 0.28, floorMetal: 0.2, frameRough: 0.82, frameMetal: 0.05,
    trim: { color: 0x40302e, metal: 0.3, emissive: 0x4a0c06 }, studs: { color: 0x2c2c34, metal: 0.4, emissive: 0x240604 },
  },
  'cubierta-galeon': {
    floor: (ctx, w, h, r) => {
      const rows = 6;
      const ph = h / rows;
      for (let i = 0; i < rows; i++) {
        const tone = 78 + Math.floor(r() * 24);
        ctx.fillStyle = `rgb(${tone + 24},${tone - 6},${tone - 38})`;
        ctx.fillRect(0, i * ph, w, ph);
        ctx.save();
        ctx.translate(0, i * ph);
        for (let k = 0; k < 22; k++) {
          const y = r() * ph;
          const [a, ph2] = [1 + r() * 4, r() * 6];
          stroke(ctx, r() > 0.4 ? 'rgba(30,14,4,0.5)' : 'rgba(215,160,100,0.2)', 0.6 + r() * 1.8, Array.from({ length: 24 }, (_, j) => [(j * w) / 23, y + Math.sin(ph2 + j / 2.4) * a] as [number, number]));
        }
        ctx.restore();
        stroke(ctx, 'rgba(6,3,1,0.95)', w / 110, [[0, i * ph], [w, i * ph]]);
        for (let x = r() * w * 0.2; x < w; x += w * (0.22 + r() * 0.1)) ring(ctx, x, i * ph + ph * 0.5, 2.4, 'rgba(14,8,4,0.9)', 2);
      }
      glow(ctx, w * 0.3, h * 0.3, w * 0.5, 'rgba(255,225,170,0.12)');
    },
    floorBump: (ctx, w, h, r) => {
      fill(ctx, w, h, grey(150));
      const ph = h / 6;
      for (let i = 0; i < 6; i++) {
        veins(ctx, w, ph, r, 6, grey(110), 1.6, 0.3);
        stroke(ctx, grey(15), w / 100, [[0, i * ph], [w, i * ph]]);
      }
    },
    frame: (ctx, w, h, r) => {
      fill(ctx, w, h, '#2a190c');
      grain(ctx, 0, w, h, r, 'rgba(8,3,0,0.65)', 44);
      grain(ctx, 0, w, h, r, 'rgba(150,95,50,0.25)', 14);
    },
    floorRough: 0.42, floorMetal: 0, frameRough: 0.5, frameMetal: 0,
    trim: { color: 0x3a3a40, metal: 0.85 }, studs: { color: 0x6a6a72, metal: 0.9 },
  },
  'tatami-laca': {
    floor: (ctx, w, h, r) => {
      fill(ctx, w, h, '#0b0807');
      grain(ctx, 0, w, h, r, 'rgba(70,45,28,0.22)', 36);
      blots(ctx, w, h, r, 10, 'rgba(255,240,220,0.05)', w / 4);
      cracks('tatami-oro', 7, 'rgba(228,176,62,0.95)', w / 190, 1.1)(ctx, w, h, r);
      cracks('tatami-oro', 7, 'rgba(255,230,150,0.55)', w / 520, 1.1)(ctx, w, h, r);
    },
    floorBump: (ctx, w, h, r) => {
      fill(ctx, w, h, grey(128));
      cracks('tatami-oro', 7, grey(185), w / 190, 1.1)(ctx, w, h, r);
    },
    frame: (ctx, w, h, r) => {
      fill(ctx, w, h, '#0e0b0b');
      grain(ctx, 0, w, h, r, 'rgba(90,60,44,0.2)', 26);
      glow(ctx, w * 0.3, h * 0.2, w * 0.6, 'rgba(255,255,255,0.05)');
    },
    floorRough: 0.19, floorMetal: 0.1, frameRough: 0.12, frameMetal: 0.1,
    trim: { color: 0xd4a94a, metal: 0.95 }, studs: { color: 0xb8923a, metal: 0.95 },
  },
  'consola-neon': {
    floor: (ctx, w, h, r) => {
      fill(ctx, w, h, '#0c1219');
      for (let y = 0; y < h; y += 2) stroke(ctx, `rgba(150,185,205,${0.03 + r() * 0.08})`, 1, [[0, y], [w, y]]);
      speckle(ctx, w, h, r, Math.floor((w * h) / 160), ['rgba(0,0,0,0.3)'], 0.4, 1.1);
      hud(ctx, w, h, 0.07);
    },
    floorBump: (ctx, w, h, r) => {
      fill(ctx, w, h, grey(128));
      for (let y = 0; y < h; y += 2) stroke(ctx, grey(110 + Math.floor(r() * 40)), 1, [[0, y], [w, y]]);
    },
    floorEmissive: (ctx, w, h) => {
      fill(ctx, w, h, '#000000');
      hud(ctx, w, h, 0.2);
    },
    frame: (ctx, w, h, r) => {
      fill(ctx, w, h, '#18202a');
      for (let y = 0; y < h; y += 2) stroke(ctx, `rgba(160,190,210,${0.04 + r() * 0.1})`, 1, [[0, y], [w, y]]);
      for (let x = 0; x < w; x += w / 6) stroke(ctx, 'rgba(0,0,0,0.5)', 2, [[x, 0], [x, h]]);
    },
    floorRough: 0.4, floorMetal: 0.7, frameRough: 0.34, frameMetal: 0.85,
    trim: { color: 0x00e5ff, metal: 0, emissive: 0x00a8bd }, studs: { color: 0x34414f, metal: 0.88, emissive: 0x3a2400 },
  },
};

