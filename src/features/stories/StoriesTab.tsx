import { useCallback, useEffect, useState } from 'react';
import type { StoryCatalogEntry, StoryRow } from '@/core/schemas/story';
import { db } from '@/services/storage/db';
import { WorldArt } from '@/ui/art/worlds';
import { Modal } from '@/ui/kit';
import { CreditsCard } from './CreditsCard';
import { ImportModal } from './ImportModal';
import { StoryDetail } from './StoryDetail';
import { deleteStory, downloadEntry, ensureBundled, loadLocalCatalog, refreshCatalog } from './library';

const SOURCE_LABEL = { bundled: 'Integrada', imported: 'Importada', catalog: 'Descargada' } as const;

function Card({ title, summary, settingId, tag, onOpen }: { title: string; summary: string; settingId: string; tag: string; onOpen: () => void }) {
  return (
    <button className="card mb-3 flex w-full gap-3 !p-3 text-left" onClick={onOpen}>
      <WorldArt settingId={settingId} className="h-24 w-[72px] shrink-0 rounded-xl" />
      <span className="min-w-0">
        <span className="display block text-xl leading-tight">{title}</span>
        <span className="line-clamp-2 text-xs text-mute">{summary}</span>
        <span className="mt-1 block text-[10px] uppercase tracking-[0.14em] text-world">{tag}</span>
      </span>
    </button>
  );
}

/** Pestaña Historias: mis historias (offline) y biblioteca descargable. */
export function StoriesTab({ onPlay, onAI }: { onPlay: (runId: string) => void; onAI: () => void }) {
  const [mode, setMode] = useState<'mine' | 'library'>('mine');
  const [rows, setRows] = useState<StoryRow[]>([]);
  const [catalog, setCatalog] = useState<StoryCatalogEntry[]>([]);
  const [open, setOpen] = useState<StoryRow>();
  const [entry, setEntry] = useState<StoryCatalogEntry>();
  const [importing, setImporting] = useState(false);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const reload = useCallback(() => db.stories.orderBy('downloadedAt').toArray().then(setRows), []);

  useEffect(() => {
    void ensureBundled().catch((e: Error) => setMsg(`No se pudieron preparar las historias base: ${e.message}`)).finally(() => void reload());
    void loadLocalCatalog().then(setCatalog).catch(() => undefined);
  }, [reload]);

  const update = async () => {
    setBusy(true);
    try {
      const r = await refreshCatalog();
      setCatalog(r.entries);
      setMsg(r.remote ? 'Biblioteca actualizada.' : 'Sin conexión con la biblioteca: se muestra la incluida en la app.');
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const download = (e: StoryCatalogEntry) => {
    setBusy(true);
    void downloadEntry(e)
      .then(reload)
      .then(() => { setEntry(undefined); setMsg(`"${e.title}" ya está en Mis historias.`); })
      .catch((err: Error) => setMsg(err.message))
      .finally(() => setBusy(false));
  };
  const remove = (row: StoryRow) => void deleteStory(row).then(reload).then(() => setOpen(undefined)).catch((e: Error) => setMsg(e.message));
  const have = new Set(rows.map((r) => r.id));

  return (
    <div className="mx-auto max-w-md">
      <div className="mb-4 grid grid-cols-2 rounded-full border border-line p-1" role="tablist">
        {(['mine', 'library'] as const).map((m) => (
          <button key={m} role="tab" aria-selected={mode === m} className={`rounded-full py-2 text-[11px] font-medium uppercase tracking-[0.14em] ${mode === m ? 'bg-[#18181b] text-fg' : 'text-mute'}`} onClick={() => setMode(m)}>
            {m === 'mine' ? 'Mis historias (offline)' : 'Biblioteca'}
          </button>
        ))}
      </div>
      {msg && <p className="mb-3 text-center text-xs text-mute">{msg}</p>}
      {mode === 'mine' ? (
        <>
          {rows.map((r) => <Card key={r.id} title={r.cartridge.title} summary={r.cartridge.summary} settingId={r.cartridge.settingId} tag={SOURCE_LABEL[r.source]} onOpen={() => setOpen(r)} />)}
          <button className="btn w-full" onClick={() => setImporting(true)}>Importar historia</button>
        </>
      ) : (
        <>
          <button className="btn mb-3 w-full" disabled={busy} onClick={() => void update()}>{busy ? 'Un momento…' : 'Actualizar biblioteca'}</button>
          {catalog.map((e) => (
            <Card key={e.id} title={e.title} summary={e.summary} settingId={e.settingId} tag={have.has(e.id) ? 'Disponible sin conexión' : e.externalOnly ? 'En la web del autor' : 'Descargar'} onOpen={() => { const row = rows.find((r) => r.id === e.id); if (row) setOpen(row); else setEntry(e); }} />
          ))}
        </>
      )}
      {open && <StoryDetail cart={open.cartridge} onClose={() => setOpen(undefined)} onPlay={onPlay} onAI={onAI} onDelete={open.source === 'bundled' ? undefined : () => remove(open)} />}
      {entry && (
        <Modal title={entry.title} onClose={() => setEntry(undefined)}>
          <p className="narr mb-3">{entry.summary}</p>
          <CreditsCard credits={entry.credits} />
          {!entry.externalOnly && entry.cartridgeUrl && <button className="btn-primary mt-4 w-full" disabled={busy} onClick={() => download(entry)}>{busy ? 'Descargando…' : 'Descargar para jugar sin conexión'}</button>}
          {entry.externalOnly && <p className="mt-3 text-xs text-mute">Esta historia no se descarga desde la app: visita la web de su autor con los enlaces de arriba.</p>}
          {msg && <p className="mt-2 text-xs text-danger">{msg}</p>}
        </Modal>
      )}
      {importing && <ImportModal onClose={() => setImporting(false)} onSaved={() => void reload()} />}
    </div>
  );
}
