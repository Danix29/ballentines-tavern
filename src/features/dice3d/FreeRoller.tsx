import { useEffect, useRef, useState } from 'react';
import { kv } from '@/services/storage/prefs';
import { restoreTray } from './trayMemory';
import { evalExpression, type ExpressionResult } from '@/core/rules/formula';
import { Screen } from '@/ui/kit';
import { ErrorBoundary } from '@/ui/ErrorBoundary';
import { useSettings } from '@/store/settings';
import { haptic } from '@/services/haptics';
import { DiceStage } from './DiceStage';
import { FxOverlay } from './FxOverlay';
import { webglAvailable, type DiceBoard, type RollDie } from './engine';
import { criticalKind } from './focus';
import type { FrameMode } from './framing';
import { rollStats } from './stats';
import { StatsPanel } from './StatsPanel';
import { DiceMacros } from './DiceMacros';
import { TrayControls } from './TrayControls';
import { TrayShelf } from './TrayShelf';
import { SHELF_PX, addDie, canAdvantage, describeTray, removeAt, sidesOf, toExpression, trayItems, type Advantage, type BasicDie, type TrayItem } from './tray';

/** Alto que tapa la banda de resultados. */
const BAND_PX = 70;
const TRAY_KEY = 'bt.dice.tray';
const rand = (s: number) => 1 + Math.floor(Math.random() * s);
const statsOf = (r: ExpressionResult) => rollStats(r.terms.map((t) => ({ sides: t.term.sides, values: t.values, kept: t.kept })), r.constant, r.total);
/** Índices (en orden de tirada) de los dados que cuentan: los descartados se atenúan en la mesa. */
const keptDice = (r: ExpressionResult): number[] => {
  let n = 0;
  return r.terms.flatMap((t) => {
    const pending = [...t.kept];
    return t.values.flatMap((v) => {
      const index = n++;
      const at = pending.indexOf(v);
      if (at < 0) return [];
      pending.splice(at, 1);
      return [index];
    });
  });
};

/** Mesa de dados libre: se eligen dados básicos, se ven en la bandejita y se lanzan sobre la mesa. */
export function FreeRoller({ onBack }: { onBack: () => void }) {
  const [tray, setTray] = useState<BasicDie[]>(() => restoreTray(kv.getItem(TRAY_KEY)));
  useEffect(() => { kv.setItem(TRAY_KEY, JSON.stringify(tray)); }, [tray]);
  const [modifier, setModifier] = useState(0);
  const [advantage, setAdvantage] = useState<Advantage>('none');
  const [result, setResult] = useState<{ roll: ExpressionResult; label: string; mode: FrameMode } | null>(null);
  const [rolling, setRolling] = useState(false);
  const [fx, setFx] = useState<'crit' | 'fumble' | null>(null);
  const [failed, setFailed] = useState(false);
  const board = useRef<DiceBoard | null>(null);
  const busy = useRef(false);
  const quick = useSettings((s) => s.quick2D) || failed || !webglAvailable();
  const items = trayItems(tray);

  const change = (next: BasicDie[]) => {
    if (busy.current) return;
    setTray(next);
    setResult(null);
    setFx(null);
    if (!canAdvantage(next)) setAdvantage('none');
  };
  const remove = (item: TrayItem) => {
    if (busy.current) return;
    void haptic('bounce');
    change(removeAt(tray, item.index));
  };

  const roll = async (power = 0.6) => {
    if (busy.current || tray.length === 0) return;
    busy.current = true;
    setRolling(true);
    setFx(null);
    setResult(null);
    try {
      const expr = toExpression(tray, modifier, advantage);
      const types = expr.terms.flatMap((t) => Array<RollDie>(t.count).fill(`d${t.sides}` as RollDie));
      const onTable = !quick && board.current;
      const flat = onTable ? await onTable.roll(types, power) : types.map((t) => rand(sidesOf(t as BasicDie)));
      if (flat.length === 0) return; // cancelado
      let i = 0;
      const res = evalExpression(expr, expr.terms.map((t) => flat.slice(i, (i += t.count))));
      const onlyD20 = expr.terms.every((t) => t.sides === 20);
      const kind = onlyD20 ? criticalKind(types, flat, keptDice(res).slice(0, 1)) : null;
      const mode: FrameMode = onTable ? await onTable.focus(keptDice(res), kind, { bottom: BAND_PX }) : 'stats';
      setResult({ roll: res, label: describeTray(tray, modifier, advantage), mode });
      setFx(kind);
      if (quick && kind) void haptic(kind);
    } finally {
      busy.current = false;
      setRolling(false);
    }
  };

  return (
    <Screen title="Mesa de dados" onBack={onBack} wide>
      <div className="flex h-full flex-col gap-3 desk:flex-row">
        <div className="relative min-h-72 flex-1 overflow-hidden rounded-2xl border border-line">
          {!quick && (
            <ErrorBoundary label="mesa de dados" compact>
              <DiceStage onBoard={(b) => (board.current = b)} onThrow={(p) => void roll(p)} onError={() => setFailed(true)} onEffect={setFx} shelf={items} onPickShelf={remove} />
            </ErrorBoundary>
          )}
          {quick && <p className="p-6 text-center text-mute">Modo 2D rápido activo (Ajustes o WebGL no disponible).</p>}
          <TrayShelf items={items} flat={quick} onRemove={remove} />
          <FxOverlay kind={fx} label={fx === 'crit' ? 'Crítico natural' : fx === 'fumble' ? 'Pifia natural' : ''} quick={quick} />
          {result && (
            <div className="pointer-events-none absolute inset-x-2 top-2 flex flex-col justify-end [&>*]:pointer-events-auto" style={{ bottom: SHELF_PX + 8 }}>
              {result.mode === 'stats' ? (
                <StatsPanel stats={statsOf(result.roll)} />
              ) : (
                <p className="flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-line bg-surface/90 p-2 text-sm">
                  {statsOf(result.roll).groups.flatMap((g) => g.dice.map((d, i) => <span key={`${g.sides}-${i}`} className={`rounded-md border border-line px-2 py-0.5 font-semibold tabular-nums ${d.dropped ? 'line-through opacity-50' : ''}`}>{d.value}</span>))}
                  <span className="display text-2xl tabular-nums">= {result.roll.total}</span>
                </p>
              )}
            </div>
          )}
        </div>
        <p className="sr-only" aria-live="polite">{result ? `${result.label}: total ${result.roll.total}` : ''}</p>
        <div className="flex flex-col gap-2 desk:w-[22rem] desk:shrink-0 desk:overflow-y-auto">
        <TrayControls
          tray={tray}
          modifier={modifier}
          advantage={advantage}
          rolling={rolling}
          onAdd={(die) => change(addDie(tray, die))}
          onModifier={(m) => { if (!busy.current) { setModifier(m); setResult(null); } }}
          onAdvantage={(a) => { if (!busy.current) { setAdvantage(a); setResult(null); } }}
          onClear={() => change([])}
          onRoll={() => void roll()}
        />
        <DiceMacros tray={tray} modifier={modifier} onLoad={(m) => { if (busy.current) return; change(m.tray); setModifier(m.modifier); }} />
        </div>
      </div>
    </Screen>
  );
}
