import { create } from 'zustand';
import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { log } from '@/core/logger';

/** Lectura en voz alta: `@capacitor-community/text-to-speech` en nativo y, sin plugin (web o APK antiguo), `speechSynthesis` del WebView. */
export const useTts = create<{ speakingId: string | null }>(() => ({ speakingId: null }));

export const NO_VOICE_MESSAGE = 'Este dispositivo no tiene voz instalada para leer en voz alta. Instala una voz en castellano en los ajustes de Android (Texto a voz).';
const START_WATCHDOG_MS = 4000;
const VOICES_TIMEOUT_MS = 1200;

export const ttsAvailable = (): boolean => nativeTts() || typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

const MAX_CHUNK = 220;

/** Divide un fragmento largo por frase (. ! ? ;) y, si una frase aún supera el límite, por espacios. */
export function chunkText(text: string, max = MAX_CHUNK): string[] {
  const out: string[] = [];
  for (const sentence of text.match(/[^.!?;]+[.!?;]*\s*/g) ?? [text]) {
    let rest = sentence.trim();
    while (rest.length > max) {
      const cut = rest.lastIndexOf(' ', max);
      const at = cut > 0 ? cut : max;
      out.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    if (rest) out.push(rest);
  }
  return out;
}

/** Narrador y diálogos (otro tono); los tramos largos se subdividen para evitar cortes en Android. */
export function splitSpeech(text: string): { text: string; dialogue: boolean }[] {
  return text
    .split(/(«[^»]*»|"[^"]*"|—[^—\n]*)/g)
    .filter((p) => p.trim())
    .flatMap((p) => {
      const dialogue = /^(«|"|—)/.test(p);
      return chunkText(p.replace(/[«»"—]/g, '').trim()).map((t) => ({ text: t, dialogue }));
    });
}

let runId = 0;
const nativeTts = (): boolean => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('TextToSpeech');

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
  runId++; // invalida lecturas en curso, incluidas las que aún esperan a las voces
  if (nativeTts()) void TextToSpeech.stop().catch(() => undefined);
  else if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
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
  const myRun = ++runId;
  const parts = splitSpeech(text);
  if (parts.length === 0) return;
  if (nativeTts()) return speakNative(id, parts, myRun, onProblem);
  const synth = window.speechSynthesis;
  synth.cancel(); // desatasca colas colgadas de lecturas anteriores
  const voices = await loadVoices();
  if (myRun !== runId) return; // otra lectura o un stop se adelantó mientras esperábamos las voces
  const voice = voices.find((v) => v.lang?.toLowerCase().startsWith('es'));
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

/** Motor nativo (plugin Capacitor): fragmentos en secuencia comprobando que la lectura sigue vigente entre cada uno. */
async function speakNative(id: string, parts: { text: string; dialogue: boolean }[], myRun: number, onProblem: (msg: string) => void): Promise<void> {
  useTts.setState({ speakingId: id });
  try {
    await TextToSpeech.stop().catch(() => undefined);
    for (const p of parts) {
      if (myRun !== runId) return;
      await TextToSpeech.speak({ text: p.text, lang: 'es-ES', rate: p.dialogue ? 1.05 : 0.95, pitch: p.dialogue ? 1.25 : 0.85, volume: 1, category: 'playback', queueStrategy: 0 });
    }
  } catch (e) {
    if (myRun !== runId) return; // detenido a propósito
    log.warn('tts', `Fallo del TTS nativo: ${(e as Error).message}`);
    onProblem(NO_VOICE_MESSAGE);
  } finally {
    if (myRun === runId && useTts.getState().speakingId === id) useTts.setState({ speakingId: null });
  }
}
