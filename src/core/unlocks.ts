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
  'hueso-dorado': { basic: false, need: 'Cierra 2 capítulos', test: (s) => s.chapters >= 2 },
  'jade-imperial': { basic: false, need: 'Resuelve 5 acertijos', test: (s) => s.riddlesSolved >= 5 },
  'hielo-abisal': { basic: false, need: 'Saca 2 veces un 20 natural', test: (s) => s.crits >= 2 },
  'obsidiana-carmesi': { basic: false, need: 'Saca 3 veces un 20 natural', test: (s) => s.crits >= 3 },
  'laton-relojero': { basic: false, need: 'Cierra 3 capítulos', test: (s) => s.chapters >= 3 },
  'nebulosa-astral': { basic: false, need: 'Resuelve 8 acertijos', test: (s) => s.riddlesSolved >= 8 },
};

export const isSetUnlocked = (id: DiceSetId, s: UnlockStats): boolean => SET_RULES[id].test(s);
