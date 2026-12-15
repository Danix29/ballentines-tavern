import { useEffect, useState } from 'react';
import { db, type CampaignRow } from '@/services/storage/db';
import type { Character } from '@/core/schemas/state';
import { useProfile } from '@/store/profile';
import { IconCompass, IconTrash } from '@/ui/icons';
import { Eyebrow } from '@/ui/kit';

const trend = (x: number, y: number) => `${x < -15 ? 'Compasivo' : x > 15 ? 'Pragmático' : 'Equilibrado'} · ${y < -15 ? 'Ordenado' : y > 15 ? 'Libre' : 'Flexible'}`;

/** Archivo encuadernado: momentos memorables, títulos, estadísticas narrativas y campañas archivadas. */
export function ChroniclesTab() {
  const p = useProfile();
  const [chars, setChars] = useState<Character[]>([]);
  const [archived, setArchived] = useState<CampaignRow[]>([]);
  const [v, setV] = useState(0);
  useEffect(() => {
    void db.myCharacters.toArray().then(setChars);
    void db.campaigns.filter((c) => !!c.archived).toArray().then(setArchived);
  }, [v]);

  const n = Math.max(1, chars.length);
  const cx = Math.round(chars.reduce((a, c) => a + c.compass.x, 0) / n);
  const cy = Math.round(chars.reduce((a, c) => a + c.compass.y, 0) / n);
  const titles = [...new Set([...p.titles, ...chars.flatMap((c) => c.titles)])];

  return (
    <div className="mx-auto max-w-md">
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
            <button aria-label="Quitar momento" onClick={() => p.removeMoment(m.id)}><IconTrash size={14} /></button>
          </footer>
        </blockquote>
      ))}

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
