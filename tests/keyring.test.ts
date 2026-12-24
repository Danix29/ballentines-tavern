import { describe, expect, it, vi } from 'vitest';
import { KeyRing, type KV } from '@/core/gemini/keys';
import { testKey } from '@/core/gemini/keytest';
import { QuotaExhaustedError, callWithRotation } from '@/core/gemini/director';
import type { Generate } from '@/core/gemini/client';
import { clearLogs, getLogs } from '@/core/logger';

const memKV = (): KV & { m: Map<string, string> } => {
  const m = new Map<string, string>();
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};
const K = (c: string) => `test-key-${c}-${c.repeat(24)}`;
const quota = () => Object.assign(new Error('RESOURCE_EXHAUSTED'), { status: 429 });
const ok = { text: 'OK', tokensIn: 1, tokensOut: 1 };

function ring(now: () => number = () => 0) {
  const kv = memKV();
  const r = new KeyRing(kv, now);
  const [a, b, c] = ['a', 'b', 'c'].map((x, i) => r.add(K(x), ['Pro Principal', 'Cuenta 2', 'Respaldo'][i]));
  return { r, kv, a: a!, b: b!, c: c! };
}

describe('KeyRing: lista, estados y prioridad', () => {
  it('etiquetas, máscara con solo los últimos 4 caracteres y renombrado', () => {
    const { r, a } = ring();
    expect(r.list().map((k) => k.label)).toEqual(['Pro Principal', 'Cuenta 2', 'Respaldo']);
    expect(KeyRing.mask('AIzaSyD-1234567890abcdefgh1234')).toBe('AIza••••1234');
    expect(KeyRing.mask('AIzaSyD-1234567890abcdefgh1234')).not.toContain('567890');
    r.rename(a.id, '  Principal  ');
    expect(r.list()[0]?.label).toBe('Principal');
  });
  it('estados: activa, desactivada, inválida y en pausa', () => {
    const { r, a, b, c } = ring();
    expect(r.status(a.id)).toBe('activa');
    r.setEnabled(a.id, false);
    expect(r.status(a.id)).toBe('desactivada');
    r.markInvalid(b.id);
    expect(r.status(b.id)).toBe('invalida');
    r.markExhausted(c.id, 5000);
    expect(r.status(c.id)).toBe('pausa');
    expect(r.available()).toEqual([]);
    expect(r.hasAny()).toBe(true); // c está solo en pausa
  });
  it('reordena prioridades y respeta los extremos', () => {
    const { r, a, b } = ring();
    r.move(b.id, -1);
    expect(r.list().map((k) => k.id).slice(0, 2)).toEqual([b.id, a.id]);
    r.move(b.id, -1);
    expect(r.list()[0]?.id).toBe(b.id);
    expect(r.available().map((k) => k.id)[0]).toBe(b.id);
  });
});

describe('cooldown', () => {
  it('termina con el tiempo, informa del resto y se persiste entre reinicios', () => {
    let t = 1000;
    const { r, kv, a } = ring(() => t);
    r.markExhausted(a.id, 60_000);
    expect(r.cooldownLeftMs(a.id)).toBe(60_000);
    t = 31_000;
    expect(r.cooldownLeftMs(a.id)).toBe(30_000);
    const reloaded = new KeyRing(kv, () => t); // reinicio de la app
    expect(reloaded.status(a.id)).toBe('pausa');
    t = 62_000;
    expect(reloaded.status(a.id)).toBe('activa');
  });
  it('eliminar una clave limpia su pausa y su asignación', () => {
    const { r, a } = ring();
    r.setAssignment('text', a.id);
    r.markExhausted(a.id);
    r.remove(a.id);
    expect(r.getAssignment().text).toBeNull();
    expect(r.list()).toHaveLength(2);
  });
});

describe('asignación por uso', () => {
  it('la clave preferida va primero para texto; imágenes usa "la misma que texto" por defecto', () => {
    const { r, a, b, c } = ring();
    r.setAssignment('text', c.id);
    expect(r.available('text')[0]?.id).toBe(c.id);
    expect(r.available('image')[0]?.id).toBe(c.id); // image = null → misma que texto
    r.setAssignment('image', b.id);
    expect(r.available('image').map((k) => k.id)).toEqual([b.id, a.id, c.id]);
    expect(r.available('text').map((k) => k.id)).toEqual([c.id, a.id, b.id]);
  });
  it('si la preferida está en pausa o desactivada se salta sin error', () => {
    const { r, a, c } = ring();
    r.setAssignment('text', c.id);
    r.markExhausted(c.id);
    expect(r.available('text')[0]?.id).toBe(a.id);
  });
});

