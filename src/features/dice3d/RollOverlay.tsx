import { useCallback, useEffect, useRef, useState } from 'react';
import { DEGREE_LABEL, formatFormula, resolveRoll, rollQuick, type RollOutcome } from '@/core/rules/d20';
import type { Advantage, Difficulty } from '@/core/schemas/state';
import { useSettings } from '@/store/settings';
import { haptic } from '@/services/haptics';
import { beep } from '@/services/audio';
import { webglAvailable, type DiceBoard } from './engine';
import { DiceStage } from './DiceStage';
import { DICE_SETS, TRAYS, type DiceSetId, type TrayId } from './sets';
import { loadJson, saveJson } from '@/services/storage/prefs';

export interface RollPlan {
  label: string;
  modifier: number;
  advantage: Advantage;
  difficulty: Difficulty;
  reason?: string;
}

const LOOK_KEY = 'bt.dice.look';

/** Tirada d20 ligero a pantalla completa (3D con físicas o Tirada Rápida 2D). */
export function RollOverlay({ plan, onClose }: { plan: RollPlan; onClose: (o: RollOutcome | null) => void }) {
  const quick2D = useSettings((s) => s.quick2D);
  const [webglFailed, setWebglFailed] = useState(false);
  const quick = quick2D || webglFailed || !webglAvailable();
  const setSettings = useSettings((s) => s.set);
  const [look, setLook] = useState(() => loadJson(LOOK_KEY, { set: 'obsidiana' as DiceSetId, tray: 'terciopelo' as TrayId }));
  const [adv, setAdv] = useState<Advantage>(plan.advantage);
  const [outcome, setOutcome] = useState<RollOutcome | null>(null);
  const [rolling, setRolling] = useState(false);
  const [tumble, setTumble] = useState<number[]>([]);
  const board = useRef<DiceBoard | null>(null);
  const busy = useRef(false);

  const finish = useCallback(
    (o: RollOutcome) => {
      setOutcome(o);
      setRolling(false);
      busy.current = false;
      if (o.degree === 'critico') { void haptic('crit'); beep('crit'); }
      else if (o.degree === 'pifia') { void haptic('fumble'); beep('fumble'); }
      board.current?.highlight(adv === 'none' ? [0] : [o.dice.indexOf(o.kept)]);
    },
    [adv],
  );

  const doRoll = useCallback(
    async (power: number) => {
      if (busy.current || outcome) return;
      busy.current = true;
      setRolling(true);
      beep('dice');
      if (quick || !board.current) {
        const n = adv === 'none' ? 1 : 2;
        const iv = setInterval(() => setTumble(Array.from({ length: n }, () => 1 + Math.floor(Math.random() * 20))), 70);
        await new Promise((r) => setTimeout(r, 650));
        clearInterval(iv);
        setTumble([]);
        finish(rollQuick(plan.modifier, adv, plan.difficulty));
        return;
      }
      try {
        const values = await board.current.roll(Array(adv === 'none' ? 1 : 2).fill('d20'), power);
        if (values.length === 0) {
          busy.current = false;
          setRolling(false);
          return;
        }
        finish(resolveRoll(values, plan.modifier, adv, plan.difficulty));
      } catch {
        busy.current = false;
        finish(rollQuick(plan.modifier, adv, plan.difficulty));
      }
    },
    [quick, adv, outcome, plan.modifier, plan.difficulty, finish],
  );

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(null);
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  const degreeClass = outcome?.degree === 'critico' ? 'glow-crit pop' : outcome?.degree === 'pifia' ? 'shake border-danger' : 'pop';

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-bg">
      <div className="flex items-center justify-between border-b border-line px-4 py-2">
        <div>
          <p className="text-sm font-semibold">{plan.label}</p>
          {plan.reason && <p className="text-xs text-mute">{plan.reason}</p>}
        </div>
        <button className="btn !py-1.5" onClick={() => onClose(null)}>Cancelar</button>
      </div>

      <div className="relative min-h-0 flex-1">
        {!quick ? (
          <DiceStage onBoard={(b) => (board.current = b)} onThrow={doRoll} onError={() => setWebglFailed(true)} setId={look.set} trayId={look.tray} />
        ) : (
          <div className="flex h-full items-center justify-center gap-6">
            {(tumble.length ? tumble : outcome?.dice ?? Array(adv === 'none' ? 1 : 2).fill('?')).map((v, i) => (
              <div key={i} className={`flex h-24 w-24 items-center justify-center rounded-2xl border-2 text-4xl font-bold ${outcome && outcome.dice[i] === outcome.kept ? 'border-accent' : 'border-line opacity-60'}`}>{v}</div>
            ))}
          </div>
        )}
        {!outcome && !rolling && <p className="pointer-events-none absolute inset-x-0 top-3 text-center text-xs text-mute">Toca, arrastra o agita el móvil para lanzar</p>}
        {outcome && (
          <div className={`absolute inset-x-4 top-4 rounded-2xl border border-line bg-surface/95 p-4 text-center ${degreeClass}`} aria-live="polite">
            <p className="text-3xl font-bold tabular-nums">{outcome.total}</p>
            <p className="text-lg font-semibold text-accent">{DEGREE_LABEL[outcome.degree]}</p>
            <p className="text-xs text-mute">{formatFormula(plan.modifier, adv)} → [{outcome.dice.join(', ')}] {plan.modifier >= 0 ? '+' : ''}{plan.modifier}</p>
          </div>
        )}
      </div>

      <div className="space-y-2 border-t border-line p-3">
        {!outcome && (
          <>
            <div className="flex gap-2">
              {(['disadvantage', 'none', 'advantage'] as const).map((a) => (
                <button key={a} className={`chip flex-1 py-2 text-center ${adv === a ? 'chip-on' : ''}`} disabled={rolling} onClick={() => setAdv(a)}>
                  {a === 'none' ? '1d20' : a === 'advantage' ? 'Ventaja' : 'Desventaja'}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <select className="input !py-2 text-xs" value={look.set} onChange={(e) => { const l = { ...look, set: e.target.value as DiceSetId }; setLook(l); saveJson(LOOK_KEY, l); }}>
                {DICE_SETS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <select className="input !py-2 text-xs" value={look.tray} onChange={(e) => { const l = { ...look, tray: e.target.value as TrayId }; setLook(l); saveJson(LOOK_KEY, l); }}>
                {TRAYS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <button className="btn !py-2 text-xs" onClick={() => setSettings({ quick2D: !quick })}>{quick ? '3D' : '2D rápido'}</button>
            </div>
            <button className="btn-primary w-full" disabled={rolling} onClick={() => void doRoll(0.6)}>{rolling ? 'Rodando…' : `Tirar (${formatFormula(plan.modifier, adv)})`}</button>
          </>
        )}
        {outcome && <button className="btn-primary w-full" onClick={() => onClose(outcome)}>Confirmar resultado</button>}
      </div>
    </div>
  );
}
