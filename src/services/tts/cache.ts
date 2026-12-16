import { db } from '@/services/storage/db';

export const TTS_CACHE_MAX_BYTES = 30 * 1024 * 1024;

export async function cacheKey(voice: string, style: string, text: string): Promise<string> {
  const data = new TextEncoder().encode(JSON.stringify([voice, style, text]));
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function getCached(key: string): Promise<Blob | undefined> {
  const row = await db.ttsCache.get(key);
  if (!row) return undefined;
  await db.ttsCache.update(key, { updatedAt: Date.now() }); // LRU: lo recién oído es lo último en purgarse
  return row.blob;
}

/** Guarda y purga lo más antiguo hasta respetar el tope. */
export async function putCached(key: string, blob: Blob, max = TTS_CACHE_MAX_BYTES): Promise<void> {
  if (blob.size > max) return;
  await db.ttsCache.put({ key, blob, bytes: blob.size, updatedAt: Date.now() });
  let total = await ttsCacheBytes();
  if (total <= max) return;
  for (const row of await db.ttsCache.orderBy('updatedAt').toArray()) {
    if (total <= max) break;
    if (row.key === key) continue;
    await db.ttsCache.delete(row.key);
    total -= row.bytes;
  }
}

export async function ttsCacheBytes(): Promise<number> {
  let total = 0;
  await db.ttsCache.each((r) => (total += r.bytes));
  return total;
}
export const clearTtsCache = (): Promise<void> => db.ttsCache.clear();
