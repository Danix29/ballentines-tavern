/** Estado de mesa compartido entre móviles: viaja en `campaign_messages.meta`, sin tocar el SQL. */
import type { MessageMeta } from './schemas/state';

interface Row { createdAt: number; authorName: string; meta?: MessageMeta | null }

export function latestShared<T>(messages: readonly Row[], key: string): { data: T; at: number; by: string } | null {
  let best: Row | null = null;
  for (const m of messages) if (m.meta?.shared?.key === key && (!best || m.createdAt >= best.createdAt)) best = m;
  return best ? { data: best.meta!.shared!.data as T, at: best.createdAt, by: best.authorName } : null;
}

/** Mensajes que transportan datos y no se leen en la conversación. */
export const isPlumbing = (m: { meta?: MessageMeta | null }): boolean => !!(m.meta?.vote || m.meta?.shared || m.meta?.react || m.meta?.sfx);

export const REACTIONS = ['Bravo', 'Qué risa', 'Qué tensión', 'No me lo creo'] as const;

/** Recuento por mensaje; cada persona cuenta una vez por reacción. */
export function countReactions(messages: readonly { authorId: string; meta?: MessageMeta | null }[]): Map<string, Record<string, number>> {
  const seen = new Set<string>();
  const out = new Map<string, Record<string, number>>();
  for (const m of messages) {
    const r = m.meta?.react;
    if (!r || seen.has(`${m.authorId}|${r.to}|${r.label}`)) continue;
    seen.add(`${m.authorId}|${r.to}|${r.label}`);
    const row = out.get(r.to) ?? {};
    row[r.label] = (row[r.label] ?? 0) + 1;
    out.set(r.to, row);
  }
  return out;
}

export const MAX_CHAT_IMAGE = 90_000;
export const isInlineImage = (src: string): boolean => src.length <= MAX_CHAT_IMAGE && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(src);

interface Acted { role: string; channel: string; visibility: string; kind: string; authorId: string | null; createdAt: number }
/** Jugadores activos que aún no han escrito nada en la escena desde la última narración pública. */
export function yetToAct<P extends { id: string; role: string }>(players: readonly P[], messages: readonly Acted[]): P[] {
  const last = messages.reduce((t, m) => (m.role === 'narrator' && m.visibility === 'public' && m.kind === 'msg' ? Math.max(t, m.createdAt) : t), 0);
  const acted = new Set(messages.filter((m) => m.createdAt > last && m.channel === 'ic' && m.role === 'player').map((m) => m.authorId));
  return players.filter((p) => p.role !== 'spectator' && !acted.has(p.id));
}
