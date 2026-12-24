/** Mapa táctico: cuadrícula con fichas y niebla. */
export interface Token { id: string; name: string; x: number; y: number; foe: boolean }
export interface Tactical { w: number; h: number; tokens: Token[]; fog: string[] }
export const EMPTY_MAP: Tactical = { w: 8, h: 8, tokens: [], fog: [] };
export const cell = (x: number, y: number): string => `${x},${y}`;
export const tokenAt = (m: Tactical, x: number, y: number): Token | undefined => m.tokens.find((t) => t.x === x && t.y === y);

function freeCell(m: Tactical, foe: boolean): { x: number; y: number } | null {
  for (let i = 0; i < m.h; i++) {
    const y = foe ? i : m.h - 1 - i;
    for (let x = 0; x < m.w; x++) if (!tokenAt(m, x, y)) return { x, y };
  }
  return null;
}
/** Los enemigos entran por arriba y los personajes por abajo; no se repiten nombres. */
export function addToken(m: Tactical, id: string, name: string, foe: boolean): Tactical {
  const spot = freeCell(m, foe);
  if (!name.trim() || !spot || m.tokens.some((t) => t.id === id)) return m;
  return { ...m, tokens: [...m.tokens, { id, name: name.trim().slice(0, 20), foe, ...spot }] };
}
export function moveToken(m: Tactical, id: string, x: number, y: number): Tactical {
  if (x < 0 || y < 0 || x >= m.w || y >= m.h || tokenAt(m, x, y)) return m;
  return { ...m, tokens: m.tokens.map((t) => (t.id === id ? { ...t, x, y } : t)) };
}
export const toggleFog = (m: Tactical, x: number, y: number): Tactical => ({ ...m, fog: m.fog.includes(cell(x, y)) ? m.fog.filter((c) => c !== cell(x, y)) : [...m.fog, cell(x, y)] });
export const fogAll = (m: Tactical, on: boolean): Tactical => ({ ...m, fog: on ? Array.from({ length: m.w * m.h }, (_, i) => cell(i % m.w, Math.floor(i / m.w))) : [] });
