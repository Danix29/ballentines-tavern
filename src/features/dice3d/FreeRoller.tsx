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

const QUICK = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100', '2d20kh1', '2d20kl1', '2d6+3', '3d6!', '2d6+1d4+2', '3ds'];
const rand = (s: number) => 1 + Math.floor(Math.random() * s);
const dieType = (sides: number): RollDie => `d${sides}` as RollDie;

/** Mesa de dados libre: fórmulas compuestas, dados explosivos (!), dados simbólicos (ds) y ventaja/desventaja. */
export function FreeRoller({ onBack }: { onBack: () => void }) {
  const [formula, setFormula] = useState('d20');
  const [result, setResult] = useState<ExpressionResult | null>(null);
  const [err, setErr] = useState('');
  const [fx, setFx] = useState<'crit' | 'fumble' | null>(null);
  const [failed, setFailed] = useState(false);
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
      busy.current = true;
      const types = expr.terms.flatMap((t) => Array<RollDie>(t.count).fill(dieType(t.sides)));
      const flat = await rollDice(types, power);
      if (flat.length === 0) return; // cancelado
      let i = 0;
      const perTerm = expr.terms.map((t) => flat.slice(i, (i += t.count)));
      // Explosiones: los máximos de cada ronda se vuelven a tirar (hasta 3 rondas)
      let pending = perTerm.map((v) => v);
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
      }
      const res = evalExpression(expr, perTerm);
      const all = expr.terms.flatMap((t) => (t.sides === 20 ? [t] : []));
      const keptIdx = res.terms[0]?.values.length ? res.terms[0].values.indexOf(res.terms[0].kept[0] ?? 0) : 0;
      const kind = all.length === expr.terms.length ? criticalKind(types, flat, [keptIdx]) : null;
      if (!quick && board.current) await board.current.focus(flat.map((_, n) => n), kind);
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
