import { useState } from 'react';
import { z } from 'zod';
import { pinFact } from '@/core/campaignNotes';
import { generateStructured } from '@/core/gemini/director';
import { friendlyMessage } from '@/core/gemini/errors';
import { formatMessage } from '@/core/memory/memory';
import { SCENE_PACES, type ScenePace } from '@/core/scenePace';
import type { WorldEntity } from '@/core/schemas/state';
import { directorDeps, triggerDirector } from '@/features/session/turnService';
import { kv } from '@/services/storage/prefs';
import { useSettings } from '@/store/settings';
import { AutoTextarea } from '@/ui/AutoTextarea';
import { Field, Modal, Toggle } from '@/ui/kit';
import type { ActionCtx } from './types';

const KINDS: Record<WorldEntity['kind'], string> = { npc: 'Personaje', lugar: 'Lugar', objeto: 'Objeto', faccion: 'Facción', hilo: 'Hilo' };
const story = (ctx: ActionCtx) => ctx.snap.messages.filter((m) => m.visibility === 'public' && m.channel === 'ic' && (m.kind === 'summary' || m.kind === 'msg')).slice(-24).map(formatMessage).join('\n').slice(-9000);

/** Pide un JSON validado al modelo rápido; los errores salen en lenguaje normal. */
function useAsk<T>(schema: z.ZodType<T>) {
  const fast = useSettings((s) => s.fastModel);
  const [state, setState] = useState<{ busy: boolean; err: string; data: T | null }>({ busy: false, err: '', data: null });
  const ask = async (ctx: ActionCtx, prompt: string) => {
    setState({ busy: true, err: '', data: null });
    const model = fast || ctx.snap.config.fastModel;
    try {
      const r = await generateStructured(directorDeps(), schema, { model, system: 'Eres el ayudante de una mesa de rol. Escribes en castellano y respondes solo JSON.', prompt, temperature: 0.8 }, model);
      if (!r.data) throw new Error('La respuesta no se ha entendido. Prueba otra vez.');
      setState({ busy: false, err: '', data: r.data });
    } catch (e) {
      setState({ busy: false, err: friendlyMessage(e), data: null });
    }
  };
  return { ...state, ask };
}

export function CodexModal({ ctx }: { ctx: ActionCtx }) {
  const blank: WorldEntity = { id: '', kind: 'npc', name: '', summary: '', active: true };
  const [edit, setEdit] = useState<WorldEntity | null>(null);
  const [msg, setMsg] = useState('');
  const save = (e: WorldEntity) => void ctx.saveEntity({ ...e, id: e.id || crypto.randomUUID(), name: e.name.trim() }).then(() => setEdit(null)).catch((x: Error) => setMsg(x.message));
  if (edit) {
    return (
      <Modal title={edit.id ? edit.name : 'Nueva entrada'} onClose={() => setEdit(null)}>
        <div className="mb-3 flex flex-wrap gap-2">{(Object.keys(KINDS) as WorldEntity['kind'][]).map((k) => <button key={k} className={`chip ${edit.kind === k ? 'chip-on' : ''}`} aria-pressed={edit.kind === k} onClick={() => setEdit({ ...edit, kind: k })}>{KINDS[k]}</button>)}</div>
        <Field label="Nombre"><input className="input" value={edit.name} maxLength={80} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
        <Field label="Lo que sabe el Director"><AutoTextarea value={edit.summary} onChange={(v) => setEdit({ ...edit, summary: v })} /></Field>
        <button className="btn-primary w-full" disabled={!edit.name.trim()} onClick={() => save(edit)}>Guardar</button>
        {edit.id && <button className="btn mt-2 w-full" onClick={() => save({ ...edit, active: !edit.active })}>{edit.active ? 'Archivar (deja de aparecer)' : 'Recuperar'}</button>}
        {msg && <p className="mt-2 text-xs text-mute" role="status">{msg}</p>}
      </Modal>
    );
  }
  return (
    <Modal title="Códice" onClose={ctx.close}>
      <button className="btn-primary mb-3 w-full" onClick={() => setEdit(blank)}>Nueva entrada</button>
      {[...ctx.snap.entities].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name)).map((e) => <button key={e.id} className={`card mb-2 block w-full !p-3 text-left ${e.active ? '' : 'opacity-50'}`} onClick={() => setEdit(e)}><span className="label">{KINDS[e.kind]}</span><span className="block text-sm">{e.name}</span><span className="line-clamp-2 text-xs text-mute">{e.summary}</span></button>)}
    </Modal>
  );
}

