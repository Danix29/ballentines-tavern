/** Recetas PBR procedurales de cada set de dados. Un set nuevo solo necesita añadir su receta aquí. */
import { blots, fill, glow, speckle, veins, type Painter } from './paint';
import { NEW_MATERIAL_RECIPES } from './materialsNew';
import type { DiceSetId } from './sets';

export interface MaterialRecipe {
  map: Painter;
  bump: Painter;
  rough: Painter;
  emissive?: Painter;
  metalness: number;
  /** Multiplica el mapa de rugosidad. */
  roughness: number;
  clearcoat: number;
  bumpScale: number;
  emissiveIntensity?: number;
  envIntensity: number;
  /** Color de las aristas (bisel). */
  edge: number;
  edgeOpacity: number;
  /** Numeral: tinta, canto iluminado del grabado y halo opcional. */
  ink: string;
  bevel: string;
  halo?: string;
}

const grey = (v: number) => `rgb(${v},${v},${v})`;
const flat = (v: number): Painter => (ctx, w, h) => fill(ctx, w, h, grey(v));

export const MATERIAL_RECIPES: Record<DiceSetId, MaterialRecipe> = {
  ...NEW_MATERIAL_RECIPES,
  obsidiana: {
    map: (ctx, w, h, r) => {
      fill(ctx, w, h, '#0c0b10');
      blots(ctx, w, h, r, 9, 'rgba(70,55,100,0.35)', w / 4);
      veins(ctx, w, h, r, 14, 'rgba(150,140,175,0.22)', w / 320);
      speckle(ctx, w, h, r, 60, ['rgba(210,200,235,0.25)'], 0.4, w / 260);
    },
    bump: (ctx, w, h, r) => {
      flat(128)(ctx, w, h, r);
      veins(ctx, w, h, r, 14, grey(105), w / 300);
    },
    rough: flat(40),
    metalness: 0.35, roughness: 0.8, clearcoat: 1, bumpScale: 0.6, envIntensity: 1.1,
    edge: 0xb9a8ff, edgeOpacity: 0.75, ink: '#ececf6', bevel: 'rgba(0,0,0,0.9)',
  },
  ambar: {
    map: (ctx, w, h, r) => {
      fill(ctx, w, h, '#6e3404');
      glow(ctx, w / 2, h / 2, w * 0.6, '#e08a10', 'rgba(110,52,4,0)');
      blots(ctx, w, h, r, 14, 'rgba(255,180,50,0.35)', w / 6);
      veins(ctx, w, h, r, 7, 'rgba(80,35,0,0.45)', w / 130, 1);
      speckle(ctx, w, h, r, 22, ['rgba(70,32,4,0.7)', 'rgba(40,20,4,0.6)'], w / 200, w / 80);
      speckle(ctx, w, h, r, 35, ['rgba(255,240,190,0.65)'], w / 320, w / 120);
    },
    bump: flat(128),
    rough: flat(55),
    emissive: (ctx, w, h) => {
      fill(ctx, w, h, '#000000');
      glow(ctx, w / 2, h / 2, w * 0.55, '#5c2c00');
    },
    metalness: 0.15, roughness: 0.7, clearcoat: 1, bumpScale: 0.3, emissiveIntensity: 0.45, envIntensity: 0.75,
    edge: 0xffd27a, edgeOpacity: 0.6, ink: '#fff6dc', bevel: 'rgba(70,30,0,0.95)',
  },
  hueso: {
    map: (ctx, w, h, r) => {
      fill(ctx, w, h, '#e7dcc0');
      blots(ctx, w, h, r, 10, 'rgba(160,120,60,0.28)', w / 4);
      glow(ctx, w / 2, h / 2, w * 0.45, 'rgba(255,250,232,0.55)');
      speckle(ctx, w, h, r, 420, ['rgba(110,82,45,0.35)', 'rgba(140,108,64,0.3)'], 0.4, w / 240);
      veins(ctx, w, h, r, 9, 'rgba(84,58,28,0.55)', w / 340, 0.9);
    },
    bump: (ctx, w, h, r) => {
      flat(150)(ctx, w, h, r);
      speckle(ctx, w, h, r, 420, [grey(100)], 0.4, w / 220);
      veins(ctx, w, h, r, 9, grey(70), w / 280, 0.9);
    },
    rough: (ctx, w, h, r) => {
      flat(185)(ctx, w, h, r);
      blots(ctx, w, h, r, 8, 'rgba(90,90,90,0.5)', w / 5);
    },
    metalness: 0, roughness: 1, clearcoat: 0.15, bumpScale: 1.6, envIntensity: 0.55,
    edge: 0x8d7248, edgeOpacity: 0.55, ink: '#2b1a09', bevel: 'rgba(255,248,225,0.9)',
  },
  escarcha: {
    map: (ctx, w, h, r) => {
      fill(ctx, w, h, '#7fb4d0');
      glow(ctx, w / 2, h / 2, w * 0.6, '#d8f3ff', 'rgba(127,180,208,0)');
      blots(ctx, w, h, r, 12, 'rgba(255,255,255,0.55)', w / 6);
      veins(ctx, w, h, r, 10, 'rgba(245,253,255,0.85)', w / 260, 0.35);
      veins(ctx, w, h, r, 6, 'rgba(45,110,150,0.45)', w / 200, 0.35);
      speckle(ctx, w, h, r, 180, ['rgba(255,255,255,0.8)'], 0.4, w / 200);
    },
    bump: (ctx, w, h, r) => {
      flat(128)(ctx, w, h, r);
      veins(ctx, w, h, r, 10, grey(175), w / 200, 0.35);
    },
    // Zonas escarchadas mate sobre facetas heladas brillantes.
    rough: (ctx, w, h, r) => {
      flat(18)(ctx, w, h, r);
      blots(ctx, w, h, r, 12, 'rgba(235,235,235,0.9)', w / 5);
    },
    emissive: (ctx, w, h) => {
      fill(ctx, w, h, '#000000');
      glow(ctx, w / 2, h / 2, w * 0.5, '#14506e');
    },
    metalness: 0.05, roughness: 1, clearcoat: 1, bumpScale: 0.8, emissiveIntensity: 0.45, envIntensity: 1.2,
    edge: 0xe6f8ff, edgeOpacity: 0.85, ink: '#ffffff', bevel: 'rgba(12,60,90,0.95)',
  },
  espectro: {
    map: (ctx, w, h, r) => {
      fill(ctx, w, h, '#2a1247');
      blots(ctx, w, h, r, 12, 'rgba(150,95,230,0.45)', w / 4);
      blots(ctx, w, h, r, 8, 'rgba(10,0,25,0.6)', w / 5);
      veins(ctx, w, h, r, 9, 'rgba(205,175,255,0.3)', w / 90, 1.1);
    },
    bump: flat(128),
    rough: flat(70),
    emissive: (ctx, w, h, r) => {
      fill(ctx, w, h, '#000000');
      veins(ctx, w, h, r, 6, 'rgba(120,70,220,0.55)', w / 120, 1.1);
    },
    metalness: 0.3, roughness: 0.8, clearcoat: 0.9, bumpScale: 0.3, emissiveIntensity: 0.9, envIntensity: 0.9,
    edge: 0xc79bff, edgeOpacity: 1, ink: '#e6d4ff', bevel: 'rgba(20,0,45,0.9)', halo: '#a86bff',
  },
  bronce: {
    map: (ctx, w, h, r) => {
      fill(ctx, w, h, '#a06c34');
      blots(ctx, w, h, r, 14, 'rgba(230,170,90,0.45)', w / 6);
      blots(ctx, w, h, r, 10, 'rgba(60,36,14,0.55)', w / 6);
      blots(ctx, w, h, r, 8, 'rgba(62,140,112,0.6)', w / 8);
      speckle(ctx, w, h, r, 160, ['rgba(70,130,105,0.5)', 'rgba(55,32,10,0.5)'], 0.5, w / 160);
    },
    // Martillado: huellas circulares hundidas.
    bump: (ctx, w, h, r) => {
      flat(140)(ctx, w, h, r);
      blots(ctx, w, h, r, 70, 'rgba(40,40,40,0.75)', w / 12);
    },
    rough: (ctx, w, h, r) => {
      flat(90)(ctx, w, h, r);
      blots(ctx, w, h, r, 8, 'rgba(230,230,230,0.8)', w / 8);
    },
    metalness: 0.92, roughness: 1, clearcoat: 0.2, bumpScale: 2.4, envIntensity: 1.25,
    edge: 0xf1c27a, edgeOpacity: 0.7, ink: '#1c0f04', bevel: 'rgba(255,215,150,0.85)',
  },
};

export const materialRecipe = (id: DiceSetId): MaterialRecipe => MATERIAL_RECIPES[id] ?? MATERIAL_RECIPES.obsidiana;

/** Versión del set en un color elegido por el usuario: conserva relieve y brillo, y la tinta se adapta para que se lea. */
export function tintedRecipe(base: MaterialRecipe, hex: string): MaterialRecipe {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return base;
  const n = parseInt(hex.slice(1), 16);
  const light = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 140;
  const edge = [16, 8, 0].reduce((v, s) => v | (Math.min(255, Math.round(((n >> s) & 255) * 0.5 + (light ? 20 : 120))) << s), 0);
  return {
    ...base,
    map: (ctx, w, h, r) => {
      fill(ctx, w, h, hex);
      blots(ctx, w, h, r, 10, 'rgba(255,255,255,0.12)', w / 5);
      blots(ctx, w, h, r, 8, 'rgba(0,0,0,0.18)', w / 5);
    },
    emissive: undefined, halo: undefined, edge,
    ink: light ? '#17110a' : '#ffffff', bevel: light ? 'rgba(255,255,255,0.8)' : 'rgba(0,0,0,0.85)',
  };
}
