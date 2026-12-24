import fs from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHANGELOG } from '@/core/changelog';
import { advanceNotice, parseControl, parseHostMessage, routeHostMessage, runAdvance, type ControlState } from '@/core/hostControl';
import { HostBar } from '@/features/presentation/HostBar';
import { ACK_TIMEOUT_MS, STALE_TOKEN_MESSAGE, createHostSender } from '@/features/presentation/hostSend';

const TOKEN = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
const read = (p: string) => fs.readFileSync(p, 'utf8');
const ctl = (o: Partial<ControlState>): ControlState => ({ ready: 0, total: 3, hostReady: false, failed: false, busy: false, speaking: false, canForce: true, ...o });

/** Devuelve si cada botón de la barra está deshabilitado, por su texto. */
function disabled(control?: ControlState): Record<string, boolean> {
  const html = renderToStaticMarkup(createElement(HostBar, { control, onCommand: () => {} }));
  const out: Record<string, boolean> = {};
  for (const m of html.matchAll(/<button([^>]*)>([^<]*)<\/button>/g)) out[m[2]!] = /\bdisabled\b/.test(m[1]!);
  return out;
}

describe('1.0.2 · estados de Resolver ronda y Forzar', () => {
  it('0/3: ninguno pulsable', () => {
    expect(disabled(ctl({ ready: 0 }))).toMatchObject({ 'Resolver ronda': true, Forzar: true });
  });
  it('1/3: solo Forzar', () => {
    expect(disabled(ctl({ ready: 1 }))).toMatchObject({ 'Resolver ronda': true, Forzar: false });
  });
  it('3/3: solo Resolver ronda (ya no falta nadie)', () => {
    expect(disabled(ctl({ ready: 3, canForce: false }))).toMatchObject({ 'Resolver ronda': false, Forzar: true });
  });
  it('con el Director ocupado ninguno es pulsable y sin estado tampoco', () => {
    expect(disabled(ctl({ ready: 3, canForce: false, busy: true }))).toMatchObject({ 'Resolver ronda': true, Forzar: true });
    expect(disabled(ctl({ ready: 1, busy: true }))).toMatchObject({ 'Resolver ronda': true, Forzar: true });
    expect(disabled(undefined)).toMatchObject({ 'Resolver ronda': true, Forzar: true });
    expect(disabled(ctl({ ready: 0, total: 0, canForce: false }))).toMatchObject({ 'Resolver ronda': true });
  });
});

describe('1.0.2 · aviso cuando la ronda no avanza', () => {
  const run = async (r: { advanced: boolean; reason?: string }) => {
    const toast = vi.fn();
    await runAdvance({ advanceRound: async () => r }, false, toast, () => 'red');
    return toast;
  };
  it.each([
    ['sin_acciones', 'Aún no ha llegado ninguna decisión.'],
    ['faltan', 'Faltan jugadores por responder: usa Forzar para resolver sin ellos.'],
    ['ya_en_curso', 'El turno ya se está resolviendo.'],
  ])('«%s» muestra su aviso en castellano', async (reason, text) => {
    expect(advanceNotice({ advanced: false, reason })).toBe(text);
    const toast = await run({ advanced: false, reason });
    expect(toast).toHaveBeenCalledWith(text);
  });
  it('si avanza no avisa y un error de red se avisa', async () => {
    expect(await run({ advanced: true })).not.toHaveBeenCalled();
    const toast = vi.fn();
    await runAdvance({ advanceRound: async () => { throw new Error('x'); } }, true, toast, () => 'sin red');
    expect(toast).toHaveBeenCalledWith('sin red');
  });
  it('hostCommand y el botón del ordenador comparten esa lógica', () => {
    const src = read('src/features/presentation/SessionProjection.tsx');
    expect(src).toContain("runAdvance(cur.backend, cmd === 'force'");
    expect(src).toContain('runAdvance(p.backend, true');
  });
});