export function RegenerateModal({ ctx }: { ctx: ActionCtx }) {
  const [how, setHow] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const last = [...ctx.snap.messages].reverse().find((m) => m.role === 'narrator' && m.visibility === 'public' && m.kind === 'msg');
  const can = !ctx.remote && !!last && !!ctx.backend.deleteMessage && !ctx.snap.config.humanGm;
  const run = async () => {
    if (!last) return;
    setBusy(true);
    try {
      await ctx.backend.deleteMessage!(last.id);
      const outcome = await triggerDirector(ctx.me, how.trim() ? { ooc: [`Reescribe la última escena con esta indicación: ${how.trim()}`] } : undefined);
      if (outcome === 'done') return ctx.close();
      const { id: _id, createdAt: _at, ...rest } = last;
      await ctx.backend.postMessage(rest); // si falla, la escena original vuelve a su sitio
      setMsg('No se ha podido reescribir. La escena original sigue ahí.');
    } catch (e) {
      setMsg(friendlyMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title="Reescribir la última escena" onClose={ctx.close}>
      <p className="mb-3 text-sm text-mute">{can ? 'El Director la escribe de nuevo. Los relojes y cambios de ficha que causó la anterior no se deshacen; para eso usa «Rebobinar o ramificar».' : 'Solo en partidas locales con una escena del Director.'}</p>
      <Field label="Indicación (opcional)"><input className="input" value={how} maxLength={200} onChange={(e) => setHow(e.target.value)} placeholder="más corta y con menos misterio" /></Field>
      <button className="btn-primary w-full" disabled={!can || busy} onClick={() => void run()}>{busy ? 'Reescribiendo…' : 'Reescribir'}</button>
      {msg && <p className="mt-2 text-xs text-mute" role="status">{msg}</p>}
    </Modal>
  );
}

const Ideas = z.object({ scenes: z.array(z.object({ title: z.string(), text: z.string() })).min(1).max(4) });
export function ProposalsModal({ ctx }: { ctx: ActionCtx }) {
  const { busy, err, data, ask } = useAsk(Ideas);
  const [msg, setMsg] = useState('');
  return (
    <Modal title="¿Por dónde seguimos?" onClose={ctx.close}>
      <button className="btn-primary mb-3 w-full" disabled={busy} onClick={() => void ask(ctx, `Propón 3 escenas siguientes muy distintas entre sí para esta historia. JSON: {"scenes":[{"title":string,"text":string (máx. 40 palabras, sin decidir por los jugadores)}]}\n\nHISTORIA:\n${story(ctx) || ctx.snap.config.premise}`)}>{busy ? 'Pensando…' : 'Pedir tres caminos'}</button>
      {data?.scenes.map((s) => <button key={s.title} className="card mb-2 block w-full text-left" onClick={() => void ctx.post(`Queremos que la próxima escena vaya por aquí: ${s.title}. ${s.text}`, null, 'ooc').then(ctx.close).catch((e: Error) => setMsg(e.message))}><span className="block text-[15px]">{s.title}</span><span className="text-sm text-mute">{s.text}</span></button>)}
      {(err || msg) && <p className="text-xs text-danger" role="alert">{err || msg}</p>}
      <p className="text-xs text-mute">Al elegir una, el Director la recibe como petición de la mesa en el próximo turno.</p>
    </Modal>
  );
}

const Issues = z.object({ issues: z.array(z.object({ problem: z.string(), fact: z.string() })).max(6) });
export function CoherenceModal({ ctx }: { ctx: ActionCtx }) {
  const { busy, err, data, ask } = useAsk(Issues);
  const pinned = ctx.snap.config.pinned ?? [];
  const known = [...pinned, ...ctx.snap.entities.filter((e) => e.active).map((e) => `${e.name}: ${e.summary}`)].join('\n').slice(0, 4000);
  return (
    <Modal title="Buscar contradicciones" onClose={ctx.close}>
      <button className="btn-primary mb-3 w-full" disabled={busy} onClick={() => void ask(ctx, `Busca contradicciones reales (nombres, muertes, lugares, objetos, fechas) en la historia o frente a los hechos conocidos. Si no hay, devuelve la lista vacía. JSON: {"issues":[{"problem":string,"fact":string (el hecho correcto, en una frase)}]}\n\nHECHOS:\n${known}\n\nHISTORIA:\n${story(ctx)}`)}>{busy ? 'Revisando…' : 'Revisar la historia'}</button>
      {data && !data.issues.length && <p className="narr narr-i">Todo encaja.</p>}
      {data?.issues.map((i) => <div key={i.problem} className="card mb-2 !p-3"><p className="text-sm">{i.problem}</p><button className="chip mt-2" disabled={pinned.includes(i.fact)} onClick={() => ctx.patchConfig({ pinned: pinFact(pinned, i.fact) })}>Fijar: {i.fact}</button></div>)}
      {err && <p className="text-xs text-danger" role="alert">{err}</p>}
    </Modal>
  );
}

export function PaceModal({ ctx }: { ctx: ActionCtx }) {
  const cur = ctx.snap.config.scenePace ?? 'libre';
  const [art, setArt] = useState(() => kv.getItem('bt.autoArt') === '1');
  return (
    <Modal title="Ritmo de la escena" onClose={ctx.close}>
      {(Object.keys(SCENE_PACES) as ScenePace[]).map((p) => <button key={p} className={`card mb-2 block w-full !p-3 text-left ${cur === p ? '!border-world/60' : ''}`} aria-pressed={cur === p} onClick={() => ctx.patchConfig({ scenePace: p })}><span className="block text-sm">{SCENE_PACES[p].label}</span><span className="text-xs text-mute">{SCENE_PACES[p].rule || 'El Director decide según lo que pasa.'}</span></button>)}
      <Toggle label="Ilustrar cada capítulo nuevo" hint="Gasta cuota de imágenes de tu clave" value={art} onChange={(v) => { setArt(v); kv.setItem('bt.autoArt', v ? '1' : '0'); }} />
    </Modal>
  );
}

export function NarrateModal({ ctx }: { ctx: ActionCtx }) {
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const on = ctx.snap.config.humanGm ?? false;
  const narrate = () => void ctx.backend.postMessage({ campaignId: ctx.snap.campaignId, channel: 'ic', role: 'narrator', kind: 'msg', authorId: ctx.me.id, authorName: 'Director', text: text.trim(), visibility: 'public', recipientId: null, chapter: ctx.snap.config.chapter }).then(ctx.close).catch((e: Error) => setMsg(e.message));
  if (ctx.remote) return <Modal title="Narrar yo" onClose={ctx.close}><p className="text-sm text-mute">Disponible en partidas locales: una persona narra y las demás juegan en la misma mesa.</p></Modal>;
  return (
    <Modal title="Narrar yo" onClose={ctx.close}>
      <Toggle label="Narrador humano" hint="La IA no interviene ni gasta clave" value={on} onChange={(v) => ctx.patchConfig({ humanGm: v })} />
      <AutoTextarea className="mt-3 min-h-32" value={text} onChange={setText} placeholder="La puerta cede y…" aria-label="Escena" />
      <button className="btn-primary mt-3 w-full" disabled={!text.trim()} onClick={narrate}>Publicar escena</button>
      {msg && <p className="mt-2 text-xs text-mute" role="status">{msg}</p>}
    </Modal>
  );
}
