import type { CampaignConfig, Character } from '@/core/schemas/state';
import { db } from '@/services/storage/db';
import { kv } from '@/services/storage/prefs';
import { ensureSession } from '@/services/supabase/auth';
import { useSession } from '@/store/session';
import { LocalBackend } from './localBackend';
import { RemoteBackend, createRoom, joinRoom } from './remoteBackend';
import { triggerDirector } from './turnService';
import { keyRing } from '@/store/runtime';

/** Identificador estable del dispositivo para partidas locales. */
export function deviceId(): string {
  let id = kv.getItem('bt.deviceId');
  if (!id) {
    id = crypto.randomUUID();
    kv.setItem('bt.deviceId', id);
  }
  return id;
}

const OPENING = { name: 'Sistema', text: 'Comienza la aventura. Describe la escena inicial en la taberna Ballentine\'s, presenta el conflicto sin resolverlo y deja a los personajes ante su primera decisión.' };

export async function createLocalCampaign(cfg: CampaignConfig, mode: 'solo' | 'passplay', chars: Character[], nickname: string): Promise<void> {
  const id = crypto.randomUUID();
  const me = deviceId();
  await db.campaigns.put({ id, config: cfg, mode, playerIds: [me], updatedAt: Date.now() });
  for (const c of chars) {
    await db.characters.put({ ...c, ownerId: me, campaignId: id });
    await db.myCharacters.put({ ...c, ownerId: me });
  }
  await useSession.getState().open(new LocalBackend(id, me));
  void triggerDirector({ id: me, name: nickname }, { actions: [OPENING] });
}

export async function openLocalCampaign(id: string): Promise<void> {
  await useSession.getState().open(new LocalBackend(id, deviceId()));
}

export async function createOnlineCampaign(cfg: CampaignConfig, pace: 'directo' | 'asincrono', build: (ownerId: string) => Character, nickname: string): Promise<void> {
  const me = await ensureSession(nickname);
  const room = await createRoom(cfg.title, pace, cfg, nickname);
  const backend = new RemoteBackend(room.id, me.id, nickname);
  const ch = { ...build(me.id), ownerId: me.id };
  await backend.saveCharacter(ch);
  await useSession.getState().open(backend);
  await announceAndStart(backend, ch);
}

async function announceAndStart(backend: RemoteBackend, ch: Character) {
  await backend.announceKey(keyRing.hasAny());
  const snap = useSession.getState().snap;
  if (!snap) return;
  await backend.postMessage({ campaignId: snap.campaignId, channel: 'ic', role: 'player', kind: 'msg', authorId: backend.myId, authorName: ch.name, text: OPENING.text, visibility: 'public', recipientId: null, chapter: snap.config.chapter });
  await backend.requestTurn();
}

export async function openRoom(roomId: string, nickname: string): Promise<{ needsCharacter: boolean; spectator: boolean }> {
  const me = await ensureSession(nickname);
  const backend = new RemoteBackend(roomId, me.id, nickname);
  await useSession.getState().open(backend);
  await backend.announceKey(keyRing.hasAny());
  const snap = useSession.getState().snap;
  const role = snap?.players.find((p) => p.id === me.id)?.role;
  return { needsCharacter: role !== 'spectator' && !snap?.characters.some((c) => c.ownerId === me.id), spectator: role === 'spectator' };
}

export async function joinByCode(code: string, nickname: string, spectator: boolean) {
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
