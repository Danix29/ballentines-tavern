import { recommendedFactions } from '@/core/factions';
import type { Tone } from '@/core/schemas/state';
import { SETTINGS } from '@/core/templates';
import type { WorldPick } from '@/features/home/WorldsTab';
import type { CustomWorld } from '@/store/myWorlds';

export interface WorldChoice {
  key: string;
  settingId: string;
  name: string;
  premise: string;
  conflict: string;
  factions: string[];
  tone: Tone;
  coverKey?: string;
}

const BALANCED: Tone = { crudo: 3, melancolico: 3, epico: 3, distendido: 3, intriga: 3, terror: 1 };
/** Mundo en blanco: toma la ilustración de la taberna y deja la premisa al usuario. */
export const BLANK_WORLD: WorldChoice = { key: 'propio', settingId: 'taberna-medieval', name: '', premise: '', conflict: '', factions: [], tone: BALANCED };

/** Los doce mundos, los guardados por el usuario, uno en blanco y, si llega, el elegido desde Mundos. */
export function worldChoices(mine: CustomWorld[], prefill?: WorldPick): WorldChoice[] {
  const list: WorldChoice[] = [
    ...SETTINGS.map((t) => ({ key: t.id, settingId: t.id, name: t.worldName, premise: t.premise, conflict: t.conflict, factions: t.factions, tone: t.tone })),
    ...mine.map((w) => ({ key: w.id, settingId: w.settingId, name: w.name, premise: w.premise, conflict: w.conflict, factions: w.factions, tone: w.tone, coverKey: w.coverKey })),
    BLANK_WORLD,
  ];
  if (!prefill) return list;
  const base = SETTINGS.find((t) => t.id === prefill.settingId) ?? SETTINGS[0]!;
  // Lo que no traiga la elección (p. ej. un rumor suelto) se completa con el mundo base.
  const picked: WorldChoice = {
    key: 'elegido',
    settingId: prefill.settingId,
    name: prefill.title ?? base.worldName,
    premise: prefill.premise ?? base.premise,
    conflict: prefill.conflict ?? base.conflict,
    factions: prefill.factions ?? base.factions,
    tone: prefill.tone ?? base.tone,
    coverKey: prefill.coverKey,
  };
  return [picked, ...list.filter((c) => c.key !== prefill.settingId || prefill.title !== undefined)];
}

/** Valores que carga un mundo al elegirlo. */
export const worldDefaults = (w: WorldChoice) => ({ premise: w.premise, conflict: w.conflict, factions: recommendedFactions(w.factions) });
