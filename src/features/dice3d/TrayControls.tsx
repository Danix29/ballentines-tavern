import { BASIC_DICE, MAX_TRAY, canAdvantage, countOf, describeTray, sidesOf, type Advantage, type BasicDie } from './tray';
import { DieIcon } from './StatsPanel';

interface Props {
  tray: BasicDie[];
  modifier: number;
  advantage: Advantage;
  rolling: boolean;
  onAdd: (die: BasicDie) => void;
  onModifier: (value: number) => void;
  onAdvantage: (value: Advantage) => void;
  onClear: () => void;
  onRoll: () => void;
}

/** Selector de dados básicos, modificador, ventaja y acciones. */
export function TrayControls({ tray, modifier, advantage, rolling, onAdd, onModifier, onAdvantage, onClear, onRoll }: Props) {
  const full = tray.length >= MAX_TRAY;
  return (
    <div className="space-y-2 desk:w-[22rem] desk:shrink-0 desk:overflow-y-auto">
      <div className="grid grid-cols-7 gap-1.5">
        {BASIC_DICE.map((die) => (
          <button key={die} type="button" className="flex h-14 flex-col items-center justify-center gap-0.5 rounded-xl border border-line text-[11px] active:scale-95 disabled:opacity-40" disabled={rolling || full} onClick={() => onAdd(die)} aria-label={`Añadir ${die}, hay ${countOf(tray, die)}`}>
            <DieIcon sides={sidesOf(die)} />
            {die}
          </button>
        ))}
      </div>
      {canAdvantage(tray) && (
        <div className="flex gap-2" role="group" aria-label="Ventaja">
          {([['none', 'Sumar'], ['kh', 'Ventaja'], ['kl', 'Desventaja']] as const).map(([id, label]) => (
            <button key={id} type="button" className={`chip flex-1 py-2 text-center ${advantage === id ? 'chip-on' : ''}`} aria-pressed={advantage === id} onClick={() => onAdvantage(id)}>{label}</button>
          ))}
        </div>
      )}
      <div className="flex items-center gap-2">
        <div className="flex items-center rounded-2xl border border-line" role="group" aria-label="Modificador">
          <button type="button" className="h-11 w-10 text-lg" aria-label="Restar 1" disabled={rolling || modifier <= -20} onClick={() => onModifier(modifier - 1)}>−</button>
          <span className="w-8 text-center text-sm tabular-nums">{modifier > 0 ? `+${modifier}` : modifier}</span>
          <button type="button" className="h-11 w-10 text-lg" aria-label="Sumar 1" disabled={rolling || modifier >= 20} onClick={() => onModifier(modifier + 1)}>+</button>
        </div>
        <button type="button" className="btn !px-3" disabled={rolling || tray.length === 0} onClick={onClear}>Vaciar</button>
        <button type="button" className="btn-primary flex-1" disabled={rolling || tray.length === 0} onClick={onRoll}>{rolling ? 'Rodando…' : 'Lanzar'}</button>
      </div>
      <p className="truncate text-center text-xs text-mute">{tray.length ? `${describeTray(tray, modifier, advantage)}${full ? ' · bandeja llena' : ''}` : 'Toca un dado para añadirlo a la bandeja.'}</p>
    </div>
  );
}
