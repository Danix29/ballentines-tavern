import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { classifyError, type Generate } from '@/core/gemini/client';
import { DirectorBusyError, callWithCascade } from '@/core/gemini/director';
import { KeyRing, type KV } from '@/core/gemini/keys';
import { friendlyMessage } from '@/core/gemini/errors';
import { isModelCoolingDown, markModelCooldown, modelCascade, resetModelCooldowns } from '@/core/models';
import { CampaignConfig, Character, type Message } from '@/core/schemas/state';
import { db } from '@/services/storage/db';
import { LocalBackend } from '@/features/session/localBackend';
import { runDirectorTurn } from '@/features/session/director';
import { makePrefill } from '@/features/session/Composer';
import { useSession } from '@/store/session';
import { useSettings } from '@/store/settings';

const memKV = (): KV => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};
const ring = () => {
  const r = new KeyRing(memKV());
  r.add('test-key-A-aaaaaaaaaaaaaaaaaaaaaaaa');
  return r;
};
const timeoutErr = () => new Error('timeout: Gemini no respondió a tiempo');
const ok = (text = 'ok') => ({ text, tokensIn: 1, tokensOut: 1 });

beforeEach(() => resetModelCooldowns());

describe('classifyError: timeout y cancelación', () => {
  it('timeout → "timeout"; AbortError → "network" (la cancelación no dispara cascada)', () => {
    expect(classifyError(timeoutErr())).toBe('timeout');
    expect(classifyError(new Error('request timed out'))).toBe('timeout');
    expect(classifyError(Object.assign(new Error('Cancelado'), { name: 'AbortError' }))).toBe('network');
    expect(classifyError(new Error('Failed to fetch'))).toBe('network');
  });
});

describe('cascada con timeout y cooldown de modelos', () => {
  it('ante timeout cae al siguiente modelo y deja al fallido en cooldown', async () => {
    const used: string[] = [];
    const generate: Generate = async (_k, r) => {
      used.push(r.model);
      if (r.model === 'gemini-4-hydrogen') throw timeoutErr();
      return ok();
    };
    expect(await callWithCascade({ ring: ring(), generate }, { model: 'x', prompt: 'p' }, modelCascade('gemini-4-hydrogen'))).toBe('ok');
    expect(used).toEqual(['gemini-4-hydrogen', 'gemini-3.8-flash']);
    expect(isModelCoolingDown('gemini-4-hydrogen')).toBe(true);
    expect(isModelCoolingDown('gemini-3.8-flash')).toBe(false);
  });
  it('en la siguiente llamada los modelos sanos van primero y los enfriados al final', () => {
    markModelCooldown('gemini-4-hydrogen');
    expect(modelCascade('gemini-4-hydrogen')).toEqual(['gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-4-hydrogen']);
    markModelCooldown('gemini-3.8-flash');
    expect(modelCascade('gemini-4-hydrogen')).toEqual(['gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-3.8-flash']);
    expect(modelCascade('gemini-4-hydrogen', Date.now() + 4 * 60_000)[0]).toBe('gemini-4-hydrogen'); // el cooldown expira (3 min)
  });
  it('concede >= 35 s a gemini-3.5-flash incluso en primera posición por cooldown; 20 s a los rápidos con respaldo', async () => {
    markModelCooldown('gemini-4-hydrogen');
    markModelCooldown('gemini-3.8-flash');
    const seen = new Map<string, number | undefined>();
    const generate: Generate = async (_k, r) => {
      seen.set(r.model, r.timeoutMs);
      throw timeoutErr();
    };
    const e = await callWithCascade({ ring: ring(), generate }, { model: 'x', prompt: 'p' }, modelCascade('gemini-4-hydrogen')).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(DirectorBusyError);
    expect(seen.get('gemini-3.5-flash')).toBeGreaterThanOrEqual(35_000);
    expect(seen.get('gemini-3.5-flash-lite')).toBeGreaterThanOrEqual(35_000);
    expect(seen.get('gemini-4-hydrogen')).toBe(20_000); // no es el último: aún hay respaldo detrás
    expect(seen.get('gemini-3.8-flash')).toBeGreaterThanOrEqual(35_000); // último de la lista
  });
  it('el tiempo concedido nunca excede el presupuesto restante del turno', async () => {
    const seen: number[] = [];
    const generate: Generate = async (_k, r) => {
      seen.push(r.timeoutMs ?? -1);
      throw timeoutErr();
    };
    await callWithCascade({ ring: ring(), generate, deadline: Date.now() + 10_000 }, { model: 'x', prompt: 'p' }, ['gemini-3.5-flash']).catch(() => undefined);
    expect(seen[0]).toBeLessThanOrEqual(10_000);
    expect(seen[0]).toBeGreaterThan(1_000);
  });
  it('la cancelación manual (AbortError) aborta de inmediato sin probar más modelos', async () => {
    let calls = 0;
    const generate: Generate = async () => {
      calls++;
      throw Object.assign(new Error('Cancelado'), { name: 'AbortError' });
    };
    await expect(callWithCascade({ ring: ring(), generate }, { model: 'x', prompt: 'p' }, modelCascade('gemini-4-hydrogen'))).rejects.toMatchObject({ name: 'AbortError' });
    expect(calls).toBe(1);
    expect(isModelCoolingDown('gemini-4-hydrogen')).toBe(false); // cancelar no castiga al modelo
  });
});

