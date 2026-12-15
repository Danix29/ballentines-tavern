import type { DiceSetId } from '@/features/dice3d/sets';

export interface UnlockStats {
  crits: number;
  riddlesSolved: number;
  chapters: number;
}

interface Rule {
  basic: boolean;
  need: string;
  test: (s: UnlockStats) => boolean;
}

/** Sets básicos desbloqueados; los especiales se ganan jugando (sin pagos ni créditos). */
export const SET_RULES: Record<DiceSetId, Rule> = {
  obsidiana: { basic: true, need: '', test: () => true },
  ambar: { basic: true, need: '', test: () => true },
  hueso: { basic: true, need: '', test: () => true },
  escarcha: { basic: false, need: 'Saca un 20 natural', test: (s) => s.crits >= 1 },
  espectro: { basic: false, need: 'Resuelve 3 acertijos', test: (s) => s.riddlesSolved >= 3 },
  bronce: { basic: false, need: 'Cierra un capítulo', test: (s) => s.chapters >= 1 },
};

export const isSetUnlocked = (id: DiceSetId, s: UnlockStats): boolean => SET_RULES[id].test(s);
