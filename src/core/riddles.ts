import { EXTRA_RIDDLES } from './riddlesExtra';

export interface Riddle {
  id: string;
  text: string;
  answers: string[];
  hint: string;
  /** Pistas siguientes, cada vez más claras. */
  more?: string[];
  difficulty?: 1 | 2 | 3;
  theme?: 'taberna' | 'mar' | 'desierto' | 'gótico' | 'ciencia ficción' | 'oriente' | 'lógica';
}

export const DIFFICULTY_LABEL = { 1: 'Fácil', 2: 'Media', 3: 'Difícil' } as const;

const R = (id: string, text: string, answers: string[], hint: string): Riddle => ({ id, text, answers, hint });

/** Banco local en castellano (cero cuota). El acertijo del día se elige de forma determinista por fecha. */
export const RIDDLES: Riddle[] = [
  R('agujero', 'Cuanto más me quitas, más grande soy. ¿Qué soy?', ['agujero', 'hoyo'], 'Se cava, no se llena.'),
  R('mapa', 'Tengo ciudades pero no casas, montañas pero no árboles, agua pero no peces.', ['mapa', 'plano'], 'Lo despliega quien se pierde.'),
  R('nube', 'Vuelo sin alas y lloro sin ojos. ¿Qué soy?', ['nube', 'nubes'], 'Mira arriba cuando el cielo se encapota.'),
  R('futuro', 'Siempre está delante de ti y, sin embargo, no puedes verlo.', ['futuro', 'el futuro', 'porvenir'], 'Todos caminan hacia él.'),
  R('fuego', 'Me alimentas y vivo; me das de beber y muero.', ['fuego', 'llama', 'hoguera'], 'Calienta la taberna.'),
  R('peine', 'Tengo dientes pero no muerdo.', ['peine', 'peineta'], 'Pasa por el cabello.'),
  R('toalla', 'Cuanto más seco, más mojo.', ['toalla', 'paño'], 'Cuelga junto a la palangana.'),
  R('eco', 'Hablo sin boca y oigo sin oídos; solo vivo cuando alguien me llama.', ['eco'], 'Responde en las cuevas.'),
  R('piano', 'Tengo teclas pero no abro puertas; tengo espacio pero no habitaciones.', ['piano', 'teclado', 'organo', 'órgano'], 'Suena en el rincón de la sala.'),
  R('aliento', 'Soy más ligero que una pluma y ni el más fuerte me sostiene mucho rato.', ['aliento', 'respiracion', 'respiración', 'aire'], 'Se te escapa al correr.'),
  R('ajo', 'Tiene cabeza, tiene dientes y no es animal ni persona.', ['ajo'], 'Espanta a ciertos visitantes nocturnos.'),
  R('oscuridad', 'Cuanto más grande soy, menos se ve.', ['oscuridad', 'tiniebla', 'sombra', 'noche'], 'La vela es su enemiga.'),
  R('silencio', 'Si me nombras, me rompes.', ['silencio'], 'Reina en la bodega a medianoche.'),
  R('vela', 'Doy luz sin ser sol; me consumo y no soy del todo fuego.', ['vela', 'candela', 'cirio'], 'Está sobre la mesa del tabernero.'),
  R('horizonte', 'Cuanto más corres hacia mí, más me alejo.', ['horizonte'], 'Donde el cielo toca el mar.'),
  R('viento', 'No tengo alas y vuelo; no tengo pies y corro; no tengo boca y silbo.', ['viento', 'aire', 'brisa'], 'Hace chirriar la veleta.'),
  R('nombre', 'Es tuyo, pero los demás lo usan más que tú.', ['nombre', 'el nombre'], 'Te lo dieron al nacer.'),
  R('aguja', 'Tiene un ojo y no puede ver.', ['aguja'], 'Pincha y cose.'),
  R('escalera', 'Sube y baja, pero siempre se queda en el mismo sitio.', ['escalera', 'escaleras'], 'Une la sala con las habitaciones.'),
  R('reloj', 'Tengo manos pero no puedo aplaudir.', ['reloj'], 'Marca las horas del tabernero.'),
  R('espada', 'Cuanto más me pules, más brillo; si me abandonas, me oxido.', ['espada', 'hierro', 'cuchillo', 'metal', 'acero'], 'Cuelga sobre la chimenea.'),
  R('lluvia', 'Siempre cae y nunca se hace daño.', ['lluvia', 'nieve', 'agua'], 'Golpetea en el tejado.'),
  R('sueno', 'Cada noche vengo; no me ves llegar y al despertar me olvidas.', ['sueno', 'sueño', 'sueños', 'suenos'], 'Visita a los durmientes.'),
  R('jarra', 'Me llenan y me vacían, pero jamás bebo.', ['jarra', 'vaso', 'copa', 'barril', 'tarro', 'cuenco'], 'Está en toda mesa de taberna.'),
  R('libro', 'Guardo secretos y no hablo; tengo hojas y no soy árbol.', ['libro', 'diario', 'tomo'], 'Se lee a la luz de una vela.'),
  R('promesa', 'Se da y se rompe sin tocarse.', ['promesa', 'palabra', 'juramento'], 'Pesa más que el oro cuando se incumple.'),
  R('secreto', 'Soy tuyo hasta que me cuentas; entonces dejo de serlo.', ['secreto'], 'Los parroquianos lo pagan caro.'),
  R('gallo', 'Llevo corona sin ser rey y anuncio el alba sin ser sol.', ['gallo'], 'Madruga más que nadie.'),
  R('silla', 'Tiene patas pero no anda, tiene respaldo pero no camina.', ['silla', 'taburete', 'banco'], 'Siéntate junto al fuego.'),
  R('cebolla', 'Soy redonda y, cuando me parten, todos lloran.', ['cebolla'], 'Se pica para el guiso.'),
  R('lapiz', 'De joven soy alto, de viejo soy bajo; escribo sin ser poeta.', ['lapiz', 'lápiz', 'pluma', 'carboncillo'], 'El cronista nunca sale sin uno.'),
  R('sombra', 'Me sigues a todas partes pero nunca me alcanzas; desaparezco si me das la luz.', ['sombra'], 'Alarga con el atardecer.'),
  R('moneda', 'Tengo dos caras y ninguna es sincera; paso de mano en mano y nadie me retiene.', ['moneda', 'moneda de oro', 'dinero'], 'Se lanza para decidir.'),
  R('llave', 'Abro sin ser mano, cierro sin ser voluntad; me escondes y me buscas.', ['llave'], 'El tabernero la lleva al cinto.'),
  R('espejo', 'Te devuelvo la mirada pero nunca digo una palabra; te copio y nunca te sigo.', ['espejo'], 'Cuelga en el pasillo.'),
  R('puerta', 'Cuanto más me abres, menos te cierro; guardo el interior y presumo del exterior.', ['puerta'], 'Chirría al entrar.'),
  R('estrella', 'Soy un punto de luz que no cabe en tu mano; en la noche soy guía.', ['estrella', 'luna'], 'Los marinos la siguen.'),
  R('tormenta', 'Rujo sin garganta, destello sin llama, lloro sin pena.', ['tormenta', 'trueno', 'tempestad'], 'Hace temblar los cristales.'),
  R('corona', 'Pesa más cuanto más oro lleva, y dicen que da dolores de cabeza al que la hereda.', ['corona'], 'La envidian los rivales de Casa Valdor.'),
  ...EXTRA_RIDDLES,
];

