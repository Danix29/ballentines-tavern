import type { TraitKey } from './schemas/state';

/** Inventario y monedas de un personaje. */
export interface Item { name: string; qty: number; bonus?: { trait: TraitKey; value: number } }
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

export const setBonus = (p: Pack, name: string, bonus: Item['bonus']): Pack => ({ ...p, items: p.items.map((i) => (i.name === name ? { ...i, bonus } : i)) });
/** Cuenta solo el mejor objeto del rasgo, con tope +2, para no romper las tiradas. */
export const itemBonus = (p: Pack, trait: TraitKey): { value: number; name: string } | null => {
  const best = p.items.filter((i) => i.qty > 0 && i.bonus?.trait === trait).sort((a, b) => b.bonus!.value - a.bonus!.value)[0];
  return best ? { value: clamp(best.bonus!.value, 2), name: best.name } : null;
};
