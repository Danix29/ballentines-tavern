import { AutoTextarea } from '@/ui/AutoTextarea';
import { useEffect, useRef, useState } from 'react';
import { friendlyMessage } from '@/core/gemini/errors';
import { supabaseConfigured } from '@/services/supabase/client';
import { ensureSession } from '@/services/supabase/auth';
import { keepScreenOn } from '@/services/wakeLock';
import { RemoteBackend, joinRoom } from '@/features/session/remoteBackend';
import { useSettings } from '@/store/settings';
import { Screen } from '@/ui/kit';
import { joinProjection, type ProjectedState } from './channel';
import { HostBar } from './HostBar';
import { STALE_TOKEN_MESSAGE, createHostSender } from './hostSend';

const SENT = 'Decisión enviada — mirando a la pantalla grande';

/** Mando ligero: resumen de la escena y decidir. Sin audio ni narración en el móvil. */
/** Con `hostToken` es el mando del anfitrión: reclama su asiento ya existente, sin registrar otro jugador. */
export default function ControllerView({ code, hostToken, onExit }: { code: string; hostToken?: string; onExit: () => void }) {
  const nickname = useSettings((s) => s.nickname) || 'Jugador';
  const [state, setState] = useState<ProjectedState>();
  const [silent, setSilent] = useState(false);
  const [sent, setSent] = useState<{ sceneId: string; index: number }>();
  const [text, setText] = useState('');
  const [who, setWho] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const stateRef = useRef<ProjectedState | undefined>(undefined);
  const sender = useRef<ReturnType<typeof createHostSender> | null>(null);
  const channel = useRef<ReturnType<typeof joinProjection> | null>(null);
  const player = useRef<RemoteBackend | null>(null);

  useEffect(() => {
    if (!supabaseConfigured) {
      setMsg('Este dispositivo no tiene configurado el multijugador.');
      return;
    }
    const release = keepScreenOn();
    channel.current = joinProjection(code, crypto.randomUUID(), (st) => {
      stateRef.current = st;
      setState(st);
      sender.current?.ack(st.control?.hostAck);
    });
    if (hostToken) {
      sender.current = createHostSender({
        send: (reqId, text) => channel.current?.action(hostToken, text, reqId),
        onPending: (t) => setWaiting(t !== null),
        onConfirmed: () => {
          setSent({ sceneId: stateRef.current?.sceneId ?? '', index: -1 });
          setMsg('');
        },
        onTimeout: (t) => {
          setText(t);
          setMsg(STALE_TOKEN_MESSAGE);
        },
      });
    }
    const t = setTimeout(() => setSilent(true), 6000);
    return () => {
      clearTimeout(t);
      sender.current?.dispose();
      release();
      channel.current?.close();
    };
  }, [code, hostToken]);

  const send = async (value: string) => {
    if (!value.trim() || !state) return;
    setBusy(true);
    setMsg('');
    try {
      if (hostToken) {
        // El ordenador anfitrión la envía con su propio asiento; solo su acuse (reqId) la da por enviada.
        setText('');
        sender.current?.submit(value.trim());
        return;
      } else {
        if (!player.current) {
          const me = await ensureSession(nickname);
          const room = await joinRoom(code, nickname, false);
          player.current = new RemoteBackend(room.id, me.id, nickname);
        }
        await player.current.submitAction(value.trim(), who || state.characters[0] || nickname);
      }
      setSent({ sceneId: state.sceneId, index: -1 });
      setText('');
    } catch (e) {
      setMsg(friendlyMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const vote = (index: number) => {
    channel.current?.vote(index, state!.sceneId);
    setSent({ sceneId: state!.sceneId, index });
  };

  const done = !!state && sent?.sceneId === state.sceneId;
  return (
    <Screen title={hostToken ? `Mi mando · ${code}` : `Mando · ${code}`} onBack={onExit}>
      {hostToken && state && <HostBar control={state.control} onCommand={(c) => channel.current?.command(hostToken, c)} />}
      {!state && <p className="narr narr-i text-center text-mute">{silent ? 'No hay ninguna pantalla proyectando con ese código. Comprueba que la mesa sigue abierta.' : 'Buscando la pantalla grande…'}</p>}
      {state && (
        <>
          <p className="display text-2xl">{state.title}</p>
          <p className="narr mb-4 line-clamp-5 !text-base text-mute">{state.excerpt}</p>
          {done && <p className="mb-3 text-center text-world">{SENT}</p>}
          {state.kind === 'historia' ? (
            state.options.map((o, i) => <button key={o} className={`card mb-3 flex min-h-[64px] w-full items-center gap-3 text-left text-lg ${done && sent?.index === i ? '!border-world' : ''}`} onClick={() => vote(i)}><span className="display text-3xl text-world">{i + 1}</span>{o}</button>)
          ) : (
            !done && (
              <>
                {!hostToken && state.characters.length > 1 && (
                  <div className="mb-3 flex flex-wrap gap-2">{state.characters.map((c) => <button key={c} className={`chip ${(who || state.characters[0]) === c ? 'chip-on' : ''}`} onClick={() => setWho(c)}>{c}</button>)}</div>
                )}
                <div className="mb-3 flex flex-wrap gap-2">{state.options.map((o) => <button key={o} className="chip !text-sm" disabled={busy || waiting} onClick={() => void send(o)}>{o}</button>)}</div>
                <AutoTextarea className="mb-2 min-h-24" rows={3} maxHeight={200} value={text} onChange={setText} placeholder="¿Qué haces?" aria-label="Tu acción" />
                <button className="btn-primary w-full py-4" disabled={busy || waiting || !text.trim()} onClick={() => void send(text)}>{waiting ? 'Enviando al ordenador…' : busy ? 'Enviando…' : 'Enviar decisión'}</button>
              </>
            )
          )}
        </>
      )}
      {msg && <p className="mt-3 text-sm text-danger">{msg}</p>}
    </Screen>
  );
}
