import type { CampaignConfig } from './schemas/state';
import { NEUTRAL_PROFILE } from './toneNeutral';

/** Modelos por defecto orientados al nivel gratuito. Editables en Ajustes (hay campo personalizado). */
export const DEFAULT_NARRATION_MODEL = 'gemini-4-hydrogen';
export const DEFAULT_FAST_MODEL = 'gemini-3.5-flash-lite';
export const DEFAULT_IMAGE_MODEL = 'gemini-2.5-flash-image';
export const TTS_MODELS = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts'] as const;
export const TTS_MODEL = TTS_MODELS[0];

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

const DEFAULT_WORLD_START = { day: 1, hour: 18, weather: 'despejado' };

/** Campos añadidos en versiones posteriores: las campañas guardadas antes no los tienen. Idempotente. */
export function normalizeConfig(cfg: CampaignConfig): { value: CampaignConfig; changed: boolean } {
  const missing = cfg.started === undefined || cfg.split === undefined || cfg.worldStart === undefined || cfg.narratorStyle === undefined || cfg.ruleSystem === undefined || cfg.toneProfile === undefined || cfg.safety === undefined || cfg.pinned === undefined || cfg.quests === undefined || cfg.events === undefined || cfg.nextSession === undefined || cfg.scenePace === undefined || cfg.humanGm === undefined || cfg.demo === undefined;
  if (!missing) return { value: cfg, changed: false };
  return { value: { ...cfg, started: cfg.started ?? true, split: cfg.split ?? [], worldStart: cfg.worldStart ?? DEFAULT_WORLD_START, narratorStyle: cfg.narratorStyle ?? '', ruleSystem: cfg.ruleSystem ?? 'd20-ligero', toneProfile: cfg.toneProfile ?? NEUTRAL_PROFILE, safety: cfg.safety ?? { lines: [], veils: [] }, pinned: cfg.pinned ?? [], quests: cfg.quests ?? [], events: cfg.events ?? [], nextSession: cfg.nextSession ?? '', scenePace: cfg.scenePace ?? 'libre', humanGm: cfg.humanGm ?? false, demo: cfg.demo ?? false }, changed: true };
}

/** Migración completa de una configuración guardada: modelos heredados + campos nuevos con valores por defecto. */
export function migrateConfig(cfg: CampaignConfig): { value: CampaignConfig; changed: boolean } {
  const a = migrateModels(cfg);
  const b = normalizeConfig(a.value);
  return { value: b.value, changed: a.changed || b.changed };
}

/** Cascada descendente por turno: modelo elegido → hydrogen → 3.8 flash → 3.5 flash → 3.5 flash-lite (sin duplicados). */
export const CASCADE = ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-3.5-flash-lite'] as const;
const cooldownUntil = new Map<string, number>();
/** Un modelo que ha dado timeout o saturación se aparta 3 minutos de las primeras posiciones de la cascada. */
export const MODEL_COOLDOWN_MS = 3 * 60_000;
export function markModelCooldown(model: string, ms: number = MODEL_COOLDOWN_MS, now: number = Date.now()): void {
  cooldownUntil.set(model, now + ms);
}
export const isModelCoolingDown = (model: string, now: number = Date.now()): boolean => (cooldownUntil.get(model) ?? 0) > now;
export const resetModelCooldowns = (): void => cooldownUntil.clear();

/** [elegido, ...cascada] sin duplicados: primero los modelos sanos (en su orden) y al final los que están en cooldown. */
export function modelCascade(chosen: string, now: number = Date.now()): string[] {
  const all = [...new Set([chosen, ...CASCADE])];
  return [...all.filter((m) => !isModelCoolingDown(m, now)), ...all.filter((m) => isModelCoolingDown(m, now))];
}
