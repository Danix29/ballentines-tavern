import { useEffect, useRef, useState } from 'react';
import { castVote, leaders, pickWinner, randomCode, tally, type Votes } from '@/core/presentation';
import { supabaseConfigured } from '@/services/supabase/config';
import { useToast } from '@/services/notify';
import { hostProjection } from './channel';
import { PresentationScreen } from './PresentationScreen';

export interface StoryProjectionProps {
  title: string;
  sceneTitle?: string;
  settingId: string;
  sceneId: string;
  text: string;
  options: string[];
  ending?: string;
  /** Tirada pendiente: etiqueta del botón. */
  pending?: string;
  busy: boolean;
  onPick: (index: number) => void;
  onRoll: () => void;
  onExit: () => void;
}

/** Proyección de una historia: elección conjunta o votación desde los móviles. */
export default function StoryProjection(p: StoryProjectionProps) {
  const [code, setCode] = useState<string>();
  const [votes, setVotes] = useState<Votes>({});
  const [peers, setPeers] = useState(0);
  const host = useRef<ReturnType<typeof hostProjection> | null>(null);
  const scene = useRef({ id: p.sceneId, options: p.options.length });
  scene.current = { id: p.sceneId, options: p.options.length };
  const { sceneId, title, text, options } = p;

  useEffect(() => () => host.current?.close(), []);
  useEffect(() => {
    setVotes({});
  }, [sceneId]);
  useEffect(() => {
    host.current?.publish({ kind: 'historia', title, excerpt: text.slice(0, 400), sceneId, options, characters: [] });
  }, [code, title, text, sceneId, options.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps

  const openTable = () => {
    if (host.current) return; // un doble clic no abre dos mesas
    if (!supabaseConfigured) return useToast.getState().show('Este dispositivo no tiene configurado el multijugador.');
    const next = randomCode();
    host.current = hostProjection(next, (v) => v.sceneId === scene.current.id && setVotes((old) => castVote(old, v.voter, v.index, scene.current.options)), setPeers);
    setCode(next);
  };

  const counts = tally(votes, options.length);
  const top = leaders(counts);
  const apply = () => {
    const winner = pickWinner(counts);
    if (winner !== null) p.onPick(winner);
  };
  const roll = p.pending && <button className="btn-primary w-full py-4 text-lg" disabled={p.busy} onClick={p.onRoll}>{p.pending}</button>;
  const ending = p.ending && <p className="display text-center text-3xl text-world">{p.ending}</p>;

  return (
    <PresentationScreen
      title={p.title}
      subtitle={p.sceneTitle}
      settingId={p.settingId}
      narration={{ id: `proyeccion:${sceneId}`, text }}
      code={code}
      onExit={p.onExit}
      onNumber={(i) => !p.busy && i < options.length && !p.pending && p.onPick(i)}
      joint={ending || roll || (
        <div className="grid gap-2 sm:grid-cols-2 desk:grid-cols-3">
          {options.map((o, i) => <button key={o} className="card flex items-center gap-3 !py-4 text-left text-[length:var(--proj-opt)]" disabled={p.busy} onClick={() => p.onPick(i)}><span className="display text-3xl text-world">{i + 1}</span>{o}</button>)}
        </div>
      )}
      mobile={ending || (!code ? (
        <button className="btn-primary w-full py-3" onClick={openTable}>Abrir mesa para móviles</button>
      ) : (
        <div className="space-y-2">
          <p className="text-center text-sm text-mute">Sala <span className="display text-2xl tracking-widest text-fg">{code}</span> · {peers} {peers === 1 ? 'móvil conectado' : 'móviles conectados'}</p>
          {roll || options.map((o, i) => (
            <div key={o} className={`relative overflow-hidden rounded-xl border px-3 py-2 ${top.includes(i) ? 'border-world/60' : 'border-line'}`}>
              <span className="absolute inset-y-0 left-0 bg-world/20" style={{ width: `${peers || counts[i] ? (counts[i]! / Math.max(peers, Object.keys(votes).length, 1)) * 100 : 0}%` }} />
              <span className="relative flex justify-between gap-3"><span>{i + 1}. {o}</span><span className="tabular-nums">{counts[i]}</span></span>
            </div>
          ))}
          {!p.pending && <button className="btn-primary w-full py-3" disabled={p.busy || top.length === 0} onClick={apply}>{top.length > 1 ? 'Aplicar (empate: se elige al azar)' : 'Aplicar opción elegida'}</button>}
        </div>
      ))}
    />
  );
}
