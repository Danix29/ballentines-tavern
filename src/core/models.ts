import type { CampaignConfig } from './schemas/state';

/** Modelos por defecto orientados al nivel gratuito. Editables en Ajustes (hay campo personalizado). */
export const DEFAULT_NARRATION_MODEL = 'gemini-4-hydrogen';
export const DEFAULT_FAST_MODEL = 'gemini-3.5-flash-lite';
export const DEFAULT_IMAGE_MODEL = 'gemini-2.5-flash-image';

export const TEXT_PRESETS = ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'] as const;
export const IMAGE_PRESETS = [DEFAULT_IMAGE_MODEL] as const;
export const FALLBACK_SUGGESTION = 'gemini-3.8-flash o gemini-3.5-flash-lite';

/** Valores heredados que se migran automáticamente (solo coincidencias exactas: lo escrito a mano se respeta). */
const LEGACY: Record<string, string> = {
  'gemini-2.5-flash': DEFAULT_NARRATION_MODEL,
  'gemini-2.5-flash-lite': DEFAULT_FAST_MODEL,
};

/** Idempotente: migrar dos veces da el mismo resultado y un modelo ya actual no cambia. */
export const migrateModel = (id: string | undefined): string | undefined => (id === undefined ? id : (LEGACY[id] ?? id));

export function migrateModels<T extends { narrationModel?: string; fastModel?: string }>(obj: T): { value: T; changed: boolean } {
  const narrationModel = migrateModel(obj.narrationModel);
  const fastModel = migrateModel(obj.fastModel);
  const changed = narrationModel !== obj.narrationModel || fastModel !== obj.fastModel;
  return { value: changed ? { ...obj, narrationModel, fastModel } : obj, changed };
}

export const migrateConfig = (cfg: CampaignConfig): { value: CampaignConfig; changed: boolean } => migrateModels(cfg);

/** Cascada descendente por turno: modelo elegido → hydrogen → 3.8 flash → 3.5 flash → 3.5 flash-lite (sin duplicados). */
export const CASCADE = ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-3.5-flash-lite'] as const;
export const modelCascade = (chosen: string): string[] => [...new Set([chosen, ...CASCADE])];
