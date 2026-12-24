import { kv } from './storage/prefs';

/** Borrador sin enviar de cada caja de texto: sobrevive a salir de la partida o a que Android cierre la app. */
const key = (id: string) => `bt.draft.${id}`;
export const loadDraft = (id?: string): string => (id ? (kv.getItem(key(id)) ?? '') : '');
export const saveDraft = (id: string | undefined, text: string): void => {
  if (id) kv.setItem(key(id), text.slice(0, 4000));
};
