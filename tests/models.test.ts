import { describe, expect, it } from 'vitest';
import { DEFAULT_FAST_MODEL, DEFAULT_NARRATION_MODEL, FALLBACK_SUGGESTION, TEXT_PRESETS, migrateModel, migrateModels } from '@/core/models';
import { DEFAULT_SETTINGS } from '@/store/settings';
import { classifyError, type Generate } from '@/core/gemini/client';
import { KeyRing, type KV } from '@/core/gemini/keys';
import { ModelUnavailableError, QuotaExhaustedError, callWithRotation } from '@/core/gemini/director';

const memKV = (): KV => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};

describe('modelos por defecto', () => {
  it('usa los nuevos valores y desactiva las imágenes', () => {
    expect(DEFAULT_SETTINGS.narrationModel).toBe('gemini-4-hydrogen');
    expect(DEFAULT_SETTINGS.fastModel).toBe('gemini-3.5-flash-lite');
    expect(DEFAULT_SETTINGS.imagesEnabled).toBe(false);
    expect(TEXT_PRESETS).toEqual(['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite']);
    expect(DEFAULT_NARRATION_MODEL).toBe('gemini-4-hydrogen');
    expect(DEFAULT_FAST_MODEL).toBe('gemini-3.5-flash-lite');
  });
});

describe('migración de modelos heredados', () => {
  it('migra gemini-2.5-flash y gemini-2.5-flash-lite', () => {
    expect(migrateModel('gemini-2.5-flash')).toBe('gemini-4-hydrogen');
    expect(migrateModel('gemini-2.5-flash-lite')).toBe('gemini-3.5-flash-lite');
  });
  it('es idempotente y respeta modelos escritos a mano', () => {
    const once = migrateModels({ narrationModel: 'gemini-2.5-flash', fastModel: 'gemini-2.5-flash-lite' });
    expect(once.changed).toBe(true);
    const twice = migrateModels(once.value);
    expect(twice.changed).toBe(false);
    expect(twice.value).toEqual(once.value);
    const custom = migrateModels({ narrationModel: 'mi-modelo-propio', fastModel: 'gemini-3.8-flash' });
    expect(custom.changed).toBe(false);
    expect(custom.value.narrationModel).toBe('mi-modelo-propio');
    expect(migrateModel('gemini-2.5-flash-image')).toBe('gemini-2.5-flash-image');
  });
});

describe('fallback ante modelo no disponible o cuota', () => {
  const ring = () => {
    const r = new KeyRing(memKV());
    r.add('test-key-A-aaaaaaaaaaaaaaaaaaaaaaaa');
    r.add('test-key-B-bbbbbbbbbbbbbbbbbbbbbbbb');
    return r;
  };
  it('clasifica 404 como modelo no encontrado', () => {
    expect(classifyError({ status: 404 })).toBe('notfound');
    expect(classifyError(new Error('models/xyz is not found for API version'))).toBe('notfound');
  });
  it('404 no rota claves y sugiere modelos alternativos en castellano', async () => {
    let calls = 0;
    const generate: Generate = async () => { calls++; throw Object.assign(new Error('not found'), { status: 404 }); };
    await expect(callWithRotation({ ring: ring(), generate }, { model: 'gemini-4-hydrogen', prompt: 'p' })).rejects.toSatisfy((e: unknown) => e instanceof ModelUnavailableError && e.message.includes(FALLBACK_SUGGESTION));
    expect(calls).toBe(1);
  });
  it('cuota agotada en todas las claves sugiere probar otro modelo', async () => {
    const generate: Generate = async () => { throw Object.assign(new Error('RESOURCE_EXHAUSTED'), { status: 429 }); };
    await expect(callWithRotation({ ring: ring(), generate }, { model: 'm', prompt: 'p' })).rejects.toSatisfy((e: unknown) => e instanceof QuotaExhaustedError && e.message.includes('gemini-3.8-flash'));
  });
});
