/** Nombre comparable: sin tildes, mayúsculas ni espacios sobrantes. */
export const foldName = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
export const sameName = (a: string, b: string): boolean => foldName(a) === foldName(b);

/** Personaje al que se refiere el Director: nombre exacto o, si no hay duda, solo una parte («Lyra» por «Lyra Vael»). */
export function matchCharacter<T extends { name: string }>(list: readonly T[], name: string | undefined): T | undefined {
  const wanted = foldName(name ?? '');
  if (!wanted) return undefined;
  const exact = list.find((c) => foldName(c.name) === wanted);
  if (exact) return exact;
  const words = wanted.split(' ');
  const partial = list.filter((c) => {
    const own = foldName(c.name).split(' ');
    return words.every((w) => own.includes(w)) || own.every((w) => words.includes(w));
  });
  return partial.length === 1 ? partial[0] : undefined;
}
