import type { Quirk, Tone, TraitKey } from './schemas/state';

export interface SettingTemplate {
  id: string;
  name: string;
  worldName: string;
  tagline: string;
  /** Acento camaleónico (tripleta RGB) que tiñe halo, botón principal y detalles. */
  accent: string;
  premise: string;
  conflict: string;
  factions: string[];
  tone: Tone;
  /** Ambiente sonoro sugerido (índice en SCENES). */
  ambient: number;
  /** Ganchos de inicio. */
  hooks?: string[];
}

const t = (p: Partial<Tone>): Tone => ({ crudo: 3, melancolico: 3, epico: 3, distendido: 3, intriga: 3, terror: 1, ...p }) as Tone;

export const SETTINGS: SettingTemplate[] = [
  { id: 'fantasia-oscura', name: 'Fantasía oscura', worldName: 'Orvandel', tagline: 'Reino de Ceniza', accent: '96 110 230', ambient: 2, premise: 'Un reino marchito donde la magia cobra deudas en recuerdos.', conflict: 'El rey enfermo no muere y la corte se devora desde dentro.', factions: ['La Corte Marchita', 'Los Hijos del Bosque', 'La Hermandad de Ceniza'], tone: t({ crudo: 8, melancolico: 7, intriga: 6 }) },
  { id: 'taberna-medieval', name: 'Taberna e intriga medieval', worldName: 'La Posada del Cuervo', tagline: 'Intriga entre jarras', accent: '217 140 66', ambient: 1, premise: "La taberna Ballentine's es terreno neutral entre casas rivales; todo se negocia entre jarras.", conflict: 'Un asesinato en la bodega amenaza la tregua entre las tres casas.', factions: ['Casa Valdor', 'Gremio de Mercaderes', 'La Guardia de la Ciudad'], tone: t({ intriga: 8, distendido: 5, crudo: 4 }) },
  { id: 'cyberpunk', name: 'Cyberpunk', worldName: 'Neón de Cobalto', tagline: 'Lluvia ácida y memorias en venta', accent: '56 200 220', ambient: 4, premise: 'Neo-Madrid 2089: la lluvia ácida, el neón y las corporaciones que poseen hasta tus recuerdos.', conflict: 'Un fragmento de IA robada puede liberar o esclavizar a toda la ciudad.', factions: ['Corporación Aurelia', 'Los Sin Red', 'Policía Municipal Privatizada'], tone: t({ crudo: 7, intriga: 7, melancolico: 5 }) },
  { id: 'misterio-victoriano', name: 'Misterio victoriano', worldName: 'Bruma Victoriana', tagline: 'Crímenes que la niebla no quiere resolver', accent: '167 139 250', ambient: 0, premise: 'Londres, 1889. La niebla esconde sociedades secretas y crímenes imposibles.', conflict: 'Cada víctima guarda un lazo con el pasado de uno de vosotros.', factions: ['Scotland Yard', 'El Club Meridiano', 'Los Huérfanos del Támesis'], tone: t({ intriga: 9, terror: 5, melancolico: 5 }) },
  { id: 'sci-fi', name: 'Ciencia ficción', worldName: 'Espira Astral', tagline: 'Una nave que empieza a susurrar', accent: '94 200 160', ambient: 8, premise: 'La nave generacional Ítaca lleva tres siglos en ruta y empieza a susurrar.', conflict: 'El ordenador central oculta el verdadero destino del viaje.', factions: ['Mando de Cubierta', 'Los Hidropónicos', 'El Coro del Núcleo'], tone: t({ intriga: 7, epico: 6, terror: 4 }) },
  { id: 'apocaliptico', name: 'Apocalíptico', worldName: 'Yermo de Sal', tagline: 'Agua, fe y traiciones', accent: '200 80 80', ambient: 9, premise: 'Veinte años después del Silencio, los supervivientes se agrupan en asentamientos frágiles.', conflict: 'Escasea el agua y alguien dentro del refugio está vendiendo vuestra posición.', factions: ['El Refugio', 'Los Carroñeros', 'Los Predicadores del Alba'], tone: t({ crudo: 8, melancolico: 8, terror: 4 }) },
  { id: 'archipielago-bruma', name: 'Mares de bruma', worldName: 'Archipiélago de la Bruma', tagline: 'Galeones fantasma y faros ciegos', accent: '79 163 160', ambient: 6, premise: 'Cien islas perdidas en una niebla que borra los mapas, donde los barcos hundidos regresan a puerto sin tripulación.', conflict: 'El faro que guiaba a todos se ha apagado y alguien está vendiendo las rutas a los muertos.', factions: ['La Hermandad del Puerto Ciego', 'La Real Compañía de Ultramar', 'Los Ahogados'], tone: t({ intriga: 7, melancolico: 6, epico: 5 }), hooks: ['Un galeón sin nadie a bordo atraca con tu nombre en el cuaderno de bitácora.', 'La farera te entrega una lente rota y un plazo: tres mareas.', 'En la subasta del puerto venden la carta de una isla que no existe.'] },
  { id: 'imperio-ceniza', name: 'Fantasía oriental oscura', worldName: 'Imperio de Ceniza', tagline: 'Lluvia gris y faroles carmesí', accent: '192 57 47', ambient: 2, premise: 'Un imperio de pagodas bajo una ceniza que no deja de caer desde que el último emperador quemó los archivos.', conflict: 'El acero juramentado de las casas empieza a recordar a quién traicionó.', factions: ['La Corte de los Faroles', 'Los Monjes sin Nombre', 'La Casa Arashi'], tone: t({ crudo: 6, melancolico: 7, intriga: 7 }), hooks: ['Un farol carmesí se enciende en la puerta de quien morirá antes del alba, y hoy es la tuya.', 'Te encargan escoltar una urna que susurra órdenes militares.', 'Una niña asegura ser el emperador y conoce la contraseña de la guardia.'] },
  { id: 'dunas-obsidiana', name: 'Desierto arcano', worldName: 'Dunas de Obsidiana', tagline: 'Ruinas colosales y arena que recuerda', accent: '226 163 58', ambient: 9, premise: 'Un desierto de basalto donde las constelaciones marcan caminos y la arena repite lo que oyó hace siglos.', conflict: 'Algo bajo las ruinas está reescribiendo las estrellas, y las caravanas se pierden en masa.', factions: ['El Gremio de Caravanas', 'Las Lectoras del Cielo', 'Los Saqueadores de Basalto'], tone: t({ epico: 7, intriga: 6, melancolico: 4 }), hooks: ['Una estatua enterrada abre los ojos y pide agua.', 'La arena repite, con tu voz, una frase que aún no has dicho.', 'El mapa estelar de la caravana ha cambiado durante la noche.'] },
  { id: 'feria-espejos', name: 'Feria maldita', worldName: 'La Feria de los Espejos', tagline: 'Carpas sombrías y reflejos con hambre', accent: '185 119 158', ambient: 7, premise: 'Una feria victoriana llega sin anunciarse, instala sus carpas fuera del pueblo y ofrece deseos a cambio de reflejos.', conflict: 'Quienes entran en la casa de los espejos salen cambiados, y el maestro de pista quiere uno más.', factions: ['La Troupe', 'Los Sin Reflejo', 'La Comisaría del Condado'], tone: t({ terror: 6, intriga: 8, melancolico: 5 }), hooks: ['Tu reflejo te saluda con un segundo de retraso y te entrega una entrada.', 'La pitonisa devuelve el dinero y cierra la carpa al verte.', 'Un niño busca a su madre, que acaba de salir riendo sin reconocerlo.'] },
  { id: 'frontera-hierro', name: 'Western sobrenatural', worldName: 'Frontera de Hierro', tagline: 'Cañones, vías y reliquias que zumban', accent: '47 181 174', ambient: 9, premise: 'Una frontera árida cosida por un tren acorazado que transporta reliquias capaces de torcer la suerte.', conflict: 'El último vagón llegó vacío y los muertos del cañón han empezado a cobrar peaje.', factions: ['La Compañía del Ferrocarril', 'Los Forajidos del Cañón', 'La Orden del Sello'], tone: t({ crudo: 8, epico: 6, intriga: 5 }), hooks: ['El sheriff te nombra ayudante cinco minutos antes de desaparecer.', 'En tu bolsillo hay una bala grabada con la fecha de mañana.', 'El tren se detiene en medio de la nada porque alguien llama desde dentro del furgón sellado.'] },
  { id: 'abismo-abisal', name: 'Horror submarino', worldName: 'Estación Abisal', tagline: 'Ojos de buey frente a la fosa', accent: '31 168 216', ambient: 8, premise: 'Una estación retrofuturista al borde de una fosa oceánica, iluminada por lámparas viejas y criaturas que brillan.', conflict: 'La radio recibe voces de la tripulación que aún no ha muerto, y algo golpea las compuertas desde fuera.', factions: ['Dirección de la Estación', 'El Turno de Noche', 'Los Fieles de la Fosa'], tone: t({ terror: 7, intriga: 6, melancolico: 4 }), hooks: ['El ascensor de superficie vuelve con un pasajero que se parece a ti.', 'Una especie luminosa imita el código de emergencia en la ventana.', 'Faltan tres trajes y el registro dice que nadie ha salido.'] },
];

