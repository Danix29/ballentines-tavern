export type CatalogState = 'ready' | 'loading' | 'failed' | 'untrusted';

/** Estado visible del Catálogo oficial cuando todavía no hay ninguna copia guardada. */
export function CatalogStatus({ state, onRetry }: { state: CatalogState; onRetry: () => void }) {
  if (state === 'ready') return null;
  if (state === 'loading') return <p className="mb-3 animate-pulse text-center text-xs text-mute" role="status">Cargando el Catálogo oficial…</p>;
  return (
    <div className="card mb-3 flex items-center gap-3 !p-3" role="alert">
      <p className="min-w-0 flex-1 text-xs text-mute">{state === 'untrusted' ? 'La firma del Catálogo oficial no es válida, así que no se ha usado. Se muestra la última copia verificada, si la hay.' : 'No se pudo cargar el Catálogo oficial. Las historias incluidas y descargadas siguen disponibles.'}</p>
      <button type="button" className="btn-primary shrink-0 !py-2 text-xs" onClick={onRetry}>Reintentar</button>
    </div>
  );
}
