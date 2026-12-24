/** Disposición circular de personajes y sus vínculos. */
export interface GraphNode { id: string; label: string; x: number; y: number; hero: boolean }
export interface GraphLink { from: string; to: string; warmth: number }

export function bondGraph(chars: readonly { id: string; name: string; bonds: readonly { name: string; trust: number; affection: number; fear: number }[] }[]): { nodes: GraphNode[]; links: GraphLink[] } {
  const ids = new Map<string, { label: string; hero: boolean }>();
  chars.forEach((c) => ids.set(c.name.toLowerCase(), { label: c.name, hero: true }));
  chars.forEach((c) => c.bonds.forEach((b) => { if (!ids.has(b.name.toLowerCase())) ids.set(b.name.toLowerCase(), { label: b.name, hero: false }); }));
  const heroes = [...ids].filter(([, v]) => v.hero);
  const others = [...ids].filter(([, v]) => !v.hero);
  const ring = (list: typeof heroes, r: number): GraphNode[] => list.map(([id, v], i) => {
    const a = (i / list.length) * Math.PI * 2 - Math.PI / 2;
    const k = list.length === 1 && v.hero ? 0 : r;
    return { id, ...v, x: Math.round(50 + Math.cos(a) * k), y: Math.round(50 + Math.sin(a) * k) };
  });
  return { nodes: [...ring(heroes, 18), ...ring(others, 40)], links: chars.flatMap((c) => c.bonds.map((b) => ({ from: c.name.toLowerCase(), to: b.name.toLowerCase(), warmth: b.trust + b.affection - b.fear }))) };
}