export interface RumorSeed {
  id: string;
  title: string;
  text: string;
  settingId: string;
}
const U = (id: string, settingId: string, title: string, text: string): RumorSeed => ({ id, title, text, settingId });
export const RUMORS: RumorSeed[] = [
  U('r1', 'taberna-medieval', 'El tonel que nadie abrió', 'Dicen que el tonel del fondo de la bodega suena a hueco... y que alguien lo oyó respirar.'),
  U('r2', 'fantasia-oscura', 'La campana sin campanario', 'Cada novilunio se oye una campana sobre Orvandel. Nadie ha encontrado dónde cuelga.'),
  U('r3', 'misterio-victoriano', 'El inquilino de la habitación siete', 'Paga siempre por adelantado, nunca sale de día y su sombra tarda en seguirlo.'),
  U('r4', 'cyberpunk', 'Recuerdos de segunda mano', 'Un corredor ofrece memorias usadas. Una de ellas es tuya, y no la vendiste.'),
  U('r5', 'sci-fi', 'El pasillo que crece', 'La cubierta nueve mide un metro más cada ciclo. El ingeniero jefe ha dejado de medirla.'),
  U('r6', 'apocaliptico', 'El pozo que sabe a sal', 'El agua del pozo viejo vuelve a ser limpia... solo para quien prometa algo.'),
  U('r7', 'taberna-medieval', 'La deuda de Valdor', 'Casa Valdor perdona una deuda cada invierno. Este año ha perdonado tres, y todos los deudores han desaparecido.'),
  U('r8', 'fantasia-oscura', 'El rey que no sangra', 'Un barbero jura que la navaja se deslizó sobre el cuello real sin dejar una gota.'),
  U('r9', 'misterio-victoriano', 'Cartas sin remitente', 'Cada jueves llega una carta con la letra de un difunto, y cada jueves dice algo que aún no ha ocurrido.'),
  U('r10', 'cyberpunk', 'La lluvia que habla', 'Quien se queda bajo la lluvia ácida de la calle Cobalto oye su nombre pronunciado por una voz que no es humana.'),
  U('r11', 'sci-fi', 'Ocho latidos de más', 'La nave registra nueve corazones a bordo. La tripulación es de ocho.'),
  U('r12', 'apocaliptico', 'El predicador mudo', 'Un hombre sin lengua recorre el yermo; todos los que lo siguen vuelven con la misma frase en los labios.'),
  U('r13', 'taberna-medieval', 'El juego de dados del cuervo', 'Un forastero gana siempre y siempre devuelve lo ganado. Pregunta por alguien que ya no vive aquí.'),
  U('r14', 'fantasia-oscura', 'Los hijos del bosque mienten', 'Han ofrecido paz. Los árboles de la linde se han girado hacia el castillo.'),
  U('r15', 'misterio-victoriano', 'Tres relojes, una hora', 'En la casa del forense los tres relojes se detuvieron a la vez, a la hora exacta de un crimen que aún no existe.'),
  U('r16', 'cyberpunk', 'Un fantasma en la red', 'Una IA pide asilo a cambio de los secretos de cada corporación. Alguien ha puesto precio a su cabeza digital.'),
  U('r17', 'sci-fi', 'La puerta que se abre sola', 'La esclusa del sector azul se abre a medianoche. Dentro solo hay una silla, mirando hacia la nada.'),
  U('r18', 'apocaliptico', 'La caravana de los honestos', 'Una caravana llega sin escoltas, con las bodegas llenas y sin una sola mentira. Es lo más sospechoso que se ha visto en años.'),
];

