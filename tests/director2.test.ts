import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SUMMARY_BATCH, SUMMARY_MAX, buildLore, nextSummary, pendingForSummary, pickSummaries } from '@/core/memory/memory';
import { applyTurn } from '@/core/applyTurn';
import { BlockedError, classifyError, geminiGenerate, type Generate } from '@/core/gemini/client';
import { friendlyMessage } from '@/core/gemini/errors';
import { KeyRing, type KV } from '@/core/gemini/keys';
import { callWithCascade, generateTurn } from '@/core/gemini/director';
import { GeminiError, retryDelayMs } from '@/core/gemini/rest';
import { matchCharacter, sameName } from '@/core/names';
import { resetModelCooldowns } from '@/core/models';
import { GeminiTurn, salvageTurn } from '@/core/schemas/gemini';
import { CampaignConfig, Character, type Message } from '@/core/schemas/state';
import { runDirectorTurn } from '@/features/session/director';
import type { SessionBackend, SessionSnapshot } from '@/features/session/backend';

const memKV = (): KV => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};
const KEY = 'test-key-A-aaaaaaaaaaaaaaaaaaaaaaaa';
const ring1 = (now?: () => number) => { const r = new KeyRing(memKV(), now); r.add(KEY); return r; };
const ok = (text: string) => ({ text, tokensIn: 1, tokensOut: 1 });
const msg = (i: number, p: Partial<Message> = {}): Message => ({
  id: `m${i}`, campaignId: 'c', channel: 'ic', role: 'player', kind: 'msg', authorId: 'u1', authorName: 'Ana', text: `texto ${i}`,
  visibility: 'public', recipientId: null, chapter: 1, meta: null, createdAt: i, ...p,
});
const story = (n: number, from = 1) => Array.from({ length: n }, (_, i) => msg(from + i));
const hero = (name: string, id = name) => Character.parse({ id, ownerId: 'u1', name, traits: { temple: 1, ingenio: 1, labia: 1, sigilo: 0, empatia: 0 } });
const cfg = CampaignConfig.parse({ title: 't', settingId: 's', tone: { crudo: 5, melancolico: 1, epico: 1, distendido: 1, intriga: 1, terror: 1 }, narrationModel: 'gemini-4-hydrogen', fastModel: 'gemini-3.5-flash-lite' });

beforeEach(() => resetModelCooldowns());
afterEach(() => vi.unstubAllGlobals());

describe('memoria sin lagunas', () => {
  it('jugando una partida larga, cada mensaje fuera de la ventana acaba en algún resumen', () => {
    let messages: Message[] = [];
    const told = new Set<string>();
    for (let i = 1; i <= 100; i++) {
      messages = [...messages, msg(i * 10)];
      const next = nextSummary(messages, 12, 1);
      if (!next) continue;
      next.messages.forEach((m) => told.add(m.id));
      messages = [...messages, msg(i * 10 + 1, { kind: 'summary', meta: { covers: next.covers } })];
    }
    const old = messages.filter((m) => m.kind === 'msg').slice(0, -(12 + SUMMARY_BATCH));
    expect(old.filter((m) => !told.has(m.id))).toEqual([]);
  });
  it('un resumen antiguo no da por contados los mensajes que seguían en la ventana', () => {
    const msgs = [...story(22), msg(23, { kind: 'summary' }), ...story(10, 24)];
    expect(pendingForSummary(msgs, 12, 1).map((m) => m.id)).toEqual(story(10, 11).map((m) => m.id));
  });
  it('si falló el resumen al cerrar un capítulo, se recupera después', () => {
    const msgs = [...story(8), msg(50, { chapter: 2 })];
    expect(nextSummary(msgs, 12, 2)).toMatchObject({ chapter: 1, covers: { from: 1, to: 8 } });
    expect(nextSummary([...msgs, msg(60, { kind: 'summary', chapter: 1, meta: { covers: { from: 1, to: 8 } } })], 12, 2)).toBeNull();
    // Un capítulo cerrado con versiones anteriores ya se resumió entero.
    expect(nextSummary([...story(8), msg(9, { kind: 'summary' }), msg(50, { chapter: 2 })], 12, 2)).toBeNull();
  });
  it('al cerrar capítulo cuenta lo que falta y nunca manda un lote enorme', () => {
    expect(nextSummary(story(5), 12, 1)).toBeNull();
    expect(nextSummary(story(5), 12, 1, true)?.messages).toHaveLength(5);
    expect(nextSummary(story(500), 12, 1)?.messages).toHaveLength(SUMMARY_MAX);
  });
  it('los resúmenes viejos se acortan sin pasarse del límite y los que vienen al caso se conservan', () => {
    const many = Array.from({ length: 200 }, (_, i) => msg(i, { kind: 'summary', chapter: i + 1, text: `Inicio ${i}. ${i === 3 ? 'Brannoc juró vengarse.' : 'Relleno.'} ${'x'.repeat(500)}` }));
    const text = pickSummaries(many, ['Brannoc'], 9000);
    expect(text.length).toBeLessThanOrEqual(9000);
    expect(text).toContain('Brannoc juró vengarse');
    expect(text).toContain('[Cap. 200] Inicio 199. Relleno. xxx');
    expect(text.indexOf('[Cap. 4]')).toBeLessThan(text.indexOf('[Cap. 200]'));
    expect(pickSummaries(many.slice(0, 2), [])).toContain('x'.repeat(500));
  });
  it('una ficha larguísima del Códice no deja fuera a las demás', () => {
    const e = (name: string, summary: string) => ({ id: name, kind: 'npc' as const, name, summary, active: true });
    expect(buildLore([e('Largo', 'x'.repeat(3000)), e('Sira', 'espía')], '')).toContain('Sira');
  });
});

