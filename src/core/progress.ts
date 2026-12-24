/** Subida de nivel y talentos. Se guardan como hitos: el Director los lee y se sincronizan con la ficha. */
import { TRAIT_LABEL, type Character, type TraitKey } from './schemas/state';

export interface Talent { id: string; branch: 'Acero' | 'Sombra' | 'Voz'; tier: 1 | 2 | 3; name: string; text: string }
export const TALENTS: readonly Talent[] = [
  { id: 'a1', branch: 'Acero', tier: 1, name: 'Pie firme', text: 'Cuesta derribarle o hacerle retroceder' },
  { id: 'a2', branch: 'Acero', tier: 2, name: 'Escudo ajeno', text: 'Puede recibir un golpe dirigido a otra persona' },
  { id: 'a3', branch: 'Acero', tier: 3, name: 'Última en caer', text: 'Una vez por capítulo sigue en pie cuando debería caer' },
  { id: 's1', branch: 'Sombra', tier: 1, name: 'Paso mudo', text: 'Se mueve sin ruido en terreno conocido' },
  { id: 's2', branch: 'Sombra', tier: 2, name: 'Manos rápidas', text: 'Puede coger o cambiar un objeto a la vista de todos' },
  { id: 's3', branch: 'Sombra', tier: 3, name: 'Nadie estuvo aquí', text: 'Una vez por capítulo borra todo rastro de su paso' },
  { id: 'v1', branch: 'Voz', tier: 1, name: 'Buen oído', text: 'Nota cuando alguien calla algo importante' },
  { id: 'v2', branch: 'Voz', tier: 2, name: 'Palabra de honor', text: 'Sus promesas pesan incluso ante enemigos' },
  { id: 'v3', branch: 'Voz', tier: 3, name: 'Que me escuchen', text: 'Una vez por capítulo detiene una pelea hablando' },
];
const mark = (t: Talent) => `Talento: ${t.name} (${t.text})`;
export const hasTalent = (c: Character, t: Talent): boolean => c.milestones.includes(mark(t));
export const levelOf = (c: Character): number => 1 + c.milestones.filter((m) => /^Nivel \d+/.test(m)).length;
export const MAX_LEVEL = 10;

export const canLearn = (c: Character, t: Talent): boolean => !hasTalent(c, t) && (t.tier === 1 || TALENTS.some((x) => x.branch === t.branch && x.tier === t.tier - 1 && hasTalent(c, x)));

/** Cada nivel da un rasgo +1 (tope 4) o un talento cuya rama esté abierta. Devuelve la misma ficha si no se puede. */
export function levelUp(c: Character, pick: { trait: TraitKey } | { talent: string }): Character {
  const next = levelOf(c) + 1;
  if (next > MAX_LEVEL) return c;
  if ('trait' in pick) {
    const v = c.traits[pick.trait] ?? 0;
    if (v >= 4) return c;
    return { ...c, traits: { ...c.traits, [pick.trait]: v + 1 }, milestones: [...c.milestones, `Nivel ${next}: ${TRAIT_LABEL[pick.trait]} +1`] };
  }
  const t = TALENTS.find((x) => x.id === pick.talent);
  return t && canLearn(c, t) ? { ...c, milestones: [...c.milestones, `Nivel ${next}: ${t.name}`, mark(t)] } : c;
}

/** Cambios legibles entre dos versiones de una ficha. */
export function diffCharacter(a: Character, b: Character): string[] {
  const out: string[] = [];
  if (a.name !== b.name) out.push(`Nombre: ${a.name} → ${b.name}`);
  if (a.concept !== b.concept) out.push('Concepto reescrito');
  for (const k of Object.keys(TRAIT_LABEL) as TraitKey[]) if ((a.traits[k] ?? 0) !== (b.traits[k] ?? 0)) out.push(`${TRAIT_LABEL[k]}: ${a.traits[k] ?? 0} → ${b.traits[k] ?? 0}`);
  if (a.stress !== b.stress) out.push(`Estrés: ${a.stress} → ${b.stress}`);
  if (a.determination !== b.determination) out.push(`Determinación: ${a.determination} → ${b.determination}`);
  const added = (x: string[], y: string[], label: string) => y.filter((v) => !x.includes(v)).forEach((v) => out.push(`${label}: ${v}`));
  added(a.scars, b.scars, 'Cicatriz');
  added(a.milestones, b.milestones, 'Hito');
  added(a.titles, b.titles, 'Título');
  for (const n of b.bonds) {
    const o = a.bonds.find((x) => x.npcId === n.npcId);
    if (!o) out.push(`Vínculo nuevo: ${n.name}`);
    else if (o.trust !== n.trust || o.affection !== n.affection || o.fear !== n.fear) out.push(`Vínculo con ${n.name}: confianza ${n.trust}, afecto ${n.affection}, temor ${n.fear}`);
  }
  return out;
}
