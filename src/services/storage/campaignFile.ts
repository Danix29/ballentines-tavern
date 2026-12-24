/** Una campaña completa en un archivo: se abre en otro móvil como copia independiente. */
import { z } from 'zod';
import { migrateConfig } from '@/core/models';
import { CampaignConfig, Character, Clock, Message, RollRecord, WorldEntity } from '@/core/schemas/state';
import { db } from './db';

const Image = z.object({ key: z.string(), blob: z.string().regex(/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/), bytes: z.number(), createdAt: z.number() });
const loose = z.array(z.looseObject({ campaignId: z.string() })).default([]);
const File = z.object({
  app: z.literal('ballentines-tavern-campaign'),
  version: z.literal(1),
  campaign: z.object({ id: z.string().min(8), config: CampaignConfig, mode: z.enum(['solo', 'passplay']), playerIds: z.array(z.string()) }),
  characters: z.array(Character), messages: z.array(Message), clocks: z.array(Clock), entities: z.array(WorldEntity), rolls: z.array(RollRecord),
  journal: loose, boards: loose, maps: loose,
  images: z.array(Image).default([]),
});

export async function exportCampaign(id: string): Promise<string> {
  const campaign = await db.campaigns.get(id);
  if (!campaign) throw new Error('Campaña no encontrada');
  const rows = <T,>(t: string) => db.table<T>(t).where('campaignId').equals(id).toArray();
  const [characters, messages, clocks, entities, rolls, journal, boards, maps] = await Promise.all(['characters', 'messages', 'clocks', 'entities', 'rolls', 'journal', 'boards', 'maps'].map((t) => rows(t)));
  const keys = [...(messages as Message[]).map((m) => `scene:${m.id}`), ...(characters as Character[]).flatMap((c) => [`portrait:${c.id}`, c.portraitKey ?? ''])];
  const images = (await db.images.bulkGet([...new Set(keys)])).filter(Boolean);
  return JSON.stringify({ app: 'ballentines-tavern-campaign', version: 1, campaign, characters, messages, clocks, entities, rolls, journal, boards, maps, images });
}

/** Siempre crea una copia con identificadores nuevos: importar nunca pisa una partida existente. O(tamaño del archivo). */
export async function importCampaign(text: string, me: string): Promise<string> {
  let raw: z.infer<typeof File>;
  try {
    raw = File.parse(JSON.parse(text));
  } catch {
    throw new Error('El archivo no es una campaña válida de la taberna.');
  }
  const ids = new Map<string, string>();
  for (const p of raw.campaign.playerIds) ids.set(p, me);
  for (const row of [raw.campaign, ...raw.characters, ...raw.messages, ...raw.clocks, ...raw.entities, ...raw.rolls, ...(raw.journal as { id?: string }[])]) if (row.id && !ids.has(row.id)) ids.set(row.id, crypto.randomUUID());
  // Los identificadores aparecen dentro de otros datos (reacciones, grupos, claves de imagen): se cambian todos a la vez.
  const swap = (v: unknown): unknown => {
    if (typeof v === 'string') return ids.get(v) ?? v.replace(/^(scene|portrait):(.+)$/, (all, kind: string, id: string) => (ids.has(id) ? `${kind}:${ids.get(id)}` : all));
    if (Array.isArray(v)) return v.map(swap);
    return v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [ids.get(k) ?? k, swap(x)])) : v;
  };
  const f = swap(raw) as typeof raw;
  const id = f.campaign.id;
  const taken = new Set((await db.campaigns.toArray()).map((c) => c.config.title));
  let title = f.campaign.config.title;
  for (let n = 1; taken.has(title); n++) title = `${f.campaign.config.title} (copia${n > 1 ? ` ${n}` : ''})`;
  const scoped = (rows: object[]) => rows.map((r) => ({ ...r, campaignId: id }));
  await db.transaction('rw', [db.campaigns, db.characters, db.messages, db.clocks, db.entities, db.rolls, db.journal, db.boards, db.maps, db.images], async () => {
    await db.campaigns.put({ id, mode: f.campaign.mode, playerIds: [me], config: { ...migrateConfig(f.campaign.config).value, title }, updatedAt: Date.now() });
    await db.table('characters').bulkPut(scoped(f.characters.map((c) => ({ ...c, ownerId: me }))));
    for (const t of ['messages', 'clocks', 'entities', 'rolls', 'journal', 'boards', 'maps'] as const) await db.table(t).bulkPut(scoped(f[t]));
    await db.images.bulkPut(f.images);
  });
  return title;
}
