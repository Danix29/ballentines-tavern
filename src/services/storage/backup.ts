import { z } from 'zod';
import { db } from './db';

const BACKUP_VERSION = 1;
const Backup = z.object({
  app: z.literal('ballentines-tavern'),
  version: z.literal(BACKUP_VERSION),
  exportedAt: z.number(),
  data: z.record(z.string(), z.array(z.unknown())),
});

const TABLES = ['campaigns', 'characters', 'messages', 'clocks', 'entities', 'rolls', 'myCharacters'] as const;

export async function exportBackup(): Promise<string> {
  const data: Record<string, unknown[]> = {};
  for (const t of TABLES) data[t] = await db.table(t).toArray();
  return JSON.stringify({ app: 'ballentines-tavern', version: BACKUP_VERSION, exportedAt: Date.now(), data }, null, 1);
}

/** Restaura una copia de seguridad (fusiona por id). Valida el contenedor antes de escribir nada. */
export async function importBackup(json: string): Promise<number> {
  const parsed = Backup.parse(JSON.parse(json));
  let n = 0;
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      const rows = parsed.data[t] ?? [];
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
