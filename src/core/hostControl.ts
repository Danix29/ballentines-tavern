/** Mando del anfitrión: token de sesión, comandos de mesa y asientos. Todo puro y sin red. */
import type { PlayerInfo } from '@/features/session/backend';

export type HostCommand = 'resolve' | 'force' | 'retry' | 'narrator';
const COMMANDS: readonly HostCommand[] = ['resolve', 'force', 'retry', 'narrator'];
const TOKEN = /^[a-f0-9]{32}$/;

export type HostMessage = { token: string; kind: 'cmd'; cmd: HostCommand } | { token: string; kind: 'action'; text: string };

/** Estado de mesa que el anfitrión difunde a su mando. */
export interface ControlState {
  ready: number;
  total: number;
  hostReady: boolean;
  failed: boolean;
  busy: boolean;
  speaking: boolean;
  canForce: boolean;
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
  if (r.kind === 'action' && typeof r.text === 'string' && r.text.trim().length > 0 && r.text.length <= 1000) return { token: r.token, kind: 'action', text: r.text.trim() };
  return null;
}

export interface HostHandlers {
  command: (cmd: HostCommand) => void;
  action: (text: string) => void;
}

/** Entrega el mensaje solo si trae el token del anfitrión; en cualquier otro caso lo descarta sin responder. */
export function routeHostMessage(raw: unknown, expected: string | null | undefined, h: HostHandlers): boolean {
  const m = parseHostMessage(raw);
  if (!m || !authorize(expected, m.token)) return false;
  if (m.kind === 'cmd') h.command(m.cmd);
  else h.action(m.text);
  return true;
}

export function parseControl(v: unknown): ControlState | null {
  if (typeof v !== 'object' || v === null) return null;
  const c = v as Record<string, unknown>;
  const num = (x: unknown) => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= 999;
  const flag = (x: unknown) => typeof x === 'boolean';
  if (!num(c.ready) || !num(c.total) || !flag(c.hostReady) || !flag(c.failed) || !flag(c.busy) || !flag(c.speaking) || !flag(c.canForce)) return null;
  return { ready: c.ready as number, total: c.total as number, hostReady: c.hostReady as boolean, failed: c.failed as boolean, busy: c.busy as boolean, speaking: c.speaking as boolean, canForce: c.canForce as boolean };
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
