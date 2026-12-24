import { diffCharacter } from '@/core/progress';
import type { Character } from '@/core/schemas/state';
import { loadJson, saveJson } from '@/services/storage/prefs';

export interface ChangeEntry { at: number; lines: string[] }
const key = (id: string) => `bt.log.${id}`;
export const characterLog = (id: string): ChangeEntry[] => loadJson<ChangeEntry[]>(key(id), []);

/** Guarda en el dispositivo los últimos 60 cambios de cada ficha. */
export function logCharacterChange(prev: Character, next: Character): void {
  const lines = diffCharacter(prev, next);
  if (lines.length) saveJson(key(next.id), [{ at: Date.now(), lines }, ...characterLog(next.id)].slice(0, 60));
}
