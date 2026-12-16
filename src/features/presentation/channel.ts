import { log } from '@/core/logger';
import { getSupabase } from '@/services/supabase/client';

/** Canal efímero `presentation:<código>`: la pantalla grande difunde la escena y los móviles votan. */
export interface ProjectedState {
  kind: 'ia' | 'historia';
  title: string;
  excerpt: string;
  /** Cambia con cada escena: descarta votos atrasados y reinicia el mando. */
  sceneId: string;
  options: string[];
  characters: string[];
}
export interface Vote { voter: string; index: number; sceneId: string }

const HOST = 'host';
const open = (code: string, key: string) => getSupabase().channel(`presentation:${code}`, { config: { presence: { key } } });

export function hostProjection(code: string, onVote: (v: Vote) => void, onPeers: (n: number) => void) {
  let state: ProjectedState | null = null;
  const ch = open(code, HOST);
  const send = () => void (state && ch.send({ type: 'broadcast', event: 'state', payload: state }));
  ch.on('broadcast', { event: 'hello' }, send)
    .on('broadcast', { event: 'vote' }, ({ payload }) => {
      const v = payload as Partial<Vote>;
      if (typeof v.voter === 'string' && typeof v.index === 'number' && typeof v.sceneId === 'string') onVote(v as Vote);
    })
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
      state = next;
      send();
    },
    close: () => void getSupabase().removeChannel(ch),
  };
}

export function joinProjection(code: string, voter: string, onState: (s: ProjectedState) => void) {
  const ch = open(code, voter);
  ch.on('broadcast', { event: 'state' }, ({ payload }) => onState(payload as ProjectedState)).subscribe((status) => {
    if (status === 'SUBSCRIBED') {
      void ch.track({});
      void ch.send({ type: 'broadcast', event: 'hello', payload: {} });
    }
  });
  return {
    vote: (index: number, sceneId: string) => void ch.send({ type: 'broadcast', event: 'vote', payload: { voter, index, sceneId } satisfies Vote }),
    close: () => void getSupabase().removeChannel(ch),
  };
}
