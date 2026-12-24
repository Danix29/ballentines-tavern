import type { Tab } from '@/features/home/Shell';
import { screen } from '@/ui/screen';

// Pantallas secundarias: cada una en su propio chunk (arranque y OTA más ligeros).
export const PlayTab = screen(() => import('@/features/home/PlayTab').then((m) => m.PlayTab));
export const DiceTab = screen(() => import('@/features/home/DiceTab').then((m) => m.DiceTab));
export const TablesTab = screen(() => import('@/features/home/TablesTab').then((m) => m.TablesTab));
export const RiddlesTab = screen(() => import('@/features/home/RiddlesTab').then((m) => m.RiddlesTab));
export const ChroniclesTab = screen(() => import('@/features/home/ChroniclesTab').then((m) => m.ChroniclesTab));
export const AccountScreen = screen(() => import('@/features/home/AccountScreen').then((m) => m.AccountScreen));
export const SettingsScreen = screen(() => import('@/features/settings/SettingsScreen').then((m) => m.SettingsScreen));
export const SessionScreen = screen(() => import('@/features/session/SessionScreen').then((m) => m.SessionScreen));
export const JoinScreen = screen(() => import('@/features/presentation/JoinScreen').then((m) => m.default));
export const ControllerView = screen(() => import('@/features/presentation/ControllerView').then((m) => m.default));
export const StoriesTab = screen(() => import('@/features/stories/StoriesTab').then((m) => m.StoriesTab));
export const StoryPlayer = screen(() => import('@/features/stories/StoryPlayer').then((m) => m.StoryPlayer));
export const CampaignCreator = screen(() => import('@/features/creator/CampaignCreator').then((m) => m.CampaignCreator));
export const CharacterCreator = screen(() => import('@/features/creator/CharacterCreator').then((m) => m.CharacterCreator));
export const WorldCreator = screen(() => import('@/features/creator/WorldCreator').then((m) => m.WorldCreator));
export const WorldsTab = screen(() => import('@/features/home/WorldsTab').then((m) => m.WorldsTab));
export const FreeRoller = screen(() => import('@/features/dice3d/FreeRoller').then((m) => m.FreeRoller));

export const JoinCharacter = screen(() => import('@/features/creator/JoinCharacter').then((m) => m.JoinCharacter));

/** Descarga la pestaña inicial antes de pintar: la app aparece ya en ella. */
export const preloadTab = (tab: Tab): Promise<void> =>
  ({ Jugar: PlayTab, Historias: StoriesTab, Mundos: WorldsTab, Dados: DiceTab, Mesas: TablesTab, Acertijos: RiddlesTab, 'Crónicas': ChroniclesTab })[tab].preload();

/** Motor de partida (reglas, prompts, validación): se carga al abrir una, no al arrancar. */
export const flows = () => import('@/features/session/flows');

/** Con una campaña a la vista, deja lista la pantalla de partida en cuanto el móvil esté libre. */
export const warmSession = () => {
  const go = () => void Promise.all([flows(), SessionScreen.preload()]).catch(() => undefined);
  if (typeof requestIdleCallback === 'function') requestIdleCallback(go, { timeout: 4000 });
  else setTimeout(go, 1500);
};
