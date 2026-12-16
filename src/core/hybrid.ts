import type { CampaignConfig, Message } from './schemas/state';

export type Rhythm = 'hibrido' | 'directo' | 'esperar';
export const RHYTHM_LABEL: Record<Rhythm, string> = { hibrido: 'Híbrido', directo: 'Directo', esperar: 'Esperar a todos' };
export const RHYTHM_HINT: Record<Rhythm, string> = {
  hibrido: 'Avanza en cuanto actúan los conectados; quien está fuera se pone al día después',
  directo: 'El Director responde a cada acción al momento',
  esperar: 'La ronda se resuelve cuando han respondido todos (o el anfitrión la fuerza)',
};

/** Columna rooms.pace (solo admite 'directo' | 'asincrono'): el híbrido vive en config.rhythm y usa pace 'directo'. */
export const paceFor = (r: Rhythm): 'directo' | 'asincrono' => (r === 'esperar' ? 'asincrono' : 'directo');
export const rhythmOf = (config: Pick<CampaignConfig, 'rhythm'>, pace: 'directo' | 'asincrono'): Rhythm => config.rhythm ?? (pace === 'asincrono' ? 'esperar' : 'directo');

/** Sala de espera: solo si la campaña se creó sin iniciar y aún no hay ningún mensaje (las antiguas cuentan como iniciadas). */
export const lobbyActive = (config: Pick<CampaignConfig, 'started'>, messageCount: number): boolean => config.started === false && messageCount === 0;

interface P { id: string; role: 'host' | 'player' | 'spectator' }
/** Jugadores que cuentan en esta ronda: activos (no espectadores) y conectados ahora; uno mismo siempre cuenta. */
export const activeIds = (players: readonly P[], online: readonly string[], meId: string): string[] =>
  players.filter((p) => p.role !== 'spectator' && (p.id === meId || online.includes(p.id))).map((p) => p.id);

/**
 * Híbrido: la ronda se resuelve cuando TODOS los conectados han actuado desde la última escena del Director.
 * Los desconectados no bloquean nunca; acompañan en segundo plano y actúan en la siguiente ronda.
 */
export function hybridReady(messages: readonly Message[], players: readonly P[], online: readonly string[], meId: string): boolean {
  const sorted = [...messages].sort((a, b) => a.createdAt - b.createdAt);
  const lastNarr = [...sorted].reverse().find((m) => m.role === 'narrator' && m.visibility === 'public' && m.kind === 'msg');
  const acted = new Set(sorted.filter((m) => m.createdAt > (lastNarr?.createdAt ?? 0) && m.role === 'player' && m.channel === 'ic' && m.kind === 'msg').map((m) => m.authorId));
  const need = activeIds(players, online, meId);
  return need.length > 0 && need.every((id) => acted.has(id));
}

export function presenceSummary(players: readonly (P & { nickname: string })[], online: readonly string[], meId: string): { active: string[]; background: string[] } {
  const act = new Set(activeIds(players, online, meId));
  const nonSpec = players.filter((p) => p.role !== 'spectator');
  return { active: nonSpec.filter((p) => act.has(p.id)).map((p) => p.nickname), background: nonSpec.filter((p) => !act.has(p.id)).map((p) => p.nickname) };
}
