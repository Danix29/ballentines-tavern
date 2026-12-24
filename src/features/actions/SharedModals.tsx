import { useState } from 'react';
import { EMPTY_COMBAT, activeFighter, isDown, type Combat } from '@/core/initiative';
import { dateOptions } from '@/core/scenePace';
import { EMPTY_MAP, type Tactical } from '@/core/tactics';
import { pickImageFile, shrinkForChat } from '@/services/pickImage';
import { loadJson, saveJson } from '@/services/storage/prefs';
import { useProfile } from '@/store/profile';
import { Modal } from '@/ui/kit';
import { TacticalGrid, mapKey } from './MapModal';
import type { ActionCtx } from './types';

export function ReplayModal({ ctx }: { ctx: ActionCtx }) {
  const steps = ctx.snap.messages.filter((m) => m.channel === 'ic' && m.visibility === 'public' && (m.kind === 'msg' || m.kind === 'roll'));
  const [i, setI] = useState(0);
  const m = steps[i];
  if (!m) return <Modal title="Repetición" onClose={ctx.close}><p className="narr narr-i text-mute">Todavía no hay nada que repetir.</p></Modal>;
  return (
    <Modal title={`Repetición · ${i + 1} de ${steps.length}`} onClose={ctx.close}>
      <input type="range" className="mb-3 w-full" min={0} max={steps.length - 1} value={i} onChange={(e) => setI(Number(e.target.value))} aria-label="Momento de la partida" />
      <div className="card mb-3 min-h-40" aria-live="polite"><p className="label">{m.role === 'narrator' ? 'Director' : m.authorName}</p><p className="narr">{m.text}</p></div>
      <div className="flex gap-2"><button className="btn flex-1" disabled={i === 0} onClick={() => setI(i - 1)}>Anterior</button><button className="btn-primary flex-1" disabled={i >= steps.length - 1} onClick={() => setI(i + 1)}>Siguiente</button></div>
    </Modal>
  );
}

export function MomentsModal({ ctx }: { ctx: ActionCtx }) {
  const moments = useProfile((s) => s.moments).filter((m) => m.campaignId === ctx.snap.campaignId);
  const key = `bt.stars.${ctx.snap.campaignId}`;
  const [stars, setStars] = useState<Record<string, number>>(() => loadJson(key, {}));
  const rate = (id: string, n: number) => { const next = { ...stars, [id]: stars[id] === n ? 0 : n }; setStars(next); saveJson(key, next); };
  return (
    <Modal title="Lo mejor de la sesión" onClose={ctx.close}>
      {!moments.length && <p className="narr narr-i text-mute">Marca pasajes durante la partida y puntúalos aquí al terminar.</p>}
      {[...moments].sort((a, b) => (stars[b.id] ?? 0) - (stars[a.id] ?? 0)).map((m) => (
        <div key={m.id} className="card mb-2">
          <p className="narr !text-[15px]">{m.text}</p>
          <div className="mt-2 flex gap-1" role="group" aria-label="Puntuación">{[1, 2, 3, 4, 5].map((n) => <button key={n} className={`chip ${(stars[m.id] ?? 0) >= n ? 'chip-on' : ''}`} aria-label={`${n} de 5`} aria-pressed={stars[m.id] === n} onClick={() => rate(m.id, n)}>{n}</button>)}</div>
        </div>
      ))}
    </Modal>
  );
}

export function AvailabilityModal({ ctx }: { ctx: ActionCtx }) {
  const options = dateOptions(new Date());
  const [msg, setMsg] = useState('');
  const question = '¿Qué día jugamos?';
  return (
    <Modal title="¿Cuándo jugamos?" onClose={ctx.close}>
      <p className="mb-3 text-sm text-mute">Se abre una votación en la charla de mesa con el próximo fin de semana.</p>
      {options.map((o) => <p key={o} className="card mb-2 !p-3 text-sm">{o}</p>)}
      <button className="btn-primary w-full" onClick={() => void ctx.post(question, { poll: { id: crypto.randomUUID(), question, options: [...options, 'Ninguno me va bien'] } }, 'ooc', 'system').then(ctx.close).catch((e: Error) => setMsg(e.message))}>Preguntar a la mesa</button>
      {msg && <p className="mt-2 text-xs text-mute" role="status">{msg}</p>}
    </Modal>
  );
}

/** Para dejar el móvil o la tele en el centro: solo lo que ven los personajes. */
export function ScreenModal({ ctx }: { ctx: ActionCtx }) {
  const map = loadJson<Tactical>(mapKey(ctx.snap.campaignId), EMPTY_MAP);
  const combat = loadJson<Combat>(`bt.combat.${ctx.snap.campaignId}`, EMPTY_COMBAT);
  const now = activeFighter(combat)?.id;
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-bg p-4" role="dialog" aria-modal="true" aria-label="Pantalla de mesa">
      <div className="mx-auto grid max-w-6xl gap-4 desk:grid-cols-[1fr_20rem]">
        <div className="mx-auto w-full max-w-[85vh]"><TacticalGrid map={map} /></div>
        <div>
          <p className="display mb-3 text-3xl">Asalto {combat.round}</p>
          {combat.fighters.map((f) => <p key={f.id} className={`mb-2 rounded-xl border px-3 py-2 text-lg ${f.id === now ? 'border-world bg-world/15' : 'border-line'} ${isDown(f) ? 'line-through opacity-50' : ''}`}>{f.name}</p>)}
          <button className="btn mt-4 w-full" autoFocus onClick={ctx.close}>Cerrar pantalla</button>
        </div>
      </div>
    </div>
  );
}

export function PictureModal({ ctx }: { ctx: ActionCtx }) {
  const [src, setSrc] = useState('');
  const [msg, setMsg] = useState('');
  const pick = async () => {
    try {
      const file = await pickImageFile();
      if (file) { setSrc(await shrinkForChat(file)); setMsg(''); }
    } catch (e) {
      setMsg((e as Error).message);
    }
  };
  return (
    <Modal title="Enviar una imagen" onClose={ctx.close}>
      <button className="btn mb-3 w-full" onClick={() => void pick()}>{src ? 'Elegir otra' : 'Elegir imagen'}</button>
      {src && <><img src={src} alt="Vista previa" className="mb-3 max-h-64 w-full rounded-xl object-contain" /><button className="btn-primary w-full" onClick={() => void ctx.post('Ha enviado una imagen.', { image: src }, 'ooc').then(ctx.close).catch((e: Error) => setMsg(e.message))}>Enviar a la mesa</button></>}
      <p className="mt-2 text-xs text-mute">Se reduce antes de enviarla. La ve toda la mesa; el Director, no.</p>
      {msg && <p className="mt-2 text-xs text-danger" role="alert">{msg}</p>}
    </Modal>
  );
}
