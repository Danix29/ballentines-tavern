import { useEffect, useRef, useState } from 'react';
import { DEGREE_LABEL, type Degree } from '@/core/rules/d20';
import { CIPHER_SYMBOLS, breathPhase, breathScore, calmRelief, cipherCheck, cipherSequence, lockpick, markerAt, miniToDegree, type MiniResult } from '@/core/minigames';
import { Modal } from '@/ui/kit';
import type { ActionCtx } from './types';

type Game = 'cerradura' | 'cifrado' | 'calma';
const NAMES: Record<Game, string> = { cerradura: 'Forzar cerradura', cifrado: 'Descifrar símbolos', calma: 'Respirar y calmarse' };
const TRAIT: Record<Game, string> = { cerradura: 'sigilo', cifrado: 'ingenio', calma: 'temple' };

function Lockpick({ onDone }: { onDone: (r: MiniResult) => void }) {
  const [zone] = useState(() => ({ c: 0.3 + Math.random() * 0.4, w: 0.2 }));
  const [pos, setPos] = useState(0);
  const t0 = useRef(performance.now());
  const raf = useRef(0);
  useEffect(() => {
    const loop = () => {
      setPos(markerAt(performance.now() - t0.current));
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf.current);
  }, []);
  return (
    <>
      <p className="narr mb-3 text-mute">Pulsa cuando el marcador esté sobre la zona clara. El centro exacto es un golpe perfecto.</p>
      <div className="relative mb-4 h-10 rounded-xl border border-line">
        <div className="absolute inset-y-0 rounded-md bg-world/25" style={{ left: `${(zone.c - zone.w / 2) * 100}%`, width: `${zone.w * 100}%` }} />
        <div className="absolute inset-y-0 w-1 rounded bg-fg" style={{ left: `${pos * 100}%` }} />
      </div>
      <button className="btn-primary w-full py-4" onClick={() => onDone(lockpick(markerAt(performance.now() - t0.current), zone.c, zone.w))}>Forzar</button>
    </>
  );
}

function Cipher({ onDone }: { onDone: (r: MiniResult) => void }) {
  const [seq] = useState(() => cipherSequence(4));
  const [show, setShow] = useState(true);
  const [input, setInput] = useState<number[]>([]);
  useEffect(() => {
    const t = setTimeout(() => setShow(false), 2800);
    return () => clearTimeout(t);
  }, []);
  const tap = (i: number) => {
    const next = [...input, i];
    setInput(next);
    if (next.length === seq.length) onDone(cipherCheck(seq, next));
  };
  return (
    <>
      <p className="narr mb-3 text-mute">{show ? 'Memoriza el orden de los símbolos.' : 'Repite la secuencia.'}</p>
      <div className="mb-4 flex min-h-12 justify-center gap-2">{(show ? seq : input).map((s, i) => <span key={i} className="chip chip-on px-4 py-2">{CIPHER_SYMBOLS[s]}</span>)}</div>
      {!show && <div className="grid grid-cols-3 gap-2">{CIPHER_SYMBOLS.map((s, i) => <button key={s} className="btn" onClick={() => tap(i)}>{s}</button>)}</div>}
    </>
  );
}

function Calm({ onDone }: { onDone: (r: MiniResult) => void }) {
  const [t, setT] = useState(0);
  const [taps, setTaps] = useState<number[]>([]);
  const t0 = useRef(performance.now());
  const raf = useRef(0);
  useEffect(() => {
    const loop = () => {
      setT(performance.now() - t0.current);
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf.current);
  }, []);
  const ph = breathPhase(t);
  const scale = ph < 0.5 ? 0.6 + ph * 0.8 : 1 - (ph - 0.5) * 0.8;
  return (
    <>
      <p className="narr mb-3 text-mute">Inhala mientras el círculo crece. Toca justo cuando termine de crecer; hazlo 5 veces.</p>
      <div className="mx-auto mb-4 flex h-44 w-44 items-center justify-center">
        <div className="h-full w-full rounded-full border border-world/60 bg-world/15" style={{ transform: `scale(${scale})` }} />
      </div>
      <button className="btn-primary w-full py-4" onClick={() => { const n = [...taps, performance.now() - t0.current]; setTaps(n); if (n.length >= 5) onDone(breathScore(n)); }}>Marcar ritmo ({taps.length}/5)</button>
    </>
  );
}

/** Minijuegos táctiles breves y opcionales; siempre se puede omitir y resolver con una tirada directa. */
export function MinigamesModal({ ctx }: { ctx: ActionCtx }) {
  const [game, setGame] = useState<Game | null>(null);
  const [res, setRes] = useState<{ degree: Degree; note: string; relief: number } | null>(null);
  const ch = ctx.active;
  if (!ch) return null;

  const done = (g: Game, r: MiniResult) => setRes({ degree: miniToDegree(r), note: r === 'perfecto' ? 'Resultado perfecto.' : r === 'bien' ? 'Lo logra, pero no sin tensión.' : 'No sale bien.', relief: g === 'calma' ? calmRelief(r) : 0 });
  const skip = async (g: Game) => {
    const o = await ctx.onRoll({ label: `${ch.name} · ${NAMES[g]}`, modifier: ch.traits[TRAIT[g] as keyof typeof ch.traits] ?? 0, reason: NAMES[g], trait: TRAIT[g] });
    if (o) setRes({ degree: o.degree, note: 'Resuelto con una tirada directa.', relief: g === 'calma' && (o.degree === 'exito' || o.degree === 'critico') ? 2 : 0 });
  };
  const apply = async () => {
    if (!res || !game) return;
    if (res.relief) await ctx.updateCharacter({ ...ch, stress: Math.max(0, ch.stress - res.relief) });
    await ctx.post(`Minijuego (${NAMES[game]}): ${DEGREE_LABEL[res.degree]}. ${res.note}${res.relief ? ` Alivia ${res.relief} de estrés.` : ''}`);
    ctx.trigger();
    ctx.close();
  };

  return (
    <Modal title="Minijuegos" onClose={ctx.close}>
      {!game && (Object.keys(NAMES) as Game[]).map((g) => <button key={g} className="card mb-2 block w-full text-left" onClick={() => setGame(g)}>{NAMES[g]}</button>)}
      {game && !res && (
        <>
          {game === 'cerradura' && <Lockpick onDone={(r) => done(game, r)} />}
          {game === 'cifrado' && <Cipher onDone={(r) => done(game, r)} />}
          {game === 'calma' && <Calm onDone={(r) => done(game, r)} />}
          <button className="mt-4 w-full text-center text-[11px] uppercase tracking-[0.14em] text-mute underline underline-offset-4" onClick={() => void skip(game)}>Omitir y tirar directamente</button>
        </>
      )}
      {res && game && (
        <div className="card text-center">
          <p className="display text-3xl">{DEGREE_LABEL[res.degree]}</p>
          <p className="narr mt-1 text-mute">{res.note}</p>
          <button className="btn-primary mt-3 w-full" onClick={() => void apply()}>Contárselo al Director</button>
        </div>
      )}
    </Modal>
  );
}
