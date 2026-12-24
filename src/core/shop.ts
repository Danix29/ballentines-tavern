/** Tienda sencilla sobre el inventario del personaje. */
import { addCoins, addItem, type Pack } from './inventory';

export const WARES: readonly { name: string; price: number }[] = [
  { name: 'Antorcha', price: 1 }, { name: 'Ración de viaje', price: 2 }, { name: 'Cuerda', price: 4 }, { name: 'Odre de vino', price: 3 },
  { name: 'Ganzúas', price: 12 }, { name: 'Venda limpia', price: 2 }, { name: 'Farol de aceite', price: 8 }, { name: 'Daga', price: 15 },
  { name: 'Capa de viaje', price: 10 }, { name: 'Poción de cura', price: 40 },
];

export function buy(p: Pack, name: string): Pack {
  const ware = WARES.find((w) => w.name === name);
  if (!ware || p.coins < ware.price) return p;
  const next = addItem(p, ware.name);
  return next === p ? p : addCoins(next, -ware.price);
}

/** Se vende por la mitad (mínimo 1); lo que no está en la tienda vale 1. */
export const sellPrice = (name: string): number => Math.max(1, Math.floor((WARES.find((w) => w.name.toLowerCase() === name.toLowerCase())?.price ?? 2) / 2));
export function sell(p: Pack, name: string): Pack {
  return p.items.some((i) => i.name === name) ? addCoins(addItem(p, name, -1), sellPrice(name)) : p;
}
