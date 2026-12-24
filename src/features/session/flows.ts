import { CampaignConfig, Character } from '@/core/schemas/state';
import { SETTINGS } from '@/core/templates';
import { useSettings } from '@/store/settings';
import { db } from '@/services/storage/db';
import { kv } from '@/services/storage/prefs';
import { useSession } from '@/store/session';
import { LocalBackend } from './localBackend';
import { triggerDirector } from './turnService';
import { keyRing } from '@/store/runtime';
import { OPENING_ACTION } from '@/core/opening';
import { inherit, sequelConfig } from '@/core/sequel';
import { packKey } from '@/services/pack';
import { branchTitle, sliceUntil } from '@/core/branches';
import { paceFor, type Rhythm } from '@/core/hybrid';
import type { SessionBackend, SessionSnapshot } from './backend';

/** Identificador estable del dispositivo para partidas locales. */
/** Las mesas online (y la librería de Supabase) solo se descargan cuando se usan. */
const online = async () => {
  const [auth, remote] = await Promise.all([import('@/services/supabase/auth'), import('./remoteBackend')]);
  return { ...auth, ...remote };
};

export function deviceId(): string {
  let id = kv.getItem('bt.deviceId');
  if (!id) {
    id = crypto.randomUUID();
    kv.setItem('bt.deviceId', id);
  }
  return id;
}

const OPENING = OPENING_ACTION;

export async function createLocalCampaign(cfg: CampaignConfig, mode: 'solo' | 'passplay', chars: Character[], nickname: string, keep = true): Promise<void> {
  const id = crypto.randomUUID();
  const me = deviceId();
  await db.campaigns.put({ id, config: cfg, mode, playerIds: [me], updatedAt: Date.now() });
  for (const c of chars) {
    await db.characters.put({ ...c, ownerId: me, campaignId: id });
    if (keep) await db.myCharacters.put({ ...c, ownerId: me });
  }
  await useSession.getState().open(new LocalBackend(id, me));
  void triggerDirector({ id: me, name: nickname });
}

/** Partida de muestra: personaje hecho, guion local y sin clave. */
export async function createDemoCampaign(nickname: string): Promise<void> {
  const s = useSettings.getState();
  const cfg = CampaignConfig.parse({ title: 'La bodega cerrada', settingId: 'taberna-medieval', premise: 'Alguien se ha encerrado en la bodega de la Posada del Cuervo.', conflict: 'La guardia viene de camino.', tone: SETTINGS.find((t) => t.id === 'taberna-medieval')!.tone, length: 'breve', narrationModel: s.narrationModel, fastModel: s.fastModel, demo: true });
  const hero = Character.parse({ id: crypto.randomUUID(), ownerId: deviceId(), name: 'Vera Soto', concept: 'Mensajera que conoce todas las puertas de la ciudad', traits: { temple: 1, ingenio: 2, labia: 1, sigilo: 1, empatia: 0 } });
  await createLocalCampaign(cfg, 'solo', [hero], nickname, false);
}

export async function openLocalCampaign(id: string): Promise<void> {
  await useSession.getState().open(new LocalBackend(id, deviceId()));
}

export async function createOnlineCampaign(cfg: CampaignConfig, rhythm: Rhythm, build: (ownerId: string) => Character, nickname: string): Promise<void> {
  const { ensureSession, RemoteBackend, createRoom } = await online();
  const me = await ensureSession(nickname);
  // La mesa nace en sala de espera (started: false): no se llama a Gemini hasta que el anfitrión inicia.
  const room = await createRoom(cfg.title, paceFor(rhythm), { ...cfg, started: false, rhythm }, nickname);
  const backend = new RemoteBackend(room.id, me.id, nickname);
  const ch = { ...build(me.id), ownerId: me.id };
  await backend.saveCharacter(ch);
  await useSession.getState().open(backend);
  await backend.announceKey(keyRing.hasAny());
}

/** Iniciar partida (anfitrión): la sala pasa a activa y la escena inicial incorpora a todos los personajes presentes. */
export async function startRoomMatch(backend: SessionBackend, snap: SessionSnapshot, nickname: string): Promise<void> {
  const config = { ...snap.config, started: true };
  await backend.saveConfig(config);
  useSession.getState().apply({ table: 'config', row: config });
  const names = snap.characters.map((c) => c.name);
  const mine = snap.characters.find((c) => c.ownerId === backend.myId);
  await backend.postMessage({ campaignId: snap.campaignId, channel: 'ic', role: 'player', kind: 'msg', authorId: backend.myId, authorName: mine?.name ?? nickname, text: `${OPENING.text}${names.length ? ` Personajes en la mesa: ${names.join(', ')}.` : ''}`, visibility: 'public', recipientId: null, chapter: config.chapter });
  await backend.requestTurn();
}


