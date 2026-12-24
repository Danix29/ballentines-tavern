import { useState } from 'react';
import { RHYTHM_HINT, RHYTHM_LABEL, rhythmOf, type Rhythm } from '@/core/hybrid';
import { AmbientBackdrop } from '@/ui/AmbientBackdrop';
import { IconBack, IconKey } from '@/ui/icons';
import { humanError } from '@/core/humanError';
import { useBack } from '@/services/back';
import { RoomShare } from '@/features/multiplayer/RoomShare';
import type { SessionBackend, SessionSnapshot } from './backend';

/** Sala de espera: el anfitrión inicia cuando quiera (puede ser solo); la escena inicial incorpora a quienes ya están. */
export function Lobby({ snap, backend, onStart, onExit }: { snap: SessionSnapshot; backend: SessionBackend; onStart: () => Promise<void>; onExit: () => void }) {
  const room = snap.room;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useBack(onExit, true, false);
  if (!room) return null;
  const isHost = room.hostId === backend.myId;
  const rhythm = rhythmOf(snap.config, room.pace);
  const players = [...snap.players].sort((a, b) => (a.role === 'host' ? -1 : b.role === 'host' ? 1 : a.nickname.localeCompare(b.nickname)));

  const start = async () => {
    setBusy(true);
    setErr('');
    try {
      await onStart();
    } catch (e) {
      setErr(humanError(e));
      setBusy(false);
    }
  };

  return (
    <div className="relative flex h-full flex-col">
      <AmbientBackdrop />
      <header className="relative z-10 flex items-center gap-1 px-3 py-3">
        <button className="flex h-11 w-11 items-center justify-center rounded-full text-mute" onClick={onExit} aria-label="Salir de la sala"><IconBack size={20} /></button>
        <p className="text-[11px] uppercase tracking-[0.16em] text-mute">Sala de espera</p>
      </header>
      <main tabIndex={0} className="relative z-10 flex-1 space-y-5 overflow-y-auto px-4 pb-8">
        <section className="text-center">
          <h1 className="display text-4xl leading-tight">{snap.config.title}</h1>
          <p className="narr narr-i mt-2 animate-pulse text-mute">Esperando jugadores…</p>
        </section>

        <section className="card"><RoomShare code={room.code} /></section>

        <section className="card">
          <p className="label">Jugadores ({players.length})</p>
          {players.map((p) => {
            const ch = snap.characters.find((c) => c.ownerId === p.id);
            const online = p.id === backend.myId || snap.online.includes(p.id);
            return (
              <div key={p.id} className="flex items-center gap-3 border-b border-line py-2.5 last:border-b-0">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${online ? 'bg-good' : 'bg-line'}`} aria-label={online ? 'Conectado' : 'Desconectado'} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px]">{p.nickname}{p.id === backend.myId ? ' (tú)' : ''}</span>
                  <span className="block truncate text-xs text-mute">{ch ? ch.name : p.role === 'spectator' ? 'Espectador' : 'Creando su personaje…'}</span>
                </span>
                {p.role === 'host' && <span className="chip chip-on shrink-0">Anfitrión</span>}
                {p.hasKey && <IconKey size={14} className="shrink-0 text-world" />}
              </div>
            );
          })}
        </section>

        <section className="card">
          <p className="label">Ritmo de la mesa</p>
          <div className="flex flex-wrap gap-2">
            {(['hibrido', 'directo', 'esperar'] as Rhythm[]).map((r) => (
              <button key={r} disabled={!isHost} aria-pressed={rhythm === r} className={`chip ${rhythm === r ? 'chip-on' : ''} disabled:opacity-60`} onClick={() => void backend.setRhythm?.(r).catch((e: Error) => setErr(e.message))}>{RHYTHM_LABEL[r]}</button>
            ))}
          </div>
          <p className="mt-2 text-xs text-mute">{RHYTHM_HINT[rhythm]}</p>
        </section>

        {err && <p className="text-sm text-danger" role="alert">{err}</p>}
        {isHost ? (
          <button className="btn-primary w-full py-3.5 text-[15px]" disabled={busy} onClick={() => void start()}>{busy ? 'Empezando…' : 'Iniciar partida'}</button>
        ) : (
          <p className="text-center text-sm text-mute">El anfitrión iniciará la partida cuando estéis todos.</p>
        )}
        {isHost && <p className="text-center text-[11px] text-mute">Puedes empezar tú solo; quien se una después entrará en la partida en curso.</p>}
      </main>
    </div>
  );
}
