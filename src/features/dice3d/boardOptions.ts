import type { DiceSetId, TrayId } from './sets';

export type HapticKind = 'bounce' | 'crit' | 'fumble';
export interface BoardOptions {
  fpsCap: number;
  set: DiceSetId;
  /** Color propio en hexadecimal; vacío = el del set. */
  tint?: string;
  tray: TrayId;
  /** Modo ahorro: sin sombras ni barniz y texturas a media resolución. */
  saver?: boolean;
  onHaptic?: (k: HapticKind) => void;
  onFps?: (fps: number) => void;
  /** Reserva la franja inferior para la bandejita de selección (mismo renderer). */
  shelf?: boolean;
  /** Color de acento (camaleónico) para el aro y las brasas del 20 natural. */
  accent?: number;
  /** Efecto especial que arranca: la UI añade viñeta y etiqueta. */
  onEffect?: (k: 'crit' | 'fumble') => void;
}
