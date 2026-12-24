import { create } from 'zustand';
import { loadJson, saveJson } from '@/services/storage/prefs';
import type { BackdropPref } from '@/core/backdrop';
import { DEFAULT_PROJECTION_SCALE, normalizeScale, type ProjectionScale } from '@/core/projectionScale';
import type { BackupEvery } from '@/services/storage/snapshots';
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
  notifications: boolean;
  columnWidth: number;
  hand: 'derecha' | 'izquierda';
  customContrast: number;
  customBorder: 'fino' | 'ninguno' | 'marcado';
  narratorStyles: { id: string; name: string; prompt: string }[];
  /** Voz expresiva con Gemini (BYOK) y caché local. */
  ttsAi: boolean;
  ttsGeminiVoice: string;
  /** voiceURI de la voz del dispositivo ('' = la predeterminada en castellano). */
  ttsDeviceVoice: string;
  ttsRate: number;
  ttsPitch: number;
  /** Voz sin conexión activa ('' = ninguna). */
  ttsPiperVoice?: string;
  /** Cada personaje del relato con su voz (sin valor = desactivado). */
  ttsNpcVoices?: boolean;
  /** Enseña la escena mientras se escribe (sin valor = activado). */
  liveNarration?: boolean;
  /** Catálogos comunitarios adicionales (solo https://). */
  customCatalogUrls?: string[];
  /** El usuario ha desactivado el catálogo oficial (sin valor = activo, también al actualizar). */
  officialCatalogOff?: boolean;
  /** Efecto visual de fondo; sin valor = automático (apagado si el sistema pide menos movimiento). */
  backdrop?: BackdropPref;
  /** Resalta la palabra que se está narrando (sin valor = desactivado). */
  ttsFollow?: boolean;
  /** La capa de tensión acompaña a la partida (sin valor = desactivado). */
  adaptiveAmbient?: boolean;
  /** Color propio de los dados en hexadecimal ('' = el del set). */
  diceTint?: string;
  /** Frecuencia de la copia automática local (sin valor = semanal). */
  autoBackup?: BackupEvery;
  /** Tamaño de letra del modo Proyectar (sin valor = Grande). */
  projectionScale?: ProjectionScale;
}

export const DEFAULT_STYLES = [
  { id: 'clasico', name: 'Clásico', prompt: 'Prosa literaria cuidada, descripciones sensoriales y ritmo pausado.' },
  { id: 'noir', name: 'Noir', prompt: 'Frases cortas, cinismo, sombras y diálogos afilados.' },
  { id: 'epico', name: 'Épico', prompt: 'Tono solemne y grandioso, con peso en cada decisión.' },
];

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
  notifications: false,
  columnWidth: 640,
  hand: 'derecha',
  customContrast: 1,
  customBorder: 'fino',
  narratorStyles: DEFAULT_STYLES,
  ttsAi: true,
  ttsGeminiVoice: 'Charon',
  ttsDeviceVoice: '',
  ttsRate: 0.95,
  ttsPitch: 0.95,
  ttsPiperVoice: '',
  customCatalogUrls: [],
  officialCatalogOff: false,
  ttsFollow: false,
  ttsNpcVoices: false,
  liveNarration: true,
  adaptiveAmbient: false,
  diceTint: '',
  autoBackup: 'semanal',
  projectionScale: DEFAULT_PROJECTION_SCALE,
};

const KEY = 'bt.settings';
interface SettingsStore extends Settings {
  set: (patch: Partial<Settings>) => void;
}
/** Hidrata los ajustes guardados y migra modelos heredados (se persiste solo si hubo cambios). */
function hydrate(): Settings {
  const stored = loadJson<Settings>(KEY, DEFAULT_SETTINGS);
  const { value, changed } = migrateModels(stored);
  const scale = normalizeScale(value.projectionScale);
  const safe = scale === value.projectionScale ? value : { ...value, projectionScale: scale };
  if (changed || safe !== value) saveJson(KEY, safe);
  return safe;
}

export const useSettings = create<SettingsStore>((set, get) => ({
  ...hydrate(),
  set: (patch) => {
    set(patch);
    const { set: _s, ...rest } = get();
    saveJson(KEY, rest);
  },
}));