export const todayKey = (d: Date = new Date()): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Hash djb2 estable: mismo día → mismo índice en cualquier dispositivo. */
export function dailyIndex(key: string, n: number, salt = ''): number {
  let h = 5381;
  for (const c of key + salt) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0;
  return h % n;
}

export const dailyRiddle = (key: string): Riddle => RIDDLES[dailyIndex(key, RIDDLES.length)] as Riddle;

export function dailyRumors(key: string, count = 3): RumorSeed[] {
  const out: RumorSeed[] = [];
  let i = 0;
  while (out.length < count && i < 100) {
    const r = RUMORS[dailyIndex(key, RUMORS.length, `r${i++}`)] as RumorSeed;
    if (!out.some((x) => x.id === r.id)) out.push(r);
  }
  return out;
}

export const normalize = (s: string): string =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ ]/g, ' ').replace(/\b(el|la|los|las|un|una|es|soy)\b/g, ' ').replace(/\s+/g, ' ').trim();

/** Acepta la respuesta exacta o una frase que contenga la respuesta como palabra completa (sin tildes ni artículos). */
export function checkAnswer(r: Pick<Riddle, 'answers'>, input: string): boolean {
  const given = normalize(input);
  if (given.length < 2 && !/^\d$/.test(given)) return false; // las respuestas numéricas pueden ser una cifra
  return r.answers.some((a) => {
    const n = normalize(a);
    return given === n || ` ${given} `.includes(` ${n} `);
  });
}
