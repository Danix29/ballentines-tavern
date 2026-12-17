import { useEffect, useRef, type ReactNode } from 'react';
import { IconEdit } from '@/ui/icons';

/** Tarjeta de un paso: abierta muestra su contenido; completada queda resumida y se puede reabrir. */
export function StepCard({ step, title, open, summary, onOpen, children }: { step: number; title: string; open: boolean; summary?: string; onOpen: () => void; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (open && !(first.current && step === 1)) box.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    first.current = false;
  }, [open, step]);

  return (
    <section ref={box} className={`card mb-3 ${open ? '!border-world/50' : ''}`}>
      <button type="button" className="flex w-full items-center gap-3 text-left" aria-expanded={open} onClick={onOpen}>
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line text-xs tabular-nums">{step}</span>
        <span className="min-w-0 flex-1">
          <span className="display block text-xl leading-tight">{title}</span>
          {!open && summary && <span className="block truncate text-xs text-mute">{summary}</span>}
        </span>
        {!open && <IconEdit size={15} className="shrink-0 text-mute" />}
      </button>
      {open && <div className="mt-4">{children}</div>}
    </section>
  );
}
