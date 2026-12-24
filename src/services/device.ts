import { kv } from './storage/prefs';

/** Identificador estable del dispositivo para partidas locales. */
export function deviceId(): string {
  let id = kv.getItem('bt.deviceId');
  if (!id) {
    id = crypto.randomUUID();
    kv.setItem('bt.deviceId', id);
  }
  return id;
}
