import { useState } from 'react';
import { addMacro, parseMacros, type DiceMacro } from '@/core/macros';
import { kv } from '@/services/storage/prefs';
import type { BasicDie } from './tray';

const KEY = 'bt.dice.macros';

/** Fila de tiradas guardadas: un toque carga sus dados y su modificador. */
export function DiceMacros({ tray, modifier, onLoad }: { tray: BasicDie[]; modifier: number; onLoad: (m: DiceMacro) => void }) {
  const [list, setList] = useState(() => parseMacros(kv.getItem(KEY)));
  const [name, setName] = useState('');
  const commit = (next: DiceMacro[]) => {
    setList(next);
    kv.setItem(KEY, JSON.stringify(next));
  };
  return (
    <details className="rounded-2xl border border-line p-3">
      <summary className="label !mb-0 cursor-pointer">Tiradas guardadas ({list.length})</summary>
      {list.map((m) => (
        <div key={m.id} className="mt-2 flex items-center gap-2">
          <button className="chip flex-1 text-left" onClick={() => onLoad(m)}>{m.name} · {m.tray.join(' ')}{m.modifier ? ` ${m.modifier > 0 ? '+' : ''}${m.modifier}` : ''}</button>
          <button className="chip" aria-label={`Borrar ${m.name}`} onClick={() => commit(list.filter((x) => x.id !== m.id))}>Borrar</button>
        </div>
      ))}
      <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); commit(addMacro(list, { id: crypto.randomUUID(), name, tray, modifier })); setName(''); }}>
        <input className="input !py-2" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder="Nombre (p. ej. Espada)" aria-label="Nombre de la tirada" />
        <button className="btn" type="submit" disabled={!name.trim() || !tray.length}>Guardar</button>
      </form>
    </details>
  );
}
