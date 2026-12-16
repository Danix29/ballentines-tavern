import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Generate } from '@/core/gemini/client';
import { KeyRing, type KV } from '@/core/gemini/keys';
import { CampaignConfig, Character, type Message } from '@/core/schemas/state';
import { migrateConfig } from '@/core/models';
import { activeIds, hybridReady, lobbyActive, paceFor, presenceSummary, rhythmOf } from '@/core/hybrid';
import { db } from '@/services/storage/db';
import { LocalBackend } from '@/features/session/localBackend';
import { runDirectorTurn } from '@/features/session/director';
import { useSettings } from '@/store/settings';
import { useProfile } from '@/store/profile';
import { useToast } from '@/services/notify';
import { NO_VOICE_MESSAGE, speakMessage, splitSpeech, useTts } from '@/services/tts';
import { roomError } from '@/features/session/remoteBackend';
import { CHANGELOG } from '@/core/changelog';

const memKV = (): KV => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
};
const ring = () => {
  const r = new KeyRing(memKV());
  r.add('test-key-A-aaaaaaaaaaaaaaaaaaaaaaaa');
  return r;
};
const ok = (text: string) => ({ text, tokensIn: 1, tokensOut: 1 });
const cfg = () => CampaignConfig.parse({ title: 'T', settingId: 's', narrationModel: 'cfg-n', fastModel: 'cfg-f', tone: { crudo: 1, melancolico: 1, epico: 1, distendido: 1, intriga: 1, terror: 1 } });

describe('Mesa (OOC) y Susurro consultan al Director con fastModel', () => {
  beforeEach(async () => {
    await Promise.all([db.campaigns, db.characters, db.messages, db.clocks, db.entities, db.rolls].map((t) => t.clear()));
  });
  it('susurro OOC con tirada IC pendiente: llama a Gemini con fastModel y responde en la pestaña OOC en privado', async () => {
    useSettings.setState({ narrationModel: 'nar', fastModel: 'rapido' });
    await db.campaigns.put({ id: 'c1', config: cfg(), mode: 'solo', playerIds: ['d'], updatedAt: 1 });
    await db.characters.put({ ...Character.parse({ id: 'ch', ownerId: 'd', name: 'Elara', traits: { temple: 1, ingenio: 1, labia: 1, sigilo: 0, empatia: 0 } }), campaignId: 'c1' });
    const backend = new LocalBackend('c1', 'd');
    const snap0 = await backend.load();
    // Tirada IC pendiente: el último mensaje del narrador pide una tirada
    await backend.postMessage({ campaignId: 'c1', channel: 'ic', role: 'narrator', kind: 'msg', authorId: 'dir', authorName: 'Director', text: 'Haz una tirada.', visibility: 'public', recipientId: null, chapter: 1, meta: { rollRequest: { label: 'Sigilo', trait: 'sigilo', difficulty: 12, reason: 'x' } } as never });
    const snap = await backend.load();
    expect(snap0.messages.length).toBe(0);
    const calls: string[] = [];
    const generate: Generate = async (_k, r) => { calls.push(r.model); return ok(JSON.stringify({ narration: 'Te escucho.' })); };
    await runDirectorTurn(backend, snap, { ring: ring(), generate }, { actions: [], whisper: { id: 'd', name: 'Dani', text: 'Qué ves?' } }, { id: 'd', name: 'Dani' });
    expect(calls).toEqual(['rapido']);
    const reply = (await backend.load()).messages.find((m) => m.text === 'Te escucho.') as Message;
    expect(reply.channel).toBe('ooc');
    expect(reply.visibility).toBe('private');
    expect(reply.recipientId).toBe('d');
  });
});

