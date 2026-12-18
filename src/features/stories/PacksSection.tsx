import { useEffect, useRef, useState } from 'react';
import type { StoryCatalogEntry, StoryPack } from '@/core/schemas/story';
import { downloadPack, type PackProgress } from './library';

/** Packs offline: una descarga a la vez, cancelable y con progreso X/N. */
export function PacksSection({ packs, entries, have, onChange }: { packs: StoryPack[]; entries: StoryCatalogEntry[]; have: ReadonlySet<string>; onChange: () => void }) {
  const [active, setActive] = useState<{ id: string; progress: PackProgress }>();
  const [result, setResult] = useState<{ id: string; text: string }>();
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  const start = async (pack: StoryPack) => {
    if (controller.current) return;
    const own = new AbortController();
    controller.current = own;
    setResult(undefined);
    try {
      const p = await downloadPack(pack, entries, { signal: own.signal, onProgress: (progress) => setActive({ id: pack.id, progress }) });
      setResult({ id: pack.id, text: own.signal.aborted ? `Cancelado: ${p.saved} descargadas.` : `${p.saved} descargadas${p.failed ? `, ${p.failed} con error` : ''}.` });
    } catch (e) {
      setResult({ id: pack.id, text: (e as Error).message });
    } finally {
      controller.current = null;
      setActive(undefined);
      onChange();
    }
  };

  const shown = packs.filter((p) => p.storyIds.length > 1); // un pack de una sola historia no aporta nada
  if (shown.length === 0) return null;
  return (
    <section className="mb-4">
      <p className="label">Packs offline</p>
      <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 desk:grid-cols-3">
        {shown.map((pack) => {
          const owned = pack.storyIds.filter((id) => have.has(id)).length;
          const running = active?.id === pack.id ? active.progress : undefined;
          return (
            <div key={pack.id} className="card w-56 shrink-0 !p-3 md:w-auto">
              <p className="display truncate text-lg leading-tight">{pack.title}</p>
              <p className="mb-2 text-xs text-mute">{pack.storyIds.length} historias · {owned} offline</p>
              {running ? (
                <>
                  <progress className="h-1.5 w-full" max={running.total} value={running.done} />
                  <div className="mt-1 flex items-center justify-between">
                    <span className="text-xs tabular-nums">{running.done}/{running.total}</span>
                    <button className="chip" onClick={() => controller.current?.abort()}>Cancelar</button>
                  </div>
                </>
              ) : (
                <button className="btn w-full !py-2 text-xs" disabled={!!active || owned === pack.storyIds.length} onClick={() => void start(pack)}>{owned === pack.storyIds.length ? 'Completo' : 'Descargar pack'}</button>
              )}
              {result?.id === pack.id && <p className="mt-1 text-[11px] text-mute">{result.text}</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
