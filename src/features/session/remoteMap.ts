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

/** El secreto NO viaja en `data`: va a character_secrets (RLS solo dueño). */
export function characterToRow(c: Character, roomId: string) {
  const { secret: _secret, ...pub } = c;
  return { id: c.id, room_id: roomId, owner_id: c.ownerId, data: pub, updated_at: new Date().toISOString() };
}
