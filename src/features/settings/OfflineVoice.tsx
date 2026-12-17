import { useCallback, useEffect, useRef, useState } from 'react';
import { VOICES } from '@/services/tts/piper/assets';
import { deleteVoice, downloadVoice, isDownloaded, pendingBytes, usedBytes } from '@/services/tts/piper/store';
import { speakMessage, stopSpeaking, useTts } from '@/services/tts';
import { useToast } from '@/services/notify';
import { useSettings } from '@/store/settings';

const mb = (bytes: number) => `${Math.round(bytes / 1_000_000)} MB`;
const SAMPLE = 'La puerta de la taberna cruje. Acércate al fuego, viajero, que la noche es larga.';
const PROBE = 'prueba-voz-offline';

/** Voz sin conexión: descargar, elegir, probar y borrar. */
export function OfflineVoice() {
  const active = useSettings((s) => s.ttsPiperVoice);
  const set = useSettings((s) => s.set);
  const speaking = useTts((x) => x.speakingId === PROBE);
  const preparing = useTts((x) => x.phase === 'loading');
  const [ready, setReady] = useState<Record<string, boolean>>({});
  const [size, setSize] = useState<Record<string, number>>({});
  const [used, setUsed] = useState(0);
  const [progress, setProgress] = useState<{ id: string; done: number; total: number }>();
  const [msg, setMsg] = useState('');
  const controller = useRef<AbortController | null>(null);
  const supported = typeof caches !== 'undefined' && typeof Worker !== 'undefined';

  const refresh = useCallback(async () => {
    if (typeof caches === 'undefined') return;
    const entries = await Promise.all(VOICES.map(async (v) => [v.id, await isDownloaded(v.id), await pendingBytes(v.id)] as const));
    setReady(Object.fromEntries(entries.map(([id, ok]) => [id, ok])));
    setSize(Object.fromEntries(entries.map(([id, , n]) => [id, n])));
    setUsed(await usedBytes());
  }, []);
  useEffect(() => {
    void refresh();
    return () => controller.current?.abort();
  }, [refresh]);

  const download = async (id: string) => {
    if (controller.current) return;
    const own = new AbortController();
    controller.current = own;
    setMsg('');
    try {
      await downloadVoice(id, own.signal, (done, total) => setProgress({ id, done, total }));
      set({ ttsPiperVoice: id });
    } catch (e) {
      setMsg(own.signal.aborted ? 'Descarga cancelada.' : (e as Error).message);
    } finally {
      controller.current = null;
      setProgress(undefined);
      await refresh();
    }
  };
  const remove = async (id: string) => {
    stopSpeaking();
    (await import('@/services/tts/piperTts')).disposePiper(); // carga diferida: no entra en Ajustes ni en el arranque
    await deleteVoice(id);
    if (active === id) set({ ttsPiperVoice: '' });
    await refresh();
  };
  const test = (id: string) => {
    set({ ttsPiperVoice: id });
    const expressive = useSettings.getState().ttsAi;
    set({ ttsAi: false }); // se prueba esta voz, no la de Gemini
    void speakMessage(PROBE, SAMPLE, (m) => useToast.getState().show(m));
    set({ ttsAi: expressive });
  };

  if (!supported) return <p className="mb-3 text-xs text-mute">Este dispositivo no admite la voz sin conexión.</p>;
  return (
    <div className="mb-3">
      <span className="label">Voz sin conexión</span>
      {VOICES.map((v) => {
        const running = progress?.id === v.id ? progress : undefined;
        const percent = running?.total ? Math.floor((running.done / running.total) * 100) : 0;
        return (
          <div key={v.id} className={`mb-2 rounded-2xl border p-3 ${active === v.id && ready[v.id] ? 'border-world/60' : 'border-line'}`}>
            <p className="text-sm font-medium">{v.label}</p>
            <p className="mb-2 text-xs text-mute">{v.hint}{ready[v.id] ? '' : ` · descarga de ${mb(size[v.id] ?? v.model.bytes)}`}</p>
            {running ? (
              <>
                <progress className="h-1.5 w-full" max={running.total} value={running.done} />
                <div className="mt-1 flex items-center justify-between">
                  <span className="text-xs tabular-nums">{percent}% · {mb(running.done)} de {mb(running.total)}</span>
                  <button className="chip" onClick={() => controller.current?.abort()}>Cancelar</button>
                </div>
              </>
            ) : ready[v.id] ? (
              <div className="flex flex-wrap gap-2">
                <button className={`chip ${active === v.id ? 'chip-on' : ''}`} onClick={() => set({ ttsPiperVoice: v.id })}>{active === v.id ? 'Activa' : 'Usar esta voz'}</button>
                <button className="chip" onClick={() => (speaking ? stopSpeaking() : test(v.id))}>{speaking && active === v.id ? (preparing ? 'Preparando…' : 'Detener') : 'Probar'}</button>
                <button className="chip" onClick={() => void remove(v.id)}>Borrar descarga</button>
              </div>
            ) : (
              <button className="btn w-full !py-2 text-xs" disabled={!!progress} onClick={() => void download(v.id)}>Descargar</button>
            )}
          </div>
        );
      })}
      {used > 0 && <p className="text-xs text-mute">Ocupan {mb(used)} en este dispositivo.</p>}
      {msg && <p className="mt-1 text-xs text-mute">{msg}</p>}
    </div>
  );
}
