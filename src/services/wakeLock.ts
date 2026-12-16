import { log } from '@/core/logger';

interface Sentinel { release(): Promise<void> }
interface Nav { wakeLock?: { request(type: 'screen'): Promise<Sentinel> } }
interface Doc { visibilityState: string; addEventListener(t: string, f: () => void): void; removeEventListener(t: string, f: () => void): void }

/** Mantiene la pantalla encendida (y la recupera al volver a primer plano). Sin soporte no hace nada. Devuelve cómo soltarlo. */
export function keepScreenOn(nav: Nav = navigator as Nav, doc: Doc = document): () => void {
  let lock: Sentinel | null = null;
  let alive = true;
  const acquire = async () => {
    try {
      const next = await nav.wakeLock?.request('screen');
      if (!next) return;
      if (alive) lock = next;
      else await next.release();
    } catch (e) {
      log.warn('wakelock', (e as Error).message);
    }
  };
  const onVisibility = () => doc.visibilityState === 'visible' && void acquire();
  doc.addEventListener('visibilitychange', onVisibility);
  void acquire();
  return () => {
    alive = false;
    doc.removeEventListener('visibilitychange', onVisibility);
    void lock?.release().catch(() => undefined);
    lock = null;
  };
}
