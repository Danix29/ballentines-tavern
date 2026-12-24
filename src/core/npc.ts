/** Generador de PNJ con personalidad, sin conexión. */
import { pickRow, rollTable } from './oracle';

const list = (s: string) => s.split('|');
export const NPC_PARTS = {
  oficio: list('tabernera|herrero|cartógrafo|contrabandista|curandera|recaudador|barquero|escribana|cazador|predicador|juglar|sepulturero'),
  rasgo: list('habla en susurros|nunca mira a los ojos|colecciona botones|se ríe en mal momento|cuenta todo dos veces|huele a tinta|cojea cuando miente|lleva guantes incluso al comer'),
  deseo: list('saldar una deuda antigua|encontrar a un hermano|que alguien le pida perdón|salir de la ciudad sin ser visto|recuperar su buen nombre|proteger un secreto ajeno'),
  secreto: list('trabaja para dos bandos|no sabe leer y lo oculta|vio algo que no debía|no es quien dice ser|guarda el dinero de un muerto|planea traicionar a su socio'),
} as const;

export interface Npc { name: string; job: string; quirk: string; wants: string; secret: string }

export const makeNpc = (random: () => number = Math.random): Npc => ({
  name: rollTable('Nombre de personaje', random),
  job: pickRow(NPC_PARTS.oficio, random),
  quirk: pickRow(NPC_PARTS.rasgo, random),
  wants: pickRow(NPC_PARTS.deseo, random),
  secret: pickRow(NPC_PARTS.secreto, random),
});

/** Lo que puede saber la mesa: el secreto se queda fuera. */
export const describeNpc = (n: Npc): string => `${n.name}, ${n.job}: ${n.quirk}. Quiere ${n.wants}.`;
