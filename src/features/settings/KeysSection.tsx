import { useState } from 'react';
import { KeyRing } from '@/core/gemini/keys';
import { keyRing, useRuntime } from '@/store/runtime';

export function KeysSection() {
  const [, force] = useState(0);
  const [val, setVal] = useState('');
  const [err, setErr] = useState('');
  const refresh = () => { useRuntime.getState().refreshKeys(); force((n) => n + 1); };
  const add = () => {
    try { keyRing.add(val); setVal(''); setErr(''); refresh(); } catch (e) { setErr((e as Error).message); }
  };
  return (
    <div className="card">
      <h3 className="mb-1 font-semibold">API Keys de Gemini (solo en este móvil)</h3>
      <p className="mb-2 text-xs text-mute">Nunca se suben a Supabase ni las ve nadie. La primera es la principal; si agota su cuota (429) se rota a la siguiente. Consíguela gratis en aistudio.google.com.</p>
      {keyRing.list().map((k, i) => (
        <div key={k.id} className="mb-1 flex items-center justify-between text-sm">
          <span>{i === 0 ? '(principal) ' : ''}{k.label} <span className="text-mute">{KeyRing.mask(k.key)}</span>{keyRing.isCoolingDown(k.id) ? ' (en pausa)' : ''}</span>
          <button className="text-danger" onClick={() => { keyRing.remove(k.id); refresh(); }}>Quitar</button>
        </div>
      ))}
      <div className="mt-2 flex gap-2">
        <input className="input" type="password" autoComplete="off" value={val} onChange={(e) => setVal(e.target.value)} placeholder="Pega tu API Key" />
        <button className="btn-primary" onClick={add}>Añadir</button>
      </div>
      {err && <p className="mt-1 text-xs text-danger">{err}</p>}
    </div>
  );
}
