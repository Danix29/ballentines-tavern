/** Reintentos escalonados desde el primer fallo: ~6 s, 13 s, 21 s y 29 s (la espera total anunciada es de 30 s). */
export const RETRY_OFFSETS_S = [6, 13, 21, 29] as const;
export const WAIT_SECONDS = 30;

export class AbortedError extends Error {
  constructor() {
    super('Cancelado');
    this.name = 'AbortError';
  }
}

export interface PatienceOptions {
  isRetryable: (e: unknown) => boolean;
  signal?: AbortSignal;
  /** Límite absoluto (epoch ms) para respetar el presupuesto del Turn Lock. */
  deadline?: number;
  onWait?: (until: number | null) => void;
  now?: () => number;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  offsets?: readonly number[];
}

export const abortableSleep = (ms: number, signal?: AbortSignal): Promise<void> =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new AbortedError());
    const t = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(t);
      reject(new AbortedError());
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });

/** Ejecuta `attempt`; ante un error reintentable espera y reintenta (4 veces). Cancelable. */
export async function runWithPatience<T>(attempt: () => Promise<T>, o: PatienceOptions): Promise<T> {
  const now = o.now ?? Date.now;
  const sleep = o.sleep ?? abortableSleep;
  const offsets = o.offsets ?? RETRY_OFFSETS_S;
  const start = now();
  try {
    for (let i = 0; ; i++) {
      if (o.signal?.aborted) throw new AbortedError();
      try {
        return await attempt();
      } catch (e) {
        if (o.signal?.aborted) throw new AbortedError();
        if (!o.isRetryable(e) || i >= offsets.length) throw e;
        const at = start + (offsets[i] as number) * 1000;
        if (o.deadline !== undefined && at > o.deadline) throw e;
        o.onWait?.(start + WAIT_SECONDS * 1000);
        await sleep(Math.max(0, at - now()), o.signal);
      }
    }
  } finally {
    o.onWait?.(null);
  }
}
