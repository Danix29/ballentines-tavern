/** Recetas de los seis sets de la 1.0.0, fieles a sus ilustraciones. */
import type { MaterialRecipe } from './materials';
import { blots, fill, glow, rngFrom, speckle, veins, type Ctx, type Painter } from './paint';

type NewSet = 'obsidiana-carmesi' | 'hielo-abisal' | 'jade-imperial' | 'laton-relojero' | 'nebulosa-astral' | 'hueso-dorado';

const grey = (v: number) => `rgb(${v},${v},${v})`;
const flat = (v: number): Painter => (ctx, w, h) => fill(ctx, w, h, grey(v));
/** Trazado con semilla fija: color y brillo comparten las mismas grietas. */
const seeded = (seed: string, n: number, color: string, width: number, jitter: number): Painter => (ctx, w, h) => veins(ctx, w, h, rngFrom(seed), n, color, width, jitter);

function gear(ctx: Ctx, x: number, y: number, rad: number, teeth: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i * Math.PI) / teeth;
    const rr = i % 2 ? rad * 0.82 : rad;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

function swirl(ctx: Ctx, w: number, h: number, color: string, width: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  for (const [cx, cy, k] of [[0.4, 0.5, 1], [0.7, 0.35, -1]] as const) {
    ctx.beginPath();
    for (let t = 0; t < 26; t += 0.2) {
      const rad = t * w * 0.02;
      const [x, y] = [w * cx + Math.cos(t * k) * rad, h * cy + Math.sin(t * k) * rad];
      if (t) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
}

export const NEW_MATERIAL_RECIPES: Record<NewSet, MaterialRecipe> = {
  'obsidiana-carmesi': {
    map: (ctx, w, h, r) => {
      fill(ctx, w, h, '#0a0709');
      blots(ctx, w, h, r, 8, 'rgba(90,20,24,0.3)', w / 4);
      seeded('carmesi', 10, 'rgba(255,70,50,0.9)', w / 230, 0.9)(ctx, w, h, r);
      speckle(ctx, w, h, r, 50, ['rgba(255,200,190,0.2)'], 0.4, w / 280);
    },
    bump: (ctx, w, h, r) => {
      flat(128)(ctx, w, h, r);
      seeded('carmesi', 10, grey(95), w / 200, 0.9)(ctx, w, h, r);
    },
    rough: flat(30),
    emissive: (ctx, w, h, r) => {
      fill(ctx, w, h, '#000000');
      seeded('carmesi', 10, 'rgba(255,60,34,0.85)', w / 150, 0.9)(ctx, w, h, r);
    },
    metalness: 0.3, roughness: 0.8, clearcoat: 1, bumpScale: 0.6, emissiveIntensity: 0.8, envIntensity: 1.1,
    edge: 0xff5a44, edgeOpacity: 0.8, ink: '#fff0ea', bevel: 'rgba(40,0,0,0.95)', halo: '#ff3a26',
  },
  'hielo-abisal': {
    map: (ctx, w, h, r) => {
      fill(ctx, w, h, '#0b1a2b');
      glow(ctx, w / 2, h / 2, w * 0.55, '#12559a', 'rgba(11,26,43,0)');
      blots(ctx, w, h, r, 12, 'rgba(120,200,255,0.2)', w / 5);
      veins(ctx, w, h, r, 11, 'rgba(190,235,255,0.55)', w / 280, 0.4);
      speckle(ctx, w, h, r, 140, ['rgba(235,250,255,0.7)'], 0.4, w / 220);
    },
    bump: (ctx, w, h, r) => {
      flat(128)(ctx, w, h, r);
      veins(ctx, w, h, r, 11, grey(180), w / 200, 0.4);
    },
    // Escarcha mate sobre facetas pulidas.
    rough: (ctx, w, h, r) => {
      flat(16)(ctx, w, h, r);
      blots(ctx, w, h, r, 12, 'rgba(230,230,230,0.9)', w / 5);
    },
    emissive: (ctx, w, h, r) => {
      fill(ctx, w, h, '#000000');
      glow(ctx, w / 2, h / 2, w * 0.5, '#0b6ad0');
      veins(ctx, w, h, r, 7, 'rgba(90,200,255,0.5)', w / 190, 0.4);
    },
    metalness: 0.05, roughness: 1, clearcoat: 1, bumpScale: 0.8, emissiveIntensity: 0.6, envIntensity: 1.2,
    edge: 0x8fdcff, edgeOpacity: 0.85, ink: '#effaff', bevel: 'rgba(0,28,66,0.95)', halo: '#4cc8ff',
  },
  'jade-imperial': {
    map: (ctx, w, h, r) => {
      fill(ctx, w, h, '#0f3a2a');
      blots(ctx, w, h, r, 14, 'rgba(60,150,100,0.35)', w / 5);
      blots(ctx, w, h, r, 8, 'rgba(4,22,14,0.5)', w / 5);
      veins(ctx, w, h, r, 10, 'rgba(160,225,180,0.28)', w / 200, 0.5);
      veins(ctx, w, h, r, 14, 'rgba(214,170,70,0.7)', w / 330, 1.2);
      speckle(ctx, w, h, r, 40, ['rgba(230,190,90,0.7)'], 0.4, w / 300);
    },
    bump: (ctx, w, h, r) => {
      flat(128)(ctx, w, h, r);
      veins(ctx, w, h, r, 14, grey(160), w / 300, 1.2);
    },
    rough: flat(42),
    metalness: 0.1, roughness: 0.8, clearcoat: 1, bumpScale: 0.35, envIntensity: 1,
    edge: 0xd9b14e, edgeOpacity: 0.85, ink: '#f4cf6a', bevel: 'rgba(18,8,0,0.95)',
  },
  'laton-relojero': {
    map: (ctx, w, h, r) => {
      fill(ctx, w, h, '#8c6c2c');
      blots(ctx, w, h, r, 14, 'rgba(230,185,100,0.4)', w / 6);
      blots(ctx, w, h, r, 10, 'rgba(60,38,10,0.5)', w / 6);
      for (let y = 0; y < h; y += 2) {
        ctx.fillStyle = `rgba(255,225,150,${0.02 + r() * 0.07})`;
        ctx.fillRect(0, y, w, 1);
      }
      gear(ctx, w * 0.3, h * 0.35, w * 0.16, 12, 'rgba(70,42,10,0.35)');
      gear(ctx, w * 0.68, h * 0.62, w * 0.2, 16, 'rgba(70,42,10,0.3)');
      speckle(ctx, w, h, r, 14, ['rgba(180,30,50,0.85)'], w / 220, w / 90);
    },
    // Micro-relieve de engranajes.
    bump: (ctx, w, h, r) => {
      flat(135)(ctx, w, h, r);
      gear(ctx, w * 0.3, h * 0.35, w * 0.16, 12, grey(205));
      gear(ctx, w * 0.68, h * 0.62, w * 0.2, 16, grey(70));
      speckle(ctx, w, h, r, 90, [grey(100)], 0.4, w / 200);
    },
    rough: (ctx, w, h, r) => {
      flat(80)(ctx, w, h, r);
      blots(ctx, w, h, r, 8, 'rgba(230,230,230,0.7)', w / 8);
    },
    metalness: 0.93, roughness: 1, clearcoat: 0.25, bumpScale: 2, envIntensity: 1.25,
    edge: 0xe0394f, edgeOpacity: 0.85, ink: '#fff0c2', bevel: 'rgba(96,8,24,0.95)',
  },
  'nebulosa-astral': {
    map: (ctx, w, h, r) => {
      fill(ctx, w, h, '#130a24');
      blots(ctx, w, h, r, 12, 'rgba(140,70,220,0.5)', w / 4);
      blots(ctx, w, h, r, 8, 'rgba(210,90,200,0.3)', w / 5);
      blots(ctx, w, h, r, 6, 'rgba(5,0,14,0.6)', w / 5);
      swirl(ctx, w, h, 'rgba(190,140,255,0.28)', w / 60);
      speckle(ctx, w, h, r, 120, ['rgba(255,245,255,0.9)', 'rgba(200,170,255,0.7)'], 0.3, w / 260);
    },
    bump: flat(128),
    rough: flat(36),
    emissive: (ctx, w, h, r) => {
      fill(ctx, w, h, '#000000');
      swirl(ctx, w, h, 'rgba(150,90,240,0.55)', w / 60);
      speckle(ctx, w, h, r, 40, ['rgba(255,240,255,0.7)'], 0.3, w / 280);
    },
    metalness: 0.25, roughness: 0.8, clearcoat: 1, bumpScale: 0.3, emissiveIntensity: 0.75, envIntensity: 1,
    edge: 0xd1a8ff, edgeOpacity: 0.95, ink: '#f6ecff', bevel: 'rgba(22,0,50,0.95)', halo: '#b57bff',
  },
  'hueso-dorado': {
    map: (ctx, w, h, r) => {
      fill(ctx, w, h, '#d9ccab');
      blots(ctx, w, h, r, 12, 'rgba(150,108,50,0.32)', w / 4);
      blots(ctx, w, h, r, 8, 'rgba(60,40,18,0.3)', w / 5);
      glow(ctx, w / 2, h / 2, w * 0.45, 'rgba(255,248,226,0.5)');
      speckle(ctx, w, h, r, 500, ['rgba(95,68,36,0.4)', 'rgba(120,90,50,0.3)'], 0.4, w / 230);
      veins(ctx, w, h, r, 6, 'rgba(226,182,70,0.7)', w / 340, 0.7);
    },
    bump: (ctx, w, h, r) => {
      flat(150)(ctx, w, h, r);
      speckle(ctx, w, h, r, 500, [grey(95)], 0.4, w / 210);
      veins(ctx, w, h, r, 6, grey(185), w / 300, 0.7);
    },
    rough: (ctx, w, h, r) => {
      flat(175)(ctx, w, h, r);
      blots(ctx, w, h, r, 8, 'rgba(90,90,90,0.5)', w / 5);
    },
    metalness: 0, roughness: 1, clearcoat: 0.2, bumpScale: 1.5, envIntensity: 0.6,
    edge: 0xe8bd4a, edgeOpacity: 0.95, ink: '#2a1708', bevel: 'rgba(255,246,216,0.95)',
  },
};
