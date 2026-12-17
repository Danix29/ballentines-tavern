import { ENGINE, VOICES, type Asset, type PiperVoice } from './assets';

/** Descargas bajo demanda en Cache Storage: sobreviven al modo avión y quedan fuera de las copias de seguridad. */
export const VOICE_CACHE = 'bt-piper-voices';

export const voiceById = (id: string): PiperVoice | undefined => VOICES.find((v) => v.id === id);
const engineAssets = (): Asset[] => Object.values(ENGINE);
const assetsOf = (voice: PiperVoice): Asset[] => [...engineAssets(), voice.model, voice.config];

const cacheOpen = () => caches.open(VOICE_CACHE);
const stored = async (a: Asset): Promise<boolean> => !!(await (await cacheOpen()).match(a.url));

export async function isDownloaded(id: string): Promise<boolean> {
  const voice = voiceById(id);
  if (!voice || typeof caches === 'undefined') return false;
  return (await Promise.all(assetsOf(voice).map(stored))).every(Boolean);
}

/** Bytes que faltan por descargar para una voz (el motor se comparte entre voces). */
export async function pendingBytes(id: string): Promise<number> {
  const voice = voiceById(id)!;
  let total = 0;
  for (const a of assetsOf(voice)) if (!(await stored(a))) total += a.bytes;
  return total;
}

export async function usedBytes(): Promise<number> {
  if (typeof caches === 'undefined') return 0;
  const cache = await cacheOpen();
  let total = 0;
  for (const a of [...engineAssets(), ...VOICES.flatMap((v) => [v.model, v.config])]) if (await cache.match(a.url)) total += a.bytes;
  return total;
}

const hex = (buf: ArrayBuffer): string => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');

/** Descarga con progreso; solo se guarda si el tamaño y la huella coinciden con lo esperado. */
async function fetchVerified(a: Asset, signal: AbortSignal, onBytes: (n: number) => void): Promise<Uint8Array<ArrayBuffer>> {
  const res = await fetch(a.url, { signal });
  if (!res.ok || !res.body) throw new Error(`No se pudo descargar (${res.status}).`);
  const out = new Uint8Array(a.bytes);
  const reader = res.body.getReader();
  let at = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (at + value.byteLength > a.bytes) {
      await reader.cancel();
      throw new Error('El archivo descargado no es el esperado.');
    }
    out.set(value, at);
    at += value.byteLength;
    onBytes(value.byteLength);
  }
  if (at !== a.bytes || hex(await crypto.subtle.digest('SHA-256', out)) !== a.sha256) throw new Error('La descarga está incompleta o dañada. Inténtalo de nuevo.');
  return out;
}

export async function downloadVoice(id: string, signal: AbortSignal, onProgress: (done: number, total: number) => void): Promise<void> {
  const voice = voiceById(id);
  if (!voice) throw new Error('Voz desconocida.');
  const cache = await cacheOpen();
  const total = await pendingBytes(id);
  let done = 0;
  onProgress(0, total);
  for (const a of assetsOf(voice)) {
    if (await cache.match(a.url)) continue;
    const bytes = await fetchVerified(a, signal, (n) => onProgress((done += n), total));
    signal.throwIfAborted();
    await cache.put(a.url, new Response(bytes, { headers: { 'content-length': String(a.bytes) } }));
  }
}

/** Borra una voz; si no queda ninguna, también el motor. */
export async function deleteVoice(id: string): Promise<void> {
  const voice = voiceById(id);
  if (!voice) return;
  const cache = await cacheOpen();
  await cache.delete(voice.model.url);
  await cache.delete(voice.config.url);
  const remaining = await Promise.all(VOICES.filter((v) => v.id !== id).map((v) => stored(v.model)));
  if (!remaining.some(Boolean)) for (const a of engineAssets()) await cache.delete(a.url);
}
