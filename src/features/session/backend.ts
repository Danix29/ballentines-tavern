import type { Rhythm } from '@/core/hybrid';
import type { CampaignConfig, Character, Clock, Message, RollRecord, WorldEntity } from '@/core/schemas/state';
import type { TurnLockApi } from '@/core/turnLock';

export interface PlayerInfo {
  id: string;
  nickname: string;
  role: 'host' | 'player' | 'spectator';
  hasKey: boolean;
  typingUntil: number;
}
export interface RoomInfo {
  id: string;
  code: string;
  name: string;
  pace: 'directo' | 'asincrono';
  hostId: string;
  turnState: 'idle' | 'awaiting_ai';
  turnSeq: number;
  roundNo: number;
  lockHolder: string | null;
  lockExpires: number;
  failedPlayers: string[];
  lastError: string | null;
  config: CampaignConfig | null;
}
export interface RoundAction {
  userId: string;
  roundNo: number;
  name: string;
  text: string;
  ready: boolean;
}

export interface SessionSnapshot {
  campaignId: string;
  config: CampaignConfig;
  mode: 'solo' | 'passplay' | 'directo' | 'asincrono';
  characters: Character[];
  messages: Message[];
  clocks: Clock[];
  entities: WorldEntity[];
  rolls: RollRecord[];
  players: PlayerInfo[];
  room: RoomInfo | null;
  actions: RoundAction[];
  /** Ids de jugadores conectados ahora (Presence de Realtime); vacío en partidas locales. */
  online: string[];
}

export type ChangeEvent =
  | { table: 'messages'; row: Message; deleted?: boolean; edited?: boolean }
  | { table: 'clocks'; row: Clock }
  | { table: 'entities'; row: WorldEntity }
  | { table: 'characters'; row: Character }
  | { table: 'rolls'; row: RollRecord }
  | { table: 'room'; row: RoomInfo }
  | { table: 'players'; row: PlayerInfo; deleted?: boolean }
  | { table: 'actions'; row: RoundAction }
  | { table: 'config'; row: CampaignConfig }
  | { table: 'drop'; id: string }
  | { table: 'presence'; ids: string[] }
  | { table: 'resync'; row: SessionSnapshot };

export type NewMessage = Omit<Message, 'id' | 'createdAt' | 'meta'> & { meta?: Message['meta'] };

/** Abstracción común: la UI no sabe si la partida es local (Dexie) o remota (Supabase). */
export interface SessionBackend {
  readonly kind: 'local' | 'remote';
  readonly myId: string;
  load(): Promise<SessionSnapshot>;
  subscribe(cb: (e: ChangeEvent) => void): () => void;
  postMessage(m: NewMessage): Promise<Message>;
  /** Borra un mensaje propio (revertir un mensaje cuyo turno falló). Solo partidas locales. */
  deleteMessage?(id: string): Promise<void>;
  /** Corrige el texto de un mensaje (resúmenes de la memoria). Solo partidas locales. */
  editMessage?(m: Message): Promise<void>;
  /** Anfitrión: cambia el ritmo de la mesa en caliente (config.rhythm + rooms.pace). */
  setRhythm?(r: Rhythm): Promise<void>;
  saveClock(c: Clock): Promise<void>;
  saveEntity(e: WorldEntity): Promise<void>;
  saveCharacter(c: Character): Promise<void>;
  recordRoll(r: RollRecord): Promise<void>;
  saveConfig(cfg: CampaignConfig): Promise<void>;
  /** Marca la sala como "esperando a la IA" (remoto). En local es un no-op. */
  requestTurn(): Promise<void>;
  lock: TurnLockApi;
  submitAction(text: string, name: string): Promise<void>;
  advanceRound(force: boolean): Promise<{ advanced: boolean; missing?: number; reason?: string }>;
  announceKey(hasKey: boolean): Promise<void>;
  setTyping(): Promise<void>;
  close(): void;
}
