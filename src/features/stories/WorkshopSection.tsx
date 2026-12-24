import { Suspense, lazy, useState } from 'react';
import type { StoryCartridge } from '@/core/schemas/story';
import { newStory } from '@/core/stories/edit';
import { useSettings } from '@/store/settings';
import { loadDrafts, removeDraft, saveDraft } from './drafts';

const StoryEditor = lazy(() => import('./StoryEditor').then((m) => ({ default: m.StoryEditor })));

/** Taller: crear historias propias y retomar borradores. */
export function WorkshopSection({ onSaved }: { onSaved: () => void }) {
  const nickname = useSettings((s) => s.nickname);
  const [drafts, setDrafts] = useState(loadDrafts);
  const [edit, setEdit] = useState<StoryCartridge>();
  const create = () => { const c = newStory('Historia nueva', 'taberna-medieval', nickname, crypto.randomUUID()); saveDraft(c); setEdit(c); };
  return (
    <section className="mb-3">
      <button className="btn-primary mb-2 w-full" onClick={create}>Crear una historia</button>
      {drafts.map((d) => (
        <div key={d.id} className="card mb-2 flex items-center gap-2 !p-3">
          <button className="min-w-0 flex-1 truncate text-left text-sm" onClick={() => setEdit(d)}>{d.title} <span className="text-mute">· borrador</span></button>
          <button className="chip" onClick={() => { if (window.confirm(`¿Borrar el borrador «${d.title}»?`)) { removeDraft(d.id); setDrafts(loadDrafts()); } }}>Borrar</button>
        </div>
      ))}
      {edit && <Suspense fallback={null}><StoryEditor initial={edit} onSaved={onSaved} onClose={() => { setEdit(undefined); setDrafts(loadDrafts()); }} /></Suspense>}
    </section>
  );
}
