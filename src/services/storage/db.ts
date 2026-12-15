import Dexie, { type EntityTable } from 'dexie';
import type { CampaignConfig, Character, Clock, Message, RollRecord, WorldEntity } from '@/core/schemas/state';

export interface CampaignRow {
  id: string;
  config: CampaignConfig;
  mode: 'solo' | 'passplay';
  playerIds: string[];
  updatedAt: number;
  archived?: boolean;
}
type Scoped<T> = T & { campaignId: string };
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
  }
}

export const db = new TavernDB();
export type { Scoped };
