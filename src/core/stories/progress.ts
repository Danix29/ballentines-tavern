import type { StoryCartridge, StoryNode, StoryRun } from '../schemas/story';

/** Destinos de una escena, sin repetir. */
export const targetsOf = (n: StoryNode): string[] => [...new Set(n.choices.flatMap((c) => [c.next, c.check?.onSuccess, c.check?.onFail, c.check?.onCritSuccess, c.check?.onCritFail]).filter((t): t is string => !!t))];

export interface StoryProgress { visited: Set<string>; endings: string[]; found: Set<string>; finished: number }
export function storyProgress(cart: StoryCartridge, runs: readonly StoryRun[]): StoryProgress {
  const mine = runs.filter((r) => r.storyId === cart.id);
  const visited = new Set(mine.flatMap((r) => [r.currentNodeId, ...r.history.flatMap((h) => (h.nodeId ? [h.nodeId] : []))]).filter((id) => Object.hasOwn(cart.nodes, id)));
  const endings = Object.values(cart.nodes).filter((n) => n.ending).map((n) => n.id);
  return { visited, endings, found: new Set(endings.filter((id) => visited.has(id))), finished: mine.filter((r) => r.finished).length };
}

export interface Achievement { id: string; name: string; hint: string; done: boolean }
export function storyAchievements(cart: StoryCartridge, runs: readonly StoryRun[]): Achievement[] {
  const p = storyProgress(cart, runs);
  const reached = (kind: StoryNode['ending']) => [...p.found].some((id) => cart.nodes[id]!.ending === kind);
  const has = (kind: StoryNode['ending']) => p.endings.some((id) => cart.nodes[id]!.ending === kind);
  const total = Object.keys(cart.nodes).length;
  return [
    { id: 'fin', name: 'Última página', hint: 'Llega a un final', done: p.finished > 0 || p.found.size > 0 },
    ...(has('victory') ? [{ id: 'victoria', name: 'Contra todo pronóstico', hint: 'Consigue una victoria', done: reached('victory') }] : []),
    ...(has('defeat') ? [{ id: 'derrota', name: 'Así también se aprende', hint: 'Sufre una derrota', done: reached('defeat') }] : []),
    { id: 'finales', name: 'Todas las vidas', hint: 'Descubre todos los finales', done: p.endings.length > 0 && p.found.size === p.endings.length },
    { id: 'explorador', name: 'Sin dejar piedra', hint: 'Visita el 80 % de las escenas', done: p.visited.size >= total * 0.8 },
    { id: 'veterano', name: 'Parroquiano fiel', hint: 'Termínala tres veces', done: p.finished >= 3 },
  ];
}

export interface BranchNode { id: string; level: number; ending?: StoryNode['ending']; seen: boolean; label: string }
/** Mapa de ramas por niveles (BFS). Las escenas sin descubrir no revelan su título. O(V + E). */
export function branchMap(cart: StoryCartridge, visited: ReadonlySet<string>): BranchNode[][] {
  const level = new Map<string, number>([[cart.startNodeId, 0]]);
  for (const [id, l] of level) for (const t of targetsOf(cart.nodes[id]!)) if (!level.has(t)) level.set(t, l + 1); // un Map admite crecer mientras se recorre
  const rows: BranchNode[][] = [];
  for (const [id, l] of level) {
    const n = cart.nodes[id]!;
    const seen = visited.has(id);
    (rows[l] ??= []).push({ id, level: l, ending: n.ending, seen, label: seen ? n.title || n.text.slice(0, 40) : 'Sin descubrir' });
  }
  return rows;
}
