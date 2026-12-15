export interface ChangelogEntry {
  version: string;
  notes: string[];
}
/** Novedades que se muestran dentro de la app (complementan las notas de la Release OTA). */
export const CHANGELOG: ChangelogEntry[] = [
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
