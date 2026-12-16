import { create } from 'zustand';
import { log } from '@/core/logger';

/** Lectura en voz alta con speechSynthesis del WebView (el APK no incluye un plugin nativo de TTS). */
export const useTts = create<{ speakingId: string | null }>(() => ({ speakingId: null }));

export const NO_VOICE_MESSAGE = 'Este dispositivo no tiene voz instalada para leer en voz alta. Instala una voz en castellano en los ajustes de Android (Texto a voz).';
const START_WATCHDOG_MS = 4000;
const VOICES_TIMEOUT_MS = 1200;

export const ttsAvailable = (): boolean => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

/** Narrador y diálogos: las frases entre comillas o tras raya se leen con otro tono. */
export function splitSpeech(text: string): { text: string; dialogue: boolean }[] {
  return text
    .split(/(«[^»]*»|"[^"]*"|—[^—\n]*)/g)
    .filter((p) => p.trim())
    .map((p) => ({ text: p.replace(/[«»"—]/g, '').trim(), dialogue: /^(«|"|—)/.test(p) }))
    .filter((p) => p.text);
}

/** Espera a onvoiceschanged un tiempo corto; si getVoices() sigue vacío no se aborta (se habla igualmente con lang es-ES). */
async function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  const synth = window.speechSynthesis;
  const now = synth.getVoices();
  if (now.length > 0) return now;
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(t);
      synth.removeEventListener?.('voiceschanged', done);
      resolve(synth.getVoices());
    };
    const t = setTimeout(done, VOICES_TIMEOUT_MS);
    synth.addEventListener?.('voiceschanged', done);
  });
}

export function stopSpeaking(): void {
  if (ttsAvailable()) window.speechSynthesis.cancel();
  useTts.setState({ speakingId: null });
}

const REASONS: Record<string, string> = {
  'not-allowed': 'Android no permite leer en voz alta ahora mismo.',
  'language-unavailable': 'No hay voz en castellano instalada en este dispositivo.',
  'voice-unavailable': NO_VOICE_MESSAGE,
  'synthesis-unavailable': NO_VOICE_MESSAGE,
  'synthesis-failed': 'La síntesis de voz ha fallado. Prueba de nuevo.',
};

/** Lee (o detiene, con un segundo toque) un mensaje. Nunca falla en silencio: ante cualquier problema llama a `onProblem`. */
export async function speakMessage(id: string, text: string, onProblem: (msg: string) => void): Promise<void> {
  if (useTts.getState().speakingId === id) return stopSpeaking();
  if (!ttsAvailable()) {
    log.warn('tts', 'speechSynthesis no disponible en este WebView');
    return onProblem(NO_VOICE_MESSAGE);
  }
  const synth = window.speechSynthesis;
  synth.cancel(); // desatasca colas colgadas de lecturas anteriores
  const voices = await loadVoices();
  const voice = voices.find((v) => v.lang?.toLowerCase().startsWith('es'));
  const parts = splitSpeech(text);
  if (parts.length === 0) return;
  useTts.setState({ speakingId: id });
  let started = false;
  let failed = false;
  const fail = (reason: string, detail: string) => {
    if (failed) return;
    failed = true;
    log.warn('tts', `Fallo de síntesis: ${detail}`);
    synth.cancel();
    useTts.setState({ speakingId: null });
    onProblem(reason);
  };
  const watchdog = setTimeout(() => !started && fail(NO_VOICE_MESSAGE, 'sin evento start'), START_WATCHDOG_MS);
  parts.forEach((p, i) => {
    const u = new SpeechSynthesisUtterance(p.text);
    u.lang = 'es-ES';
    if (voice) u.voice = voice;
    u.pitch = p.dialogue ? 1.25 : 0.85;
    u.rate = p.dialogue ? 1.05 : 0.95;
    if (i === 0) u.onstart = () => { started = true; clearTimeout(watchdog); };
    u.onerror = (e) => {
      const code = (e as SpeechSynthesisErrorEvent).error;
      if (code === 'canceled' || code === 'interrupted') return;
      clearTimeout(watchdog);
      fail(REASONS[code] ?? 'No se pudo leer en voz alta.', String(code));
    };
    if (i === parts.length - 1) u.onend = () => { clearTimeout(watchdog); if (useTts.getState().speakingId === id) useTts.setState({ speakingId: null }); };
    synth.speak(u);
  });
}
