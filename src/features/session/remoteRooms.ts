import { getSupabase } from '@/services/supabase/client';
import type { CampaignConfig } from '@/core/schemas/state';
import { toRoom } from './remoteMap';

/** Mensajes de sala en castellano: nunca errores técnicos de PostgreSQL en la interfaz. */
export function roomError(raw: string): string {
  if (/sala no encontrada/i.test(raw)) return 'No existe ninguna sala activa con ese código.';
  if (/no autenticado|jwt|not authenticated/i.test(raw)) return 'Tu sesión ha caducado. Vuelve a entrar e inténtalo de nuevo.';
  if (/failed to fetch|network|timeout/i.test(raw)) return 'Sin conexión con el servidor de mesas. Revisa tu red.';
  if (/permission|sin permiso|row-level security|rls/i.test(raw)) return 'No tienes permiso para hacer eso en esta sala.';
  return 'No se pudo completar la operación de la sala. Inténtalo de nuevo en un momento.';
}

export const fail = (e: { message: string } | null, ctx: string) => {
  if (e) throw new Error(`${ctx}: ${e.message}`);
};

export async function createRoom(name: string, pace: 'directo' | 'asincrono', config: CampaignConfig, nickname: string) {
  const { data, error } = await getSupabase().rpc('create_room', { p_name: name, p_pace: pace, p_config: config, p_nickname: nickname });
  if (error) throw new Error(roomError(error.message));
  return toRoom(data);
}
export async function joinRoom(code: string, nickname: string, spectator: boolean) {
  const { data, error } = await getSupabase().rpc('join_room', { p_code: code, p_nickname: nickname, p_spectator: spectator });
  if (error) throw new Error(roomError(error.message));
  return toRoom(data);
}
export interface RoomSummary { id: string; code: string; name: string; pace: 'directo' | 'asincrono'; turnState: string; roundNo: number; players: number; answered: number }

/** Mesas del usuario con su estado: ritmo, turno del Director y cuántos han respondido en la ronda asíncrona. */
export async function myRooms(): Promise<RoomSummary[]> {
  const sb = getSupabase();
  const { data, error } = await sb.from('rooms').select('id, code, name, pace, status, turn_state, round_no, updated_at').eq('status', 'activa').order('updated_at', { ascending: false });
  fail(error, 'salas');
  return Promise.all(
    (data ?? []).map(async (r) => {
      const [p, a] = await Promise.all([
        sb.from('room_players').select('user_id', { count: 'exact', head: true }).eq('room_id', r.id).neq('role', 'spectator'),
        r.pace === 'asincrono' ? sb.from('round_actions').select('user_id', { count: 'exact', head: true }).eq('room_id', r.id).eq('round_no', r.round_no) : Promise.resolve({ count: 0 }),
      ]);
      return { id: r.id, code: r.code, name: r.name, pace: r.pace, turnState: r.turn_state, roundNo: r.round_no, players: p.count ?? 0, answered: a.count ?? 0 };
    }),
  );
}
