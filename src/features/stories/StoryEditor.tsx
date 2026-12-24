import { useState } from 'react';
import { TRAITS, TRAIT_LABEL } from '@/core/schemas/state';
import type { StoryCartridge, StoryChoice } from '@/core/schemas/story';
import { addChoice, addNode, removeNode, setChoice, storyProblems, updateNode } from '@/core/stories/edit';
import { SETTINGS } from '@/core/templates';
import { saveAndShare } from '@/services/storage/files';
import { AutoTextarea } from '@/ui/AutoTextarea';
import { Disclosure } from '@/ui/Disclosure';
import { Field, Modal } from '@/ui/kit';
import { saveDraft } from './drafts';
import { saveStory } from './library';
import { PublishModal } from './PublishModal';

const ENDINGS = [['', 'Sigue'], ['victory', 'Victoria'], ['neutral', 'Agridulce'], ['defeat', 'Derrota']] as const;

function Target({ cart, value, label, onChange }: { cart: StoryCartridge; value: string; label: string; onChange: (id: string) => void }) {
  return (
    <label className="mb-2 block text-xs text-mute">{label}
      <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>{Object.values(cart.nodes).map((n) => <option key={n.id} value={n.id}>{n.title || n.id}</option>)}</select>
    </label>
  );
}

function ChoiceForm({ cart, choice, onChange }: { cart: StoryCartridge; choice: StoryChoice; onChange: (p: Partial<StoryChoice> | null) => void }) {
  const ck = choice.check;
  const to = choice.next ?? ck?.onSuccess ?? cart.startNodeId;
  return (
    <div className="card mb-2 !p-3">
      <input className="input mb-2" value={choice.label} maxLength={200} onChange={(e) => onChange({ label: e.target.value })} aria-label="Texto de la opción" />
      <div className="mb-2 flex gap-2">
        <button className={`chip flex-1 ${ck ? '' : 'chip-on'}`} aria-pressed={!ck} onClick={() => onChange({ check: undefined, next: to })}>Camino directo</button>
        <button className={`chip flex-1 ${ck ? 'chip-on' : ''}`} aria-pressed={!!ck} onClick={() => !ck && onChange({ next: undefined, check: { stat: 'temple', dc: 12, label: 'Tirada', onSuccess: to, onFail: to } })}>Con tirada</button>
      </div>
      {ck ? (
        <>
          <div className="mb-2 grid grid-cols-2 gap-2">
            <select className="input" value={ck.stat} aria-label="Rasgo" onChange={(e) => onChange({ check: { ...ck, stat: e.target.value as typeof ck.stat } })}>{TRAITS.map((t) => <option key={t} value={t}>{TRAIT_LABEL[t]}</option>)}</select>
            <input className="input" type="number" min={2} max={30} value={ck.dc} aria-label="Dificultad" onChange={(e) => onChange({ check: { ...ck, dc: Math.max(2, Math.min(30, Math.trunc(Number(e.target.value)) || 2)) } })} />
          </div>
          <Target cart={cart} label="Si lo consigue" value={ck.onSuccess} onChange={(id) => onChange({ check: { ...ck, onSuccess: id } })} />
          <Target cart={cart} label="Si falla" value={ck.onFail} onChange={(id) => onChange({ check: { ...ck, onFail: id } })} />
        </>
      ) : <Target cart={cart} label="Lleva a" value={to} onChange={(id) => onChange({ next: id })} />}
      <button className="chip" onClick={() => onChange(null)}>Quitar opción</button>
    </div>
  );
}

