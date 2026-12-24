import type { Message } from '@/core/schemas/state';

/** Campaña larga y determinista: acciones, escenas, tiradas, resúmenes, votos, reacciones y susurros. */
export function newMessages(n: number): Message[] {
  return Array.from({ length: n }, (_, i): Message => {
    const k = i % 10;
    const base = { id: `m${i}`, campaignId: 'c', channel: 'ic', role: 'player', kind: 'msg', authorId: 'a', authorName: 'Elara', text: `Acción ${i}. `.repeat(6), visibility: 'public', recipientId: null, chapter: 1 + Math.floor(i / 500), createdAt: 1000 + i, meta: null };
    const extra: object =
      k % 2 === 1 ? { role: 'narrator', authorName: 'Director', text: `La escena ${i} avanza entre la niebla. `.repeat(12), meta: { suggestedActions: ['a', 'b'], events: { worldTime: { hours: 1 } } } }
      : k === 4 ? { role: 'system', kind: 'roll', text: `Elara — Temple: [${i % 20}] = 12 · Éxito (abrir)` }
      : k === 6 ? { channel: 'ooc', role: 'system', kind: 'system', meta: { react: { to: `m${i - 1}`, label: 'Bravo' } } }
      : k === 8 && i % 50 === 8 ? { role: 'system', kind: 'summary', text: `Resumen ${i}` }
      : k === 8 ? { channel: 'ooc', visibility: 'private' } : {};
    return { ...base, ...extra } as Message;
  });
}
