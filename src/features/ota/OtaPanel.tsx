import { useEffect, useState } from 'react';
import { useSettings } from '@/store/settings';
import { Modal, Toggle } from '@/ui/kit';
import { applyUpdate, checkForUpdate, downloadUpdate, isNative, otaConfigured, type OtaState } from './updater';

export function OtaPanel({ auto }: { auto?: boolean }) {
  const { otaChannel, otaAuto, set } = useSettings();
  const [state, setState] = useState<OtaState>({ phase: 'idle' });
  const [notes, setNotes] = useState(false);

  /** `force`: comprobación manual (salta la caché de 20 s). */
  const check = async (force = false) => {
    setState({ phase: 'checking' });
    setState(await checkForUpdate(otaChannel, undefined, undefined, force));
  };
  useEffect(() => {
    if (auto && otaAuto && otaConfigured()) void check(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const install = async (m: Extract<OtaState, { phase: 'available' }>['manifest']) => {
    try {
      setState({ phase: 'downloading', percent: 0, manifest: m });
      const bundleId = await downloadUpdate(m, (percent) => setState({ phase: 'downloading', percent, manifest: m }));
      setState({ phase: 'ready', manifest: m, bundleId });
    } catch (e) {
      setState({ phase: 'error', message: (e as Error).message });
    }
  };

  return (
    <div className="card">
      <h3 className="mb-2 font-semibold">Actualizaciones (OTA)</h3>
      <p className="mb-2 text-xs text-mute">Versión {__APP_VERSION__} · Canal</p>
      <div className="mb-2 flex gap-2">
        {(['stable', 'beta'] as const).map((c) => <button key={c} className={`chip ${otaChannel === c ? 'chip-on' : ''}`} onClick={() => set({ otaChannel: c })}>{c}</button>)}
      </div>
      <Toggle label="Buscar al arrancar" value={otaAuto} onChange={(v) => set({ otaAuto: v })} />
      {!isNative() && <p className="text-xs text-mute">Instalar solo funciona en el APK; en navegador solo se comprueba.</p>}
      {state.phase === 'idle' && <button className="btn mt-2" onClick={() => void check(true)}>Buscar actualizaciones</button>}
      {state.phase === 'checking' && <p className="mt-2 animate-pulse text-sm">Comprobando…</p>}
      {state.phase === 'uptodate' && <p className="mt-2 text-sm text-good">Estás al día ({state.version}). <button className="underline" onClick={() => void check(true)}>Volver a comprobar</button></p>}
      {state.phase === 'available' && (
        <div className="mt-2">
          <p className="text-sm">Nueva versión <b>{state.manifest.version}</b> ({state.manifest.channel})</p>
          <div className="mt-2 flex gap-2">
            <button className="btn-primary" disabled={!isNative()} onClick={() => void install(state.manifest)}>Descargar</button>
            <button className="btn" onClick={() => setNotes(true)}>Novedades</button>
          </div>
          {notes && <Modal title={`Novedades ${state.manifest.version}`} onClose={() => setNotes(false)}><p className="narr !text-sm">{state.manifest.notes || 'Sin notas.'}</p></Modal>}
        </div>
      )}
      {state.phase === 'downloading' && (
        <div className="mt-2" role="progressbar" aria-valuenow={state.percent}>
          <div className="h-2 overflow-hidden rounded-full bg-line"><div className="h-full bg-accent transition-all" style={{ width: `${state.percent}%` }} /></div>
          <p className="mt-1 text-xs text-mute">Descargando {state.percent}%</p>
        </div>
      )}
      {state.phase === 'ready' && (
        <div className="mt-2">
          <p className="text-sm text-good">Versión {state.manifest.version} lista.</p>
          <button className="btn-primary mt-2" onClick={() => void applyUpdate(state.bundleId).catch((e) => setState({ phase: 'error', message: (e as Error).message }))}>Reiniciar y aplicar</button>
          <p className="mt-1 text-xs text-mute">Si la nueva versión falla al arrancar, se vuelve sola a la anterior.</p>
        </div>
      )}
      {state.phase === 'error' && <p className="mt-2 text-sm text-danger">{state.message} <button className="underline" onClick={() => void check(true)}>Reintentar</button></p>}
    </div>
  );
}