describe('1.0.2 · confirmación real del envío del mando anfitrión', () => {
  afterEach(() => vi.useRealTimers());
  const make = () => {
    const events: string[] = [];
    const sent: { reqId: string; text: string }[] = [];
    let n = 0;
    const s = createHostSender({
      send: (reqId, text) => sent.push({ reqId, text }),
      newId: () => `r${++n}`,
      onPending: (t) => events.push(t === null ? 'pending:no' : `pending:${t}`),
      onConfirmed: () => events.push('ok'),
      onTimeout: (t) => events.push(`timeout:${t}`),
    });
    return { s, events, sent };
  };

  it('el host con token válido acepta y devuelve el reqId; con token caducado descarta sin acuse', () => {
    const accepted: (string | undefined)[] = [];
    const h = { command: () => {}, action: (_t: string, reqId?: string) => void accepted.push(reqId) };
    expect(routeHostMessage({ token: TOKEN, kind: 'action', text: 'hola', reqId: 'r1' }, TOKEN, h)).toBe(true);
    expect(routeHostMessage({ token: TOKEN, kind: 'action', text: 'hola', reqId: 'r2' }, 'f'.repeat(32), h)).toBe(false);
    expect(accepted).toEqual(['r1']);
    expect(parseHostMessage({ token: TOKEN, kind: 'action', text: 'x', reqId: 'y'.repeat(65) })).toMatchObject({ kind: 'action' });
    expect((parseHostMessage({ token: TOKEN, kind: 'action', text: 'x', reqId: 'y'.repeat(65) }) as { reqId?: string }).reqId).toBeUndefined();
    expect(parseControl({ ...ctl({}), hostAck: 'r1' })?.hostAck).toBe('r1');
  });

  it('muestra «enviando», y confirma solo con el acuse de ese reqId', () => {
    vi.useFakeTimers();
    const { s, events, sent } = make();
    s.submit('Abro la puerta');
    expect(events).toEqual(['pending:Abro la puerta']);
    s.ack('r0'); // acuse de otro envío
    s.ack(undefined);
    expect(events).toEqual(['pending:Abro la puerta']);
    s.ack(sent[0]!.reqId);
    expect(events).toEqual(['pending:Abro la puerta', 'pending:no', 'ok']);
    vi.advanceTimersByTime(ACK_TIMEOUT_MS * 2);
    expect(events).toHaveLength(3); // el temporizador quedó limpio
  });

  it('a los 3 s sin acuse devuelve el texto y avisa; un acuse tardío ya no confirma', () => {
    vi.useFakeTimers();
    const { s, events, sent } = make();
    s.submit('Salto el muro');
    vi.advanceTimersByTime(ACK_TIMEOUT_MS - 1);
    expect(events).toEqual(['pending:Salto el muro']);
    vi.advanceTimersByTime(1);
    expect(events).toEqual(['pending:Salto el muro', 'pending:no', 'timeout:Salto el muro']);
    s.ack(sent[0]!.reqId);
    expect(events).not.toContain('ok');
    expect(STALE_TOKEN_MESSAGE).toMatch(/QR «Mi mando»/);
  });

  it('un acuse viejo no confirma un reenvío posterior (aunque el host ya hubiera respondido)', () => {
    vi.useFakeTimers();
    const { s, events, sent } = make();
    s.submit('uno');
    s.ack(sent[0]!.reqId);
    s.submit('dos');
    s.ack(sent[0]!.reqId); // reqId del primer envío
    expect(events.filter((e) => e === 'ok')).toHaveLength(1);
    vi.advanceTimersByTime(ACK_TIMEOUT_MS);
    expect(events.at(-1)).toBe('timeout:dos');
  });

  it('dispose limpia el temporizador', () => {
    vi.useFakeTimers();
    const { s, events } = make();
    s.submit('x');
    s.dispose();
    vi.advanceTimersByTime(ACK_TIMEOUT_MS * 2);
    expect(events).toEqual(['pending:x']);
    expect(s.pending).toBe(false);
  });

  it('ControllerView usa el acuse (no hostReady) y limpia al desmontar', () => {
    const src = read('src/features/presentation/ControllerView.tsx');
    expect(src).toContain('sender.current?.ack(st.control?.hostAck)');
    expect(src).toContain('sender.current?.dispose()');
    expect(src).toContain('Enviando al ordenador…');
    expect(src).not.toContain('control?.hostReady');
    expect(read('src/features/presentation/SessionProjection.tsx')).toContain('hostAck');
  });
});

describe('1.0.2 · versión', () => {
  it('1.0.2 queda en el historial y el lock coincide con package.json', () => {
    const version = JSON.parse(read('package.json')).version as string;
    const lock = JSON.parse(read('package-lock.json'));
    expect([lock.version, lock.packages[''].version]).toEqual([version, version]);
    expect(CHANGELOG.some((c) => c.version === '1.0.2')).toBe(true);
  });
});
