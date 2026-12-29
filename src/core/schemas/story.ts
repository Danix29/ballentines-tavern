import { z } from 'zod';
import { TRAITS, type Character } from './state';

export const MAX_CARTRIDGE_BYTES = 512 * 1024;
export const MAX_CATALOG_BYTES = 2 * 1024 * 1024;
const Tags = z.array(z.string().min(1).max(30)).max(12);

export const SafeHttpsUrl = z.string().url().refine((u) => u.startsWith('https://'), 'solo se admiten enlaces https://');

export const StoryCreditsSchema = z.object({
  author: z.string().min(1).max(120),
  license: z.string().min(1).max(120),
  sourceName: z.string().min(1).max(160),
  sourceUrl: SafeHttpsUrl.optional(),
  downloadUrl: SafeHttpsUrl.optional(),
  attributionNote: z.string().max(600).optional(),
  thanks: z.string().max(600).optional(),
});
export type StoryCredits = z.infer<typeof StoryCreditsSchema>;

export const StoryCheckSchema = z.object({
  stat: z.enum(TRAITS),
  dc: z.number().int().min(2).max(30),
  label: z.string().min(1).max(160),
  onSuccess: z.string(),
  onFail: z.string(),
  onCritSuccess: z.string().optional(),
  onCritFail: z.string().optional(),
});
export type StoryCheck = z.infer<typeof StoryCheckSchema>;

const Flags = z.array(z.string().min(1).max(60)).max(20);

export const StoryChoiceSchema = z.object({
  id: z.string().min(1).max(60),
  label: z.string().min(1).max(200),
  next: z.string().optional(),
  check: StoryCheckSchema.optional(),
  requireFlag: z.string().optional(),
  forbidFlag: z.string().optional(),
  setFlags: Flags.optional(),
  addItems: Flags.optional(),
});
export type StoryChoice = z.infer<typeof StoryChoiceSchema>;

export const StoryNodeSchema = z.object({
  id: z.string().min(1).max(60),
  title: z.string().max(120).optional(),
  text: z.string().min(1).max(6000),
  atmosphere: z.string().max(120).optional(),
  setFlags: Flags.optional(),
  choices: z.array(StoryChoiceSchema).max(8).default([]),
  ending: z.enum(['victory', 'defeat', 'neutral']).optional(),
});
export type StoryNode = z.infer<typeof StoryNodeSchema>;

export const StoryAiBriefSchema = z.object({
  premise: z.string().max(2000),
  gmSecrets: z.string().max(3000).optional(),
  keyNpcs: z.array(z.string().max(300)).max(20).optional(),
  tone: z.string().max(300).optional(),
});

export const StoryCartridgeSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string().max(80).regex(/^[a-z0-9-]+$/, 'solo minúsculas, números y guiones'),
  title: z.string().min(1).max(120),
  summary: z.string().max(600),
  settingId: z.string().max(60),
  tags: Tags.optional(),
  estimatedMinutes: z.number().int().min(1).max(1000),
  language: z.string().max(20),
  credits: StoryCreditsSchema,
  aiBrief: StoryAiBriefSchema.optional(),
  startNodeId: z.string(),
  nodes: z.record(z.string(), StoryNodeSchema),
});
export type StoryCartridge = z.infer<typeof StoryCartridgeSchema>;

export const StoryCatalogEntrySchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(1).max(120),
  summary: z.string().max(600),
  settingId: z.string().max(60),
  estimatedMinutes: z.number().int().min(1),
  credits: StoryCreditsSchema,
  cartridgeUrl: z.union([SafeHttpsUrl, z.string().regex(/^\.\/stories\/[a-z0-9-]+(\.btstory)?\.json$/)]).optional(),
  externalOnly: z.boolean().optional(),
  /** SHA-256 del archivo de la historia: extiende la firma del catálogo a lo que se descarga. */
  cartridgeSha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  tags: Tags.optional(),
});
/** De dónde sale una entrada. Lo decide la app al leer cada fuente, nunca el propio catálogo. */
export type StoryOrigin = 'oficial' | 'integrada' | 'externa';
export type StoryCatalogEntry = z.infer<typeof StoryCatalogEntrySchema> & { origin?: StoryOrigin };
export const StoryPackSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(1).max(120),
  description: z.string().max(600),
  settingId: z.string().max(60).optional(),
  storyIds: z.array(z.string()).min(1).max(100),
});
export type StoryPack = z.infer<typeof StoryPackSchema>;
/** `tags` y `packs` son opcionales: los catálogos de 0.4.x siguen valiendo (y 0.4.x ignora los campos nuevos). */
export const StoryCatalogSchema = z.object({
  schemaVersion: z.union([z.literal(1), z.literal(2)]),
  entries: z.array(StoryCatalogEntrySchema).max(2000),
  packs: z.array(StoryPackSchema).max(200).optional(),
});
export interface StoryCatalog { entries: StoryCatalogEntry[]; packs: StoryPack[] }

export type StorySource = 'bundled' | 'imported' | 'catalog';
export interface StoryRow { id: string; source: StorySource; cartridge: StoryCartridge; downloadedAt: number }

export interface StoryEntry { kind: 'node' | 'choice' | 'roll' | 'gain'; text: string; nodeId?: string; at: number }
export interface StoryRun {
  id: string;
  storyId: string;
  currentNodeId: string;
  flags: string[];
  inventory: string[];
  history: StoryEntry[];
  characterId: string;
  /** Copia de la ficha con la que se juega (la partida no depende de otras tablas). */
  character: Character;
  pendingCheck?: { choiceId: string };
  finished?: 'victory' | 'defeat' | 'neutral';
  updatedAt: number;
}

/** Comprueba en O(V + E) que todos los destinos existen y que no hay nodos sin salida. */
function checkGraph(c: StoryCartridge): void {
  const has = (id: string) => Object.hasOwn(c.nodes, id);
  if (!has(c.startNodeId)) throw new Error(`El nodo inicial "${c.startNodeId}" no existe.`);
  for (const [key, node] of Object.entries(c.nodes)) {
    if (node.id !== key) throw new Error(`El nodo "${key}" tiene un id distinto ("${node.id}").`);
    if (!node.ending && node.choices.length === 0) throw new Error(`El nodo "${key}" no tiene opciones ni final.`);
    const seen = new Set<string>();
    for (const ch of node.choices) {
      if (seen.has(ch.id)) throw new Error(`El nodo "${key}" repite la opción "${ch.id}".`);
      seen.add(ch.id);
      if (!ch.next && !ch.check) throw new Error(`La opción "${ch.id}" de "${key}" necesita "next" o "check".`);
      const targets = [ch.next, ch.check?.onSuccess, ch.check?.onFail, ch.check?.onCritSuccess, ch.check?.onCritFail];
      for (const t of targets) if (t !== undefined && !has(t)) throw new Error(`La opción "${ch.id}" de "${key}" apunta a un nodo inexistente: "${t}".`);
    }
  }
}

export function parseAndValidateCartridge(rawJson: string): StoryCartridge {
  if (new TextEncoder().encode(rawJson).length > MAX_CARTRIDGE_BYTES) throw new Error('La historia supera el límite de 512 KB.');
  let data: unknown;
  try {
    data = JSON.parse(rawJson);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }
  const r = StoryCartridgeSchema.safeParse(data);
  if (!r.success) {
    const i = r.error.issues[0]!;
    throw new Error(`Formato de historia no válido en "${i.path.join('.') || 'raíz'}": ${i.message}`);
  }
  checkGraph(r.data);
  return r.data;
}