export interface Dilemma {
  id: string;
  question: string;
  options: { text: string; compass: { x: number; y: number }; trait: TraitKey; backstory: string }[];
}

export const DILEMMAS: Dilemma[] = [
  {
    id: 'hambruna',
    question: 'Durante una hambruna, encuentras comida suficiente para ti o para todo tu barrio durante una semana.',
    options: [
      { text: 'La reparto entre todos, aunque yo pase hambre.', compass: { x: -45, y: -10 }, trait: 'empatia', backstory: 'Una vez lo sacrificó todo por su gente y aún carga con el hambre y el orgullo de aquel invierno.' },
      { text: 'Me la quedo: sobrevivir es lo primero.', compass: { x: 45, y: 10 }, trait: 'sigilo', backstory: 'Aprendió pronto que la gratitud no llena el estómago, y no se arrepiente… del todo.' },
    ],
  },
  {
    id: 'traicion',
    question: 'Tu mejor amigo ha cometido un crimen grave y la autoridad te pregunta directamente.',
    options: [
      { text: 'Miento por él. La lealtad no se negocia.', compass: { x: -20, y: 40 }, trait: 'labia', backstory: 'Mintió por quien quería y aprendió cuánto pesa una mentira que protege.' },
      { text: 'Digo la verdad. La justicia está por encima.', compass: { x: 20, y: -45 }, trait: 'temple', backstory: 'Entregó a quien más quería por una idea de justicia que todavía discute consigo.' },
    ],
  },
  {
    id: 'poder',
    question: 'Se te ofrece un poder enorme a cambio de olvidar para siempre a alguien que amaste.',
    options: [
      { text: 'Rechazo: mis recuerdos son lo que soy.', compass: { x: -30, y: 20 }, trait: 'empatia', backstory: 'Prefiere cargar con su pérdida antes que renunciar a lo que le hizo humano.' },
      { text: 'Acepto: el poder permite proteger a más gente.', compass: { x: 35, y: -20 }, trait: 'ingenio', backstory: 'Hizo un trato frío y racional; a veces siente un hueco que no sabe nombrar.' },
    ],
  },
];

