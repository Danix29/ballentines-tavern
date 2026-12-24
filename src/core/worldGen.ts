import type { Tone } from './schemas/state';
import { NPC_PARTS } from './npc';
import { pickRow, rollTable } from './oracle';

const list = (s: string) => s.split('|');
const PARTS = {
  lugar: list('un valle que nadie termina de cruzar|una ciudad construida sobre otra más antigua|un puerto donde la marea trae cartas|una cordillera que cambia de sitio|una llanura sembrada de torres vacías|un río que corre hacia el interior'),
  rareza: list('los muertos conservan su derecho a voto|las promesas dejan marca en la piel|cada invierno desaparece un nombre del censo|la música está prohibida desde hace tres generaciones|los mapas envejecen más rápido que las personas|nadie recuerda quién encendió el faro'),
  conflicto: list('Dos familias reclaman el mismo trono y ambas tienen razón|Alguien vende las reservas de agua mientras el pueblo reza|La guardia protege una puerta que no debería existir|Un tratado de paz caduca dentro de siete días|Los niños han empezado a soñar todos lo mismo|El heredero ha vuelto, pero nadie lo reconoce'),
  grupo: list('La Orden|El Gremio|La Casa|La Hermandad|El Consejo|La Compañía'),
  de: list('del Hilo Rojo|de la Última Vela|de los Tres Puentes|del Cuervo Blanco|de la Sal|de las Campanas Mudas|del Espejo Roto'),
  quiere: list('quiere que todo siga igual|lo quiere quemar todo y empezar de cero|compra silencios|protege a quien no debe|espera una señal desde hace un siglo'),
} as const;
const NAMES = [list('Al|Bel|Cor|Dun|Esk|Mor|Nar|Ost|Tar|Vel'), list('ama|edra|ion|or|una|ves|ira|osta')] as const;

export interface GeneratedWorld { name: string; premise: string; conflict: string; factions: string[]; settingId: string; tone: Tone; magic: number; tech: number }

/** Mundo completo sin conexión ni clave: lugar, rareza, conflicto, tres facciones y una figura clave. */
export function generateWorld(base: { settingId: string; tone: Tone }, random: () => number = Math.random): GeneratedWorld {
  const factions: string[] = [];
  for (let i = 0; factions.length < 3 && i < 40; i++) {
    const name = `${pickRow(PARTS.grupo, random)} ${pickRow(PARTS.de, random)}`;
    if (!factions.some((f) => f.startsWith(name))) factions.push(`${name}, que ${pickRow(PARTS.quiere, random)}`);
  }
  const who = `${rollTable('Nombre de personaje', random)}, ${pickRow(NPC_PARTS.oficio, random)}`;
  return {
    name: pickRow(NAMES[0], random) + pickRow(NAMES[1], random),
    premise: `Es ${pickRow(PARTS.lugar, random)}, donde ${pickRow(PARTS.rareza, random)}. Quien mejor lo conoce es ${who}: quiere ${pickRow(NPC_PARTS.deseo, random)}.`,
    conflict: `${pickRow(PARTS.conflicto, random)}.`,
    factions, settingId: base.settingId, tone: base.tone, magic: Math.floor(random() * 11), tech: Math.floor(random() * 11),
  };
}
