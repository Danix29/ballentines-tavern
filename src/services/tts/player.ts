/** Un único elemento de audio para las voces que generan fichero, desbloqueado dentro del gesto (Safari). */
const SILENCE = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAwF0AAIC7AAACABAAZGF0YQIAAAAAAA==';
let player: HTMLAudioElement | null = null;
let release: (() => void) | null = null;
const element = (): HTMLAudioElement => (player instanceof Audio ? player : (player = new Audio()));

export function unlockAudio(): void {
  const audio = element();
  audio.src = SILENCE;
  void audio.play()?.catch(() => undefined);
}

/** Reproduce un fragmento y resuelve al terminar (o al detenerlo). */
export function playBlob(blob: Blob, onPlaying: () => void, onAudio?: (audio: HTMLAudioElement) => void): Promise<void> {
  const url = URL.createObjectURL(blob);
  const audio = element();
  audio.src = url;
  return new Promise<void>((resolve, reject) => {
    const finish = (error?: Error) => {
      release = null;
      audio.onended = audio.onerror = null;
      audio.pause();
      URL.revokeObjectURL(url);
      if (error) reject(error);
      else resolve();
    };
    release = () => finish();
    audio.onended = () => finish();
    audio.onerror = () => finish(new Error('No se pudo reproducir el audio'));
    audio.play().then(() => { if (!release) return; onPlaying(); onAudio?.(audio); }).catch((e: Error) => release && finish(e));
  });
}

export const stopPlayer = (): void => release?.();
