import { create } from 'zustand';
import { Capacitor } from '@capacitor/core';
import { log } from '@/core/logger';
import { useToast } from '@/services/notify';

/** Evento de Chromium (Windows, Mac, Android web) para instalar la app. */
export interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const usePwa = create<{ prompt: InstallPrompt | null; updateReady: (() => void) | null; installed: boolean; /** Historia abierta desde el explorador de archivos. */ openedFile: string | null }>(() => ({ prompt: null, updateReady: null, installed: false, openedFile: null }));

interface LaunchFile { getFile(): Promise<{ size: number; text(): Promise<string> }> }
interface LaunchQueue { setConsumer(run: (params: { files?: readonly LaunchFile[] }) => Promise<void>): void }
const MAX_OPENED = 5 * 1024 * 1024;

/** Escritorio: archivo abierto con la app instalada («Abrir con…»). La pestaña Historias lo revisa antes de guardar nada. */
export function consumeLaunch(queue: LaunchQueue): void {
  queue.setConsumer(async ({ files }) => {
    if (!files?.[0]) return;
    try {
      const file = await files[0].getFile();
      if (file.size > MAX_OPENED) throw new Error('El archivo es demasiado grande para ser una historia.');
      usePwa.setState({ openedFile: await file.text() });
    } catch (e) {
      useToast.getState().show(e instanceof Error ? e.message : 'No se pudo abrir el archivo.');
    }
  });
}

export const isStandalone = (): boolean =>
  typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true);

export function isIosSafari(ua: string = navigator.userAgent, touchPoints: number = navigator.maxTouchPoints ?? 0): boolean {
  const ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1); // iPadOS se anuncia como Mac
  return ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
}

export async function promptInstall(): Promise<void> {
  const { prompt } = usePwa.getState();
  if (!prompt) return;
  await prompt.prompt();
  await prompt.userChoice;
  usePwa.setState({ prompt: null }); // el evento solo sirve una vez
}

function offerUpdate(worker: ServiceWorker): void {
  let requested = false;
  const apply = () => {
    requested = true;
    worker.postMessage({ type: 'SKIP_WAITING' });
  };
  navigator.serviceWorker.addEventListener('controllerchange', () => requested && window.location.reload());
  usePwa.setState({ updateReady: apply });
  useToast.getState().show('Nueva versión disponible', { label: 'Actualizar ahora', run: apply });
}

async function register(): Promise<void> {
  const reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
  if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
  reg.addEventListener('updatefound', () => {
    const worker = reg.installing;
    worker?.addEventListener('statechange', () => worker.state === 'installed' && navigator.serviceWorker.controller && offerUpdate(worker));
  });
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void reg.update().catch(() => undefined));
}

/** Arranque de la PWA. En el APK no se registra ningún Service Worker (y se retira cualquiera previo). */
export async function initPwa(production: boolean = import.meta.env.PROD): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      const previous = (await navigator.serviceWorker?.getRegistrations?.()) ?? [];
      await Promise.all(previous.map((r) => r.unregister()));
      return;
    }
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      usePwa.setState({ prompt: e as InstallPrompt });
    });
    window.addEventListener('appinstalled', () => usePwa.setState({ prompt: null, installed: true }));
    usePwa.setState({ installed: isStandalone() });
    const queue = (window as { launchQueue?: LaunchQueue }).launchQueue;
    if (queue) consumeLaunch(queue);
    void navigator.storage?.persist?.().catch(() => undefined); // evita que el navegador borre las partidas
    if (production && 'serviceWorker' in navigator) await register();
  } catch (e) {
    log.warn('pwa', 'No se pudo preparar el modo sin conexión', (e as Error).message);
  }
}
