/** Petición de apertura de campaña (se regenera si la escena inicial falló). */
/** La escena inicial solo se regenera sola si la campaña no tiene narración (ni el último mensaje es del Director). */
export const needsOpening = (messages: readonly { role: string; visibility: string }[]): boolean =>
  messages.at(-1)?.role !== 'narrator' && !messages.some((m) => m.role === 'narrator' && m.visibility === 'public');

export const OPENING_ACTION = {
  name: 'Sistema',
  text: "Comienza la aventura. Describe la escena inicial en la taberna Ballentine's, presenta el conflicto sin resolverlo y deja a los personajes ante su primera decisión.",
};
