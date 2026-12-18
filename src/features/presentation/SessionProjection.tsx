import { useEffect, useRef, useState } from 'react';
import { friendlyMessage } from '@/core/gemini/errors';
import { log } from '@/core/logger';
import { supabaseConfigured } from '@/services/supabase/client';
import { useToast } from '@/services/notify';
import { useSettings } from '@/store/settings';
import type { SessionBackend, SessionSnapshot } from '@/features/session/backend';
import { hostProjection } from './channel';
import { openProjectionRoom } from './projectionRoom';
import { PresentationScreen } from './PresentationScreen';

export interface SessionProjectionProps {
  snap: SessionSnapshot;
  backend: SessionBackend;
  narration: { id: string; text: string };
  image?: string | null;
  suggestions: string[];
  busy: boolean;
  error?: string | null;
  /** Tirada pendiente que puede lanzarse desde esta pantalla. */
  onRoll?: () => void;
  onSend: (text: string) => void;
  onExit: () => void;
}

/** Proyección de una partida con Director IA: acción acordada o buzón de acciones de los móviles. */
export default function SessionProjection(p: SessionProjectionProps) {
  const [text, setText] = useState('');
  const [opening, setOpening] = useState(false);
  const host = useRef<ReturnType<typeof hostProjection> | null>(null);
  const nickname = useSettings((s) => s.nickname) || 'Anfitrión';
  const room = p.backend.kind === 'remote' ? p.snap.room : null;
  const isHost = !!room && room.hostId === p.backend.myId;
  const toast = (m: string) => useToast.getState().show(m);
  const { narration, snap } = p;
  const code = room?.pace === 'asincrono' ? room.code : undefined;

  useEffect(() => {
    if (!code || !isHost) return;
    host.current = hostProjection(code, () => undefined, () => undefined);
    return () => {
      host.current?.close();
      host.current = null;
    };
  }, [code, isHost]);
  useEffect(() => {
    host.current?.publish({ kind: 'ia', title: snap.config.title, excerpt: narration.text.slice(0, 400), sceneId: `${narration.id}:${room?.roundNo ?? 0}`, options: p.suggestions, characters: snap.characters.map((c) => c.name) });
  }, [code, isHost, narration.id, room?.roundNo, snap.characters.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const openTable = async () => {
    if (!supabaseConfigured) return toast('Este dispositivo no tiene configurado el multijugador.');
    setOpening(true);
    try {
      if (room) await p.backend.setRhythm?.('esperar');
      else await openProjectionRoom(snap, nickname);
    } catch (e) {
      log.error('proyeccion', 'No se pudo abrir la mesa', (e as Error).message);
      toast(friendlyMessage(e));
    } finally {
      setOpening(false);
    }
  };
  const resolve = () =>
    void p.backend
      .advanceRound(true)
      .then((r) => !r.advanced && toast(r.reason === 'sin_acciones' ? 'Aún no ha llegado ninguna decisión.' : 'El turno ya se está resolviendo.'))
      .catch((e: unknown) => toast(friendlyMessage(e)));
  const submit = (value: string) => {
    if (!value.trim() || p.busy) return;
    p.onSend(value.trim());
    setText('');
  };

  const guests = snap.players.filter((x) => x.role !== 'spectator' && x.id !== room?.hostId);
  const ready = new Set(snap.actions.filter((a) => a.ready && a.roundNo === room?.roundNo).map((a) => a.userId));
  const readyCount = guests.filter((g) => ready.has(g.id)).length;
  const status = (p.busy && <p className="animate-pulse text-center text-mute">El Director está narrando…</p>) || (p.error && <p className="text-center text-sm text-danger">{p.error}</p>);
  const roll = p.onRoll && <button className="btn-primary w-full py-4 text-lg" onClick={p.onRoll}>Lanzar los dados</button>;

  return (
    <PresentationScreen
      title={snap.config.title}
      subtitle={`Capítulo ${snap.config.chapter}`}
      settingId={snap.config.settingId}
      image={p.image}
      narration={narration}
      code={code}
      onExit={p.onExit}
      onNumber={(i) => p.suggestions[i] && !p.onRoll && submit(p.suggestions[i]!)}
      joint={
        <div className="space-y-2">
          {status}
          {roll || (
            <>
              <div className="flex flex-wrap justify-center gap-2">{p.suggestions.map((s) => <button key={s} className="chip !text-[length:var(--proj-opt)]" disabled={p.busy} onClick={() => submit(s)}>{s}</button>)}</div>
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); submit(text); }}>
                <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="¿Qué hace el grupo?" aria-label="Acción acordada por el grupo" />
                <button className="btn-primary" disabled={p.busy || !text.trim()}>Actuar</button>
              </form>
            </>
          )}
        </div>
      }
      mobile={
        <div className="space-y-2">
          {status}
          {roll}
          {!code ? (
            <button className="btn-primary w-full py-3" disabled={opening || (!!room && !isHost)} onClick={() => void openTable()}>{opening ? 'Abriendo la mesa…' : room && !isHost ? 'Solo el anfitrión puede abrir la mesa' : 'Abrir mesa para móviles'}</button>
          ) : (
            <>
              <p className="text-center text-sm text-mute">Sala <span className="display text-2xl tracking-widest text-fg">{code}</span> · {readyCount}/{guests.length} listos</p>
              <div className="flex flex-wrap justify-center gap-2">
                {guests.map((g) => <span key={g.id} className={`chip ${ready.has(g.id) ? 'chip-on' : ''}`}>{g.nickname}{ready.has(g.id) ? ' · listo' : ''}</span>)}
                {guests.length === 0 && <span className="text-xs text-mute">Escanead el QR de mesa para uniros.</span>}
              </div>
              {isHost && <button className="btn-primary w-full py-3" disabled={p.busy || readyCount === 0} onClick={resolve}>Resolver turno</button>}
            </>
          )}
        </div>
      }
    />
  );
}
