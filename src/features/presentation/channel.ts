import { log } from '@/core/logger';
import { getSupabase } from '@/services/supabase/client';
import { parseControl, routeHostMessage, type ControlState, type HostCommand, type HostHandlers } from '@/core/hostControl';

/** Canal efímero `presentation:<código>`: la pantalla grande difunde la escena y los móviles votan. */
export interface ProjectedState {
  kind: 'ia' | 'historia';
  title: string;
  excerpt: string;
  /** Cambia con cada escena: descarta votos atrasados y reinicia el mando. */
  sceneId: string;
  options: string[];
  characters: string[];
  /** Solo para el mando del anfitrión: estado de la ronda y del turno. */
  control?: ControlState;
}
export interface Vote { voter: string; index: number; sceneId: string }

const text = (v: unknown, max: number): string | null => (typeof v === 'string' ? v.slice(0, max) : null);
const list = (v: unknown): string[] | null => (Array.isArray(v) && v.length <= 20 && v.every((x) => typeof x === 'string' && x.length <= 300) ? (v as string[]) : null);

/** El canal es público: nada de lo que llega se pinta sin comprobar su forma. `null` = mensaje descartado. */
export function parseProjectedState(raw: unknown): ProjectedState | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (r.kind !== 'ia' && r.kind !== 'historia') return null;
  const title = text(r.title, 200);
  const excerpt = text(r.excerpt, 1000);
  const sceneId = text(r.sceneId, 120);
  const options = list(r.options);
  const characters = list(r.characters);
  if (title === null || excerpt === null || sceneId === null || !options || !characters) return null;
  const control = r.control === undefined ? undefined : (parseControl(r.control) ?? undefined);
  return { kind: r.kind, title, excerpt, sceneId, options, characters, ...(control ? { control } : {}) };
}

/** Ajusta lo que se envía a los límites que exige el receptor: un texto largo no debe dejar el mando sin escena. */
export const fitState = (s: ProjectedState): ProjectedState => ({ ...s, options: s.options.slice(0, 20).map((o) => o.slice(0, 300)), characters: s.characters.slice(0, 20).map((c) => c.slice(0, 300)) });

const HOST = 'host';
const open = (code: string, key: string) => getSupabase().channel(`presentation:${code}`, { config: { presence: { key } } });

/** `token` y `host` solo los usa la proyección de partida con Director IA (el mando del anfitrión). */
export function hostProjection(code: string, onVote: (v: Vote) => void, onPeers: (n: number) => void, host?: { token: () => string | null; handlers: HostHandlers }) {
  let state: ProjectedState | null = null;
  const ch = open(code, HOST);
  const send = () => void (state && ch.send({ type: 'broadcast', event: 'state', payload: state }));
  ch.on('broadcast', { event: 'hello' }, send)
    .on('broadcast', { event: 'vote' }, ({ payload }) => {
      const v = payload as Partial<Vote>;
      if (typeof v.voter === 'string' && v.voter.trim().length > 0 && v.voter.length <= 64 && typeof v.index === 'number' && typeof v.sceneId === 'string') onVote(v as Vote);
    })
    .on('broadcast', { event: 'hostmsg' }, ({ payload }) => void (host && routeHostMessage(payload, host.token(), host.handlers)))
    .on('presence', { event: 'sync' }, () => onPeers(Object.keys(ch.presenceState()).filter((k) => k !== HOST).length))
    .subscribe((status) => {
      log.info('proyeccion', `canal ${status}`);
      if (status === 'SUBSCRIBED') {
        void ch.track({});
        send();
      }
    });
  return {
    publish(next: ProjectedState) {
      state = fitState(next);
      send();
    },
    close: () => void getSupabase().removeChannel(ch),
  };
}

export function joinProjection(code: string, voter: string, onState: (s: ProjectedState) => void) {
  const ch = open(code, voter);
  ch.on('broadcast', { event: 'state' }, ({ payload }) => {
    const state = parseProjectedState(payload);
    if (state) onState(state);
  }).subscribe((status) => {
    if (status === 'SUBSCRIBED') {
      void ch.track({});
      void ch.send({ type: 'broadcast', event: 'hello', payload: {} });
    }
  });
  return {
    vote: (index: number, sceneId: string) => void ch.send({ type: 'broadcast', event: 'vote', payload: { voter, index, sceneId } satisfies Vote }),
    /** Mando del anfitrión: el token autoriza; el host descarta en silencio lo que no lo trae. */
    command: (token: string, cmd: HostCommand) => void ch.send({ type: 'broadcast', event: 'hostmsg', payload: { token, kind: 'cmd', cmd } }),
    action: (token: string, text: string, reqId?: string) => void ch.send({ type: 'broadcast', event: 'hostmsg', payload: { token, kind: 'action', text, reqId } }),
    close: () => void getSupabase().removeChannel(ch),
  };
}
