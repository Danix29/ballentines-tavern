import { useState } from 'react';
import type { StoryCartridge } from '@/core/schemas/story';
import { LICENSES, issueUrl, withLicense, type OpenLicense } from '@/core/stories/publish';
import { copyText } from '@/services/clipboard';
import { Modal } from '@/ui/kit';

/** Propone una historia al catálogo: abre GitHub con todo escrito y no envía nada por su cuenta. */
export function PublishModal({ cart, onClose }: { cart: StoryCartridge; onClose: () => void }) {
  const [license, setLicense] = useState<OpenLicense>(LICENSES[0]);
  const [mine, setMine] = useState(false);
  const ready = withLicense(cart, license);
  const { url, embedded } = issueUrl(ready);
  return (
    <Modal title="Publicar historia" onClose={onClose}>
      <p className="mb-3 text-sm">Se abrirá GitHub con la propuesta escrita. Necesitas una cuenta, y nada se envía hasta que pulses el botón de GitHub.</p>
      <p className="mb-3 text-sm text-mute">Será pública, con el nombre «{cart.credits.author}». Entrará en la biblioteca cuando se revise.</p>
      <p className="label">Licencia</p>
      <div className="mb-3 flex flex-wrap gap-2">{LICENSES.map((l) => <button key={l} className={`chip ${l === license ? 'chip-on' : ''}`} aria-pressed={l === license} onClick={() => setLicense(l)}>{l}</button>)}</div>
      <label className="mb-4 flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1" checked={mine} onChange={(e) => setMine(e.target.checked)} />La historia es mía o tengo permiso para compartirla.</label>
      {mine
        ? <a className="btn-primary block w-full text-center" href={url} target="_blank" rel="noopener noreferrer" onClick={() => { if (!embedded) void copyText(JSON.stringify(ready), 'Historia copiada: pégala en el hueco de GitHub.'); }}>Abrir en GitHub</a>
        : <button className="btn-primary w-full" disabled>Abrir en GitHub</button>}
      {!embedded && <p className="mt-2 text-xs text-mute">Es larga y no cabe en el enlace: se copiará para que la pegues en el hueco señalado.</p>}
    </Modal>
  );
}
