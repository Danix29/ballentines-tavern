import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { log } from '@/core/logger';
import { useSettings } from '@/store/settings';
import { nativeChunks, splitSpeech } from './text';
import { cancelLoop, trackTimed, webFollower } from './follow';
import { countWords, estimateDuration } from './wordSync';
import type { TtsContext, TtsRequest } from './types';

/** Capa de respaldo: voz del dispositivo (plugin Capacitor) o speechSynthesis en web. */
export const NO_VOICE_MESSAGE = 'Este dispositivo no tiene voz instalada para leer en voz alta. Instala una voz en castellano en los ajustes de Android (Texto a voz).';
const START_WATCHDOG_MS = 4000;
const VOICES_TIMEOUT_MS = 1200;

export const nativeTtsActive = (): boolean => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('TextToSpeech');
export const webTtsActive = (): boolean => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
export const ttsAvailable = (): boolean => nativeTtsActive() || webTtsActive();

const prefs = () => {
  const s = useSettings.getState();
  return { voice: s.ttsDeviceVoice ?? '', rate: s.ttsRate ?? 0.95, pitch: s.ttsPitch ?? 0.95 };
};

/** Espera a onvoiceschanged un tiempo corto; si getVoices() sigue vacío no se aborta. */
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

export interface VoiceOption { uri: string; name: string }

export async function listSpanishVoices(): Promise<VoiceOption[]> {
  try {
    const all = nativeTtsActive() ? (await TextToSpeech.getSupportedVoices()).voices : webTtsActive() ? await loadVoices() : [];
    return all.filter((v) => v.lang?.toLowerCase().startsWith('es')).map((v) => ({ uri: v.voiceURI, name: `${v.name} (${v.lang})` }));
  } catch (e) {
    log.warn('tts', 'No se pudieron listar las voces', (e as Error).message);
    return [];
  }
}

export function stopDevice(): void {
  if (nativeTtsActive()) void TextToSpeech.stop().catch(() => undefined);
  else if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
}

async function speakNative(req: TtsRequest, ctx: TtsContext): Promise<void> {
  const { voice, rate, pitch: base0 } = prefs();
  const pitch = base0 * (req.cue?.pitch ?? 1);
  await TextToSpeech.stop().catch(() => undefined);
  const index = voice ? (await TextToSpeech.getSupportedVoices().catch(() => ({ voices: [] }))).voices.findIndex((v) => v.voiceURI === voice) : -1;
  ctx.onPlaying();
  let base = req.wordOffset ?? 0;
  for (const text of nativeChunks(req.text)) {
    if (ctx.isStale()) return;
    trackTimed(text, base, estimateDuration(text, rate));
    base += countWords(text);
    await TextToSpeech.speak({ text, lang: 'es-ES', rate, pitch, volume: 1, category: 'playback', queueStrategy: 0, ...(index >= 0 ? { voice: index } : {}) });
  }
  cancelLoop();
}

/** Devuelve cuando los fragmentos quedan en cola; `onDone` avisa al terminar y `onProblem` ante cualquier fallo. */
async function speakWeb(req: TtsRequest, ctx: TtsContext, onDone: () => void, onProblem: (msg: string) => void): Promise<void> {
  const synth = window.speechSynthesis;
  synth.cancel(); // desatasca colas colgadas de lecturas anteriores
  const voices = await loadVoices();
  if (ctx.isStale()) return;
  const { voice: wanted, rate, pitch } = prefs();
  const voice = voices.find((v) => v.voiceURI === wanted) ?? voices.find((v) => v.lang?.toLowerCase().startsWith('es'));
  const parts = splitSpeech(req.text);
  if (parts.length === 0) return onDone();
  ctx.onPlaying();
  const follow = webFollower(parts.map((p) => p.text), rate, req.wordOffset ?? 0);
  let started = false;
  let failed = false;
  const fail = (reason: string, detail: string) => {
    if (failed) return;
    failed = true;
    log.warn('tts', `Fallo de síntesis: ${detail}`);
    synth.cancel();
    onDone();
    onProblem(reason);
  };
  const watchdog = setTimeout(() => !started && !ctx.isStale() && fail(NO_VOICE_MESSAGE, 'sin evento start'), START_WATCHDOG_MS);
  parts.forEach((p, i) => {
    const u = new SpeechSynthesisUtterance(p.text);
    u.lang = 'es-ES';
    if (voice) u.voice = voice;
    u.pitch = pitch * (req.cue?.pitch ?? (p.dialogue ? 1.15 : 1));
    u.rate = rate;
    u.onstart = () => { started = true; clearTimeout(watchdog); follow.start(i); };
    u.onboundary = (e) => { if (e.name === 'word') follow.boundary(i, e.charIndex); };
    u.onerror = (e) => {
      const code = (e as SpeechSynthesisErrorEvent).error;
      if (code === 'canceled' || code === 'interrupted') return;
      clearTimeout(watchdog);
      fail(REASONS[code] ?? 'No se pudo leer en voz alta.', String(code));
    };
    if (i === parts.length - 1) u.onend = () => { clearTimeout(watchdog); onDone(); };
    synth.speak(u);
  });
}

const REASONS: Record<string, string> = {
  'not-allowed': 'Android no permite leer en voz alta ahora mismo.',
  'language-unavailable': 'No hay voz en castellano instalada en este dispositivo.',
  'voice-unavailable': NO_VOICE_MESSAGE,
  'synthesis-unavailable': NO_VOICE_MESSAGE,
  'synthesis-failed': 'La síntesis de voz ha fallado. Prueba de nuevo.',
};

export async function speakDevice(req: TtsRequest, ctx: TtsContext, onDone: () => void, onProblem: (msg: string) => void): Promise<void> {
  if (!ttsAvailable()) {
    log.warn('tts', 'speechSynthesis no disponible en este WebView');
    onDone();
    return onProblem(NO_VOICE_MESSAGE);
  }
  if (!nativeTtsActive()) return speakWeb(req, ctx, onDone, onProblem);
  try {
    await speakNative(req, ctx);
  } catch (e) {
    if (ctx.isStale()) return; // detenido a propósito
    log.warn('tts', `Fallo del TTS nativo: ${(e as Error).message}`);
    onProblem(NO_VOICE_MESSAGE);
  }
  if (!ctx.isStale()) onDone();
}
