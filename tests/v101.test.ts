import fs from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { CHANGELOG } from '@/core/changelog';
import { authorize, makeHostToken, parseControl, parseHostMessage, roundCounts, routeHostMessage, turnIndicator, uniqueSeats, type HostCommand } from '@/core/hostControl';
import { hostQrUrl, parseHostToken, parseRoomLink, cleanRoomUrl, roomQrUrl } from '@/core/presentation';
import { parseProjectedState } from '@/features/presentation/channel';
import { useSession } from '@/store/session';

const read = (p: string) => fs.readFileSync(p, 'utf8');
const TOKEN = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
const OTHER = 'ffffffffffffffffffffffffffffffff';
const host = { id: 'host', role: 'player' as const };
const ana = { id: 'ana', role: 'player' as const };
const handlers = () => ({ command: vi.fn((_c: HostCommand) => {}), action: vi.fn((_t: string) => {}) });

describe('1.0.1 · mando del anfitrión', () => {
  it('el token es aleatorio de 128 bits y viaja solo en el enlace «Mi mando»', () => {
    const a = makeHostToken();
    expect(a).toMatch(/^[a-f0-9]{32}$/);
    expect(makeHostToken()).not.toBe(a);
    const url = hostQrUrl('ABCD2', a);
    expect(url).toBe(`${roomQrUrl('ABCD2')}&mando=${a}`);
    expect(parseRoomLink(new URL(url).search)).toBe('ABCD2');
    expect(parseHostToken(new URL(url).search)).toBe(a);
    expect(roomQrUrl('ABCD2')).not.toContain('mando');
    expect(cleanRoomUrl(url)).not.toMatch(/mando|sala/);
  });
  it('rechaza tokens mal formados en el enlace', () => {
    expect(parseHostToken('?sala=ABCD2&mando=corto')).toBeNull();
    expect(parseHostToken('?sala=ABCD2')).toBeNull();
  });
  it('con token válido la acción se entrega al asiento del anfitrión y no se crea otro jugador', () => {
    const players = [host, ana];
    const h = handlers();
    expect(routeHostMessage({ token: TOKEN, kind: 'action', text: ' Abro la puerta ' }, TOKEN, h)).toBe(true);
    expect(h.action).toHaveBeenCalledWith('Abro la puerta', undefined);
    // El mando no llama a joinRoom: la lista de jugadores no cambia y el anfitrión cuenta una sola vez.
    expect(players).toHaveLength(2);
    expect(roundCounts(players, ['host'])).toEqual({ ready: 1, total: 2 });
    expect(roundCounts([...players, host], ['host'])).toEqual({ ready: 1, total: 2 });
    const src = read('src/features/presentation/ControllerView.tsx');
    expect(src.indexOf('if (hostToken)')).toBeGreaterThan(-1);
    expect(src.indexOf('if (hostToken)')).toBeLessThan(src.indexOf('joinRoom(code'));
  });
  it('la proyección cuenta al anfitrión como un jugador más de la ronda', () => {
    const src = read('src/features/presentation/SessionProjection.tsx');
    expect(src).toContain('roundCounts(');
    expect(src).not.toContain('x.id !== room?.hostId');
  });
});

