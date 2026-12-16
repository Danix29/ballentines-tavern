import type { RealtimeChannel } from '@supabase/supabase-js';
import { getSupabase } from '@/services/supabase/client';
import type { CampaignConfig, Character, Clock, Message, RollRecord, WorldEntity } from '@/core/schemas/state';
import type { ChangeEvent, NewMessage, SessionBackend, SessionSnapshot, RoomInfo } from './backend';
import type { ClaimResult } from '@/core/turnLock';
import { log } from '@/core/logger';
import { migrateConfig } from '@/core/models';
import { db } from '@/services/storage/db';
import { App } from '@capacitor/app';
import { paceFor, type Rhythm } from '@/core/hybrid';
import { characterToRow, packSecret, unpackSecret, toAction, toCharacter, toClock, toEntity, toMessage, toPlayer, toRoll, toRoom } from './remoteMap';

/** Mensajes de sala en castellano: nunca errores técnicos de PostgreSQL en la interfaz. */
export function roomError(raw: string): string {
  if (/sala no encontrada/i.test(raw)) return 'No existe ninguna sala activa con ese código.';
  if (/no autenticado|jwt|not authenticated/i.test(raw)) return 'Tu sesión ha caducado. Vuelve a entrar e inténtalo de nuevo.';
  if (/failed to fetch|network|timeout/i.test(raw)) return 'Sin conexión con el servidor de mesas. Revisa tu red.';
  if (/permission|sin permiso|row-level security|rls/i.test(raw)) return 'No tienes permiso para hacer eso en esta sala.';
  return 'No se pudo completar la operación de la sala. Inténtalo de nuevo en un momento.';
}

const fail = (e: { message: string } | null, ctx: string) => {
  if (e) throw new Error(`${ctx}: ${e.message}`);
};

const looksOffline = (e: unknown): boolean => (typeof navigator !== 'undefined' && navigator.onLine === false) || /failed to fetch|network|load failed|timeout/i.test((e as Error)?.message ?? '');

export class RemoteBackend implements SessionBackend {
  readonly kind = 'remote' as const;
  private emit: ((e: ChangeEvent) => void) | null = null;
  private onOnline = () => void this.resume();
  private channel: RealtimeChannel | null = null;
  constructor(
    private readonly roomId: string,
    readonly myId: string,
    private readonly myName = '',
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
      online: [],
    };
  }

  // --- Realtime: una única suscripción activa, reconexión con backoff y resincronización al volver a primer plano ---
  private closed = true;
  private attempt = 0;
  private retry: ReturnType<typeof setTimeout> | undefined;
  private connected = false;
  private dropped = false;
  private appHandle: { remove: () => void } | null = null;
  private onVisible = () => {
    if (this.closed || (typeof document !== 'undefined' && document.visibilityState === 'hidden')) return;
    void this.resume();
  };

  /** Número de canales abiertos por esta instancia (0 o 1): lo comprueban los tests de idempotencia. */
  get activeChannels(): number {
    return this.channel ? 1 : 0;
  }

  subscribe(cb: (e: ChangeEvent) => void): () => void {
    this.teardown(); // idempotente: nunca dos suscripciones a la vez (StrictMode, remontajes)
    this.emit = cb;
    this.closed = false;
    this.attempt = 0;
    this.connected = false;
    this.dropped = false;
    window.addEventListener('online', this.onOnline);
    document.addEventListener('visibilitychange', this.onVisible);
    void App.addListener('appStateChange', (st) => st.isActive && this.onVisible())
      .then((h) => {
        if (this.closed) void h.remove();
        else this.appHandle = h;
      })
      .catch(() => undefined);
    void this.flushOutbox();
    this.openChannel();
    return () => this.teardown();
  }

  private teardown(): void {
    const had = !this.closed || this.channel !== null;
    this.closed = true;
    clearTimeout(this.retry);
    window.removeEventListener('online', this.onOnline);
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.onVisible);
    this.appHandle?.remove();
    this.appHandle = null;
    const ch = this.channel;
    this.channel = null; // los estados que lleguen de este canal (CLOSED incluido) se ignoran por obsoletos
    if (ch) void this.sb.removeChannel(ch);
    if (had) this.emit = null;
  }

  private openChannel(): void {
    const stale = this.channel;
    this.channel = null;
    if (stale) void this.sb.removeChannel(stale); // se limpia el anterior antes de crear otro
    const cb = (e: ChangeEvent) => this.emit?.(e);
    const f = `room_id=eq.${this.roomId}`;
    const ch = this.sb.channel(`room:${this.roomId}`, { config: { presence: { key: this.myId } } });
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
    ch.on('presence' as never, { event: 'sync' } as never, (() => cb({ table: 'presence', ids: Object.keys(ch.presenceState()) })) as never);
    this.channel = ch;
    ch.subscribe((status) => {
      if (this.channel !== ch) return; // canal obsoleto: sin logs ni reacciones (evita el doble CLOSED)
      log.info('realtime', `canal ${status}`);
      if (status === 'SUBSCRIBED') {
        this.attempt = 0;
        void ch.track({ nickname: this.myName });
        void this.flushOutbox();
        if (this.connected && this.dropped) void this.silentRefetch();
        this.connected = true;
        this.dropped = false;
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        this.dropped = true;
        this.scheduleReconnect();
      }
    });
  }

  /** Backoff ligero (1, 2, 4, 8, 15 s) sin crear canales duplicados. */
  private scheduleReconnect(): void {
    if (this.closed || this.retry) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return; // esperará al evento 'online'
    const delay = Math.min(15_000, 1000 * 2 ** this.attempt++);
    this.retry = setTimeout(() => {
      this.retry = undefined;
      if (!this.closed) this.openChannel();
    }, delay);
  }

  /** Al volver a primer plano: reconecta si el canal no está unido y recarga el estado sin ruido. */
  private async resume(): Promise<void> {
    const state = (this.channel as unknown as { state?: string } | null)?.state;
    if (!this.channel || (state && state !== 'joined')) {
      this.dropped = true;
      clearTimeout(this.retry);
      this.retry = undefined;
      this.openChannel();
    } else void this.channel.track({ nickname: this.myName }); // restaura Presence tras segundo plano
    await this.silentRefetch();
  }

  private async silentRefetch(): Promise<void> {
    try {
      await this.flushOutbox();
      this.emit?.({ table: 'resync', row: await this.load() });
    } catch (e) {
      log.warn('realtime', 'resync fallido', (e as Error).message);
    }
  }

  async setRhythm(r: Rhythm): Promise<void> {
    const { data, error } = await this.sb.from('rooms').select('config').eq('id', this.roomId).single();
    if (error) throw new Error(roomError(error.message));
    const { error: e2 } = await this.sb.from('rooms').update({ pace: paceFor(r), config: { ...(data?.config as object), rhythm: r } }).eq('id', this.roomId);
    if (e2) throw new Error(roomError(e2.message));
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
    this.teardown();
  }
}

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
