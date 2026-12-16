import { useState } from 'react';
import { pickQuestions } from '@/core/campfire';
import type { Character } from '@/core/schemas/state';
import { useProfile } from '@/store/profile';
import { AutoTextarea, Field, Modal } from '@/ui/kit';
import type { ActionCtx } from './types';

type P = { ctx: ActionCtx };

export function FlashbackModal({ ctx }: P) {
  const [text, setText] = useState('');
  const ch = ctx.active;
  if (!ch) return null;
  const canPay = ch.stress < 10;
  const submit = async () => {
    await ctx.updateCharacter({ ...ch, stress: Math.min(10, ch.stress + 1) });
    await ctx.post(`Flashback: ${text.trim()}`, { flashback: true });
    ctx.trigger();
    ctx.close();
  };
  return (
    <Modal title="Flashback" onClose={ctx.close}>
      <p className="narr mb-3 text-mute">Cuenta qué había preparado {ch.name} antes de esta escena. El Director lo tratará como un hecho. Cuesta 1 punto de estrés (ahora {ch.stress}/10).</p>
      <AutoTextarea value={text} onChange={setText} placeholder="Días antes, ya había sobornado al guardia…" autoFocus />
      <button className="btn-primary mt-4 w-full" disabled={!canPay || text.trim().length < 8} onClick={() => void submit()}>{canPay ? 'Recordar y gastar 1 de estrés' : 'Estrés al máximo'}</button>
    </Modal>
  );
}

export function CampfireModal({ ctx }: P) {
  const seed = `${ctx.snap.campaignId}:${ctx.snap.config.chapter}:${ctx.snap.messages.length}`;
  const qs = pickQuestions(seed, 3);
  const [q, setQ] = useState(qs[0] as string);
  const [answer, setAnswer] = useState('');
  return (
    <Modal title="Hoguera" onClose={ctx.close}>
      <p className="narr mb-3 text-mute">El fuego baja y alguien rompe el silencio. Una pregunta, una respuesta sincera: los vínculos se profundizan.</p>
      {qs.map((x) => <button key={x} className={`card mb-2 block w-full text-left ${q === x ? '!border-world/60' : ''}`} onClick={() => setQ(x)}><span className="narr">{x}</span></button>)}
      <Field label={`Respuesta de ${ctx.active?.name ?? 'tu personaje'}`}><AutoTextarea value={answer} onChange={setAnswer} /></Field>
      <button className="btn-primary w-full" disabled={answer.trim().length < 5} onClick={() => { void ctx.post(`Escena de hoguera — «${q}» ${answer.trim()}`).then(() => { ctx.trigger(); ctx.close(); }); }}>Compartir con la hoguera</button>
    </Modal>
  );
}

export function TwistModal({ ctx }: P) {
  const destiny = useProfile((s) => s.destiny);
  const [text, setText] = useState('');
  return (
    <Modal title="Giro del destino" onClose={ctx.close}>
      <p className="narr mb-3 text-mute">Gasta 1 Punto de Destino para forzar un giro narrativo. Tienes {destiny}.</p>
      <AutoTextarea value={text} onChange={setText} placeholder="Opcional: qué tipo de giro te gustaría (una traición, un aliado inesperado…)" />
      <button className="btn-primary mt-4 w-full" disabled={destiny < 1} onClick={() => { if (useProfile.getState().spendDestiny()) { void ctx.post(`Giro del destino: ${text.trim() || 'introduce un giro inesperado en la escena'}.`).then(() => { ctx.trigger(); ctx.close(); }); } }}>{destiny < 1 ? 'Sin puntos de Destino' : 'Forzar el giro'}</button>
    </Modal>
  );
}

export function HelpModal({ ctx }: P) {
  const destiny = useProfile((s) => s.destiny);
  const allies = ctx.snap.characters.filter((c) => c.id !== ctx.active?.id);
  return (
    <Modal title="Ayudar a un aliado" onClose={ctx.close}>
      <p className="narr mb-3 text-mute">Gasta 1 Punto de Destino para que tu aliado tenga Ventaja en su próxima tirada. Tienes {destiny}.</p>
      {allies.length === 0 && <p className="text-sm text-mute">No hay otros personajes en la mesa.</p>}
      {allies.map((a: Character) => (
        <button key={a.id} className="card mb-2 block w-full text-left disabled:opacity-40" disabled={destiny < 1} onClick={() => { if (useProfile.getState().spendDestiny()) void ctx.post(`${ctx.active?.name ?? ctx.me.name} ayuda a ${a.name}: su próxima tirada tendrá Ventaja.`, { help: { to: a.name, from: ctx.active?.name ?? ctx.me.name } }, 'ic', 'system').then(ctx.close); }}>{a.name}</button>
      ))}
    </Modal>
  );
}

