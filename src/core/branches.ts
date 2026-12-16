import type { Message } from './schemas/state';

/** Mensajes hasta (e incluido) `id`: punto de rebobinado o de ramificación. */
export function sliceUntil(messages: readonly Message[], id: string): Message[] {
  const sorted = [...messages].sort((a, b) => a.createdAt - b.createdAt);
  const i = sorted.findIndex((m) => m.id === id);
  if (i < 0) throw new Error('No se encontró el punto de la historia');
  return sorted.slice(0, i + 1);
}

export const branchTitle = (title: string, n = 1): string => `${title.replace(/ \(rama \d+\)$/, '')} (rama ${n})`;

/** Escenas del Director elegibles como punto de ramificación (las más recientes primero). */
export const branchPoints = (messages: readonly Message[]): Message[] =>
  messages.filter((m) => m.role === 'narrator' && m.visibility === 'public' && m.kind === 'msg').sort((a, b) => b.createdAt - a.createdAt);

export interface TreeNode<T> { row: T; children: TreeNode<T>[] }
/** Árbol de campañas por `branchOf` (las ramas cuelgan de su campaña de origen). */
export function branchTree<T extends { id: string; branchOf?: string }>(rows: readonly T[]): TreeNode<T>[] {
  const nodes = new Map(rows.map((r) => [r.id, { row: r, children: [] as TreeNode<T>[] }]));
  const roots: TreeNode<T>[] = [];
  for (const n of nodes.values()) {
    const parent = n.row.branchOf ? nodes.get(n.row.branchOf) : undefined;
    (parent ? parent.children : roots).push(n);
  }
  return roots;
}