export async function openRoom(roomId: string, nickname: string): Promise<{ needsCharacter: boolean; spectator: boolean }> {
  const { ensureSession, RemoteBackend } = await online();
  const me = await ensureSession(nickname);
  const backend = new RemoteBackend(roomId, me.id, nickname);
  await useSession.getState().open(backend);
  await backend.announceKey(keyRing.hasAny());
  const snap = useSession.getState().snap;
  const role = snap?.players.find((p) => p.id === me.id)?.role;
  return { needsCharacter: role !== 'spectator' && !snap?.characters.some((c) => c.ownerId === me.id), spectator: role === 'spectator' };
}

export async function joinByCode(code: string, nickname: string, spectator: boolean) {
  const { ensureSession, joinRoom } = await online();
  await ensureSession(nickname);
  const room = await joinRoom(code, nickname, spectator);
  return openRoom(room.id, nickname);
}

export async function addMyCharacter(ch: Character): Promise<void> {
  const { backend } = useSession.getState();
  if (!backend) return;
  await backend.saveCharacter(ch);
  useSession.getState().apply({ table: 'characters', row: ch });
  useSession.getState().setActive(ch.id);
  await backend.announceKey(keyRing.hasAny());
}

/** Rama "What If": copia la campaña hasta una escena y sigue desde ahí en una campaña nueva (estado actual de fichas, relojes y Lorebook). */
export async function branchCampaign(campaignId: string, messageId: string): Promise<string> {
  const row = await db.campaigns.get(campaignId);
  if (!row) throw new Error('Campaña no encontrada');
  const all = await db.messages.where('campaignId').equals(campaignId).toArray();
  const kept = sliceUntil(all, messageId);
  const n = (await db.campaigns.filter((c) => c.branchOf === campaignId).count()) + 1;
  const id = crypto.randomUUID();
  await db.campaigns.put({ ...row, id, config: { ...row.config, title: branchTitle(row.config.title, n) }, branchOf: campaignId, ended: false, archived: false, updatedAt: Date.now() });
  const [chars, clocks, ents] = await Promise.all([db.characters.where('campaignId').equals(campaignId).toArray(), db.clocks.where('campaignId').equals(campaignId).toArray(), db.entities.where('campaignId').equals(campaignId).toArray()]);
  await db.characters.bulkPut(chars.map((c) => ({ ...c, id: crypto.randomUUID(), campaignId: id })));
  await db.clocks.bulkPut(clocks.map((c) => ({ ...c, id: crypto.randomUUID(), campaignId: id })));
  await db.entities.bulkPut(ents.map((e) => ({ ...e, id: crypto.randomUUID(), campaignId: id })));
  await db.messages.bulkPut(kept.map((m) => ({ ...m, id: crypto.randomUUID(), campaignId: id })));
  return id;
}

/** Rebobinar: borra lo ocurrido después de una escena (solo partidas locales). */
export async function rewindCampaign(campaignId: string, messageId: string): Promise<void> {
  const all = await db.messages.where('campaignId').equals(campaignId).toArray();
  const keep = new Set(sliceUntil(all, messageId).map((m) => m.id));
  await db.messages.bulkDelete(all.filter((m) => !keep.has(m.id)).map((m) => m.id));
}

/** Segunda parte: mismo mundo y personajes, historia nueva. La campaña original no se toca. */
export async function sequelCampaign(campaignId: string): Promise<string> {
  const row = await db.campaigns.get(campaignId);
  if (!row) throw new Error('Campaña no encontrada');
  const [messages, chars, ents] = await Promise.all([db.messages.where('campaignId').equals(campaignId).toArray(), db.characters.where('campaignId').equals(campaignId).toArray(), db.entities.where('campaignId').equals(campaignId).toArray()]);
  const id = crypto.randomUUID();
  await db.campaigns.put({ ...row, id, config: sequelConfig(row.config, messages), branchOf: campaignId, ended: false, archived: false, updatedAt: Date.now() });
  for (const c of chars) {
    const heir = inherit(c, crypto.randomUUID());
    await db.characters.put({ ...heir, campaignId: id });
    const bag = kv.getItem(packKey(campaignId, c.id));
    if (bag) kv.setItem(packKey(id, heir.id), bag);
    const face = await db.images.get(c.portraitKey?.startsWith('portrait:') ? c.portraitKey : `portrait:${c.id}`);
    if (face) await db.images.put({ ...face, key: `portrait:${heir.id}` });
  }
  await db.entities.bulkPut(ents.filter((e) => e.active).map((e) => ({ ...e, id: crypto.randomUUID(), campaignId: id })));
  return id;
}
