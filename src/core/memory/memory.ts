import type { CampaignConfig, Character, Clock, Message, WorldEntity } from '../schemas/state';
import { foldName } from '../names';

/** Estimación barata de tokens (~3.6 caracteres/token en castellano). */
export const estimateTokens = (text: string): number => Math.ceil(text.length / 3.6);

export const SUMMARY_BATCH = 10;
/** Máximo de mensajes por resumen: un atraso grande se pone al día en varias veces. */
export const SUMMARY_MAX = 80;

const isStory = (m: Message): boolean => m.kind === 'msg' || m.kind === 'roll';

export interface MemoryInput {
  messages: readonly Message[];
  entities: readonly WorldEntity[];
  recentTurns: number;
  /** Para turnos privados: id del jugador cuyos susurros se pueden incluir. */
  viewerId?: string;
}

/** Mensajes visibles para el contexto de IA (públicos IC + susurros propios si procede). */
export function contextMessages(messages: readonly Message[], viewerId?: string): Message[] {
  return messages.filter((m) => {
    if (m.channel === 'ooc' && m.visibility === 'public') return m.role === 'player'; // OOC público llega como nota al Director
    if (m.visibility === 'private') return !!viewerId && (m.authorId === viewerId || m.recipientId === viewerId);
    return true;
  });
}

export function splitMemory(input: MemoryInput) {
  const msgs = contextMessages(input.messages, input.viewerId).sort((a, b) => a.createdAt - b.createdAt);
  const summaries = msgs.filter((m) => m.kind === 'summary');
  const story = msgs.filter(isStory);
  const recent = story.slice(-input.recentTurns);
  return { summaries, recent, story };
}

/** Lorebook compacto: prioriza entidades mencionadas en el texto reciente y limita caracteres. */
export function buildLore(entities: readonly WorldEntity[], recentText: string, maxChars = 1800): string {
  const text = foldName(recentText);
  const scored = entities
    .filter((e) => e.active)
    .map((e) => ({ e, score: (text.includes(foldName(e.name)) ? 10 : 0) + (e.kind === 'hilo' ? 3 : 0) + (e.kind === 'npc' ? 1 : 0) }))
    .sort((a, b) => b.score - a.score);
  const lines: string[] = [];
  let used = 0;
  for (const { e } of scored) {
    const line = `- [${e.kind}] ${e.name}: ${e.summary}`;
    if (used + line.length > maxChars) continue;
    lines.push(line);
    used += line.length + 1;
  }
  return lines.join('\n');
}

export function formatMessage(m: Message): string {
  const tag = m.role === 'narrator' ? 'DIRECTOR' : m.channel === 'ooc' ? `OOC ${m.authorName}` : m.authorName;
  return `${tag}: ${m.text}`;
}

type Range = { from: number; to: number };
const byTime = (a: Message, b: Message) => a.createdAt - b.createdAt;

/** Tramos ya resumidos de un capítulo. Los resúmenes sin `covers` (hasta la 1.3.1) dejaban fuera la ventana reciente de su momento. */
function coveredRanges(story: readonly Message[], summaries: readonly Message[], recentTurns: number, closed: boolean): Range[] {
  let previous = -Infinity;
  return summaries.map((s) => {
    if (s.meta?.covers) return s.meta.covers;
    const before = story.filter((m) => m.createdAt <= s.createdAt);
    const last = closed ? before.at(-1) : before.at(-1 - recentTurns);
    const range = { from: closed ? 0 : previous, to: last?.createdAt ?? 0 };
    previous = s.createdAt;
    return range;
  });
}

function uncovered(messages: readonly Message[], recentTurns: number, chapter: number, closed: boolean): Message[] {
  const own = messages.filter((m) => m.chapter === chapter && m.visibility === 'public').sort(byTime);
  const story = own.filter(isStory);
  const ranges = coveredRanges(story, own.filter((m) => m.kind === 'summary'), recentTurns, closed);
  return story.filter((m) => !ranges.some((r) => m.createdAt >= r.from && m.createdAt <= r.to));
}

/** Mensajes fuera de la ventana reciente que ningún resumen cuenta todavía ([] si aún no compensa). */
export function pendingForSummary(messages: readonly Message[], recentTurns: number, chapter: number): Message[] {
  const story = messages.filter((m) => isStory(m) && m.visibility === 'public' && m.chapter === chapter).sort(byTime);
  const recent = new Set(story.slice(-recentTurns).map((m) => m.id));
  const older = uncovered(messages, recentTurns, chapter, false).filter((m) => !recent.has(m.id));
  return older.length >= SUMMARY_BATCH ? older : [];
}

export interface SummaryJob { chapter: number; messages: Message[]; covers: Range }

/** Próximo resumen que hace falta: primero capítulos cerrados con algo sin contar, luego el actual. `closing` lo cierra entero. */
export function nextSummary(messages: readonly Message[], recentTurns: number, chapter: number, closing = false): SummaryJob | null {
  const past = [...new Set(messages.map((m) => m.chapter))].filter((c) => c < chapter).sort((a, b) => a - b);
  const job = (ch: number, pending: Message[]): SummaryJob | null => {
    const part = pending.slice(0, SUMMARY_MAX);
    const [first, last] = [part[0], part.at(-1)];
    return first && last ? { chapter: ch, messages: part, covers: { from: first.createdAt, to: last.createdAt } } : null;
  };
  for (const ch of past) {
    const found = job(ch, uncovered(messages, recentTurns, ch, true));
    if (found) return found;
  }
  return job(chapter, closing ? uncovered(messages, recentTurns, chapter, false) : pendingForSummary(messages, recentTurns, chapter));
}