describe('rotación automática en el mismo turno', () => {
  it('ante 429 pasa a la siguiente activa sin error, deja la primera en pausa para ese modelo y lo registra como info', async () => {
    clearLogs();
    const { r, a } = ring();
    const used: string[] = [];
    const generate: Generate = async (key) => {
      used.push(key);
      if (key === K('a')) throw quota();
      return ok;
    };
    const text = await callWithRotation({ ring: r, generate }, { model: 'm', prompt: 'p' });
    expect(text).toBe('OK');
    expect(used).toEqual([K('a'), K('b')]);
    expect(r.available('text', 'm').map((k) => k.id)).not.toContain(a.id);
    expect(r.pausedModels(a.id)).toEqual(['m']);
    expect(r.status(a.id)).toBe('activa'); // sigue sirviendo a los demás modelos
    const rot = getLogs().find((l) => l.msg.includes('rotando'));
    expect(rot?.level).toBe('info');
    expect(JSON.stringify(getLogs())).not.toContain(K('a'));
  });
  it('saltándose desactivadas e inválidas; si no queda ninguna lanza QuotaExhaustedError', async () => {
    const { r, a, b } = ring();
    r.setEnabled(a.id, false);
    r.markInvalid(b.id);
    const used: string[] = [];
    await callWithRotation({ ring: r, generate: async (k) => (used.push(k), ok) }, { model: 'm', prompt: 'p' });
    expect(used).toEqual([K('c')]);
    await expect(callWithRotation({ ring: r, generate: async () => { throw quota(); } }, { model: 'm', prompt: 'p' })).rejects.toBeInstanceOf(QuotaExhaustedError);
  });
  it('una clave rechazada (401/403) pasa a inválida y se rota', async () => {
    const { r, a } = ring();
    const generate: Generate = async (key) => {
      if (key === K('a')) throw Object.assign(new Error('API key not valid'), { status: 403 });
      return ok;
    };
    await callWithRotation({ ring: r, generate }, { model: 'm', prompt: 'p' });
    expect(r.status(a.id)).toBe('invalida');
  });
  it('las peticiones de imagen usan la clave asignada a imágenes', async () => {
    const { r, b } = ring();
    r.setAssignment('image', b.id);
    const used: string[] = [];
    await callWithRotation({ ring: r, generate: async (k) => (used.push(k), ok) }, { model: 'img', prompt: 'p', usage: 'image' });
    expect(used[0]).toBe(K('b'));
  });
});

describe('Probar clave', () => {
  it('válida: limpia inválida y pausa', async () => {
    const { r, a } = ring();
    r.markInvalid(a.id);
    r.markExhausted(a.id);
    const res = await testKey(r, a.id, async () => ok, 'm');
    expect(res.ok).toBe(true);
    expect(r.status(a.id)).toBe('activa');
  });
  it('rechazada: queda inválida; límite: queda en pausa pero válida; 404: no toca la clave', async () => {
    const { r, a, b, c } = ring();
    expect((await testKey(r, a.id, async () => { throw Object.assign(new Error('x'), { status: 401 }); }, 'm')).ok).toBe(false);
    expect(r.status(a.id)).toBe('invalida');
    const q = await testKey(r, b.id, async () => { throw quota(); }, 'm');
    expect(q).toMatchObject({ ok: false, kind: 'quota' });
    expect(r.status(b.id)).toBe('pausa');
    const n = await testKey(r, c.id, async () => { throw Object.assign(new Error('nf'), { status: 404 }); }, 'm');
    expect(n).toMatchObject({ ok: false, kind: 'notfound' });
    expect(r.status(c.id)).toBe('activa');
  });
  it('usa una petición mínima', async () => {
    const { r, a } = ring();
    const gen = vi.fn(async () => ok);
    await testKey(r, a.id, gen, 'm');
    expect(gen).toHaveBeenCalledWith(K('a'), expect.objectContaining({ maxOutputTokens: 16 }));
  });
});
