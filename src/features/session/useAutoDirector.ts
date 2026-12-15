import { useEffect } from 'react';
import { claimDelayMs } from '@/core/turnLock';
import { keyRing } from '@/store/runtime';
import { useSession } from '@/store/session';
import { triggerDirector } from './turnService';

/**
 * Failover multijugador: cuando la sala queda en "awaiting_ai", cada cliente con clave propia
 * intenta reclamar el turno tras un retardo según su posición en la rotación justa.
 * El RPC claim_ai_turn garantiza que solo uno gana.
 */
export function useAutoDirector(me: { id: string; name: string }) {
  const room = useSession((s) => s.snap?.room);
  const players = useSession((s) => s.snap?.players);
  const backend = useSession((s) => s.backend);

  useEffect(() => {
    if (!backend || backend.kind !== 'remote' || !room || !players) return;
    if (room.turnState !== 'awaiting_ai') return;
    if (!keyRing.hasAny()) return;
    const sorted = [...players].filter((p) => p.role !== 'spectator').sort((a, b) => a.id.localeCompare(b.id));
    const myIdx = sorted.findIndex((p) => p.id === me.id);
    if (myIdx < 0) return;
    const withKey = sorted.map((p, i) => (p.hasKey || p.id === me.id ? i : -1)).filter((i) => i >= 0);
    const failed = room.failedPlayers.map((id) => sorted.findIndex((p) => p.id === id)).filter((i) => i >= 0);
    const delay = claimDelayMs(myIdx, withKey, room.turnSeq, failed);
    if (!Number.isFinite(delay)) return;
    // Si el lock sigue vigente en manos de otro, esperamos a que expire.
    const lockWait = room.lockHolder && room.lockHolder !== me.id ? Math.max(0, room.lockExpires - Date.now()) : 0;
    const t = setTimeout(() => void triggerDirector(me), delay + lockWait + 150);
    return () => clearTimeout(t);
  }, [backend, room, players, me]);
}
