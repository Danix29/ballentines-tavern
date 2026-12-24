/** Hechos fijados, misiones y «anteriormente en…»: la memoria que controla la mesa. */
export interface Quest { id: string; title: string; status: 'abierta' | 'cumplida' | 'fallida'; owner?: string }
export const MAX_PINNED = 20;
export const MAX_QUESTS = 30;

export function pinFact(list: readonly string[], raw: string): string[] {
  const fact = raw.trim().slice(0, 200);
  if (!fact || list.some((f) => f.toLowerCase() === fact.toLowerCase())) return [...list];
  return [...list, fact].slice(-MAX_PINNED);
}

export function addQuest(list: readonly Quest[], id: string, raw: string, owner?: string): Quest[] {
  const title = raw.trim().slice(0, 120);
  return title ? [{ id, title, status: 'abierta' as const, ...(owner ? { owner } : {}) }, ...list].slice(0, MAX_QUESTS) : [...list];
}

export const setQuest = (list: readonly Quest[], id: string, status: Quest['status']): Quest[] => list.map((q) => (q.id === id ? { ...q, status } : q));

/** Bloque del prompt del Director; vacío si no hay nada que recordar. */
export function memoryRules(pinned: readonly string[] = [], quests: readonly Quest[] = []): string {
  const out: string[] = [];
  if (pinned.length) out.push(`HECHOS FIJADOS por la mesa (son ciertos, no los contradigas ni los olvides): ${pinned.join(' | ')}.`);
  const by = (s: Quest['status']) => quests.filter((q) => q.status === s).map((q) => (q.owner ? `${q.title} (objetivo personal de ${q.owner})` : q.title)).join('; ');
  if (by('abierta')) out.push(`MISIONES ABIERTAS: ${by('abierta')}.`);
  if (by('cumplida')) out.push(`Misiones ya cumplidas: ${by('cumplida')}.`);
  if (by('fallida')) out.push(`Misiones fracasadas: ${by('fallida')}.`);
  return out.join('\n');
}

interface Line { kind: string; role: string; visibility: string; text: string; createdAt: number }

/** Repaso sin IA: los dos últimos resúmenes y la última escena narrada. */
export function recap(messages: readonly Line[]): { title: string; text: string }[] {
  const pub = messages.filter((m) => m.visibility === 'public').sort((a, b) => a.createdAt - b.createdAt);
  const out = pub.filter((m) => m.kind === 'summary').slice(-2).map((m) => ({ title: 'Antes', text: m.text }));
  const last = pub.filter((m) => m.role === 'narrator' && m.kind === 'msg').slice(out.length ? -1 : -3);
  return [...out, ...last.map((m) => ({ title: 'Última escena', text: m.text.length > 700 ? `…${m.text.slice(-700)}` : m.text }))];
}
