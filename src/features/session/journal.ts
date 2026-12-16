import { callWithCascade, type DirectorDeps } from '@/core/gemini/director';
import { formatMessage } from '@/core/memory/memory';
import { modelCascade } from '@/core/models';
import type { Character, Message } from '@/core/schemas/state';
import { db, type JournalEntry } from '@/services/storage/db';

/** Diario en primera persona de un personaje al cerrar un capítulo (se guarda solo en el dispositivo de su dueño). */
export async function writeJournal(deps: DirectorDeps, fastModel: string, ch: Character, chapter: number, messages: readonly Message[], campaignId: string): Promise<JournalEntry | null> {
  const exists = await db.journal.where('campaignId').equals(campaignId).filter((j) => j.characterId === ch.id && j.chapter === chapter).first();
  if (exists) return exists;
  const lines = messages.filter((m) => m.chapter === chapter && m.visibility === 'public' && (m.kind === 'msg' || m.kind === 'summary')).map(formatMessage);
  if (lines.length < 2) return null;
  const text = await callWithCascade(
    deps,
    { model: fastModel, system: 'Eres el propio personaje y escribes tu diario en castellano, en primera persona, con voz íntima y sincera. Sin títulos ni listas.', prompt: `Soy ${ch.name}. ${ch.concept}\nEscribe la entrada de diario (120-200 palabras) sobre lo vivido en el capítulo ${chapter}. Menciona lo que sentí, lo que temo y lo que he decidido.\n\nLO OCURRIDO:\n${lines.join('\n').slice(0, 9000)}`, temperature: 0.9 },
    modelCascade(fastModel),
  );
  const entry: JournalEntry = { id: crypto.randomUUID(), campaignId, characterId: ch.id, characterName: ch.name, chapter, text: text.trim(), createdAt: Date.now() };
  await db.journal.put(entry);
  return entry;
}
