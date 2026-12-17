import { useId, useState, type ReactNode } from 'react';
import { IconDown, IconUp } from './icons';

/** Panel plegable: el contenido se monta al abrir por primera vez y después solo se oculta (no pierde estado ni descargas). */
export function Disclosure({ title, summary, defaultOpen = false, children }: { title: string; summary?: string; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  const [mounted, setMounted] = useState(defaultOpen);
  const id = useId();
  return (
    <section className="card !p-0">
      <button type="button" className="flex w-full items-center justify-between gap-3 p-4 text-left" aria-expanded={open} aria-controls={id} onClick={() => { setOpen(!open); setMounted(true); }}>
        <span className="min-w-0">
          <span className="block font-semibold">{title}</span>
          {summary && <span className="block truncate text-xs text-mute">{summary}</span>}
        </span>
        <span className="shrink-0 text-mute">{open ? <IconUp size={16} /> : <IconDown size={16} />}</span>
      </button>
      <div id={id} hidden={!open} className="px-4 pb-4">{mounted && children}</div>
    </section>
  );
}
