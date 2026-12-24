import { useEffect, useState } from 'react';
import { EMPTY_BESTIARY, joinCombat, saveCreature, saveEncounter, type Bestiary } from '@/core/bestiary';
import type { Combat } from '@/core/initiative';
import { TIMER_OPTIONS, secondsLeft } from '@/core/turnTimer';
import { loadJson, saveJson } from '@/services/storage/prefs';

/** Cuenta atrás del turno; se monta de nuevo en cada turno (`key`) y solo hay reloj mientras corre. */
export function TurnTimer() {
  const [limit, setLimit] = useState(() => loadJson('bt.combat.timer', 0));
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [now, setNow] = useState(startedAt);
  const left = secondsLeft(startedAt, limit, now);
  const running = left !== null && left > 0;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);
  const choose = (seconds: number) => {
    const t = Date.now();
    setLimit(seconds);
    setStartedAt(t);
    setNow(t);
    saveJson('bt.combat.timer', seconds);
  };
  return (
    <div className="mb-3 flex items-center gap-2">
      <span className="label !mb-0">Reloj</span>
      {TIMER_OPTIONS.map((s) => <button key={s} className={`chip ${limit === s ? 'chip-on' : ''}`} aria-pressed={limit === s} onClick={() => choose(s)}>{s ? `${s} s` : 'No'}</button>)}
      {left !== null && <span className={`ml-auto tabular-nums ${left ? '' : 'text-red-300'}`} role="timer">{left ? `${left} s` : '¡Tiempo!'}</span>}
    </div>
  );
}

/** Criaturas y encuentros guardados en este dispositivo, comunes a todas las campañas. */
export function BestiaryPanel({ combat, players, onChange }: { combat: Combat; players: string[]; onChange: (c: Combat) => void }) {
  const [book, setBook] = useState<Bestiary>(() => loadJson('bt.bestiary', EMPTY_BESTIARY));
  const [name, setName] = useState('');
  const commit = (next: Bestiary) => {
    setBook(next);
    saveJson('bt.bestiary', next);
  };
  const foes = combat.fighters.filter((f) => !players.includes(f.name));
  return (
    <details className="mt-3 rounded-2xl border border-line p-3">
      <summary className="label !mb-0 cursor-pointer">Bestiario y encuentros</summary>
      <div className="mt-2 flex flex-wrap gap-2">
        {book.creatures.map((c) => <button key={c.name} className="chip" onClick={() => onChange(joinCombat(combat, [c], () => crypto.randomUUID()))}>{c.name}{c.hp ? ` · ${c.hp} PG` : ''}</button>)}
        {foes.map((f) => <button key={f.id} className="chip border-dashed" onClick={() => commit(saveCreature(book, { name: f.name, hp: f.maxHp, bonus: 0 }))}>Guardar {f.name}</button>)}
      </div>
      {book.encounters.map((e) => (
        <div key={e.name} className="mt-2 flex gap-2">
          <button className="chip flex-1 text-left" onClick={() => onChange(joinCombat(combat, e.creatures, () => crypto.randomUUID()))}>{e.name} · {e.creatures.length}</button>
          <button className="chip" aria-label={`Borrar encuentro ${e.name}`} onClick={() => commit({ ...book, encounters: book.encounters.filter((x) => x.name !== e.name) })}>Borrar</button>
        </div>
      ))}
      {foes.length > 0 && (
        <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); commit(saveEncounter(book, name, combat, players)); setName(''); }}>
          <input className="input !py-2" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Nombre del encuentro" aria-label="Nombre del encuentro" />
          <button className="btn" type="submit" disabled={!name.trim()}>Guardar</button>
        </form>
      )}
      {!book.creatures.length && !book.encounters.length && !foes.length && <p className="mt-2 text-xs text-mute">Añade un enemigo al combate y podrás guardarlo aquí.</p>}
    </details>
  );
}
