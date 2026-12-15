import { create } from 'zustand';
import { loadJson, saveJson } from '@/services/storage/prefs';
import type { ThemeId } from '@/features/themes/themes';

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
}

export const DEFAULT_SETTINGS: Settings = {
  nickname: '',
  theme: 'amoled-puro',
  customAccent: '#d9a441',
  fontSize: 17,
  lineHeight: 1.6,
  dyslexiaFont: false,
  highContrast: false,
  narrationModel: 'gemini-2.5-flash',
  fastModel: 'gemini-2.5-flash-lite',
  imageModel: 'gemini-2.5-flash-image',
  imagesEnabled: true,
  quick2D: false,
  powerSave: false,
  haptics: true,
  sound: false,
  keepAwake: false,
  otaChannel: 'stable',
  otaAuto: true,
  diagnostics: false,
};

const KEY = 'bt.settings';
interface SettingsStore extends Settings {
  set: (patch: Partial<Settings>) => void;
}
export const useSettings = create<SettingsStore>((set, get) => ({
  ...loadJson<Settings>(KEY, DEFAULT_SETTINGS),
  set: (patch) => {
    set(patch);
    const { set: _s, ...rest } = get();
    saveJson(KEY, rest);
  },
}));
