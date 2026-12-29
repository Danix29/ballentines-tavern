import {
  MAX_CARTRIDGE_BYTES, MAX_CATALOG_BYTES, SafeHttpsUrl, StoryCatalogSchema, parseAndValidateCartridge,
  type StoryCartridge, type StoryCatalog, type StoryCatalogEntry, type StoryOrigin, type StoryPack, type StoryRow, type StorySource,
} from '@/core/schemas/story';
import { db } from '@/services/storage/db';
import { kv } from '@/services/storage/prefs';
import { log } from '@/core/logger';
import { isOfficial } from './sources';

export const REMOTE_BASE = 'https://raw.githubusercontent.com/Danix29/ballentines-tavern/main/public/stories/';
export const LOCAL_BASE = './stories/';
export const PACK_CONCURRENCY = 3;

const tooBig = (max: number) => `El archivo supera el límite de ${max >= 1024 * 1024 ? `${max / 1024 / 1024} MB` : `${max / 1024} KB`}.`;

/** Descarga con tope estricto: corta el flujo en cuanto supera el límite, haya o no `content-length`. */
export async function fetchText(url: string, max: number = MAX_CARTRIDGE_BYTES, signal?: AbortSignal): Promise<string> {
  const own = new AbortController();
  const abort = () => own.abort();
  if (signal?.aborted) abort();
  signal?.addEventListener('abort', abort);
  const timeout = setTimeout(abort, 15_000);
  try {
    const res = await fetch(url, { signal: own.signal });
    if (!res.ok) throw new Error(`No se pudo descargar (${res.status}).`);
    if (Number(res.headers.get('content-length') ?? 0) > max) throw new Error(tooBig(max));
    if (!res.body) {
      const text = await res.text();
      if (new TextEncoder().encode(text).byteLength > max) throw new Error(tooBig(max));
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
      if (totalBytes > max) {
        await reader.cancel();
        throw new Error(tooBig(max));
      }
      text += decoder.decode(value, { stream: true });
    }
    return text + decoder.decode();
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
}

export function parseFullCatalog(raw: string): StoryCatalog {
  if (new TextEncoder().encode(raw).length > MAX_CATALOG_BYTES) throw new Error('El catálogo supera el límite de 2 MB.');
  const c = StoryCatalogSchema.parse(JSON.parse(raw));
  return { entries: c.entries, packs: c.packs ?? [] };
}
export const parseCatalog = (raw: string): StoryCatalogEntry[] => parseFullCatalog(raw).entries;

/** Une catálogos en orden de preferencia: ante ids repetidos gana el primero. */
export function mergeCatalogs(catalogs: StoryCatalog[]): StoryCatalog {
  const entries = new Map<string, StoryCatalogEntry>();
  const packs = new Map<string, StoryPack>();
  for (const c of catalogs) {
    for (const e of c.entries) if (!entries.has(e.id)) entries.set(e.id, e);
    for (const p of c.packs) if (!packs.has(p.id)) packs.set(p.id, p);
  }
  return { entries: [...entries.values()], packs: [...packs.values()] };
}

/** En un catálogo externo, las rutas `./stories/x.json` son relativas a ese catálogo, no a la app. */
const rebase = (c: StoryCatalog, catalogUrl: string): StoryCatalog => ({
  ...c,
  entries: c.entries.map((e) => (e.cartridgeUrl?.startsWith(LOCAL_BASE) ? { ...e, cartridgeUrl: new URL(e.cartridgeUrl.slice(LOCAL_BASE.length), catalogUrl).href } : e)),
});

const tag = (c: StoryCatalog, origin: StoryOrigin): StoryCatalog => ({ ...c, entries: c.entries.map((e) => ({ ...e, origin })) });

export const loadLocalCatalog = async (): Promise<StoryCatalog> => tag(parseFullCatalog(await fetchText(`${LOCAL_BASE}catalog.json`, MAX_CATALOG_BYTES)), 'integrada');

/** El catálogo oficial ha llegado sin una firma válida: alterado, incompleto o a medio publicar. */
export class UntrustedCatalogError extends Error {
  constructor() {
    super('La firma del Catálogo oficial no es válida.');
    this.name = 'UntrustedCatalogError';
  }
}

/** Lee una fuente. La oficial exige firma ML-DSA-44; las demás se aceptan sin ella y quedan marcadas como externas. */
async function readSource(raw: string, url: string): Promise<StoryCatalog> {
  const official = isOfficial(url);
  if (official) {
    const { verifyCatalog } = await import('@/core/verify');
    if (!verifyCatalog(JSON.parse(raw))) throw new UntrustedCatalogError();
  }
  return tag(rebase(parseFullCatalog(raw), url), official ? 'oficial' : 'externa');
}

export type OfficialState = 'verificada' | 'rechazada' | 'sin-datos';
export interface Refreshed extends StoryCatalog { /** Qué se sabe de la firma de la fuente oficial tras esta consulta. */ official: OfficialState; remote: boolean; failedSources: number; /** Fuentes caídas y sin copia guardada. */ missing: string[] }

const EMPTY: StoryCatalog = { entries: [], packs: [] };
const CACHE_PREFIX = 'bt.catalog:';
const MAX_CACHED_CHARS = 512 * 1024;
const safe = (urls: string[]) => urls.filter((u) => SafeHttpsUrl.safeParse(u).success);

/** Última copia válida de una fuente, para verla sin conexión. La oficial se vuelve a verificar: las copias de antes de la firma no valen. */
async function cachedSource(url: string): Promise<StoryCatalog | undefined> {
  try {
    const raw = kv.getItem(CACHE_PREFIX + url);
    return raw ? await readSource(raw, url) : undefined;
  } catch {
    return undefined;
  }
}

async function fetchSource(url: string): Promise<StoryCatalog> {
  const raw = await fetchText(url, MAX_CATALOG_BYTES);
  const catalog = await readSource(raw, url);
  if (raw.length <= MAX_CACHED_CHARS) kv.setItem(CACHE_PREFIX + url, raw);
  return catalog;
}

export const hasCachedSource = async (url: string): Promise<boolean> => (await cachedSource(url)) !== undefined;

const TRUST: Record<StoryOrigin, number> = { oficial: 0, integrada: 1, externa: 2 };
/** Ante un id repetido manda la fuente firmada: un catálogo sin firmar no puede suplantar una historia oficial. */
const byTrust = (list: StoryCatalog[]): StoryCatalog[] => {
  const rank = (c: StoryCatalog) => TRUST[c.entries[0]?.origin ?? 'externa'];
  return [...list].sort((a, b) => rank(a) - rank(b));
};

/** Lo que se puede mostrar al instante, sin red: lo incluido en la app y las copias guardadas. */
export async function offlineCatalog(sources: string[] = []): Promise<StoryCatalog> {
  const bundled = await loadLocalCatalog().catch(() => EMPTY);
  const saved = await Promise.all(safe(sources).map(cachedSource));
  return mergeCatalogs(byTrust([bundled, ...saved.flatMap((c) => c ?? [])]));
}

/** Catálogo principal (con respaldo al incluido en la app) más las fuentes; una caída usa su última copia. */
export async function refreshCatalog(sources: string[] = []): Promise<Refreshed> {
  const urls = safe(sources);
  let remote = true;
  const [main, extra] = await Promise.all([
    fetchText(`${REMOTE_BASE}catalog.json`, MAX_CATALOG_BYTES)
      .then((raw) => tag(parseFullCatalog(raw), 'externa')) // viaja sin firma; lo que ya incluye la app sale de su copia
      .catch((e: Error) => {
        log.warn('stories', 'Catálogo remoto no disponible', e.message);
        remote = false;
        return EMPTY;
      }),
    Promise.allSettled(urls.map(fetchSource)),
  ]);
  // El incluido en la app siempre se suma: si el remoto va por detrás, no desaparecen historias.
  const bundled = await loadLocalCatalog().catch(() => EMPTY);
  const found = await Promise.all(extra.map((r, i) => (r.status === 'fulfilled' ? r.value : cachedSource(urls[i]!))));
  const missing = urls.filter((_, i) => !found[i]);
  const rejected = extra.some((r) => r.status === 'rejected' && r.reason instanceof UntrustedCatalogError);
  if (rejected) log.error('stories', 'Catálogo oficial rechazado: firma ausente o inválida');
  const official = rejected ? 'rechazada' : urls.some((u, i) => isOfficial(u) && found[i]) ? 'verificada' : 'sin-datos';
  return { ...mergeCatalogs(byTrust([bundled, main, ...found.flatMap((c) => c ?? [])])), official, remote, failedSources: extra.filter((r) => r.status === 'rejected').length, missing };
}

export async function saveStory(cartridge: StoryCartridge, source: StorySource): Promise<void> {
  const prev = await db.stories.get(cartridge.id);
  if (prev?.source === 'bundled' && source !== 'bundled') throw new Error('Ya hay una historia integrada con ese identificador.');
  await db.stories.put({ id: cartridge.id, source, cartridge, downloadedAt: Date.now() });
}

/** Deja las historias base en Dexie para jugarlas sin conexión (se actualizan con cada versión de la app). */
export async function ensureBundled(): Promise<void> {
  for (const entry of (await loadLocalCatalog()).entries) {
    if (!entry.cartridgeUrl?.startsWith(LOCAL_BASE)) continue;
    const cartridge = parseAndValidateCartridge(await fetchText(entry.cartridgeUrl));
    const downloadedAt = (await db.stories.get(cartridge.id))?.downloadedAt ?? Date.now();
    await db.stories.put({ id: cartridge.id, source: 'bundled', cartridge, downloadedAt });
  }
}

/** La firma cubre el catálogo; este hash, el archivo. Una historia oficial sin hash firmado no se acepta. */
async function checkHash(entry: StoryCatalogEntry, raw: string): Promise<void> {
  if (!entry.cartridgeSha256) {
    if (entry.origin === 'oficial') throw new Error('Esta historia oficial no trae su huella firmada y no se va a guardar.');
    return;
  }
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw)));
  if (Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('') !== entry.cartridgeSha256) throw new Error('El archivo no coincide con el del catálogo. Actualiza la biblioteca y vuelve a intentarlo.');
}

