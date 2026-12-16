import { keyRing } from '@/store/runtime';
import { useSession } from '@/store/session';
import { ensureSession } from '@/services/supabase/auth';
import { RemoteBackend, createRoom } from '@/features/session/remoteBackend';
import type { SessionSnapshot } from '@/features/session/backend';
import { LOCK_TTL_SECONDS } from '@/core/turnLock';

const HISTORY = 40;

/**
 * Abre una sala online a partir de una partida local (que queda intacta en el dispositivo).
 * La narración anterior solo puede subirse teniendo el turno de IA, por las políticas de la base de datos.
 */
export async function openProjectionRoom(snap: SessionSnapshot, nickname: string): Promise<void> {
  const me = await ensureSession(nickname);
  const room = await createRoom(snap.config.title, 'asincrono', { ...snap.config, started: true, rhythm: 'esperar' }, nickname);
  const backend = new RemoteBackend(room.id, me.id, nickname);
  for (const c of snap.characters) await backend.saveCharacter({ ...c, id: crypto.randomUUID(), ownerId: me.id });
  await backend.requestTurn();
  const lock = await backend.lock.claim(LOCK_TTL_SECONDS);
  try {
    const history = snap.messages.filter((m) => m.visibility === 'public' && m.channel === 'ic').slice(-HISTORY);
    for (const m of history) {
      if (m.role === 'narrator' && !lock.granted) continue;
      await backend.postMessage({ campaignId: room.id, channel: 'ic', role: m.role, kind: m.kind, authorId: me.id, authorName: m.authorName, text: m.text, visibility: 'public', recipientId: null, chapter: m.chapter, meta: m.meta });
    }
  } finally {
    if (lock.granted) await backend.lock.release(true).catch(() => undefined); // no ocultar el error original si cae la red
  }
  await useSession.getState().open(backend);
  await backend.announceKey(keyRing.hasAny());
}
