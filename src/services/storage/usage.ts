import { ttsCacheBytes, clearTtsCache } from '@/services/tts/cache';
import { db } from './db';
import { sizesOf, totalBytes } from './sizes';

export interface Usage { id: 'imagenes' | 'huerfanas' | 'audio' | 'copias'; label: string; bytes: number; clear: () => Promise<unknown> }

/** Ilustraciones y retratos que ya no pertenecen a ningún mensaje ni personaje. */
export async function orphanImages(): Promise<{ keys: string[]; bytes: number }> {
  const [messages, chars, mine, images] = await Promise.all([db.messages.toCollection().primaryKeys(), db.characters.toArray(), db.myCharacters.toArray(), sizesOf(db.images, 'createdAt')]);
  const live = new Set<string>(messages.map((id) => `scene:${id}`));
  for (const c of [...chars, ...mine]) { live.add(`portrait:${c.id}`); if (c.portraitKey) live.add(c.portraitKey); }
  // Solo se juzgan escenas y retratos: las portadas y cualquier otra clave se respetan.
  const lost = images.filter((i) => /^(scene|portrait):/.test(i.key) && !live.has(i.key));
  return { keys: lost.map((i) => i.key), bytes: totalBytes(lost) };
}

export async function storageUsage(): Promise<Usage[]> {
  const [images, orphans, audio, snaps] = await Promise.all([sizesOf(db.images, 'createdAt'), orphanImages(), ttsCacheBytes(), sizesOf(db.snapshots, 'createdAt')]);
  return [
    { id: 'huerfanas', label: 'Imágenes que ya no usa ninguna partida', bytes: orphans.bytes, clear: () => db.images.bulkDelete(orphans.keys) },
    { id: 'imagenes', label: 'Todas las ilustraciones y retratos generados', bytes: totalBytes(images), clear: () => db.images.clear() },
    { id: 'audio', label: 'Narraciones guardadas', bytes: audio, clear: () => clearTtsCache() },
    { id: 'copias', label: 'Copias automáticas', bytes: totalBytes(snaps), clear: () => db.snapshots.clear() },
  ];
}

export const sizeText = (b: number): string => (b >= 1_048_576 ? `${(b / 1_048_576).toFixed(1).replace('.', ',')} MB` : `${Math.ceil(b / 1024)} KB`);
