import { useEffect, useRef, useState } from 'react';
import { roundCounts, runAdvance, type ControlState, type HostCommand } from '@/core/hostControl';
import { speakMessage, stopSpeaking, useTts } from '@/services/tts';
import { friendlyMessage } from '@/core/gemini/errors';
import { log } from '@/core/logger';
import { supabaseConfigured } from '@/services/supabase/config';
import { useToast } from '@/services/notify';
import { useSettings } from '@/store/settings';
import type { SessionBackend, SessionSnapshot } from '@/features/session/backend';
import { hostProjection } from './channel';
import { hostTokenFor } from './hostToken';
import { openProjectionRoom } from './projectionRoom';
import { castNames } from '@/features/session/cast';
import { PresentationScreen } from './PresentationScreen';

export interface SessionProjectionProps {
  snap: SessionSnapshot;
  backend: SessionBackend;
  narration: { id: string; text: string };
  image?: string | null;
  suggestions: string[];
  busy: boolean;
  error?: string | null;
  /** Último turno fallido (error local o nadie puede responder): se difunde al mando del anfitrión. */
  failed?: boolean;
  /** Reintenta el turno limpiando antes el error visible. */
  onRetry?: () => void;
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

  const speaking = useTts((x) => x.speakingId === narration.id);
  const [ack, setAck] = useState<string>();
  const latest = useRef(p);
  latest.current = p;
  const hostCommand = (cmd: HostCommand) => {
    const cur = latest.current;
    if (cmd === 'retry') return cur.onRetry?.();
    if (cmd === 'narrator') return useTts.getState().speakingId ? stopSpeaking() : void speakMessage(cur.narration.id, cur.narration.text, (m) => useToast.getState().show(m), { cast: castNames(cur.snap) });
    void runAdvance(cur.backend, cmd === 'force', (m) => useToast.getState().show(m), friendlyMessage);
  };
  useEffect(() => {
    if (!code || !isHost) return;
    host.current = hostProjection(code, () => undefined, () => undefined, {
      token: () => hostTokenFor(code),
      // El móvil del anfitrión actúa sobre el asiento del anfitrión: mismo envío que desde el ordenador.
      handlers: { command: hostCommand, action: (text, reqId) => { latest.current.onSend(text); if (reqId) setAck(reqId); } },
    });
    return () => {
      host.current?.close();
      host.current = null;
    };
  }, [code, isHost]);
  const counts = roundCounts(snap.players, snap.actions.filter((a) => a.ready && a.roundNo === room?.roundNo).map((a) => a.userId));
  const control: ControlState = {
    ready: counts.ready, total: counts.total, hostReady: !!room && snap.actions.some((a) => a.ready && a.roundNo === room.roundNo && a.userId === room.hostId),
    failed: !!p.failed, busy: p.busy, speaking, canForce: counts.ready < counts.total, ...(ack ? { hostAck: ack } : {}),
  };
  const ctlKey = JSON.stringify(control);
  useEffect(() => {
    host.current?.publish({ kind: 'ia', title: snap.config.title, excerpt: narration.text.slice(0, 400), sceneId: `${narration.id}:${room?.roundNo ?? 0}`, options: p.suggestions, characters: snap.characters.map((c) => c.name), control });
  }, [code, isHost, narration.id, room?.roundNo, snap.characters.length, ctlKey]); // eslint-disable-line react-hooks/exhaustive-deps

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
  const resolve = () => void runAdvance(p.backend, true, toast, friendlyMessage);
  const submit = (value: string) => {
    if (!value.trim() || p.busy) return;
    p.onSend(value.trim());
    setText('');
  };

  const guests = snap.players.filter((x) => x.role !== 'spectator');
  const ready = new Set(snap.actions.filter((a) => a.ready && a.roundNo === room?.roundNo).map((a) => a.userId));
  const readyCount = counts.ready;
  const status = p.failed || p.error ? (
    <div className="flex items-center justify-center gap-3">
      <p className="text-center text-sm text-danger">{p.error ?? 'Nadie puede responder.'}</p>
      {p.onRetry && <button className="btn !py-1.5" onClick={p.onRetry}>Reintentar</button>}
    </div>
  ) : (
    p.busy && <p className="animate-pulse text-center text-mute">El Director está narrando…</p>
  );
  const roll = p.onRoll && <button className="btn-primary w-full py-4 text-lg" onClick={p.onRoll}>Lanzar los dados</button>;

  return (
    <PresentationScreen
      cast={castNames(snap)}
      title={snap.config.title}
      subtitle={`Capítulo ${snap.config.chapter}`}
      settingId={snap.config.settingId}
      image={p.image}
      narration={narration}
      code={code}
      hostToken={code && isHost ? hostTokenFor(code) : undefined}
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
              <p className="text-center text-sm text-mute">Sala <span className="display text-2xl tracking-widest text-fg">{code}</span> · {readyCount}/{counts.total} listos</p>
              <div className="flex flex-wrap justify-center gap-2">
                {guests.map((g) => <span key={g.id} className={`chip ${ready.has(g.id) ? 'chip-on' : ''}`}>{g.nickname}{g.id === room?.hostId ? ' (anfitrión)' : ''}{ready.has(g.id) ? ' · listo' : ''}</span>)}
                {guests.length <= 1 && <span className="text-xs text-mute">Escanead el QR de mesa para uniros.</span>}
              </div>
              {isHost && <button className="btn-primary w-full py-3" disabled={p.busy || readyCount === 0} onClick={resolve}>Resolver turno</button>}
            </>
          )}
        </div>
      }
    />
  );
}
