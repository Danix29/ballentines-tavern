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

// ---------- Fórmulas compuestas, dados explosivos y dados simbólicos ----------
export interface DiceTerm {
  sign: 1 | -1;
  count: number;
  sides: number;
  keep?: { mode: 'kh' | 'kl'; n: number };
  /** Explosivo: cada dado que saca el máximo se vuelve a tirar (máx. 3 rondas). */
  explode: boolean;
  /** Dado simbólico (Ventaja / Neutral / Complicación) sobre un d6. */
  symbolic: boolean;
}
export interface Expression {
  terms: DiceTerm[];
  constant: number;
}

const TERM = /^([+-]?)\s*(?:(\d{0,2})d(\d{1,3}|s)(?:(kh|kl)(\d))?(!)?|(\d{1,3}))$/i;
export const MAX_EXPLOSION_ROUNDS = 3;
export const SYMBOLS = ['Ventaja', 'Neutral', 'Complicación'] as const;
/** d6 → símbolo: 1-2 Ventaja, 3-4 Neutral, 5-6 Complicación. */
export const symbolOf = (v: number): (typeof SYMBOLS)[number] => (v <= 2 ? 'Ventaja' : v <= 4 ? 'Neutral' : 'Complicación');

/** Parsea "2d6+1d4+3", "3d6!", "2d20kh1+2", "3ds" (dados simbólicos). */
export function parseExpression(input: string): Expression {
  const clean = input.replace(/\s+/g, '');
  const parts = clean.match(/[+-]?[^+-]+/g);
  if (!parts || parts.join('') !== clean) throw new Error(`Fórmula inválida: "${input}"`); // operadores sobrantes ("2d6++")
  const terms: DiceTerm[] = [];
  let constant = 0;
  for (const raw of parts) {
    const m = TERM.exec(raw);
    if (!m) throw new Error(`Fórmula inválida: "${input}"`);
    const sign = m[1] === '-' ? -1 : 1;
    if (m[7] !== undefined) {
      constant += sign * Number(m[7]);
      continue;
    }
    const symbolic = m[3]!.toLowerCase() === 's';
    const sides = symbolic ? 6 : Number(m[3]);
    const count = m[2] ? Number(m[2]) : 1;
    if (!VALID_SIDES.includes(sides as (typeof VALID_SIDES)[number])) throw new Error(`d${sides} no soportado`);
    if (count < 1 || count > 10) throw new Error('Entre 1 y 10 dados por término');
    const keep = m[4] ? { mode: m[4].toLowerCase() as 'kh' | 'kl', n: Number(m[5]) } : undefined;
    if (keep && (keep.n < 1 || keep.n > count)) throw new Error('Conservar: valor fuera de rango');
    terms.push({ sign, count, sides, keep, explode: !!m[6], symbolic });
  }
  if (terms.length === 0) throw new Error('Añade al menos un dado');
  if (terms.reduce((a, t) => a + t.count, 0) > 20) throw new Error('Máximo 20 dados en total');
  return { terms, constant };
}

/** Dados que hay que volver a tirar: los que han sacado el máximo en un término explosivo. */
export const explosionCount = (term: DiceTerm, values: readonly number[]): number => (term.explode ? values.filter((v) => v === term.sides).length : 0);

export interface TermResult {
  term: DiceTerm;
  /** Todos los valores tirados (incluidas explosiones). */
  values: number[];
  kept: number[];
  subtotal: number;
}
export interface ExpressionResult {
  terms: TermResult[];
  constant: number;
  total: number;
  symbols?: Record<(typeof SYMBOLS)[number], number>;
}

export function evalExpression(expr: Expression, valuesPerTerm: number[][]): ExpressionResult {
  const results: TermResult[] = expr.terms.map((term, i) => {
    const values = valuesPerTerm[i] ?? [];
    const kept = term.keep ? [...values].sort((a, b) => (term.keep!.mode === 'kh' ? b - a : a - b)).slice(0, term.keep.n) : values;
    return { term, values, kept, subtotal: term.sign * (term.symbolic ? 0 : kept.reduce((a, b) => a + b, 0)) };
  });
  const symbolic = results.filter((r) => r.term.symbolic);
  const symbols = symbolic.length ? { Ventaja: 0, Neutral: 0, Complicación: 0 } : undefined;
  for (const r of symbolic) for (const v of r.kept) symbols![symbolOf(v)]++;
  return { terms: results, constant: expr.constant, total: results.reduce((a, r) => a + r.subtotal, 0) + expr.constant, symbols };
}
