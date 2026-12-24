import { useState } from 'react';
import { cleanFactions, clockOf, newFactionClock, passTime, tickClock } from '@/core/factions';
import type { Clock } from '@/core/schemas/state';
import { openLocalCampaign, sequelCampaign } from '@/features/session/flows';
import { useSession } from '@/store/session';
import { Modal } from '@/ui/kit';
import type { ActionCtx } from './types';

export function FactionsModal({ ctx }: { ctx: ActionCtx }) {
  const [msg, setMsg] = useState('');
  const factions = cleanFactions(ctx.snap.config.factions);
  const save = async (list: Clock[]) => {
    try {
      for (const c of list) {
        await ctx.backend.saveClock(c);
        useSession.getState().apply({ table: 'clocks', row: c });
      }
      const done = list.filter((c) => c.filled >= c.segments).map((c) => c.name.replace('Facción · ', ''));
      setMsg(done.length ? `Plan cumplido: ${done.join(', ')}.` : list.length ? '' : 'Nadie ha movido ficha esta vez.');
    } catch (e) {
      setMsg((e as Error).message);
    }
  };
  return (
    <Modal title="Planes de las facciones" onClose={ctx.close}>
      <p className="mb-3 text-xs text-mute">El Director ve estos relojes. Cuando uno se llena, la facción consigue lo que buscaba.</p>
      {!factions.length && <p className="narr narr-i text-mute">Esta campaña no tiene facciones.</p>}
      {factions.map((f) => {
        const c = clockOf(f, ctx.snap.clocks);
        return (
          <div key={f} className="card mb-2 !p-3">
            <p className="text-sm">{f}</p>
            {c ? (
              <div className="mt-2 flex items-center gap-2">
                <span className="flex flex-1 gap-1" role="img" aria-label={`${c.filled} de ${c.segments}`}>{Array.from({ length: c.segments }, (_, i) => <span key={i} className={`h-2 flex-1 rounded-full ${i < c.filled ? 'bg-world' : 'bg-line'}`} />)}</span>
                <button className="chip" aria-label={`Retrasar a ${f}`} onClick={() => void save([tickClock(c, -1)])}>−1</button>
                <button className="chip" aria-label={`Avanzar a ${f}`} onClick={() => void save([tickClock(c, 1)])}>+1</button>
              </div>
            ) : <button className="chip mt-2" onClick={() => void save([newFactionClock(f, crypto.randomUUID())])}>Darle un plan</button>}
          </div>
        );
      })}
      {ctx.snap.clocks.some((c) => c.name.startsWith('Facción · ')) && <button className="btn-primary w-full" onClick={() => void save(passTime(ctx.snap.clocks))}>Pasa el tiempo</button>}
      {msg && <p className="mt-2 text-xs text-mute" role="status">{msg}</p>}
    </Modal>
  );
}

export function SequelModal({ ctx }: { ctx: ActionCtx }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const run = async () => {
    setBusy(true);
    try {
      await openLocalCampaign(await sequelCampaign(ctx.snap.campaignId));
      ctx.close();
    } catch (e) {
      setMsg((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <Modal title="Segunda parte" onClose={ctx.close}>
      <p className="narr mb-4">{ctx.remote ? 'Solo en partidas locales.' : 'Empieza una campaña nueva en el mismo mundo. Los personajes conservan talentos, cicatrices, vínculos e inventario; siguen vivos los personajes, lugares y misiones abiertas, y el Director recuerda cómo acabó esta.'}</p>
      <button className="btn-primary w-full" disabled={busy || ctx.remote} onClick={() => void run()}>{busy ? 'Preparando…' : 'Empezar la segunda parte'}</button>
      {msg && <p className="mt-2 text-xs text-danger" role="alert">{msg}</p>}
    </Modal>
  );
}
