import type { Character, Message, WorldEntity } from '@/core/schemas/state';
import type { RollOutcome } from '@/core/rules/d20';
import type { SessionBackend, SessionSnapshot } from '@/features/session/backend';
import type { TurnInput } from '@/features/session/director';

/** Contexto que la partida pasa a las acciones de la hoja "Más acciones". */
export interface ActionCtx {
  snap: SessionSnapshot;
  backend: SessionBackend;
  me: { id: string; name: string };
  active?: Character;
  remote: boolean;
  /** Mensaje IC del personaje activo (con sub-escena si el grupo está dividido). */
  post: (text: string, meta?: Message['meta'], channel?: 'ic' | 'ooc', kind?: Message['kind']) => Promise<void>;
  trigger: (extra?: Partial<TurnInput>) => void;
  updateCharacter: (c: Character) => Promise<void>;
  saveEntity: (e: WorldEntity) => Promise<void>;
  /** false para invitados de una mesa online: la configuración solo la guarda el anfitrión. */
  canConfig: boolean;
  patchConfig: (p: Partial<SessionSnapshot['config']>) => void;
  onRoll: (plan: { label: string; modifier: number; reason: string; trait: string }) => Promise<RollOutcome | null>;
  close: () => void;
  /** Salta a un mensaje de la partida (marcadores). */
  goTo?: (messageId: string) => void;
  /** Abre la vista de proyección en pantalla grande. */
  project?: () => void;
}
