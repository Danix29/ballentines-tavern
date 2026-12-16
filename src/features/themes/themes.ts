export type ThemeId = 'amoled-puro' | 'amoled-dorada' | 'amoled-neon' | 'pergamino' | 'bosque' | 'claro' | 'custom';

export interface Theme {
  id: ThemeId;
  name: string;
  /** Tripletes RGB para variables CSS. */
  vars: Record<'bg' | 'surface' | 'raised' | 'line' | 'fg' | 'mute' | 'accent' | 'accent-fg' | 'danger' | 'good', string>;
}

export const THEMES: Theme[] = [
  {
    id: 'amoled-puro',
    name: 'AMOLED Puro',
    vars: { bg: '0 0 0', surface: '0 0 0', raised: '9 9 11', line: '34 34 38', fg: '240 240 240', mute: '150 150 158', accent: '230 230 235', 'accent-fg': '0 0 0', danger: '255 90 90', good: '90 220 140' },
  },
  {
    id: 'amoled-dorada',
    name: 'AMOLED Taberna Dorada',
    vars: { bg: '0 0 0', surface: '0 0 0', raised: '18 13 6', line: '70 50 22', fg: '244 232 210', mute: '168 142 100', accent: '224 160 60', 'accent-fg': '0 0 0', danger: '240 100 80', good: '150 200 90' },
  },
  {
    id: 'amoled-neon',
    name: 'AMOLED Neón',
    vars: { bg: '0 0 0', surface: '0 0 0', raised: '8 10 20', line: '30 60 90', fg: '225 245 255', mute: '110 150 180', accent: '0 240 220', 'accent-fg': '0 0 0', danger: '255 60 130', good: '120 255 140' },
  },
  {
    id: 'pergamino',
    name: 'Pergamino de Taberna',
    vars: { bg: '236 224 196', surface: '244 234 208', raised: '250 242 222', line: '180 156 112', fg: '50 34 18', mute: '112 90 58', accent: '140 60 24', 'accent-fg': '250 240 220', danger: '170 40 30', good: '60 110 50' },
  },
  {
    id: 'bosque',
    name: 'Bosque Nocturno',
    vars: { bg: '8 18 14', surface: '12 26 20', raised: '18 36 28', line: '40 72 56', fg: '218 236 224', mute: '120 156 136', accent: '120 210 150', 'accent-fg': '4 20 12', danger: '230 100 90', good: '150 230 120' },
  },
  {
    id: 'claro',
    name: 'Claro Minimalista',
    vars: { bg: '250 250 250', surface: '255 255 255', raised: '245 245 245', line: '218 218 222', fg: '24 24 27', mute: '110 110 118', accent: '24 24 27', 'accent-fg': '255 255 255', danger: '200 40 40', good: '30 130 70' },
  },
];

export function hexToRgbTriplet(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return '224 160 60';
  const n = parseInt(m[1] as string, 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

export function luminance(triplet: string): number {
  const [r, g, b] = triplet.split(' ').map(Number) as [number, number, number];
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/** Aplica el tema al documento. "custom" parte de AMOLED Puro con acento propio. */
export interface CustomOpts { contrast?: number; border?: 'fino' | 'ninguno' | 'marcado' }

/** Mezcla una tripleta RGB hacia otra (t 0..1). */
export function mixTriplet(a: string, b: string, t: number): string {
  const [r1, g1, b1] = a.split(' ').map(Number) as [number, number, number];
  const [r2, g2, b2] = b.split(' ').map(Number) as [number, number, number];
  const k = Math.max(0, Math.min(1, t));
  return [r1 + (r2 - r1) * k, g1 + (g2 - g1) * k, b1 + (b2 - b1) * k].map((n) => Math.round(n)).join(' ');
}

export function applyTheme(id: ThemeId, accentHex: string, highContrast: boolean, custom: CustomOpts = {}): void {
  const base = (THEMES.find((t) => t.id === id) ?? THEMES[0]) as Theme;
  const vars = { ...base.vars };
  if (id === 'custom') {
    vars.accent = hexToRgbTriplet(accentHex);
    vars['accent-fg'] = luminance(vars.accent) > 0.55 ? '0 0 0' : '255 255 255';
    const dark = luminance(vars.bg) < 0.5;
    const extreme = dark ? '255 255 255' : '0 0 0';
    const c = custom.contrast ?? 1; // <1 suaviza, >1 endurece el texto
    vars.fg = c >= 1 ? mixTriplet(vars.fg, extreme, (c - 1) * 2) : mixTriplet(vars.fg, vars.bg, (1 - c) * 1.2);
    vars.mute = c >= 1 ? mixTriplet(vars.mute, extreme, (c - 1) * 1.5) : mixTriplet(vars.mute, vars.bg, (1 - c) * 1.2);
    if (custom.border === 'ninguno') vars.line = vars.bg;
    else if (custom.border === 'marcado') vars.line = mixTriplet(vars.line, extreme, 0.45);
  }
  if (highContrast) {
    const dark = luminance(vars.bg) < 0.5;
    vars.fg = dark ? '255 255 255' : '0 0 0';
    vars.line = dark ? '150 150 150' : '60 60 60';
    vars.mute = dark ? '200 200 200' : '40 40 40';
  }
  const root = document.documentElement;
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(`--c-${k}`, v);
  root.dataset.theme = id;
  root.style.colorScheme = luminance(vars.bg) < 0.5 ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', `rgb(${vars.bg.replace(/ /g, ',')})`);
}
