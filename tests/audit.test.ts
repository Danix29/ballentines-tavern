import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearLogs, getLogs, log } from '@/core/logger';
import { loadRemoteFlags } from '@/core/flags';
import { useSession } from '@/store/session';
import { runWithTurnLock, type TurnLockApi } from '@/core/turnLock';
import { CampaignConfig, Character } from '@/core/schemas/state';
import { createDieShape } from '@/features/dice3d/geometry';
import type { SessionSnapshot } from '@/features/session/backend';

const fakeKey = 'AI' + 'zaSyA-' + 'x'.repeat(32);
const fakeJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abc_def-123';

afterEach(() => {
  vi.restoreAllMocks();
  clearLogs();
});

describe('logger BYOK', () => {
  it('console.error/warn nunca reciben claves ni JWT sin redactar', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    log.error('t', `fallo con ${fakeKey}`, { key: fakeKey, nested: { jwt: fakeJwt } });
    log.warn('t', `aviso ${fakeJwt}`);
    const printed = JSON.stringify([...err.mock.calls, ...warn.mock.calls]);
    expect(printed).not.toContain(fakeKey);
    expect(printed).not.toContain(fakeJwt);
    expect(printed).toContain('[REDACTED]');
  });
  it('el fallback del catch (datos no serializables) también se redacta', () => {
    const circular: Record<string, unknown> = { toString: () => `clave ${fakeKey}` };
    circular.self = circular;
    log.info('t', 'circular', circular);
    const entry = getLogs().at(-1);
    expect(JSON.stringify(entry)).not.toContain(fakeKey);
    expect(String(entry?.data)).toContain('[REDACTED]');
  });
});

describe('feature flags remotos', () => {
  it('consulta public/flags.json en main', async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ tts: false }))) as unknown as typeof fetch;
    const flags = await loadRemoteFlags('Danix29/ballentines-tavern', fetcher);
    expect(fetcher).toHaveBeenCalledWith('https://raw.githubusercontent.com/Danix29/ballentines-tavern/main/public/flags.json', expect.anything());
    expect(flags.tts).toBe(false);
  });
});

describe('store de sesión', () => {
  const cfg = CampaignConfig.parse({ title: 't', settingId: 's', tone: { crudo: 1, melancolico: 1, epico: 1, distendido: 1, intriga: 1, terror: 1 }, narrationModel: 'a', fastModel: 'b' });
  const mk = (secret: string) => Character.parse({ id: 'c1', ownerId: 'u', name: 'Elara', traits: { temple: 1, ingenio: 1, labia: 1, sigilo: 0, empatia: 0 }, secret });
  const snap = (): SessionSnapshot => ({ campaignId: 'c', config: cfg, mode: 'solo', characters: [], messages: [], clocks: [], entities: [], rolls: [], players: [], room: null, actions: [], online: [] });

  it('conserva el secreto en personaje nuevo y en actualizaciones posteriores', () => {
    useSession.setState({ snap: snap() });
    useSession.getState().apply({ table: 'characters', row: mk('mi secreto') });
    expect(useSession.getState().snap?.characters[0]?.secret).toBe('mi secreto');
    useSession.getState().apply({ table: 'characters', row: mk('') }); // evento Realtime sin secreto
    expect(useSession.getState().snap?.characters[0]?.secret).toBe('mi secreto');
  });
  it('aplica cambios de configuración y resync', () => {
    useSession.setState({ snap: snap() });
    useSession.getState().apply({ table: 'config', row: { ...cfg, chapter: 2 } });
    expect(useSession.getState().snap?.config.chapter).toBe(2);
    useSession.getState().apply({ table: 'resync', row: { ...snap(), campaignId: 'nuevo' } });
    expect(useSession.getState().snap?.campaignId).toBe('nuevo');
  });
});

describe('Turn Lock: cierre de capítulo atómico', () => {
  it('propaga endChapter a release y no lo marca en fallos', async () => {
    const calls: unknown[][] = [];
    const api: TurnLockApi = { claim: async () => ({ granted: true, seq: 0 }), release: async (...a) => void calls.push(a) };
    await runWithTurnLock(api, async () => ({ endChapter: true }));
    await runWithTurnLock(api, async () => { throw new Error('x'); });
    expect(calls[0]).toEqual([true, undefined, true]);
    expect(calls[1]?.[0]).toBe(false);
    expect(calls[1]?.[2]).toBeUndefined();
  });
});

describe('dados: formas y geometrías', () => {
  it('createDieShape no falla para ningún dado tras liberar geometrías temporales', () => {
    for (const t of ['d4', 'd6', 'd8', 'd10', 'd12', 'd20'] as const) expect(() => createDieShape(t)).not.toThrow();
  });
});

describe('onShake', () => {
  it('usa accelerationIncludingGravity con filtro paso-alto si no hay aceleración lineal', async () => {
    let listener: ((e: unknown) => void) | undefined;
    vi.resetModules();
    vi.doMock('@capacitor/motion', () => ({ Motion: { addListener: async (_n: string, cb: (e: unknown) => void) => { listener = cb; return { remove: () => {} }; } } }));
    const { onShake } = await import('@/features/dice3d/shake');
    const cb = vi.fn();
    await onShake(cb);
    listener?.({ acceleration: { x: 0, y: 0, z: 0 }, accelerationIncludingGravity: { x: 0, y: 0, z: 9.81 } }); // reposo: no dispara
    expect(cb).not.toHaveBeenCalled();
    listener?.({ acceleration: { x: null, y: null, z: null }, accelerationIncludingGravity: { x: 20, y: 18, z: 9.81 } }); // agitado
    expect(cb).toHaveBeenCalledTimes(1);
    vi.doUnmock('@capacitor/motion');
  });
  it('devuelve función de limpieza aunque no haya sensor', async () => {
    vi.resetModules();
    vi.doMock('@capacitor/motion', () => ({ Motion: { addListener: async () => { throw new Error('sin sensor'); } } }));
    const { onShake } = await import('@/features/dice3d/shake');
    expect(typeof (await onShake(() => {}))).toBe('function');
    vi.doUnmock('@capacitor/motion');
  });
});

describe('schema.sql (auditoría)', () => {
  const sql = readFileSync('supabase/schema.sql', 'utf8');
  it('revoca permisos a public/anon y concede solo a authenticated', () => {
    for (const fn of ['create_room', 'join_room', 'request_ai_turn', 'claim_ai_turn', 'release_ai_turn', 'advance_async_round', 'is_room_member', 'is_room_host', 'is_active_player', 'is_lock_holder']) {
      expect(sql).toMatch(new RegExp(`revoke all on function public\\.${fn}\\([^)]*\\) from public, anon;`));
    }
  });
  it('release_ai_turn admite p_end_chapter y los espectadores no escriben', () => {
    expect(sql).toContain('p_end_chapter boolean default false');
    expect(sql).toMatch(/create policy msgs_ins[\s\S]*?is_active_player\(room_id\)/);
    expect(sql).toMatch(/create policy chars_ins[\s\S]*?is_active_player\(room_id\)/);
  });
});
