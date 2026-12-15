import { applyTurn, describeChanges } from '@/core/applyTurn';
import { generateSummary, generateTurn, type DirectorDeps } from '@/core/gemini/director';
import { buildSummaryPrompt, buildSystemPrompt, buildTurnPrompt } from '@/core/gemini/prompts';
import { buildSections, formatMessage, pendingForSummary } from '@/core/memory/memory';
import type { GeminiTurn } from '@/core/schemas/gemini';
import { log } from '@/core/logger';
import type { SessionBackend, SessionSnapshot } from './backend';

export interface TurnInput {
  actions: { name: string; text: string }[];
  rollReport?: string;
  ooc?: string[];
  /** Susurro privado: se resuelve en el dispositivo del jugador, sin lock. */
  whisper?: { id: string; name: string; text: string };
  activeCharacterName?: string;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Ejecuta un turno completo del Director: prompt → Gemini → persistencia de narración y estado. */
export async function runDirectorTurn(backend: SessionBackend, snap: SessionSnapshot, deps: DirectorDeps, input: TurnInput, narrator: { id: string; name: string }): Promise<GeminiTurn> {
  const { config } = snap;
  const viewerId = input.whisper?.id;
  const sections = buildSections({ messages: snap.messages, entities: snap.entities, recentTurns: config.recentTurns, viewerId }, config, snap.characters, snap.clocks);
  const turn = await generateTurn(
    deps,
    {
      model: config.narrationModel,
      system: buildSystemPrompt(config),
      prompt: buildTurnPrompt({ sections, actions: input.actions, rollReport: input.rollReport, ooc: input.ooc, privateWhisper: input.whisper, chapter: config.chapter }),
      temperature: 0.95,
    },
    config.fastModel,
  );

  const isPrivate = !!input.whisper;
  await backend.postMessage({
    campaignId: snap.campaignId,
    channel: 'ic',
    role: 'narrator',
    kind: 'msg',
    authorId: narrator.id,
    authorName: 'Director',
    text: turn.narration,
    visibility: isPrivate ? 'private' : 'public',
    recipientId: isPrivate ? (input.whisper?.id ?? null) : null,
    chapter: config.chapter,
    meta: { rollRequest: turn.rollRequest ?? undefined, suggestedActions: turn.suggestedActions },
  });

  // Los susurros no mutan el estado compartido (evita filtrar secretos a la mesa).
  if (!isPrivate) {
    const before = { characters: snap.characters, clocks: snap.clocks, entities: snap.entities };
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
    await maybeSummarize(backend, snap, deps, turn.endChapter);
    // En salas remotas el capítulo lo incrementa release_ai_turn(p_end_chapter) de forma atómica (el titular del lock puede no ser el anfitrión).
    if (turn.endChapter && backend.kind === 'local') await backend.saveConfig({ ...config, chapter: config.chapter + 1 });
  }
  return turn;
}

async function maybeSummarize(backend: SessionBackend, snap: SessionSnapshot, deps: DirectorDeps, force: boolean) {
  const { config } = snap;
  const pending = force
    ? snap.messages.filter((m) => m.kind === 'msg' && m.visibility === 'public' && m.chapter === config.chapter)
    : pendingForSummary(snap.messages, config.recentTurns, config.chapter);
  if (pending.length === 0) return;
  try {
    const { system, prompt } = buildSummaryPrompt(pending.map(formatMessage), config.chapter);
    const res = await generateSummary(deps, { model: config.fastModel, system, prompt, temperature: 0.3 });
    await backend.postMessage({
      campaignId: snap.campaignId, channel: 'ic', role: 'system', kind: 'summary', authorId: backend.myId, authorName: 'Crónica',
      text: res.summary, visibility: 'public', recipientId: null, chapter: config.chapter,
    });
    for (const ne of res.newEntities) {
      if (snap.entities.some((e) => e.kind === ne.kind && e.name.toLowerCase() === ne.name.toLowerCase())) continue;
      await backend.saveEntity({ id: crypto.randomUUID(), kind: ne.kind, name: ne.name, summary: ne.summary, active: true });
    }
  } catch (e) {
    log.warn('summary', 'Resumen omitido (se reintentará)', (e as Error).message);
  }
}
