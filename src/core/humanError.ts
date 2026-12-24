/** Traduce errores técnicos habituales (red, autenticación, almacenamiento) a algo que se pueda entender. */
const RULES: [RegExp, string][] = [
  [/failed to fetch|networkerror|network request failed|load failed/i, 'Sin conexión o el servidor no responde. Revisa tu internet y vuelve a intentarlo.'],
  [/aborted|timed? ?out|timeout/i, 'La operación ha tardado demasiado. Vuelve a intentarlo.'],
  [/invalid login credentials/i, 'Correo o contraseña incorrectos.'],
  [/user already registered|already been registered/i, 'Ese correo ya tiene una cuenta. Usa «Entrar».'],
  [/email not confirmed/i, 'Falta confirmar el correo: revisa tu bandeja de entrada.'],
  [/rate limit|too many requests/i, 'Demasiados intentos seguidos. Espera un momento.'],
  [/quota.*exceeded|exceeded.*quota|QuotaExceededError/i, 'No queda espacio de almacenamiento en el dispositivo.'],
];

export function humanError(e: unknown): string {
  const raw = e instanceof Error ? `${e.name === 'Error' ? '' : `${e.name} `}${e.message}` : String(e ?? '');
  const hit = RULES.find(([re]) => re.test(raw));
  if (hit) return hit[1];
  return (e instanceof Error ? e.message : raw).trim() || 'Algo ha fallado. Vuelve a intentarlo.';
}

/** Error de carga de un trozo de la app (pasa cuando hay una versión nueva y la pestaña es antigua). */
export const isChunkLoadError = (message: string): boolean => /dynamically imported module|importing a module script failed|ChunkLoadError/i.test(message);
