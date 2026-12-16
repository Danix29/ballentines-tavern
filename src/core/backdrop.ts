export type BackdropKind = 'farolillos' | 'lluvia' | 'nieve' | 'bruma' | 'ninguno';
export type BackdropPref = 'auto' | 'farolillos' | 'lluvia' | 'nieve' | 'off';
export const BACKDROP_PREFS: [BackdropPref, string][] = [['auto', 'Automático'], ['farolillos', 'Farolillos'], ['lluvia', 'Lluvia'], ['nieve', 'Nieve'], ['off', 'Desactivado']];
export const PARTICLES: Record<Exclude<BackdropKind, 'ninguno'>, number> = { farolillos: 14, lluvia: 26, nieve: 22, bruma: 18 };

/** Efecto de cada ambiente sonoro (mismo orden que SCENES en services/ambient). */
const BY_SCENE: BackdropKind[] = ['lluvia', 'farolillos', 'farolillos', 'bruma', 'lluvia', 'nieve', 'lluvia', 'bruma', 'bruma', 'bruma'];
const BY_WORLD: Record<string, BackdropKind> = { 'fantasia-oscura': 'farolillos', 'taberna-medieval': 'farolillos', cyberpunk: 'lluvia', 'misterio-victoriano': 'lluvia', 'sci-fi': 'bruma', apocaliptico: 'bruma', 'archipielago-bruma': 'lluvia', 'imperio-ceniza': 'farolillos', 'dunas-obsidiana': 'bruma', 'feria-espejos': 'farolillos', 'frontera-hierro': 'bruma', 'abismo-abisal': 'bruma' };

export interface BackdropInput { pref?: BackdropPref; playing: boolean; scene: number; settingId?: string; reducedMotion: boolean }

/** La elección del usuario manda; en automático decide el ambiente que suena y, si no suena, el mundo. */
export function resolveBackdrop({ pref, playing, scene, settingId, reducedMotion }: BackdropInput): BackdropKind {
  if (pref === 'off') return 'ninguno';
  if (pref && pref !== 'auto') return pref;
  if (!pref && reducedMotion) return 'ninguno';
  if (playing) return BY_SCENE[scene] ?? 'farolillos';
  return (settingId && BY_WORLD[settingId]) || 'farolillos';
}
