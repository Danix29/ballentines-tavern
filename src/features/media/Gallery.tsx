import { useEffect, useState } from 'react';
import { db, type ImageRow } from '@/services/storage/db';
import { IconPlus, IconTrash } from '@/ui/icons';
import { Modal } from '@/ui/kit';
import { compressImage } from './portrait';

const kindOf = (k: string) => (k.startsWith('portrait:') ? 'Retrato' : k.startsWith('scene:') ? 'Escena' : 'Subida');

/** Galería de retratos y escenas: lo generado bajo demanda y lo subido desde el dispositivo (comprimido). */
export function Gallery() {
  const [rows, setRows] = useState<ImageRow[]>([]);
  const [view, setView] = useState<ImageRow | null>(null);
  const [err, setErr] = useState('');
  const load = () => void db.images.orderBy('createdAt').reverse().toArray().then(setRows);
  useEffect(load, []);

  const upload = (file: File) => {
    const r = new FileReader();
    r.onload = () => {
      const [head, b64] = String(r.result).split(',');
      const mime = /data:(.*?);/.exec(head ?? '')?.[1] ?? 'image/jpeg';
      void compressImage(b64 ?? '', mime)
        .then((blob) => db.images.put({ key: `upload:${crypto.randomUUID()}`, blob, bytes: blob.length, createdAt: Date.now() }))
        .then(load)
        .catch((e: Error) => setErr(e.message));
    };
    r.readAsDataURL(file);
  };

  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        {rows.map((r) => (
          <button key={r.key} className="relative aspect-square overflow-hidden rounded-xl border border-line" onClick={() => setView(r)} aria-label={`Ver ${kindOf(r.key)}`}>
            <img src={r.blob} alt={kindOf(r.key)} className="h-full w-full object-cover" loading="lazy" decoding="async" />
            <span className="absolute bottom-0 left-0 right-0 bg-black/60 py-0.5 text-center text-[9px] uppercase tracking-[0.12em]">{kindOf(r.key)}</span>
          </button>
        ))}
        <label className="card flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 !p-2 text-mute">
          <IconPlus size={20} /><span className="text-[10px] uppercase tracking-[0.12em]">Subir imagen</span>
          <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) upload(f); }} />
        </label>
      </div>
      {rows.length === 0 && <p className="narr narr-i mt-3 text-mute">Aún no hay imágenes. Genera un retrato desde la ficha o sube una propia.</p>}
      {err && <p className="mt-2 text-xs text-danger">{err}</p>}
      {view && (
        <Modal title={kindOf(view.key)} onClose={() => setView(null)}>
          <img src={view.blob} alt={kindOf(view.key)} className="w-full rounded-2xl" />
          <button className="btn mt-3 flex w-full items-center justify-center gap-2 text-danger" onClick={() => { if (window.confirm('¿Eliminar esta imagen? No se puede deshacer.')) void db.images.delete(view.key).then(() => { setView(null); load(); }).catch((e: Error) => setErr(e.message)); }}><IconTrash size={16} />Eliminar</button>
        </Modal>
      )}
    </>
  );
}
