import { describe, expect, it } from 'vitest';
import { combineAdvantage, formatFormula, keepDie, resolveDegree, resolveRoll, rollQuick } from '@/core/rules/d20';
import { d20Light } from '@/core/rules/engine';
import { Character } from '@/core/schemas/state';
import { parseFormula, evalFormula } from '@/core/rules/formula';

describe('d20 ligero', () => {
  it('conserva el mayor con ventaja y el menor con desventaja', () => {
    expect(keepDie([4, 17], 'advantage')).toBe(17);
    expect(keepDie([4, 17], 'disadvantage')).toBe(4);
    expect(keepDie([9], 'none')).toBe(9);
  });
  it('grados: pifia, fallo, éxito con coste, éxito, crítico', () => {
    expect(resolveDegree(1, 5)).toBe('pifia');
    expect(resolveDegree(20, 18)).toBe('critico');
    expect(resolveDegree(5, 9)).toBe('fallo');
    expect(resolveDegree(8, 10)).toBe('exito_coste');
    expect(resolveDegree(12, 14)).toBe('exito_coste');
    expect(resolveDegree(13, 15)).toBe('exito');
  });
  it('la dificultad desplaza los umbrales', () => {
    expect(resolveDegree(12, 12, 'facil')).toBe('exito');
    expect(resolveDegree(13, 13, 'dificil')).toBe('exito_coste');
    expect(resolveDegree(12, 12, 'dificil')).toBe('fallo');
  });
  it('1 natural es pifia aunque el modificador sea alto; 20 es crítico aunque sea negativo', () => {
    expect(resolveRoll([1], 4, 'none').degree).toBe('pifia');
    expect(resolveRoll([20], -1, 'none').degree).toBe('critico');
  });
  it('valida número de dados y rango', () => {
    expect(() => resolveRoll([5], 0, 'advantage')).toThrow(RangeError);
    expect(() => resolveRoll([21], 0, 'none')).toThrow(RangeError);
    expect(() => resolveRoll([0], 0, 'none')).toThrow(RangeError);
  });
  it('ventaja y desventaja se anulan', () => {
    expect(combineAdvantage(['advantage', 'disadvantage'])).toBe('none');
    expect(combineAdvantage(['advantage', 'none'])).toBe('advantage');
    expect(combineAdvantage([])).toBe('none');
  });
  it('formatea fórmulas', () => {
    expect(formatFormula(2, 'advantage')).toBe('2d20kh1+2');
    expect(formatFormula(-1, 'none')).toBe('1d20-1');
    expect(formatFormula(0, 'disadvantage')).toBe('2d20kl1');
  });
  it('rollQuick es determinista con rng inyectado', () => {
    const r = rollQuick(2, 'advantage', 'normal', () => 0.99);
    expect(r.dice).toEqual([20, 20]);
    expect(r.degree).toBe('critico');
  });
  it('el motor aplica virtudes y defectos como ventaja/desventaja', () => {
    const ch = Character.parse({
      id: 'a', ownerId: 'o', name: 'Elara', traits: { temple: 1, ingenio: 2, labia: 0, sigilo: 1, empatia: -1 },
      quirks: [{ id: 'v', kind: 'virtud', name: 'Lengua de plata', description: '', trait: 'labia' }, { id: 'd', kind: 'defecto', name: 'Orgullo herido', description: '', trait: 'labia' }],
    });
    expect(d20Light.modifierFor(ch, 'ingenio')).toBe(2);
    expect(d20Light.advantageFor(ch, 'labia', 'intenta usar su lengua para convencer')).toBe('advantage');
    expect(d20Light.advantageFor(ch, 'labia', 'su orgullo le impide pedir ayuda')).toBe('disadvantage');
    expect(d20Light.advantageFor(ch, 'labia', 'su orgullo y su lengua')).toBe('none');
  });
});

describe('fórmulas', () => {
  it('parsea y evalúa', () => {
    const f = parseFormula('2d6+3');
    expect(f).toMatchObject({ count: 2, sides: 6, modifier: 3 });
    expect(evalFormula(f, [4, 5]).total).toBe(12);
    const kh = parseFormula('2d20kh1');
    expect(evalFormula(kh, [3, 18])).toEqual({ kept: [18], total: 18 });
    expect(parseFormula('d100').sides).toBe(100);
  });
  it('rechaza entradas inválidas', () => {
    for (const bad of ['', 'd7', '0d6', '11d6', 'abc', '2d6++1', '2d20kh3']) expect(() => parseFormula(bad)).toThrow();
  });
});
