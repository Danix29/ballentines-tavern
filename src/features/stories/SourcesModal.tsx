import { useState } from 'react';
import { SafeHttpsUrl } from '@/core/schemas/story';
import { useSettings } from '@/store/settings';
import { Modal } from '@/ui/kit';

const MAX_SOURCES = 10;

/** Catálogos comunitarios adicionales (solo https://). */
export function SourcesModal({ onClose }: { onClose: () => void }) {
  const urls = useSettings((s) => s.customCatalogUrls) ?? [];
  const set = useSettings((s) => s.set);
  const [url, setUrl] = useState('');
  const [msg, setMsg] = useState('');
  const add = () => {
    const clean = url.trim();
    if (!SafeHttpsUrl.safeParse(clean).success) return setMsg('Escribe una dirección completa que empiece por https://');
    if (urls.includes(clean)) return setMsg('Esa fuente ya está añadida.');
    if (urls.length >= MAX_SOURCES) return setMsg(`Máximo ${MAX_SOURCES} fuentes.`);
    set({ customCatalogUrls: [...urls, clean] });
    setUrl('');
    setMsg('Fuente añadida.');
  };
  return (
    <Modal title="Fuentes" onClose={onClose}>
      <p className="mb-3 text-sm text-mute">Direcciones de otros catálogos (catalog.json). Añade solo fuentes de confianza: sus historias se validan, pero su contenido no lo revisa la app.</p>
      {urls.map((u) => (
        <div key={u} className="mb-2 flex items-center gap-2">
          <span className="min-w-0 flex-1 break-all text-xs">{u}</span>
          <button className="chip shrink-0" onClick={() => set({ customCatalogUrls: urls.filter((x) => x !== u) })}>Quitar</button>
        </div>
      ))}
      <input className="input mb-2" type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…/catalog.json" aria-label="Dirección del catálogo" />
      <button className="btn-primary w-full" disabled={!url.trim()} onClick={add}>Añadir fuente</button>
      {msg && <p className="mt-2 text-xs text-mute">{msg}</p>}
    </Modal>
  );
}
