/** Partida de muestra: un Director con guion, sin red ni clave. Enseña a jugar jugando. */
import { GeminiTurn } from './schemas/gemini';
import type { Message } from './schemas/state';

export const DEMO_SCENES = 4;
export const scenesPlayed = (messages: readonly Pick<Message, 'role' | 'visibility' | 'kind'>[]): number => messages.filter((m) => m.role === 'narrator' && m.visibility === 'public' && m.kind === 'msg').length;

/** Turno que toca según las escenas ya narradas. `roll` es el informe de la tirada pendiente. */
export function demoTurn(played: number, hero: string, input: { action?: string; roll?: string }): GeminiTurn {
  const won = /Éxito|CRÍTICO/.test(input.roll ?? '');
  const scenes: object[] = [
    {
      narration: `La lluvia golpea los postigos de la Posada del Cuervo cuando ${hero} cruza la puerta. Dentro huele a leña húmeda y a sidra. Nadie habla. En la mesa del fondo, una mujer de guantes grises hace girar una moneda negra sin apartar la vista de ti.\n\n—Llegas tarde —dice—. La bodega lleva una hora cerrada por dentro, y quien la cerró ya no contesta.`,
      suggestedActions: ['Me siento frente a ella y pregunto por la moneda', 'Bajo a la bodega y escucho tras la puerta', 'Pregunto al tabernero qué ha visto'],
      newEntities: [{ kind: 'npc', name: 'Ilse, la de los guantes grises', summary: 'Sabe quién se encerró en la bodega.' }],
      worldTime: { hours: 0.5, weather: 'lluvia' },
    },
    {
      narration: 'La mujer escucha, asiente y te conduce escaleras abajo. La puerta de la bodega es de roble viejo, con el cerrojo echado desde el otro lado. Por la rendija inferior asoma una luz temblorosa y, un instante después, una sombra que se detiene justo enfrente.\n\n—Hay alguien vivo ahí dentro —susurra Ilse—. Y arriba acaban de entrar los guardias.',
      rollRequest: { trait: 'ingenio', difficulty: 'normal', reason: 'Abrir el cerrojo antes de que bajen los guardias' },
      clockChanges: [{ name: 'La guardia baja a la bodega', delta: 2, create: { kind: 'peligro', segments: 4 } }],
    },
    {
      narration: won
        ? 'El cerrojo cede con un chasquido limpio. Al otro lado no hay un cadáver, sino un muchacho empapado que abraza un libro de cuentas contra el pecho.\n\n—Las tres casas pagan al mismo asesino —dice sin aliento—. Está todo aquí. Mi nombre también.\n\nLas botas de la guardia ya resuenan en la escalera.'
        : 'El cerrojo se resiste, chirría y salta cuando ya suenan botas en la escalera. Al otro lado, un muchacho empapado abraza un libro de cuentas contra el pecho.\n\n—Las tres casas pagan al mismo asesino —dice—. Está todo aquí.\n\nLa luz de un farol os alcanza a los tres. No habrá tiempo para explicaciones largas.',
      suggestedActions: ['Escondo el libro y miento a los guardias', 'Saco al muchacho por la trampilla de los barriles', 'Entrego el libro a cambio de su vida'],
      stressChanges: won ? [] : [{ character: hero, delta: 1 }],
      clockChanges: [{ name: 'La guardia baja a la bodega', delta: won ? 1 : 2 }],
      newEntities: [{ kind: 'objeto', name: 'Libro de cuentas de la bodega', summary: 'Prueba que las tres casas pagan al mismo asesino.' }],
    },
    {
      narration: 'Lo que haces a continuación se contará en la posada durante años, aunque nadie se pondrá de acuerdo en los detalles. Cuando los guardias se marchan, la lluvia ha parado. Ilse deja la moneda negra en tu palma y te cierra los dedos sobre ella.\n\n—Ahora te toca a ti decidir quién paga la próxima ronda.\n\nFuera amanece. El libro, el muchacho y tres casas furiosas te esperan al otro lado de la puerta.',
      milestones: [{ character: hero, text: 'Abrió la bodega de la Posada del Cuervo' }],
      endChapter: true,
    },
  ];
  return GeminiTurn.parse(scenes[Math.min(played, DEMO_SCENES - 1)]);
}

export interface DemoHint { step: number; text: string; end?: boolean }
/** Consejo del momento: una sola indicación, la que hace falta ahora. */
export function demoHint(played: number, rollPending: boolean): DemoHint {
  if (played >= DEMO_SCENES) return { step: 4, end: true, text: 'Eso es todo lo que hace falta saber. En una partida de verdad el Director improvisa a partir de lo que escribas, y para eso necesita una clave gratuita de Gemini.' };
  if (rollPending) return { step: 2, text: 'El Director pide una tirada. Toca «Tirar» y lanza el dado: el resultado cambia lo que ocurre.' };
  if (played <= 1) return { step: 1, text: 'Decide qué hace tu personaje: toca una de las sugerencias o escribe lo que quieras y envíalo.' };
  return { step: 3, text: 'Mira tu ficha y los relojes de peligro, o abre «Más» para ver todas las herramientas. Cuando quieras, sigue la escena.' };
}
