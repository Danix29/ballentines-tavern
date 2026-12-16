import type { CampaignConfig, Character, Clock, Message, WorldEntity } from '../schemas/state';

/** Estimación barata de tokens (~3.6 caracteres/token en castellano). */
export const estimateTokens = (text: string): number => Math.ceil(text.length / 3.6);

export const SUMMARY_BATCH = 10;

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
  const lower = recentText.toLowerCase();
  const scored = entities
    .filter((e) => e.active)
    .map((e) => ({ e, score: (lower.includes(e.name.toLowerCase()) ? 10 : 0) + (e.kind === 'hilo' ? 3 : 0) + (e.kind === 'npc' ? 1 : 0) }))
    .sort((a, b) => b.score - a.score);
  const lines: string[] = [];
  let used = 0;
  for (const { e } of scored) {
    const line = `- [${e.kind}] ${e.name}: ${e.summary}`;
    if (used + line.length > maxChars) break;
    lines.push(line);
    used += line.length + 1;
  }
  return lines.join('\n');
}

export function formatMessage(m: Message): string {
  const tag = m.role === 'narrator' ? 'DIRECTOR' : m.channel === 'ooc' ? `OOC ${m.authorName}` : m.authorName;
  return `${tag}: ${m.text}`;
}

/** Mensajes antiguos sin resumir, listos para condensar (devuelve [] si aún no compensa). */
export function pendingForSummary(messages: readonly Message[], recentTurns: number, chapter: number): Message[] {
  const story = messages.filter((m) => isStory(m) && m.visibility === 'public' && m.chapter === chapter).sort((a, b) => a.createdAt - b.createdAt);
  const lastSummaryAt = Math.max(0, ...messages.filter((m) => m.kind === 'summary' && m.chapter === chapter).map((m) => m.createdAt));
  const older = story.slice(0, Math.max(0, story.length - recentTurns)).filter((m) => m.createdAt > lastSummaryAt);
  return older.length >= SUMMARY_BATCH ? older : [];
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
  const summaryText = summaries.map((s) => `[Cap. ${s.chapter}] ${s.text}`).join('\n');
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
