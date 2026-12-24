import { useState } from 'react';
import { nextSummary, orderSummaries } from '@/core/memory/memory';
import type { Message } from '@/core/schemas/state';
import { updateMemory } from '@/features/session/turnService';
import { keyRing } from '@/store/runtime';
import { AutoTextarea } from '@/ui/AutoTextarea';
import { Field, Modal } from '@/ui/kit';
import type { ActionCtx } from './types';

/** Resúmenes con los que el Director recuerda lo antiguo: un error aquí se arrastraría toda la campaña. */
export function MemoryModal({ ctx }: { ctx: ActionCtx }) {
  const { messages, config } = ctx.snap;
  const [edit, setEdit] = useState<Message | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const summaries = orderSummaries(messages.filter((m) => m.kind === 'summary' && m.visibility === 'public'));
  const pending = nextSummary(messages, config.recentTurns, config.chapter);
  const canEdit = !!ctx.backend.editMessage;

  const save = async () => {
    if (!edit) return;
    try {
      await ctx.backend.editMessage!({ ...edit, text: edit.text.trim() });
      setEdit(null);
      setMsg('Corregido. El Director lo tendrá en cuenta desde el próximo turno.');
    } catch (e) {
      setMsg((e as Error).message);
    }
  };
  const update = async () => {
    setBusy(true);
    setMsg('');
    const done = await updateMemory().catch(() => false);
    setMsg(done ? 'Memoria al día con ese tramo.' : 'No se ha podido resumir ahora. Se volverá a intentar en el próximo turno.');
    setBusy(false);
  };

  if (edit) {
    return (
      <Modal title={`Capítulo ${edit.chapter}`} onClose={() => setEdit(null)}>
        <Field label="Lo que recuerda"><AutoTextarea value={edit.text} onChange={(text) => setEdit({ ...edit, text })} /></Field>
        <button className="btn-primary w-full" disabled={!edit.text.trim()} onClick={() => void save()}>Guardar</button>
        {msg && <p className="mt-2 text-xs text-mute" role="status">{msg}</p>}
      </Modal>
    );
  }
  return (
    <Modal title="Qué recuerda el Director" onClose={ctx.close}>
      <p className="mb-3 text-sm text-mute">Lee enteros los {config.recentTurns} últimos mensajes. De lo anterior solo conserva estos resúmenes{canEdit ? ': toca uno para corregirlo' : ''}.</p>
      {pending && (
        <div className="card mb-3 !p-3 text-sm">
          <p>Hay {pending.messages.length} mensajes del capítulo {pending.chapter} sin resumir.</p>
          <button className="btn mt-2 w-full" disabled={busy || !keyRing.hasAny()} onClick={() => void update()}>{busy ? 'Resumiendo…' : 'Resumirlos ahora'}</button>
        </div>
      )}
      {!summaries.length && !pending && <p className="narr narr-i mb-3 text-mute">La historia aún cabe entera en su memoria.</p>}
      {summaries.map((s) => (
        <button key={s.id} className="card mb-2 block w-full !p-3 text-left" disabled={!canEdit} onClick={() => { setMsg(''); setEdit(s); }}>
          <span className="label">Capítulo {s.chapter}</span>
          <span className="block text-sm">{s.text}</span>
        </button>
      ))}
      {msg && <p className="mt-2 text-xs text-mute" role="status">{msg}</p>}
    </Modal>
  );
}
