/** Búsqueda en el relato sin distinguir mayúsculas ni tildes. */
export const foldText = (s: string): string => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export interface Searchable { id: string; text: string; authorName: string; visibility: string; recipientId?: string | null; authorId: string }
export interface SearchHit { id: string; author: string; snippet: string }

/** Coincidencias más recientes primero; los susurros ajenos nunca salen. */
export function searchMessages(messages: readonly Searchable[], query: string, meId: string, limit = 40): SearchHit[] {
  const words = foldText(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const hits: SearchHit[] = [];
  for (let i = messages.length - 1; i >= 0 && hits.length < limit; i--) {
    const m = messages[i]!;
    if (m.visibility === 'private' && m.authorId !== meId && m.recipientId !== meId) continue;
    const plain = foldText(`${m.authorName} ${m.text}`);
    if (!words.every((w) => plain.includes(w))) continue;
    const at = Math.max(0, foldText(m.text).indexOf(words[0]!));
    const from = Math.max(0, at - 60);
    hits.push({ id: m.id, author: m.authorName, snippet: `${from ? '…' : ''}${m.text.slice(from, at + 100)}${at + 100 < m.text.length ? '…' : ''}` });
  }
  return hits;
}
