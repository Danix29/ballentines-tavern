import { MAX_CARTRIDGE_BYTES, StoryCatalogSchema, parseAndValidateCartridge, type StoryCartridge, type StoryCatalogEntry, type StoryRow, type StorySource } from '@/core/schemas/story';
import { db } from '@/services/storage/db';
import { log } from '@/core/logger';

export const REMOTE_BASE = 'https://raw.githubusercontent.com/Danix29/ballentines-tavern/main/public/stories/';
export const LOCAL_BASE = './stories/';

const TOO_BIG = 'El archivo supera el límite de 512 KB.';

/** Descarga con tope estricto: corta el flujo en cuanto supera el límite, haya o no `content-length`. */
export async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`No se pudo descargar (${res.status}).`);
  if (Number(res.headers.get('content-length') ?? 0) > MAX_CARTRIDGE_BYTES) throw new Error(TOO_BIG);
  if (!res.body) {
    const text = await res.text();
    if (new TextEncoder().encode(text).byteLength > MAX_CARTRIDGE_BYTES) throw new Error(TOO_BIG);
    return text;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let totalBytes = 0;
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > MAX_CARTRIDGE_BYTES) {
      await reader.cancel();
      throw new Error(TOO_BIG);
    }
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
}

export function parseCatalog(raw: string): StoryCatalogEntry[] {
  if (new TextEncoder().encode(raw).length > MAX_CARTRIDGE_BYTES) throw new Error('El catálogo supera el límite de 512 KB.');
  return StoryCatalogSchema.parse(JSON.parse(raw)).entries;
}

export const loadLocalCatalog = async (): Promise<StoryCatalogEntry[]> => parseCatalog(await fetchText(`${LOCAL_BASE}catalog.json`));

/** Catálogo remoto con respaldo al incluido en la app. */
export async function refreshCatalog(): Promise<{ entries: StoryCatalogEntry[]; remote: boolean }> {
  try {
    return { entries: parseCatalog(await fetchText(`${REMOTE_BASE}catalog.json`)), remote: true };
  } catch (e) {
    log.warn('stories', 'Catálogo remoto no disponible', (e as Error).message);
    return { entries: await loadLocalCatalog(), remote: false };
  }
}

export async function saveStory(cartridge: StoryCartridge, source: StorySource): Promise<void> {
  const prev = await db.stories.get(cartridge.id);
  if (prev?.source === 'bundled' && source !== 'bundled') throw new Error('Ya hay una historia integrada con ese identificador.');
  await db.stories.put({ id: cartridge.id, source, cartridge, downloadedAt: Date.now() });
}

/** Deja las historias base en Dexie para jugarlas sin conexión (se actualizan con cada versión de la app). */
export async function ensureBundled(): Promise<void> {
  for (const entry of await loadLocalCatalog()) {
    if (!entry.cartridgeUrl?.startsWith(LOCAL_BASE)) continue;
    const cartridge = parseAndValidateCartridge(await fetchText(entry.cartridgeUrl));
    const downloadedAt = (await db.stories.get(cartridge.id))?.downloadedAt ?? Date.now();
    await db.stories.put({ id: cartridge.id, source: 'bundled', cartridge, downloadedAt });
  }
}

export async function downloadEntry(entry: StoryCatalogEntry): Promise<void> {
  const url = entry.cartridgeUrl;
  if (!url || entry.externalOnly) throw new Error('Esta historia solo se obtiene desde la web de su autor.');
  let raw: string;
  if (url.startsWith(LOCAL_BASE)) {
    // Ruta relativa: primero la copia incluida en la app y, si es nueva, la del repositorio.
    const local = await fetchText(url).catch(() => '');
    raw = local.trimStart().startsWith('{') ? local : await fetchText(REMOTE_BASE + url.slice(LOCAL_BASE.length));
  } else raw = await fetchText(url);
  const cartridge = parseAndValidateCartridge(raw);
  if (cartridge.id !== entry.id) throw new Error('El archivo descargado no corresponde a esta historia.');
  await saveStory(cartridge, 'catalog');
}

export async function deleteStory(row: StoryRow): Promise<void> {
  if (row.source === 'bundled') throw new Error('Las historias integradas no se pueden borrar.');
  await db.transaction('rw', db.stories, db.storyRuns, async () => {
    await db.stories.delete(row.id);
    await db.storyRuns.where('storyId').equals(row.id).delete();
  });
}

export const CONVERTER_PROMPT = `Convierte la aventura que pego al final en un archivo .btstory.json para Ballentine's Tavern. Solo si su licencia permite adaptarla. Responde ÚNICAMENTE con el JSON, sin comentarios ni bloques de código.

Esquema exacto:
{"schemaVersion":1,"id":"minusculas-y-guiones","title":"","summary":"","settingId":"fantasia-oscura|taberna-medieval|cyberpunk|misterio-victoriano|sci-fi|apocaliptico","estimatedMinutes":20,"language":"es",
"credits":{"author":"autor original","license":"licencia exacta","sourceName":"dónde se publicó","sourceUrl":"https://...","attributionNote":"","thanks":""},
"aiBrief":{"premise":"","gmSecrets":"","keyNpcs":[""],"tone":""},
"startNodeId":"inicio",
"nodes":{"inicio":{"id":"inicio","title":"","text":"máximo 6000 caracteres","atmosphere":"","setFlags":[],"choices":[
 {"id":"a","label":"","next":"id_de_nodo","requireFlag":"","forbidFlag":"","setFlags":[],"addItems":[]},
 {"id":"b","label":"","check":{"stat":"temple|ingenio|labia|sigilo|empatia","dc":12,"label":"","onSuccess":"id","onFail":"id","onCritSuccess":"id","onCritFail":"id"}}]},
 "final":{"id":"final","text":"","choices":[],"ending":"victory|defeat|neutral"}}}

Reglas: cada clave de "nodes" coincide con su "id"; todos los destinos existen; cada opción lleva "next" o "check"; un nodo sin "ending" tiene entre 1 y 8 opciones; omite los campos opcionales que no uses (no los dejes vacíos); solo enlaces https://; el archivo no supera 512 KB. Conserva la atribución del autor original.

AVENTURA:
`;
