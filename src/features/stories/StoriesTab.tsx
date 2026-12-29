import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { StoryCatalog, StoryCatalogEntry, StoryRow } from '@/core/schemas/story';
import { SETTINGS } from '@/core/templates';
import { db } from '@/services/storage/db';
import { useSettings } from '@/store/settings';
import { WorldArt } from '@/ui/art/worlds';
import { Modal } from '@/ui/kit';
import { CreditsCard } from './CreditsCard';
import { ImportModal } from './ImportModal';
import { usePwa } from '@/services/pwa';
import { PacksSection } from './PacksSection';
import { SourcesModal } from './SourcesModal';
import { StoryDetail } from './StoryDetail';
import { NO_FILTERS, filterStories, paginate, type Filters, type StatusFilter, type StoryMeta } from './filter';
import { WorkshopSection } from './WorkshopSection';
import { deleteStory, downloadEntry, ensureBundled, hasCachedSource, offlineCatalog, refreshCatalog, type OfficialState } from './library';
import { CatalogStatus, type CatalogState } from './CatalogStatus';
import { OFFICIAL_SOURCE, ORIGIN_LABEL, activeSources } from './sources';

const SOURCE_LABEL = { bundled: 'Integrada', imported: 'Importada', catalog: 'Descargada' } as const;
const STATUS: [StatusFilter, string][] = [['todas', 'Todas'], ['descargadas', 'Descargadas'], ['pendientes', 'Por descargar']];

function Card({ item, tag, onOpen }: { item: StoryMeta; tag: string; onOpen: () => void }) {
  return (
    <button className="card flex w-full gap-3 !p-3 text-left" onClick={onOpen}>
      <WorldArt settingId={item.settingId} className="h-24 w-[72px] shrink-0 rounded-xl" />
      <span className="min-w-0">
        <span className="display block text-xl leading-tight">{item.title}</span>
        <span className="line-clamp-2 text-xs text-mute">{item.summary}</span>
        <span className="mt-1 block text-[10px] uppercase tracking-[0.14em] text-world">{tag}</span>
      </span>
    </button>
  );
}

