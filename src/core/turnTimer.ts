export const TIMER_OPTIONS = [0, 30, 60, 120] as const;
/** Segundos que quedan del turno; null si no hay temporizador. */
export const secondsLeft = (startedAt: number, limit: number, now: number): number | null => (limit > 0 ? Math.max(0, limit - Math.floor((now - startedAt) / 1000)) : null);
