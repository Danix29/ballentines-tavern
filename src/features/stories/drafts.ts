import type { StoryCartridge } from '@/core/schemas/story';
import { loadJson, saveJson } from '@/services/storage/prefs';

/** Borradores del editor: pueden estar a medias, por eso no viven en la tabla de historias jugables. */
const KEY = 'bt.storyDrafts';
type Drafts = Record<string, StoryCartridge>;
export const loadDrafts = (): StoryCartridge[] => Object.values(loadJson<Drafts>(KEY, {}));
export const saveDraft = (c: StoryCartridge): void => saveJson(KEY, { ...loadJson<Drafts>(KEY, {}), [c.id]: c });
export function removeDraft(id: string): void {
  const { [id]: _gone, ...rest } = loadJson<Drafts>(KEY, {});
  saveJson(KEY, rest);
}
