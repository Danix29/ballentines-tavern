import { Suspense, lazy, useState } from 'react';
import { IconBook, IconCandle, IconClock, IconCompass, IconD20, IconFlame, IconMap, IconSparkle, IconUsers, IconWhisper } from '@/ui/icons';
import { Modal } from '@/ui/kit';
import { ErrorBoundary } from '@/ui/ErrorBoundary';
import type { ActionCtx } from './types';

const L = <T extends Record<string, React.ComponentType<{ ctx: ActionCtx }>>>(load: () => Promise<T>, name: keyof T) => lazy(async () => ({ default: (await load())[name] as React.ComponentType<{ ctx: ActionCtx }> }));
const Flashback = L(() => import('./Basics'), 'FlashbackModal');
const Campfire = L(() => import('./Basics'), 'CampfireModal');
const Twist = L(() => import('./Basics'), 'TwistModal');
const Help = L(() => import('./Basics'), 'HelpModal');
const Poll = L(() => import('./Basics'), 'PollModal');
const Split = L(() => import('./Basics'), 'SplitModal');
const Negotiation = L(() => import('./Negotiation'), 'NegotiationModal');
const Minigames = L(() => import('./Minigames'), 'MinigamesModal');
const Downtime = L(() => import('./Downtime'), 'DowntimeModal');
const Branch = L(() => import('./Branches'), 'BranchModal');
const Finale = L(() => import('./Finale'), 'FinaleModal');
const Bookmarks = L(() => import('./Bookmarks'), 'BookmarksModal');
const Search = L(() => import('./TableTools'), 'SearchModal');
const Oracle = L(() => import('./TableTools'), 'OracleModal');
const Stats = L(() => import('./TableTools'), 'StatsModal');
const Notes = L(() => import('./TableTools'), 'NotesModal');
const Safety = L(() => import('./TableTools'), 'SafetyModal');
const Combat = L(() => import('./CombatModal'), 'CombatModal');
const Pinned = L(() => import('./CampaignModals'), 'PinnedModal');
const Quests = L(() => import('./CampaignModals'), 'QuestsModal');
const Recap = L(() => import('./CampaignModals'), 'RecapModal');
const Inventory = L(() => import('./CampaignModals'), 'InventoryModal');
const Duel = L(() => import('./PlanModals'), 'DuelModal');
const Agenda = L(() => import('./PlanModals'), 'CalendarModal');
const Zero = L(() => import('./PlanModals'), 'SessionZeroModal');
const Board = lazy(() => import('./Board').then((m) => ({ default: m.InvestigationBoard })));

type Id = 'flashback' | 'negociar' | 'hoguera' | 'minijuego' | 'tablero' | 'giro' | 'ayuda' | 'votar' | 'dividir' | 'libre' | 'ramas' | 'fin' | 'marcadores' | 'seguridad' | 'combate' | 'oraculo' | 'buscar' | 'estadisticas' | 'notas' | 'fijados' | 'misiones' | 'repaso' | 'inventario' | 'duelo' | 'agenda' | 'cero';
const ITEMS: { id: Id; label: string; hint: string; icon: React.ReactNode }[] = [
  { id: 'seguridad', label: 'Seguridad de mesa', hint: 'Tarjeta X, líneas y velos', icon: <IconFlame size={20} /> },
  { id: 'combate', label: 'Combate e iniciativa', hint: 'Turnos, asaltos y puntos de golpe', icon: <IconD20 size={20} /> },
  { id: 'oraculo', label: 'Tablas aleatorias', hint: 'Nombres, rumores, botín y complicaciones', icon: <IconSparkle size={20} /> },
  { id: 'buscar', label: 'Buscar en el relato', hint: 'Encuentra quién dijo qué', icon: <IconCompass size={20} /> },
  { id: 'notas', label: 'Notas de mesa', hint: 'Apuntes privados de esta campaña', icon: <IconBook size={20} /> },
  { id: 'estadisticas', label: 'Estadísticas de tiradas', hint: 'Medias, críticos y pifias', icon: <IconD20 size={20} /> },
  { id: 'repaso', label: 'Anteriormente en…', hint: 'Repaso sin gastar clave', icon: <IconBook size={20} /> },
  { id: 'misiones', label: 'Misiones', hint: 'Lo que la mesa tiene pendiente', icon: <IconCompass size={20} /> },
  { id: 'fijados', label: 'Memoria fijada', hint: 'Hechos que el Director no puede olvidar', icon: <IconSparkle size={20} /> },
  { id: 'inventario', label: 'Inventario', hint: 'Objetos y monedas', icon: <IconBook size={20} /> },
  { id: 'cero', label: 'Sesión cero', hint: 'Acordad qué historia queréis', icon: <IconFlame size={20} /> },
  { id: 'duelo', label: 'Duelos y tiradas secretas', hint: 'Enfrentadas y solo para tus ojos', icon: <IconD20 size={20} /> },
  { id: 'agenda', label: 'Calendario y agenda', hint: 'Sucesos del mundo y próxima partida', icon: <IconMap size={20} /> },
  { id: 'marcadores', label: 'Marcadores', hint: 'Pasajes que has guardado en esta campaña', icon: <IconBook size={20} /> },
  { id: 'flashback', label: 'Flashback', hint: 'Estaba preparado (cuesta 1 de estrés)', icon: <IconClock size={20} /> },
  { id: 'negociar', label: 'Negociación', hint: 'Barra de persuasión con argumentos', icon: <IconWhisper size={20} /> },
  { id: 'hoguera', label: 'Hoguera', hint: 'Preguntas guiadas que unen al grupo', icon: <IconCandle size={20} /> },
  { id: 'minijuego', label: 'Minijuegos', hint: 'Cerradura, símbolos y respiración', icon: <IconD20 size={20} /> },
  { id: 'tablero', label: 'Tablero de investigación', hint: 'Pistas, sospechosos y conexiones', icon: <IconCompass size={20} /> },
  { id: 'giro', label: 'Giro del destino', hint: 'Gasta 1 Destino para forzar un giro', icon: <IconFlame size={20} /> },
  { id: 'ayuda', label: 'Ayudar a un aliado', hint: 'Gasta 1 Destino: Ventaja para él', icon: <IconSparkle size={20} /> },
  { id: 'votar', label: 'Votación rápida', hint: 'Decidid entre todos', icon: <IconUsers size={20} /> },
  { id: 'dividir', label: 'Dividir o reunir al grupo', hint: 'Escenas paralelas', icon: <IconMap size={20} /> },
  { id: 'libre', label: 'Tiempo libre', hint: 'Descansar, proyectos, pistas y vínculos', icon: <IconBook size={20} /> },
  { id: 'ramas', label: 'Rebobinar o ramificar', hint: 'Explora un "What If"', icon: <IconBook size={20} /> },
  { id: 'fin', label: 'Finalizar campaña', hint: 'Epílogo y Salón de la Fama', icon: <IconSparkle size={20} /> },
];

