import { useEffect, useState } from 'react';
import { useSettings } from '@/store/settings';
import { Modal, Toggle } from '@/ui/kit';
import { applyUpdate, checkForUpdate, downloadUpdate, isNative, otaConfigured, type OtaState } from './updater';

export function OtaPanel({ auto, bare }: { auto?: boolean; bare?: boolean }) {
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
      const bundleId = await downloadUpdate(m, otaChannel, (percent) => setState({ phase: 'downloading', percent, manifest: m }));
      setState({ phase: 'ready', manifest: m, bundleId });
    } catch (e) {
      setState({ phase: 'error', message: (e as Error).message });
    }
  };

  return (
    <div className={bare ? '' : 'card'}>
      {!bare && <h3 className="mb-1 font-semibold">Actualizaciones</h3>}
      <p className="mb-2 text-xs text-mute">Versión actual {__APP_VERSION__}</p>
      <Toggle label="Buscar al arrancar" value={otaAuto} onChange={(v) => set({ otaAuto: v })} />
      {state.phase === 'idle' && <button className="btn mt-2" onClick={() => void check(true)}>Buscar actualización</button>}
      {state.phase === 'checking' && <p className="mt-2 animate-pulse text-sm">Comprobando…</p>}
      {state.phase === 'uptodate' && <p className="mt-2 text-sm text-good">Estás al día ({state.version}). <button className="underline" onClick={() => void check(true)}>Volver a comprobar</button></p>}
      {state.phase === 'available' && (
        <div className="mt-2">
          <p className="text-sm">Nueva versión <b>{state.manifest.version}</b></p>
          {state.verified && <p className="text-xs text-good">Firma verificada (ML-DSA-44)</p>}
          {!state.verified && isNative() && <p className="text-xs text-mute">Ahora mismo no se puede comprobar su firma, así que aún no se puede instalar. <button className="underline" onClick={() => void check(true)}>Volver a comprobar</button></p>}
          <div className="mt-2 flex gap-2">
            <button className="btn-primary" disabled={!isNative() || !state.verified} onClick={() => void install(state.manifest)}>Descargar</button>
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
