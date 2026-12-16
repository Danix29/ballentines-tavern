import { useState } from 'react';
import { callWithCascade } from '@/core/gemini/director';
import { friendlyMessage } from '@/core/gemini/errors';
import { formatMessage } from '@/core/memory/memory';
import { modelCascade } from '@/core/models';
import { db } from '@/services/storage/db';
import { directorDeps } from '@/features/session/turnService';
import { Modal } from '@/ui/kit';
import { useSettings } from '@/store/settings';
import type { ActionCtx } from './types';

/** Finalizar campaña: la IA escribe un epílogo y la historia pasa al Salón de la Fama (solo partidas locales). */
export function FinaleModal({ ctx }: { ctx: ActionCtx }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (ctx.remote) return <Modal title="Finalizar campaña" onClose={ctx.close}><p className="narr text-mute">Solo las partidas locales se archivan en el Salón de la Fama.</p></Modal>;
  const run = async () => {
    setBusy(true);
    setErr('');
    try {
      const { snap } = ctx;
      const m = useSettings.getState().narrationModel || snap.config.narrationModel;
      const lines = snap.messages.filter((m) => m.visibility === 'public' && (m.kind === 'summary' || m.kind === 'msg')).slice(-40).map(formatMessage).join('\n').slice(0, 12000);
      const epilogue = await callWithCascade(
        directorDeps(),
        { model: m, system: 'Eres el cronista de la taberna Ballentine. Escribes en castellano con voz literaria.', prompt: `Escribe el epílogo (160-260 palabras) de la campaña «${snap.config.title}»: qué fue de cada personaje (${snap.characters.map((c) => c.name).join(', ')}) y cómo se recordará esta historia.\n\nHISTORIA:\n${lines}`, temperature: 0.9 },
        modelCascade(m),
      );
      await db.hof.put({ id: crypto.randomUUID(), campaignId: snap.campaignId, title: snap.config.title, epilogue: epilogue.trim(), endedAt: Date.now(), chapters: snap.config.chapter, characters: snap.characters.map((c) => c.name) });
      await db.campaigns.update(snap.campaignId, { ended: true, archived: true });
      ctx.close();
    } catch (e) {
      setErr(friendlyMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title="Finalizar campaña" onClose={ctx.close}>
      <p className="narr mb-3 text-mute">La historia se archiva con un epílogo escrito por el Director y pasa al Salón de la Fama de Crónicas. Podrás restaurarla desde allí.</p>
      {err && <p className="mb-2 text-sm text-danger">{err}</p>}
      <button className="btn-primary w-full" disabled={busy} onClick={() => void run()}>{busy ? 'Escribiendo el epílogo…' : 'Escribir epílogo y archivar'}</button>
    </Modal>
  );
}
