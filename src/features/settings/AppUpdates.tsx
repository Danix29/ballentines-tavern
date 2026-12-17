import { OtaPanel } from '@/features/ota/OtaPanel';
import { isNative } from '@/features/ota/updater';
import { isIosSafari, promptInstall, usePwa } from '@/services/pwa';

/** En el APK: actualizaciones. En web/PWA: instalación y versión en uso. */
export function AppUpdates({ bare }: { bare?: boolean }) {
  if (isNative()) return <OtaPanel bare={bare} />;
  return <WebApp bare={bare} />;
}

function WebApp({ bare }: { bare?: boolean }) {
  const { prompt, installed, updateReady } = usePwa();
  const ios = typeof navigator !== 'undefined' && isIosSafari();
  return (
    <div className={bare ? '' : 'card'}>
      {!bare && <h3 className="mb-1 font-semibold">Instalación</h3>}
      <p className="mb-2 text-xs text-mute">Versión actual {__APP_VERSION__}</p>
      {updateReady && <button className="btn-primary mb-2 w-full" onClick={updateReady}>Actualizar ahora</button>}
      {installed ? (
        <p className="text-sm text-good">Instalada en este dispositivo.</p>
      ) : prompt ? (
        <button className="btn-primary w-full" onClick={() => void promptInstall()}>Instalar app</button>
      ) : ios ? (
        <p className="text-sm">En Safari, toca <b>Compartir</b> y después <b>Añadir a pantalla de inicio</b>.</p>
      ) : (
        <p className="text-sm text-mute">Para instalarla, usa la opción de instalar del navegador (en Safari de Mac: Archivo, Añadir al Dock).</p>
      )}
    </div>
  );
}