describe('corregir la memoria', () => {
  it('editar un resumen lo cambia en disco y en la partida, sin duplicarlo', async () => {
    const { db } = await import('@/services/storage/db');
    const { LocalBackend } = await import('@/features/session/localBackend');
    const { useSession } = await import('@/store/session');
    await db.campaigns.put({ id: 'c', config: cfg, mode: 'solo', createdAt: 1, updatedAt: 1 } as never);
    const backend = new LocalBackend('c', 'u1');
    await useSession.getState().open(backend);
    const { id: _i, createdAt: _c, ...base } = msg(1, { kind: 'summary', text: 'Brannoc murió.', meta: { covers: { from: 1, to: 9 } } });
    const row = await backend.postMessage(base);
    await backend.editMessage({ ...row, text: 'Brannoc huyó.' });
    const live = useSession.getState().snap!.messages;
    expect(live.map((m) => m.text)).toEqual(['Brannoc huyó.']);
    const saved = (await backend.load()).messages[0]!;
    expect(saved).toMatchObject({ text: 'Brannoc huyó.', meta: { covers: { from: 1, to: 9 } }, createdAt: row.createdAt });
    useSession.getState().close();
  });
});

describe('nombres', () => {
  it('ignora tildes y mayúsculas, y acepta el nombre de pila si no hay duda', () => {
    expect(sameName(' Ánima ', 'anima')).toBe(true);
    const pcs = [hero('Lyra Vael'), hero('Tomás Reed')];
    expect(matchCharacter(pcs, 'lyra')?.name).toBe('Lyra Vael');
    expect(matchCharacter(pcs, 'Tomas Reed')?.name).toBe('Tomás Reed');
    expect(matchCharacter([hero('Ana Sol'), hero('Ana Luz')], 'Ana')).toBeUndefined();
    expect(matchCharacter(pcs, 'Brannoc')).toBeUndefined();
    expect(matchCharacter(pcs, '')).toBeUndefined();
  });
  it('el estrés llega a la ficha y el reloj no se duplica por una tilde', () => {
    const t = GeminiTurn.parse({ narration: 'x', stressChanges: [{ character: 'Lyra', delta: 2 }], clockChanges: [{ name: 'traicion', delta: 1, create: { kind: 'peligro', segments: 6 } }] });
    const out = applyTurn({ characters: [hero('Lyra Vael')], clocks: [{ id: 'k', name: 'Traición', kind: 'peligro', segments: 6, filled: 1 }], entities: [] }, t);
    expect(out.characters[0]?.stress).toBe(2);
    expect(out.clocks).toEqual([expect.objectContaining({ id: 'k', filled: 2 })]);
  });
});

