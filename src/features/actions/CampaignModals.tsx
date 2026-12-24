import { useState } from 'react';
import { addQuest, pinFact, recap, setQuest, type Quest } from '@/core/campaignNotes';
import { addCoins, addItem, describePack, setBonus, type Pack } from '@/core/inventory';
import { WARES, buy, sell, sellPrice } from '@/core/shop';
import { TRAITS, TRAIT_LABEL } from '@/core/schemas/state';
import { loadPack, packKey } from '@/services/pack';
import { saveJson } from '@/services/storage/prefs';
import { Modal } from '@/ui/kit';
import type { ActionCtx } from './types';

export function PinnedModal({ ctx }: { ctx: ActionCtx }) {
  const pinned = ctx.snap.config.pinned ?? [];
  const [text, setText] = useState('');
  return (
    <Modal title="Memoria fijada" onClose={ctx.close}>
      <p className="mb-2 text-xs text-mute">El Director lee estos hechos en cada turno y no puede contradecirlos.</p>
      {pinned.map((f) => (
        <div key={f} className="card mb-2 flex items-center gap-2 !p-3">
          <span className="min-w-0 flex-1 text-sm">{f}</span>
          <button className="chip" aria-label={`Olvidar: ${f}`} onClick={() => ctx.patchConfig({ pinned: pinned.filter((x) => x !== f) })}>Quitar</button>
        </div>
      ))}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); ctx.patchConfig({ pinned: pinFact(pinned, text) }); setText(''); }}>
        <input className="input !py-2" value={text} maxLength={200} onChange={(e) => setText(e.target.value)} placeholder="La reina es zurda" aria-label="Hecho nuevo" />
        <button className="btn" type="submit" disabled={!text.trim()}>Fijar</button>
      </form>
    </Modal>
  );
}

export function QuestsModal({ ctx }: { ctx: ActionCtx }) {
  const quests = ctx.snap.config.quests ?? [];
  const [title, setTitle] = useState('');
  const [owner, setOwner] = useState('');
  const mark = (q: Quest, status: Quest['status']) => ctx.patchConfig({ quests: setQuest(quests, q.id, q.status === status ? 'abierta' : status) });
  return (
    <Modal title="Misiones" onClose={ctx.close}>
      {!quests.length && <p className="narr narr-i mb-3 text-mute">Aún no hay misiones apuntadas.</p>}
      {quests.map((q) => (
        <div key={q.id} className="card mb-2 !p-3">
          <p className={q.status === 'abierta' ? '' : 'text-mute line-through'}>{q.title}</p>
          {q.owner && <p className="text-xs text-mute">Objetivo personal de {q.owner}</p>}
          <div className="mt-2 flex gap-2">
            <button className={`chip ${q.status === 'cumplida' ? 'chip-on' : ''}`} aria-pressed={q.status === 'cumplida'} onClick={() => mark(q, 'cumplida')}>Cumplida</button>
            <button className={`chip ${q.status === 'fallida' ? 'chip-on' : ''}`} aria-pressed={q.status === 'fallida'} onClick={() => mark(q, 'fallida')}>Fallida</button>
            <button className="chip ml-auto" aria-label={`Borrar ${q.title}`} onClick={() => ctx.patchConfig({ quests: quests.filter((x) => x.id !== q.id) })}>Borrar</button>
          </div>
        </div>
      ))}
      <div className="mb-2 flex flex-wrap gap-2" role="group" aria-label="De quién es">
        {['', ...ctx.snap.characters.map((c) => c.name)].map((n) => <button key={n} type="button" className={`chip ${owner === n ? 'chip-on' : ''}`} aria-pressed={owner === n} onClick={() => setOwner(n)}>{n || 'De la mesa'}</button>)}
      </div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); ctx.patchConfig({ quests: addQuest(quests, crypto.randomUUID(), title, owner) }); setTitle(''); }}>
        <input className="input !py-2" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="Encontrar al molinero" aria-label="Misión nueva" />
        <button className="btn" type="submit" disabled={!title.trim()}>Añadir</button>
      </form>
    </Modal>
  );
}