describe('1.0.1 · seguridad de los comandos de mesa', () => {
  const cmds: HostCommand[] = ['resolve', 'force', 'retry', 'narrator'];
  it.each(cmds)('«%s» se acepta con el token del anfitrión', (cmd) => {
    const h = handlers();
    expect(routeHostMessage({ token: TOKEN, kind: 'cmd', cmd }, TOKEN, h)).toBe(true);
    expect(h.command).toHaveBeenCalledWith(cmd);
  });
  it.each(cmds)('«%s» se descarta en silencio con token ajeno, ausente o inválido', (cmd) => {
    for (const token of [OTHER, '', undefined, 123, 'x'.repeat(32), TOKEN.toUpperCase()]) {
      const h = handlers();
      expect(routeHostMessage({ token, kind: 'cmd', cmd }, TOKEN, h)).toBe(false);
      expect(h.command).not.toHaveBeenCalled();
    }
  });
  it('sin token esperado (sala sin anfitrión) nada se autoriza y las acciones ajenas tampoco', () => {
    const h = handlers();
    expect(routeHostMessage({ token: TOKEN, kind: 'cmd', cmd: 'resolve' }, null, h)).toBe(false);
    expect(routeHostMessage({ token: OTHER, kind: 'action', text: 'suplanto' }, TOKEN, h)).toBe(false);
    expect(h.action).not.toHaveBeenCalled();
    expect(authorize(TOKEN, TOKEN)).toBe(true);
    expect(authorize(TOKEN, OTHER)).toBe(false);
  });
  it('descarta mensajes mal formados', () => {
    for (const raw of [null, 5, [], {}, { token: TOKEN }, { token: TOKEN, kind: 'cmd', cmd: 'borrar' }, { token: TOKEN, kind: 'action', text: '   ' }, { token: TOKEN, kind: 'action', text: 'x'.repeat(1001) }]) {
      expect(parseHostMessage(raw)).toBeNull();
    }
  });
  it('el estado de control viaja validado en la escena proyectada', () => {
    const control = { ready: 1, total: 2, hostReady: true, failed: false, busy: false, speaking: false, canForce: true };
    const base = { kind: 'ia', title: 't', excerpt: 'e', sceneId: 's', options: [], characters: [] };
    expect(parseProjectedState({ ...base, control })?.control).toEqual(control);
    expect(parseProjectedState({ ...base, control: { ready: -1 } })?.control).toBeUndefined();
    expect(parseControl('x')).toBeNull();
  });
});

describe('1.0.1 · reconexión sin plazas duplicadas', () => {
  it('el mismo identificador recupera su plaza y la ronda no suma otra', () => {
    const seats = uniqueSeats([host, ana, { ...ana }, { ...host }]);
    expect(seats.map((p) => p.id)).toEqual(['host', 'ana']);
    expect(roundCounts([host, ana, ana], ['ana'])).toEqual({ ready: 1, total: 2 });
    expect(roundCounts([host, { id: 'obs', role: 'spectator' as const }], [])).toEqual({ ready: 0, total: 1 });
  });
  it('la sala sigue haciendo upsert por (sala, usuario)', () => {
    expect(read('supabase/schema.sql')).toMatch(/on conflict \(room_id, user_id\) do update set nickname/);
  });
});

describe('1.0.1 · fallo de turno: exclusión mutua', () => {
  const base = { busy: false, error: null, awaiting: false, allFailed: false, waiting: false };
  it('con error o nadie puede responder solo queda la tarjeta de error', () => {
    expect(turnIndicator({ ...base, busy: true, error: 'El turno ha fallado. Puedes reintentarlo.', awaiting: true })).toBe('error');
    expect(turnIndicator({ ...base, awaiting: true, allFailed: true })).toBe('error');
  });
  it('sin error se muestra el indicador solo mientras trabaja', () => {
    expect(turnIndicator({ ...base, busy: true })).toBe('writing');
    expect(turnIndicator({ ...base, awaiting: true })).toBe('writing');
    expect(turnIndicator(base)).toBe('none');
    expect(turnIndicator({ ...base, busy: true, waiting: true })).toBe('none');
  });
  it('Reintentar limpia el error de inmediato y la pantalla usa esa lógica', () => {
    useSession.getState().setBusy(false, 'El turno ha fallado. Puedes reintentarlo.');
    expect(useSession.getState().error).toBeTruthy();
    useSession.getState().setBusy(false, null);
    expect(useSession.getState().error).toBeNull();
    const src = read('src/features/session/SessionScreen.tsx');
    expect(src).toContain('turnIndicator(');
    expect(src).toMatch(/const retryTurn = \(\) => \{\s*useSession\.getState\(\)\.setBusy\(false, null\)/);
    expect(src).toContain('onRetry={retryTurn}');
  });
});

describe('1.0.1 · ajuste y versión', () => {
  it('mesa de cartógrafo con el pergamino más oscuro', () => {
    const src = read('src/features/dice3d/trayRecipesNew.ts');
    expect(src).toContain("'#624d2a'");
    expect(src).not.toContain("'#7a6238'");
  });
  it('versión 1.0.1 coherente', () => {
    expect(JSON.parse(read('package.json')).version).toMatch(/^1\.\d+\./);
    const lock = JSON.parse(read('package-lock.json'));
    expect(lock.packages[''].version).toBe(lock.version);
    expect(CHANGELOG.some((c) => c.version === '1.0.1')).toBe(true);
  });
});
