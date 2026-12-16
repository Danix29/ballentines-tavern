import { useProfile } from '@/store/profile';
import { Modal } from '@/ui/kit';
import type { ActionCtx } from './types';

/** Marcadores de la campaña: pasajes guardados con "Marcar"; al tocar uno la partida salta a ese mensaje. */
export function BookmarksModal({ ctx }: { ctx: ActionCtx }) {
  const moments = useProfile((s) => s.moments).filter((m) => m.campaignId === ctx.snap.campaignId);
  const remove = useProfile((s) => s.removeMoment);
  return (
    <Modal title="Marcadores" onClose={ctx.close}>
      {moments.length === 0 && <p className="narr narr-i text-mute">Aún no has marcado ningún pasaje. Usa "Marcar" bajo un mensaje del Director.</p>}
      {moments.map((m) => (
        <div key={m.id} className="card mb-2">
          <button className="block w-full text-left" onClick={() => m.messageId && ctx.goTo?.(m.messageId)}>
            <span className="narr line-clamp-4 text-[15px]">{m.text}</span>
          </button>
          <div className="mt-2 flex items-center justify-between text-[11px] uppercase tracking-[0.1em] text-mute">
            <span>{new Date(m.savedAt).toLocaleDateString('es-ES')}</span>
            <button className="min-h-[36px] px-2" onClick={() => remove(m.id)}>Quitar</button>
          </div>
        </div>
      ))}
    </Modal>
  );
}
