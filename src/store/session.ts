import { create } from 'zustand';
import type { ChangeEvent, SessionBackend, SessionSnapshot } from '@/features/session/backend';
import { log } from '@/core/logger';
import { logCharacterChange } from '@/services/characterLog';
import { insertByTime } from '@/core/perf';
import { mergeHidden } from '@/features/session/remoteMap';

const upsert = <T extends { id: string }>(arr: T[], row: T): T[] => {
  const i = arr.findIndex((x) => x.id === row.id);
  if (i < 0) return [...arr, row];
  const next = arr.slice();
  next[i] = row;
  return next;
};

interface SessionState {
  backend: SessionBackend | null;
  snap: SessionSnapshot | null;
  busy: boolean;
  error: string | null;
  /** Epoch ms hasta el que el Director "piensa" (espera inmersiva de 30 s tras fallar toda la cascada). */
  wait: number | null;
  setWait: (until: number | null) => void;
  /** Personaje activo en este dispositivo (Pass & Play cambia de uno a otro). */
  activeCharacterId: string | null;
  open: (b: SessionBackend, activeCharacterId?: string | null) => Promise<void>;
  close: () => void;
  apply: (e: ChangeEvent) => void;
  setBusy: (busy: boolean, error?: string | null) => void;
  setActive: (id: string | null) => void;
  patchConfig: (patch: Partial<SessionSnapshot['config']>) => void;
}

let unsub: (() => void) | null = null;

export const useSession = create<SessionState>((set, get) => ({
  backend: null,
  snap: null,
  busy: false,
  error: null,
  wait: null,
  setWait: (until) => set({ wait: until }),
  activeCharacterId: null,
  async open(b, activeCharacterId = null) {
    get().close();
    const snap = await b.load();
    const mine = snap.characters.find((c) => c.ownerId === b.myId);
    set({ backend: b, snap, busy: false, error: null, activeCharacterId: activeCharacterId ?? mine?.id ?? snap.characters[0]?.id ?? null });
    unsub = b.subscribe((e) => get().apply(e));
    log.info('session', `Sesión abierta (${b.kind})`, { campaign: snap.campaignId });
  },
  close() {
    unsub?.();
    unsub = null;
    get().backend?.close();
    set({ backend: null, snap: null, busy: false, error: null, wait: null });
  },
  apply(e) {
    set((s) => {
      if (!s.snap) return s;
      const snap = { ...s.snap };
      switch (e.table) {
        case 'messages':
          if (e.deleted) {
            snap.messages = snap.messages.filter((m) => m.id !== e.row.id);
            break;
          }
          if (e.edited) {
            snap.messages = snap.messages.map((m) => (m.id === e.row.id ? e.row : m));
            break;
          }
          if (snap.messages.some((m) => m.id === e.row.id)) return s;
          snap.messages = insertByTime(snap.messages, e.row);
          break;
        case 'clocks': snap.clocks = upsert(snap.clocks, e.row); break;
        case 'entities': snap.entities = upsert(snap.entities, e.row); break;
        case 'characters': {
          const prev = snap.characters.find((c) => c.id === e.row.id);
          if (prev) logCharacterChange(prev, e.row);
          snap.characters = upsert(snap.characters, { ...mergeHidden(e.row, prev?.ownerId === s.backend?.myId || s.backend?.kind === 'local' ? prev : undefined), secret: e.row.secret || prev?.secret || '' });
          break;
        }
        case 'config': snap.config = e.row; break;
        case 'presence': snap.online = e.ids; break;
        case 'drop': snap.messages = snap.messages.filter((m) => m.id !== e.id); break;
        case 'resync': {
          // Conserva los mensajes optimistas aún sin confirmar y la presencia actual.
          // Formato `pending:<uuid>` (remoteBackend): se descarta el provisional cuyo uuid ya llegó confirmado.
          const confirmed = new Set(e.row.messages.map((m) => m.id));
          const pending = s.snap.messages.filter((m) => m.id.startsWith('pending:') && !confirmed.has(m.id.slice('pending:'.length)));
          return { snap: { ...e.row, online: s.snap.online, messages: [...e.row.messages, ...pending].sort((a, b) => a.createdAt - b.createdAt) } };
        }
        case 'rolls': snap.rolls = upsert(snap.rolls, e.row); break;
        case 'room': snap.room = e.row; if (e.row.config) snap.config = e.row.config; if (snap.room.roundNo !== s.snap.room?.roundNo) snap.actions = []; break;
        case 'players':
          snap.players = e.deleted ? snap.players.filter((p) => p.id !== e.row.id) : [...snap.players.filter((p) => p.id !== e.row.id), e.row];
          break;
        case 'actions':
          if (e.row.roundNo === snap.room?.roundNo) snap.actions = [...snap.actions.filter((a) => a.userId !== e.row.userId), e.row];
          break;
      }
      return { snap };
    });
  },
  setBusy: (busy, error = null) => set({ busy, error }),
  setActive: (id) => set({ activeCharacterId: id }),
  patchConfig(patch) {
    const { snap, backend } = get();
    if (!snap || !backend) return;
    const config = { ...snap.config, ...patch };
    set({ snap: { ...snap, config } });
    void backend.saveConfig(config);
  },
}));
