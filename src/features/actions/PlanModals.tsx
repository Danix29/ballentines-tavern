import { useState } from 'react';
import { addEvent, sessionIcs } from '@/core/calendar';
import { pinFact } from '@/core/campaignNotes';
import { duel, secretRoll } from '@/core/duel';
import { NO_SAFETY, parseTopics } from '@/core/safety';
import { saveAndShare } from '@/services/storage/files';
import { Field, Modal } from '@/ui/kit';
import type { ActionCtx } from './types';

export function DuelModal({ ctx }: { ctx: ActionCtx }) {
  const [a, setA] = useState({ name: ctx.active?.name ?? 'Atacante', modifier: 0 });
  const [b, setB] = useState({ name: 'Rival', modifier: 0 });
  const [result, setResult] = useState('');
  const [formula, setFormula] = useState('1d20');
  const [secrets, setSecrets] = useState<string[]>([]);
  const [msg, setMsg] = useState('');
  const side = (label: string, value: typeof a, set: (v: typeof a) => void) => (
    <div className="mb-2 flex gap-2">
      <input className="input !py-2" value={value.name} maxLength={30} onChange={(e) => set({ ...value, name: e.target.value })} aria-label={`Nombre de ${label}`} />
      <input className="input !w-20 !py-2" type="number" value={value.modifier} onChange={(e) => set({ ...value, modifier: Number(e.target.value) || 0 })} aria-label={`Modificador de ${label}`} />
    </div>
  );
  return (
    <Modal title="Duelos y tiradas secretas" onClose={ctx.close}>
      <p className="label">Tirada enfrentada</p>
      {side('el primero', a, setA)}
      {side('el segundo', b, setB)}
      <button className="btn-primary w-full" onClick={() => { setResult(duel(a, b).text); setMsg(''); }}>Enfrentar</button>
      {result && (
        <div className="card mt-2" role="status">
          <p className="narr">{result}</p>
          <button className="chip mt-2" onClick={() => void ctx.post(result, null, 'ooc').then(() => setMsg('Enviado a la mesa.')).catch((e: Error) => setMsg(e.message))}>Contar a la mesa</button>
          {msg && <p className="mt-1 text-xs text-mute">{msg}</p>}
        </div>
      )}
      <p className="label mt-4">Tirada secreta (solo la ves tú)</p>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const r = secretRoll(formula); setSecrets((s) => [r ?? 'Fórmula no válida: usa algo como 2d6+1', ...s].slice(0, 8)); }}>
        <input className="input !py-2" value={formula} onChange={(e) => setFormula(e.target.value)} aria-label="Fórmula de la tirada secreta" />
        <button className="btn" type="submit">Tirar</button>
      </form>
      {secrets.map((s, i) => <p key={secrets.length - i} className={`mt-1 text-sm tabular-nums ${i ? 'text-mute' : ''}`}>{s}</p>)}
    </Modal>
  );
}

export function CalendarModal({ ctx }: { ctx: ActionCtx }) {
  const events = ctx.snap.config.events ?? [];
  const next = ctx.snap.config.nextSession ?? '';
  const [day, setDay] = useState(String((ctx.snap.config.worldStart?.day ?? 1) + 1));
  const [title, setTitle] = useState('');
  const [msg, setMsg] = useState('');
  const invite = () => {
    const ics = sessionIcs(ctx.snap.config.title, next, ctx.snap.campaignId);
    if (!ics) return setMsg('Elige primero día y hora.');
    void saveAndShare('partida.ics', ics, 'text/calendar').catch((e: Error) => setMsg(e.message));
  };
  return (
    <Modal title="Calendario y agenda" onClose={ctx.close}>
      <Field label="Próxima partida"><input className="input" type="datetime-local" value={next} onChange={(e) => ctx.patchConfig({ nextSession: e.target.value })} /></Field>
      <button className="btn mb-4 w-full" disabled={!next} onClick={invite}>Invitación para el calendario (avisa 1 h antes)</button>
      <p className="label">Sucesos del mundo</p>
      <p className="mb-2 text-xs text-mute">El Director los hará ocurrir cuando llegue su día.</p>
      {events.map((e) => (
        <div key={`${e.day}-${e.title}`} className="mb-2 flex items-center gap-2 text-sm">
          <span className="w-14 shrink-0 text-mute">Día {e.day}</span><span className="min-w-0 flex-1">{e.title}</span>
          <button className="chip" aria-label={`Borrar ${e.title}`} onClick={() => ctx.patchConfig({ events: events.filter((x) => x !== e) })}>Borrar</button>
        </div>
      ))}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); ctx.patchConfig({ events: addEvent(events, Number(day), title) }); setTitle(''); }}>
        <input className="input !w-20 !py-2" type="number" min={1} value={day} onChange={(e) => setDay(e.target.value)} aria-label="Día" />
        <input className="input !py-2" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="Llega el recaudador" aria-label="Suceso" />
        <button className="btn" type="submit" disabled={!title.trim()}>Añadir</button>
      </form>
      {msg && <p className="mt-2 text-xs text-mute" role="status">{msg}</p>}
    </Modal>
  );
}

export function SessionZeroModal({ ctx }: { ctx: ActionCtx }) {
  const safety = ctx.snap.config.safety ?? NO_SAFETY;
  const [want, setWant] = useState('');
  const [lines, setLines] = useState(safety.lines.join(', '));
  const [veils, setVeils] = useState(safety.veils.join(', '));
  const save = () => {
    const pinned = ctx.snap.config.pinned ?? [];
    ctx.patchConfig({ safety: { lines: parseTopics(lines), veils: parseTopics(veils) }, ...(want.trim() ? { pinned: pinFact(pinned, `Acuerdo de mesa: ${want}`) } : {}) });
    ctx.close();
  };
  return (
    <Modal title="Sesión cero" onClose={ctx.close}>
      <p className="mb-3 text-sm text-mute">Cinco minutos en voz alta antes de empezar. Lo que apuntéis, el Director lo respeta.</p>
      <Field label="¿Qué queréis que tenga esta historia?"><input className="input" value={want} maxLength={160} onChange={(e) => setWant(e.target.value)} placeholder="intriga, humor, poco combate" /></Field>
      <Field label="¿Qué no debe aparecer nunca?"><input className="input" value={lines} onChange={(e) => setLines(e.target.value)} /></Field>
      <Field label="¿Qué puede pasar, pero sin detalles?"><input className="input" value={veils} onChange={(e) => setVeils(e.target.value)} /></Field>
      <button className="btn-primary w-full" onClick={save}>Acordado</button>
    </Modal>
  );
}
