import type { PlayerInfo, RoomInfo, RoundAction } from './backend';

/** Estado del modo asíncrono: quién ha respondido y quién falta + resolver ronda. */
export function RoundBar({ room, players, actions, meId, onAdvance }: { room: RoomInfo; players: PlayerInfo[]; actions: RoundAction[]; meId: string; onAdvance: (force: boolean) => void }) {
  const active = players.filter((p) => p.role !== 'spectator');
  const ready = new Set(actions.filter((a) => a.ready).map((a) => a.userId));
  const missing = active.filter((p) => !ready.has(p.id));
  return (
    <div className="border-b border-line px-3 py-2 text-xs">
      <div className="flex items-center justify-between">
        <span className="text-mute">Ronda {room.roundNo} · {ready.size}/{active.length} han respondido</span>
        <div className="flex gap-2">
          <button className="chip chip-on" disabled={ready.size === 0 || room.turnState === 'awaiting_ai'} onClick={() => onAdvance(false)}>Resolver ronda</button>
          {room.hostId === meId && missing.length > 0 && <button className="chip" onClick={() => onAdvance(true)}>Forzar</button>}
        </div>
      </div>
      <div className="mt-1 flex flex-wrap gap-1">
        {active.map((p) => <span key={p.id} className={`chip ${ready.has(p.id) ? 'chip-on' : ''}`}>{ready.has(p.id) ? '✔' : '⏳'} {p.nickname}</span>)}
      </div>
    </div>
  );
}