/** Hoja "Más acciones" de la partida: cada acción abre su modal (carga perezosa). */
export function ActionsSheet({ ctx }: { ctx: ActionCtx }) {
  const [open, setOpen] = useState<Id | null>(null);
  const inner: ActionCtx = { ...ctx, close: () => { setOpen(null); ctx.close(); } };
  if (open) {
    const props = { ctx: inner };
    return (
      <ErrorBoundary label={`acción ${open}`} compact>
        <Suspense fallback={null}>
          {open === 'seguridad' && <Safety {...props} />}
          {open === 'combate' && <Combat {...props} />}
          {open === 'oraculo' && <Oracle {...props} />}
          {open === 'buscar' && <Search {...props} />}
          {open === 'notas' && <Notes {...props} />}
          {open === 'estadisticas' && <Stats {...props} />}
          {open === 'repaso' && <Recap {...props} />}
          {open === 'misiones' && <Quests {...props} />}
          {open === 'fijados' && <Pinned {...props} />}
          {open === 'inventario' && <Inventory {...props} />}
          {open === 'duelo' && <Duel {...props} />}
          {open === 'agenda' && <Agenda {...props} />}
          {open === 'cero' && <Zero {...props} />}
          {open === 'flashback' && <Flashback {...props} />}
          {open === 'negociar' && <Negotiation {...props} />}
          {open === 'hoguera' && <Campfire {...props} />}
          {open === 'minijuego' && <Minigames {...props} />}
          {open === 'tablero' && <Board campaignId={ctx.snap.campaignId} entities={ctx.snap.entities} onClose={inner.close} />}
          {open === 'giro' && <Twist {...props} />}
          {open === 'ayuda' && <Help {...props} />}
          {open === 'votar' && <Poll {...props} />}
          {open === 'dividir' && <Split {...props} />}
          {open === 'libre' && <Downtime {...props} />}
          {open === 'ramas' && <Branch {...props} />}
          {open === 'fin' && <Finale {...props} />}
          {open === 'marcadores' && <Bookmarks {...props} />}
        </Suspense>
      </ErrorBoundary>
    );
  }
  return (
    <Modal title="Más acciones" onClose={ctx.close}>
      {ctx.project && (
        <button className="card mb-2 flex w-full items-center gap-3 !border-world/50 text-left" onClick={ctx.project}>
          <span className="text-world"><IconMap size={20} /></span><span><span className="block text-[15px]">Proyectar</span><span className="text-xs text-mute">Pantalla grande para jugar en grupo</span></span>
        </button>
      )}
      {ITEMS.map((i) => (
        <button key={i.id} className="card mb-2 flex w-full items-center gap-3 text-left" onClick={() => setOpen(i.id)}>
          <span className="text-world">{i.icon}</span><span><span className="block text-[15px]">{i.label}</span><span className="text-xs text-mute">{i.hint}</span></span>
        </button>
      ))}
    </Modal>
  );
}
