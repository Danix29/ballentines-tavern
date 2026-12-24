import { compressImage } from '@/features/media/portrait';
import { MAX_CHAT_IMAGE } from '@/core/shared';

/** Elige una imagen del dispositivo y la devuelve como data URL; null si se cancela. */
export function pickImageFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
}

const base64Of = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(new Error('No se ha podido leer la imagen.'));
    r.readAsDataURL(file);
  });

/** Reduce hasta que quepa en un mensaje (unos 90 KB). */
export async function shrinkForChat(file: File): Promise<string> {
  const raw = await base64Of(file);
  for (const [side, quality] of [[900, 0.7], [640, 0.6], [440, 0.5], [300, 0.45]] as const) {
    const out = await compressImage(raw, file.type || 'image/jpeg', side, quality);
    if (out.length <= MAX_CHAT_IMAGE) return out;
  }
  throw new Error('La imagen es demasiado grande.');
}

/** Píxeles de una miniatura de 48 px: de sobra para hallar su color y sin cargar la foto entera en memoria. */
export async function pixelsOf(file: File, side = 48): Promise<Uint8ClampedArray> {
  const bmp = await createImageBitmap(file);
  const c = document.createElement('canvas');
  c.width = c.height = side;
  const g = c.getContext('2d');
  if (!g) throw new Error('Sin lienzo');
  g.drawImage(bmp, 0, 0, side, side);
  bmp.close();
  return g.getImageData(0, 0, side, side).data;
}
