import { Character } from '@/core/schemas/state';

/** Personaje listo para jugar si aún no se ha creado ninguno. */
export const pregen = (ownerId: string, name: string): Character =>
  Character.parse({ id: crypto.randomUUID(), ownerId, name: name || 'Viajero', concept: 'Recién llegado a la taberna, con más curiosidad que prudencia.', traits: { ingenio: 3, labia: 2, temple: 1, sigilo: 0, empatia: -1 } });
