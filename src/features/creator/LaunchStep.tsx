import { flag } from '@/core/flags';
import { RULE_ENGINES, type SystemId } from '@/core/rules/engine';
import { useSettings } from '@/store/settings';

export type PlayMode = 'solo' | 'passplay' | 'hibrido' | 'directo' | 'asincrono';
export type Length = 'breve' | 'media' | 'extensa';
const MODES: { id: PlayMode; label: string; hint: string; online?: boolean }[] = [
  { id: 'solo', label: 'Solitario', hint: 'Tú y el Director, sin conexión' },
  { id: 'passplay', label: 'Pass & Play', hint: 'Varios amigos en un mismo móvil' },
  { id: 'hibrido', label: 'Online · Híbrido', hint: 'Tiempo real con quien esté conectado; los demás se ponen al día después', online: true },
  { id: 'directo', label: 'Online · En Directo', hint: 'El Director responde a cada acción al momento', online: true },
  { id: 'asincrono', label: 'Online · Esperar a todos', hint: 'La ronda se resuelve cuando responden todos', online: true },
];
const available = (id: PlayMode) => (id === 'passplay' ? flag('passPlay') : id === 'directo' || id === 'hibrido' ? flag('liveMode') : id === 'asincrono' ? flag('asyncMode') : true);

export interface TableOptions { length: Length; system: SystemId; styleId: string; mode: PlayMode; saveWorld: boolean }

/** Opciones de la mesa: longitud, reglas, narrador y modo de juego. */
export function LaunchStep({ value, onlineAvailable, onChange }: { value: TableOptions; onlineAvailable: boolean; onChange: (patch: Partial<TableOptions>) => void }) {
  const styles = useSettings((s) => s.narratorStyles);
  return (
    <>
      <p className="mb-3 text-xs text-mute">Al comenzar, crearás o elegirás a tu protagonista.</p>
      <span className="label">Longitud de la narración</span>
      <div className="mb-4 flex gap-2">
        {(['breve', 'media', 'extensa'] as const).map((l) => <button key={l} type="button" className={`chip flex-1 py-2 text-center ${value.length === l ? 'chip-on' : ''}`} onClick={() => onChange({ length: l })}>{l}</button>)}
      </div>
      <span className="label">Sistema de reglas</span>
      {Object.values(RULE_ENGINES).map((e) => (
        <button key={e.id} type="button" className={`card mb-2 block w-full text-left ${value.system === e.id ? '!border-world/60' : ''}`} onClick={() => onChange({ system: e.id })}><span className="block text-[15px]">{e.label}</span><span className="text-xs text-mute">{e.summary}</span></button>
      ))}
      <span className="label mt-4">Estilo del narrador</span>
      <div className="mb-4 flex flex-wrap gap-2">
        <button type="button" className={`chip ${value.styleId === '' ? 'chip-on' : ''}`} onClick={() => onChange({ styleId: '' })}>Por defecto</button>
        {styles.map((x) => <button key={x.id} type="button" className={`chip ${value.styleId === x.id ? 'chip-on' : ''}`} onClick={() => onChange({ styleId: x.id })}>{x.name}</button>)}
      </div>
      <span className="label">Modo de juego</span>
      {MODES.filter((m) => available(m.id)).map((m) => (
        <button key={m.id} type="button" disabled={m.online && !onlineAvailable} className={`card mb-2 block w-full text-left disabled:opacity-40 ${value.mode === m.id ? '!border-world/60' : ''}`} onClick={() => onChange({ mode: m.id })}>
          <span className="block text-[15px]">{m.label}</span>
          <span className="text-xs text-mute">{m.online && !onlineAvailable ? 'Requiere configurar Supabase' : m.hint}</span>
        </button>
      ))}
      <label className="mb-3 mt-4 flex items-center gap-2 text-sm text-mute"><input type="checkbox" checked={value.saveWorld} onChange={(e) => onChange({ saveWorld: e.target.checked })} /> Guardar este mundo en «Mis mundos»</label>
    </>
  );
}
