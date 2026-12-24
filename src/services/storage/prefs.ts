import type { KV } from '@/core/gemini/keys';
import { log } from '@/core/logger';

const memory = new Map<string, string>();
/** localStorage con respaldo en memoria (tests / entornos sin DOM). */
export const kv: KV = {
  getItem(k) {
    try {
      return memory.get(k) ?? (typeof localStorage !== 'undefined' ? localStorage.getItem(k) : null);
    } catch {
      return memory.get(k) ?? null;
    }
  },
  setItem(k, v) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(k, v);
        memory.delete(k);
      }
      else memory.set(k, v);
    } catch (e) {
      // Cuota llena o almacenamiento bloqueado: se conserva en memoria, pero se deja constancia.
      log.warn('storage', `No se pudo guardar ${k}: ${(e as Error).message}`);
      memory.set(k, v);
    }
  },
};

const isRecord = (v: unknown): v is object => typeof v === 'object' && v !== null && !Array.isArray(v);
/** Solo los objetos se completan con los valores por defecto; listas, números y textos se devuelven tal cual si el tipo coincide. */
export function mergeSaved<T>(fallback: T, saved: unknown): T {
  if (isRecord(fallback) && isRecord(saved)) return { ...fallback, ...saved };
  return Array.isArray(fallback) === Array.isArray(saved) && typeof fallback === typeof saved && saved !== null ? (saved as T) : fallback;
}

export function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = kv.getItem(key);
    return raw ? mergeSaved(fallback, JSON.parse(raw) as unknown) : fallback;
  } catch {
    return fallback;
  }
}
export const saveJson = (key: string, v: unknown): void => kv.setItem(key, JSON.stringify(v));