const q = (id: string, kind: Quirk['kind'], name: string, description: string, trait?: TraitKey): Quirk => ({ id, kind, name, description, trait });

export const QUIRKS: Quirk[] = [
  q('v-labia', 'virtud', 'Lengua de plata', 'Ventaja al convencer o negociar.', 'labia'),
  q('v-ojo', 'virtud', 'Ojo de lince', 'Ventaja al investigar o descubrir detalles.', 'ingenio'),
  q('v-templ', 'virtud', 'Corazón de hierro', 'Ventaja al resistir miedo o presión.', 'temple'),
  q('v-sombra', 'virtud', 'Paso de sombra', 'Ventaja al moverse sin ser visto.', 'sigilo'),
  q('v-confi', 'virtud', 'Confidente', 'Ventaja al consolar o leer a alguien.', 'empatia'),
  q('d-orgullo', 'defecto', 'Orgullo herido', 'Desventaja al pedir ayuda o ceder.', 'labia'),
  q('d-curios', 'defecto', 'Curiosidad insaciable', 'Desventaja al resistir investigar lo prohibido.', 'temple'),
  q('d-temblor', 'defecto', 'Manos temblorosas', 'Desventaja al actuar con sigilo bajo presión.', 'sigilo'),
  q('d-rencor', 'defecto', 'Rencor', 'Desventaja al tratar con quien te ofendió.', 'empatia'),
  q('d-dudas', 'defecto', 'Dudas paralizantes', 'Desventaja al improvisar planes.', 'ingenio'),
];

export const TRAIT_VALUES = [3, 2, 1, 0, -1] as const;
