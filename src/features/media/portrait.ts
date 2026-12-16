import { classifyError, geminiImage } from '@/core/gemini/client';
import { keyRing } from '@/store/runtime';
import { useSettings } from '@/store/settings';
import { flag } from '@/core/flags';
import { db } from '@/services/storage/db';
import type { Character } from '@/core/schemas/state';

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

/** Genera (solo bajo demanda) y cachea: una misma clave nunca se regenera. */
export async function generateImage(key: string, prompt: string): Promise<string> {
  const hit = await cachedImage(key);
  if (hit) return hit;
  const s = useSettings.getState();
  if (!flag('imageGeneration')) throw new Error('La generación de imágenes está pausada por feature flag');
  if (!s.imagesEnabled) throw new Error('La generación de imágenes está desactivada en Ajustes');
  let lastErr: unknown = new Error('No hay API Key de Gemini');
  for (const k of keyRing.available('image')) {
    try {
      const res = await geminiImage(k.key, s.imageModel, prompt);
      const blob = await compressImage(res.base64, res.mime);
      await db.images.put({ key, blob, bytes: blob.length, createdAt: Date.now() });
      return blob;
    } catch (e) {
      lastErr = e;
      if (classifyError(e) === 'quota') keyRing.markExhausted(k.id);
      else break;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Falló la generación de imagen');
}

export const portraitPrompt = (c: Character) =>
  `Retrato ilustrado de personaje de rol, fantasía narrativa, estilo pintura oscura, busto, fondo neutro oscuro, sin texto. Personaje: ${c.name}, ${c.concept}. ${c.backstory.slice(0, 200)}`;
export const scenePrompt = (text: string) => `Ilustración atmosférica de escena de rol, sin texto ni marcos, estilo pintura oscura cinematográfica: ${text.slice(0, 500)}`;
