import { Suspense, useState } from 'react';
import { foldText } from '@/core/search';
import { IconBook, IconCandle, IconClock, IconCompass, IconD20, IconFlame, IconMap, IconSparkle, IconUsers, IconWhisper } from '@/ui/icons';
import { Modal } from '@/ui/kit';
import { ErrorBoundary } from '@/ui/ErrorBoundary';
import { ACTION_GROUPS, type ActionItem } from './registry';
import type { ActionCtx } from './types';

const ICONS = { IconBook, IconCandle, IconClock, IconCompass, IconD20, IconFlame, IconMap, IconSparkle, IconUsers, IconWhisper };

/** Hoja "Más acciones" de la partida: secciones, filtro y un modal por acción (carga perezosa). */
export function ActionsSheet({ ctx }: { ctx: ActionCtx }) {
  const [open, setOpen] = useState<ActionItem | null>(null);
  const [q, setQ] = useState('');
  const inner: ActionCtx = { ...ctx, close: () => { setOpen(null); ctx.close(); } };
  if (open) {
    return (
      <ErrorBoundary label={`acción ${open.id}`} compact>
        <Suspense fallback={null}><open.Screen ctx={inner} /></Suspense>
      </ErrorBoundary>
    );
  }
  const words = foldText(q).split(/\s+/).filter(Boolean);
  const groups = ACTION_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => words.every((w) => foldText(`${i.label} ${i.hint}`).includes(w))) })).filter((g) => g.items.length);
  return (
    <Modal title="Más acciones" onClose={ctx.close}>
      <input className="input mb-3" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar una acción" aria-label="Buscar una acción" />
      {ctx.project && !words.length && (
        <button className="card mb-2 flex w-full items-center gap-3 !border-world/50 text-left" onClick={ctx.project}>
          <span className="text-world"><IconMap size={20} /></span><span><span className="block text-[15px]">Proyectar</span><span className="text-xs text-mute">Pantalla grande para jugar en grupo</span></span>
        </button>
      )}
      {groups.map((g) => (
        <section key={g.title} className="mb-4">
          <h3 className="label">{g.title}</h3>
          {g.items.map((i) => {
            const Icon = ICONS[i.icon];
            return (
              <button key={i.id} className="card mb-2 flex w-full items-center gap-3 text-left" onClick={() => setOpen(i)}>
                <span className="text-world"><Icon size={20} /></span><span><span className="block text-[15px]">{i.label}</span><span className="text-xs text-mute">{i.hint}</span></span>
              </button>
            );
          })}
        </section>
      ))}
      {!groups.length && <p className="text-sm text-mute">Ninguna acción coincide.</p>}
    </Modal>
  );
}
