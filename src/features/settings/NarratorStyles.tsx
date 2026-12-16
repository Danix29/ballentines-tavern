import { useState } from 'react';
import { useSettings } from '@/store/settings';
import { IconTrash } from '@/ui/icons';

/** Biblioteca editable de estilos de narrador: se elige uno al crear la campaña y se inyecta en el prompt. */
export function NarratorStyles() {
  const styles = useSettings((s) => s.narratorStyles);
  const set = useSettings((s) => s.set);
  const [name, setName] = useState('');
  const [prompt, setPrompt] = useState('');
  const upd = (id: string, p: Partial<{ name: string; prompt: string }>) => set({ narratorStyles: styles.map((s) => (s.id === id ? { ...s, ...p } : s)) });
  return (
    <div className="card">
      <h3 className="display text-2xl">Estilos del narrador</h3>
      <p className="mb-3 mt-1 text-xs text-mute">Se eligen al crear una campaña y guían el tono de la narración.</p>
      {styles.map((s) => (
        <div key={s.id} className="mb-3 rounded-2xl border border-line p-3">
          <div className="flex items-center gap-2"><input className="input !py-2" value={s.name} onChange={(e) => upd(s.id, { name: e.target.value })} aria-label="Nombre del estilo" /><button className="p-2 text-mute" aria-label="Eliminar estilo" onClick={() => set({ narratorStyles: styles.filter((x) => x.id !== s.id) })}><IconTrash size={16} /></button></div>
          <textarea className="input mt-2 min-h-16 text-sm" value={s.prompt} onChange={(e) => upd(s.id, { prompt: e.target.value })} aria-label="Instrucciones del estilo" />
        </div>
      ))}
      <input className="input mb-2" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre del nuevo estilo" />
      <textarea className="input min-h-16 text-sm" value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Cómo debe narrar: ritmo, vocabulario, tono…" />
      <button className="btn-primary mt-2 w-full" disabled={!name.trim() || !prompt.trim()} onClick={() => { set({ narratorStyles: [...styles, { id: crypto.randomUUID(), name: name.trim(), prompt: prompt.trim() }] }); setName(''); setPrompt(''); }}>Añadir estilo</button>
    </div>
  );
}
