import type { CampaignConfig, Message } from './schemas/state';

/** Estado derivado de los mensajes del Director (sincronizado vía campaign_messages.meta): igual en todos los dispositivos. */
const narrator = (m: Message) => m.role === 'narrator' && m.visibility === 'public' && m.kind === 'msg';

export interface Reputation { value: number; rumors: string[] }
export function computeReputation(messages: readonly Message[]): Record<string, Reputation> {
  const out: Record<string, Reputation> = {};
  for (const m of messages.filter(narrator)) {
    for (const r of m.meta?.events?.reputation ?? []) {
      const cur = (out[r.faction] ??= { value: 0, rumors: [] });
      cur.value = Math.max(-10, Math.min(10, cur.value + r.delta));
      if (r.rumor) cur.rumors.push(r.rumor);
    }
  }
  return out;
}

export interface WorldClock { day: number; hour: number; weather: string }
export function computeWorldClock(messages: readonly Message[], start: CampaignConfig['worldStart'] = { day: 1, hour: 18, weather: 'despejado' }): WorldClock {
  let minutes = Math.round(start.hour * 60);
  let day = start.day;
  let weather = start.weather;
  for (const m of messages.filter(narrator)) {
    const t = m.meta?.events?.worldTime;
    if (!t) continue;
    minutes += Math.round(t.hours * 60);
    if (t.weather) weather = t.weather;
  }
  day += Math.floor(minutes / 1440);
  return { day, hour: (minutes % 1440) / 60, weather };
}
export const dayPeriod = (hour: number): string => (hour < 6 ? 'madrugada' : hour < 12 ? 'mañana' : hour < 15 ? 'mediodía' : hour < 20 ? 'tarde' : 'noche');
/** Versión corta para la cabecera móvil (sin clima, que queda en el panel del mundo). */
export const formatClockShort = (c: WorldClock): string => `Día ${c.day} ${String(Math.floor(c.hour)).padStart(2, '0')}:${String(Math.round((c.hour % 1) * 60) % 60).padStart(2, '0')}`;

export const formatWorldClock = (c: WorldClock): string => `Día ${c.day} · ${String(Math.floor(c.hour)).padStart(2, '0')}:${String(Math.round((c.hour % 1) * 60)).padStart(2, '0')} (${dayPeriod(c.hour)}) · ${c.weather}`;

export type TimelineKind = 'escena' | 'decision' | 'tirada' | 'resumen';
export interface TimelineItem { id: string; at: number; chapter: number; kind: TimelineKind; author: string; text: string }
export interface TimelineFilter { chapter?: number; entity?: string; kind?: TimelineKind }

export function buildTimeline(messages: readonly Message[], f: TimelineFilter = {}): TimelineItem[] {
  const items: TimelineItem[] = [];
  for (const m of messages) {
    if (m.visibility === 'private') continue;
    const kind: TimelineKind | null = m.kind === 'summary' ? 'resumen' : m.kind === 'roll' ? 'tirada' : narrator(m) ? 'escena' : m.role === 'player' && m.channel === 'ic' && m.kind === 'msg' ? 'decision' : null;
    if (!kind) continue;
    items.push({ id: m.id, at: m.createdAt, chapter: m.chapter, kind, author: m.authorName, text: m.text });
  }
  const ent = f.entity?.trim().toLowerCase();
  return items
    .filter((i) => (f.chapter === undefined || i.chapter === f.chapter) && (!f.kind || i.kind === f.kind) && (!ent || i.text.toLowerCase().includes(ent)))
    .sort((a, b) => a.at - b.at);
}

export interface EvolutionChapter { chapter: number; summary?: string; items: { kind: 'cicatriz' | 'hito' | 'titulo' | 'reputacion'; text: string }[] }
/** Línea evolutiva de un personaje desde el capítulo 1: resumen de cada capítulo y sus cicatrices, hitos y títulos. */
export function buildEvolution(messages: readonly Message[], characterName: string): EvolutionChapter[] {
  const same = (a: string) => a.trim().toLowerCase() === characterName.trim().toLowerCase();
  const byChapter = new Map<number, EvolutionChapter>();
  const get = (c: number) => byChapter.get(c) ?? (byChapter.set(c, { chapter: c, items: [] }), byChapter.get(c)!);
  for (const m of messages) {
    if (m.kind === 'summary') get(m.chapter).summary = m.text;
    const ev = m.meta?.events;
    if (!ev || !narrator(m)) continue;
    for (const s of ev.scars ?? []) if (same(s.character)) get(m.chapter).items.push({ kind: 'cicatriz', text: s.text });
    for (const s of ev.milestones ?? []) if (same(s.character)) get(m.chapter).items.push({ kind: 'hito', text: s.text });
    for (const s of ev.titles ?? []) if (same(s.character)) get(m.chapter).items.push({ kind: 'titulo', text: s.title });
  }
  return [...byChapter.values()].sort((a, b) => a.chapter - b.chapter);
}

export interface PollView { id: string; question: string; options: string[]; votes: number[]; voters: number }
export function polls(messages: readonly Message[]): PollView[] {
  const out = new Map<string, PollView>();
  for (const m of messages) if (m.meta?.poll) out.set(m.meta.poll.id, { ...m.meta.poll, votes: m.meta.poll.options.map(() => 0), voters: 0 });
  const last = new Map<string, number>(); // un voto por jugador y encuesta (el último)
  for (const m of messages) {
    const v = m.meta?.vote;
    if (!v || !out.has(v.pollId)) continue;
    last.set(`${v.pollId}|${m.authorId}`, v.option);
  }
  for (const [k, option] of last) {
    const p = out.get(k.split('|')[0] as string)!;
    if (option >= 0 && option < p.votes.length) {
      p.votes[option] = (p.votes[option] as number) + 1;
      p.voters++;
    }
  }
  return [...out.values()];
}

/** ¿Tiene `characterName` una ayuda de un compañero sin gastar? (se consume con su siguiente tirada). */
export function pendingHelpFor(messages: readonly Message[], characterName: string): boolean {
  const same = (a: string) => a.trim().toLowerCase() === characterName.trim().toLowerCase();
  let helped = false;
  for (const m of messages) {
    if (m.meta?.help && same(m.meta.help.to)) helped = true;
    else if (m.kind === 'roll' && same(m.authorName)) helped = false;
  }
  return helped;
}

/** Sub-escena del jugador (dividir al grupo): grupo al que pertenece su personaje. */
export const sceneFor = (split: CampaignConfig['split'], characterId: string | undefined): string | undefined => split.find((g) => g.characterIds.includes(characterId ?? ''))?.id;
