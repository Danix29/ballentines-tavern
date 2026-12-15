import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { log } from '@/core/logger';
import { isUpdateAvailable, manifestUrl, validateManifest, type VersionManifest } from './version';

/** Repositorio público con las Releases OTA (se puede sobrescribir con VITE_OTA_REPO). */
export const OTA_REPO = import.meta.env.VITE_OTA_REPO || 'Danix29/ballentines-tavern';
export const isNative = (): boolean => Capacitor.isNativePlatform();
export const otaConfigured = (): boolean => !!OTA_REPO && !OTA_REPO.includes('TU_USUARIO');

export type OtaState =
  | { phase: 'idle' }
  | { phase: 'checking' }
  | { phase: 'uptodate'; version: string }
  | { phase: 'available'; manifest: VersionManifest }
  | { phase: 'downloading'; percent: number; manifest: VersionManifest }
  | { phase: 'ready'; manifest: VersionManifest }
  | { phase: 'error'; message: string };

export async function checkForUpdate(channel: 'stable' | 'beta', current: string = __APP_VERSION__): Promise<OtaState> {
  if (!otaConfigured()) return { phase: 'error', message: 'VITE_OTA_REPO no está configurado' };
  try {
    const res = await fetch(manifestUrl(OTA_REPO, channel), { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const manifest = validateManifest(await res.json());
    return isUpdateAvailable(current, manifest) ? { phase: 'available', manifest } : { phase: 'uptodate', version: current };
  } catch (e) {
    log.warn('ota', 'Comprobación fallida', (e as Error).message);
    return { phase: 'error', message: (e as Error).message };
  }
}

/** Descarga el bundle (verifica SHA-256) y lo deja preparado; applyUpdate lo activa. */
export async function downloadUpdate(manifest: VersionManifest, onProgress: (p: number) => void): Promise<void> {
  if (!isNative()) throw new Error('Las actualizaciones OTA solo funcionan en la app Android');
  const sub = await CapacitorUpdater.addListener('updaterEvent', (e) => {
    if (e.type === 'download') onProgress(e.data.percent);
  });
  try {
    const bundle = await CapacitorUpdater.download({ url: manifest.url, version: manifest.version, checksum: manifest.sha256 });
    log.info('ota', `Bundle ${manifest.version} descargado`, { id: bundle.id });
  } finally {
    await sub.remove();
  }
}

/** Activa el bundle descargado y recarga. Si no llama a notifyAppReady a tiempo, el plugin revierte solo. */
export async function applyUpdate(version: string): Promise<void> {
  const { bundles } = await CapacitorUpdater.list();
  const target = bundles.find((b) => b.version === version);
  if (!target) throw new Error('Bundle no encontrado');
  await CapacitorUpdater.set({ id: target.id });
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
