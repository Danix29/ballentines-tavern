import { useCallback, useEffect, useRef, useState } from 'react';
import { DEGREE_LABEL, combineAdvantage, dcLabel, type Degree, type RollOutcome } from '@/core/rules/d20';
import { getEngine } from '@/core/rules/engine';
import type { Advantage, Difficulty } from '@/core/schemas/state';
import { useSettings } from '@/store/settings';
import { useProfile } from '@/store/profile';
import { haptic } from '@/services/haptics';
import { beep } from '@/services/audio';
import { IconFlame } from '@/ui/icons';
import { ErrorBoundary } from '@/ui/ErrorBoundary';
import { webglAvailable, type DiceBoard } from './engine';
import { DiceStage } from './DiceStage';
import { QUICK_ROLL_MS } from './timing';
import { degreeKind } from './focus';
import { FxOverlay } from './FxOverlay';
import type { FrameMode } from './framing';
import { rollStats, termsFromKept } from './stats';
import { StatsPanel } from './StatsPanel';

export interface RollPlan {
  label: string;
  modifier: number;
  advantage: Advantage;
  difficulty: Difficulty;
  reason?: string;
  system?: string;
  /** Clase de dificultad fija (libro-juego): sustituye el grado genérico por superada/no superada. */
  dc?: number;
}

/** Alto que tapa la tarjeta de resultado. */
const CARD_PX = 170;
const rand = (sides: number) => 1 + Math.floor(Math.random() * sides);

