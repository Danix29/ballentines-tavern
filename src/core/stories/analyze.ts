import type { StoryCartridge } from '../schemas/story';

const MAX_STATES = 50_000;

export interface Analysis {
  unreachable: string[];
  /** Estados (nodo y marcas) sin ninguna opción disponible y sin final. */
  deadEnds: string[];
  endings: string[];
  truncated: boolean;
}

/** Recorre todos los estados alcanzables (nodo + marcas) como lo haría el motor offline. */
export function analyzeStory(cart: StoryCartridge): Analysis {
  const seen = new Set<string>();
  const nodes = new Set<string>();
  const endings = new Set<string>();
  const deadEnds = new Set<string>();
  const queue: [string, string[]][] = [[cart.startNodeId, []]];
  while (queue.length && seen.size < MAX_STATES) {
    const [id, inherited] = queue.pop()!;
    const node = cart.nodes[id]!;
    const flags = [...new Set([...inherited, ...(node.setFlags ?? [])])].sort();
    const key = `${id}|${flags.join()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    nodes.add(id);
    if (node.ending) {
      endings.add(id);
      continue;
    }
    const open = node.choices.filter((c) => (!c.requireFlag || flags.includes(c.requireFlag)) && (!c.forbidFlag || !flags.includes(c.forbidFlag)));
    if (open.length === 0) deadEnds.add(flags.length ? `${id} [${flags.join(', ')}]` : id);
    for (const c of open) {
      const next = [...flags, ...(c.setFlags ?? [])];
      for (const target of [c.next, c.check?.onSuccess, c.check?.onFail, c.check?.onCritSuccess, c.check?.onCritFail]) if (target) queue.push([target, next]);
    }
  }
  return { unreachable: Object.keys(cart.nodes).filter((n) => !nodes.has(n)), deadEnds: [...deadEnds], endings: [...endings], truncated: queue.length > 0 };
}
