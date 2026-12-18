import { makeHostToken } from '@/core/hostControl';

const tokens = new Map<string, string>();
const key = (code: string) => `bt.hostToken.${code}`;

/** Token de anfitrión de una sala: aleatorio, solo en este equipo (sessionStorage) y nunca en la base de datos. */
export function hostTokenFor(code: string): string {
  let t = tokens.get(code);
  if (!t) {
    try {
      t = sessionStorage.getItem(key(code)) ?? undefined;
    } catch {
      t = undefined;
    }
    if (!t) {
      t = makeHostToken();
      try {
        sessionStorage.setItem(key(code), t);
      } catch {
        /* sin almacenamiento: vale la copia en memoria */
      }
    }
    tokens.set(code, t);
  }
  return t;
}