/** Pestaña Historias: mis historias (offline) y biblioteca descargable, con búsqueda, packs y fuentes. */
export function StoriesTab({ onPlay, onAI }: { onPlay: (runId: string) => void; onAI: () => void }) {
  const [mode, setMode] = useState<'mine' | 'library'>('library');
  const [status, setStatus] = useState<CatalogState>('ready');
  const [official, setOfficial] = useState<OfficialState>('sin-datos');
  const [rows, setRows] = useState<StoryRow[]>([]);
  const [catalog, setCatalog] = useState<StoryCatalog>({ entries: [], packs: [] });
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [pages, setPages] = useState(1);
  const [open, setOpen] = useState<StoryRow>();
  const [entry, setEntry] = useState<StoryCatalogEntry>();
  const [modal, setModal] = useState<'import' | 'sources' | null>(null);
  const [msg, setMsg] = useState('');
  const openedFile = usePwa((s) => s.openedFile);
  const [busy, setBusy] = useState(false);
  const sources = useSettings((s) => s.customCatalogUrls);
  const officialOff = useSettings((s) => s.officialCatalogOff);
  const latest = useRef(0);
  const reload = useCallback(() => void db.stories.orderBy('downloadedAt').toArray().then(setRows), []);

  /** `announce` solo en la actualización manual: al entrar se consulta en silencio y sin bloquear. */
  const update = useCallback(async (announce: boolean) => {
    const turn = ++latest.current;
    if (announce) setBusy(true);
    try {
      const { customCatalogUrls, officialCatalogOff } = useSettings.getState();
      const urls = activeSources(customCatalogUrls, officialCatalogOff);
      if (urls.includes(OFFICIAL_SOURCE.url) && !(await hasCachedSource(OFFICIAL_SOURCE.url)) && turn === latest.current) setStatus('loading');
      const r = await refreshCatalog(urls);
      if (turn !== latest.current) return;
      setCatalog(r);
      setOfficial(r.official);
      setStatus(r.official === 'rechazada' ? 'untrusted' : r.missing.includes(OFFICIAL_SOURCE.url) ? 'failed' : 'ready');
      const failed = r.failedSources ? ` No respondieron ${r.failedSources} fuentes.` : '';
      if (announce) setMsg(`${r.remote ? 'Biblioteca actualizada.' : 'Sin conexión: se muestra lo que ya tienes guardado.'}${failed}`);
    } catch (e) {
      if (announce) setMsg((e as Error).message);
    } finally {
      if (announce) setBusy(false);
    }
  }, []);

  useEffect(() => {
    void ensureBundled().catch((e: Error) => setMsg(`No se pudieron preparar las historias base: ${e.message}`)).finally(reload);
  }, [reload]);
  useEffect(() => {
    let alive = true;
    const turns = latest;
    const urls = activeSources(sources, officialOff);
    setStatus('ready');
    // Primero lo guardado (instantáneo y sin red) y después, si hay fuentes, la consulta en segundo plano.
    void offlineCatalog(urls)
      .then((c) => { if (alive) setCatalog(c); })
      .catch(() => undefined)
      .finally(() => { if (alive && urls.length) void update(false); });
    return () => {
      alive = false;
      turns.current++; // descarta la consulta en vuelo
    };
  }, [sources, officialOff, update]);

  // Al recuperar la red se vuelve a intentar sin que el usuario haga nada.
  useEffect(() => {
    const retry = () => void update(false);
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [update]);

  const have = useMemo(() => new Set(rows.map((r) => r.id)), [rows]);
  const tagsOf = useMemo(() => new Map(catalog.entries.map((e) => [e.id, e.tags ?? []])), [catalog]);
  const mine = useMemo(() => rows.map((r) => ({ id: r.id, title: r.cartridge.title, summary: r.cartridge.summary, settingId: r.cartridge.settingId, author: r.cartridge.credits.author, tags: r.cartridge.tags ?? tagsOf.get(r.id) ?? [], row: r })), [rows, tagsOf]);
  const library = useMemo(() => catalog.entries.map((e) => ({ id: e.id, title: e.title, summary: e.summary, settingId: e.settingId, author: e.credits.author, tags: e.tags ?? [], entry: e })), [catalog]);
  const filteredMine = useMemo(() => filterStories(mine, { ...filters, status: 'todas' }, have), [mine, filters, have]);
  const filteredLibrary = useMemo(() => filterStories(library, filters, have), [library, filters, have]);
  const shownMine = paginate(filteredMine, pages);
  const shownLibrary = paginate(filteredLibrary, pages);
  const total = mode === 'mine' ? filteredMine.length : filteredLibrary.length;

  const filter = (patch: Partial<Filters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPages(1);
  };
  const download = (e: StoryCatalogEntry) => {
    setBusy(true);
    void downloadEntry(e)
      .then(() => { reload(); setEntry(undefined); setMsg(`"${e.title}" ya está en Mis historias.`); })
      .catch((err: Error) => setMsg(err.message))
      .finally(() => setBusy(false));
  };
  const remove = (row: StoryRow) => void deleteStory(row).then(() => { reload(); setOpen(undefined); }).catch((e: Error) => setMsg(e.message));

  return (
    <div className="page">
      <div className="mb-3 flex gap-2">
        <button className="btn flex-1" disabled={busy} onClick={() => void update(true)}>{busy ? 'Un momento…' : 'Actualizar biblioteca'}</button>
        <button className="btn-primary" onClick={() => setModal('sources')}>Fuentes</button>
      </div>
      <CatalogStatus state={status} onRetry={() => void update(true)} />
      <PacksSection packs={catalog.packs} entries={catalog.entries} have={have} onChange={reload} />
      <div className="mb-3 grid grid-cols-2 rounded-2xl border border-line p-1" role="tablist">
        {(['mine', 'library'] as const).map((m) => (
          <button key={m} role="tab" aria-selected={mode === m} className={`rounded-xl py-2 text-[11px] font-medium uppercase tracking-[0.14em] ${mode === m ? 'seg-on text-fg' : 'text-mute'}`} onClick={() => { setMode(m); setPages(1); }}>
            {m === 'mine' ? 'Mis historias (offline)' : 'Biblioteca'}
          </button>
        ))}
      </div>
      <input className="input mb-2" type="search" value={filters.query} onChange={(e) => filter({ query: e.target.value })} placeholder="Buscar por título, autor o etiqueta" aria-label="Buscar historias" />
      <div className="no-scrollbar -mx-4 mb-2 flex gap-2 overflow-x-auto px-4">
        <button className={`chip shrink-0 ${filters.settingId === '' ? 'chip-on' : ''}`} onClick={() => filter({ settingId: '' })}>Todos los mundos</button>
        {SETTINGS.map((s) => <button key={s.id} className={`chip shrink-0 ${filters.settingId === s.id ? 'chip-on' : ''}`} onClick={() => filter({ settingId: s.id })}>{s.name}</button>)}
      </div>
      {mode === 'library' && (
        <div className="mb-3 flex gap-2">
          {STATUS.map(([id, label]) => <button key={id} className={`chip flex-1 py-2 text-center ${filters.status === id ? 'chip-on' : ''}`} onClick={() => filter({ status: id })}>{label}</button>)}
        </div>
      )}
      {msg && <p className="mb-3 text-center text-xs text-mute">{msg}</p>}

      {mode === 'mine' ? (
        <div className="cards-grid mb-3">{shownMine.visible.map((i) => <Card key={i.id} item={i} tag={SOURCE_LABEL[i.row.source]} onOpen={() => setOpen(i.row)} />)}</div>
      ) : (
        <div className="cards-grid mb-3">
          {shownLibrary.visible.map((i) => (
            <Card key={i.id} item={i} tag={have.has(i.id) ? 'Disponible sin conexión' : i.entry.externalOnly ? 'En la web del autor' : 'Descargar'} onOpen={() => { const row = rows.find((r) => r.id === i.id); if (row) setOpen(row); else setEntry(i.entry); }} />
          ))}
        </div>
      )}
      {total === 0 && <p className="mb-3 text-center text-sm text-mute">Ninguna historia coincide con la búsqueda.</p>}
      {(mode === 'mine' ? shownMine.hasMore : shownLibrary.hasMore) && <button className="btn mb-3 w-full" onClick={() => setPages((p) => p + 1)}>Mostrar más ({total - pages * 20} restantes)</button>}
      {mode === 'mine' && <WorkshopSection onSaved={reload} />}
      {mode === 'mine' && <button className="btn w-full" onClick={() => setModal('import')}>Importar historia</button>}

      {open && <StoryDetail cart={open.cartridge} onClose={() => setOpen(undefined)} onPlay={onPlay} onAI={onAI} onDelete={open.source === 'bundled' ? undefined : () => remove(open)} />}
      {entry && (
        <Modal title={entry.title} onClose={() => setEntry(undefined)}>
          <p className="narr mb-3">{entry.summary}</p>
          {entry.origin && <p className={`mb-3 text-xs ${entry.origin === 'oficial' ? 'text-good' : 'text-mute'}`}>{ORIGIN_LABEL[entry.origin]}</p>}
          <CreditsCard credits={entry.credits} />
          {!entry.externalOnly && entry.cartridgeUrl && <button className="btn-primary mt-4 w-full" disabled={busy} onClick={() => download(entry)}>{busy ? 'Descargando…' : 'Descargar para jugar sin conexión'}</button>}
          {entry.externalOnly && <p className="mt-3 text-xs text-mute">Esta historia no se descarga desde la app: visita la web de su autor con los enlaces de arriba.</p>}
          {msg && <p className="mt-2 text-xs text-danger">{msg}</p>}
        </Modal>
      )}
      {openedFile !== null && <ImportModal initial={openedFile} onClose={() => usePwa.setState({ openedFile: null })} onSaved={reload} />}
      {modal === 'import' && <ImportModal onClose={() => setModal(null)} onSaved={reload} />}
      {modal === 'sources' && <SourcesModal official={official} busy={busy} status={msg} onRefresh={() => void update(true)} onClose={() => setModal(null)} />}
    </div>
  );
}
