import { describe, expect, it, vi } from 'vitest';
import { GeminiTurn, extractJson } from '@/core/schemas/gemini';
import { classifyError, type Generate } from '@/core/gemini/client';
import { KeyRing, type KV } from '@/core/gemini/keys';
import { NoKeysError, QuotaExhaustedError, callWithRotation, generateStructured, generateTurn } from '@/core/gemini/director';

const memKV = (): KV => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};
const KEY_A = 'test-key-A-aaaaaaaaaaaaaaaaaaaaaaaa';
const KEY_B = 'test-key-B-bbbbbbbbbbbbbbbbbbbbbbbb';
const quota = () => Object.assign(new Error('RESOURCE_EXHAUSTED'), { status: 429 });
const ok = (text: string) => ({ text, tokensIn: 10, tokensOut: 20 });

describe('contrato JSON (Zod)', () => {
  it('aplica valores por defecto', () => {
    const t = GeminiTurn.parse({ narration: 'Llueve sobre la taberna.' });
    expect(t.clockChanges).toEqual([]);
    expect(t.endChapter).toBe(false);
  });
  it('rechaza narración vacía y rasgos inventados', () => {
    expect(GeminiTurn.safeParse({ narration: '' }).success).toBe(false);
    expect(GeminiTurn.safeParse({ narration: 'x', rollRequest: { trait: 'fuerza', reason: 'r' } }).success).toBe(false);
  });
  it('limita deltas y acciones sugeridas', () => {
    expect(GeminiTurn.safeParse({ narration: 'x', clockChanges: [{ name: 'a', delta: 99 }] }).success).toBe(false);
    expect(GeminiTurn.safeParse({ narration: 'x', suggestedActions: ['1', '2', '3', '4', '5'] }).success).toBe(false);
  });
  it('extractJson tolera vallas de código y texto alrededor', () => {
    expect(extractJson('Aquí va:\n```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractJson('texto {"a":{"b":2}} fin')).toEqual({ a: { b: 2 } });
    expect(() => extractJson('sin json')).toThrow();
  });
});

describe('clasificación de errores', () => {
  it('detecta cuota, auth y red', () => {
    expect(classifyError({ status: 429 })).toBe('quota');
    expect(classifyError(new Error('RESOURCE_EXHAUSTED: quota'))).toBe('quota');
    expect(classifyError({ status: 403 })).toBe('auth');
    expect(classifyError(new Error('Failed to fetch'))).toBe('network');
    expect(classifyError(new Error('boom'))).toBe('other');
  });
});

describe('KeyRing', () => {
  it('añade, enmascara, rechaza duplicadas y cortas', () => {
    const r = new KeyRing(memKV());
    r.add(KEY_A);
    expect(() => r.add(KEY_A)).toThrow();
    expect(() => r.add('corta')).toThrow();
    expect(KeyRing.mask(KEY_A)).not.toContain('aaaaaaaa');
  });
  it('enfría una clave agotada y la recupera con el tiempo', () => {
    let t = 0;
    const r = new KeyRing(memKV(), () => t);
    const a = r.add(KEY_A);
    r.add(KEY_B);
    r.markExhausted(a.id, 1000);
    expect(r.available().map((k) => k.key)).toEqual([KEY_B]);
    t = 1001;
    expect(r.available()).toHaveLength(2);
  });
});

describe('rotación y reparación', () => {
  it('rota a la clave secundaria ante 429', async () => {
    const ring = new KeyRing(memKV());
    ring.add(KEY_A);
    ring.add(KEY_B);
    const generate: Generate = vi.fn(async (key) => {
      if (key === KEY_A) throw quota();
      return ok('hola');
    });
    expect(await callWithRotation({ ring, generate }, { model: 'm', prompt: 'p' })).toBe('hola');
    expect(generate).toHaveBeenCalledTimes(2);
  });
  it('lanza QuotaExhaustedError si todas fallan y NoKeysError si no hay', async () => {
    const ring = new KeyRing(memKV());
    await expect(callWithRotation({ ring, generate: async () => ok('') }, { model: 'm', prompt: 'p' })).rejects.toBeInstanceOf(NoKeysError);
    ring.add(KEY_A);
    await expect(callWithRotation({ ring, generate: async () => { throw quota(); } }, { model: 'm', prompt: 'p' })).rejects.toBeInstanceOf(QuotaExhaustedError);
  });
  it('no rota ante errores no recuperables', async () => {
    const ring = new KeyRing(memKV());
    ring.add(KEY_A);
    ring.add(KEY_B);
    const generate = vi.fn(async () => { throw new Error('boom'); });
    await expect(callWithRotation({ ring, generate }, { model: 'm', prompt: 'p' })).rejects.toThrow('boom');
    expect(generate).toHaveBeenCalledTimes(1);
  });
  it('reintento silencioso de reparación cuando el JSON llega malformado', async () => {
    const ring = new KeyRing(memKV());
    ring.add(KEY_A);
    const answers = ['{"narration": ', '{"narration":"Reparado"}'];
    const generate: Generate = async () => ok(answers.shift() as string);
    const turn = await generateTurn({ ring, generate }, { model: 'm', prompt: 'p' }, 'fast');
    expect(turn.narration).toBe('Reparado');
  });
  it('si la reparación también falla degrada a narración plana', async () => {
    const ring = new KeyRing(memKV());
    ring.add(KEY_A);
    const generate: Generate = async () => ok('El viento aúllla sin JSON.');
    const turn = await generateTurn({ ring, generate }, { model: 'm', prompt: 'p' }, 'fast');
    expect(turn.narration).toContain('viento');
    const res = await generateStructured({ ring, generate }, GeminiTurn, { model: 'm', prompt: 'p' }, 'fast');
    expect(res.data).toBeNull();
    expect(res.repaired).toBe(true);
  });
});