describe('turno casi correcto', () => {
  it('arregla en local tildes, excesos y elementos rotos', () => {
    const t = salvageTurn({
      narration: 'Llueve.', rollRequest: { trait: 'Empatía', difficulty: 'Difícil', reason: 'r'.repeat(400) }, suggestedActions: ['1', '2', '3', '4', '5'],
      clockChanges: [{ name: 'a', delta: 99 }, { delta: 1 }], stressChanges: [{ character: 'A', delta: '2' }], scars: null, compassShift: { x: 80, y: 0 }, endChapter: 'no sé',
    });
    expect(t).toMatchObject({ rollRequest: { trait: 'empatia', difficulty: 'dificil' }, suggestedActions: ['1', '2', '3', '4'], clockChanges: [{ name: 'a', delta: 10 }], stressChanges: [{ delta: 2 }], scars: [], compassShift: { x: 30 }, endChapter: false });
    expect(salvageTurn({ narration: '  ' })).toBeNull();
    expect(salvageTurn({ narration: 'x', rollRequest: { trait: 'fuerza', reason: 'r' } })).toBeNull(); // la tirada importa: se pide reparación
    expect(salvageTurn({ narration: 'x', rollRequest: { trait: 'fuerza', reason: 'r' } }, true)?.rollRequest).toBeUndefined();
  });
  it('no gasta una segunda llamada', async () => {
    const generate = vi.fn<Generate>(async () => ok('{"narration":"Llueve.","rollRequest":{"trait":"empatía","reason":"calmarla"}}'));
    const t = await generateTurn({ ring: ring1(), generate }, { model: 'm', prompt: 'p' }, 'f');
    expect(t.rollRequest?.trait).toBe('empatia');
    expect(generate).toHaveBeenCalledTimes(1);
  });
  it('nunca enseña JSON crudo: si la reparación falla o no hay cuota, queda la narración', async () => {
    const cut = '{"narration":"La puerta cede.","clockChanges":[{"na';
    const t = await generateTurn({ ring: ring1(), generate: async () => ok(cut) }, { model: 'm', prompt: 'p' }, 'f');
    expect(t.narration).toBe('La puerta cede.');
    let n = 0;
    const u = await generateTurn({ ring: ring1(), generate: async () => { if (n++) throw new GeminiError(429, 'quota'); return ok(cut); } }, { model: 'm', prompt: 'p' }, 'f');
    expect(u.narration).toBe('La puerta cede.');
  });
});

describe('cuota por modelo', () => {
  it('con una sola clave, un 429 pasa al siguiente modelo', async () => {
    const generate = vi.fn<Generate>(async (_k, r) => { if (r.model === 'a') throw new GeminiError(429, 'quota'); return ok(r.model); });
    const ring = ring1();
    expect(await callWithCascade({ ring, generate }, { model: 'a', prompt: 'p' }, ['a', 'b'])).toBe('b');
    expect(await callWithCascade({ ring, generate }, { model: 'a', prompt: 'p' }, ['a', 'b'])).toBe('b');
    expect(generate.mock.calls.map((c) => c[1].model)).toEqual(['a', 'b', 'b']); // no insiste con el agotado
  });
  it('respeta el tiempo que pide Google y se limpia al probar o borrar la clave', () => {
    let t = 0;
    const r = ring1(() => t);
    const id = r.list()[0]!.id;
    r.pauseModel(id, 'a', 5000);
    expect(r.available('text', 'a')).toHaveLength(0);
    expect(r.available('text', 'b')).toHaveLength(1);
    expect(r.status(id)).toBe('activa');
    t = 5001;
    expect(r.available('text', 'a')).toHaveLength(1);
    r.pauseModel(id, 'a', 5000);
    r.clearCooldown(id);
    expect(r.available('text', 'a')).toHaveLength(1);
  });
  it('lee el retraso del error', () => {
    expect(retryDelayMs([{ '@type': 'x/google.rpc.RetryInfo', retryDelay: '23.4s' }])).toBe(23_400);
    expect(retryDelayMs([{ retryDelay: '3s' }, { violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] }])).toBe(3_600_000);
    expect(retryDelayMs(undefined)).toBeUndefined();
  });
});

