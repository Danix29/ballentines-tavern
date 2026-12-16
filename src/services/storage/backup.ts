import { z } from 'zod';
import { db } from './db';
import { decryptText, encryptText, isEncryptedEnvelope } from './crypto';

const BACKUP_VERSION = 1;
const Backup = z.object({
  app: z.literal('ballentines-tavern'),
  version: z.literal(BACKUP_VERSION),
  exportedAt: z.number(),
  data: z.record(z.string(), z.array(z.unknown())),
});

const TABLES = ['campaigns', 'characters', 'messages', 'clocks', 'entities', 'rolls', 'myCharacters', 'journal', 'boards', 'maps', 'hof', 'stories', 'storyRuns'] as const;

/** Copia completa; con contraseña se cifra con AES-GCM (Web Crypto). */
export async function exportBackup(password?: string): Promise<string> {
  const plain = await exportPlainBackup();
  return password ? encryptText(plain, password) : plain;
}

async function exportPlainBackup(): Promise<string> {
  const data: Record<string, unknown[]> = {};
  for (const t of TABLES) data[t] = await db.table(t).toArray();
  return JSON.stringify({ app: 'ballentines-tavern', version: BACKUP_VERSION, exportedAt: Date.now(), data }, null, 1);
}

/** Restaura una copia de seguridad (fusiona por id). Valida el contenedor antes de escribir nada. */
export async function importBackup(text: string, password?: string): Promise<number> {
  let json = text;
  if (isEncryptedEnvelope(text)) {
    if (!password) throw new Error('Esta copia está cifrada: introduce la contraseña.');
    json = await decryptText(text, password);
  }
  const parsed = Backup.parse(JSON.parse(json));
  if (parsed.data.stories?.length) {
    // Las historias restauradas pasan la misma validación que las importadas (URLs https, grafo coherente).
    const { parseAndValidateCartridge } = await import('@/core/schemas/story');
    parsed.data.stories = parsed.data.stories.filter((row) => {
      try {
        const { id, source, cartridge } = row as { id?: unknown; source?: unknown; cartridge?: unknown };
        const parsedCart = parseAndValidateCartridge(JSON.stringify(cartridge));
        return id === parsedCart.id && ['bundled', 'imported', 'catalog'].includes(source as string);
      } catch {
        return false;
      }
    });
  }
  let n = 0;
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      const rows = parsed.data[t] ?? []; // copias antiguas sin las tablas nuevas siguen siendo válidas
      await db.table(t).bulkPut(rows);
      n += rows.length;
    }
  });
  return n;
}

export async function clearImageCache(): Promise<number> {
  const n = await db.images.count();
  await db.images.clear();
  return n;
}
export async function imageCacheBytes(): Promise<number> {
  return (await db.images.toArray()).reduce((a, r) => a + r.bytes, 0);
}
