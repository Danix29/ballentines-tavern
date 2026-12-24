import { lazy, type ComponentType } from 'react';
import type { ActionCtx } from './types';

type Screen = ComponentType<{ ctx: ActionCtx }>;
/** Cada acción carga su módulo al abrirse. Los que comparten fichero comparten descarga. */
const L = <K extends string>(load: () => Promise<Record<K, Screen>>, name: K) => lazy(async () => ({ default: (await load())[name] }));
const Board = lazy(async () => {
  const { InvestigationBoard } = await import('./Board');
  return { default: ({ ctx }: { ctx: ActionCtx }) => <InvestigationBoard campaignId={ctx.snap.campaignId} entities={ctx.snap.entities} onClose={ctx.close} /> };
});

export type IconName = 'IconBook' | 'IconCandle' | 'IconClock' | 'IconCompass' | 'IconD20' | 'IconFlame' | 'IconMap' | 'IconSparkle' | 'IconUsers' | 'IconWhisper';
export interface ActionItem { id: string; label: string; hint: string; icon: IconName; Screen: Screen }

export const ACTION_GROUPS: { title: string; items: ActionItem[] }[] = [
  {
    title: 'Historia',
    items: [
      { id: 'repaso', label: 'Anteriormente en…', hint: 'Repaso sin gastar clave', icon: 'IconBook', Screen: L(() => import('./CampaignModals'), 'RecapModal') },
      { id: 'caminos', label: '¿Por dónde seguimos?', hint: 'Tres escenas posibles para elegir', icon: 'IconSparkle', Screen: L(() => import('./DirectorModals'), 'ProposalsModal') },
      { id: 'reescribir', label: 'Reescribir la última escena', hint: 'Con la indicación que quieras', icon: 'IconBook', Screen: L(() => import('./DirectorModals'), 'RegenerateModal') },
      { id: 'ritmo', label: 'Ritmo de la escena', hint: 'Acción, conversación, misterio…', icon: 'IconClock', Screen: L(() => import('./DirectorModals'), 'PaceModal') },
      { id: 'misiones', label: 'Misiones', hint: 'Lo que la mesa tiene pendiente', icon: 'IconCompass', Screen: L(() => import('./CampaignModals'), 'QuestsModal') },
      { id: 'memoria', label: 'Qué recuerda el Director', hint: 'Lee y corrige sus resúmenes', icon: 'IconBook', Screen: L(() => import('./Memory'), 'MemoryModal') },
      { id: 'fijados', label: 'Memoria fijada', hint: 'Hechos que el Director no puede olvidar', icon: 'IconSparkle', Screen: L(() => import('./CampaignModals'), 'PinnedModal') },
      { id: 'facciones', label: 'Planes de las facciones', hint: 'Un reloj para cada una', icon: 'IconClock', Screen: L(() => import('./WorldModals'), 'FactionsModal') },
      { id: 'codice', label: 'Códice', hint: 'Personajes, lugares y objetos del mundo', icon: 'IconBook', Screen: L(() => import('./DirectorModals'), 'CodexModal') },
      { id: 'coherencia', label: 'Buscar contradicciones', hint: 'Repasa la historia y fija lo correcto', icon: 'IconCompass', Screen: L(() => import('./DirectorModals'), 'CoherenceModal') },
      { id: 'narrar', label: 'Narrar yo', hint: 'Partida con narrador humano, sin IA', icon: 'IconWhisper', Screen: L(() => import('./DirectorModals'), 'NarrateModal') },
      { id: 'flashback', label: 'Flashback', hint: 'Estaba preparado (cuesta 1 de estrés)', icon: 'IconClock', Screen: L(() => import('./Basics'), 'FlashbackModal') },
      { id: 'giro', label: 'Giro del destino', hint: 'Gasta 1 Destino para forzar un giro', icon: 'IconFlame', Screen: L(() => import('./Basics'), 'TwistModal') },
      { id: 'negociar', label: 'Negociación', hint: 'Barra de persuasión con argumentos', icon: 'IconWhisper', Screen: L(() => import('./Negotiation'), 'NegotiationModal') },
      { id: 'hoguera', label: 'Hoguera', hint: 'Preguntas guiadas que unen al grupo', icon: 'IconCandle', Screen: L(() => import('./Basics'), 'CampfireModal') },
      { id: 'libre', label: 'Tiempo libre', hint: 'Descansar, proyectos, pistas y vínculos', icon: 'IconBook', Screen: L(() => import('./Downtime'), 'DowntimeModal') },
      { id: 'tablero', label: 'Tablero de investigación', hint: 'Pistas, sospechosos y conexiones', icon: 'IconCompass', Screen: Board },
    ],
  },
  {
    title: 'Combate y dados',
    items: [
      { id: 'combate', label: 'Combate e iniciativa', hint: 'Turnos, asaltos y puntos de golpe', icon: 'IconD20', Screen: L(() => import('./CombatModal'), 'CombatModal') },
      { id: 'mapa', label: 'Mapa táctico', hint: 'Fichas y niebla', icon: 'IconMap', Screen: L(() => import('./MapModal'), 'MapModal') },
      { id: 'pantalla', label: 'Pantalla de mesa', hint: 'Mapa e iniciativa a la vista de todos', icon: 'IconMap', Screen: L(() => import('./SharedModals'), 'ScreenModal') },
      { id: 'duelo', label: 'Duelos y tiradas secretas', hint: 'Enfrentadas y solo para tus ojos', icon: 'IconD20', Screen: L(() => import('./PlanModals'), 'DuelModal') },
      { id: 'oraculo', label: 'Tablas aleatorias', hint: 'Nombres, rumores, botín y PNJ', icon: 'IconSparkle', Screen: L(() => import('./TableTools'), 'OracleModal') },
      { id: 'minijuego', label: 'Minijuegos', hint: 'Cerradura, símbolos y respiración', icon: 'IconD20', Screen: L(() => import('./Minigames'), 'MinigamesModal') },
      { id: 'estadisticas', label: 'Estadísticas de tiradas', hint: 'Medias, críticos y pifias', icon: 'IconD20', Screen: L(() => import('./TableTools'), 'StatsModal') },
    ],
  },
  {
    title: 'Personaje',
    items: [
      { id: 'ficha', label: 'Editar ficha y PDF', hint: 'Rasgos, estrés y trasfondo', icon: 'IconUsers', Screen: L(() => import('./HeroModals'), 'SheetModal') },
      { id: 'nivel', label: 'Subir de nivel', hint: 'Rasgos y ramas de talentos', icon: 'IconSparkle', Screen: L(() => import('./HeroModals'), 'LevelModal') },
      { id: 'inventario', label: 'Inventario y tienda', hint: 'Objetos con efecto y monedas', icon: 'IconBook', Screen: L(() => import('./CampaignModals'), 'InventoryModal') },
      { id: 'companeros', label: 'Compañeros y mascotas', hint: 'Quien viaja con el grupo', icon: 'IconUsers', Screen: L(() => import('./HeroModals'), 'CompanionModal') },
      { id: 'vinculos', label: 'Red de vínculos', hint: 'Quién quiere y quién teme a quién', icon: 'IconCompass', Screen: L(() => import('./HeroModals'), 'BondsModal') },
      { id: 'retrato', label: 'Encuadrar retrato', hint: 'Recorte y marco', icon: 'IconCandle', Screen: L(() => import('./HeroModals'), 'FrameModal') },
      { id: 'historial', label: 'Historial de la ficha', hint: 'Todo lo que ha cambiado', icon: 'IconClock', Screen: L(() => import('./HeroModals'), 'HistoryModal') },
      { id: 'ayuda', label: 'Ayudar a un aliado', hint: 'Gasta 1 Destino: Ventaja para él', icon: 'IconSparkle', Screen: L(() => import('./Basics'), 'HelpModal') },
    ],
  },
  {
    title: 'Mesa',
    items: [
      { id: 'seguridad', label: 'Seguridad de mesa', hint: 'Tarjeta X, líneas y velos', icon: 'IconFlame', Screen: L(() => import('./TableTools'), 'SafetyModal') },
      { id: 'cero', label: 'Sesión cero', hint: 'Acordad qué historia queréis', icon: 'IconFlame', Screen: L(() => import('./PlanModals'), 'SessionZeroModal') },
      { id: 'votar', label: 'Votación rápida', hint: 'Decidid entre todos', icon: 'IconUsers', Screen: L(() => import('./Basics'), 'PollModal') },
      { id: 'cuando', label: '¿Cuándo jugamos?', hint: 'Encuesta con el próximo fin de semana', icon: 'IconUsers', Screen: L(() => import('./SharedModals'), 'AvailabilityModal') },
      { id: 'efectos', label: 'Efectos de sonido', hint: 'Trueno, campana, portazo…', icon: 'IconFlame', Screen: L(() => import('./StageModals'), 'SfxModal') },
      { id: 'agenda', label: 'Calendario y agenda', hint: 'Sucesos del mundo y próxima partida', icon: 'IconMap', Screen: L(() => import('./PlanModals'), 'CalendarModal') },
      { id: 'imagen', label: 'Enviar una imagen', hint: 'Un mapa, un dibujo, una referencia', icon: 'IconMap', Screen: L(() => import('./SharedModals'), 'PictureModal') },
      { id: 'dividir', label: 'Dividir o reunir al grupo', hint: 'Escenas paralelas', icon: 'IconMap', Screen: L(() => import('./Basics'), 'SplitModal') },
      { id: 'notas', label: 'Notas de mesa', hint: 'Privadas o compartidas', icon: 'IconBook', Screen: L(() => import('./TableTools'), 'NotesModal') },
    ],
  },
  {
    title: 'Memoria de la campaña',
    items: [
      { id: 'buscar', label: 'Buscar en el relato', hint: 'Encuentra quién dijo qué', icon: 'IconCompass', Screen: L(() => import('./TableTools'), 'SearchModal') },
      { id: 'marcadores', label: 'Marcadores', hint: 'Pasajes que has guardado en esta campaña', icon: 'IconBook', Screen: L(() => import('./Bookmarks'), 'BookmarksModal') },
      { id: 'mejores', label: 'Lo mejor de la sesión', hint: 'Puntúa los pasajes marcados', icon: 'IconSparkle', Screen: L(() => import('./SharedModals'), 'MomentsModal') },
      { id: 'repeticion', label: 'Repetición', hint: 'La partida paso a paso', icon: 'IconClock', Screen: L(() => import('./SharedModals'), 'ReplayModal') },
      { id: 'album', label: 'Álbum de la campaña', hint: 'La historia ilustrada en una página', icon: 'IconBook', Screen: L(() => import('./StageModals'), 'AlbumModal') },
      { id: 'ramas', label: 'Rebobinar o ramificar', hint: 'Explora un "What If"', icon: 'IconBook', Screen: L(() => import('./Branches'), 'BranchModal') },
      { id: 'secuela', label: 'Segunda parte', hint: 'Campaña nueva que hereda esta', icon: 'IconBook', Screen: L(() => import('./WorldModals'), 'SequelModal') },
      { id: 'fin', label: 'Finalizar campaña', hint: 'Epílogo y Salón de la Fama', icon: 'IconSparkle', Screen: L(() => import('./Finale'), 'FinaleModal') },
    ],
  },
];
