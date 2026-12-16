import { useState } from 'react';
import { ARGUMENTS, applyArgument, negotiationSummary, startNegotiation, type NegotiationState } from '@/core/negotiation';
import { TRAIT_LABEL } from '@/core/schemas/state';
import { Field, Modal } from '@/ui/kit';
import type { ActionCtx } from './types';

/** Escena de negociación: barra de persuasión que se mueve con argumentos tirados (d20 / 2d6 según el sistema). */
export function NegotiationModal({ ctx }: { ctx: ActionCtx }) {
  const [npc, setNpc] = useState('');
  const [goal, setGoal] = useState('');
  const [st, setSt] = useState<NegotiationState | null>(null);
  const [busy, setBusy] = useState(false);
  const ch = ctx.active;
  if (!ch) return null;

  const argue = async (id: string) => {
    if (!st || busy) return;
    const a = ARGUMENTS.find((x) => x.id === id)!;
    setBusy(true);
    const o = await ctx.onRoll({ label: `${ch.name} · ${a.label}`, modifier: ch.traits[a.trait] ?? 0, reason: `Negociar con ${st.npc}`, trait: a.trait });
    setBusy(false);
    if (o) setSt(applyArgument(st, id, o.degree));
  };
  const finish = () => {
    if (!st) return;
    void ctx.post(negotiationSummary(st)).then(() => { ctx.trigger(); ctx.close(); });
  };

  return (
    <Modal title="Negociación" onClose={ctx.close}>
      {!st ? (
        <>
          <Field label="¿Con quién negocias?"><input className="input" value={npc} onChange={(e) => setNpc(e.target.value)} /></Field>
          <Field label="¿Qué quieres conseguir?"><input className="input" value={goal} onChange={(e) => setGoal(e.target.value)} /></Field>
          <button className="btn-primary w-full" disabled={!npc.trim() || !goal.trim()} onClick={() => setSt(startNegotiation(npc.trim(), goal.trim()))}>Empezar</button>
        </>
      ) : (
        <>
          <p className="narr mb-1">{st.npc}: <span className="text-mute">{st.goal}</span></p>
          <div className="mb-1 h-3 overflow-hidden rounded-full bg-line" role="meter" aria-valuenow={st.bar} aria-valuemax={100} aria-label="Persuasión"><div className="h-full bg-world transition-all duration-500" style={{ width: `${st.bar}%` }} /></div>
          <p className="mb-4 text-[11px] uppercase tracking-[0.14em] text-mute">Persuasión {st.bar}/100 · ronda {Math.min(st.round + 1, st.maxRounds)} de {st.maxRounds}</p>
          {!st.outcome && ARGUMENTS.map((a) => (
            <button key={a.id} className="card mb-2 block w-full text-left disabled:opacity-40" disabled={busy} onClick={() => void argue(a.id)}>
              <span className="block text-[15px]">{a.label} <span className="text-xs text-mute">· {TRAIT_LABEL[a.trait]} {ch.traits[a.trait] ?? 0}</span></span>
              <span className="text-xs text-mute">{a.hint}</span>
            </button>
          ))}
          {st.log.length > 0 && <ul className="mb-3 text-xs text-mute">{st.log.map((l, i) => <li key={i}>{l}</li>)}</ul>}
          {st.outcome && (
            <div className="card text-center">
              <p className="display text-3xl">{st.outcome === 'acuerdo' ? 'Acuerdo' : 'Ruptura'}</p>
              <button className="btn-primary mt-3 w-full" onClick={finish}>Contárselo al Director</button>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