export async function downloadEntry(entry: StoryCatalogEntry, signal?: AbortSignal): Promise<void> {
  const url = entry.cartridgeUrl;
  if (!url || entry.externalOnly) throw new Error('Esta historia solo se obtiene desde la web de su autor.');
  let raw: string;
  if (url.startsWith(LOCAL_BASE)) {
    // Ruta relativa: primero la copia incluida en la app y, si es nueva, la del repositorio.
    const local = await fetchText(url, MAX_CARTRIDGE_BYTES, signal).catch(() => '');
    raw = local.trimStart().startsWith('{') ? local : await fetchText(REMOTE_BASE + url.slice(LOCAL_BASE.length), MAX_CARTRIDGE_BYTES, signal);
  } else raw = await fetchText(url, MAX_CARTRIDGE_BYTES, signal);
  await checkHash(entry, raw);
  const cartridge = parseAndValidateCartridge(raw);
  if (cartridge.id !== entry.id) throw new Error('El archivo descargado no corresponde a esta historia.');
  signal?.throwIfAborted();
  await saveStory(cartridge, 'catalog');
}

export interface PackProgress { done: number; total: number; saved: number; skipped: number; failed: number }

/** Descarga un pack con concurrencia limitada; omite lo que ya está y un fallo no detiene al resto. */
export async function downloadPack(pack: StoryPack, entries: StoryCatalogEntry[], opts: { signal?: AbortSignal; onProgress?: (p: PackProgress) => void } = {}): Promise<PackProgress> {
  const byId = new Map(entries.map((e) => [e.id, e]));
  const ids = [...new Set(pack.storyIds)];
  const have = new Set((await db.stories.bulkGet(ids)).flatMap((r) => (r ? [r.id] : [])));
  const progress: PackProgress = { done: have.size, total: ids.length, saved: 0, skipped: have.size, failed: 0 };
  const report = () => opts.onProgress?.({ ...progress });
  report();
  const queue = ids.filter((id) => !have.has(id));
  const worker = async () => {
    for (let id = queue.shift(); id !== undefined && !opts.signal?.aborted; id = queue.shift()) {
      const entry = byId.get(id);
      try {
        if (entry?.externalOnly) progress.skipped++;
        else {
          if (!entry) throw new Error('No está en el catálogo');
          await downloadEntry(entry, opts.signal);
          progress.saved++;
        }
      } catch (e) {
        if (opts.signal?.aborted) return;
        progress.failed++;
        log.warn('stories', `No se pudo descargar "${id}"`, (e as Error).message);
      }
      progress.done++;
      report();
    }
  };
  await Promise.all(Array.from({ length: PACK_CONCURRENCY }, worker));
  return progress;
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
{"schemaVersion":1,"id":"minusculas-y-guiones","title":"","summary":"","settingId":"fantasia-oscura|taberna-medieval|cyberpunk|misterio-victoriano|sci-fi|apocaliptico|archipielago-bruma|imperio-ceniza|dunas-obsidiana|feria-espejos|frontera-hierro|abismo-abisal","tags":["terror","investigación"],"estimatedMinutes":20,"language":"es",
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
