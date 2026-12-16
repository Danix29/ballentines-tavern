export const PAGE_SIZE = 20;

export interface StoryMeta {
  id: string;
  title: string;
  summary: string;
  settingId: string;
  author: string;
  tags: string[];
}
export type StatusFilter = 'todas' | 'descargadas' | 'pendientes';
export interface Filters { query: string; settingId: string; status: StatusFilter }
export const NO_FILTERS: Filters = { query: '', settingId: '', status: 'todas' };

const fold = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Búsqueda por título, autor o etiqueta (sin distinguir acentos) más filtros de mundo y descarga. */
export function filterStories<T extends StoryMeta>(items: readonly T[], f: Filters, have: ReadonlySet<string>): T[] {
  const words = fold(f.query).split(/\s+/).filter(Boolean);
  return items.filter((i) => {
    if (f.settingId && i.settingId !== f.settingId) return false;
    if (f.status !== 'todas' && have.has(i.id) !== (f.status === 'descargadas')) return false;
    if (words.length === 0) return true;
    const haystack = fold([i.title, i.author, ...i.tags].join(' '));
    return words.every((w) => haystack.includes(w));
  });
}

export const paginate = <T>(items: readonly T[], pages: number): { visible: T[]; hasMore: boolean } => ({ visible: items.slice(0, pages * PAGE_SIZE), hasMore: items.length > pages * PAGE_SIZE });
