import { useState } from 'react';
import { latestShared } from '@/core/shared';
import type { ActionCtx } from './types';

/** Publica un dato de mesa o trae el último que compartió alguien. Siempre a mano: nadie pisa lo de otro sin querer. */
export function ShareRow({ ctx, name, data, onLoad }: { ctx: ActionCtx; name: string; data: unknown; onLoad: (d: unknown) => void }) {
  const [msg, setMsg] = useState('');
  const last = latestShared<unknown>(ctx.snap.messages, name);
  if (!ctx.remote) return null;
  const share = () =>
    void ctx.backend
      .postMessage({ campaignId: ctx.snap.campaignId, channel: 'ooc', role: 'system', kind: 'system', authorId: ctx.me.id, authorName: ctx.me.name, text: `Ha compartido: ${name}`, visibility: 'public', recipientId: null, chapter: ctx.snap.config.chapter, meta: { shared: { key: name, data } } })
      .then(() => setMsg('Compartido con la mesa.'))
      .catch((e: Error) => setMsg(e.message));
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <button type="button" className="chip" onClick={share}>Compartir con la mesa</button>
      {last && <button type="button" className="chip" onClick={() => { onLoad(last.data); setMsg('Cargado.'); }}>Traer lo de {last.by}</button>}
      {msg && <span className="text-xs text-mute" role="status">{msg}</span>}
    </div>
  );
}
