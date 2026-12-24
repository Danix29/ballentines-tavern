import { classifyError, geminiGenerate } from '@/core/gemini/client';
import type { DirectorDeps } from '@/core/gemini/director';
import { runWithTurnLock, type RunOutcome } from '@/core/turnLock';
import type { Message } from '@/core/schemas/state';
import { log } from '@/core/logger';
import { useProfile } from '@/store/profile';
import { FALLBACK_SUGGESTION } from '@/core/models';
import { OPENING_ACTION } from '@/core/opening';
import { DirectorBusyError } from '@/core/gemini/director';
import { friendlyMessage } from '@/core/gemini/errors';
import { DEMO_SCENES, demoTurn, scenesPlayed } from '@/core/demo';
import { AbortedError, runWithPatience } from '@/core/patience';
import { keyRing, useRuntime } from '@/store/runtime';
import { useSession } from '@/store/session';
import { useSettings } from '@/store/settings';
import { showDraft } from './draft';
import { runDirectorTurn, summarize, type TurnInput } from './director';
import type { SessionBackend, SessionSnapshot } from './backend';

export const directorDeps = (signal?: AbortSignal, deadline?: number, onNarration?: (text: string) => void): DirectorDeps => ({ ring: keyRing, generate: geminiGenerate, signal, deadline, onNarration, onMetrics: (m) => useRuntime.getState().metric(m) });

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
  // Apertura fallida (0 escenas del Director): se regenera la escena inicial en vez de quedarse sin acciones.
  if (!lastNarr && actions.length === 0 && rolls.length === 0) actions = [OPENING_ACTION];
  return { actions, ooc, rollReport: rolls.length ? rolls.join('\n') : undefined };
}

/** Corte breve (cambio de wifi a datos): merece otro intento. Sin red declarada no se hace esperar a nadie. */
export const isBlip = (e: unknown): boolean => (e as Error | null)?.name !== 'AbortError' && classifyError(e) === 'network' && !(typeof navigator !== 'undefined' && navigator.onLine === false);

/** Estado actual si la partida sigue abierta. */
const currentOf = (backend: SessionBackend, fallback: SessionSnapshot) => (): SessionSnapshot => {
  const s = useSession.getState();
  return s.backend === backend && s.snap ? s.snap : fallback;
};

let summarizing = false;
/** Un resumen a la vez y sin retener el turno; lo que se salte se detecta en el siguiente. */
function inBackground(job: () => Promise<void>): void {
  if (summarizing) return;
  summarizing = true;
  void job().catch((e: Error) => log.warn('summary', e.message)).finally(() => { summarizing = false; });
}

/** Pone al día la memoria a petición de la mesa. Devuelve si ha escrito algún resumen. */
export async function updateMemory(): Promise<boolean> {
  const { backend, snap } = useSession.getState();
  if (!backend || !snap || summarizing) return false;
  summarizing = true;
  try {
    return await summarize(backend, currentOf(backend, snap), directorDeps(), snap.config.chapter, false);
  } finally {
    summarizing = false;
  }
}

let running = false;
let controller: AbortController | null = null;
// Los susurros OOC (modelo rápido, privados) van por su propio carril: no esperan al turno público ni lo bloquean.
let whisperRunning = false;
let whisperController: AbortController | null = null;
let userCancelled = false;
/** Presupuesto máximo de un turno: por debajo del TTL del Turn Lock (90 s). */
const TURN_BUDGET_MS = 80_000;

/** Arma el presupuesto del turno: aborta el intento en curso al vencer, para no exceder el TTL del Turn Lock. */
export function armBudget(ac: AbortController, ms: number = TURN_BUDGET_MS): () => void {
  const t = setTimeout(() => ac.abort(), ms);
  return () => clearTimeout(t);
}

export const isWhisperRunning = (): boolean => whisperRunning;

/** Cancela la espera/reintentos del Director en curso. */
export function cancelTurn(): void {
  userCancelled = true;
  controller?.abort();
  whisperController?.abort();
}

