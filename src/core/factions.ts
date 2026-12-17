export const MAX_FACTIONS = 10;
export const RECOMMENDED = 3;
export const DEFAULT_FACTIONS = ['La autoridad local', 'Un gremio con intereses propios', 'Quienes actúan en las sombras'];

/** Sin vacías ni repetidas y con tope: es lo que se guarda en la campaña. */
export function cleanFactions(list: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const name = raw.trim();
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out.push(name);
  }
  return out.slice(0, MAX_FACTIONS);
}

/** Tres facciones para un mundo: las suyas y, si faltan, unas coherentes por defecto. */
export function recommendedFactions(world: readonly string[] = []): string[] {
  const own = cleanFactions(world).slice(0, RECOMMENDED);
  return [...own, ...DEFAULT_FACTIONS.filter((d) => !own.includes(d))].slice(0, RECOMMENDED);
}

export const editFaction = (list: readonly string[], index: number, name: string): string[] => list.map((f, i) => (i === index ? name : f));
export const removeFaction = (list: readonly string[], index: number): string[] => list.filter((_, i) => i !== index);
export const addFaction = (list: readonly string[]): string[] => (list.length >= MAX_FACTIONS ? [...list] : [...list, '']);

/** Al cambiar de mundo se sustituye lo que venía por defecto y se respeta lo que el usuario ha tocado. */
export function keepIfEdited<T>(current: T, previousDefault: T, nextDefault: T): T {
  return JSON.stringify(current) === JSON.stringify(previousDefault) ? nextDefault : current;
}
