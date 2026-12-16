import type { RealtimeChannel } from '@supabase/supabase-js';
import { getSupabase } from '@/services/supabase/client';
import type { CampaignConfig, Character, Clock, Message, RollRecord, WorldEntity } from '@/core/schemas/state';
import type { ChangeEvent, NewMessage, SessionBackend, SessionSnapshot, RoomInfo } from './backend';
import type { ClaimResult } from '@/core/turnLock';
import { log } from '@/core/logger';
import { migrateConfig } from '@/core/models';
import { db } from '@/services/storage/db';
import { characterToRow, packSecret, unpackSecret, toAction, toCharacter, toClock, toEntity, toMessage, toPlayer, toRoll, toRoom } from './remoteMap';

const fail = (e: { message: string } | null, ctx: string) => {
  if (e) throw new Error(`${ctx}: ${e.message}`);
};

const looksOffline = (e: unknown): boolean => (typeof navigator !== 'undefined' && navigator.onLine === false) || /failed to fetch|network|load failed|timeout/i.test((e as Error)?.message ?? '');

export class RemoteBackend implements SessionBackend {
  readonly kind = 'remote' as const;
  private emit: ((e: ChangeEvent) => void) | null = null;
  private onOnline = () => void this.flushOutbox().then(() => this.load()).then((snap) => this.emit?.({ table: 'resync', row: snap })).catch((e: Error) => log.warn('sync', 'Resincronización fallida', e.message));
  private channel: RealtimeChannel | null = null;
  constructor(
    private readonly roomId: string,
    readonly myId: string,
    _myName?: string,
  ) {}

  private get sb() {
    return getSupabase();
  }

  async load(): Promise<SessionSnapshot> {
    const r = this.roomId;
    const q = (t: string) => this.sb.from(t).select('*').eq('room_id', r);
    const [room, players, chars, msgs, clocks, ents, rolls] = await Promise.all([
      this.sb.from('rooms').select('*').eq('id', r).single(),
      q('room_players'),
      q('characters'),
      q('campaign_messages').order('created_at'),
      q('story_clocks'),
      q('world_entities'),
      q('dice_rolls').order('created_at'),
    ]);
    fail(room.error, 'sala');
    fail(msgs.error, 'mensajes');
    const info: RoomInfo = toRoom(room.data);
    const { data: secrets } = await this.sb.from('character_secrets').select('*');
    const secretOf = new Map((secrets ?? []).map((s) => [s.character_id as string, s.secret as string]));
    const rd = await this.sb.from('round_actions').select('*').eq('room_id', r).eq('round_no', info.roundNo);
    const cfg = migrateConfig(room.data.config as CampaignConfig).value; // migración en memoria (el anfitrión la persiste al guardar)
    return {
      campaignId: r,
      config: cfg,
      mode: info.pace,
      characters: (chars.data ?? []).map((row) => {
        const { secret, hidden } = unpackSecret(secretOf.get(row.id) ?? '');
        return { ...toCharacter(row), ...hidden, secret };
      }),
      messages: (msgs.data ?? []).map(toMessage),
      clocks: (clocks.data ?? []).map(toClock),
      entities: (ents.data ?? []).map(toEntity),
      rolls: (rolls.data ?? []).map(toRoll),
      players: (players.data ?? []).map(toPlayer),
      room: info,
      actions: (rd.data ?? []).map(toAction),
    };
  }

