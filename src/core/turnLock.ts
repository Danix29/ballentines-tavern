import { QuotaExhaustedError, NoKeysError, ModelUnavailableError, DirectorBusyError } from './gemini/director';
import { log } from './logger';

export interface ClaimResult {
  granted: boolean;
  /** Número de ronda/turno al que pertenece el lock (evita liberar locks ajenos). */
  seq: number;
  reason?: 'busy' | 'not_awaiting' | 'error';
}
export interface TurnLockApi {
  claim(ttlSeconds: number): Promise<ClaimResult>;
  release(success: boolean, error?: string, endChapter?: boolean): Promise<void>;
}

export type RunOutcome = 'done' | 'busy' | 'idle' | 'failed_quota' | 'failed_nokeys' | 'failed_model' | 'failed_busy' | 'failed_error';

/** 90 s: timeout de Gemini (40 s) + posible reparación JSON + resumen, sin expirar a mitad de turno. */
export const LOCK_TTL_SECONDS = 90;

/**
 * Ejecuta `work` bajo el Turn Lock atómico. Si falla por cuota/sin claves/red, libera el lock
 * en estado "fallido" para que otro jugador con clave propia pueda reclamar el turno (failover).
 */
export async function runWithTurnLock(api: TurnLockApi, work: () => Promise<void | { endChapter?: boolean }>, ttl = LOCK_TTL_SECONDS): Promise<RunOutcome> {
  const claim = await api.claim(ttl);
  if (!claim.granted) return claim.reason === 'not_awaiting' ? 'idle' : 'busy';
  try {
    const res = await work();
    await api.release(true, undefined, res?.endChapter === true);
    return 'done';
  } catch (e) {
    const outcome: RunOutcome = e instanceof QuotaExhaustedError ? 'failed_quota' : e instanceof NoKeysError ? 'failed_nokeys' : e instanceof ModelUnavailableError ? 'failed_model' : e instanceof DirectorBusyError ? 'failed_busy' : 'failed_error';
    log.warn('turnlock', `Turno fallido (${outcome}); liberando lock para failover`, { msg: (e as Error).message });
    await api.release(false, outcome).catch((re) => log.error('turnlock', 'No se pudo liberar el lock', re));
    return outcome;
  }
}

/**
 * Rotación justa: el jugador en la posición `seq % n` intenta primero; el resto espera
 * `graceMs` por posición de distancia antes de intentar (cubre desconexiones y fallos).
 */
export function claimDelayMs(myIndex: number, playerIndexesWithKey: number[], seq: number, failedIndexes: number[] = [], graceMs = 2500): number {
  const eligible = playerIndexesWithKey.filter((i) => !failedIndexes.includes(i));
  if (!eligible.includes(myIndex)) return Number.POSITIVE_INFINITY;
  const first = seq % eligible.length;
  const mine = eligible.indexOf(myIndex);
  const distance = (mine - first + eligible.length) % eligible.length;
  return distance * graceMs;
}
