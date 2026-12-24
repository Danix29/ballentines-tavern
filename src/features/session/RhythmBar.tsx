import { RHYTHM_LABEL, rhythmOf, type Rhythm } from '@/core/hybrid';
import { yetToAct } from '@/core/shared';
import type { SessionBackend, SessionSnapshot } from './backend';

/** Ritmo de la mesa en caliente (anfitrión) y respaldo "Resolver turno ahora" para que nunca se bloquee. */
export function RhythmBar({ snap, backend, onError }: { snap: SessionSnapshot; backend: SessionBackend; onError: (m: string) => void }) {
  const room = snap.room;
  if (!room) return null;
  const isHost = room.hostId === backend.myId;
  const rhythm = rhythmOf(snap.config, room.pace);
  const active = snap.players.filter((p) => p.role !== 'spectator');
  const online = active.filter((p) => p.id === backend.myId || snap.online.includes(p.id)).length;
  const missing = rhythm === 'esperar' ? [] : yetToAct(active, snap.messages ?? []);
  return (
    <div className="relative z-10 flex flex-wrap items-center gap-2 border-b border-line px-4 py-2 text-xs">
      <span className="text-[11px] uppercase tracking-[0.12em] text-mute">{RHYTHM_LABEL[rhythm]}{rhythm === 'hibrido' ? ` · ${online} de ${active.length} conectados` : ''}</span>
      {missing.length > 0 && missing.length < active.length && <span className="text-[11px] text-mute">Falta: {missing.map((p) => p.nickname).join(', ')}</span>}
      {isHost && (['hibrido', 'directo', 'esperar'] as Rhythm[]).map((r) => <button key={r} className={`chip ${rhythm === r ? 'chip-on' : ''}`} onClick={() => void backend.setRhythm?.(r).catch((e: Error) => onError(e.message))}>{RHYTHM_LABEL[r]}</button>)}
      {rhythm !== 'esperar' && isHost && <button className="chip ml-auto chip-on" disabled={room.turnState === 'awaiting_ai'} onClick={() => void backend.requestTurn().catch((e: Error) => onError(e.message))}>Resolver turno ahora</button>}
    </div>
  );
}
