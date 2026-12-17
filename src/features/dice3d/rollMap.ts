/** Traducción entre los dados pedidos y los cuerpos físicos (un d100 son dos d10). Puro. */
import { combineD100, type DieType } from './geometry';

export type RollDie = DieType | 'd100';
export interface Spawn { type: DieType; tens: boolean; owner: number }

export const expandDice = (types: readonly RollDie[]): Spawn[] =>
  types.flatMap<Spawn>((t, owner) => (t === 'd100' ? [{ type: 'd10', tens: true, owner }, { type: 'd10', tens: false, owner }] : [{ type: t, tens: false, owner }]));

/** Un valor por dado pedido, a partir de las caras superiores y de a quién pertenece cada cuerpo. */
export const collectResults = (types: readonly RollDie[], owners: readonly number[], raw: readonly number[]): number[] =>
  types.map((t, i) => {
    const mine = raw.filter((_, k) => owners[k] === i);
    return t === 'd100' ? combineD100(mine[0]!, mine[1]!) : mine[0]!;
  });