const summaryAt = (m: Message): number => m.meta?.covers?.from ?? m.createdAt;
/** Resúmenes en el orden en que ocurrió la historia, aunque alguno se escribiera tarde. */
export const orderSummaries = (summaries: readonly Message[]): Message[] => [...summaries].sort((a, b) => a.chapter - b.chapter || summaryAt(a) - summaryAt(b));

const KEEP_LAST = 4;
const firstSentence = (t: string): string => (/^.{1,160}?[.!?…](?=\s|$)/s.exec(t)?.[0] ?? t.slice(0, 160));

/** Resúmenes para el prompt con un tope de tamaño: enteros los últimos y los que vienen al caso; del resto, su primera frase. */
export function pickSummaries(summaries: readonly Message[], names: readonly string[], maxChars = 12_000): string {
  const ordered = orderSummaries(summaries);
  const full = ordered.map((m) => `[Cap. ${m.chapter}] ${m.text}`);
  const all = full.join('\n');
  if (all.length <= maxChars) return all;
  const wanted = names.map(foldName).filter(Boolean);
  const newest = ordered.map((_, i) => i).reverse();
  const relevant = (i: number) => { const t = foldName((ordered[i] as Message).text); return wanted.some((n) => t.includes(n)); };
  const priority = [...newest.slice(0, KEEP_LAST), ...newest.slice(KEEP_LAST).filter(relevant)];
  const out = new Map<number, string>();
  let used = 0;
  const take = (i: number, line: string, limit: number) => {
    if (out.has(i) || used + line.length + 1 > limit) return;
    out.set(i, line);
    used += line.length + 1;
  };
  // Los enteros usan dos tercios: así siempre queda sitio para recordar por encima el resto.
  for (const i of priority) take(i, full[i] as string, (maxChars * 2) / 3);
  for (const i of newest) take(i, `[Cap. ${(ordered[i] as Message).chapter}] ${firstSentence((ordered[i] as Message).text)}`, maxChars);
  return [...out].sort((a, b) => a[0] - b[0]).map(([, line]) => line).join('\n');
}

/** Estado del mundo para el prompt (derivado de mensajes y ajustes). */
export interface WorldExtras {
  clock?: string;
  reputation?: string;
  threads?: string[];
  split?: string;
  helps?: string;
  style?: string;
  /** Ritmo híbrido: quiénes actúan en esta ronda y quiénes acompañan en segundo plano. */
  presence?: string;
  /** Secretos por id de personaje que el Director puede conocer en este turno. */
  secrets?: Record<string, string>;
}

export interface PromptSections {
  world: string;
  summaries: string;
  recent: string;
  lore: string;
  state: string;
  tokensEstimate: number;
}

export function buildSections(
  input: MemoryInput,
  _config: CampaignConfig,
  characters: readonly Character[],
  clocks: readonly Clock[],
  world?: WorldExtras,
): PromptSections {
  const { summaries, recent } = splitMemory(input);
  const recentText = recent.map(formatMessage).join('\n');
  const mentioned = foldName(recentText);
  const summaryText = pickSummaries(summaries, input.entities.filter((e) => e.active && mentioned.includes(foldName(e.name))).map((e) => e.name));
  const lore = buildLore(input.entities, recentText + ' ' + characters.map((c) => c.name).join(' '));
  const state = [
    ...characters.map(
      (c) =>
        `PJ ${c.name} (${c.concept}) | ${Object.entries(c.traits).map(([k, v]) => `${k}${(v ?? 0) >= 0 ? '+' : ''}${v}`).join(' ')} | estrés ${c.stress}/10 | virtudes: ${c.quirks.filter((q) => q.kind === 'virtud').map((q) => q.name).join(', ') || '-'} | defectos: ${c.quirks.filter((q) => q.kind === 'defecto').map((q) => q.name).join(', ') || '-'} | vínculos: ${c.bonds.map((b) => `${b.name}(conf${b.trust}/afe${b.affection}/tem${b.fear})`).join(', ') || '-'} | cicatrices: ${c.scars.join('; ') || '-'} | hitos: ${c.milestones.join('; ') || '-'}${c.titles.length ? ` | títulos: ${c.titles.join(', ')}` : ''}${world?.secrets?.[c.id] ? ` | SECRETO (solo para el Director, no lo reveles a otros jugadores): ${world.secrets[c.id]}` : ''}`,
    ),
    ...clocks.map((c) => `Reloj "${c.name}" [${c.kind}] ${c.filled}/${c.segments}`),
  ].join('\n');
  const worldText = [
    world?.clock && `Momento del mundo: ${world.clock}`,
    world?.reputation && `Reputación por facción: ${world.reputation}`,
    world?.threads?.length ? `Hilos sueltos y promesas pendientes (rescátalos cuando encaje):\n${world.threads.map((t) => `- ${t}`).join('\n')}` : '',
    world?.split && `Grupo dividido (narra cada escena por separado, indicando el grupo): ${world.split}`,
    world?.helps && `Ayudas de compañeros sin gastar: ${world.helps}`,
    world?.style && `Estilo del narrador: ${world.style}`,
    world?.presence && `Presencia en la mesa: ${world.presence}`,
  ].filter(Boolean).join('\n');
  const tokensEstimate = estimateTokens([summaryText, recentText, lore, state, worldText].join('\n'));
  return { summaries: summaryText, recent: recentText, lore, state, world: worldText, tokensEstimate };
}
