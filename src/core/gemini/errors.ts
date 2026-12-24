import { AbortedError } from '../patience';
import { FALLBACK_SUGGESTION } from '../models';

/** Mensaje en castellano para el jugador: nunca bloques JSON ni textos técnicos de Google (eso va solo al diagnóstico). */
export function friendlyMessage(e: unknown): string {
  if (e instanceof AbortedError) return 'Cancelado.';
  const name = (e as Error | undefined)?.name;
  const msg = (e as Error | undefined)?.message ?? '';
  if (name === 'DirectorBusyError') return `El Director sigue sin poder responder. Reintenta en un rato o prueba ${FALLBACK_SUGGESTION} en Ajustes.`;
  if (name === 'ModelUnavailableError' || name === 'QuotaExhaustedError' || name === 'NoKeysError' || name === 'BlockedError') return msg;
  if (/timeout|timed out/i.test(msg)) return 'El Director ha tardado demasiado en responder. Puedes reintentarlo o probar otro modelo en Ajustes.';
  if (/failed to fetch|network/i.test(msg)) return 'Sin conexión con Gemini. Revisa tu red e inténtalo de nuevo.';
  if (/^\s*[{[]/.test(msg) || /"error"|"code"\s*:|"status"\s*:/.test(msg)) return 'El Director no ha podido responder. Puedes reintentarlo.';
  return msg && msg.length < 200 ? msg : 'El Director no ha podido responder. Puedes reintentarlo.';
}
