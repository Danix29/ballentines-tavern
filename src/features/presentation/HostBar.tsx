import type { ControlState, HostCommand } from '@/core/hostControl';

/** Control de mesa del móvil del anfitrión: solo se monta con un token de anfitrión. */
export function HostBar({ control, onCommand }: { control?: ControlState; onCommand: (c: HostCommand) => void }) {
  return (
    <section className="card mb-4" aria-label="Control de mesa">
      <p className="label mb-2">Control de mesa{control ? ` · ${control.ready} de ${control.total} han respondido` : ''}</p>
      <div className="flex flex-wrap gap-2">
        <button className="chip chip-on" disabled={!control || control.ready === 0 || control.busy} onClick={() => onCommand('resolve')}>Resolver ronda</button>
        <button className="chip" disabled={!control || !control.canForce || control.busy} onClick={() => onCommand('force')}>Forzar</button>
        {control?.failed && <button className="chip !border-danger/60 text-danger" onClick={() => onCommand('retry')}>Reintentar turno</button>}
        <button className="chip" onClick={() => onCommand('narrator')}>{control?.speaking ? 'Pausar narrador' : 'Narrar de nuevo'}</button>
      </div>
      {control?.failed && <p className="mt-2 text-xs text-danger">El último turno del Director ha fallado.</p>}
    </section>
  );
}