/** Editor visual de libros-juego. El borrador se guarda solo; solo entra en «Mis historias» si se puede jugar. */
export function StoryEditor({ initial, onClose, onSaved }: { initial: StoryCartridge; onClose: () => void; onSaved: () => void }) {
  const [cart, setCart] = useState(initial);
  const [at, setAt] = useState(initial.startNodeId);
  const [msg, setMsg] = useState('');
  const [publish, setPublish] = useState(false);
  const commit = (c: StoryCartridge) => { setCart(c); saveDraft(c); setMsg(''); };
  const node = cart.nodes[at] ?? cart.nodes[cart.startNodeId]!;
  const problems = storyProblems(cart);
  const play = () => void saveStory(cart, 'imported').then(() => { onSaved(); onClose(); }).catch((e: Error) => setMsg(e.message));
  return (
    <Modal title="Editor de historias" onClose={onClose}>
      <Disclosure title="Datos de la historia">
        <Field label="Título"><input className="input" value={cart.title} maxLength={120} onChange={(e) => commit({ ...cart, title: e.target.value })} /></Field>
        <Field label="Resumen"><AutoTextarea value={cart.summary} onChange={(v) => commit({ ...cart, summary: v })} /></Field>
        <Field label="Mundo"><select className="input" value={cart.settingId} onChange={(e) => commit({ ...cart, settingId: e.target.value })}>{SETTINGS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
      </Disclosure>
      <p className="label mt-3">Escenas</p>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {Object.values(cart.nodes).map((n) => <button key={n.id} className={`chip ${n.id === node.id ? 'chip-on' : ''}`} aria-pressed={n.id === node.id} onClick={() => setAt(n.id)}>{n.title || n.id}{n.ending ? ' · final' : ''}</button>)}
        <button className="chip border-dashed" onClick={() => { const r = addNode(cart, 'Escena nueva'); commit(r.cart); setAt(r.id); }}>+ Escena</button>
      </div>
      <Field label="Título de la escena"><input className="input" value={node.title ?? ''} maxLength={120} onChange={(e) => commit(updateNode(cart, node.id, { title: e.target.value }))} /></Field>
      <Field label="Texto"><AutoTextarea value={node.text} onChange={(v) => commit(updateNode(cart, node.id, { text: v }))} /></Field>
      <div className="mb-3 flex gap-2">{ENDINGS.map(([id, label]) => <button key={id} className={`chip flex-1 ${(node.ending ?? '') === id ? 'chip-on' : ''}`} aria-pressed={(node.ending ?? '') === id} onClick={() => commit(updateNode(cart, node.id, id ? { ending: id, choices: [] } : { ending: undefined }))}>{label}</button>)}</div>
      {!node.ending && node.choices.map((c, i) => <ChoiceForm key={c.id} cart={cart} choice={c} onChange={(p) => commit(setChoice(cart, node.id, i, p))} />)}
      {!node.ending && node.choices.length < 8 && <button className="btn mb-3 w-full" onClick={() => { const r = addNode(cart, 'Escena nueva'); commit(addChoice(r.cart, node.id, r.id)); }}>Añadir opción con escena nueva</button>}
      {node.id !== cart.startNodeId && <button className="chip mb-3" onClick={() => { commit(removeNode(cart, node.id)); setAt(cart.startNodeId); }}>Borrar esta escena</button>}
      {problems.length > 0 && <div className="card mb-3 !border-danger/50 !p-3" role="status">{problems.slice(0, 5).map((p) => <p key={p} className="text-xs">{p}</p>)}</div>}
      <div className="flex gap-2">
        <button className="btn-primary flex-1" disabled={problems.length > 0} onClick={play}>Guardar en Mis historias</button>
        <button className="btn" disabled={problems.length > 0} onClick={() => void saveAndShare(`${cart.id}.btstory.json`, JSON.stringify(cart, null, 1)).catch((e: Error) => setMsg(e.message))}>Exportar</button>
      </div>
      <button className="btn mt-2 w-full" disabled={problems.length > 0} onClick={() => setPublish(true)}>Publicar en la biblioteca</button>
      {publish && <PublishModal cart={cart} onClose={() => setPublish(false)} />}
      {msg && <p className="mt-2 text-xs text-danger" role="alert">{msg}</p>}
    </Modal>
  );
}
