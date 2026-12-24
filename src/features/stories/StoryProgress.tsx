import { useState } from 'react';
import type { StoryCartridge, StoryRun } from '@/core/schemas/story';
import { branchMap, storyAchievements, storyProgress } from '@/core/stories/progress';
import { loadJson, saveJson } from '@/services/storage/prefs';
import { Modal } from '@/ui/kit';

type Reviews = Record<string, { stars: number; text: string }>;
const KEY = 'bt.reviews';

function Review({ id }: { id: string }) {
  const [r, setR] = useState(() => loadJson<Reviews>(KEY, {})[id] ?? { stars: 0, text: '' });
  const save = (next: typeof r) => { setR(next); saveJson(KEY, { ...loadJson<Reviews>(KEY, {}), [id]: next }); };
  return (
    <>
      <p className="label mt-4">Tu valoración</p>
      <div className="mb-2 flex gap-1" role="group" aria-label="Valoración">{[1, 2, 3, 4, 5].map((n) => <button key={n} className={`chip ${r.stars >= n ? 'chip-on' : ''}`} aria-label={`${n} de 5`} aria-pressed={r.stars === n} onClick={() => save({ ...r, stars: r.stars === n ? 0 : n })}>{n}</button>)}</div>
      <input className="input" value={r.text} maxLength={300} onChange={(e) => save({ ...r, text: e.target.value })} placeholder="Una reseña para ti y tu mesa" aria-label="Reseña" />
    </>
  );
}

/** Finales, logros, mapa de ramas y reseña de una historia. Todo se calcula de las partidas guardadas. */
export function StoryProgress({ cart, runs }: { cart: StoryCartridge; runs: StoryRun[] }) {
  const [map, setMap] = useState(false);
  const p = storyProgress(cart, runs);
  const total = Object.keys(cart.nodes).length;
  return (
    <section className="mb-4">
      <p className="label mt-4">Tu progreso</p>
      <p className="text-sm">{p.found.size} de {p.endings.length} finales · {p.visited.size} de {total} escenas</p>
      <div className="mt-2 flex flex-wrap gap-2">{storyAchievements(cart, runs).map((a) => <span key={a.id} className={`chip ${a.done ? 'chip-on' : 'opacity-60'}`} title={a.hint}>{a.name}{a.done ? '' : ` · ${a.hint}`}</span>)}</div>
      {p.visited.size > 0 && <button className="btn mt-3 w-full" onClick={() => setMap(true)}>Ver mapa de ramas</button>}
      <Review id={cart.id} />
      {map && (
        <Modal title="Mapa de ramas" onClose={() => setMap(false)}>
          {branchMap(cart, p.visited).map((row, i) => (
            <div key={i} className="mb-2 flex flex-wrap justify-center gap-1.5 border-b border-line pb-2">
              {row.map((n) => <span key={n.id} className={`max-w-[46%] truncate rounded-lg border px-2 py-1 text-[11px] ${n.seen ? (n.ending ? 'border-world bg-world/20' : 'border-world/50') : 'border-dashed border-line text-mute'}`}>{n.label}{n.ending ? ' · final' : ''}</span>)}
            </div>
          ))}
        </Modal>
      )}
    </section>
  );
}
