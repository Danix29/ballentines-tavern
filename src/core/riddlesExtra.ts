import type { Riddle } from './riddles';

const X = (id: string, theme: Riddle['theme'], difficulty: 1 | 2 | 3, text: string, answers: string[], hint: string, ...more: string[]): Riddle => ({ id, theme, difficulty, text, answers, hint, more });

/** Ampliación 0.7.0: por temas, tres niveles y pistas progresivas. */
export const EXTRA_RIDDLES: Riddle[] = [
  X('corcho', 'taberna', 1, 'Guardo al preso más alegre de la casa y solo me aplauden cuando me echan.', ['corcho', 'tapón', 'tapon'], 'Vivo en el cuello de alguien.', 'Salgo con un chasquido.'),
  X('levadura', 'taberna', 2, 'No tengo pulmones y hago respirar a la masa; trabajo mejor cuando nadie me mira.', ['levadura', 'fermento', 'masa madre'], 'El panadero me cuida como a un animal.', 'También intervengo en la cerveza.'),
  X('deuda', 'taberna', 2, 'Crezco mientras duermes, engordo sin comer y solo adelgazo si te duele el bolsillo.', ['deuda', 'deudas'], 'El tabernero me apunta con tiza.', 'Se salda.'),
  X('yesca', 'taberna', 3, 'Soy la primera en morir para que otros tengan luz toda la noche, y nadie brinda por mí.', ['yesca', 'cerilla', 'fósforo', 'fosforo'], 'Me busca quien tiene frío.', 'Voy junto al pedernal.'),
  X('ancla', 'mar', 1, 'Viajo miles de leguas para quedarme quieta justo cuando llego.', ['ancla', 'áncora', 'ancora'], 'Peso mucho.', 'Me echan al fondo.'),
  X('faro', 'mar', 1, 'No navego, pero salvo barcos; hablo a destellos y nunca me responden.', ['faro', 'fanal'], 'Vivo sobre las rocas.', 'Tengo un guardián.'),
  X('marea', 'mar', 2, 'Vengo dos veces al día sin que me llamen y me llevo lo que dejaste escrito en la arena.', ['marea', 'mareas', 'pleamar'], 'La luna manda sobre mí.', 'Subo y bajo.'),
  X('sal', 'mar', 2, 'Nací en el agua, pero si vuelvo a ella desaparezco.', ['sal'], 'Me secó el sol.', 'Estoy en tu mesa.'),
  X('brujula', 'mar', 3, 'Siempre señalo al mismo sitio y jamás he estado allí.', ['brújula', 'brujula', 'compás', 'compas'], 'Tengo una aguja que no cose.', 'Los perdidos me miran.'),
  X('huella', 'desierto', 1, 'Cuantos más dejas atrás, más das; el viento me borra sin pedir permiso.', ['huella', 'huellas', 'pisada', 'pisadas', 'paso', 'pasos'], 'Me fabricas al caminar.', 'La arena me guarda un rato.'),
  X('espejismo', 'desierto', 2, 'Te ofrezco agua que no moja y ciudades que no tienen puerta.', ['espejismo', 'ilusión', 'ilusion'], 'Aparezco con el calor.', 'Si te acercas, me voy.'),
  X('duna', 'desierto', 3, 'Camino sin piernas, cambio de forma cada noche y nunca salgo de mi casa.', ['duna', 'dunas'], 'Soy hija del viento.', 'Estoy hecha de millones de granos.'),
  X('epitafio', 'gótico', 2, 'Hablo de alguien que ya no puede desmentirme.', ['epitafio', 'lápida', 'lapida'], 'Se graba en piedra.', 'Se lee entre cipreses.'),
  X('retrato', 'gótico', 2, 'Cumplo años colgado sin envejecer, y mis ojos te siguen aunque no vean.', ['retrato', 'cuadro', 'pintura'], 'Estoy en el pasillo de la mansión.', 'Alguien posó para mí.'),
  X('campana', 'gótico', 1, 'Tengo lengua y no hablo, pero cuando me golpeo el pueblo entero escucha.', ['campana', 'campanas'], 'Vivo en lo alto.', 'Marco bodas y entierros.'),
  X('ataud', 'gótico', 3, 'Quien me fabrica no me quiere, quien me compra no me usa y quien me usa no lo sabe.', ['ataúd', 'ataud', 'féretro', 'feretro'], 'Soy de madera.', 'Acabo bajo tierra.'),
  X('gravedad', 'ciencia ficción', 2, 'No me ves ni me tocas, pero por mí caen las tazas y giran las lunas.', ['gravedad', 'la gravedad'], 'En la nave hay que fabricarme.', 'Sin mí, flotas.'),
  X('contrasena', 'ciencia ficción', 1, 'Solo valgo mientras muy pocos me conozcan; si me gritas, hay que cambiarme.', ['contraseña', 'contrasena', 'clave', 'password'], 'La pide la terminal.', 'Se escribe a escondidas.'),
  X('luzantigua', 'ciencia ficción', 3, 'Llego hoy a tus ojos contando cómo era ayer alguien que quizá ya no existe.', ['luz', 'luz de estrella', 'luz estelar'], 'Tardo mucho en viajar.', 'Salgo de un punto brillante.'),
  X('abanico', 'oriente', 1, 'Duermo cerrado y, al abrirme, traigo un viento pequeño y obediente.', ['abanico'], 'Me agitan con la muñeca.', 'Tengo varillas.'),
  X('tinta', 'oriente', 2, 'Soy noche líquida; si me derramas lo estropeo todo y si me guías lo recuerdo todo.', ['tinta'], 'Vivo en un tintero.', 'El pincel me bebe.'),
  X('cometa', 'oriente', 2, 'Subo cuando el viento me empuja en contra y caigo si sueltan lo que me ata.', ['cometa', 'barrilete'], 'Los niños me persiguen.', 'Un hilo me gobierna.'),
  X('bambu', 'oriente', 3, 'Me doblo ante la tormenta y sigo en pie; por dentro estoy vacío y aun así sostengo casas.', ['bambú', 'bambu', 'caña', 'cana'], 'Crezco muy deprisa.', 'Soy verde y tengo nudos.'),
  X('brindis', 'lógica', 1, 'Cuatro amigos brindan y cada copa choca una sola vez con cada una de las otras. ¿Cuántos choques suenan?', ['seis', '6'], 'No cuentes dos veces la misma pareja.', 'El primero choca tres.'),
  X('tonel', 'lógica', 2, 'El moho de un tonel se duplica cada día y lo cubre entero en treinta días. ¿En qué día cubría la mitad?', ['veintinueve', '29', 'veinte y nueve', 'el 29'], 'Piensa de atrás hacia delante.', 'Un día antes del final.'),
  X('hermanos', 'lógica', 3, 'En una familia cada hija tiene tantos hermanos como hermanas, y cada hijo el doble de hermanas que de hermanos. ¿Cuántos hijos hay en total?', ['siete', '7'], 'Llama H a las hijas y V a los hijos.', 'Hay más hijas que hijos, solo una más.'),
  X('pesas', 'lógica', 3, 'Tienes nueve monedas y una pesa menos. Con una balanza de dos platos, ¿cuál es el mínimo de pesadas que asegura hallarla?', ['dos', '2', 'dos pesadas'], 'Divide en grupos iguales.', 'Tres grupos de tres.'),
];
