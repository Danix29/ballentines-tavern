import { create } from 'zustand';
import { loadJson, saveJson } from '@/services/storage/prefs';
import type { ThemeId } from '@/features/themes/themes';
import { DEFAULT_FAST_MODEL, DEFAULT_IMAGE_MODEL, DEFAULT_NARRATION_MODEL, migrateModels } from '@/core/models';

export interface Settings {
  nickname: string;
  theme: ThemeId;
  customAccent: string;
  fontSize: number;
  lineHeight: number;
  dyslexiaFont: boolean;
  highContrast: boolean;
  narrationModel: string;
  fastModel: string;
  imageModel: string;
  imagesEnabled: boolean;
  quick2D: boolean;
  powerSave: boolean;
  haptics: boolean;
  sound: boolean;
  keepAwake: boolean;
  otaChannel: 'stable' | 'beta';
  otaAuto: boolean;
  diagnostics: boolean;
  readMode: 'novela' | 'tarjetas';
}

export const DEFAULT_SETTINGS: Settings = {
  nickname: '',
  theme: 'amoled-puro',
  customAccent: '#d9a441',
  fontSize: 17,
  lineHeight: 1.6,
  dyslexiaFont: false,
  highContrast: false,
  narrationModel: DEFAULT_NARRATION_MODEL,
  fastModel: DEFAULT_FAST_MODEL,
  imageModel: DEFAULT_IMAGE_MODEL,
  imagesEnabled: false, // desactivado por defecto: las claves gratuitas suelen no tener cuota de imagen
  quick2D: false,
  powerSave: false,
  haptics: true,
  sound: false,
  keepAwake: false,
  otaChannel: 'stable',
  otaAuto: true,
  diagnostics: false,
  readMode: 'novela',
};

const KEY = 'bt.settings';
interface SettingsStore extends Settings {
  set: (patch: Partial<Settings>) => void;
}
/** Hidrata los ajustes guardados y migra modelos heredados (se persiste solo si hubo cambios). */
function hydrate(): Settings {
  const stored = loadJson<Settings>(KEY, DEFAULT_SETTINGS);
  const { value, changed } = migrateModels(stored);
  if (changed) saveJson(KEY, value);
  return value;
}

export const useSettings = create<SettingsStore>((set, get) => ({
  ...hydrate(),
  set: (patch) => {
    set(patch);
    const { set: _s, ...rest } = get();
    saveJson(KEY, rest);
  },
}));
