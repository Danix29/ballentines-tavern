import { afterEach, describe, expect, it, vi } from 'vitest';
import { partialNarration } from '@/core/gemini/partial';
import { streamedResult, type Generate } from '@/core/gemini/client';
import { KeyRing } from '@/core/gemini/keys';
import { generateTurn } from '@/core/gemini/director';
import { readLive, showDraft } from '@/features/session/draft';
import { resetModelCooldowns } from '@/core/models';

const KEY = 'AIzaClaveDePrueba_0123456789';
const ring = () => { const m = new Map<string, string>(); const r = new KeyRing({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } as never); r.add(KEY); return r; };
afterEach(() => resetModelCooldowns());

describe('narración a medio llegar', () => {
  it('cualquier corte del JSON da un prefijo del texto final', () => {
    const text = 'Ella dijo: "vete" \\ y\nllovía… ñandú 🎲 fin';
    const raw = JSON.stringify({ narration: text, suggestedActions: ['x'] }).replace('ñ', '\\u00f1').replace('🎲', '\\ud83c\\udfb2');
    for (let i = 0; i <= raw.length; i++) expect(text.startsWith(partialNarration(raw.slice(0, i)))).toBe(true);
    expect(partialNarration(raw)).toBe(text);
  });
  it('tolera bloques de código y espacios', () => expect(partialNarration('```json\n{ "narration" : "Hola')).toBe('Hola'));
  it('no enseña otros campos ni texto sin formato', () => {
    expect(partialNarration('{"rollRequest":{"reason":"abrir"')).toBe('');
    expect(partialNarration('Lo siento')).toBe('');
  });
});

async function* chunks(parts: { text?: string; usageMetadata?: object }[], error?: Error) {
  for (const p of parts) yield p;
  if (error) throw error;
}

describe('respuesta por partes', () => {
  it('acumula el texto y conserva el recuento de tokens', async () => {
    const seen: string[] = [];
    const r = await streamedResult(async () => chunks([{ text: 'a' }, { text: 'b', usageMetadata: { promptTokenCount: 3, candidatesTokenCount: 2 } }]), async () => { throw new Error('no toca'); }, (t) => seen.push(t));
    expect(seen).toEqual(['a', 'ab']);
    expect(r).toEqual({ text: 'ab', tokensIn: 3, tokensOut: 2 });
  });
  it('si no llega nada por un fallo raro, pide la respuesta entera', async () => {
    const whole = vi.fn(async () => ({ text: 'entera', tokensIn: 1, tokensOut: 1 }));
    expect((await streamedResult(async () => chunks([], new Error('stream no soportado')), whole, () => undefined)).text).toBe('entera');
  });
  it('una respuesta vacía no se paga dos veces', async () => {
    const whole = vi.fn();
    expect((await streamedResult(async () => chunks([]), whole, () => undefined)).text).toBe('');
    expect(whole).not.toHaveBeenCalled();
  });
  it('la cuota agotada no se repite: la gestiona la rotación de claves', async () => {
    const whole = vi.fn();
    await expect(streamedResult(async () => { throw Object.assign(new Error('x'), { status: 429 }); }, whole, () => undefined)).rejects.toThrow();
    expect(whole).not.toHaveBeenCalled();
  });
  it('un corte a mitad es un fallo, no una escena incompleta', async () => {
    await expect(streamedResult(async () => chunks([{ text: 'a' }], new Error('corte')), vi.fn(), () => undefined)).rejects.toThrow('corte');
  });
});

describe('turno del Director', () => {
  it('si todo falla no queda ningún borrador a la vista', async () => {
    const seen: string[] = [];
    const generate: Generate = async (_k, req) => { req.onText?.('{"narration":"Mal'); throw new Error('boom'); };
    await expect(generateTurn({ ring: ring(), generate, onNarration: (x) => seen.push(x) }, { model: 'm', prompt: 'p' }, 'f')).rejects.toThrow('boom');
    expect(seen.at(-1)).toBe('');
  });
  it('la escena definitiva que ya se leyó en directo no vuelve a entrar con animación', () => {
    showDraft('Bien.');
    showDraft('');
    expect(readLive('Bien.')).toBe(true);
    expect(readLive('Otra escena.')).toBe(false);
  });
  it('enseña el borrador, lo vacía al cambiar de modelo y acaba con el texto definitivo', async () => {
    const seen: string[] = [];
    let n = 0;
    const generate: Generate = async (_k, req) => {
      if (++n === 1) { req.onText?.('{"narration":"Mal'); throw Object.assign(new Error('unavailable'), { status: 503 }); }
      req.onText?.('{"narration":"Bien');
      return { text: '{"narration":"Bien."}', tokensIn: 0, tokensOut: 0 };
    };
    const t = await generateTurn({ ring: ring(), generate, onNarration: (x) => seen.push(x) }, { model: 'gemini-4-hydrogen', prompt: 'p' }, 'gemini-3.5-flash-lite');
    expect(t.narration).toBe('Bien.');
    expect(seen.filter((x, i) => x !== seen[i - 1])).toEqual(['', 'Mal', '', 'Bien', 'Bien.']);
  });
});
