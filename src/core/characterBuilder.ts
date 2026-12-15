import { Character, TRAITS, type Bond, type Quirk, type TraitKey } from './schemas/state';
import { DILEMMAS, TRAIT_VALUES } from './templates';

export interface CharacterDraft {
  name: string;
  concept: string;
  /** Rasgo → valor; debe usar exactamente [3,2,1,0,-1]. */
  traits: Partial<Record<TraitKey, number>>;
  dilemmaChoices: (0 | 1 | undefined)[];
  virtue?: Quirk;
  flaw?: Quirk;
  ally: string;
  rival: string;
  debt: string;
  secret: string;
}

export const emptyDraft = (): CharacterDraft => ({ name: '', concept: '', traits: {}, dilemmaChoices: [], ally: '', rival: '', debt: '', secret: '' });

export function traitsValid(traits: CharacterDraft['traits']): boolean {
  const vals = TRAITS.map((k) => traits[k]);
  if (vals.some((v) => v === undefined)) return false;
  return [...(vals as number[])].sort((a, b) => b - a).join() === [...TRAIT_VALUES].join();
}

export function validateDraft(d: CharacterDraft): string[] {
  const errs: string[] = [];
  if (d.name.trim().length < 2) errs.push('Pon un nombre al personaje.');
  if (!traitsValid(d.traits)) errs.push('Reparte +3, +2, +1, 0 y -1 entre los cinco rasgos, sin repetir.');
  if (d.dilemmaChoices.filter((c) => c !== undefined).length < DILEMMAS.length) errs.push('Responde los tres dilemas.');
  if (!d.virtue || !d.flaw) errs.push('Elige una virtud y un defecto.');
  return errs;
}

const clamp = (n: number) => Math.max(-100, Math.min(100, n));

/** Convierte el borrador del asistente en un Character válido (compás, trasfondo y vínculos derivados). */
export function buildCharacter(d: CharacterDraft, ownerId: string, id: string = crypto.randomUUID()): Character {
  const errs = validateDraft(d);
  if (errs.length) throw new Error(errs.join(' '));
  let x = 0;
  let y = 0;
  const lines: string[] = [];
  const dilemmas = DILEMMAS.map((dl, i) => {
    const opt = dl.options[d.dilemmaChoices[i] as 0 | 1]!;
    x += opt.compass.x;
    y += opt.compass.y;
    lines.push(opt.backstory);
    return { question: dl.question, answer: opt.text };
  });
  const bonds: Bond[] = [
    { name: d.ally, role: 'aliado' as const, trust: 7, affection: 6, fear: 0 },
    { name: d.rival, role: 'rival' as const, trust: 1, affection: 1, fear: 4 },
    { name: d.debt, role: 'deuda' as const, trust: 3, affection: 2, fear: 3 },
  ]
    .filter((b) => b.name.trim())
    .map((b) => ({ ...b, name: b.name.trim(), npcId: crypto.randomUUID() }));
  return Character.parse({
    id,
    ownerId,
    name: d.name.trim(),
    concept: d.concept.trim(),
    traits: Object.fromEntries(TRAITS.map((k) => [k, d.traits[k]])),
    quirks: [d.virtue, d.flaw],
    backstory: lines.join(' '),
    dilemmas,
    bonds,
    compass: { x: clamp(x), y: clamp(y) },
    secret: d.secret.trim(),
  });
}
