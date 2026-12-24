import { applyTurn, describeChanges } from '@/core/applyTurn';
import { generateSummary, generateTurn, type DirectorDeps } from '@/core/gemini/director';
import { buildSummaryPrompt, buildSystemPrompt, buildTurnPrompt } from '@/core/gemini/prompts';
import { buildSections, formatMessage, nextSummary, type WorldExtras } from '@/core/memory/memory';
import { computeReputation, computeWorldClock, formatWorldClock, pendingHelpFor } from '@/core/derive';
import type { Message } from '@/core/schemas/state';
import type { GeminiTurn } from '@/core/schemas/gemini';
import { sameName } from '@/core/names';
import { log } from '@/core/logger';
import { presenceSummary, rhythmOf } from '@/core/hybrid';
import { useSettings } from '@/store/settings';
import type { SessionBackend, SessionSnapshot } from './backend';

/** Efectos de estado del turno que se guardan en el mensaje (derivan reputación, reloj y línea evolutiva). */
export function turnEvents(turn: GeminiTurn): NonNullable<NonNullable<Message['meta']>['events']> | undefined {
  const ev = {
    reputation: turn.reputation.length ? turn.reputation : undefined,
    worldTime: turn.worldTime ? { hours: turn.worldTime.hours, weather: turn.worldTime.weather } : undefined,
    scars: turn.scars.length ? turn.scars : undefined,
    milestones: turn.milestones.length ? turn.milestones : undefined,
    titles: turn.titles.length ? turn.titles : undefined,
  };
  return Object.values(ev).some(Boolean) ? ev : undefined;
}

/** Contexto de mundo para el prompt: reloj, reputación, hilos, grupos y secretos (solo los que este dispositivo puede ver). */
export function worldExtras(snap: SessionSnapshot, viewerId?: string, meId = ''): WorldExtras {
  const rep = Object.entries(computeReputation(snap.messages)).map(([f, r]) => `${f} ${r.value >= 0 ? '+' : ''}${r.value}`).join(', ');
  const secrets: Record<string, string> = {};
  for (const c of snap.characters) {
    // Solo partidas en solitario o susurros del propio dueño: nunca se filtra el secreto a la mesa.
    if (c.secret && (snap.mode === 'solo' || (viewerId && c.ownerId === viewerId))) secrets[c.id] = c.secret;
  }
  return {
    clock: formatWorldClock(computeWorldClock(snap.messages, snap.config.worldStart)),
    reputation: rep || undefined,
    threads: snap.entities.filter((e) => e.kind === 'hilo' && e.active).map((e) => `${e.name}: ${e.summary}`),
    split: snap.config.split.length ? snap.config.split.map((g) => `${g.name}${g.location ? ` (${g.location})` : ''}: ${g.characterIds.map((id) => snap.characters.find((c) => c.id === id)?.name).filter(Boolean).join(', ')}`).join(' | ') : undefined,
    helps: snap.characters.filter((c) => pendingHelpFor(snap.messages, c.name)).map((c) => c.name).join(', ') || undefined,
    style: snap.config.narratorStyle || undefined,
    presence: presenceLine(snap, meId),
    secrets,
  };
}

function presenceLine(snap: SessionSnapshot, meId: string): string | undefined {
  if (!snap.room || rhythmOf(snap.config, snap.room.pace) !== 'hibrido') return undefined;
  const { active, background } = presenceSummary(snap.players, snap.online, meId);
  const label = (nick: string) => {
    const p = snap.players.find((x) => x.nickname === nick);
    const c = snap.characters.find((x) => x.ownerId === p?.id);
    return c ? c.name : nick;
  };
  return `activos ahora: ${active.map(label).join(', ') || 'nadie'}${background.length ? `; acompañan en segundo plano (no los bloquees; narra sus apariciones con ligereza): ${background.map(label).join(', ')}` : ''}`;
}

export interface TurnInput {
  /** Sub-escena (dividir al grupo) a la que pertenece este turno. */
  scene?: string;
  actions: { name: string; text: string }[];
  rollReport?: string;
  ooc?: string[];
  /** Susurro privado: se resuelve en el dispositivo del jugador, sin lock. */
  whisper?: { id: string; name: string; text: string };
  activeCharacterName?: string;
  /** Turno ya escrito (partida de muestra): no se llama a la IA. */
  scripted?: GeminiTurn;
}

