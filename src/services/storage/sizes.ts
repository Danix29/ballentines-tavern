import type { Table } from 'dexie';

export interface Sized { key: string; at: number; bytes: number }

/**
 * Clave, fecha y tamaño de cada fila, de más antigua a más reciente. Sale entero del índice `[fecha+bytes]`:
 * no se cargan en memoria las imágenes, los audios ni las copias.
 */
export async function sizesOf<T>(table: Table<T, string>, at: 'createdAt' | 'updatedAt'): Promise<Sized[]> {
  const rows = table.orderBy(`[${at}+bytes]`);
  const [keys, index] = await table.db.transaction('r', table, () => Promise.all([rows.primaryKeys(), rows.keys()]));
  return keys.map((key, i) => {
    const [when, bytes] = index[i] as unknown as [number, number];
    return { key, at: when, bytes };
  });
}

export const totalBytes = (rows: readonly Sized[]): number => rows.reduce((a, r) => a + r.bytes, 0);
