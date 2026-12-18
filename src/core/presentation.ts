import { OFFICIAL_URL } from '@/services/share';
import { cleanRoomUrl, parseRoomLink } from './roomLink';

/** Lógica pura del modo proyección: enlaces de sala, modo de decisión y votaciones. */
export type DecisionMode = 'conjunta' | 'moviles';
export const toggleMode = (m: DecisionMode): DecisionMode => (m === 'conjunta' ? 'moviles' : 'conjunta');

export { cleanRoomUrl, parseRoomLink };
export { parseHostToken } from './roomLink';

/** Enlace «Mi mando (Anfitrión)»: el token reclama el asiento del anfitrión; no se guarda en la base de datos. */
export const hostQrUrl = (code: string, token: string): string => `${roomQrUrl(code)}&mando=${encodeURIComponent(token)}`;
export const roomQrUrl = (code: string): string => `${OFFICIAL_URL}?sala=${encodeURIComponent(code)}`;

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const randomCode = (rng: () => number = Math.random): string => Array.from({ length: 5 }, () => ALPHABET[Math.floor(rng() * ALPHABET.length)]).join('');

/** Un voto por jugador (puede cambiarlo); los índices fuera de rango se ignoran. */
export type Votes = Readonly<Record<string, number>>;
export const castVote = (votes: Votes, voter: string, index: number, options: number): Votes => (Number.isInteger(index) && index >= 0 && index < options ? { ...votes, [voter]: index } : votes);

export function tally(votes: Votes, options: number): number[] {
  const counts = Array<number>(options).fill(0);
  for (const i of Object.values(votes)) if (i >= 0 && i < options) counts[i]!++;
  return counts;
}

/** Opciones con más votos (varias si hay empate; ninguna si nadie ha votado). */
export function leaders(counts: readonly number[]): number[] {
  const top = Math.max(0, ...counts);
  return top === 0 ? [] : counts.flatMap((c, i) => (c === top ? [i] : []));
}

/** Opción a aplicar; los empates se deshacen al azar. */
export function pickWinner(counts: readonly number[], rng: () => number = Math.random): number | null {
  const top = leaders(counts);
  return top.length ? top[Math.floor(rng() * top.length)]! : null;
}