describe('respuestas vacías o bloqueadas', () => {
  const reply = (body: unknown) => vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status: 200 })));
  it('el filtro de contenido se explica y no se reintenta a ciegas', async () => {
    reply({ promptFeedback: { blockReason: 'PROHIBITED_CONTENT' } });
    const e = await geminiGenerate(KEY, { model: 'm', prompt: 'p' }).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(BlockedError);
    expect(friendlyMessage(e)).toMatch(/filtro de contenido/);
    reply({ candidates: [{ finishReason: 'SAFETY', content: { parts: [{ text: '{"narr' }] } }] });
    await expect(geminiGenerate(KEY, { model: 'm', prompt: 'p' })).rejects.toBeInstanceOf(BlockedError);
  });
  it('una respuesta vacía cuenta como modelo saturado', async () => {
    reply({ candidates: [{ finishReason: 'STOP' }] });
    expect(classifyError(await geminiGenerate(KEY, { model: 'm', prompt: 'p' }).catch((x: unknown) => x))).toBe('overload');
  });
});

describe('lo que cambia mientras el Director escribe', () => {
  const setup = () => {
    const c = hero('Lyra Vael');
    let live = { campaignId: 'c', config: cfg, mode: 'solo', characters: [c], messages: story(3), clocks: [], entities: [], rolls: [], players: [], room: null, actions: [], online: [] } as SessionSnapshot;
    const saved: { ch?: Character; cfg?: CampaignConfig } = {};
    const backend = {
      kind: 'local', myId: 'u1',
      postMessage: async (m: Message) => { const row = { ...m, id: crypto.randomUUID(), createdAt: Date.now() }; live = { ...live, messages: [...live.messages, row] }; return row; },
      saveCharacter: async (x: Character) => { saved.ch = x; }, saveClock: async () => undefined, saveEntity: async () => undefined,
      saveConfig: async (x: CampaignConfig) => { saved.cfg = x; live = { ...live, config: x }; },
    } as unknown as SessionBackend;
    return { c, backend, saved, get: () => live, set: (p: Partial<SessionSnapshot>) => { live = { ...live, ...p }; } };
  };
  it('no pisa la ficha ni los ajustes editados a mitad del turno', async () => {
    const s = setup();
    const generate: Generate = async (_k, r) => {
      if (r.prompt.startsWith('Resume')) return ok('{"summary":"Todo."}');
      s.set({ characters: [{ ...s.c, concept: 'editado' }], config: { ...cfg, pinned: ['El rey ha muerto'] } });
      return ok('{"narration":"Llueve.","stressChanges":[{"character":"Lyra","delta":1}],"endChapter":true}');
    };
    await runDirectorTurn(s.backend, s.get(), { ring: ring1(), generate }, { actions: [{ name: 'Lyra', text: 'x' }] }, { id: 'u1', name: 'D' }, { latest: s.get });
    expect(s.saved.ch).toMatchObject({ concept: 'editado', stress: 1 });
    expect(s.saved.cfg).toMatchObject({ pinned: ['El rey ha muerto'], chapter: 2 });
    expect(s.get().messages.find((m) => m.kind === 'summary')).toMatchObject({ chapter: 1, text: 'Todo.' });
  });
  it('el resumen puede ir en segundo plano: la escena no lo espera', async () => {
    const s = setup();
    const jobs: (() => Promise<void>)[] = [];
    const generate: Generate = async (_k, r) => ok(r.prompt.startsWith('Resume') ? '{"summary":"Todo."}' : '{"narration":"Fin.","endChapter":true}');
    await runDirectorTurn(s.backend, s.get(), { ring: ring1(), generate }, { actions: [{ name: 'L', text: 'x' }] }, { id: 'u1', name: 'D' }, { latest: s.get, background: (j) => void jobs.push(j) });
    expect(s.get().messages.some((m) => m.kind === 'summary')).toBe(false);
    expect(s.saved.cfg?.chapter).toBe(2);
    await jobs[0]!();
    expect(s.get().messages.find((m) => m.kind === 'summary')).toMatchObject({ chapter: 1 });
  });
});
