import { useState } from 'react';
import { SafeHttpsUrl } from '@/core/schemas/story';
import { useSettings } from '@/store/settings';
import { useToast } from '@/services/notify';
import { Modal } from '@/ui/kit';
import type { OfficialState } from './library';
import { OFFICIAL_SOURCE, UNSIGNED_LABEL, VERIFIED_LABEL, isOfficial, userSources } from './sources';

const MAX_SOURCES = 10;
const OFFICIAL_LABEL: Record<OfficialState, string> = { verificada: VERIFIED_LABEL, rechazada: 'Firma no válida: no se usa lo recibido', 'sin-datos': 'Activa · firma aún sin comprobar' };

/** Catálogos comunitarios adicionales (solo https://). */
export function SourcesModal({ official, onClose, onRefresh, busy, status }: { official: OfficialState; onClose: () => void; onRefresh: () => void; busy: boolean; status: string }) {
  const custom = useSettings((s) => s.customCatalogUrls);
  const officialOff = useSettings((s) => s.officialCatalogOff) ?? false;
  const urls = userSources(custom);
  const set = useSettings((s) => s.set);
  const [url, setUrl] = useState('');
  const [msg, setMsg] = useState('');
  const add = () => {
    const clean = url.trim();
    if (!SafeHttpsUrl.safeParse(clean).success) return setMsg('Escribe una dirección completa que empiece por https://');
    if (isOfficial(clean)) {
      set({ officialCatalogOff: false, customCatalogUrls: urls });
      setUrl('');
      return setMsg('Esa es la fuente oficial: queda activada.');
    }
    if (urls.includes(new URL(clean).href)) return setMsg('Esa fuente ya está añadida.');
    if (urls.length >= MAX_SOURCES) return setMsg(`Máximo ${MAX_SOURCES} fuentes.`);
    set({ customCatalogUrls: [...urls, clean] });
    setUrl('');
    setMsg('Fuente añadida.');
  };
  return (
    <Modal title="Fuentes" onClose={onClose}>
      <p className="mb-3 text-sm text-mute">Direcciones de otros catálogos (catalog.json). Añade solo fuentes de confianza: sus historias se validan, pero su contenido no lo revisa la app.</p>
      <div className="mb-3 flex items-center gap-2 rounded-2xl border border-line p-3">
        <span className="min-w-0 flex-1">
          <span className="block text-sm">{OFFICIAL_SOURCE.name}</span>
          <span className={`block text-xs ${officialOff || official === 'sin-datos' ? 'text-mute' : official === 'verificada' ? 'text-good' : 'text-danger'}`}>{officialOff ? 'Desactivada' : OFFICIAL_LABEL[official]}</span>
        </span>
        <button className="chip shrink-0" aria-pressed={!officialOff} onClick={() => set({ officialCatalogOff: !officialOff, customCatalogUrls: urls })}>{officialOff ? 'Activar' : 'Desactivar'}</button>
      </div>
      {urls.map((u) => (
        <div key={u} className="mb-2 flex items-center gap-2">
          <span className="min-w-0 flex-1 break-all text-xs">{u}<span className="block text-mute">{UNSIGNED_LABEL}</span></span>
          <button className="chip shrink-0" onClick={() => { set({ customCatalogUrls: urls.filter((x) => x !== u) }); useToast.getState().show('Fuente quitada.', { label: 'Deshacer', run: () => set({ customCatalogUrls: urls }) }); }}>Quitar</button>
        </div>
      ))}
      <input className="input mb-2" type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…/catalog.json" aria-label="Dirección del catálogo" autoCapitalize="none" autoCorrect="off" enterKeyHint="done" onKeyDown={(e) => e.key === 'Enter' && url.trim() && add()} />
      <button className="btn-primary w-full" disabled={!url.trim()} onClick={add}>Añadir fuente</button>
      {msg && <p className="mt-2 text-xs text-mute">{msg}</p>}
      <button className="btn mt-3 w-full" disabled={busy} onClick={onRefresh}>{busy ? 'Un momento…' : 'Actualizar ahora'}</button>
      {status && <p className="mt-2 text-xs text-mute">{status}</p>}
    </Modal>
  );
}
