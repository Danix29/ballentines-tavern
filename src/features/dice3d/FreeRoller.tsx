import { useRef, useState } from 'react';
import { SYMBOLS, evalExpression, explosionCount, parseExpression, MAX_EXPLOSION_ROUNDS, type ExpressionResult } from '@/core/rules/formula';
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

const QUICK = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100', '2d20kh1', '2d20kl1', '2d6+3', '3d6!', '2d6+1d4+2', '3ds'];
/** Alto que tapa la banda de resultados. */
const BAND_PX = 70;
const rand = (s: number) => 1 + Math.floor(Math.random() * s);
const dieType = (sides: number): RollDie => `d${sides}` as RollDie;
const statsOf = (r: ExpressionResult) => rollStats(r.terms.map((t) => ({ sides: t.term.sides, values: t.values, kept: t.kept })), r.constant, r.total);
/** Índices (en el orden de tirada) de los dados que cuentan: los descartados se atenúan en la mesa. */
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

/** Mesa de dados libre: fórmulas compuestas, dados explosivos (!), dados simbólicos (ds) y ventaja/desventaja. */
export function FreeRoller({ onBack }: { onBack: () => void }) {
  const [formula, setFormula] = useState('d20');
  const [result, setResult] = useState<ExpressionResult | null>(null);
  const [err, setErr] = useState('');
  const [fx, setFx] = useState<'crit' | 'fumble' | null>(null);
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState<FrameMode | null>(null);
  const board = useRef<DiceBoard | null>(null);
  const busy = useRef(false);
  const quick = useSettings((s) => s.quick2D) || failed || !webglAvailable();

  const rollDice = async (types: RollDie[], power: number): Promise<number[]> => {
    if (quick || !board.current) return types.map((t) => rand(t === 'd100' ? 100 : Number(t.slice(1))));
    return board.current.roll(types, power);
  };

  const roll = async (power = 0.6) => {
    if (busy.current) return;
    try {
      const expr = parseExpression(formula);
      setErr('');
      setFx(null);
      setMode(null);
      setResult(null);
      busy.current = true;
      const types = expr.terms.flatMap((t) => Array<RollDie>(t.count).fill(dieType(t.sides)));
      const flat = await rollDice(types, power);
      if (flat.length === 0) return; // cancelado
      let i = 0;
      const perTerm = expr.terms.map((t) => flat.slice(i, (i += t.count)));
      // Explosiones: los máximos de cada ronda se vuelven a tirar (hasta 3 rondas)
      let pending = perTerm.map((v) => v);
      let rounds = 0;
      for (let r = 0; r < MAX_EXPLOSION_ROUNDS; r++) {
        const next: number[][] = expr.terms.map(() => []);
        for (let k = 0; k < expr.terms.length; k++) {
          const t = expr.terms[k]!;
          const n = explosionCount(t, pending[k]!);
          if (n) next[k] = await rollDice(Array<RollDie>(n).fill(dieType(t.sides)), power);
          perTerm[k] = [...perTerm[k]!, ...next[k]!];
        }
        if (next.every((x) => x.length === 0)) break;
        pending = next;
        rounds++;
      }
      const res = evalExpression(expr, perTerm);
      const all = expr.terms.flatMap((t) => (t.sides === 20 ? [t] : []));
      const keptIdx = res.terms[0]?.values.length ? res.terms[0].values.indexOf(res.terms[0].kept[0] ?? 0) : 0;
      const kind = all.length === expr.terms.length ? criticalKind(types, flat, [keptIdx]) : null;
      let framed: FrameMode = 'stats';
      if (!quick && board.current) framed = await board.current.focus(rounds ? flat.map((_, n) => n) : keptDice(res), kind, { bottom: BAND_PX });
      // Con explosiones solo queda en la mesa la última ronda: el panel muestra la tirada completa.
      setMode(rounds ? 'stats' : framed);
      setResult(res);
      if (quick && kind) { setFx(kind); void haptic(kind); }
      else if (kind) setFx(kind);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      busy.current = false;
    }
  };

  const text = (r: ExpressionResult) =>
    r.symbols
      ? SYMBOLS.map((s) => `${r.symbols![s]} ${s}`).join(' · ')
      : `${r.terms.map((t) => `[${t.values.join(', ')}]${t.term.keep ? ` conserva [${t.kept.join(', ')}]` : ''}`).join(' + ')}${r.constant ? ` ${r.constant > 0 ? '+' : ''}${r.constant}` : ''} = ${r.total}`;

  return (
    <Screen title="Mesa de dados" onBack={onBack}>
      <div className="flex h-full flex-col gap-3">
        <div className="relative min-h-64 flex-1 overflow-hidden rounded-2xl border border-line">
          {!quick && <ErrorBoundary label="mesa de dados" compact><DiceStage onBoard={(b) => (board.current = b)} onThrow={(p) => void roll(p)} onError={() => setFailed(true)} onEffect={setFx} /></ErrorBoundary>}
          {quick && <p className="p-6 text-center text-mute">Modo 2D rápido activo (Ajustes o WebGL no disponible).</p>}
          <FxOverlay kind={fx} label={fx === 'crit' ? 'Crítico natural' : fx === 'fumble' ? 'Pifia natural' : ''} quick={quick} />
          {result && !result.symbols && mode === 'stats' && (
            <div className="pointer-events-none absolute inset-2 flex flex-col justify-end [&>*]:pointer-events-auto">
              <StatsPanel stats={statsOf(result)} />
            </div>
          )}
          {result && !result.symbols && (mode === 'group' || mode === 'single') && (
            <p className="pointer-events-none absolute inset-x-2 bottom-2 flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-line bg-surface/90 p-2 text-sm">
              {statsOf(result).groups.flatMap((g) => g.dice.map((d, i) => <span key={`${g.sides}-${i}`} className={`rounded-md border border-line px-2 py-0.5 font-semibold tabular-nums ${d.dropped ? 'line-through opacity-50' : ''}`}>{d.value}</span>))}
              <span className="display text-2xl tabular-nums">= {result.total}</span>
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {QUICK.map((q) => <button key={q} className={`chip ${formula === q ? 'chip-on' : ''}`} onClick={() => setFormula(q)}>{q}</button>)}
        </div>
        <div className="flex gap-2">
          <input className="input" value={formula} onChange={(e) => setFormula(e.target.value)} aria-label="Fórmula" autoCapitalize="none" spellCheck={false} />
          <button className="btn-primary" onClick={() => void roll()}>Tirar</button>
        </div>
        <p className="text-[11px] text-mute">Sufijos: ! explosivo · kh/kl conservar mayores/menores · ds dado simbólico (Ventaja, Neutral, Complicación).</p>
        {err && <p className="text-sm text-danger">{err}</p>}
        {result && <p className="card text-sm" aria-live="polite">{formula} → {text(result)}</p>}
      </div>
    </Screen>
  );
}