export interface TurnOptions {
  /** Estado de la partida en este momento: mientras el Director escribe, la mesa puede haber cambiado cosas. */
  latest?: () => SessionSnapshot;
  /** Si se indica, el resumen se entrega aquí en vez de retrasar el final del turno. */
  background?: (job: () => Promise<void>) => void;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Ejecuta un turno completo del Director: prompt → Gemini → persistencia de narración y estado. */
export async function runDirectorTurn(backend: SessionBackend, snap: SessionSnapshot, deps: DirectorDeps, input: TurnInput, narrator: { id: string; name: string }, { latest = () => snap, background }: TurnOptions = {}): Promise<GeminiTurn> {
  const { config } = snap;
  const viewerId = input.whisper?.id;
  // Los modelos de Ajustes mandan sobre lo guardado en la campaña: el cambio se aplica al instante a partidas en curso.
  const settings = useSettings.getState();
  const fast = settings.fastModel || config.fastModel;
  const mainModel = input.whisper ? fast : settings.narrationModel || config.narrationModel;
  const sections = buildSections({ messages: snap.messages, entities: snap.entities, recentTurns: config.recentTurns, viewerId }, config, snap.characters, snap.clocks, worldExtras(snap, viewerId, narrator.id));
  const turn = input.scripted ?? await generateTurn(
    deps,
    {
      model: mainModel,
      system: buildSystemPrompt(config),
      prompt: buildTurnPrompt({ sections, actions: input.actions, rollReport: input.rollReport, ooc: input.ooc, privateWhisper: input.whisper, chapter: config.chapter }),
      temperature: 0.95,
    },
    fast,
  );

  const isPrivate = !!input.whisper;
  await backend.postMessage({
    campaignId: snap.campaignId,
    channel: isPrivate ? 'ooc' : 'ic', // la respuesta a un susurro se lee en la misma pestaña donde se hizo
    role: 'narrator',
    kind: 'msg',
    authorId: narrator.id,
    authorName: 'Director',
    text: turn.narration,
    visibility: isPrivate ? 'private' : 'public',
    recipientId: isPrivate ? (input.whisper?.id ?? null) : null,
    chapter: config.chapter,
    meta: { rollRequest: turn.rollRequest ?? undefined, suggestedActions: turn.suggestedActions, events: isPrivate ? undefined : turnEvents(turn), scene: input.scene },
  });

  // Los susurros no mutan el estado compartido (evita filtrar secretos a la mesa).
  if (!isPrivate) {
    const { characters, clocks, entities } = latest(); // no `snap`: pisaría lo editado durante el turno
    const before = { characters, clocks, entities };
    const after = applyTurn(before, turn, input.activeCharacterName);
    await Promise.all([
      ...after.clocks.filter((c, i) => !same(c, before.clocks[i])).map((c) => backend.saveClock(c)),
      ...after.entities.filter((e, i) => !same(e, before.entities[i])).map((e) => backend.saveEntity(e)),
      ...after.characters.filter((c, i) => !same(c, before.characters[i])).map((c) => backend.saveCharacter(c)),
    ]);
    const events = describeChanges(before, after);
    if (events.length) {
      await backend.postMessage({ campaignId: snap.campaignId, channel: 'ic', role: 'system', kind: 'system', authorId: backend.myId, authorName: 'Crónica', text: events.join(' · '), visibility: 'public', recipientId: null, chapter: config.chapter });
    }
    // En salas remotas el capítulo lo incrementa release_ai_turn(p_end_chapter) de forma atómica (el titular del lock puede no ser el anfitrión).
    if (turn.endChapter && backend.kind === 'local') await backend.saveConfig({ ...latest().config, chapter: config.chapter + 1 });
    if (!input.scripted) {
      const job = () => summarize(backend, latest, deps, config.chapter, turn.endChapter).then(() => undefined);
      if (background) background(job);
      else await job();
    }
  }
  return turn;
}

/** Condensa lo que haga falta. Si falla no se pierde nada: lo que quede sin contar se detecta en el turno siguiente. */
export async function summarize(backend: SessionBackend, latest: () => SessionSnapshot, deps: DirectorDeps, chapter: number, closing: boolean): Promise<boolean> {
  const snap = latest();
  const job = nextSummary(snap.messages, snap.config.recentTurns, chapter, closing);
  if (!job) return false;
  try {
    const { system, prompt } = buildSummaryPrompt(job.messages.map(formatMessage), job.chapter);
    const res = await generateSummary(deps, { model: useSettings.getState().fastModel || snap.config.fastModel, system, prompt, temperature: 0.3 });
    await backend.postMessage({
      campaignId: snap.campaignId, channel: 'ic', role: 'system', kind: 'summary', authorId: backend.myId, authorName: 'Crónica',
      text: res.summary, visibility: 'public', recipientId: null, chapter: job.chapter, meta: { covers: job.covers },
    });
    const known = latest().entities;
    for (const ne of res.newEntities) {
      if (known.some((e) => e.kind === ne.kind && sameName(e.name, ne.name))) continue;
      await backend.saveEntity({ id: crypto.randomUUID(), kind: ne.kind, name: ne.name, summary: ne.summary, active: true });
    }
    return true;
  } catch (e) {
    log.warn('summary', 'Resumen omitido (se reintentará)', (e as Error).message);
    return false;
  }
}
