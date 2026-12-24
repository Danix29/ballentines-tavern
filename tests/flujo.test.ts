import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEMO_SCENES, demoHint, demoTurn } from '@/core/demo';
import { createDemoCampaign, openLocalCampaign } from '@/features/session/flows';
import { cancelTurn, triggerDirector } from '@/features/session/turnService';
import { settingsFromFile, settingsToFile } from '@/features/settings/settingsFile';
import { importBackup, exportBackup } from '@/services/storage/backup';
import { exportCampaign, importCampaign } from '@/services/storage/campaignFile';
import { db } from '@/services/storage/db';
import { KEEP, autoSnapshot, backupDue, restoreSnapshot, takeSnapshot } from '@/services/storage/snapshots';
import { orphanImages, sizeText } from '@/services/storage/usage';
import { useSession } from '@/store/session';
import { DEFAULT_SETTINGS } from '@/store/settings';

const me = { id: 'yo', name: 'Dani' };
const snap = () => useSession.getState().snap!;
const scenes = () => snap().messages.filter((m) => m.role === 'narrator');
const until = async (ok: () => boolean) => { for (let i = 0; i < 200 && !ok(); i++) await new Promise((r) => setTimeout(r, 5)); expect(ok()).toBe(true); };
const say = (text: string, kind: 'msg' | 'roll' = 'msg') => useSession.getState().backend!.postMessage({ campaignId: snap().campaignId, channel: 'ic', role: kind === 'roll' ? 'system' : 'player', kind, authorId: me.id, authorName: 'Vera Soto', text, visibility: 'public', recipientId: null, chapter: snap().config.chapter });
const start = async () => { await createDemoCampaign('Dani'); await until(() => scenes().length === 1 && !useSession.getState().busy); };

