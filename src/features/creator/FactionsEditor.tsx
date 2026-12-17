import { MAX_FACTIONS, addFaction, editFaction, removeFaction } from '@/core/factions';
import { IconTrash } from '@/ui/icons';

export function FactionsEditor({ factions, recommended, onChange }: { factions: string[]; recommended: string[]; onChange: (next: string[]) => void }) {
  return (
    <div>
      {factions.map((name, i) => (
        <div key={i} className="mb-2 flex items-center gap-2">
          <input className="input !py-2" value={name} maxLength={60} placeholder="Nombre de la facción" aria-label={`Facción ${i + 1}`} onChange={(e) => onChange(editFaction(factions, i, e.target.value))} />
          <button type="button" className="shrink-0 p-2 text-mute" aria-label={`Quitar la facción ${i + 1}`} onClick={() => onChange(removeFaction(factions, i))}>
            <IconTrash size={16} />
          </button>
        </div>
      ))}
      {factions.length === 0 && <p className="mb-2 text-xs text-mute">Sin facciones: el Director las irá creando.</p>}
      <button type="button" className="btn w-full !py-2 text-xs" disabled={factions.length >= MAX_FACTIONS} onClick={() => onChange(addFaction(factions))}>
        + Añadir facción
      </button>
      {JSON.stringify(factions) !== JSON.stringify(recommended) && (
        <button type="button" className="mt-2 w-full text-center text-xs text-mute underline underline-offset-4" onClick={() => onChange(recommended)}>
          Usar las recomendadas de este mundo
        </button>
      )}
    </div>
  );
}
