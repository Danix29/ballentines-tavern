import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { log } from '@/core/logger';
import { isUpdateAvailable, type VersionManifest } from './version';
import { NetworkUnavailableError, UntrustedUpdateError, assertTrusted, loadManifest, nativeGet, webGet, type HttpGet } from './manifest';

/** Repositorio público con las Releases OTA (se puede sobrescribir con VITE_OTA_REPO). */
export const OTA_REPO = import.meta.env.VITE_OTA_REPO || 'Danix29/ballentines-tavern';
export const isNative = (): boolean => Capacitor.isNativePlatform();
export const otaConfigured = (): boolean => !!OTA_REPO && !OTA_REPO.includes('TU_USUARIO');

export type OtaState =
  | { phase: 'idle' }
  | { phase: 'checking' }
  | { phase: 'uptodate'; version: string }
  /** `verified`: firma ML-DSA-44 comprobada. Sin ella solo se avisa de que existe. */
  | { phase: 'available'; manifest: VersionManifest; verified: boolean }
  | { phase: 'downloading'; percent: number; manifest: VersionManifest }
  | { phase: 'ready'; manifest: VersionManifest; bundleId: string }
  | { phase: 'error'; message: string };

const inflight = new Map<string, Promise<OtaState>>();
let cached: { key: string; at: number; state: OtaState } | null = null;
const CACHE_MS = 20_000;

/** Comprueba actualizaciones. Deduplica llamadas concurrentes (montaje doble, reanudar la app) y cachea 20 s. */
export function checkForUpdate(channel: 'stable' | 'beta', current: string = __APP_VERSION__, get: HttpGet = isNative() ? nativeGet : webGet, force = false): Promise<OtaState> {
  if (!otaConfigured()) return Promise.resolve({ phase: 'error', message: 'El repositorio de actualizaciones no está configurado.' });
  const key = `${channel}:${current}`;
  if (!force && cached && cached.key === key && Date.now() - cached.at < CACHE_MS && cached.state.phase !== 'error') return Promise.resolve(cached.state);
  const running = inflight.get(key);
  if (running) return running;
  const p = (async (): Promise<OtaState> => {
    try {
      const { manifest, origin } = await loadManifest(OTA_REPO, channel, get);
      const newer = isUpdateAvailable(current, manifest);
      const verified = newer && origin === 'manifiesto';
      if (verified) await assertTrusted(manifest, channel); // el verificador solo se descarga si hay algo que verificar
      const state: OtaState = newer ? { phase: 'available', manifest, verified } : { phase: 'uptodate', version: current };
      cached = { key, at: Date.now(), state };
      return state;
    } catch (e) {
      if (e instanceof UntrustedUpdateError) log.error('ota', 'Manifiesto rechazado: firma ausente o inválida');
      return { phase: 'error', message: e instanceof NetworkUnavailableError || e instanceof UntrustedUpdateError ? e.message : 'Las actualizaciones no están disponibles ahora mismo.' };
    }
  })().finally(() => {
    inflight.delete(key);
  });
  inflight.set(key, p);
  return p;
}

export const resetOtaCache = (): void => {
  cached = null;
  inflight.clear();
};

/** Vuelve a comprobar la firma, descarga el bundle (el plugin verifica el SHA-256 firmado) y lo deja preparado; applyUpdate lo activa. */
export async function downloadUpdate(manifest: VersionManifest, channel: 'stable' | 'beta', onProgress: (p: number) => void): Promise<string> {
  if (!isNative()) throw new Error('Las actualizaciones OTA solo funcionan en la app Android');
  await assertTrusted(manifest, channel);
  const sub = await CapacitorUpdater.addListener('updaterEvent', (e) => {
    if (e.type === 'download') onProgress(e.data.percent);
  });
  try {
    const bundle = await CapacitorUpdater.download({ url: manifest.url, version: manifest.version, checksum: manifest.sha256 });
    log.info('ota', `Bundle ${manifest.version} descargado`, { id: bundle.id });
    return bundle.id;
  } finally {
    await sub.remove();
  }
}

/** Activa el bundle descargado y recarga. Si no llama a notifyAppReady a tiempo, el plugin revierte solo. */
export async function applyUpdate(bundleId: string): Promise<void> {
  await CapacitorUpdater.set({ id: bundleId });
}

/** Confirma el arranque correcto: cancela el rollback automático. Llamar tras el primer render. */
export async function confirmBoot(): Promise<void> {
  if (!isNative()) return;
  try {
    await CapacitorUpdater.notifyAppReady();
    const cur = await CapacitorUpdater.current();
    log.info('ota', 'Arranque confirmado', { bundle: cur.bundle.version });
  } catch (e) {
    log.error('ota', 'notifyAppReady falló', (e as Error).message);
  }
}

export async function activeBundleVersion(): Promise<string> {
  if (!isNative()) return `${__APP_VERSION__} (web)`;
  try {
    const cur = await CapacitorUpdater.current();
    return cur.bundle.version === 'builtin' ? __APP_VERSION__ : cur.bundle.version;
  } catch {
    return __APP_VERSION__;
  }
}
