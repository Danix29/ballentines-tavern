import { create } from 'zustand';
import { loadJson, saveJson } from '@/services/storage/prefs';
import type { DiceSetId, TrayId } from '@/features/dice3d/sets';
import { isSetUnlocked } from '@/core/unlocks';
import { todayKey } from '@/core/riddles';

export interface SavedRumor { id: string; title: string; text: string; settingId: string; savedAt: number }
export interface Moment { id: string; campaign: string; author: string; text: string; savedAt: number; messageId?: string; campaignId?: string }
export interface RiddleRun { date: string; startedAt: number; attempts: number; solved: boolean; failed: boolean }
export interface ExtraRiddle { riddle: string; answer: string; hint: string }

export interface Profile {
  destiny: number;
  xp: number;
  riddlesSolved: number;
  crits: number;
  fumbles: number;
  chapters: number;
  streak: number;
  lastSolved: string;
  equippedSet: DiceSetId;
  tray: TrayId;
  run: RiddleRun | null;
  extra: ExtraRiddle | null;
  rumors: SavedRumor[];
  moments: Moment[];
  titles: string[];
}

const DEFAULTS: Profile = {
  destiny: 1, xp: 0, riddlesSolved: 0, crits: 0, fumbles: 0, chapters: 0, streak: 0, lastSolved: '',
  equippedSet: 'obsidiana', tray: 'terciopelo', run: null, extra: null, rumors: [], moments: [], titles: [],
};
const KEY = 'bt.profile';
export const RIDDLE_SECONDS = 180;
export const MAX_ATTEMPTS = 3;

interface ProfileStore extends Profile {
  addXp: (n: number) => void;
  addDestiny: (n: number) => void;
  spendDestiny: () => boolean;
  recordRoll: (degree: string | undefined) => void;
  recordChapter: () => void;
  equip: (id: DiceSetId) => boolean;
  setTray: (t: TrayId) => void;
  startRiddle: () => void;
  /** Registra el resultado de un intento sobre el acertijo diario. Devuelve true si se resuelve y premia. */
  resolveAttempt: (correct: boolean, timedOut: boolean) => boolean;
  rewardExtra: () => void;
  setExtra: (e: ExtraRiddle | null) => void;
  saveRumor: (r: Omit<SavedRumor, 'savedAt'>) => void;
  removeRumor: (id: string) => void;
  addMoment: (m: Omit<Moment, 'id' | 'savedAt'>) => void;
  removeMoment: (id: string) => void;
  restoreMoment: (m: Moment) => void;
  /** Marca o desmarca un pasaje (por id de mensaje). Devuelve true si queda marcado. */
  toggleMoment: (m: Omit<Moment, 'id' | 'savedAt'> & { messageId: string }) => boolean;
  addTitle: (t: string) => void;
}

const initial = loadJson<Profile>(KEY, DEFAULTS);

export const useProfile = create<ProfileStore>((set, get) => {
  const commit = (patch: Partial<Profile>) => {
    set(patch);
    const { addXp: _a, ...rest } = get() as ProfileStore & Record<string, unknown>;
    const data = Object.fromEntries(Object.entries(rest).filter(([, v]) => typeof v !== 'function'));
    saveJson(KEY, data);
  };
  return {
    ...initial,
    addXp: (n) => commit({ xp: get().xp + n }),
    addDestiny: (n) => commit({ destiny: get().destiny + n }),
    spendDestiny: () => {
      if (get().destiny <= 0) return false;
      commit({ destiny: get().destiny - 1 });
      return true;
    },
    recordRoll: (degree) => {
      if (degree === 'critico') commit({ crits: get().crits + 1, xp: get().xp + 5 });
      else if (degree === 'pifia') commit({ fumbles: get().fumbles + 1, xp: get().xp + 1 });
    },
    recordChapter: () => commit({ chapters: get().chapters + 1, xp: get().xp + 20 }),
    equip: (id) => {
      if (!isSetUnlocked(id, get())) return false;
      commit({ equippedSet: id });
      return true;
    },
    setTray: (tray) => commit({ tray }),
    startRiddle: () => {
      const date = todayKey();
      const run = get().run;
      if (run?.date === date) return;
      commit({ run: { date, startedAt: Date.now(), attempts: 0, solved: false, failed: false } });
    },
    resolveAttempt: (correct, timedOut) => {
      const run = get().run;
      if (!run || run.date !== todayKey() || run.solved || run.failed) return false;
      const attempts = run.attempts + 1;
      if (correct && !timedOut) {
        const y = new Date(Date.now() - 864e5);
        const streak = get().lastSolved === todayKey(y) ? get().streak + 1 : 1;
        commit({ run: { ...run, attempts, solved: true }, destiny: get().destiny + 1, xp: get().xp + 30, riddlesSolved: get().riddlesSolved + 1, streak, lastSolved: todayKey() });
        return true;
      }
      commit({ run: { ...run, attempts, failed: timedOut || attempts >= MAX_ATTEMPTS } });
      return false;
    },
    rewardExtra: () => commit({ xp: get().xp + 8, riddlesSolved: get().riddlesSolved + 1, extra: null }),
    setExtra: (extra) => commit({ extra }),
    saveRumor: (r) => {
      if (get().rumors.some((x) => x.id === r.id)) return;
      commit({ rumors: [{ ...r, savedAt: Date.now() }, ...get().rumors] });
    },
    removeRumor: (id) => commit({ rumors: get().rumors.filter((r) => r.id !== id) }),
    addMoment: (m) => commit({ moments: [{ ...m, id: crypto.randomUUID(), savedAt: Date.now() }, ...get().moments].slice(0, 200) }),
    removeMoment: (id) => commit({ moments: get().moments.filter((m) => m.id !== id) }),
    restoreMoment: (m) => { if (!get().moments.some((x) => x.id === m.id)) commit({ moments: [m, ...get().moments] }); },
    toggleMoment: (m) => {
      const found = get().moments.find((x) => x.messageId === m.messageId);
      if (found) {
        commit({ moments: get().moments.filter((x) => x.id !== found.id) });
        return false;
      }
      commit({ moments: [{ ...m, id: crypto.randomUUID(), savedAt: Date.now() }, ...get().moments].slice(0, 200) });
      return true;
    },
    addTitle: (t) => {
      if (!get().titles.includes(t)) commit({ titles: [...get().titles, t] });
    },
  };
});
