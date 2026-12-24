import { demoHint, scenesPlayed } from '@/core/demo';
import type { Message } from '@/core/schemas/state';

export function DemoGuide({ messages, rollPending, onNew, onKey }: { messages: readonly Message[]; rollPending: boolean; onNew: () => void; onKey: () => void }) {
  const h = demoHint(scenesPlayed(messages), rollPending);
  return (
    <aside className="card mt-4 border-world/50" aria-live="polite" aria-label="Guía de la partida de muestra">
      <p className="label">Partida de muestra · paso {h.step} de 4</p>
      <p className="text-sm">{h.text}</p>
      {h.end && <div className="mt-3 flex gap-2"><button className="btn-primary flex-1" onClick={onKey}>Añadir clave</button><button className="btn flex-1" onClick={onNew}>Volver al inicio</button></div>}
    </aside>
  );
}