  subscribe(cb: (e: ChangeEvent) => void): () => void {
    this.emit = cb;
    window.addEventListener('online', this.onOnline);
    void this.flushOutbox();
    const f = `room_id=eq.${this.roomId}`;
    const ch = this.sb.channel(`room:${this.roomId}`);
    const on = (table: string, filter: string | undefined, handle: (payload: { eventType: string; new: Record<string, unknown>; old: Record<string, unknown> }) => void) =>
      ch.on('postgres_changes' as never, { event: '*', schema: 'public', table, ...(filter ? { filter } : {}) } as never, handle as never);
    on('campaign_messages', f, (p) => cb({ table: 'messages', row: toMessage(p.new) }));
    on('story_clocks', f, (p) => cb({ table: 'clocks', row: toClock(p.new) }));
    on('world_entities', f, (p) => cb({ table: 'entities', row: toEntity(p.new) }));
    on('characters', f, (p) => p.eventType !== 'DELETE' && cb({ table: 'characters', row: toCharacter(p.new) }));
    on('dice_rolls', f, (p) => cb({ table: 'rolls', row: toRoll(p.new) }));
    on('round_actions', f, (p) => cb({ table: 'actions', row: toAction(p.new) }));
    on('room_players', f, (p) => cb(p.eventType === 'DELETE' ? { table: 'players', row: toPlayer(p.old), deleted: true } : { table: 'players', row: toPlayer(p.new) }));
    on('rooms', `id=eq.${this.roomId}`, (p) => cb({ table: 'room', row: toRoom(p.new) }));
    let connected = false;
    let dropped = false;
    ch.subscribe((status) => {
      log.info('realtime', `canal ${status}`);
      if (status === 'SUBSCRIBED') {
        // Tras una reconexión se pudieron perder eventos: recarga el snapshot completo.
        void this.flushOutbox();
        if (connected && dropped) void this.load().then((snap) => cb({ table: 'resync', row: snap })).catch((e: Error) => log.warn('realtime', 'resync fallido', e.message));
        connected = true;
        dropped = false;
      } else if (connected && (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT')) dropped = true;
    });
    this.channel = ch;
    return () => {
      window.removeEventListener('online', this.onOnline);
      this.emit = null;
      void this.sb.removeChannel(ch);
    };
  }

  /** Reenvía lo escrito sin conexión (cola persistente en IndexedDB) y retira los marcadores provisionales. */
  async flushOutbox(): Promise<void> {
    const rows = await db.outbox.where('campaignId').equals(this.roomId).sortBy('createdAt');
    for (const row of rows) {
      const p = row.payload as { pendingId: string; insert: Record<string, unknown> };
      const { error } = await this.sb.from('campaign_messages').insert(p.insert);
      if (error) {
        if (looksOffline(error)) return;
        log.warn('sync', 'Mensaje descartado de la cola', error.message);
      }
      await db.outbox.delete(row.id);
      this.emit?.({ table: 'drop', id: p.pendingId });
    }
  }

  async postMessage(m: NewMessage): Promise<Message> {
    const insert = {
      id: crypto.randomUUID(),
      room_id: this.roomId, author_id: this.myId, author_name: m.authorName, channel: m.channel, role: m.role, kind: m.kind, text: m.text,
      visibility: m.visibility, recipient_id: m.recipientId, chapter: m.chapter, meta: m.meta ?? null,
    };
    const sent = await this.sb.from('campaign_messages').insert(insert).select().single().then((r) => r, (e: unknown) => ({ data: null, error: e as Error }));
    if (sent.error && looksOffline(sent.error)) {
      // Sin conexión: se guarda en la cola, se muestra como pendiente y se envía al volver la red.
      const pending: Message = { ...(m as Omit<Message, 'id' | 'createdAt' | 'meta'>), meta: m.meta ?? null, id: `pending:${insert.id}`, createdAt: Date.now(), authorId: this.myId };
      await db.outbox.put({ id: insert.id, campaignId: this.roomId, payload: { pendingId: pending.id, insert }, createdAt: pending.createdAt });
      this.emit?.({ table: 'messages', row: pending });
      return pending;
    }
    fail(sent.error, 'enviar mensaje');
    return toMessage(sent.data as Record<string, unknown>);
  }

  async saveClock(c: Clock) {
    const { error } = await this.sb.from('story_clocks').upsert({ ...c, room_id: this.roomId });
    fail(error, 'reloj');
  }
  async saveEntity(e: WorldEntity) {
    const { error } = await this.sb.from('world_entities').upsert({ ...e, room_id: this.roomId });
    fail(error, 'lorebook');
  }
  async saveCharacter(c: Character) {
    const row = characterToRow(c, this.roomId);
    // Personajes ajenos (actualizados por el titular del lock): solo UPDATE, el INSERT exigiría ser dueño.
    const { error } = c.ownerId === this.myId ? await this.sb.from('characters').upsert(row) : await this.sb.from('characters').update({ data: row.data, updated_at: row.updated_at }).eq('id', c.id);
    fail(error, 'personaje');
    if (c.ownerId === this.myId) {
      const { error: e2 } = await this.sb.from('character_secrets').upsert({ character_id: c.id, owner_id: this.myId, secret: packSecret(c) });
      fail(e2, 'secreto');
    }
  }
  async recordRoll(r: RollRecord) {
    const { id, campaignId: _c, playerId: _p, createdAt: _t, ...data } = r;
    const { error } = await this.sb.from('dice_rolls').insert({ id, room_id: this.roomId, user_id: this.myId, data });
    fail(error, 'tirada');
  }
  async saveConfig(cfg: CampaignConfig) {
    // Solo el anfitrión puede (RLS rooms_upd); para el resto es un no-op silencioso: no debe romper el turno.
    const { error } = await this.sb.from('rooms').update({ config: cfg }).eq('id', this.roomId);
    if (error) log.warn('session', 'saveConfig rechazado', error.message);
  }
  async requestTurn() {
    const { error } = await this.sb.rpc('request_ai_turn', { p_room: this.roomId });
    fail(error, 'request_ai_turn');
  }

  lock = {
    claim: async (ttl: number): Promise<ClaimResult> => {
      const { data, error } = await this.sb.rpc('claim_ai_turn', { p_room: this.roomId, p_ttl: ttl });
      if (error) {
        log.error('turnlock', 'claim_ai_turn falló', error.message);
        return { granted: false, seq: -1, reason: 'error' };
      }
      return data as ClaimResult;
    },
    release: async (success: boolean, err?: string, endChapter?: boolean) => {
      const { error } = await this.sb.rpc('release_ai_turn', { p_room: this.roomId, p_success: success, p_error: err ?? null, p_end_chapter: endChapter === true });
      fail(error, 'release_ai_turn');
    },
  };

  async submitAction(text: string, name: string) {
    const { data: room } = await this.sb.from('rooms').select('round_no').eq('id', this.roomId).single();
    const { error } = await this.sb
      .from('round_actions')
      .upsert({ room_id: this.roomId, round_no: room?.round_no ?? 1, user_id: this.myId, author_name: name, text, ready: true }, { onConflict: 'room_id,round_no,user_id' });
    fail(error, 'acción de ronda');
  }
  async advanceRound(force: boolean) {
    const { data, error } = await this.sb.rpc('advance_async_round', { p_room: this.roomId, p_force: force });
    fail(error, 'advance_async_round');
    return data as { advanced: boolean; missing?: number; reason?: string };
  }
  async announceKey(hasKey: boolean) {
    await this.sb.from('room_players').update({ has_key: hasKey }).eq('room_id', this.roomId).eq('user_id', this.myId);
  }
  async setTyping() {
    await this.sb.from('room_players').update({ typing_until: new Date(Date.now() + 4000).toISOString() }).eq('room_id', this.roomId).eq('user_id', this.myId);
  }
  close() {
    if (this.channel) void this.sb.removeChannel(this.channel);
    this.channel = null;
  }
}

export async function createRoom(name: string, pace: 'directo' | 'asincrono', config: CampaignConfig, nickname: string) {
  const { data, error } = await getSupabase().rpc('create_room', { p_name: name, p_pace: pace, p_config: config, p_nickname: nickname });
  fail(error, 'crear sala');
  return toRoom(data);
}
export async function joinRoom(code: string, nickname: string, spectator: boolean) {
  const { data, error } = await getSupabase().rpc('join_room', { p_code: code, p_nickname: nickname, p_spectator: spectator });
  fail(error, 'unirse');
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
