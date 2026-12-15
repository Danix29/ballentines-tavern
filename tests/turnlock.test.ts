import { describe, expect, it } from 'vitest';
import { claimDelayMs, runWithTurnLock, type ClaimResult, type TurnLockApi } from '@/core/turnLock';
import { QuotaExhaustedError } from '@/core/gemini/director';

/** Simulación en memoria de claim/release_ai_turn con la misma semántica que el SQL. */
class FakeRoom {
  state: 'idle' | 'awaiting_ai' = 'awaiting_ai';
  holder: string | null = null;
  expires = 0;
  seq = 0;
  failed: string[] = [];
  now = 0;
  api(uid: string): TurnLockApi {
    return {
      claim: async (ttl): Promise<ClaimResult> => {
        if (this.state !== 'awaiting_ai') return { granted: false, seq: this.seq, reason: 'not_awaiting' };
        if (this.holder && this.expires > this.now && this.holder !== uid) return { granted: false, seq: this.seq, reason: 'busy' };
        this.holder = uid;
        this.expires = this.now + ttl * 1000;
        return { granted: true, seq: this.seq };
      },
      release: async (success) => {
        if (this.holder !== uid) return;
        this.holder = null;
        if (success) { this.state = 'idle'; this.seq++; this.failed = []; }
        else this.failed.push(uid);
      },
    };
  }
}

describe('Turn Lock', () => {
  it('solo un cliente gana la reclamación concurrente', async () => {
    const room = new FakeRoom();
    let calls = 0;
    const work = async () => { calls++; await new Promise((r) => setTimeout(r, 5)); };
    const results = await Promise.all(['a', 'b', 'c'].map((u) => runWithTurnLock(room.api(u), work)));
    expect(results.filter((r) => r === 'done')).toHaveLength(1);
    expect(calls).toBe(1);
    expect(room.seq).toBe(1);
  });
  it('tras completar, los demás ven "idle" y no repiten la llamada', async () => {
    const room = new FakeRoom();
    await runWithTurnLock(room.api('a'), async () => {});
    expect(await runWithTurnLock(room.api('b'), async () => { throw new Error('no debe ejecutarse'); })).toBe('idle');
  });
  it('failover: cuota agotada libera el lock y otro jugador completa el turno', async () => {
    const room = new FakeRoom();
    const r1 = await runWithTurnLock(room.api('a'), async () => { throw new QuotaExhaustedError(); });
    expect(r1).toBe('failed_quota');
    expect(room.holder).toBeNull();
    expect(room.state).toBe('awaiting_ai');
    expect(room.failed).toEqual(['a']);
    expect(await runWithTurnLock(room.api('b'), async () => {})).toBe('done');
  });
  it('un lock vigente bloquea a otros y expirado se puede tomar', async () => {
    const room = new FakeRoom();
    await room.api('a').claim(45);
    expect(await runWithTurnLock(room.api('b'), async () => {})).toBe('busy');
    room.now = 46_000;
    expect(await runWithTurnLock(room.api('b'), async () => {})).toBe('done');
  });
  it('un error genérico también libera el lock', async () => {
    const room = new FakeRoom();
    expect(await runWithTurnLock(room.api('a'), async () => { throw new Error('red'); })).toBe('failed_error');
    expect(room.holder).toBeNull();
  });
});

describe('rotación justa', () => {
  it('el jugador que toca intenta primero y el resto escalona', () => {
    const idx = [0, 1, 2];
    expect(claimDelayMs(1, idx, 1)).toBe(0);
    expect(claimDelayMs(2, idx, 1)).toBe(2500);
    expect(claimDelayMs(0, idx, 1)).toBe(5000);
    expect(claimDelayMs(0, idx, 3)).toBe(0);
  });
  it('excluye a quien no tiene clave o ya falló', () => {
    expect(claimDelayMs(2, [0, 1], 0)).toBe(Number.POSITIVE_INFINITY);
    expect(claimDelayMs(1, [0, 1, 2], 0, [0])).toBe(0);
    expect(claimDelayMs(0, [0, 1, 2], 0, [0])).toBe(Number.POSITIVE_INFINITY);
  });
});
