import Dexie, { type EntityTable } from 'dexie';
import type { CampaignConfig, Character, Clock, Message, RollRecord, WorldEntity } from '@/core/schemas/state';
import type { StoryRow, StoryRun } from '@/core/schemas/story';

export interface CampaignRow {
  id: string;
  config: CampaignConfig;
  mode: 'solo' | 'passplay';
  playerIds: string[];
  updatedAt: number;
  archived?: boolean;
  /** Rama "What If": id de la campaña de la que nace. */
  branchOf?: string;
  ended?: boolean;
}
type Scoped<T> = T & { campaignId: string };
export interface JournalEntry { id: string; campaignId: string; characterId: string; characterName: string; chapter: number; text: string; createdAt: number }
export interface BoardNode { id: string; kind: 'pista' | 'sospechoso' | 'lugar'; label: string; x: number; y: number }
export interface BoardRow { campaignId: string; nodes: BoardNode[]; links: [string, string][] }
export interface MapRow { campaignId: string; positions: Record<string, { x: number; y: number }>; links: [string, string][]; current?: string }
export interface HofRow { id: string; campaignId: string; title: string; epilogue: string; endedAt: number; chapters: number; characters: string[] }
export interface OutboxRow { id: string; campaignId: string; payload: unknown; createdAt: number }

export interface TtsRow { key: string; blob: Blob; bytes: number; updatedAt: number }

/** Copia automática guardada en el propio dispositivo. */
export interface SnapshotRow { id: string; createdAt: number; bytes: number; text: string }

export interface ImageRow {
  key: string;
  blob: string; // data URL comprimido
  bytes: number;
  createdAt: number;
}

class TavernDB extends Dexie {
  campaigns!: EntityTable<CampaignRow, 'id'>;
  characters!: EntityTable<Scoped<Character>, 'id'>;
  messages!: EntityTable<Message, 'id'>;
  clocks!: EntityTable<Scoped<Clock>, 'id'>;
  entities!: EntityTable<Scoped<WorldEntity>, 'id'>;
  rolls!: EntityTable<RollRecord, 'id'>;
  images!: EntityTable<ImageRow, 'key'>;
  myCharacters!: EntityTable<Character, 'id'>;
  journal!: EntityTable<JournalEntry, 'id'>;
  boards!: EntityTable<BoardRow, 'campaignId'>;
  maps!: EntityTable<MapRow, 'campaignId'>;
  hof!: EntityTable<HofRow, 'id'>;
  outbox!: EntityTable<OutboxRow, 'id'>;
  stories!: EntityTable<StoryRow, 'id'>;
  storyRuns!: EntityTable<StoryRun, 'id'>;
  ttsCache!: EntityTable<TtsRow, 'key'>;
  snapshots!: EntityTable<SnapshotRow, 'id'>;

  constructor() {
    super('ballentines-tavern');
    this.version(1).stores({
      campaigns: 'id, updatedAt',
      characters: 'id, campaignId',
      messages: 'id, campaignId, createdAt',
      clocks: 'id, campaignId',
      entities: 'id, campaignId',
      rolls: 'id, campaignId, createdAt',
      images: 'key, createdAt',
      myCharacters: 'id',
    });
    this.version(2).stores({
      journal: 'id, campaignId, chapter',
      boards: 'campaignId',
      maps: 'campaignId',
      hof: 'id, campaignId',
      outbox: 'id, campaignId, createdAt',
    });
    // v3: Historias (solo añade tablas).
    this.version(3).stores({
      stories: '&id, source, downloadedAt',
      storyRuns: '&id, storyId, updatedAt',
    });
    // v4: caché de audio narrado (no entra en las copias de seguridad).
    this.version(4).stores({ ttsCache: '&key, updatedAt' });
    // v5: copias automáticas.
    this.version(5).stores({ snapshots: '&id, createdAt' });
    // v6: contar escenas y sumar tamaños sin leer mensajes, imágenes ni audios (solo añade índices).
    this.version(6).stores({
      messages: 'id, campaignId, createdAt, [campaignId+role+visibility]',
      images: 'key, createdAt, [createdAt+bytes]',
      ttsCache: '&key, updatedAt, [updatedAt+bytes]',
      snapshots: '&id, createdAt, [createdAt+bytes]',
    });
  }
}

export const db = new TavernDB();
export type { Scoped };