beforeEach(async () => {
  cancelTurn();
  useSession.getState().close();
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('partida de principio a fin, sin clave ni red', () => {
  it('abre, actúa, tira, cierra el capítulo, sale y al volver sigue todo', async () => {
    await start();
    expect(scenes()[0]!.meta?.suggestedActions).toHaveLength(3);
    await say('Bajo a la bodega');
    await triggerDirector(me);
    expect(scenes().at(-1)!.meta?.rollRequest).toMatchObject({ trait: 'ingenio' });
    expect(snap().clocks).toMatchObject([{ kind: 'peligro', segments: 4, filled: 2 }]);
    await say('Vera Soto — Ingenio: [4] +2 = 6 · Fallo (cerrojo)', 'roll');
    await triggerDirector(me);
    expect(snap().characters[0]!.stress).toBe(1);
    expect(snap().clocks[0]!.filled).toBe(4);
    await say('Saco al muchacho por la trampilla');
    await triggerDirector(me);
    expect(scenes()).toHaveLength(DEMO_SCENES);
    expect(snap().config.chapter).toBe(2);
    const id = snap().campaignId;
    useSession.getState().close();
    await openLocalCampaign(id);
    expect(scenes()).toHaveLength(DEMO_SCENES);
    expect(snap().characters[0]!.milestones).toHaveLength(1);
    expect(useSession.getState().error).toBeNull();
  });
  it('acabado el guion y sin clave lo explica, no falla', async () => {
    await start();
    for (let i = 1; i < DEMO_SCENES; i++) { await say(`acción ${i}`); await triggerDirector(me); }
    await say('sigo');
    expect(await triggerDirector(me)).toBe('failed_nokeys');
    expect(useSession.getState().error).toContain('termina aquí');
    expect(useSession.getState().busy).toBe(false);
  });
  it('el personaje de muestra no se cuela en los tuyos', async () => {
    await start();
    expect(await db.myCharacters.count()).toBe(0);
  });
});

describe('guion y guía', () => {
  it('la tirada cambia lo que ocurre', () => {
    const win = demoTurn(2, 'Ana', { roll: 'x · Éxito (y)' });
    const lose = demoTurn(2, 'Ana', { roll: 'x · Fallo (y)' });
    expect(win.narration).not.toBe(lose.narration);
    expect(lose.stressChanges).toEqual([{ character: 'Ana', delta: 1 }]);
  });
  it('da un solo consejo por momento', () => {
    expect([demoHint(1, false).step, demoHint(2, true).step, demoHint(3, false).step, demoHint(4, false).end]).toEqual([1, 2, 3, true]);
  });
});

describe('campaña en un archivo', () => {
  it('se importa como copia independiente, con sus referencias e imágenes', async () => {
    await start();
    const { campaignId } = snap();
    const scene = scenes()[0]!;
    const hero = snap().characters[0]!;
    await db.images.bulkPut([{ key: `scene:${scene.id}`, blob: 'data:image/png;base64,AAAA', bytes: 4, createdAt: 1 }, { key: `portrait:${hero.id}`, blob: 'data:image/png;base64,BBBB', bytes: 4, createdAt: 1 }]);
    await useSession.getState().backend!.postMessage({ campaignId, channel: 'ooc', role: 'system', kind: 'system', authorId: me.id, authorName: 'x', text: 'Bravo', visibility: 'public', recipientId: null, chapter: 1, meta: { react: { to: scene.id, label: 'Bravo' } } });
    const title = await importCampaign(await exportCampaign(campaignId), 'otro-movil');
    expect(title).toBe('La bodega cerrada (copia)');
    const copy = (await db.campaigns.toArray()).find((c) => c.id !== campaignId)!;
    expect(copy.playerIds).toEqual(['otro-movil']);
    const msgs = await db.messages.where('campaignId').equals(copy.id).toArray();
    const newScene = msgs.find((m) => m.role === 'narrator')!;
    expect(newScene.id).not.toBe(scene.id);
    expect(msgs.find((m) => m.meta?.react)!.meta!.react!.to).toBe(newScene.id);
    expect(await db.images.get(`scene:${newScene.id}`)).toBeTruthy();
    const ch = (await db.characters.where('campaignId').equals(copy.id).toArray())[0]!;
    expect(ch.ownerId).toBe('otro-movil');
    expect(await db.images.get(`portrait:${ch.id}`)).toBeTruthy();
    expect((await db.messages.where('campaignId').equals(campaignId).count())).toBe(msgs.length);
  });
  it('rechaza basura e imágenes que no son datos sin escribir nada', async () => {
    await expect(importCampaign('{}', 'x')).rejects.toThrow('no es una campaña');
    await start();
    const bad = JSON.parse(await exportCampaign(snap().campaignId)) as { images: unknown[] };
    bad.images = [{ key: 'scene:x', blob: 'https://x.test/a.png', bytes: 1, createdAt: 1 }];
    await expect(importCampaign(JSON.stringify(bad), 'x')).rejects.toThrow('no es una campaña');
    expect(await db.campaigns.count()).toBe(1);
  });
});

describe('copias automáticas y espacio', () => {
  it('respeta la frecuencia y conserva solo las últimas', async () => {
    const day = 86_400_000;
    expect([backupDue('nunca', 0, day * 99), backupDue('diaria', 0, day), backupDue('semanal', 0, day * 6)]).toEqual([false, true, false]);
    expect(await takeSnapshot(1)).toBe(false);
    await start();
    for (let i = 1; i <= KEEP + 2; i++) await takeSnapshot(i);
    expect((await db.snapshots.orderBy('createdAt').primaryKeys())).toEqual(['3', '4', '5']);
    expect(await autoSnapshot('diaria', 6)).toBe(false);
  });
  it('restaura lo borrado y no se copia a sí misma', async () => {
    await start();
    await takeSnapshot(10);
    expect(await exportBackup()).not.toContain('"snapshots"');
    await db.messages.clear();
    await restoreSnapshot('10');
    expect(await db.messages.count()).toBeGreaterThan(0);
    await expect(restoreSnapshot('nada')).rejects.toThrow('ya no existe');
    await expect(importBackup('{}')).rejects.toThrow();
  });
  it('solo considera huérfanas las escenas y retratos sin dueño', async () => {
    await start();
    const row = (key: string) => ({ key, blob: 'data:', bytes: 10, createdAt: 1 });
    await db.images.bulkPut([row(`scene:${scenes()[0]!.id}`), row('scene:perdida'), row('portrait:perdido'), row('cover:mundo')]);
    expect((await orphanImages()).keys.sort()).toEqual(['portrait:perdido', 'scene:perdida']);
    expect([sizeText(10), sizeText(2_621_440)]).toEqual(['1 KB', '2,5 MB']);
  });
});

describe('ajustes en un archivo', () => {
  it('ida y vuelta sin claves aunque alguien las cuele en el estado', () => {
    const text = settingsToFile({ ...DEFAULT_SETTINGS, theme: 'bosque', geminiKeys: ['CLAVE-DE-PRUEBA'] } as never);
    expect(text).not.toMatch(/CLAVE|geminiKeys/);
    expect(settingsFromFile(text)).toMatchObject({ theme: 'bosque' });
  });
  it('descarta campos desconocidos, tipos cambiados y catálogos sin https', () => {
    const f = (settings: object) => settingsFromFile(JSON.stringify({ app: 'ballentines-tavern-settings', settings }));
    expect(f({ fontSize: 'grande', loco: 1, sound: true, diceTint: 'url(x)' })).toEqual({ sound: true });
    expect(f({ customCatalogUrls: ['http://a.test', 'https://b.test', 3] }).customCatalogUrls).toEqual(['https://b.test']);
    expect(() => settingsFromFile('[]')).toThrow('ajustes');
    expect(() => settingsFromFile('null')).toThrow('ajustes');
  });
});
