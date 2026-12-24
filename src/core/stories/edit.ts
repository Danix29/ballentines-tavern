import { parseAndValidateCartridge, type StoryCartridge, type StoryChoice, type StoryNode } from '../schemas/story';
import { analyzeStory } from './analyze';

/** Operaciones del editor visual: puras, siempre devuelven una historia nueva. */
export const slug = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

export function newStory(title: string, settingId: string, author: string, uid: string): StoryCartridge {
  return {
    schemaVersion: 1, id: `${slug(title) || 'historia'}-${uid.slice(0, 6).toLowerCase()}`, title, summary: '', settingId, estimatedMinutes: 15, language: 'es',
    credits: { author: author || 'Autor de la mesa', license: 'Uso privado', sourceName: 'Creada en Ballentine\'s Tavern' },
    startNodeId: 'inicio',
    nodes: {
      inicio: { id: 'inicio', title: 'Inicio', text: 'Todo empieza aquí.', choices: [{ id: 'a', label: 'Seguir adelante', next: 'final' }] },
      final: { id: 'final', title: 'Final', text: 'Y así termina.', choices: [], ending: 'neutral' },
    },
  };
}

const freeId = (taken: (id: string) => boolean, base: string): string => {
  if (!taken(base)) return base;
  let i = 2;
  while (taken(`${base}-${i}`)) i++;
  return `${base}-${i}`;
};

export function addNode(c: StoryCartridge, title: string): { cart: StoryCartridge; id: string } {
  const id = freeId((x) => Object.hasOwn(c.nodes, x), slug(title) || 'escena');
  return { id, cart: { ...c, nodes: { ...c.nodes, [id]: { id, title: title.trim() || 'Escena nueva', text: 'Escribe aquí la escena.', choices: [], ending: 'neutral' } } } };
}

export const updateNode = (c: StoryCartridge, id: string, patch: Partial<Omit<StoryNode, 'id'>>): StoryCartridge =>
  Object.hasOwn(c.nodes, id) ? { ...c, nodes: { ...c.nodes, [id]: { ...c.nodes[id]!, ...patch } } } : c;

/** Borra una escena y las opciones que llevaban a ella. La inicial no se borra. */
export function removeNode(c: StoryCartridge, id: string): StoryCartridge {
  if (id === c.startNodeId || !Object.hasOwn(c.nodes, id)) return c;
  const leads = (ch: StoryChoice) => [ch.next, ch.check?.onSuccess, ch.check?.onFail, ch.check?.onCritSuccess, ch.check?.onCritFail].includes(id);
  return { ...c, nodes: Object.fromEntries(Object.values(c.nodes).filter((n) => n.id !== id).map((n) => [n.id, { ...n, choices: n.choices.filter((ch) => !leads(ch)) }])) };
}

export function addChoice(c: StoryCartridge, id: string, next: string): StoryCartridge {
  const n = c.nodes[id];
  if (!n || n.choices.length >= 8) return c;
  const cid = freeId((x) => n.choices.some((ch) => ch.id === x), 'opcion');
  return updateNode(c, id, { ending: undefined, choices: [...n.choices, { id: cid, label: 'Nueva opción', next }] });
}

/** Al cambiar entre camino directo y tirada se conserva el destino. */
export function setChoice(c: StoryCartridge, id: string, index: number, patch: Partial<StoryChoice> | null): StoryCartridge {
  const n = c.nodes[id];
  if (!n) return c;
  return updateNode(c, id, { choices: patch ? n.choices.map((ch, i) => (i === index ? { ...ch, ...patch } : ch)) : n.choices.filter((_, i) => i !== index) });
}

/** Lista de problemas en lenguaje normal; vacía si se puede jugar. */
export function storyProblems(c: StoryCartridge): string[] {
  try {
    parseAndValidateCartridge(JSON.stringify(c));
  } catch (e) {
    return [(e as Error).message];
  }
  const a = analyzeStory(c);
  const name = (id: string) => c.nodes[id.split(' ')[0]!]?.title || id;
  return [
    ...a.unreachable.map((id) => `No hay ningún camino hasta «${name(id)}».`),
    ...a.deadEnds.map((id) => `La partida puede quedarse sin opciones en «${name(id)}».`),
    ...(a.endings.length ? [] : ['La historia no tiene ningún final al que se pueda llegar.']),
  ];
}
