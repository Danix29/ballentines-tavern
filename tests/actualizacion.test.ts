import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { expect, it } from 'vitest';

/** Esquema con el que se publicó la 1.3.0. */
function v5() {
  const old = new Dexie('ballentines-tavern');
  old.version(5).stores({ campaigns: 'id, updatedAt', characters: 'id, campaignId', messages: 'id, campaignId, createdAt', clocks: 'id, campaignId', entities: 'id, campaignId', rolls: 'id, campaignId, createdAt', images: 'key, createdAt', myCharacters: 'id', journal: 'id, campaignId, chapter', boards: 'campaignId', maps: 'campaignId', hof: 'id, campaignId', outbox: 'id, campaignId, createdAt', stories: '&id, source, downloadedAt', storyRuns: '&id, storyId, updatedAt', ttsCache: '&key, updatedAt', snapshots: '&id, createdAt' });
  return old;
}

it('una base de datos de la 1.3.0 se abre con los índices nuevos y conserva todo', async () => {
  const old = v5();
  await old.table('messages').put({ id: 'a', campaignId: 'c', role: 'narrator', visibility: 'public', text: 'Érase', createdAt: 1 });
  await old.table('images').put({ key: 'scene:a', blob: 'x', bytes: 7, createdAt: 3 });
  await old.table('snapshots').put({ id: '5', createdAt: 5, bytes: 9, text: 'copia' });
  old.close();
  const { db } = await import('@/services/storage/db');
  const { countScenes } = await import('@/services/storage/scenes');
  const { sizesOf } = await import('@/services/storage/sizes');
  expect(await countScenes('c')).toBe(1);
  expect((await db.messages.get('a'))?.text).toBe('Érase');
  expect(await sizesOf(db.images, 'createdAt')).toEqual([{ key: 'scene:a', at: 3, bytes: 7 }]);
  expect((await db.snapshots.get('5'))?.text).toBe('copia');
});

it('si la actualización se deshace, la 1.3.0 sigue abriendo la base ya migrada', async () => {
  const { db } = await import('@/services/storage/db');
  await db.open();
  db.close();
  const old = v5();
  expect((await old.table('messages').get('a')).text).toBe('Érase');
  old.close();
});