describe('friendlyMessage: nada técnico en la interfaz', () => {
  it('limpia timeout, red y JSON crudo', () => {
    expect(friendlyMessage(timeoutErr())).toBe('El Director ha tardado demasiado en responder. Puedes reintentarlo o probar otro modelo en Ajustes.');
    expect(friendlyMessage(new Error('Failed to fetch'))).toBe('Sin conexión con Gemini. Revisa tu red e inténtalo de nuevo.');
    for (const m of [timeoutErr(), new Error('Failed to fetch'), new Error('{"error":{"code":503}}')]) {
      expect(friendlyMessage(m)).not.toMatch(/timeout:|[{}"]/);
    }
  });
});

describe('runDirectorTurn usa los modelos de Ajustes', () => {
  beforeEach(async () => {
    await Promise.all([db.campaigns, db.characters, db.messages, db.clocks, db.entities, db.rolls].map((t) => t.clear()));
  });
  async function setup() {
    const cfg = CampaignConfig.parse({ title: 'T', settingId: 's', tone: { crudo: 1, melancolico: 1, epico: 1, distendido: 1, intriga: 1, terror: 1 }, narrationModel: 'cfg-narracion', fastModel: 'cfg-rapido' });
    await db.campaigns.put({ id: 'c1', config: cfg, mode: 'solo', playerIds: ['d'], updatedAt: 1 });
    await db.characters.put({ ...Character.parse({ id: 'ch', ownerId: 'd', name: 'Elara', traits: { temple: 1, ingenio: 1, labia: 1, sigilo: 0, empatia: 0 } }), campaignId: 'c1' });
    const backend = new LocalBackend('c1', 'd');
    return { backend, snap: await backend.load() };
  }
  it('narración con narrationModel de Ajustes y susurros OOC con fastModel, aunque la campaña guarde otros', async () => {
    useSettings.setState({ narrationModel: 'ajustes-narracion', fastModel: 'ajustes-rapido' });
    const { backend, snap } = await setup();
    const models: string[] = [];
    const generate: Generate = async (_k, r) => {
      models.push(r.model);
      return ok(JSON.stringify({ narration: 'Escena.' }));
    };
    const deps = { ring: ring(), generate };
    await runDirectorTurn(backend, snap, deps, { actions: [{ name: 'Elara', text: 'Entro' }] }, { id: 'd', name: 'Dani' });
    expect(models[0]).toBe('ajustes-narracion');
    models.length = 0;
    await runDirectorTurn(backend, snap, deps, { actions: [], whisper: { id: 'd', name: 'Dani', text: 'psst' } }, { id: 'd', name: 'Dani' });
    expect(models[0]).toBe('ajustes-rapido');
    expect(models).not.toContain('cfg-narracion');
    expect(models).not.toContain('cfg-rapido');
  });
});

describe('revertir mensajes huérfanos', () => {
  const msg = (id: string): Omit<Message, 'id' | 'createdAt' | 'meta'> => ({ campaignId: 'c1', channel: 'ic', role: 'player', kind: 'msg', authorId: 'd', authorName: 'Elara', text: `texto ${id}`, visibility: 'public', recipientId: null, chapter: 1 });
  beforeEach(async () => {
    await Promise.all([db.campaigns, db.characters, db.messages].map((t) => t.clear()));
  });
  it('LocalBackend.deleteMessage borra de IndexedDB y emite el evento; el store lo quita del snapshot', async () => {
    const cfg = CampaignConfig.parse({ title: 'T', settingId: 's', tone: { crudo: 1, melancolico: 1, epico: 1, distendido: 1, intriga: 1, terror: 1 }, narrationModel: 'a', fastModel: 'b' });
    await db.campaigns.put({ id: 'c1', config: cfg, mode: 'solo', playerIds: ['d'], updatedAt: 1 });
    const backend = new LocalBackend('c1', 'd');
    await useSession.getState().open(backend);
    const sent = await backend.postMessage(msg('1'));
    expect(useSession.getState().snap?.messages.map((m) => m.id)).toEqual([sent.id]);
    await backend.deleteMessage(sent.id);
    expect(await db.messages.get(sent.id)).toBeUndefined();
    expect(useSession.getState().snap?.messages).toHaveLength(0);
    useSession.getState().apply({ table: 'messages', row: { id: 'otro' } as Message, deleted: true }); // borrar algo inexistente no rompe
    expect(useSession.getState().snap?.messages).toHaveLength(0);
    useSession.getState().close();
  });
  it('el mismo texto fallando dos veces seguidas vuelve a rellenar la caja (cada relleno es un valor nuevo)', () => {
    const a = makePrefill('Abro la puerta');
    const b = makePrefill('Abro la puerta');
    expect(a.text).toBe(b.text);
    expect(a).not.toBe(b);
    expect(b.nonce).toBeGreaterThan(a.nonce);
  });
});
