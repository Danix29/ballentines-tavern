import { useEffect, useState } from 'react';
import { listSpanishVoices, speakMessage, stopSpeaking, useTts } from '@/services/tts';
import { clearTtsCache, ttsCacheBytes } from '@/services/tts/cache';
import { useToast } from '@/services/notify';
import { useSettings } from '@/store/settings';
import { OfflineVoice } from './OfflineVoice';
import { Field, Toggle } from '@/ui/kit';

const GEMINI_VOICES = [
  { id: 'Charon', hint: 'grave, de taberna' },
  { id: 'Fenrir', hint: 'intensa' },
  { id: 'Orus', hint: 'firme' },
  { id: 'Aoede', hint: 'cálida' },
  { id: 'Kore', hint: 'serena' },
];
const SAMPLE = 'La puerta de la taberna cruje. Acércate al fuego, viajero, que la noche es larga.';

export function NarratorVoice() {
  const s = useSettings();
  const speaking = useTts((x) => x.speakingId === 'prueba-voz');
  const preparing = useTts((x) => x.phase === 'loading');
  const [voices, setVoices] = useState<{ uri: string; name: string }[]>([]);
  const [bytes, setBytes] = useState(0);
  const refresh = () => void ttsCacheBytes().then(setBytes);
  useEffect(() => {
    void listSpanishVoices().then(setVoices);
    refresh();
    return () => stopSpeaking();
  }, []);

  return (
    <div>
      <Toggle label="Voz expresiva IA (Gemini)" hint="Usa tu clave y guarda el audio en el dispositivo; sin red o sin cuota lee la voz del sistema." value={s.ttsAi ?? true} onChange={(v) => s.set({ ttsAi: v })} />
      <span className="label">Voz de Gemini</span>
      <div className="mb-3 flex flex-wrap gap-2">
        {GEMINI_VOICES.map((v) => <button key={v.id} className={`chip ${s.ttsGeminiVoice === v.id ? 'chip-on' : ''}`} onClick={() => s.set({ ttsGeminiVoice: v.id })}>{v.id} · {v.hint}</button>)}
      </div>
      <Toggle label="Seguir texto al narrar" hint="Resalta la palabra que se está leyendo y mantiene el texto a la vista." value={s.ttsFollow ?? false} onChange={(v) => s.set({ ttsFollow: v })} />
      <Toggle label="Voces para los personajes" hint="Cada personaje conocido habla con su propia voz. Con la voz de Gemini gasta más cuota; la voz sin conexión solo tiene una." value={s.ttsNpcVoices ?? false} onChange={(v) => s.set({ ttsNpcVoices: v })} />
      <OfflineVoice />
      <Field label="Voz del sistema">
        <select className="input" value={s.ttsDeviceVoice} onChange={(e) => s.set({ ttsDeviceVoice: e.target.value })}>
          <option value="">Predeterminada en castellano</option>
          {voices.map((v) => <option key={v.uri} value={v.uri}>{v.name}</option>)}
        </select>
      </Field>
      <Field label={`Velocidad: ${s.ttsRate.toFixed(2)}`}><input type="range" min={0.8} max={1.2} step={0.05} value={s.ttsRate} onChange={(e) => s.set({ ttsRate: Number(e.target.value) })} className="w-full" /></Field>
      <Field label={`Tono: ${s.ttsPitch.toFixed(2)}`}><input type="range" min={0.8} max={1.15} step={0.05} value={s.ttsPitch} onChange={(e) => s.set({ ttsPitch: Number(e.target.value) })} className="w-full" /></Field>
      <div className="flex flex-wrap gap-2">
        <button className="btn" onClick={() => void speakMessage('prueba-voz', SAMPLE, (m) => useToast.getState().show(m), { style: 'taberna medieval a la luz del fuego' }).then(refresh)}>{speaking ? (preparing ? 'Preparando…' : 'Detener') : 'Probar voz'}</button>
        <button className="btn" onClick={() => void clearTtsCache().then(refresh)}>Vaciar caché de voz ({(bytes / 1024 / 1024).toFixed(1)} MB)</button>
      </div>
    </div>
  );
}
