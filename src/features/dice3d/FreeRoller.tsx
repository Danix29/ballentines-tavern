import { useRef, useState } from 'react';
import { evalFormula, parseFormula } from '@/core/rules/formula';
import { Screen } from '@/ui/kit';
import { useSettings } from '@/store/settings';
import { DiceStage } from './DiceStage';
import { webglAvailable, type DiceBoard, type RollDie } from './engine';

const QUICK = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100', '2d20kh1', '2d20kl1', '2d6+3'];

/** Mesa de dados libre: cualquier fórmula (d4–d100, ventaja/desventaja y modificadores). */
export function FreeRoller({ onBack }: { onBack: () => void }) {
  const [formula, setFormula] = useState('d20');
  const [result, setResult] = useState<string>('');
  const [err, setErr] = useState('');
  const board = useRef<DiceBoard | null>(null);
  const busy = useRef(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const quick = useSettings((s) => s.quick2D) || webglFailed || !webglAvailable();

  const roll = async (power = 0.6) => {
    if (busy.current) return;
    try {
      const f = parseFormula(formula);
      setErr('');
      busy.current = true;
      let dice: number[];
      if (quick || !board.current) dice = Array.from({ length: f.count }, () => 1 + Math.floor(Math.random() * f.sides));
      else dice = await board.current.roll(Array(f.count).fill(`d${f.sides}`) as RollDie[], power);
      if (dice.length === 0) return; // cancelado
      const { kept, total } = evalFormula(f, dice);
      setResult(`${formula} → [${dice.join(', ')}]${f.keep ? ` conserva [${kept.join(', ')}]` : ''}${f.modifier ? ` ${f.modifier > 0 ? '+' : ''}${f.modifier}` : ''} = ${total}`);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      busy.current = false;
    }
  };

  return (
    <Screen title="Mesa de dados" onBack={onBack}>
      <div className="flex h-full flex-col gap-3">
        <div className="min-h-64 flex-1 overflow-hidden rounded-2xl border border-line">
          {!quick && <DiceStage onBoard={(b) => (board.current = b)} onThrow={(p) => void roll(p)} onError={() => setWebglFailed(true)} />}
          {quick && <p className="p-6 text-center text-mute">Modo 2D rápido activo (Ajustes o WebGL no disponible).</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {QUICK.map((q) => <button key={q} className={`chip ${formula === q ? 'chip-on' : ''}`} onClick={() => setFormula(q)}>{q}</button>)}
        </div>
        <div className="flex gap-2">
          <input className="input" value={formula} onChange={(e) => setFormula(e.target.value)} aria-label="Fórmula" />
          <button className="btn-primary" onClick={() => void roll()}>Tirar</button>
        </div>
        {err && <p className="text-sm text-danger">{err}</p>}
        {result && <p className="card text-sm" aria-live="polite">{result}</p>}
      </div>
    </Screen>
  );
}
