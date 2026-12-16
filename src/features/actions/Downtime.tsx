import { useState } from 'react';
import { DOWNTIME, applyDowntime, type DowntimeKind } from '@/core/downtime';
import { Field, Modal } from '@/ui/kit';
import type { ActionCtx } from './types';

/** Tiempo libre entre capítulos: recuperarse, avanzar un proyecto, seguir una pista o cuidar un vínculo. */
export function DowntimeModal({ ctx }: { ctx: ActionCtx }) {
  const ch = ctx.active;
  const [kind, setKind] = useState<DowntimeKind>('descanso');
  const [text, setText] = useState('');
  const [bond, setBond] = useState(ch?.bonds[0]?.name ?? '');
  const [err, setErr] = useState('');
  if (!ch) return null;
  const apply = async () => {
    try {
      const r = applyDowntime(ch, kind, { text, bond });
      await ctx.updateCharacter(r.character);
      if (r.thread) await ctx.saveEntity({ id: crypto.randomUUID(), ...r.thread });
      await ctx.post(r.log, undefined, 'ic', 'system');
      ctx.close();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  return (
    <Modal title="Tiempo libre" onClose={ctx.close}>
      {DOWNTIME.map((d) => (
        <button key={d.id} className={`card mb-2 block w-full text-left ${kind === d.id ? '!border-world/60' : ''}`} onClick={() => { setKind(d.id); setErr(''); }}>
          <span className="block text-[15px]">{d.label}</span><span className="text-xs text-mute">{d.hint}</span>
        </button>
      ))}
      {(kind === 'proyecto' || kind === 'investigar') && <Field label={kind === 'proyecto' ? '¿A qué dedicas el tiempo?' : '¿Qué pista sigues?'}><input className="input" value={text} onChange={(e) => setText(e.target.value)} /></Field>}
      {kind === 'vinculo' && (
        <Field label="Contacto">
          <select className="input" value={bond} onChange={(e) => setBond(e.target.value)}>{ch.bonds.map((b) => <option key={b.npcId}>{b.name}</option>)}</select>
        </Field>
      )}
      {err && <p className="mb-2 text-sm text-danger">{err}</p>}
      <button className="btn-primary w-full" onClick={() => void apply()}>Aplicar</button>
    </Modal>
  );
}
