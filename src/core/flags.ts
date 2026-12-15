export interface Flags {
  imageGeneration: boolean;
  asyncMode: boolean;
  liveMode: boolean;
  passPlay: boolean;
  tts: boolean;
  experimental: boolean;
  [key: string]: boolean;
}
export const DEFAULT_FLAGS: Flags = { imageGeneration: true, asyncMode: true, liveMode: true, passPlay: true, tts: true, experimental: false };

/** Mezcla solo claves booleanas de un JSON remoto sobre los valores por defecto. */
export function mergeFlags(base: Flags, remote: unknown): Flags {
  if (!remote || typeof remote !== 'object') return base;
  const out: Flags = { ...base };
  for (const [k, v] of Object.entries(remote as Record<string, unknown>)) if (typeof v === 'boolean') out[k] = v;
  return out;
}

let current: Flags = DEFAULT_FLAGS;
export const flag = (k: keyof Flags & string): boolean => current[k] ?? false;
export const getFlags = (): Flags => current;

export async function loadRemoteFlags(repo: string | undefined, fetcher: typeof fetch = fetch): Promise<Flags> {
  if (!repo || repo.includes('TU_USUARIO')) return current;
  try {
    const res = await fetcher(`https://raw.githubusercontent.com/${repo}/main/public/flags.json`, { cache: 'no-store' });
    if (res.ok) current = mergeFlags(DEFAULT_FLAGS, await res.json());
  } catch {
    /* sin red: se conservan los flags actuales */
  }
  return current;
}
