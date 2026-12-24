import { create } from 'zustand';

/** Escena que el Director está escribiendo ahora. Fuera del estado de sesión: cada trozo solo repinta el borrador. */
export const useDraft = create<{ text: string }>(() => ({ text: '' }));
let lastRead = '';
export const showDraft = (text: string): void => {
  if (text) lastRead = text;
  if (useDraft.getState().text !== text) useDraft.setState({ text });
};
/** ¿Esta escena es la que se acaba de leer mientras se escribía? */
export const readLive = (text: string): boolean => text === lastRead;
