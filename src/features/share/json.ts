import { z } from 'zod';
import { CampaignConfig, Character } from '@/core/schemas/state';
import type { CustomWorld } from '@/store/myWorlds';

/** Importación/exportación en JSON de personajes, mundos y plantillas de campaña (con validación Zod). */
const Envelope = <T extends z.ZodType>(kind: string, data: T) => z.object({ app: z.literal('ballentines-tavern'), kind: z.literal(kind), version: z.literal(1), data });

const WorldSchema = z.object({
  name: z.string().min(1),
  settingId: z.string(),
  premise: z.string().default(''),
  conflict: z.string().default(''),
  factions: z.array(z.string()).default([]),
  tone: z.record(z.string(), z.number()),
  magic: z.number().min(0).max(10).default(5),
  tech: z.number().min(0).max(10).default(3),
});

const wrap = (kind: string, data: unknown) => JSON.stringify({ app: 'ballentines-tavern', kind, version: 1, data }, null, 1);
const open = <T extends z.ZodType>(kind: string, text: string, schema: T): z.infer<T> => {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }
  const env = Envelope(kind, schema).safeParse(json);
  if (!env.success) throw new Error(`El archivo no es ${kind === 'character' ? 'un personaje' : kind === 'world' ? 'un mundo' : kind === 'worlds' ? 'un pack de mundos' : 'una plantilla'} de Ballentine's Tavern.`);
  return (env.data as { data: unknown }).data as z.infer<T>;
};

export const exportCharacter = (c: Character): string => wrap('character', { ...c, secret: '' }); // el secreto nunca se exporta
export function importCharacter(text: string, ownerId: string): Character {
  const c = open('character', text, Character);
  return Character.parse({ ...c, id: crypto.randomUUID(), ownerId, secret: '' });
}
export const exportWorld = (w: Omit<CustomWorld, 'id'>): string => wrap('world', w);
export function importWorld(text: string): Omit<CustomWorld, 'id'> {
  return open('world', text, WorldSchema) as Omit<CustomWorld, 'id'>;
}
/** Pack de mundos: varios en un solo archivo. */
export const exportWorldPack = (list: Omit<CustomWorld, 'id'>[]): string => wrap('worlds', list);
/** Lee tanto un mundo suelto como un pack. */
export function importWorlds(text: string): Omit<CustomWorld, 'id'>[] {
  if (/"kind"\s*:\s*"worlds"/.test(text)) return open('worlds', text, z.array(WorldSchema).min(1).max(30)) as Omit<CustomWorld, 'id'>[];
  return [importWorld(text)];
}
export const exportTemplate = (cfg: CampaignConfig): string => wrap('template', { ...cfg, split: [], chapter: 1 });
export const importTemplate = (text: string): CampaignConfig => open('template', text, CampaignConfig);
