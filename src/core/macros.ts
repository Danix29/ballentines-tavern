import { BASIC_DICE, MAX_TRAY, type BasicDie } from '@/features/dice3d/tray';

/** Tiradas guardadas: una bandeja y su modificador con nombre. */
export interface DiceMacro { id: string; name: string; tray: BasicDie[]; modifier: number }
export const MAX_MACROS = 12;

export function addMacro(list: DiceMacro[], m: DiceMacro): DiceMacro[] {
  const name = m.name.trim().slice(0, 24);
  if (!name || !m.tray.length) return list;
  return [{ ...m, name }, ...list.filter((x) => x.name.toLowerCase() !== name.toLowerCase())].slice(0, MAX_MACROS);
}

export function parseMacros(raw: string | null): DiceMacro[] {
  try {
    const data: unknown = JSON.parse(raw ?? '[]');
    if (!Array.isArray(data)) return [];
    return (data as Partial<DiceMacro>[])
      .filter((m) => m && typeof m.id === 'string' && typeof m.name === 'string' && Array.isArray(m.tray) && m.tray.length > 0 && m.tray.length <= MAX_TRAY && m.tray.every((d) => BASIC_DICE.includes(d)))
      .map((m) => ({ id: m.id!, name: m.name!, tray: m.tray!, modifier: Number(m.modifier) || 0 }))
      .slice(0, MAX_MACROS);
  } catch {
    return [];
  }
}
