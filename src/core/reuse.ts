import type { Character } from './schemas/state';

/** Copia limpia de un personaje para otra campaña: conserva quién es y lo que ha ganado, no el estrés ni los vínculos de la anterior. */
export const reuseCharacter = (c: Character, ownerId: string, id: string): Character => ({
  ...c, id, ownerId, stress: 0, determination: 2, bonds: [], createdAt: Date.now(),
  portraitKey: c.portraitKey?.startsWith('arq:') ? c.portraitKey : `portrait:${c.id}`,
});

/** La versión más reciente de cada nombre. */
export function uniqueByName(list: readonly Character[]): Character[] {
  const by = new Map<string, Character>();
  for (const c of [...list].sort((a, b) => a.createdAt - b.createdAt)) by.set(c.name.toLowerCase(), c);
  return [...by.values()].reverse().slice(0, 24);
}
