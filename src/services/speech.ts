import { Capacitor } from '@capacitor/core';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';

interface WebRec { start(): void; stop(): void; lang: string; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null }
const WebCtor = (() => {
  if (typeof window === 'undefined') return undefined;
  const w = window as unknown as { SpeechRecognition?: new () => WebRec; webkitSpeechRecognition?: new () => WebRec };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
})();

/** En Android el WebView no trae SpeechRecognition: se usa el plugin nativo. En navegador, la API web. */
export const speechSupported = (): boolean => Capacitor.isNativePlatform() || !!WebCtor;

let webRec: WebRec | null = null;

/** Dicta una frase y devuelve el texto (cadena vacía si se cancela). */
export async function listenOnce(lang = 'es-ES'): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    const { available } = await SpeechRecognition.available();
    if (!available) throw new Error('El dictado por voz no está disponible en este dispositivo.');
    const perm = await SpeechRecognition.requestPermissions();
    if (perm.speechRecognition !== 'granted') throw new Error('Permiso de micrófono denegado.');
    const r = await SpeechRecognition.start({ language: lang, maxResults: 1, prompt: 'Habla ahora', partialResults: false, popup: true });
    return r.matches?.[0] ?? '';
  }
  if (!WebCtor) throw new Error('El dictado no está disponible en este dispositivo.');
  return new Promise<string>((resolve) => {
    const r = new WebCtor();
    webRec = r;
    let text = '';
    r.lang = lang;
    r.onresult = (e) => (text = e.results[0]?.[0]?.transcript ?? '');
    r.onend = () => resolve(text);
    r.onerror = () => resolve(text);
    try {
      r.start();
    } catch {
      resolve('');
    }
  });
}
export const stopListening = (): void => {
  webRec?.stop();
  if (Capacitor.isNativePlatform()) void SpeechRecognition.stop().catch(() => undefined);
};
