import type { SessionSnapshot } from './backend';

/** Nombres que pueden hablar en el relato: PNJ del códice y personajes de la mesa. */
export const castNames = (snap: Pick<SessionSnapshot, 'entities' | 'characters'>): string[] => [
  ...new Set([...snap.entities.filter((e) => e.kind === 'npc').map((e) => e.name), ...snap.characters.map((c) => c.name)]),
];
