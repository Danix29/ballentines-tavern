export interface ChangelogEntry {
  version: string;
  notes: string[];
}
/** Novedades que se muestran dentro de la app (complementan las notas de la Release OTA). */
export const CHANGELOG: ChangelogEntry[] = [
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
