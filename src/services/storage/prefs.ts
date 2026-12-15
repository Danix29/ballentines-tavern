import type { KV } from '@/core/gemini/keys';

const memory = new Map<string, string>();
/** localStorage con respaldo en memoria (tests / entornos sin DOM). */
export const kv: KV = {
  getItem(k) {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(k) : (memory.get(k) ?? null);
    } catch {
      return memory.get(k) ?? null;
    }
  },
  setItem(k, v) {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(k, v);
      else memory.set(k, v);
    } catch {
      memory.set(k, v);
    }
  },
};

export function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = kv.getItem(key);
    return raw ? ({ ...fallback, ...(JSON.parse(raw) as object) } as T) : fallback;
  } catch {
    return fallback;
  }
}
export const saveJson = (key: string, v: unknown): void => kv.setItem(key, JSON.stringify(v));