export function PollModal({ ctx }: P) {
  const [q, setQ] = useState('');
  const [opts, setOpts] = useState(['', '']);
  const ok = q.trim() && opts.filter((o) => o.trim()).length >= 2;
  return (
    <Modal title="Votación rápida" onClose={ctx.close}>
      <Field label="Pregunta"><input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="¿Entramos por la puerta principal?" /></Field>
      {opts.map((o, i) => <Field key={i} label={`Opción ${i + 1}`}><input className="input" value={o} onChange={(e) => setOpts(opts.map((x, k) => (k === i ? e.target.value : x)))} /></Field>)}
      {opts.length < 4 && <button className="chip mb-4" onClick={() => setOpts([...opts, ''])}>Añadir opción</button>}
      <button className="btn-primary w-full" disabled={!ok} onClick={() => void ctx.post(q.trim(), { poll: { id: crypto.randomUUID(), question: q.trim(), options: opts.map((o) => o.trim()).filter(Boolean) } }, 'ooc', 'system').then(ctx.close)}>Lanzar votación</button>
    </Modal>
  );
}

export function SplitModal({ ctx }: P) {
  const chars = ctx.snap.characters;
  const cur = ctx.snap.config.split;
  const [groups, setGroups] = useState(cur.length ? cur : [{ id: 'A', name: 'Grupo A', location: '', characterIds: chars.slice(0, Math.ceil(chars.length / 2)).map((c) => c.id) }, { id: 'B', name: 'Grupo B', location: '', characterIds: chars.slice(Math.ceil(chars.length / 2)).map((c) => c.id) }]);
  // Dividir y reunir escriben rooms.config, que solo puede modificar el anfitrión (RLS rooms_upd).
  const canEdit = !ctx.remote || ctx.snap.room?.hostId === ctx.me.id;
  const move = (id: string, to: string) => setGroups(groups.map((g) => ({ ...g, characterIds: g.id === to ? [...new Set([...g.characterIds, id])] : g.characterIds.filter((x) => x !== id) })));
  return (
    <Modal title="Dividir al grupo" onClose={ctx.close}>
      <p className="narr mb-3 text-mute">Cada grupo vive su propia escena. El Director narra ambas por separado y puedes reunirlas más tarde.{ctx.remote ? ' Solo el anfitrión puede dividir o reunir.' : ''}</p>
      {groups.map((g) => (
        <div key={g.id} className="card mb-3">
          <div className="flex gap-2"><input className="input !py-2" value={g.name} onChange={(e) => setGroups(groups.map((x) => (x.id === g.id ? { ...x, name: e.target.value } : x)))} aria-label="Nombre del grupo" /><input className="input !py-2" value={g.location} placeholder="Lugar" onChange={(e) => setGroups(groups.map((x) => (x.id === g.id ? { ...x, location: e.target.value } : x)))} aria-label="Lugar" /></div>
          <div className="mt-2 flex flex-wrap gap-2">{chars.map((c) => <button key={c.id} className={`chip ${g.characterIds.includes(c.id) ? 'chip-on' : ''}`} onClick={() => move(c.id, g.id)}>{c.name}</button>)}</div>
        </div>
      ))}
      <div className="flex gap-2">
        <button className="btn-primary flex-1" disabled={!canEdit} onClick={() => { ctx.patchConfig({ split: groups }); void ctx.post(`El grupo se divide: ${groups.map((g) => `${g.name}${g.location ? ` (${g.location})` : ''}`).join(' y ')}.`, undefined, 'ic', 'system').then(() => { ctx.trigger(); ctx.close(); }); }}>Dividir</button>
        {cur.length > 0 && <button className="btn flex-1" disabled={!canEdit} onClick={() => { ctx.patchConfig({ split: [] }); void ctx.post('El grupo se reúne de nuevo.', undefined, 'ic', 'system').then(() => { ctx.trigger(); ctx.close(); }); }}>Reunir</button>}
      </div>
    </Modal>
  );
}
