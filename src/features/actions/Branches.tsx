import { useState } from 'react';
import { branchPoints } from '@/core/branches';
import { branchCampaign, openLocalCampaign, rewindCampaign } from '@/features/session/flows';
import { Modal } from '@/ui/kit';
import type { ActionCtx } from './types';

/** Rebobinar o ramificar ("What If"): solo en partidas locales. La rama es una campaña nueva que cuelga de la original. */
export function BranchModal({ ctx }: { ctx: ActionCtx }) {
  const [sel, setSel] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [err, setErr] = useState('');
  const points = branchPoints(ctx.snap.messages).slice(0, 12);
  if (ctx.remote) return <Modal title="Rebobinar y ramificar" onClose={ctx.close}><p className="narr text-mute">En mesas online la historia es compartida y no se puede rebobinar. Usa una partida local para explorar ramas.</p></Modal>;

  const run = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  return (
    <Modal title="Rebobinar y ramificar" onClose={ctx.close}>
      <p className="narr mb-3 text-mute">Elige una escena. <b>Ramificar</b> crea una campaña nueva desde ese punto y conserva la original. <b>Rebobinar</b> borra lo que ocurrió después.</p>
      {points.map((m) => (
        <button key={m.id} className={`card mb-2 block w-full text-left ${sel === m.id ? '!border-world/60' : ''}`} onClick={() => { setSel(m.id); setConfirm(false); }}>
          <span className="line-clamp-2 text-sm">{m.text}</span>
          <span className="text-[10px] uppercase tracking-[0.14em] text-mute">Capítulo {m.chapter}</span>
        </button>
      ))}
      {err && <p className="mb-2 text-sm text-danger">{err}</p>}
      {sel && (
        <div className="mt-3 flex gap-2">
          <button className="btn-primary flex-1" onClick={() => void run(async () => { const id = await branchCampaign(ctx.snap.campaignId, sel); await openLocalCampaign(id); ctx.close(); })}>Ramificar</button>
          <button className={`btn flex-1 ${confirm ? 'border-danger text-danger' : ''}`} onClick={() => (confirm ? void run(async () => { await rewindCampaign(ctx.snap.campaignId, sel); await openLocalCampaign(ctx.snap.campaignId); ctx.close(); }) : setConfirm(true))}>{confirm ? 'Confirmar rebobinado' : 'Rebobinar'}</button>
        </div>
      )}
    </Modal>
  );
}
