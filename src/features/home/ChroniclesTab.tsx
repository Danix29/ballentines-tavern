import { useEffect, useState } from 'react';
import { Suspense, lazy } from 'react';
import { branchTree } from '@/core/branches';
import { db, type CampaignRow, type HofRow, type JournalEntry } from '@/services/storage/db';
import type { Character } from '@/core/schemas/state';
import { useProfile } from '@/store/profile';
import { log } from '@/core/logger';
import { useToast } from '@/services/notify';
import { IconCompass, IconTrash } from '@/ui/icons';
import { Eyebrow } from '@/ui/kit';

const trend = (x: number, y: number) => `${x < -15 ? 'Compasivo' : x > 15 ? 'Pragmático' : 'Equilibrado'} · ${y < -15 ? 'Ordenado' : y > 15 ? 'Libre' : 'Flexible'}`;

const GalleryLazy = lazy(() => import('@/features/media/Gallery').then((m) => ({ default: m.Gallery })));

/** Archivo encuadernado: momentos memorables, títulos, estadísticas narrativas y campañas archivadas. */
export function ChroniclesTab() {
  const p = useProfile();
  const [chars, setChars] = useState<Character[]>([]);
  const [archived, setArchived] = useState<CampaignRow[]>([]);
  const [v, setV] = useState(0);
  const [hof, setHof] = useState<HofRow[]>([]);
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  const [allRows, setAllRows] = useState<CampaignRow[]>([]);
  useEffect(() => {
    void Promise.all([
      db.myCharacters.toArray().then(setChars),
      db.campaigns.filter((c) => !!c.archived).toArray().then(setArchived),
      db.hof.orderBy('id').toArray().then((r) => setHof(r.sort((a, b) => b.endedAt - a.endedAt))),
      db.journal.toArray().then((r) => setJournal(r.sort((a, b) => b.createdAt - a.createdAt).slice(0, 30))),
      db.campaigns.toArray().then(setAllRows),
    ]).catch((e: Error) => { log.error('db', e.message); useToast.getState().show('No se pudo leer el archivo de crónicas.'); });
  }, [v]);

  const n = Math.max(1, chars.length);
  const cx = Math.round(chars.reduce((a, c) => a + c.compass.x, 0) / n);
  const cy = Math.round(chars.reduce((a, c) => a + c.compass.y, 0) / n);
  const titles = [...new Set([...p.titles, ...chars.flatMap((c) => c.titles)])];

  return (
    <div className="page">
      <Eyebrow className="mt-2">Estadísticas narrativas</Eyebrow>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {[['Críticos', p.crits], ['Pifias', p.fumbles], ['Capítulos', p.chapters]].map(([l, val]) => (
          <div key={l} className="card !p-3"><p className="display text-3xl">{val}</p><p className="text-[10px] uppercase tracking-[0.16em] text-mute">{l}</p></div>
        ))}
      </div>
      <div className="card mt-3 flex items-center gap-3">
        <IconCompass size={28} className="text-world" />
        <div><p className="text-[11px] uppercase tracking-[0.16em] text-mute">Tendencia moral</p><p className="narr">{chars.length ? trend(cx, cy) : 'Sin personajes todavía'}</p></div>
      </div>

      <Eyebrow className="mt-8">Títulos y apodos</Eyebrow>
      {titles.length === 0 ? <p className="narr narr-i mt-3 text-mute">Aún no has desbloqueado títulos. Se ganan con actos clave de tus historias.</p> : <div className="mt-3 flex flex-wrap gap-2">{titles.map((t) => <span key={t} className="chip chip-on">{t}</span>)}</div>}

      <Eyebrow className="mt-8">Momentos memorables</Eyebrow>
      {p.moments.length === 0 && <p className="narr narr-i mt-3 text-mute">Marca citas y escenas con el marcador desde una partida; se guardarán aquí.</p>}
      {p.moments.map((m) => (
        <blockquote key={m.id} className="mt-3 border-l border-world/50 pl-4">
          <p className="narr narr-i">«{m.text}»</p>
          <footer className="mt-1 flex items-center justify-between text-[11px] uppercase tracking-[0.14em] text-mute">
            <span>{m.author} · {m.campaign}</span>
            <button className="-m-2 p-2" aria-label="Quitar momento" onClick={() => { p.removeMoment(m.id); useToast.getState().show('Momento quitado.', { label: 'Deshacer', run: () => useProfile.getState().restoreMoment(m) }); }}><IconTrash size={14} /></button>
          </footer>
        </blockquote>
      ))}

      <Eyebrow className="mt-8">Salón de la Fama</Eyebrow>
      {hof.length === 0 && <p className="narr narr-i mt-3 text-mute">Cuando finalices una campaña, su epílogo se guardará aquí.</p>}
      {hof.map((h) => (
        <article key={h.id} className="card mt-3">
          <p className="display text-2xl">{h.title}</p>
          <p className="text-[10px] uppercase tracking-[0.14em] text-mute">{h.chapters} capítulos · {h.characters.join(', ')} · {new Date(h.endedAt).toLocaleDateString('es-ES')}</p>
          <p className="narr narr-i mt-2 break-words">{h.epilogue}</p>
        </article>
      ))}

      <Eyebrow className="mt-8">Diarios de tus personajes</Eyebrow>
      {journal.length === 0 && <p className="narr narr-i mt-3 text-mute">El diario se escribe al cerrar cada capítulo.</p>}
      {journal.map((j) => <article key={j.id} className="mt-3 border-l border-line pl-4"><p className="text-[10px] uppercase tracking-[0.14em] text-mute">{j.characterName} · capítulo {j.chapter}</p><p className="narr narr-i break-words">{j.text}</p></article>)}

      <Eyebrow className="mt-8">Árbol de campañas</Eyebrow>
      {branchTree(allRows).filter((n) => n.children.length > 0).length === 0 && <p className="narr narr-i mt-3 text-mute">Las ramas «What If» que crees aparecerán colgando de su campaña original.</p>}
      {branchTree(allRows).filter((n) => n.children.length > 0).map((n) => (
        <div key={n.row.id} className="mt-3">
          <p className="display text-xl">{n.row.config.title}</p>
          {n.children.map((c) => <p key={c.row.id} className="ml-4 border-l border-line pl-3 text-sm text-mute">{c.row.config.title}</p>)}
        </div>
      ))}

      <Eyebrow className="mt-8">Galería</Eyebrow>
      <div className="mt-3"><Suspense fallback={null}><GalleryLazy /></Suspense></div>

      <Eyebrow className="mt-8">Campañas archivadas</Eyebrow>
      {archived.length === 0 && <p className="narr narr-i mt-3 text-mute">No hay campañas archivadas.</p>}
      {archived.map((c) => (
        <div key={c.id} className="card mt-3 flex items-center justify-between !py-3">
          <span className="display text-xl">{c.config.title}</span>
          <button className="chip" onClick={() => void db.campaigns.update(c.id, { archived: false }).then(() => setV((x) => x + 1))}>Restaurar</button>
        </div>
      ))}
    </div>
  );
}