describe('Marcadores (Marcar) y Narrar', () => {
  beforeEach(() => useProfile.setState({ moments: [] }));
  it('toggleMoment guarda, reconoce el estado y quita al repetir', () => {
    const base = { campaign: 'T', campaignId: 'c1', author: 'Director', text: 'Pasaje', messageId: 'm1' };
    expect(useProfile.getState().toggleMoment(base)).toBe(true);
    expect(useProfile.getState().moments).toHaveLength(1);
    expect(useProfile.getState().moments[0]?.messageId).toBe('m1');
    expect(useProfile.getState().toggleMoment(base)).toBe(false);
    expect(useProfile.getState().moments).toHaveLength(0);
  });
  it('Narrar sin motor de voz avisa en castellano (nunca falla en silencio)', async () => {
    const problems: string[] = [];
    await speakMessage('m1', 'Hola', (m) => problems.push(m));
    expect(problems).toEqual([NO_VOICE_MESSAGE]);
    expect(useTts.getState().speakingId).toBeNull();
  });
  it('Narrar con motor: estado activo, un segundo toque detiene, aunque getVoices() esté vacío', async () => {
    const spoken: { text: string; lang: string }[] = [];
    const synth = { getVoices: () => [], cancel: vi.fn(), speak: (u: { text: string; lang: string; onstart?: () => void }) => { spoken.push({ text: u.text, lang: u.lang }); u.onstart?.(); }, addEventListener: vi.fn(), removeEventListener: vi.fn() };
    vi.stubGlobal('speechSynthesis', synth);
    vi.stubGlobal('SpeechSynthesisUtterance', class { text: string; lang = ''; constructor(t: string) { this.text = t; } });
    vi.stubGlobal('window', { speechSynthesis: synth, SpeechSynthesisUtterance: globalThis.SpeechSynthesisUtterance });
    vi.useFakeTimers();
    const p = speakMessage('m1', 'Dijo «hola».', () => undefined);
    await vi.advanceTimersByTimeAsync(1500);
    await p;
    expect(spoken[0]?.lang).toBe('es-ES');
    expect(useTts.getState().speakingId).toBe('m1');
    expect(synth.cancel).toHaveBeenCalled();
    await speakMessage('m1', 'Dijo «hola».', () => undefined);
    expect(useTts.getState().speakingId).toBeNull();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  it('splitSpeech separa narración y diálogo', () => {
    const parts = splitSpeech('Entra. «Buenas», dijo.');
    expect(parts.some((p) => p.dialogue && p.text === 'Buenas')).toBe(true);
  });
});

describe('Sala de espera y ritmo híbrido', () => {
  const players = [{ id: 'h', role: 'host' as const, nickname: 'Ana' }, { id: 'b', role: 'player' as const, nickname: 'Beto' }, { id: 'c', role: 'player' as const, nickname: 'Cleo' }];
  const msg = (id: string, authorId: string, role: Message['role'], t: number, channel: Message['channel'] = 'ic'): Message => ({ id, campaignId: 'r', channel, role, kind: 'msg', authorId, authorName: authorId, text: id, visibility: 'public', recipientId: null, chapter: 1, createdAt: t, meta: null });
  it('lobby: started=false y sin mensajes; las campañas antiguas cuentan como iniciadas', () => {
    expect(lobbyActive({ started: false }, 0)).toBe(true);
    expect(lobbyActive({ started: false }, 3)).toBe(false);
    expect(lobbyActive({ started: true }, 0)).toBe(false);
    const legacy = migrateConfig({ ...cfg(), started: undefined } as never).value;
    expect(legacy.started).toBe(true);
  });
  it('ritmo: híbrido vive en config y usa pace directo en la columna', () => {
    expect(paceFor('hibrido')).toBe('directo');
    expect(paceFor('esperar')).toBe('asincrono');
    expect(rhythmOf({ rhythm: 'hibrido' }, 'directo')).toBe('hibrido');
    expect(rhythmOf({}, 'asincrono')).toBe('esperar');
    expect(rhythmOf({}, 'directo')).toBe('directo');
  });
  it('híbrido no bloquea por ausentes y cambia en caliente', () => {
    const msgs = [msg('n1', 'dir', 'narrator', 1), msg('a1', 'h', 'player', 2)];
    // Solo Ana conectada: ya puede resolverse sin esperar a Beto ni Cleo
    expect(hybridReady(msgs, players, [], 'h')).toBe(true);
    // Beto conecta: ahora hay que esperarle
    expect(hybridReady(msgs, players, ['b'], 'h')).toBe(false);
    expect(hybridReady([...msgs, msg('b1', 'b', 'player', 3)], players, ['b'], 'h')).toBe(true);
    // Tras la nueva escena del Director hay que volver a actuar
    expect(hybridReady([...msgs, msg('n2', 'dir', 'narrator', 4)], players, [], 'h')).toBe(false);
    expect(activeIds(players, ['c'], 'h').sort()).toEqual(['c', 'h']);
    expect(presenceSummary(players, ['c'], 'h')).toEqual({ active: ['Ana', 'Cleo'], background: ['Beto'] });
    // Cambio en caliente: config.rhythm
    expect(rhythmOf({ rhythm: 'directo' }, 'directo')).toBe('directo');
  });
  it('el prompt del Director indica activos y acompañantes en segundo plano', async () => {
    await Promise.all([db.campaigns, db.characters, db.messages].map((t) => t.clear()));
    const prompts: string[] = [];
    const generate: Generate = async (_k, r) => { prompts.push(JSON.stringify(r)); return ok(JSON.stringify({ narration: 'x' })); };
    const backend = new LocalBackend('c1', 'h');
    await db.campaigns.put({ id: 'c1', config: { ...cfg(), rhythm: 'hibrido' }, mode: 'solo', playerIds: ['h'], updatedAt: 1 });
    const snap = { ...(await backend.load()), room: { id: 'r', code: 'ABCDE', name: 'T', hostId: 'h', pace: 'directo' as const, status: 'activa', turnState: 'idle', roundNo: 1, turnSeq: 0, lockHolder: null, lockExpires: 0, failedPlayers: [] }, players: players.map((p) => ({ ...p, hasKey: false, typingUntil: 0 })), online: ['h'] };
    await runDirectorTurn(backend, snap as never, { ring: ring(), generate }, { actions: [{ name: 'Ana', text: 'Entro' }] }, { id: 'h', name: 'Ana' });
    expect(prompts[0]).toMatch(/segundo plano/);
    expect(prompts[0]).toMatch(/Beto/);
  });
});

describe('RemoteBackend: suscripción idempotente', () => {
  it('subscribe/unsubscribe repetidos no dejan canales duplicados ni dobles CLOSED', async () => {
    const created: { removed: boolean; cb?: (s: string) => void }[] = [];
    const sb = {
      channel: () => {
        const rec: { removed: boolean; cb?: (s: string) => void } = { removed: false };
        created.push(rec);
        const ch = { on: () => ch, subscribe: (cb: (s: string) => void) => { rec.cb = cb; return ch; }, track: async () => 'ok', presenceState: () => ({}), state: 'joined' };
        return ch;
      },
      removeChannel: vi.fn(async (ch: unknown) => { const i = created.findIndex((_, k) => k >= 0 && (ch as object) !== undefined && !created[k]!.removed); if (i >= 0) created[i]!.removed = true; }),
      from: () => ({ select: () => ({ eq: () => ({ order: async () => ({ data: [] }) }) }) }),
    };
    const target = new EventTarget();
    vi.stubGlobal('window', Object.assign(target, { speechSynthesis: undefined }));
    vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }));
    vi.doMock('@/services/supabase/client', () => ({ getSupabase: () => sb }));
    vi.resetModules();
    const { RemoteBackend } = await import('@/features/session/remoteBackend');
    const rb = new RemoteBackend('room1', 'u1', 'Ana');
    const off1 = rb.subscribe(() => undefined);
    const off2 = rb.subscribe(() => undefined); // segunda suscripción: limpia la primera
    expect(sb.removeChannel).toHaveBeenCalledTimes(1);
    expect(rb.activeChannels).toBe(1);
    off1();
    off2();
    off2(); // doble limpieza (StrictMode): inocua
    expect(rb.activeChannels).toBe(0);
    expect(sb.removeChannel).toHaveBeenCalledTimes(2);
    // Un estado tardío del canal viejo no reabre nada
    created[0]?.cb?.('CLOSED');
    expect(rb.activeChannels).toBe(0);
    vi.doUnmock('@/services/supabase/client');
    vi.unstubAllGlobals();
  });
  it('los errores de sala salen en castellano sin texto de PostgreSQL', () => {
    expect(roomError('Sala no encontrada')).toBe('No existe ninguna sala activa con ese código.');
    expect(roomError('duplicate key value violates unique constraint "rooms_code_key"')).not.toMatch(/duplicate|constraint/);
  });
});

describe('Aviso de imágenes desactivadas y versión', () => {
  it('el toast admite acción rápida y no toca el estado de error del turno', () => {
    const run = vi.fn();
    useToast.getState().show('Imágenes desactivadas', { label: 'Ir a Ajustes', run });
    expect(useToast.getState().action?.label).toBe('Ir a Ajustes');
    useToast.getState().clear();
    expect(useToast.getState().message).toBeNull();
  });
  it('changelog 0.2.3 presente', () => {
    expect(CHANGELOG.some((c) => c.version === '0.2.3')).toBe(true);
  });
});
