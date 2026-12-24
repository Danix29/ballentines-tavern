import { log } from '@/core/logger';
import { useToast } from '@/services/notify';

/** Respaldo para WebViews sin API de portapapeles o fuera de HTTPS. */
function legacyCopy(text: string): boolean {
  const box = document.createElement('input');
  box.value = text;
  box.setAttribute('readonly', '');
  box.style.position = 'fixed';
  box.style.opacity = '0';
  document.body.appendChild(box);
  box.select();
  try {
    return document.execCommand('copy');
  } finally {
    box.remove();
  }
}

/** Copia y avisa del resultado; nunca lanza. */
export async function copyText(text: string, done = 'Copiado.'): Promise<boolean> {
  let ok: boolean;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch (e) {
    log.warn('clipboard', (e as Error).message);
    try {
      ok = legacyCopy(text);
    } catch {
      ok = false;
    }
  }
  useToast.getState().show(ok ? done : 'No se pudo copiar. Selecciona el texto y cópialo a mano.');
  return ok;
}
