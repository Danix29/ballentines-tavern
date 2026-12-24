import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/** Guarda un archivo de texto y lo comparte (Android) o lo descarga (web). */
export async function saveAndShare(filename: string, content: string, mime = 'application/json'): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const res = await Filesystem.writeFile({ path: filename, data: content, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: filename, url: res.uri });
    return;
  }
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export class PickCancelled extends Error {
  constructor() {
    super('Selección cancelada');
    this.name = 'PickCancelled';
  }
}

export function pickTextFile(accept = '.json'): Promise<string> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return reject(new Error('Sin archivo'));
      void f.text().then(resolve, reject);
    };
    // Sin esto, cerrar el selector dejaba la promesa colgada para siempre.
    input.oncancel = () => reject(new PickCancelled());
    input.click();
  });
}

/** Guarda un binario (base64, p. ej. PNG) y lo comparte (Android) o lo descarga (web). */
export async function saveAndShareBase64(filename: string, base64: string, mime = 'image/png'): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const res = await Filesystem.writeFile({ path: filename, data: base64, directory: Directory.Cache });
    await Share.share({ title: filename, url: res.uri });
    return;
  }
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
