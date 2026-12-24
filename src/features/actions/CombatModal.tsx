import { useState } from 'react';
import { EMPTY_COMBAT, activeFighter, addEffect, addFighter, annotate, damage, describeCombat, isDown, nextTurn, removeFighter, rest, type Combat } from '@/core/initiative';
import { loadJson, saveJson } from '@/services/storage/prefs';
import { Modal } from '@/ui/kit';
import { BestiaryPanel, TurnTimer } from './CombatExtras';
import { ShareRow } from './ShareRow';
import type { ActionCtx } from './types';

/** Iniciativa, asaltos y puntos de golpe de la campaña (se guarda en este dispositivo). */
export function CombatModal({ ctx }: { ctx: ActionCtx }) {
  const key = `bt.combat.${ctx.snap.campaignId}`;
  const [combat, setCombat] = useState<Combat>(() => loadJson(key, EMPTY_COMBAT));
  const [form, setForm] = useState({ name: '', initiative: '', hp: '' });
  const [msg, setMsg] = useState('');
  const commit = (next: Combat) => {
    setCombat(next);
    saveJson(key, next);
    setMsg('');
  };
  const add = (name: string, initiative: number, maxHp: number) => commit(addFighter(combat, { id: crypto.randomUUID(), name, initiative, maxHp }));
  const missing = ctx.snap.characters.filter((c) => !combat.fighters.some((f) => f.name === c.name));
  const active = activeFighter(combat)?.id;

  return (
    <Modal title={`Combate · asalto ${combat.round}`} onClose={ctx.close}>
      {combat.fighters.length > 0 && <TurnTimer key={`${combat.round}.${active}`} />}
      {combat.fighters.map((f) => (
        <div key={f.id} className={`card mb-2 !p-3 ${f.id === active ? '!border-world/60' : ''} ${isDown(f) ? 'opacity-50' : ''}`} aria-current={f.id === active ? 'true' : undefined}>
          <div className="flex items-center gap-2">
            <span className="w-8 shrink-0 text-center text-lg font-semibold tabular-nums">{f.initiative}</span>
            <span className="min-w-0 flex-1 truncate">{f.name}</span>
            {f.maxHp > 0 && <span className="text-sm tabular-nums text-mute">{f.hp}/{f.maxHp}</span>}
            <button className="chip" aria-label={`Quitar a ${f.name}`} onClick={() => commit(removeFighter(combat, f.id))}>Quitar</button>
          </div>
          <div className="mt-2 flex gap-1">
            {f.maxHp > 0 && [-5, -1, 1, 5].map((n) => <button key={n} className="chip" aria-label={`${n < 0 ? 'Quitar' : 'Curar'} ${Math.abs(n)} a ${f.name}`} onClick={() => commit(damage(combat, f.id, -n))}>{n > 0 ? `+${n}` : n}</button>)}
            <input className="input !py-1" value={f.note} onChange={(e) => commit(annotate(combat, f.id, e.target.value))} placeholder="Estado" aria-label={`Estado de ${f.name}`} />
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1 text-xs">
            {f.effects?.map((e) => <span key={e.name} className="chip">{e.name} · {e.rounds}</span>)}
            <button className="chip" aria-label={`Añadir estado temporal a ${f.name}`} onClick={() => { const raw = window.prompt('Estado y asaltos (p. ej. Envenenado 3)'); const m = raw && /^(.*?)\s*(\d*)$/.exec(raw.trim()); if (m) commit(addEffect(combat, f.id, m[1]!, Number(m[2]) || 1)); }}>+ Estado</button>
          </div>
        </div>
      ))}
      {combat.fighters.length > 0 && (
        <div className="mb-3 flex gap-2">
          <button className="btn-primary flex-1" onClick={() => commit(nextTurn(combat))}>Siguiente turno</button>
          <button className="btn" onClick={() => void ctx.post(describeCombat(combat), null, 'ooc').then(() => setMsg('Estado enviado a la mesa.')).catch((e: Error) => setMsg(e.message))}>Contar a la mesa</button>
        </div>
      )}
      <form className="grid grid-cols-[1fr_4rem_4rem_auto] gap-2" onSubmit={(e) => { e.preventDefault(); add(form.name, Number(form.initiative), Number(form.hp)); setForm({ name: '', initiative: '', hp: '' }); }}>
        <input className="input !py-2" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nombre" aria-label="Nombre" />
        <input className="input !px-2 !py-2" value={form.initiative} inputMode="numeric" onChange={(e) => setForm({ ...form, initiative: e.target.value })} placeholder="Ini" aria-label="Iniciativa" />
        <input className="input !px-2 !py-2" value={form.hp} inputMode="numeric" onChange={(e) => setForm({ ...form, hp: e.target.value })} placeholder="PG" aria-label="Puntos de golpe" />
        <button className="btn" type="submit" disabled={!form.name.trim()}>Añadir</button>
      </form>
      <div className="mt-2 flex flex-wrap gap-2">
        {missing.map((c) => <button key={c.id} className="chip" onClick={() => add(c.name, 1 + Math.floor(Math.random() * 20), 10)}>Añadir a {c.name}</button>)}
        {combat.fighters.length > 0 && <button className="chip" onClick={() => { if (window.confirm('¿Terminar el combate y vaciar la lista?')) commit(EMPTY_COMBAT); }}>Terminar combate</button>}
      </div>
      {combat.fighters.some((f) => f.maxHp > 0) && (
        <div className="mt-2 flex gap-2">
          <button className="chip" onClick={() => commit(rest(combat, 'corto'))}>Descanso corto (mitad de PG)</button>
          <button className="chip" onClick={() => commit(rest(combat, 'largo'))}>Descanso largo</button>
        </div>
      )}
      <ShareRow ctx={ctx} name="combate" data={combat} onLoad={(d) => commit({ ...EMPTY_COMBAT, ...(d as Combat) })} />
      <BestiaryPanel combat={combat} players={ctx.snap.characters.map((c) => c.name)} onChange={commit} />
      {msg && <p className="mt-2 text-xs text-mute" role="status">{msg}</p>}
    </Modal>
  );
}
