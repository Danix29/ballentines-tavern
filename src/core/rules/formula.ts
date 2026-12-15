export interface ParsedFormula {
  count: number;
  sides: number;
  modifier: number;
  keep?: { mode: 'kh' | 'kl'; n: number };
}
export const VALID_SIDES = [4, 6, 8, 10, 12, 20, 100] as const;

/** Parsea fórmulas tipo "2d6+3", "d20-1", "2d20kh1". Lanza Error si no es válida. */
export function parseFormula(input: string): ParsedFormula {
  const m = /^\s*(\d{0,2})d(\d{1,3})(?:(kh|kl)(\d))?\s*([+-]\s*\d{1,3})?\s*$/i.exec(input);
  if (!m) throw new Error(`Fórmula inválida: "${input}"`);
  const count = m[1] ? Number(m[1]) : 1;
  const sides = Number(m[2]);
  if (!VALID_SIDES.includes(sides as (typeof VALID_SIDES)[number])) throw new Error(`d${sides} no soportado`);
  if (count < 1 || count > 10) throw new Error('Entre 1 y 10 dados');
  const modifier = m[5] ? Number(m[5].replace(/\s/g, '')) : 0;
  const keep = m[3] ? { mode: m[3].toLowerCase() as 'kh' | 'kl', n: Number(m[4]) } : undefined;
  if (keep && (keep.n < 1 || keep.n > count)) throw new Error('Conservar: valor fuera de rango');
  return { count, sides, modifier, keep };
}

export function evalFormula(f: ParsedFormula, dice: number[]): { kept: number[]; total: number } {
  let kept = [...dice];
  if (f.keep) {
    kept = [...dice].sort((a, b) => (f.keep!.mode === 'kh' ? b - a : a - b)).slice(0, f.keep.n);
  }
  return { kept, total: kept.reduce((a, b) => a + b, 0) + f.modifier };
}
