import { geminiGenerate } from '@/core/gemini/client';
import type { DirectorDeps } from '@/core/gemini/director';
import { runWithTurnLock, type RunOutcome } from '@/core/turnLock';
import type { Message } from '@/core/schemas/state';
import { log } from '@/core/logger';
import { useProfile } from '@/store/profile';
import { FALLBACK_SUGGESTION } from '@/core/models';
import { keyRing, useRuntime } from '@/store/runtime';
import { useSession } from '@/store/session';
import { runDirectorTurn, type TurnInput } from './director';
import type { SessionSnapshot } from './backend';

export const directorDeps = (): DirectorDeps => ({ ring: keyRing, generate: geminiGenerate, onMetrics: (m) => useRuntime.getState().metric(m) });

/** Reúne lo pendiente desde el último mensaje público del Director. */
export function collectPendingInput(snap: SessionSnapshot): TurnInput {
  const lastNarr = [...snap.messages].reverse().find((m) => m.role === 'narrator' && m.visibility === 'public' && m.kind === 'msg');
  const since = snap.messages.filter((m) => m.createdAt > (lastNarr?.createdAt ?? 0) && m.visibility === 'public');
  const ooc = since.filter((m) => m.channel === 'ooc' && m.role === 'player').map((m) => `${m.authorName}: ${m.text}`);
  const rolls = since.filter((m) => m.kind === 'roll').map((m) => m.text);
  let actions: { name: string; text: string }[];
  if (snap.room?.pace === 'asincrono' && snap.actions.length > 0) {
    actions = snap.actions.filter((a) => a.ready).map((a) => ({ name: a.name, text: a.text }));
  } else {
    actions = since.filter((m: Message) => m.channel === 'ic' && m.role === 'player' && m.kind === 'msg').map((m) => ({ name: m.authorName, text: m.text }));
  }
  return { actions, ooc, rollReport: rolls.length ? rolls.join('\n') : undefined };
}

let running = false;

/** Dispara un turno del Director (con Turn Lock en salas online). */
export async function triggerDirector(me: { id: string; name: string }, extra?: Partial<TurnInput>): Promise<RunOutcome> {
  const { backend } = useSession.getState();
  if (!backend || running) return 'busy';
  running = true;
  const store = useSession.getState();
  store.setBusy(true);
  useRuntime.getState().set({ lockState: backend.kind === 'remote' ? 'reclamando…' : 'local' });
  const work = async (): Promise<void | { endChapter?: boolean }> => {
    const snap = useSession.getState().snap;
    if (!snap) return;
    const input = { ...collectPendingInput(snap), ...extra };
    const active = snap.characters.find((c) => c.id === useSession.getState().activeCharacterId);
    if (input.actions.length === 0 && !input.rollReport && !input.whisper) throw new Error('No hay acciones pendientes');
    useRuntime.getState().set({ lockState: 'adquirido' });
    const turn = await runDirectorTurn(backend, snap, directorDeps(), { activeCharacterName: active?.name, ...input }, me);
    if (turn.endChapter && !input.whisper) {
      useProfile.getState().recordChapter();
      useProfile.getState().addTitle('Cronista de Capítulo');
    }
    return { endChapter: turn.endChapter && !input.whisper };
  };
  try {
    if (backend.kind === 'local' || extra?.whisper) {
      await work();
      store.setBusy(false);
      return 'done';
    }
    const outcome = await runWithTurnLock(backend.lock, work);
    const msg: Partial<Record<RunOutcome, string>> = {
      failed_quota: `Cuota agotada en todas las claves. Prueba ${FALLBACK_SUGGESTION} en Ajustes o espera un rato.`,
      failed_model: `El modelo de narración no está disponible. Prueba ${FALLBACK_SUGGESTION} en Ajustes.`,
      failed_nokeys: 'No hay ninguna API Key de Gemini configurada.',
      failed_error: 'El turno ha fallado. Puedes reintentarlo.',
    };
    store.setBusy(false, msg[outcome] ?? null);
    return outcome;
  } catch (e) {
    log.error('turn', 'Turno fallido', (e as Error).message);
    store.setBusy(false, (e as Error).message);
    return 'failed_error';
  } finally {
    running = false;
    useRuntime.getState().set({ lockState: 'libre' });
  }
}
