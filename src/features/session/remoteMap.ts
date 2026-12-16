import { migrateConfig } from '@/core/models';
import type { CampaignConfig, Character, Clock, Message, RollRecord, WorldEntity } from '@/core/schemas/state';
import type { PlayerInfo, RoomInfo, RoundAction } from './backend';

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const ts = (v: unknown): number => (v ? new Date(v as string).getTime() : 0);

export const toMessage = (r: Row): Message => ({
  id: r.id,
  campaignId: r.room_id,
  channel: r.channel,
  role: r.role,
  kind: r.kind,
  authorId: r.author_id,
  authorName: r.author_name,
  text: r.text,
  visibility: r.visibility,
  recipientId: r.recipient_id ?? null,
  chapter: r.chapter,
  meta: r.meta ?? null,
  createdAt: ts(r.created_at),
});

export const toClock = (r: Row): Clock => ({ id: r.id, name: r.name, kind: r.kind, segments: r.segments, filled: r.filled });
export const toEntity = (r: Row): WorldEntity => ({ id: r.id, kind: r.kind, name: r.name, summary: r.summary, active: r.active });
export const toCharacter = (r: Row): Character => ({ ...(r.data as Character), id: r.id, ownerId: r.owner_id });
export const toRoll = (r: Row): RollRecord => ({ ...(r.data as RollRecord), id: r.id, campaignId: r.room_id, playerId: r.user_id, createdAt: ts(r.created_at) });
export const toPlayer = (r: Row): PlayerInfo => ({ id: r.user_id, nickname: r.nickname, role: r.role, hasKey: r.has_key, typingUntil: ts(r.typing_until) });
export const toAction = (r: Row): RoundAction => ({ userId: r.user_id, roundNo: r.round_no, name: r.author_name, text: r.text, ready: r.ready });
export const toRoom = (r: Row): RoomInfo => ({
  id: r.id,
  code: r.code,
  name: r.name,
  pace: r.pace,
  hostId: r.host_id,
  turnState: r.turn_state,
  turnSeq: r.turn_seq,
  roundNo: r.round_no,
  lockHolder: r.lock_holder ?? null,
  lockExpires: ts(r.lock_expires),
  failedPlayers: r.failed_players ?? [],
  lastError: r.last_error ?? null,
  config: r.config ? migrateConfig(r.config as CampaignConfig).value : null,
});

type Hidden = Partial<Pick<Character, 'backstory' | 'dilemmas' | 'bonds' | 'compass'>>;
const HIDE_KEYS = ['backstory', 'dilemmas', 'bonds', 'compass'] as const;

/** Vista pública: los campos marcados como privados se vacían (solo el dueño los conserva, en character_secrets). */
export function publicView(c: Character): Character {
  const out = { ...c, secret: '' };
  if (c.privacy?.backstory) out.backstory = '';
  if (c.privacy?.dilemmas) out.dilemmas = [];
  if (c.privacy?.bonds) out.bonds = [];
  if (c.privacy?.compass) out.compass = { x: 0, y: 0 };
  return out;
}

/** Lo que va a character_secrets: el secreto y los campos ocultos (JSON). */
export function packSecret(c: Character): string {
  const hidden: Hidden = {};
  for (const k of HIDE_KEYS) if (c.privacy?.[k]) (hidden as Record<string, unknown>)[k] = c[k];
  return Object.keys(hidden).length ? JSON.stringify({ secret: c.secret, hidden }) : c.secret;
}
export function unpackSecret(raw: string): { secret: string; hidden: Hidden } {
  if (raw.startsWith('{"secret"')) {
    try {
      const j = JSON.parse(raw) as { secret: string; hidden?: Hidden };
      return { secret: j.secret ?? '', hidden: j.hidden ?? {} };
    } catch {
      /* texto plano */
    }
  }
  return { secret: raw, hidden: {} };
}
/** Mantiene los campos ocultos propios cuando llega una fila pública (evento Realtime) de un personaje que ya tenemos completo. */
export function mergeHidden(row: Character, prev?: Character): Character {
  if (!prev) return row;
  const out = { ...row };
  for (const k of HIDE_KEYS) if (row.privacy?.[k] && prev[k] !== undefined) (out as Record<string, unknown>)[k] = prev[k];
  return out;
}

/** El secreto y los campos privados NO viajan en `data`: van a character_secrets (RLS solo dueño). */
export function characterToRow(c: Character, roomId: string) {
  return { id: c.id, room_id: roomId, owner_id: c.ownerId, data: publicView(c), updated_at: new Date().toISOString() };
}
