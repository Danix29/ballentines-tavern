import type { Message } from './schemas/state';

export interface SessionIndex {
  /** Última narración pública (mensaje normal). */
  lastScene?: Message;
  /** Última intervención pública del Director, de cualquier tipo. */
  lastNarration?: Message;
  /** Último mensaje público en personaje. */
  lastIc?: Message;
  sceneCount: number;
  scenesIn: (chapter: number) => number;
  /** ¿Hay una tirada posterior a la última escena? */
  rolledSinceScene: boolean;
  /** Momento del último efecto de sonido del anfitrión (0 = ninguno). */
  lastSfxAt: number;
}

const cache = new WeakMap<readonly Message[], SessionIndex>();

/** Todo lo que la partida consulta de sus mensajes, en una sola pasada y una vez por lista. */
export function indexMessages(messages: readonly Message[]): SessionIndex {
  const hit = cache.get(messages);
  if (hit) return hit;
  const chapters = new Map<number, number>();
  let lastRoll = -1;
  const x: SessionIndex = { sceneCount: 0, scenesIn: (c) => chapters.get(c) ?? 0, rolledSinceScene: false, lastSfxAt: 0 };
  for (const m of messages) {
    if (m.kind === 'roll') lastRoll = Math.max(lastRoll, m.createdAt);
    if (m.meta?.sfx) x.lastSfxAt = Math.max(x.lastSfxAt, m.createdAt);
    if (m.visibility !== 'public') continue;
    if (m.channel === 'ic' && m.kind === 'msg') x.lastIc = m;
    if (m.role !== 'narrator') continue;
    x.lastNarration = m;
    chapters.set(m.chapter, (chapters.get(m.chapter) ?? 0) + 1);
    if (m.kind === 'msg') {
      x.lastScene = m;
      x.sceneCount++;
    }
  }
  x.rolledSinceScene = lastRoll > (x.lastScene?.createdAt ?? 0);
  cache.set(messages, x);
  return x;
}
