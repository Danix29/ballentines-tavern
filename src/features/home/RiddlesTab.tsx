import { useEffect, useMemo, useState } from 'react';
import { DIFFICULTY_LABEL, checkAnswer, dailyRiddle, dailyRumors, todayKey } from '@/core/riddles';
import { ExtraRiddleResult } from '@/core/schemas/gemini';
import { generateStructured } from '@/core/gemini/director';
import { MAX_ATTEMPTS, RIDDLE_SECONDS, useProfile } from '@/store/profile';
import { useSettings } from '@/store/settings';
import { humanError } from '@/core/humanError';
import { directorDeps } from '@/features/session/turnService';
import { Portrait } from '@/ui/art/portraits';
import { Divider, IconBookmark, IconCandle, IconCheck, IconSparkle, IconTimer } from '@/ui/icons';
import { Eyebrow } from '@/ui/kit';
import { SETTINGS } from '@/core/templates';
import type { WorldPick } from './WorldsTab';

const VIOLET = '167 139 250';
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function RiddlesTab({ onRumorToCampaign }: { onRumorToCampaign: (p: WorldPick) => void }) {
  const p = useProfile();
  const fastModel = useSettings((s) => s.fastModel);
  const today = todayKey();
  const riddle = useMemo(() => dailyRiddle(today), [today]);
  const rumors = useMemo(() => dailyRumors(today), [today]);
  const run = p.run?.date === today ? p.run : null;
  const [now, setNow] = useState(Date.now());
  const [answer, setAnswer] = useState('');
  const [hints, setHints] = useState(0);
  const allHints = [riddle.hint, ...(riddle.more ?? [])];
  const [wrong, setWrong] = useState(false);
  const [extraAnswer, setExtraAnswer] = useState('');
  const [extraMsg, setExtraMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const active = !!run && !run.solved && !run.failed;
  const left = run ? Math.max(0, RIDDLE_SECONDS - Math.floor((now - run.startedAt) / 1000)) : RIDDLE_SECONDS;

  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  useEffect(() => {
    if (active && left === 0) p.resolveAttempt(false, true);
  }, [active, left, p]);

  const submit = () => {
    const ok = checkAnswer(riddle, answer);
    setWrong(!ok);
    p.resolveAttempt(ok, left === 0);
    if (ok) setAnswer('');
  };

  const checkExtra = () => {
    if (!extraAnswer.trim()) return;
    if (p.extra && checkAnswer({ answers: [p.extra.answer] }, extraAnswer)) {
      p.rewardExtra();
      setExtraAnswer('');
      setExtraMsg('Correcto: +8 de experiencia de taberna.');
    } else setExtraMsg(p.extra?.hint ? `No es eso. Pista: ${p.extra.hint}` : 'No es eso.');
  };

  const genExtra = async () => {
    setBusy(true);
    setExtraMsg('');
    try {
      const res = await generateStructured(
        directorDeps(), ExtraRiddleResult,
        { model: fastModel, system: 'Eres el tabernero de Ballentine. Escribes en castellano y respondes solo JSON.', prompt: 'Inventa un acertijo breve y original (máx. 40 palabras), con una respuesta de una o dos palabras, ambientado en una taberna medieval. JSON: {"riddle": string, "answer": string, "hint": string}', temperature: 1 },
        fastModel,
      );
      if (!res.data) throw new Error('El tabernero no ha sabido qué inventar. Prueba otra vez.');
      p.setExtra({ riddle: res.data.riddle, answer: res.data.answer, hint: res.data.hint });
    } catch (e) {
      setExtraMsg(humanError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-form text-center">
      <section className="pt-4">
        <div className="relative mx-auto h-40 w-40">
          <div className="absolute -inset-8 rounded-full blur-xl" style={{ background: `radial-gradient(circle, rgb(${VIOLET} / 0.4), transparent 70%)` }} aria-hidden="true" />
          <div className="relative h-full w-full overflow-hidden rounded-2xl border" style={{ borderColor: `rgb(${VIOLET} / 0.5)` }}><Portrait id="tabernero" /></div>
        </div>
        <h2 className="display mt-8 text-[32px] leading-tight">El Acertijo de la Vela</h2>
        <Eyebrow className="mt-2">Ritual diario del tabernero</Eyebrow>

        <div className="card mt-5 text-left">
          {!run && (
            <>
              <p className="narr narr-i">La vela chisporrotea sobre la barra. El tabernero dormita con la barbilla en el pecho; dicen que, si lo despiertas a la hora justa, te dejará una sola pregunta antes de volver a roncar.</p>
              <button className="btn-primary mt-5 flex w-full items-center justify-center gap-2 py-3" onClick={() => p.startRiddle()}><IconCandle size={18} />Despertar al Tabernero</button>
              <p className="mt-3 text-center text-[11px] uppercase tracking-[0.16em] text-mute">El reloj empieza cuando despierta</p>
            </>
          )}
          {active && (
            <>
              <p className="mb-3 flex items-center justify-between text-[11px] uppercase tracking-[0.16em] text-mute">
                <span className="flex items-center gap-1.5"><IconTimer size={14} />{fmt(left)}</span><span>Intento {run.attempts + 1} de {MAX_ATTEMPTS}</span>
              </p>
              {riddle.difficulty && <p className="label">{riddle.theme} · {DIFFICULTY_LABEL[riddle.difficulty]}</p>}
              <p className="narr narr-i">{riddle.text}</p>
              {allHints.slice(0, hints).map((h, i) => <p key={h} className="mt-3 text-sm text-mute">Pista {i + 1}: {h}</p>)}
              <div className="mt-4 flex gap-2">
                <input className="input" value={answer} onChange={(e) => { setAnswer(e.target.value); setWrong(false); }} onKeyDown={(e) => e.key === 'Enter' && submit()} placeholder="Tu respuesta" aria-label="Tu respuesta" enterKeyHint="send" autoCorrect="off" />
                <button className="btn-primary" disabled={!answer.trim()} onClick={submit}>Responder</button>
              </div>
              {wrong && <p className="mt-2 text-sm text-danger" role="alert">No es eso. El tabernero arquea una ceja.</p>}
              {hints < allHints.length && <button className="mt-3 text-[11px] uppercase tracking-[0.16em] text-mute underline underline-offset-4" onClick={() => setHints(hints + 1)}>{hints ? 'Otra pista' : 'Pedir una pista'}</button>}
            </>
          )}
          {run?.solved && (
            <p className="narr narr-i"><span className="mb-2 flex items-center gap-2 not-italic text-world"><IconCheck size={18} /><span className="label !mb-0 text-world">Resuelto</span></span>El tabernero sonríe y desliza una moneda de Destino por la barra. Has ganado 1 Punto de Destino: úsalo para tener Ventaja en una tirada d20. Vuelve mañana.</p>
          )}
          {run?.failed && (
            <p className="narr narr-i">La vela se ha consumido. La respuesta era «{riddle.answers[0]}». El tabernero vuelve a dormirse; mañana habrá otro acertijo.</p>
          )}
        </div>
      </section>

      {(run?.solved || run?.failed) && (
        <section className="mt-6 text-left">
          {p.extra ? (
            <div className="card">
              <Eyebrow>Acertijo extra</Eyebrow>
              <p className="narr narr-i mt-2">{p.extra.riddle}</p>
              <div className="mt-3 flex gap-2">
                <input className="input" value={extraAnswer} onChange={(e) => setExtraAnswer(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && checkExtra()} placeholder="Tu respuesta" aria-label="Respuesta al acertijo extra" enterKeyHint="send" />
                <button className="btn-primary" disabled={!extraAnswer.trim()} onClick={checkExtra}>Responder</button>
              </div>
            </div>
          ) : (
            <button className="btn flex w-full items-center justify-center gap-2" disabled={busy} onClick={() => void genExtra()}><IconSparkle size={16} />{busy ? 'El tabernero piensa…' : 'Pedir un acertijo extra (usa tu clave)'}</button>
          )}
          {extraMsg && <p className="mt-2 text-sm text-mute" role="status">{extraMsg}</p>}
        </section>
      )}

      <Divider className="my-8" />
      <section className="text-left">
        <h3 className="display text-3xl">Rumores de la Noche</h3>
        <Eyebrow className="mt-1">Semillas para tu próxima historia</Eyebrow>
        {rumors.map((r) => {
          const saved = p.rumors.some((x) => x.id === r.id);
          const tpl = SETTINGS.find((s) => s.id === r.settingId);
          return (
            <div key={r.id} className="card mt-3">
              <p className="display text-xl">{r.title}</p>
              <p className="narr narr-i mt-1 text-mute">{r.text}</p>
              <div className="mt-3 flex gap-2">
                <button className="chip flex items-center gap-1.5" onClick={() => (saved ? p.removeRumor(r.id) : p.saveRumor({ id: r.id, title: r.title, text: r.text, settingId: r.settingId }))}><IconBookmark size={14} />{saved ? 'Guardado' : 'Guardar'}</button>
                <button className="chip chip-on" onClick={() => onRumorToCampaign({ settingId: r.settingId, premise: r.text, title: r.title, conflict: tpl?.conflict })}>Convertir en campaña</button>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
