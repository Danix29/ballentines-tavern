import { classifyError, geminiImage } from '@/core/gemini/client';
import { keyRing } from '@/store/runtime';
import { useSettings } from '@/store/settings';
import { flag } from '@/core/flags';
import { db } from '@/services/storage/db';
import type { Character, Tone } from '@/core/schemas/state';
import { SETTINGS } from '@/core/templates';
import { useToast } from '@/services/notify';

/** Comprime a WebP/JPEG ligero (≤ 384 px) y devuelve un data URL. */
export async function compressImage(base64: string, mime: string, maxSide = 384, quality = 0.72): Promise<string> {
  const img = new Image();
  await new Promise<void>((res, rej) => {
    img.onload = () => res();
    img.onerror = () => rej(new Error('Imagen inválida'));
    img.src = `data:${mime};base64,${base64}`;
  });
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height);
  const webp = c.toDataURL('image/webp', quality);
  return webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/jpeg', quality);
}

export async function cachedImage(key: string): Promise<string | undefined> {
  return (await db.images.get(key))?.blob;
}

export const IMAGES_DISABLED_MESSAGE = 'La generación de imágenes está desactivada en Ajustes.';

/** Si las imágenes están desactivadas muestra el aviso global (con acceso a Ajustes) y devuelve false. */
export function requireImages(onOpenSettings?: () => void): boolean {
  if (useSettings.getState().imagesEnabled) return true;
  useToast.getState().show(IMAGES_DISABLED_MESSAGE, onOpenSettings ? { label: 'Ir a Ajustes', run: onOpenSettings } : undefined);
  return false;
}

export interface ImageOptions { force?: boolean; maxSide?: number; quality?: number }

/** Genera (solo bajo demanda) y cachea en IndexedDB; sin `force`, una misma clave nunca se regenera. */
export async function generateImage(key: string, prompt: string, opts?: ImageOptions): Promise<string> {
  if (!opts?.force) {
    const hit = await cachedImage(key);
    if (hit) return hit;
  }
  const s = useSettings.getState();
  if (!flag('imageGeneration')) throw new Error('La generación de imágenes está pausada por feature flag');
  if (!s.imagesEnabled) throw new Error('La generación de imágenes está desactivada en Ajustes');
  let lastErr: unknown = new Error('No hay API Key de Gemini');
  for (const k of keyRing.available('image', s.imageModel)) {
    try {
      const res = await geminiImage(k.key, s.imageModel, prompt);
      const blob = await compressImage(res.base64, res.mime, opts?.maxSide ?? 512, opts?.quality ?? 0.8);
      await db.images.put({ key, blob, bytes: blob.length, createdAt: Date.now() });
      return blob;
    } catch (e) {
      lastErr = e;
      if (classifyError(e) === 'quota') keyRing.pauseModel(k.id, s.imageModel, (e as { retryMs?: number }).retryMs); // la narración sigue con su cuota
      else break;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Falló la generación de imagen');
}

const PAINT_STYLE = 'Pintura digital al óleo oscura, claroscuro dramático, viñeteado negro #000000 (AMOLED). Sin texto, sin letras, sin números, sin marcos y sin estética infantil.';

export const portraitPrompt = (c: Pick<Character, 'name' | 'concept' | 'backstory'>, settingName?: string) =>
  `Retrato de busto de un personaje de rol narrativo. ${PAINT_STYLE}${settingName ? ` Ambientación: ${settingName}.` : ''} Personaje: ${c.name}, ${c.concept.slice(0, 300)}. ${c.backstory.slice(0, 200)}`;

export interface CoverInput { title: string; premise?: string; settingId?: string; tone?: Partial<Tone> }

export function coverPrompt({ title, premise = '', settingId, tone = {} }: CoverInput): string {
  const world = SETTINGS.find((t) => t.id === settingId)?.worldName;
  const mood = Object.entries(tone).filter(([, v]) => (v ?? 0) >= 5).map(([k]) => k).join(', ');
  return `Portada vertical de una campaña de rol narrativo. ${PAINT_STYLE} Inspiración (no la escribas en la imagen): ${title}.${world ? ` Ambientación: ${world}.` : ''}${mood ? ` Tono: ${mood}.` : ''} ${premise.slice(0, 300)}`;
}
export const scenePrompt = (text: string) => `Ilustración atmosférica de escena de rol, sin texto ni marcos, estilo pintura oscura cinematográfica: ${text.slice(0, 500)}`;