/** Dispara un turno del Director (con Turn Lock en salas online). */
export async function triggerDirector(me: { id: string; name: string }, extra?: Partial<TurnInput>): Promise<RunOutcome> {
  const { backend } = useSession.getState();
  const isWhisper = !!extra?.whisper;
  if (!backend || (isWhisper ? whisperRunning : running)) return 'busy';
  // Con narrador humano nadie llama a la IA: el turno queda a la espera de quien narra.
  if (backend.kind === 'local' && useSession.getState().snap?.config.humanGm) return 'done';
  // Muestra: guion local. Al terminarlo solo continúa si hay una clave con la que improvisar.
  const live = useSession.getState().snap;
  const played = live && backend.kind === 'local' && live.config.demo ? scenesPlayed(live.messages) : null;
  if (played !== null && (isWhisper || played >= DEMO_SCENES) && !keyRing.hasAny()) {
    useSession.getState().setBusy(false, isWhisper ? 'En la partida de muestra el Director no responde susurros: para eso hace falta una clave.' : 'La partida de muestra termina aquí. Añade una clave de Gemini para seguir con esta historia.');
    return 'failed_nokeys';
  }
  const ac = new AbortController();
  if (isWhisper) { whisperRunning = true; whisperController = ac; } else { running = true; userCancelled = false; controller = ac; }
  /** Un carril no apaga el indicador de ocupado mientras el otro siga activo. */
  const otherActive = () => (isWhisper ? running : whisperRunning);
  const signal = ac.signal;
  const budgetEnd = Date.now() + TURN_BUDGET_MS;
  const disarm = armBudget(ac);
  const store = useSession.getState();
  store.setBusy(true);
  useRuntime.getState().set({ lockState: backend.kind === 'remote' ? 'reclamando…' : 'local' });
  const work = async (): Promise<void | { endChapter?: boolean }> => {
    const snap = useSession.getState().snap;
    if (!snap) return;
    const input: TurnInput = { ...collectPendingInput(snap), ...extra };
    const active = snap.characters.find((c) => c.id === useSession.getState().activeCharacterId);
    if (input.actions.length === 0 && !input.rollReport && !input.whisper) {
      if (snap.messages.some((m) => m.role === 'narrator')) return;
      throw new Error('No hay acciones pendientes');
    }
    useRuntime.getState().set({ lockState: 'adquirido' });
    if (played !== null && played < DEMO_SCENES && !input.whisper) {
      if (typeof document !== 'undefined') await new Promise((r) => setTimeout(r, 900)); // da tiempo a leer lo que acabas de hacer
      input.scripted = demoTurn(played, active?.name ?? snap.characters[0]?.name ?? me.name, { action: input.actions.at(-1)?.text, roll: input.rollReport });
    }
    const live = !input.whisper && (useSettings.getState().liveNarration ?? true) ? showDraft : undefined;
    const turn = await runWithPatience(() => runDirectorTurn(backend, snap, directorDeps(signal, budgetEnd, live), { activeCharacterName: active?.name, ...input }, me, { latest: currentOf(backend, snap), background: backend.kind === 'local' ? inBackground : undefined }), {
      isRetryable: (e) => e instanceof DirectorBusyError || isBlip(e),
      signal,
      deadline: budgetEnd,
      onWait: (until) => useSession.getState().setWait(until),
    });
    if (turn.endChapter && !input.whisper && !input.scripted) {
      useProfile.getState().recordChapter();
      useProfile.getState().addTitle('Cronista de Capítulo');
    }
    return { endChapter: turn.endChapter && !input.whisper };
  };
  try {
    if (backend.kind === 'local' || extra?.whisper) {
      await work();
      if (!otherActive()) store.setBusy(false);
      return 'done';
    }
    const outcome = await runWithTurnLock(backend.lock, work);
    const msg: Partial<Record<RunOutcome, string>> = {
      failed_quota: `Cuota agotada en todas las claves. Prueba ${FALLBACK_SUGGESTION} en Ajustes o espera un rato.`,
      failed_model: `El modelo de narración no está disponible. Prueba ${FALLBACK_SUGGESTION} en Ajustes.`,
      failed_busy: `El Director sigue sin poder responder. Reintenta en un rato o prueba ${FALLBACK_SUGGESTION} en Ajustes.`,
      failed_nokeys: 'No hay ninguna API Key de Gemini configurada.',
      failed_error: 'El turno ha fallado. Puedes reintentarlo.',
    };
    store.setBusy(otherActive(), msg[outcome] ?? null);
    return outcome;
  } catch (e) {
    if (e instanceof AbortedError) {
      // Cancelación del jugador: silencio. Expiración del presupuesto de 80 s: mensaje claro.
      store.setBusy(otherActive(), userCancelled ? null : 'El Director ha tardado demasiado en responder. Puedes reintentarlo.');
      return 'failed_error';
    }
    log.error('turn', 'Turno fallido', (e as Error).message);
    store.setBusy(otherActive(), friendlyMessage(e));
    return 'failed_error';
  } finally {
    disarm();
    if (isWhisper) { whisperRunning = false; whisperController = null; } else { running = false; controller = null; showDraft(''); }
    if (!otherActive()) {
      useSession.getState().setWait(null);
      useRuntime.getState().set({ lockState: 'libre' });
    }
  }
}
