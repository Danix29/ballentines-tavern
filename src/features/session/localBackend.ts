import { db } from '@/services/storage/db';
import { migrateConfig } from '@/core/models';
import type { CampaignConfig, Character, Clock, Message, RollRecord, WorldEntity } from '@/core/schemas/state';
import type { ChangeEvent, NewMessage, SessionBackend, SessionSnapshot } from './backend';

const strip = <T extends { campaignId: string }>(r: T): Omit<T, 'campaignId'> => {
  const { campaignId: _c, ...rest } = r;
  return rest;
};

/** Backend 100% local (solitario y Pass & Play). Sin lock: siempre se concede. */
export class LocalBackend implements SessionBackend {
  readonly kind = 'local' as const;
  private listeners = new Set<(e: ChangeEvent) => void>();
  constructor(
    private readonly campaignId: string,
    readonly myId: string,
  ) {}

  private emit(e: ChangeEvent) {
    this.listeners.forEach((l) => l(e));
  }

  async load(): Promise<SessionSnapshot> {
    const row = await db.campaigns.get(this.campaignId);
    if (!row) throw new Error('Campaña no encontrada');
    const [characters, messages, clocks, entities, rolls] = await Promise.all([
      db.characters.where('campaignId').equals(this.campaignId).toArray(),
      db.messages.where('campaignId').equals(this.campaignId).sortBy('createdAt'),
      db.clocks.where('campaignId').equals(this.campaignId).toArray(),
      db.entities.where('campaignId').equals(this.campaignId).toArray(),
      db.rolls.where('campaignId').equals(this.campaignId).sortBy('createdAt'),
    ]);
    const mig = migrateConfig(row.config);
    if (mig.changed) await db.campaigns.update(this.campaignId, { config: mig.value });
    return {
      campaignId: this.campaignId,
      config: mig.value,
      mode: row.mode,
      characters: characters.map(strip) as Character[],
      messages,
      clocks: clocks.map(strip) as Clock[],
      entities: entities.map(strip) as WorldEntity[],
      rolls,
      players: [],
      room: null,
      actions: [],
      online: [],
    };
  }

  subscribe(cb: (e: ChangeEvent) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  async postMessage(m: NewMessage): Promise<Message> {
    const msg: Message = { meta: null, ...m, id: crypto.randomUUID(), createdAt: Date.now() };
    // Una transacción: o se guardan las dos cosas o ninguna, y el disco se toca una vez.
    await db.transaction('rw', [db.messages, db.campaigns], () => Promise.all([
      db.messages.put({ ...msg, campaignId: this.campaignId }),
      db.campaigns.update(this.campaignId, { updatedAt: msg.createdAt }),
    ]));
    this.emit({ table: 'messages', row: msg });
    return msg;
  }
  async deleteMessage(id: string): Promise<void> {
    await db.messages.delete(id);
    this.emit({ table: 'messages', row: { id } as Message, deleted: true });
  }
  async editMessage(m: Message): Promise<void> {
    await db.messages.put({ ...m, campaignId: this.campaignId });
    this.emit({ table: 'messages', row: m, edited: true });
  }
  async saveClock(c: Clock) {
    await db.clocks.put({ ...c, campaignId: this.campaignId });
    this.emit({ table: 'clocks', row: c });
  }
  async saveEntity(e: WorldEntity) {
    await db.entities.put({ ...e, campaignId: this.campaignId });
    this.emit({ table: 'entities', row: e });
  }
  async saveCharacter(c: Character) {
    await db.characters.put({ ...c, campaignId: this.campaignId });
    this.emit({ table: 'characters', row: c });
  }
  async recordRoll(r: RollRecord) {
    await db.rolls.put({ ...r, campaignId: this.campaignId });
    this.emit({ table: 'rolls', row: r });
  }
  async saveConfig(cfg: CampaignConfig) {
    await db.campaigns.update(this.campaignId, { config: cfg, updatedAt: Date.now() });
    this.emit({ table: 'config', row: cfg });
  }
  async requestTurn() {}
  lock = {
    claim: async () => ({ granted: true, seq: 0 }),
    release: async () => {},
  };
  async submitAction() {}
  async advanceRound() {
    return { advanced: false };
  }
  async announceKey() {}
  async setTyping() {}
  close() {
    this.listeners.clear();
  }
}
