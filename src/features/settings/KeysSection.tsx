import { useEffect, useState } from 'react';
import { geminiGenerate } from '@/core/gemini/client';
import { KeyRing, keySummary, type KeyStatus } from '@/core/gemini/keys';
import { testKey } from '@/core/gemini/keytest';
import { keyRing, useRuntime } from '@/store/runtime';
import { useSettings } from '@/store/settings';
import { IconCheck, IconDown, IconEdit, IconKey, IconPower, IconTrash, IconUp } from '@/ui/icons';

const STATUS_LABEL: Record<KeyStatus, string> = { activa: 'Activa', pausa: 'En pausa por límite', invalida: 'Inválida', desactivada: 'Desactivada' };
const STATUS_TONE: Record<KeyStatus, string> = { activa: 'text-good', pausa: 'text-world', invalida: 'text-danger', desactivada: 'text-mute' };
const fmt = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

/** Gestor local de API Keys de Gemini (BYOK): etiquetas, estado, prueba, prioridad y asignación por uso. */
export function KeysSection() {
  const fastModel = useSettings((s) => s.fastModel);
  const [, tick] = useState(0);
  const [label, setLabel] = useState('');
  const [val, setVal] = useState('');
  const [err, setErr] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [results, setResults] = useState<Record<string, string>>({});
  const [testing, setTesting] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const keys = keyRing.list();
  const assign = keyRing.getAssignment();
  const refresh = () => {
    useRuntime.getState().refreshKeys();
    tick((n) => n + 1);
  };
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000); // cuenta atrás de las pausas
    return () => clearInterval(t);
  }, []);

  const add = () => {
    try {
      keyRing.add(val, label);
      setVal('');
      setLabel('');
      setErr('');
      refresh();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  const test = async (id: string) => {
    setTesting(id);
    const r = await testKey(keyRing, id, geminiGenerate, fastModel);
    setResults((x) => ({ ...x, [id]: r.message }));
    setTesting(null);
    refresh();
  };
  const select = (usage: 'text' | 'image', empty: string) => (
    <label className="mt-3 block">
      <span className="label">{usage === 'text' ? 'Clave para narración y texto' : 'Clave para imágenes'}</span>
      <select className="input" value={assign[usage] ?? ''} onChange={(e) => { keyRing.setAssignment(usage, e.target.value || null); refresh(); }}>
        <option value="">{empty}</option>
        {keys.map((k) => <option key={k.id} value={k.id}>{k.label} · {KeyRing.mask(k.key)}</option>)}
      </select>
    </label>
  );

  return (
    <div className="card">
      <button type="button" className="flex w-full items-center justify-between gap-3 text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="font-semibold">Claves de Gemini</span>
        <span className="flex items-center gap-2 text-sm text-mute">{keySummary(keyRing)}{open ? <IconUp size={14} /> : <IconDown size={14} />}</span>
      </button>
      {open && (
      <div className="mt-3">
      <p className="mb-3 text-xs text-mute">Se guardan solo en este dispositivo. El orden es la prioridad. Consíguelas gratis en aistudio.google.com.</p>

      {keys.length === 0 && <p className="narr narr-i text-mute">Aún no hay ninguna clave.</p>}
      {keys.map((k, i) => {
        const st = keyRing.status(k.id);
        return (
          <div key={k.id} className="mb-3 rounded-2xl border border-line p-3">
            <div className="flex items-center gap-2">
              <IconKey size={16} className="shrink-0 text-mute" />
              {editing === k.id ? (
                <input className="input !py-1.5" value={draft} autoFocus maxLength={40} onChange={(e) => setDraft(e.target.value)} onBlur={() => { keyRing.rename(k.id, draft); setEditing(null); refresh(); }} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
              ) : (
                <button className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => { setEditing(k.id); setDraft(k.label); }} aria-label={`Renombrar ${k.label}`}>
                  <span className="truncate text-[15px]">{k.label}</span><IconEdit size={13} className="shrink-0 text-mute" />
                </button>
              )}
              <span className="shrink-0 text-xs text-mute">{KeyRing.mask(k.key)}</span>
            </div>
            <p className={`mt-1.5 text-[11px] uppercase tracking-[0.14em] ${STATUS_TONE[st]}`}>
              {i === 0 && st === 'activa' ? 'Prioritaria · ' : ''}{STATUS_LABEL[st]}{st === 'pausa' ? ` · vuelve en ${fmt(keyRing.cooldownLeftMs(k.id))}` : ''}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button className="chip flex items-center gap-1.5" disabled={testing === k.id} onClick={() => void test(k.id)}><IconCheck size={13} />{testing === k.id ? 'Probando…' : 'Probar clave'}</button>
              <button className="chip flex items-center gap-1.5" onClick={() => { keyRing.setEnabled(k.id, k.enabled === false); refresh(); }}><IconPower size={13} />{k.enabled === false ? 'Activar' : 'Desactivar'}</button>
              <button className="chip p-1.5" aria-label="Subir prioridad" disabled={i === 0} onClick={() => { keyRing.move(k.id, -1); refresh(); }}><IconUp size={14} /></button>
              <button className="chip p-1.5" aria-label="Bajar prioridad" disabled={i === keys.length - 1} onClick={() => { keyRing.move(k.id, 1); refresh(); }}><IconDown size={14} /></button>
              <button className={`chip ml-auto flex items-center gap-1.5 ${confirm === k.id ? 'border-danger text-danger' : ''}`} onClick={() => { if (confirm === k.id) { keyRing.remove(k.id); setConfirm(null); refresh(); } else setConfirm(k.id); }}><IconTrash size={13} />{confirm === k.id ? 'Confirmar' : 'Eliminar'}</button>
            </div>
            {results[k.id] && <p className="mt-2 text-xs text-mute">{results[k.id]}</p>}
          </div>
        );
      })}

      {keys.length > 0 && (
        <>
          {select('text', 'Automática por prioridad')}
          {select('image', 'La misma que texto')}
        </>
      )}

      <div className="mt-4 space-y-2 border-t border-line pt-4">
        <span className="label">Añadir clave</span>
        <input className="input" value={label} maxLength={40} onChange={(e) => setLabel(e.target.value)} placeholder="Etiqueta (ej. Pro Principal, Cuenta 2, Respaldo)" />
        <div className="flex gap-2">
          <input className="input" type="password" autoComplete="off" value={val} onChange={(e) => setVal(e.target.value)} placeholder="Pega tu API Key" />
          <button className="btn-primary" onClick={add}>Añadir</button>
        </div>
        {err && <p className="text-xs text-danger">{err}</p>}
      </div>
      </div>
      )}
    </div>
  );
}
