export const ACK_TIMEOUT_MS = 3000;
export const STALE_TOKEN_MESSAGE = 'El ordenador no ha confirmado el envío: la sesión pudo cambiar. Vuelve a escanear el QR «Mi mando» en la pantalla proyectada.';

export interface HostSenderDeps {
  send: (reqId: string, text: string) => void;
  newId?: () => string;
  timeoutMs?: number;
  /** Texto en vuelo (null = nada pendiente). */
  onPending: (text: string | null) => void;
  onConfirmed: () => void;
  /** Sin confirmación a tiempo: devuelve el texto para que no se pierda. */
  onTimeout: (text: string) => void;
}

/** Envío con acuse: solo `ack(reqId)` del mismo envío lo confirma; si no llega, se da por perdido. */
export function createHostSender(d: HostSenderDeps) {
  let current: { reqId: string; text: string; timer: ReturnType<typeof setTimeout> } | null = null;
  const clear = () => {
    if (current) clearTimeout(current.timer);
    current = null;
  };
  return {
    submit(text: string): void {
      clear();
      const reqId = (d.newId ?? (() => crypto.randomUUID()))();
      const timer = setTimeout(() => {
        const lost = current;
        clear();
        d.onPending(null);
        if (lost) d.onTimeout(lost.text);
      }, d.timeoutMs ?? ACK_TIMEOUT_MS);
      current = { reqId, text, timer };
      d.onPending(text);
      d.send(reqId, text);
    },
    ack(reqId: string | undefined): void {
      if (!current || !reqId || reqId !== current.reqId) return;
      clear();
      d.onPending(null);
      d.onConfirmed();
    },
    dispose: clear,
    get pending(): boolean {
      return current !== null;
    },
  };
}