export function RecapModal({ ctx }: { ctx: ActionCtx }) {
  const parts = recap(ctx.snap.messages);
  return (
    <Modal title="Anteriormente en…" onClose={ctx.close}>
      {!parts.length && <p className="narr narr-i text-mute">La historia todavía no ha empezado.</p>}
      {parts.map((p, i) => (
        <section key={i} className="mb-4">
          <p className="label">{p.title}</p>
          <p className="narr">{p.text}</p>
        </section>
      ))}
    </Modal>
  );
}

export function InventoryModal({ ctx }: { ctx: ActionCtx }) {
  const owners = ctx.snap.characters;
  const [who, setWho] = useState(ctx.active?.id ?? owners[0]?.id ?? '');
  const key = packKey(ctx.snap.campaignId, who);
  const [, redraw] = useState(0);
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  const pack = loadPack(ctx.snap.campaignId, who);
  const commit = (next: Pack) => {
    saveJson(key, next);
    setMsg('');
    redraw((n) => n + 1);
  };
  const owner = owners.find((c) => c.id === who);
  if (!owner) return <Modal title="Inventario" onClose={ctx.close}><p className="text-sm text-mute">No hay personajes en esta campaña.</p></Modal>;
  return (
    <Modal title="Inventario" onClose={ctx.close}>
      {owners.length > 1 && <div className="mb-3 flex flex-wrap gap-2">{owners.map((c) => <button key={c.id} className={`chip ${c.id === who ? 'chip-on' : ''}`} aria-pressed={c.id === who} onClick={() => setWho(c.id)}>{c.name}</button>)}</div>}
      <div className="mb-3 flex items-center gap-2">
        <span className="flex-1 text-sm">{pack.coins} monedas</span>
        {[-10, -1, 1, 10].map((n) => <button key={n} className="chip" aria-label={`${n > 0 ? 'Sumar' : 'Restar'} ${Math.abs(n)} monedas`} onClick={() => commit(addCoins(pack, n))}>{n > 0 ? `+${n}` : n}</button>)}
      </div>
      {pack.items.map((i) => (
        <div key={i.name} className="mb-2 flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-sm">{i.name} {i.qty > 1 && <span className="text-mute">×{i.qty}</span>}</span>
          <button className={`chip ${i.bonus ? 'chip-on' : ''}`} aria-label={`Efecto de ${i.name}`} onClick={() => { const at = i.bonus ? TRAITS.indexOf(i.bonus.trait) + 1 : 0; commit(setBonus(pack, i.name, TRAITS[at] ? { trait: TRAITS[at], value: 1 } : undefined)); }}>{i.bonus ? `+${i.bonus.value} ${TRAIT_LABEL[i.bonus.trait]}` : 'Efecto'}</button>
          <button className="chip" aria-label={`Quitar uno de ${i.name}`} onClick={() => commit(addItem(pack, i.name, -1))}>−1</button>
          <button className="chip" aria-label={`Añadir uno de ${i.name}`} onClick={() => commit(addItem(pack, i.name, 1))}>+1</button>
        </div>
      ))}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); commit(addItem(pack, name)); setName(''); }}>
        <input className="input !py-2" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Cuerda, antorcha…" aria-label="Objeto nuevo" />
        <button className="btn" type="submit" disabled={!name.trim()}>Añadir</button>
      </form>
      <details className="mt-3 rounded-2xl border border-line p-3">
        <summary className="label !mb-0 cursor-pointer">Tienda</summary>
        <div className="mt-2 flex flex-wrap gap-2">
          {WARES.map((w) => <button key={w.name} className="chip" disabled={pack.coins < w.price} onClick={() => commit(buy(pack, w.name))}>{w.name} · {w.price}</button>)}
        </div>
        {pack.items.length > 0 && <p className="label mt-3">Vender</p>}
        <div className="flex flex-wrap gap-2">
          {pack.items.map((i) => <button key={i.name} className="chip" onClick={() => commit(sell(pack, i.name))}>{i.name} · +{sellPrice(i.name)}</button>)}
        </div>
      </details>
      <button className="chip mt-3" onClick={() => void ctx.post(describePack(owner.name, pack), null, 'ooc').then(() => setMsg('Enviado a la mesa.')).catch((e: Error) => setMsg(e.message))}>Contar a la mesa</button>
      {msg && <p className="mt-2 text-xs text-mute" role="status">{msg}</p>}
    </Modal>
  );
}
