/** Inventario y monedas de un personaje. */
export interface Item { name: string; qty: number }
export interface Pack { items: Item[]; coins: number }
export const EMPTY_PACK: Pack = { items: [], coins: 0 };
const clamp = (n: number, max: number) => Math.max(0, Math.min(max, Math.trunc(n) || 0));

export function addItem(p: Pack, raw: string, qty = 1): Pack {
  const name = raw.trim().slice(0, 60);
  if (!name) return p;
  const same = (i: Item) => i.name.toLowerCase() === name.toLowerCase();
  if (p.items.some(same)) return { ...p, items: p.items.map((i) => (same(i) ? { ...i, qty: clamp(i.qty + qty, 9999) } : i)).filter((i) => i.qty > 0) };
  return qty > 0 && p.items.length < 60 ? { ...p, items: [...p.items, { name, qty: clamp(qty, 9999) }] } : p;
}

export const addCoins = (p: Pack, amount: number): Pack => ({ ...p, coins: clamp(p.coins + amount, 9_999_999) });
export const describePack = (owner: string, p: Pack): string =>
  `${owner} lleva ${p.items.length ? p.items.map((i) => (i.qty > 1 ? `${i.name} ×${i.qty}` : i.name)).join(', ') : 'las manos vacías'} y ${p.coins} monedas.`;
