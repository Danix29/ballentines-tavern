/** Mando del anfitrión: token de sesión, comandos de mesa y asientos. Todo puro y sin red. */
import type { PlayerInfo } from '@/features/session/backend';

export type HostCommand = 'resolve' | 'force' | 'retry' | 'narrator';
const COMMANDS: readonly HostCommand[] = ['resolve', 'force', 'retry', 'narrator'];
const TOKEN = /^[a-f0-9]{32}$/;

export type HostMessage = { token: string; kind: 'cmd'; cmd: HostCommand } | { token: string; kind: 'action'; text: string; reqId?: string };

/** Estado de mesa que el anfitrión difunde a su mando. */
export interface ControlState {
  ready: number;
  total: number;
  hostReady: boolean;
  failed: boolean;
  busy: boolean;
  speaking: boolean;
  canForce: boolean;
  /** Último `reqId` de acción que el host aceptó con token válido (confirmación real del envío). */
  hostAck?: string;
}

/** 128 bits aleatorios en hexadecimal; se genera en el equipo anfitrión y solo viaja en el enlace «Mi mando». */
export function makeHostToken(fill: (a: Uint8Array<ArrayBuffer>) => void = (a) => void crypto.getRandomValues(a)): string {
  const bytes = new Uint8Array(new ArrayBuffer(16));
  fill(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Comparación sin salida temprana; sin token esperado nunca autoriza. */
export function authorize(expected: string | null | undefined, given: unknown): boolean {
  if (!expected || !TOKEN.test(expected) || typeof given !== 'string' || given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

/** El canal es público: lo que llega se valida antes de mirarlo. null = descartado. */
export function parseHostMessage(raw: unknown): HostMessage | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.token !== 'string' || !TOKEN.test(r.token)) return null;
  if (r.kind === 'cmd' && COMMANDS.includes(r.cmd as HostCommand)) return { token: r.token, kind: 'cmd', cmd: r.cmd as HostCommand };
  if (r.kind === 'action' && typeof r.text === 'string' && r.text.trim().length > 0 && r.text.length <= 1000) {
    const reqId = typeof r.reqId === 'string' && r.reqId.length > 0 && r.reqId.length <= 64 ? r.reqId : undefined;
    return { token: r.token, kind: 'action', text: r.text.trim(), ...(reqId ? { reqId } : {}) };
  }
  return null;
}

export interface HostHandlers {
  command: (cmd: HostCommand) => void;
  action: (text: string, reqId?: string) => void;
}

/** Entrega el mensaje solo si trae el token del anfitrión; en cualquier otro caso lo descarta sin responder. */
export function routeHostMessage(raw: unknown, expected: string | null | undefined, h: HostHandlers): boolean {
  const m = parseHostMessage(raw);
  if (!m || !authorize(expected, m.token)) return false;
  if (m.kind === 'cmd') h.command(m.cmd);
  else h.action(m.text, m.reqId);
  return true;
}

export function parseControl(v: unknown): ControlState | null {
  if (typeof v !== 'object' || v === null) return null;
  const c = v as Record<string, unknown>;
  const num = (x: unknown) => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= 999;
  const flag = (x: unknown) => typeof x === 'boolean';
  if (!num(c.ready) || !num(c.total) || !flag(c.hostReady) || !flag(c.failed) || !flag(c.busy) || !flag(c.speaking) || !flag(c.canForce)) return null;
  const hostAck = typeof c.hostAck === 'string' && c.hostAck.length > 0 && c.hostAck.length <= 64 ? c.hostAck : undefined;
  return { ...(hostAck ? { hostAck } : {}), ready: c.ready as number, total: c.total as number, hostReady: c.hostReady as boolean, failed: c.failed as boolean, busy: c.busy as boolean, speaking: c.speaking as boolean, canForce: c.canForce as boolean };
}

/** Un asiento por usuario: una reconexión (mismo id) recupera su plaza en lugar de sumar otra. */
export function uniqueSeats<T extends Pick<PlayerInfo, 'id'>>(players: T[]): T[] {
  const seen = new Map<string, T>();
  for (const p of players) seen.set(p.id, p);
  return [...seen.values()];
}

/** Estado de la ronda sin duplicar al anfitrión: él cuenta una sola vez, esté en el ordenador o en el móvil. */
export function roundCounts(players: Pick<PlayerInfo, 'id' | 'role'>[], readyIds: Iterable<string>): { ready: number; total: number } {
  const active = uniqueSeats(players).filter((p) => p.role !== 'spectator');
  const ready = new Set(readyIds);
  return { ready: active.filter((p) => ready.has(p.id)).length, total: active.length };
}

export interface TurnView { busy: boolean; error: string | null; awaiting: boolean; allFailed: boolean; waiting: boolean }
/** Exclusión mutua: con un fallo visible nunca se muestra «El Director está escribiendo…». */
export function turnIndicator(v: TurnView): 'writing' | 'error' | 'none' {
  if (v.error || v.allFailed) return 'error';
  if (v.waiting) return 'none';
  return v.busy || v.awaiting ? 'writing' : 'none';
}

/** Aviso en castellano cuando `advanceRound` no avanza (mismo texto desde el ordenador y desde el mando). */
export function advanceNotice(r: { advanced: boolean; reason?: string }): string | null {
  if (r.advanced) return null;
  if (r.reason === 'sin_acciones') return 'Aún no ha llegado ninguna decisión.';
  if (r.reason === 'faltan') return 'Faltan jugadores por responder: usa Forzar para resolver sin ellos.';
  return 'El turno ya se está resolviendo.';
}

export interface Advancer { advanceRound(force: boolean): Promise<{ advanced: boolean; reason?: string }> }
/** Resuelve la ronda y avisa si no avanzó; los errores de red también se avisan. */
export async function runAdvance(backend: Advancer, force: boolean, toast: (m: string) => void, onError: (e: unknown) => string): Promise<void> {
  try {
    const notice = advanceNotice(await backend.advanceRound(force));
    if (notice) toast(notice);
  } catch (e) {
    toast(onError(e));
  }
}

/** Habilitación de los botones del control de mesa. */
export const canResolve = (c?: ControlState): boolean => Boolean(c && c.total > 0 && c.ready >= c.total && !c.busy);
export const canForceNow = (c?: ControlState): boolean => Boolean(c && c.ready > 0 && c.canForce && !c.busy);
