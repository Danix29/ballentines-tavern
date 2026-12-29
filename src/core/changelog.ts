export interface ChangelogEntry {
  version: string;
  notes: string[];
}
/** Novedades que se muestran dentro de la app (complementan las notas de la Release OTA). */
export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '1.5.0',
    notes: [
      'Las actualizaciones van firmadas con ML-DSA-44, un algoritmo resistente a ordenadores cuánticos. Si la firma no es válida, no se instalan.',
      'El Catálogo oficial también va firmado, y cada historia que descargas se comprueba contra él.',
      'En Fuentes y en cada historia se ve si viene de la «Fuente oficial verificada (ML-DSA-44)» o de una «Fuente externa sin firmar».',
      'Si dos fuentes traen la misma historia, siempre manda la oficial verificada.',
    ],
  },
  {
    version: '1.4.0',
    notes: [
      'El Director recuerda toda la historia: antes se le escapaban tramos enteros en capítulos largos. Las partidas en curso se ponen al día solas.',
      'Nuevo en Más: «Qué recuerda el Director», para leer sus resúmenes y corregirlos en tus partidas locales.',
      'Con una sola clave, si un modelo agota su cuota responde el siguiente. Ilustrar ya no deja sin cuota a la narración.',
      'Lo que cambies en tu ficha o en los ajustes mientras el Director escribe ya no se pierde.',
      'Menos esperas: no hay que aguardar a los resúmenes, y los pequeños errores de una respuesta se corrigen en tu móvil.',
      'Aguanta los cortes breves de red y explica cuándo el filtro de contenido ha bloqueado una escena.',
    ],
  },
  {
    version: '1.3.1',
    notes: [
      'La app arranca bastante más rápido y descarga un tercio menos antes de mostrarse.',
      'Las partidas largas se abren y cambian de pestaña con más soltura. Se muestran los 40 últimos mensajes; el resto está en «Ver anteriores».',
      'Cambiar de pantalla ya no deja ver un «Cargando…» si no hace falta.',
      'Los dados 3D bajan solos la resolución si el móvil no llega, y resaltar el texto al narrar gasta menos batería.',
    ],
  },
  {
    version: '1.3.0',
    notes: [
      'La escena aparece mientras el Director la escribe: ya no esperas a que termine para empezar a leer. Se apaga en Ajustes > Lectura.',
      'Voces para los personajes: cada uno habla con la suya al narrar en voz alta. Se activa en Ajustes > Narrador (voz).',
      'Publica tus historias: el editor abre en GitHub la propuesta ya escrita, y la envías tú desde tu cuenta.',
      'En el ordenador, con la app instalada, puedes abrir archivos de historia directamente con ella.',
    ],
  },
  {
    version: '1.2.0',
    notes: [
      'Partida de muestra: aprende a jugar en cuatro escenas, sin clave ni conexión.',
      'Mesa completa: combate con iniciativa y estados, mapa táctico con niebla, bestiario, duelos, tiradas secretas y pantalla de mesa.',
      'Tu personaje crece: niveles y talentos, inventario y tienda, compañeros, red de vínculos, ficha editable y PDF.',
      'Dirige como quieras: ritmo de la escena, memoria fijada, misiones, planes de las facciones, narrador humano y reescribir la última escena.',
      'Editor de libros-juego, mapa de ramas, logros, mundos al azar y segundas partes de tus campañas.',
      'Mezclador de ambientes, sonido según la tensión, efectos de sonido, álbum de la campaña, dados de tu color y temas creados desde una imagen.',
      'Tus datos a salvo: copias automáticas, llevar una campaña o los ajustes a otro móvil y control del espacio ocupado.',
      'Gasta menos batería: el tablero 3D duerme en reposo y la app arranca con menos carga. Los temas claros ya se leen bien.',
    ],
  },
  {
    version: '1.1.0',
    notes: [
      'El botón Atrás de Android ya funciona: cierra paneles y diálogos, vuelve de pantalla y en el inicio deja la app en segundo plano.',
      'Vuelve el zoom con los dedos, se corrige el margen superior e inferior duplicado y la interfaz se comporta mejor al tocar y al escribir.',
      'El mensaje sin enviar se conserva, releer el relato ya no salta al final y puedes copiar pasajes del Director.',
      'Invitar a la mesa con un enlace, deshacer al archivar o borrar, y la app recuerda tu pestaña y tus dados.',
      'Errores en castellano, aviso de «Sin conexión» y mejoras de accesibilidad.',
    ],
  },
  {
    version: '1.0.2',
    notes: [
      'Mi mando (Anfitrión): «Enviar decisión» espera la confirmación real del ordenador y, si no llega, recupera tu texto y te pide re-escanear el QR.',
      'Resolver ronda y Forzar solo se activan cuando tiene sentido, y avisan si la ronda no avanza.',
    ],
  },
  {
    version: '1.0.1',
    notes: [
      'Quien proyecta la partida puede jugar su personaje desde el móvil con «Mi mando (Anfitrión)»: usa su asiento, sin duplicarse en la ronda.',
      'Control de mesa en ese mando: Resolver ronda, Forzar, Reintentar turno y narrador.',
      'Si un turno falla ya no queda «El Director está escribiendo…» junto al aviso de error.',
      'Mesa de cartógrafo algo más oscura para que los dados de latón se distingan mejor.',
    ],
  },
  {
    version: '1.0.0',
    notes: [
      'Versión 1.0: el catálogo de ilustraciones queda completo, con 12 mundos, 14 retratos, 12 dados y 9 mesas.',
      'Seis dados nuevos: Obsidiana carmesí, Hielo abisal, Jade imperial, Latón relojero, Nebulosa astral y Hueso dorado. Se desbloquean jugando.',
      'Cinco mesas nuevas: Mesa de cartógrafo, Altar de obsidiana, Cubierta de galeón, Tatami de laca y Consola neón, con relieve y acabados propios.',
      'Todo lo anterior, ya consolidado: voz neuronal sin conexión con seguimiento palabra a palabra, Proyectar adaptable y 16 historias con 3 packs offline.',
    ],
  },
  {
    version: '0.9.6',
    notes: [
      'La app se adapta al ancho: en tablet y escritorio usa varias columnas en lugar de una tira estrecha.',
      'Proyectar con letra mucho más grande, y botones A- y A+ para cambiar el tamaño al momento.',
      'Nuevo ajuste «Seguir texto al narrar»: la palabra que se lee se resalta y el texto la acompaña.',
    ],
  },
  {
    version: '0.9.5',
    notes: [
      'Historias se abre en la Biblioteca, con los packs y el botón Fuentes arriba.',
      'Si el Catálogo oficial no carga, se avisa y puedes reintentar.',
      'Mesa de dados más simple: toca los dados, míralos en la bandejita 3D, quítalos con un toque y lanza.',
    ],
  },
  {
    version: '0.9.4',
    notes: [
      'La biblioteca incluye el Catálogo oficial: doce historias y tres packs sin pegar ninguna dirección.',
      'Sin conexión, la biblioteca abre al instante con lo que ya tienes guardado.',
      'La app es software libre (GPL-3.0), con los créditos de voces e historias.',
    ],
  },
  {
    version: '0.9.3',
    notes: [
      'Nueva campaña en cuatro tarjetas, con facciones que puedes editar, quitar y añadir.',
      'El tono se elige ajustando cinco parámetros o respondiendo cinco preguntas.',
      'Los apartados de Ajustes se pliegan y muestran un resumen.',
      'Compartir la app tiene su propio botón en Cuenta.',
      'Los cuadros de texto crecen con lo que escribes.',
    ],
  },
  {
    version: '0.9.2',
    notes: [
      'La cámara encuadra todos los dados a la vez; con más de seis aparece un resumen por tipo de dado.',
      'Los seis sets tienen textura propia: obsidiana, ámbar, hueso, escarcha, espectro y bronce.',
      'Mesas con marco en relieve, herrajes y sombras. El modo ahorro las simplifica.',
    ],
  },
  {
    version: '0.9.1',
    notes: [
      'Cambiar o borrar una voz sin conexión libera la memoria que ocupaba.',
    ],
  },
  {
    version: '0.9.0',
    notes: [
      'Voz sin conexión: descárgala en Ajustes y el narrador funciona en modo avión.',
      'Dos voces en castellano, una ligera y otra de más calidad.',
      'Si la voz de Gemini no está disponible, se usa la descargada antes que la del sistema.',
    ],
  },
  {
    version: '0.8.1',
    notes: [
      'El mando ignora mensajes mal formados de la sala.',
      'En pantalla completa, Esc sale de ella sin cerrar la proyección.',
      'Un doble clic ya no abre dos mesas.',
    ],
  },
  {
    version: '0.8.0',
    notes: [
      'Modo Proyectar: juega en grupo en una tele, portátil o proyector.',
      'Decidid juntos en la pantalla grande o cada uno desde su móvil, escaneando un QR.',
      'Los enlaces de sala abren directamente la unión a la mesa.',
    ],
  },
  {
    version: '0.7.0',
    notes: [
      'Seis mundos nuevos con ganchos de inicio y su propio ambiente.',
      'Ocho personajes listos para jugar, con retrato.',
      'Veintisiete acertijos más, con dificultad y pistas progresivas.',
      'Dados ilustrados en la vitrina.',
      'El gesto de deslizar ya no choca con el de volver atrás.',
    ],
  },
  {
    version: '0.6.5',
    notes: [
      'Desliza a los lados para cambiar de pestaña.',
      'Nuevo logo en la cabecera y tarjetas más rectangulares.',
      'Luz tras tu personaje y efectos de fondo: farolillos, lluvia o nieve.',
      'Seis ambientes sonoros nuevos.',
      'Los dados se lanzan y asientan más rápido.',
    ],
  },
  {
    version: '0.6.0',
    notes: [
      'Ahora también en iPhone, Windows y Mac: instálala desde el navegador y juega sin conexión.',
      'Nuevo selector de temas con vista previa de cada uno.',
      'Ajustes más claros, claves de Gemini plegables y apodo en Cuenta.',
      'Comparte la app con un enlace o un código QR.',
    ],
  },
  {
    version: '0.5.0',
    notes: [
      'Dos historias nuevas: La séptima campanada y El jardín de la Ítaca.',
      'Biblioteca con buscador, filtros, packs para descargar de golpe y fuentes comunitarias.',
      'Agotar la cuota de voz ya no pausa tus claves para el Director ni para las imágenes.',
    ],
  },
  {
    version: '0.4.3',
    notes: [
      'La voz expresiva usa Gemini 3.8 TTS, con un segundo modelo de respaldo.',
      'El diagnóstico explica por qué falla la voz de Gemini.',
      'La voz del dispositivo sigue funcionando aunque no se puedan listar las voces.',
    ],
  },
  {
    version: '0.4.2',
    notes: [
      'Narrador expresivo con Gemini (tu clave), con caché para volver a escuchar sin conexión.',
      'La voz del dispositivo lee párrafos enteros; elige voz, velocidad y tono en Ajustes.',
      'Al pasar una historia al Director IA ya no sale un error y conservas tus opciones como sugerencias.',
      'Sin conexión ya no se ofrece ir a Ajustes; capitular corregida en el modo Novela.',
    ],
  },
  {
    version: '0.4.1',
    notes: [
      'En las historias, un doble toque ya no avanza dos pasos ni crea dos campañas.',
      'Al volver de Ajustes regresas a la historia que estabas jugando.',
      'Descargas y copias de historias con comprobaciones más estrictas.',
    ],
  },
  {
    version: '0.4.0',
    notes: [
      'Nueva pestaña Historias: libro-juego sin conexión con tiradas en 3D y dos historias incluidas.',
      'Continúa cualquier historia con el Director IA, desde el menú o al llegar a un final.',
      'Importa historias .btstory.json o descárgalas de la biblioteca, siempre con sus créditos.',
      'Errores de retratos y portadas más claros.',
    ],
  },
  {
    version: '0.3.2',
    notes: [
      'Ilustraciones reales para mundos y rostros.',
      'Genera portadas de campañas y mundos, y retratos de personaje, con tu clave de Gemini.',
    ],
  },
  {
    version: '0.3.1',
    notes: [
      'Al reconectar ya no se duplican los mensajes pendientes que el servidor había confirmado.',
      'Un error en el turno o en un susurro ya no se oculta mientras el otro sigue en curso.',
      'No se puede lanzar un segundo susurro mientras el Director responde al anterior.',
      'En Esperar a todos solo queda el botón de resolver de la ronda.',
    ],
  },
  {
    version: '0.3.0',
    notes: [
      'Nuevo icono: d20 con la llama de la chimenea sobre negro (adaptativo, monocromo y web).',
      'Narrar usa voz nativa de Android (requiere el APK nuevo; con el APK anterior sigue la voz del WebView).',
      'Los avisos se ven en toda la app; el anfitrión puede volver a Híbrido o Directo desde Esperar a todos.',
      'Los susurros al Director ya no esperan a un turno público en curso.',
      'Reconexión más fiable: recupera la presencia al volver a la app y no pierde mensajes pendientes.',
    ],
  },
  {
    version: '0.2.3',
    notes: [
      'Mesa (OOC) y Susurro consultan siempre al Director en solitario; en línea eliges entre chat de grupo y susurro privado.',
      'Narrar y Marcar funcionan: lectura con estado Detener, marcadores persistentes y listado en Más > Marcadores.',
      'Sala de espera antes de empezar una mesa online, con jugadores en vivo, ritmo y botón Iniciar partida.',
      'Nuevo ritmo Híbrido: avanza con quien está conectado sin bloquear por los ausentes, con Resolver turno ahora.',
      'Realtime más estable (una sola suscripción, reconexión con espera y recarga al volver a la app).',
      'Avisos puntuales (p. ej. Ilustrar sin imágenes) como notificación descartable y cabecera compacta.',
    ],
  },
  {
    version: '0.2.2',
    notes: [
      'Los modelos de Ajustes se aplican al instante a las campañas en curso.',
      'Si un modelo tarda demasiado se prueba el siguiente y se aparta 3 minutos; los modelos 3.5 tienen al menos 35 s.',
      'Si el turno falla o lo cancelas, tu mensaje vuelve a la caja de texto en vez de quedarse sin respuesta.',
      'Mensajes de error en castellano sin textos técnicos y cabecera de la partida sin truncar en móvil.',
    ],
  },
  {
    version: '0.2.1',
    notes: [
      'Primera actualización OTA real: la app arranca más rápido (bundle principal ~84 kB, el resto en chunks).',
      'Copias cifradas más robustas: se validan los parámetros del archivo antes de descifrar.',
      'Dados 3D: toque para saltar el acercamiento, efectos anclados al dado ganador y menos trabajo por fotograma.',
      'El audio ambiental se pausa en segundo plano; el dictado comprueba que esté disponible.',
      'Cancelar o salir de la partida corta de verdad las esperas y los reintentos del Director.',
    ],
  },
  {
    version: '0.2.0',
    notes: [
      'Actualizaciones OTA corregidas en Android (CapacitorHttp, sin errores de red por CORS).',
      'Si Gemini está saturado (503) el Director prueba otros modelos y espera 30 segundos de forma inmersiva, con cancelación.',
      'La campaña sin escena inicial se recupera sola al volver a entrar.',
      'Dados 3D: acercamiento al resultado con el número derecho, y efectos de 20 natural y 1 natural.',
      'Mundos propios, tarjeta de personaje en PNG, importar y exportar JSON, sistemas de reglas 2d6 y narrativo puro.',
      'Flashback, negociación, hoguera, minijuegos, tablero de investigación, tiempo libre, ramas What-If y más acciones.',
      'Diario, reputación, reloj del mundo, línea temporal, mapa, galería, Salón de la Fama y exportación de la crónica.',
      'Copias de seguridad cifradas, avisos de turno, lectura inmersiva, gestos, ergonomía a una mano y diseño para tabletas.',
    ],
  },
  {
    version: '0.1.2',
    notes: [
      'Gestor de API Keys: etiquetas, estado, probar clave, activar o desactivar, prioridad y claves distintas para texto e imágenes.',
      'Rotación automática al alcanzar el límite de una clave, sin cortar la partida.',
      'El concepto del personaje ya no tiene límite de longitud y se puede editar desde la ficha.',
    ],
  },
  {
    version: '0.1.1',
    notes: [
      'Rediseño completo: negro AMOLED real, tipografía gótica y editorial, iconos propios y atmósfera camaleónica por mundo.',
      'Nuevas secciones: Jugar, Mundos, Dados, Mesas, Acertijos y Crónicas.',
      'Acertijo diario del tabernero con recompensa de Puntos de Destino (Ventaja en una tirada).',
      'Rango de taberna, vitrina de dados desbloqueables y reproductor de ambiente sonoro.',
      'Partida con Modo Novela y Modo Tarjetas.',
      'Modelos por defecto actualizados (gemini-4-hydrogen y gemini-3.5-flash-lite), con modelo personalizado y migración automática.',
      'Generación de imágenes desactivada por defecto para no agotar claves gratuitas.',
    ],
  },
  { version: '0.1.0', notes: ['Primera versión: Director IA con Gemini (BYOK), dados 3D, multijugador en Supabase y actualizaciones OTA.'] },
];
