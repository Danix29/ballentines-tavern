/** Sucesos programados del mundo y la próxima sesión de la mesa. */
export interface WorldEvent { day: number; title: string }

export function addEvent(list: readonly WorldEvent[], day: number, raw: string): WorldEvent[] {
  const title = raw.trim().slice(0, 120);
  if (!title || !Number.isFinite(day) || day < 1) return [...list];
  return [...list, { day: Math.trunc(day), title }].sort((a, b) => a.day - b.day).slice(-30);
}

export const eventRules = (events: readonly WorldEvent[] = []): string =>
  events.length ? `CALENDARIO DEL MUNDO (haz que ocurra cuando llegue ese día, sin anunciarlo antes): ${events.map((e) => `día ${e.day}: ${e.title}`).join('; ')}.` : '';

const pad = (n: number) => String(n).padStart(2, '0');
const stamp = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
const escapeIcs = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');

/** Invitación .ics de 3 horas con aviso una hora antes; null si la fecha no es válida. */
export function sessionIcs(title: string, when: string, uid: string): string | null {
  const start = new Date(when);
  if (Number.isNaN(start.getTime())) return null;
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ballentines Tavern//ES', 'BEGIN:VEVENT', `UID:${uid}@ballentines`, `DTSTAMP:${stamp(start)}`,
    `DTSTART:${stamp(start)}`, `DTEND:${stamp(new Date(start.getTime() + 3 * 3_600_000))}`, `SUMMARY:${escapeIcs(`Partida: ${title}`)}`,
    'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', 'DESCRIPTION:Hay partida', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}