/** Tirada a pantalla completa (3D con físicas o Tirada Rápida 2D), con acercamiento al resultado y efectos de crítico/pifia. */
export function RollOverlay({ plan, onClose }: { plan: RollPlan; onClose: (o: RollOutcome | null) => void }) {
  const engine = getEngine(plan.system ?? 'd20-ligero');
  const quick2D = useSettings((s) => s.quick2D);
  const setSettings = useSettings((s) => s.set);
  const [webglFailed, setWebglFailed] = useState(false);
  const quick = quick2D || webglFailed || !webglAvailable();
  const equipped = useProfile((s) => s.equippedSet);
  const tray = useProfile((s) => s.tray);
  const destiny = useProfile((s) => s.destiny);
  const spendDestiny = useProfile((s) => s.spendDestiny);
  const [adv, setAdv] = useState<Advantage>(plan.advantage);
  const [outcome, setOutcome] = useState<RollOutcome | null>(null);
  const [rolling, setRolling] = useState(false);
  const [tumble, setTumble] = useState<number[]>([]);
  const [fx, setFx] = useState<'crit' | 'fumble' | null>(null);
  const [mode, setMode] = useState<FrameMode>('single');
  const board = useRef<DiceBoard | null>(null);
  const busy = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true; // StrictMode monta, desmonta y vuelve a montar
    return () => void (alive.current = false);
  }, []);

  const finish = useCallback((o: RollOutcome, in3D: boolean) => {
    if (!alive.current) return;
    setOutcome(o);
    setRolling(false);
    busy.current = false;
    const kind = degreeKind(o.degree);
    if (kind && !in3D) {
      setFx(kind);
      void haptic(kind);
      beep(kind);
    }
  }, []);

  const doRoll = useCallback(
    async (power: number) => {
      if (busy.current || outcome || !engine.usesDice) return;
      busy.current = true;
      setRolling(true);
      beep('dice');
      const types = engine.diceTypes(adv);
      const sides = (t: string) => (t === 'd20' ? 20 : 6);
      if (quick || !board.current) {
        const iv = setInterval(() => setTumble(types.map((t) => rand(sides(t)))), 70);
        await new Promise((r) => setTimeout(r, QUICK_ROLL_MS));
        clearInterval(iv);
        setTumble([]);
        finish(engine.resolve(types.map((t) => rand(sides(t))), plan.modifier, adv, plan.difficulty), false);
        return;
      }
      try {
        const values = await board.current.roll(types, power);
        if (values.length === 0 || !alive.current) {
          busy.current = false;
          return;
        }
        const o = engine.resolve(values, plan.modifier, adv, plan.difficulty);
        setMode(await board.current.focus(engine.keptIndexes(values, adv), degreeKind(o.degree), { top: 24, bottom: CARD_PX }));
        finish(o, true);
      } catch {
        busy.current = false;
        finish(engine.resolve(types.map((t) => rand(sides(t))), plan.modifier, adv, plan.difficulty), false);
      }
    },
    [quick, adv, outcome, engine, plan.modifier, plan.difficulty, finish],
  );

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(null);
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  const kept = outcome ? engine.keptIndexes(outcome.dice, outcome.advantage) : [];
  const label = outcome && degreeKind(outcome.degree) ? (plan.system === 'pbta-2d6' ? (outcome.degree === 'critico' ? 'Doble seis' : 'Doble uno') : outcome.degree === 'critico' ? 'Crítico natural' : 'Pifia natural') : '';

  return (
    <div className="safe-overlay fixed inset-0 z-50 flex flex-col bg-bg" role="dialog" aria-label={plan.label}>
      <div className="flex items-center justify-between border-b border-line px-4 py-2">
        <div>
          <p className="text-sm font-semibold">{plan.label}</p>
          {plan.reason && <p className="text-xs text-mute">{plan.reason}</p>}
        </div>
        <button className="btn !py-1.5" onClick={() => onClose(null)}>Cancelar</button>
      </div>

      <div className="relative min-h-0 flex-1" onClick={() => board.current?.isFocusing() && board.current.skip()}>
        {!quick ? (
          <ErrorBoundary label="dados 3D" compact>
            <DiceStage onBoard={(b) => (board.current = b)} onThrow={doRoll} onError={() => setWebglFailed(true)} onEffect={(k) => alive.current && setFx(k)} setId={equipped} trayId={tray} />
          </ErrorBoundary>
        ) : (
          <div className="flex h-full flex-wrap content-center items-center justify-center gap-5 px-4">
            {(tumble.length ? tumble : (outcome?.dice ?? engine.diceTypes(adv).map(() => '?'))).map((v, i) => {
              const win = !outcome || kept.includes(i);
              return (
                <div key={i} className={`flex h-24 w-24 items-center justify-center rounded-2xl border-2 text-4xl font-bold transition-all duration-500 ease-out ${outcome ? (win ? 'scale-125 border-world' : 'scale-90 border-line opacity-50') : 'border-line'}`}>{v}</div>
              );
            })}
          </div>
        )}
        <FxOverlay kind={fx} label={label} quick={quick} />
        {!outcome && !rolling && engine.usesDice && <p className="pointer-events-none absolute inset-x-0 top-3 text-center text-xs text-mute">Toca, arrastra o agita el móvil para lanzar</p>}
        {outcome && mode === 'stats' && (
          <div className="absolute inset-x-3 bottom-3 top-3 flex flex-col justify-end">
            <StatsPanel stats={rollStats(termsFromKept(engine.id === 'd20-ligero' ? 20 : 6, outcome.dice, kept), plan.modifier, outcome.total)} />
          </div>
        )}
        {outcome && mode !== 'stats' && (
          <div className="pointer-events-none absolute inset-x-4 bottom-3 rounded-2xl border border-line bg-surface/90 p-3 text-center" aria-live="polite">
            <p className="display text-4xl tabular-nums">{outcome.total}</p>
            <p className="text-base font-semibold text-world">{plan.dc === undefined ? DEGREE_LABEL[outcome.degree as Degree] : dcLabel(outcome.degree, outcome.total, plan.dc)}</p>
            <p className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-xs text-mute">
              <span>{engine.formula(plan.modifier, outcome.advantage)}</span>
              {outcome.dice.map((v, i) => (
                <span key={i} className={`rounded-md border px-2 py-0.5 font-semibold ${kept.includes(i) ? 'border-world text-ink' : 'border-line line-through opacity-60'}`}>{v}</span>
              ))}
              <span>{plan.modifier >= 0 ? '+' : ''}{plan.modifier}</span>
            </p>
          </div>
        )}
      </div>

      <div className="space-y-2 border-t border-line p-3">
        {!outcome && (
          <>
            {engine.id === 'd20-ligero' || engine.id === 'pbta-2d6' ? (
              <div className="flex gap-2">
                {(['disadvantage', 'none', 'advantage'] as const).map((a) => (
                  <button key={a} className={`chip flex-1 py-2 text-center ${adv === a ? 'chip-on' : ''}`} disabled={rolling} onClick={() => setAdv(a)}>
                    {a === 'none' ? engine.diceNotation : a === 'advantage' ? 'Ventaja' : 'Desventaja'}
                  </button>
                ))}
              </div>
            ) : null}
            <div className="flex gap-2">
              {destiny > 0 && adv !== 'advantage' && (
                <button className="btn flex flex-1 items-center justify-center gap-2 !py-2 text-xs" disabled={rolling} onClick={() => { if (spendDestiny()) setAdv(combineAdvantage([adv, 'advantage'])); }}>
                  <IconFlame size={16} className="text-world" />Gastar Destino · Ventaja ({destiny})
                </button>
              )}
              <button className="btn !py-2 text-xs" onClick={() => setSettings({ quick2D: !quick2D })}>{quick2D ? 'Dados 3D' : 'Tirada 2D'}</button>
            </div>
            <button className="btn-primary w-full" disabled={rolling} onClick={() => void doRoll(0.6)}>{rolling ? 'Rodando…' : `Tirar (${engine.formula(plan.modifier, adv)})`}</button>
          </>
        )}
        {outcome && <button className="btn-primary w-full" onClick={() => onClose(outcome)}>Confirmar resultado</button>}
      </div>
    </div>
  );
}
