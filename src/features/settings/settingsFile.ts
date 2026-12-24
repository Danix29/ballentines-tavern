import { DEFAULT_SETTINGS, type Settings } from '@/store/settings';

const APP = 'ballentines-tavern-settings';
/** Los ajustes no contienen claves de Gemini: se copian solo los campos conocidos, así que nunca pueden colarse. */
export function settingsToFile(s: Settings): string {
  const settings = Object.fromEntries((Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]).map((k) => [k, s[k]]));
  return JSON.stringify({ app: APP, version: 1, settings }, null, 1);
}

/** Acepta solo campos conocidos y del mismo tipo; los catálogos, únicamente por https. */
export function settingsFromFile(text: string): Partial<Settings> {
  let data: { app?: unknown; settings?: Record<string, unknown> };
  try {
    data = JSON.parse(text) as typeof data;
  } catch {
    throw new Error('El archivo no es de ajustes de la taberna.');
  }
  if (data?.app !== APP || !data.settings || typeof data.settings !== 'object') throw new Error('El archivo no es de ajustes de la taberna.');
  const out: Record<string, unknown> = {};
  for (const [k, def] of Object.entries(DEFAULT_SETTINGS)) {
    const v = data.settings[k];
    if (v !== undefined && v !== null && typeof v === typeof def && Array.isArray(v) === Array.isArray(def)) out[k] = v;
  }
  if (out.customCatalogUrls) out.customCatalogUrls = (out.customCatalogUrls as unknown[]).filter((u) => typeof u === 'string' && u.startsWith('https://'));
  if (out.narratorStyles) out.narratorStyles = (out.narratorStyles as Record<string, unknown>[]).filter((x) => x && [x.id, x.name, x.prompt].every((t) => typeof t === 'string'));
  for (const k of ['customAccent', 'diceTint']) if (out[k] && !/^#[0-9a-f]{6}$/i.test(String(out[k]))) delete out[k];
  return out as Partial<Settings>;
}
