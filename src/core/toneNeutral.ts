import type { ToneProfile } from './tone';

/** Aparte del esquema: los ajustes lo usan al arrancar y no deben cargar la validación. */
export const NEUTRAL_PROFILE: ToneProfile = { oscuridad: 3, letalidad: 3, ritmo: 3, estilo: 3, humor: 3 };
