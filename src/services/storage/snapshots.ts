/** Copias automáticas dentro del dispositivo: protegen de un borrado o un rebobinado por error, no de desinstalar la app. */
import { log } from '@/core/logger';
import { exportBackup, importBackup } from './backup';
import { db } from './db';
import { kv } from './prefs';

export type BackupEvery = 'nunca' | 'diaria' | 'semanal';
export const KEEP = 3;
const DAY = 86_400_000;
const LAST = 'bt.lastSnapshot';

export const backupDue = (every: BackupEvery, last: number, now: number): boolean => every !== 'nunca' && now - last >= (every === 'diaria' ? DAY : 7 * DAY);

export async function takeSnapshot(now = Date.now()): Promise<boolean> {
  if ((await db.campaigns.count()) + (await db.myCharacters.count()) === 0) return false; // vacío: no se gasta un hueco
  const text = await exportBackup();
  await db.snapshots.put({ id: String(now), createdAt: now, bytes: text.length, text });
  const old = await db.snapshots.orderBy('createdAt').reverse().offset(KEEP).primaryKeys();
  await db.snapshots.bulkDelete(old);
  kv.setItem(LAST, String(now));
  return true;
}

/** Se llama al arrancar, cuando la app ya está en reposo. Un fallo nunca molesta a quien juega. */
export async function autoSnapshot(every: BackupEvery, now = Date.now()): Promise<boolean> {
  try {
    return backupDue(every, Number(kv.getItem(LAST) ?? 0), now) ? await takeSnapshot(now) : false;
  } catch (e) {
    log.warn('backup', 'Copia automática omitida', (e as Error).message);
    return false;
  }
}

export async function restoreSnapshot(id: string): Promise<number> {
  const row = await db.snapshots.get(id);
  if (!row) throw new Error('Esa copia ya no existe.');
  return importBackup(row.text);
}
